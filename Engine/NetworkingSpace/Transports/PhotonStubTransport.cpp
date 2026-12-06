/*============================================================================================================================================
                                                           PHOTONSTUBTRANSPORT.CPP
============================================================================================================================================*/
// 🧩 Open-source zero-proprietary-SDK Photon Realtime stub enforcing Epic JWT verification, token scrubbing, and failover routing

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/NetworkingSpace/Transports/PhotonRealtimeTransport.h"

#include <algorithm>

namespace Frontier::NetworkingSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                   OPAQUE CLOUD STATE
//------------------------------------------------------------------------------------------------------------------------

struct PhotonRealtimeTransport::CloudState {};

//------------------------------------------------------------------------------------------------------------------------
//                                                    LIFECYCLE
//------------------------------------------------------------------------------------------------------------------------

PhotonRealtimeTransport::PhotonRealtimeTransport() : Cloud(std::make_unique<CloudState>()) {}

PhotonRealtimeTransport::~PhotonRealtimeTransport() noexcept
{
    CloseChannel();
    ScrubIdentityToken();
}

bool PhotonRealtimeTransport::QuerySdkCompiled() noexcept
{
    return false;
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
    if (!ApplicationIdentifierAccepted || !VerifyJwtTokenCharacters(Candidate.EpicIdentityJwtToken) ||
        Candidate.RoomName.empty() || Candidate.MaximumRoomOccupants < 2u)
    {
        AuthConfigured     = false;
        RoomPhase          = PhotonRoomPhase::Unconfigured;
        RedactedDiagnostic = "photon=stub_rejected_invalid_configuration";
        return false;
    }

    Configuration       = Candidate;
    AuthConfigured      = true;
    BoundClusterReading = Candidate.BoundRegionCluster;
    ArrivedDatagrams.clear();
    RoomActors.clear();
    PacketsTransmitted = 0u;
    PacketsReceived    = 0u;
    RedactedDiagnostic = RedactCredentialText(
        "photon=stub_validated; region=" + std::string(InspectRelayClusterCode(Configuration.BoundRegionCluster)) +
        "; id_token=" + Configuration.EpicIdentityJwtToken);
    // 🔴 The stub never claims a cloud room; it reports exactly what it can do
    ResolveRoomPhase(PhotonRoomPhase::Ready, RedactedDiagnostic + "; sdk_not_compiled; cloud_room_unavailable");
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
    if (SimulatedBridge == nullptr)
    {
        RedactedDiagnostic = "photon=open_refused; reason=sdk_not_compiled";
        return false;
    }
    ChannelOpen = true;
    ResolveRoomPhase(PhotonRoomPhase::Joined, "photon=joined_simulated_packet_switch");
    return true;
}

void PhotonRealtimeTransport::CloseChannel() noexcept
{
    ChannelOpen    = false;
    LocalRoomActor = 0u;
    RoomActors.clear();
    ArrivedDatagrams.clear();
    if (RoomPhase == PhotonRoomPhase::Joined)
        RoomPhase = PhotonRoomPhase::Disconnected;
}

void PhotonRealtimeTransport::AdvanceChannel([[maybe_unused]] double Δt) noexcept {}

bool PhotonRealtimeTransport::IssueCloudConnect() noexcept
{
    RedactedDiagnostic = "photon=open_refused; reason=sdk_not_compiled";
    return false;
}

void PhotonRealtimeTransport::ResolveRoomPhase(PhotonRoomPhase Phase, std::string_view Diagnostic)
{
    RoomPhase          = Phase;
    RedactedDiagnostic = std::string(Diagnostic);
}

void PhotonRealtimeTransport::FailRoom(std::string_view RedactedCause) noexcept
{
    ResolveRoomPhase(PhotonRoomPhase::Failed, RedactedCause);
}

void PhotonRealtimeTransport::IntakeCloudConnected([[maybe_unused]] std::string_view RegionCluster, [[maybe_unused]] std::string_view Diagnostic) {}

void PhotonRealtimeTransport::IntakeCloudFailed([[maybe_unused]] std::string_view Diagnostic) {}

void PhotonRealtimeTransport::IntakeRoomJoined([[maybe_unused]] uint32_t RoomActorIdentifier, [[maybe_unused]] std::string_view Diagnostic) {}

void PhotonRealtimeTransport::IntakeRoomDisconnected([[maybe_unused]] std::string_view Diagnostic) {}

void PhotonRealtimeTransport::IntakeRoomEvent([[maybe_unused]] uint32_t RoomActorIdentifier, [[maybe_unused]] std::span<const uint8_t> WireBytes) {}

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
    if (!ChannelOpen || SimulatedBridge == nullptr || WireBytes.empty())
        return false;
    if (!SimulatedBridge->EnqueueFlightDatagram(LocalEndpoint, TargetEndpointIdentifier, Channel, WireBytes))
        return false;
    ++PacketsTransmitted;
    return true;
}

bool PhotonRealtimeTransport::ReceiveDatagram(PacketDatagram& OutDatagram)
{
    if (!ChannelOpen || SimulatedBridge == nullptr)
        return false;
    return SimulatedBridge->PopArrivedDatagram(LocalEndpoint, OutDatagram);
}

bool PhotonRealtimeTransport::QueryChannelReady() const noexcept
{
    return AuthConfigured;
}

} // namespace Frontier::NetworkingSpace
