/*============================================================================================================================================
                                                         PHOTONREALTIMETRANSPORT.CPP
============================================================================================================================================*/
// 🧩 Live Photon Realtime client: Epic JWT custom authentication, join-or-create cloud room, and replicated event datagrams
// Compiled only when FRONTIER_ENABLE_PHOTON_SDK=ON. Diagnostics carry phases, actor numbers, and causes; tokens are never logged.

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/NetworkingSpace/Transports/PhotonRealtimeTransport.h"

// 📝 The Photon headers do not detect the consuming target; the build defines the platform selector instead
#include <Common-cpp/inc/Enums/TypeCode.h>
#include <Common-cpp/inc/JString.h>
#include <LoadBalancing-cpp/inc/Client.h>
#include <LoadBalancing-cpp/inc/Enums/CustomAuthenticationType.h>
#include <LoadBalancing-cpp/inc/Enums/DisconnectCause.h>
#include <LoadBalancing-cpp/inc/Enums/PeerStates.h>

#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>

namespace Frontier::NetworkingSpace
{
namespace
{

constexpr nByte ReplicationEventCode = 1u;                                  // [code] - Wire datagrams travel on one Photon event
constexpr double CloudConnectTimeoutSeconds = 30.0;                         // [s] - Nameserver + auth + room join budget
constexpr std::size_t MaximumIdentityTokenCharacters = 8192u;               // [count] - Upper bound for an Epic JWT
constexpr std::size_t MaximumApplicationIdentifierCharacters = 64u;         // [count] - Upper bound for a Photon AppId
constexpr std::size_t PhotonMaximumEventBytes = 512u * 1024u;              // [B] - Photon event payload ceiling

std::string DescribeCause(int Cause) noexcept
{
    namespace CauseOf = ExitGames::LoadBalancing::DisconnectCause;
    switch (Cause)
    {
    case CauseOf::NONE: return "dispatch_refused";
    case CauseOf::DISCONNECT_BY_SERVER_USER_LIMIT: return "room_full";
    case CauseOf::EXCEPTION_ON_CONNECT: return "server_unreachable";
    case CauseOf::DISCONNECT_BY_SERVER: return "disconnected_by_server";
    case CauseOf::DISCONNECT_BY_SERVER_LOGIC: return "disconnected_by_server_logic";
    case CauseOf::TIMEOUT_DISCONNECT: return "timeout";
    case CauseOf::EXCEPTION: return "socket_exception";
    case CauseOf::INVALID_AUTHENTICATION: return "invalid_app_identifier";
    case CauseOf::MAX_CCU_REACHED: return "cloud_ccu_limit";
    case CauseOf::INVALID_REGION: return "region_not_allowed";
    case CauseOf::OPERATION_NOT_ALLOWED_IN_CURRENT_STATE: return "operation_not_allowed";
    case CauseOf::CUSTOM_AUTHENTICATION_FAILED: return "epic_authentication_refused";
    case CauseOf::CLIENT_VERSION_TOO_OLD: return "client_version_too_old";
    case CauseOf::CLIENT_VERSION_INVALID: return "client_version_invalid";
    case CauseOf::DASHBOARD_VERSION_INVALID: return "dashboard_version_invalid";
    case CauseOf::AUTHENTICATION_TICKET_EXPIRED: return "identity_token_expired";
    case CauseOf::DISCONNECT_BY_OPERATION_LIMIT: return "operation_limit";
    default: return "unknown_cause";
    }
}

std::string DescribeCauseCode(std::string_view Title, int Cause)
{
    return std::string(Title) + "; cause=" + std::to_string(Cause) + "; reading=" + DescribeCause(Cause);
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                                   CLOUD STATE (SDK)
//------------------------------------------------------------------------------------------------------------------------

class PhotonRealtimeCloudListener : public ExitGames::LoadBalancing::Listener
{
public:
    explicit PhotonRealtimeCloudListener(PhotonRealtimeTransport& Owner) : Transport(Owner) {}

    void debugReturn(int /*Level*/, const ExitGames::Common::JString& /*Text*/) override {}

    void connectionErrorReturn(int ErrorCode) override
    {
        Transport.IntakeCloudFailed(DescribeCauseCode("photon=connection_error", ErrorCode));
    }

    void clientErrorReturn(int ErrorCode) override
    {
        Transport.IntakeCloudFailed(DescribeCauseCode("photon=client_error", ErrorCode));
    }

    void warningReturn(int WarningCode) override
    {
        // 📝 Warnings are non-terminal; they never tear down a joined room
        (void)WarningCode;
    }

    void serverErrorReturn(int ErrorCode) override
    {
        Transport.IntakeCloudFailed(DescribeCauseCode("photon=server_error", ErrorCode));
    }

    void connectReturn(
        int ErrorCode,
        const ExitGames::Common::JString& /*ErrorText*/,
        const ExitGames::Common::JString& Region,
        const ExitGames::Common::JString& Cluster) override
    {
        if (ErrorCode != 0)
        {
            Transport.IntakeCloudFailed(DescribeCauseCode("photon=connect_refused", ErrorCode));
            return;
        }
        Transport.IntakeCloudConnected(std::string(Cluster.UTF8Representation()), std::string(Region.UTF8Representation()));
    }

    void joinRoomEventAction(
        int PlayerNumber,
        const ExitGames::Common::JVector<int>& /*OtherActorNumbers*/,
        const ExitGames::LoadBalancing::Player& /*PlayerReading*/) override
    {
        // 📝 Roster growth is informational; endpoint binding happens through BindRoomActor once Frontier assigns an endpoint
        (void)PlayerNumber;
    }

    void leaveRoomEventAction(int PlayerNumber, bool /*Inactive*/) override
    {
        (void)PlayerNumber;
    }

    void disconnectReturn() override
    {
        Transport.IntakeRoomDisconnected("photon=disconnected_by_cloud");
    }

    void joinOrCreateRoomReturn(
        int LocalPlayerNumber,
        const ExitGames::Common::Hashtable& /*RoomProperties*/,
        const ExitGames::Common::Hashtable& /*PlayerProperties*/,
        int ErrorCode,
        const ExitGames::Common::JString& /*ErrorText*/) override
    {
        if (ErrorCode != 0)
        {
            Transport.IntakeCloudFailed(DescribeCauseCode("photon=join_room_refused", ErrorCode));
            return;
        }
        Transport.IntakeRoomJoined(
            static_cast<uint32_t>(LocalPlayerNumber),
            "photon=room_joined; actor=" + std::to_string(LocalPlayerNumber));
    }

    void leaveRoomReturn(int ErrorCode, const ExitGames::Common::JString& /*ErrorText*/) override
    {
        if (ErrorCode != 0)
            Transport.IntakeRoomDisconnected(DescribeCauseCode("photon=leave_room_failed", ErrorCode));
    }

    void customEventAction(int PlayerNumber, nByte EventCode, const ExitGames::Common::Object& Content) override
    {
        if (EventCode != ReplicationEventCode)
            return;
        if (Content.getType() != ExitGames::Common::TypeCode::BYTEARRAY || Content.getDimensions() != 1)
        {
            Transport.IntakeCloudFailed("photon=event_refused; reason=unexpected_content_type");
            return;
        }
        const ExitGames::Common::ValueObject<nByte*> Payload(Content);
        nByte* const* BytesAt = Payload.getDataAddress();
        const int* Extents = Payload.getSizes();
        if (BytesAt == nullptr || *BytesAt == nullptr || Extents == nullptr || Extents[0] <= 0)
        {
            Transport.IntakeCloudFailed("photon=event_refused; reason=unreadable_content");
            return;
        }
        Transport.IntakeRoomEvent(
            static_cast<uint32_t>(PlayerNumber),
            std::span<const uint8_t>(static_cast<const uint8_t*>(*BytesAt), static_cast<std::size_t>(Extents[0])));
    }

private:
    PhotonRealtimeTransport& Transport;
};

struct PhotonRealtimeTransport::CloudState
{
    explicit CloudState(PhotonRealtimeTransport& Owner) : Reception(Owner) {}

    PhotonRealtimeCloudListener Reception;
    std::unique_ptr<ExitGames::LoadBalancing::Client> Client{};
    double ConnectElapsedSeconds = 0.0;
};

//------------------------------------------------------------------------------------------------------------------------
//                                                    LIFECYCLE
//------------------------------------------------------------------------------------------------------------------------

PhotonRealtimeTransport::PhotonRealtimeTransport() : Cloud(std::make_unique<CloudState>(*this)) {}

PhotonRealtimeTransport::~PhotonRealtimeTransport() noexcept
{
    CloseChannel();
    ScrubIdentityToken();
}

bool PhotonRealtimeTransport::QuerySdkCompiled() noexcept
{
    return true;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 CONFIGURATION
//------------------------------------------------------------------------------------------------------------------------

bool PhotonRealtimeTransport::ConfigureRoomAuthentication(const PhotonRoomConfiguration& Candidate)
{
    ScrubIdentityToken();
    const bool ApplicationIdentifierAccepted =
        Candidate.ApplicationIdentifier.size() == 36u &&
        std::all_of(Candidate.ApplicationIdentifier.begin(), Candidate.ApplicationIdentifier.end(),
                    [](char Character)
                    {
                        const bool Hex = (Character >= '0' && Character <= '9') || (Character >= 'a' && Character <= 'f') ||
                                         (Character >= 'A' && Character <= 'F');
                        return Hex || Character == '-';
                    });
    const bool TokenAccepted = !Candidate.EpicIdentityJwtToken.empty() &&
                               Candidate.EpicIdentityJwtToken.size() <= MaximumIdentityTokenCharacters &&
                               VerifyJwtTokenCharacters(Candidate.EpicIdentityJwtToken);
    if (!ApplicationIdentifierAccepted || Candidate.ApplicationIdentifier.size() > MaximumApplicationIdentifierCharacters)
    {
        RoomPhase = PhotonRoomPhase::Unconfigured;
        RedactedDiagnostic = "photon=rejected; reason=application_identifier_must_be_36_hex_characters";
        return false;
    }
    if (!TokenAccepted)
    {
        RoomPhase = PhotonRoomPhase::Unconfigured;
        RedactedDiagnostic = "photon=rejected; reason=epic_identity_token_missing_or_malformed";
        return false;
    }
    if (Candidate.RoomName.empty() || Candidate.RoomName.size() > 128u || Candidate.ApplicationVersion.empty() ||
        Candidate.ApplicationVersion.size() > 32u || Candidate.MaximumRoomOccupants < 2u)
    {
        RoomPhase = PhotonRoomPhase::Unconfigured;
        RedactedDiagnostic = "photon=rejected; reason=room_bounds_invalid";
        return false;
    }
    Configuration      = Candidate;
    AuthConfigured     = true;
    BoundClusterReading = Candidate.BoundRegionCluster;
    ArrivedDatagrams.clear();
    RoomActors.clear();
    PacketsTransmitted = 0u;
    PacketsReceived = 0u;
    // 🔴 The redaction pass proves the token cannot reach an operator reading
    RedactedDiagnostic = RedactCredentialText(
        "photon=configured; room=" + Configuration.RoomName +
        "; region=" + std::string(InspectRelayClusterCode(Configuration.BoundRegionCluster)) +
        "; token=" + Configuration.EpicIdentityJwtToken);
    ResolveRoomPhase(PhotonRoomPhase::Ready, RedactedDiagnostic);
    return true;
}

void PhotonRealtimeTransport::AttachSimulatedBridgeSwitch(LoopbackPacketSwitch* BridgeSwitch, uint32_t LocalEndpointIdentifier) noexcept
{
    SimulatedBridge = BridgeSwitch;
    LocalEndpoint   = (LocalEndpointIdentifier != 0u) ? LocalEndpointIdentifier : 1u;
}

void PhotonRealtimeTransport::ScrubIdentityToken() noexcept
{
    if (!Configuration.EpicIdentityJwtToken.empty())
    {
        ZeroSensitiveBytes(std::span<char>(Configuration.EpicIdentityJwtToken.data(), Configuration.EpicIdentityJwtToken.size()));
        Configuration.EpicIdentityJwtToken.clear();
    }
    AuthConfigured = false;
    if (RoomPhase != PhotonRoomPhase::Failed)
        RoomPhase = PhotonRoomPhase::Unconfigured;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  CHANNEL CONTROL
//------------------------------------------------------------------------------------------------------------------------

bool PhotonRealtimeTransport::OpenChannel() noexcept
{
    if (!AuthConfigured)
    {
        RedactedDiagnostic = "photon=open_refused; reason=not_configured";
        return false;
    }
    if (SimulatedBridge != nullptr)
    {
        ChannelOpen = true;
        ResolveRoomPhase(PhotonRoomPhase::Joined, "photon=joined_simulated_packet_switch");
        return true;
    }
    if (Cloud->Client != nullptr)
    {
        ChannelOpen = true;
        return true;
    }
    ChannelOpen = true;
    return IssueCloudConnect();
}

bool PhotonRealtimeTransport::IssueCloudConnect() noexcept
{
    try
    {
        Cloud->Client = std::make_unique<ExitGames::LoadBalancing::Client>(
            Cloud->Reception,
            ExitGames::Common::JString(Configuration.ApplicationIdentifier.c_str()),
            ExitGames::Common::JString(Configuration.ApplicationVersion.c_str()));
    }
    catch (...)
    {
        Cloud->Client.reset();
        FailRoom("photon=open_refused; reason=client_construction_failed");
        return false;
    }

    // 📝 Epic custom authentication: the token travels inside the auth parameters only, never through a log
    std::string Parameters = "token=";
    Parameters += Configuration.EpicIdentityJwtToken;
    ExitGames::LoadBalancing::AuthenticationValues Authentication;
    Authentication.setType(ExitGames::LoadBalancing::CustomAuthenticationType::EPIC);
    Authentication.setParameters(ExitGames::Common::JString(Parameters.c_str()));
    ExitGames::LoadBalancing::ConnectOptions Options;
    Options.setAuthenticationValues(Authentication);
    Options.setUseBackgroundSendReceiveThread(false);
    Cloud->ConnectElapsedSeconds = 0.0;
    if (!Cloud->Client->connect(Options))
    {
        FailRoom("photon=connect_refused; reason=dispatch_rejected");
        return false;
    }
    ResolveRoomPhase(PhotonRoomPhase::Connecting, "photon=connecting; epic_authentication_in_flight");
    return true;
}

void PhotonRealtimeTransport::CloseChannel() noexcept
{
    if (Cloud->Client != nullptr)
    {
        // 🔴 Leave the room before dropping the connection so the cloud slot is released
        if (RoomPhase == PhotonRoomPhase::Joined)
            (void)Cloud->Client->opLeaveRoom(false, true);
        Cloud->Client->disconnect();
        Cloud->Client->service();
        Cloud->Client.reset();
    }
    ChannelOpen = false;
    LocalRoomActor = 0u;
    RoomActors.clear();
    ArrivedDatagrams.clear();
    if (RoomPhase == PhotonRoomPhase::Joined || RoomPhase == PhotonRoomPhase::Joining ||
        RoomPhase == PhotonRoomPhase::Connecting)
        RoomPhase = PhotonRoomPhase::Disconnected;
}

void PhotonRealtimeTransport::AdvanceChannel(double Δt) noexcept
{
    if (Cloud->Client == nullptr)
        return;
    if ((RoomPhase == PhotonRoomPhase::Connecting || RoomPhase == PhotonRoomPhase::Joining) && Δt > 0.0)
    {
        Cloud->ConnectElapsedSeconds += Δt;
        if (Cloud->ConnectElapsedSeconds >= CloudConnectTimeoutSeconds)
        {
            Cloud->Client->disconnect();
            FailRoom("photon=connect_timeout; reason=no_cloud_completion");
            return;
        }
    }
    Cloud->Client->service();
}

//------------------------------------------------------------------------------------------------------------------------
//                                                 CLOUD CALLBACK INTAKE
//------------------------------------------------------------------------------------------------------------------------

void PhotonRealtimeTransport::ResolveRoomPhase(PhotonRoomPhase Phase, std::string_view Diagnostic)
{
    RoomPhase = Phase;
    RedactedDiagnostic = std::string(Diagnostic);
}

void PhotonRealtimeTransport::FailRoom(std::string_view RedactedCause) noexcept
{
    ResolveRoomPhase(PhotonRoomPhase::Failed, RedactedCause);
}

void PhotonRealtimeTransport::IntakeCloudConnected(std::string_view RegionCluster, std::string_view Diagnostic)
{
    if (RoomPhase != PhotonRoomPhase::Connecting)
        return;
    ResolveRoomPhase(PhotonRoomPhase::Joining,
        "photon=authenticated; region=" + std::string(Diagnostic) + "; cluster=" + std::string(RegionCluster));
    if (Cloud->Client == nullptr)
        return;
    ExitGames::LoadBalancing::RoomOptions Options;
    Options.setIsVisible(true);
    Options.setIsOpen(true);
    Options.setMaxPlayers(Configuration.MaximumRoomOccupants);
    if (!Cloud->Client->opJoinOrCreateRoom(ExitGames::Common::JString(Configuration.RoomName.c_str()), Options))
        FailRoom("photon=join_room_refused; reason=dispatch_rejected");
}

void PhotonRealtimeTransport::IntakeCloudFailed(std::string_view Diagnostic)
{
    if (RoomPhase == PhotonRoomPhase::Failed)
        return;
    FailRoom(Diagnostic);
    ChannelOpen = false;
}

void PhotonRealtimeTransport::IntakeRoomJoined(uint32_t RoomActorIdentifier, std::string_view Diagnostic)
{
    LocalRoomActor = RoomActorIdentifier;
    ChannelOpen = true;
    // 📝 The local endpoint is bound to its own cloud actor so a looped-back event resolves to itself
    BindRoomActor(RoomActorIdentifier, LocalEndpoint);
    ResolveRoomPhase(PhotonRoomPhase::Joined, Diagnostic);
}

void PhotonRealtimeTransport::IntakeRoomDisconnected(std::string_view Diagnostic)
{
    ChannelOpen = false;
    LocalRoomActor = 0u;
    RoomActors.clear();
    ResolveRoomPhase(PhotonRoomPhase::Disconnected, Diagnostic);
}

void PhotonRealtimeTransport::IntakeRoomEvent(uint32_t RoomActorIdentifier, std::span<const uint8_t> WireBytes)
{
    if (WireBytes.empty())
        return;
    const uint32_t SourceEndpoint = QueryEndpointForRoomActor(RoomActorIdentifier);
    if (SourceEndpoint == 0u)
        return;
    PacketDatagram Arrived{};
    Arrived.PeerEndpointIdentifier = SourceEndpoint;
    Arrived.Channel = DeliveryChannel::UnreliableSequenced;
    Arrived.WireBytes.assign(WireBytes.begin(), WireBytes.end());
    ArrivedDatagrams.push_back(std::move(Arrived));
    ++PacketsReceived;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   ROOM ACTOR ROSTER
//------------------------------------------------------------------------------------------------------------------------

void PhotonRealtimeTransport::BindRoomActor(uint32_t RoomActorIdentifier, uint32_t EndpointIdentifier) noexcept
{
    if (RoomActorIdentifier == 0u || EndpointIdentifier == 0u)
        return;
    for (PhotonEndpointMapping& Mapping : RoomActors)
    {
        if (Mapping.RoomActorIdentifier == RoomActorIdentifier)
        {
            Mapping.EndpointIdentifier = EndpointIdentifier;
            return;
        }
    }
    RoomActors.push_back(PhotonEndpointMapping{RoomActorIdentifier, EndpointIdentifier});
}

uint32_t PhotonRealtimeTransport::QueryEndpointForRoomActor(uint32_t RoomActorIdentifier) const noexcept
{
    for (const PhotonEndpointMapping& Mapping : RoomActors)
    {
        if (Mapping.RoomActorIdentifier == RoomActorIdentifier)
            return Mapping.EndpointIdentifier;
    }
    return 0u;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  PACKET TRANSPORT
//------------------------------------------------------------------------------------------------------------------------

bool PhotonRealtimeTransport::TransmitDatagram(
    uint32_t                 TargetEndpointIdentifier,
    DeliveryChannel          Channel,
    std::span<const uint8_t> WireBytes)
{
    if (!ChannelOpen || WireBytes.empty() || WireBytes.size() > PhotonMaximumEventBytes)
        return false;
    if (SimulatedBridge != nullptr)
    {
        if (SimulatedBridge->EnqueueFlightDatagram(LocalEndpoint, TargetEndpointIdentifier, Channel, WireBytes))
        {
            ++PacketsTransmitted;
            return true;
        }
        return false;
    }
    if (Cloud->Client == nullptr || RoomPhase != PhotonRoomPhase::Joined)
        return false;
    // 📝 Room broadcasts reach every occupant; the 'FP1' envelope identifies the intended endpoint
    const bool Reliable = Channel != DeliveryChannel::UnreliableSequenced;
    auto* Bytes = reinterpret_cast<nByte*>(const_cast<uint8_t*>(WireBytes.data()));
    if (!Cloud->Client->opRaiseEvent(Reliable, Bytes, static_cast<int>(WireBytes.size()), ReplicationEventCode))
        return false;
    ++PacketsTransmitted;
    return true;
}

bool PhotonRealtimeTransport::ReceiveDatagram(PacketDatagram& OutDatagram)
{
    if (SimulatedBridge != nullptr)
        return ChannelOpen && SimulatedBridge->PopArrivedDatagram(LocalEndpoint, OutDatagram);
    if (ArrivedDatagrams.empty())
        return false;
    OutDatagram = std::move(ArrivedDatagrams.front());
    ArrivedDatagrams.pop_front();
    return true;
}

bool PhotonRealtimeTransport::QueryChannelReady() const noexcept
{
    if (SimulatedBridge != nullptr)
        return AuthConfigured;
    return AuthConfigured && Cloud->Client != nullptr && RoomPhase == PhotonRoomPhase::Joined;
}

} // namespace Frontier::NetworkingSpace
