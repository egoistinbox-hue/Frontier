/*============================================================================================================================================
                                                          PHOTONREALTIMETRANSPORT.H
============================================================================================================================================*/
// 🧩 Photon Realtime cloud room transport: Epic JWT custom authentication, join-or-create room, and replicated event datagrams

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/NetworkingSpace/Policies/AuthenticationScopePolicy.h"
#include "Engine/NetworkingSpace/Policies/TransportSelectionPolicy.h"
#include "Engine/NetworkingSpace/Transports/LoopbackTransport.h"
#include "Engine/NetworkingSpace/Transports/TransportInterface.h"

#include <cstdint>
#include <deque>
#include <memory>
#include <span>
#include <string>
#include <string_view>

namespace Frontier::NetworkingSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class PhotonRoomPhase : uint8_t
{
    Unconfigured = 0, // [-] - No AppId/JWT/room accepted yet
    Ready        = 1, // [-] - Configuration validated; no cloud connection requested
    Connecting   = 2, // [-] - Nameserver handshake and Epic custom authentication in flight
    Joining      = 3, // [-] - Authenticated; join-or-create room in flight
    Joined       = 4, // [-] - In the room; replicated events may flow
    Disconnected = 5, // [-] - Was joined, then left the room or lost the connection
    Failed       = 6, // [-] - Last attempt failed; the redacted cause is in the diagnostic
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct PhotonRoomConfiguration
{
    std::string        ApplicationIdentifier {};                                       // [-] - Non-secret Photon AppId GUID
    std::string        EpicIdentityJwtToken  {};                                       // [-] - Short-lived Epic JWT (scrubbed on close)
    RelayRegionCluster BoundRegionCluster    = RelayRegionCluster::EuCentralFrankfurt; // [-] - Minimax selected global relay cluster
    std::string        RoomName               = "FrontierDevRoom";                     // [-] - Cloud room every Frontier endpoint joins
    std::string        ApplicationVersion     = "1.0";                                 // [-] - Photon application version tag
    uint8_t            MaximumRoomOccupants   = 8u;                                    // [count] - Cloud room slot ceiling
};

struct PhotonEndpointMapping
{
    uint32_t RoomActorIdentifier = 0u; // [-] - Photon room actor number assigned by the cloud
    uint32_t EndpointIdentifier  = 0u; // [-] - Local Frontier endpoint slot bound to that actor
};

//------------------------------------------------------------------------------------------------------------------------
//                                                        CLASSES
//------------------------------------------------------------------------------------------------------------------------

class PhotonRealtimeTransport final
{
public:
    PhotonRealtimeTransport();
    ~PhotonRealtimeTransport() noexcept;

    PhotonRealtimeTransport(const PhotonRealtimeTransport&)            = delete;
    PhotonRealtimeTransport& operator=(const PhotonRealtimeTransport&) = delete;
    PhotonRealtimeTransport(PhotonRealtimeTransport&&) noexcept        = default;
    PhotonRealtimeTransport& operator=(PhotonRealtimeTransport&&) noexcept = default;

    [[nodiscard]] bool ConfigureRoomAuthentication(const PhotonRoomConfiguration& Configuration);
    void               AttachSimulatedBridgeSwitch(LoopbackPacketSwitch* BridgeSwitch, uint32_t LocalEndpointIdentifier) noexcept;
    void               ScrubIdentityToken() noexcept;

    [[nodiscard]] bool OpenChannel() noexcept;
    void               CloseChannel() noexcept;
    void               AdvanceChannel(double Δt) noexcept;

    [[nodiscard]] bool TransmitDatagram(
        uint32_t                 TargetEndpointIdentifier,
        DeliveryChannel          Channel,
        std::span<const uint8_t> WireBytes);

    [[nodiscard]] bool ReceiveDatagram(PacketDatagram& OutDatagram);

    // 📝 Cloud room roster: Photon assigns actor numbers, Frontier maps them onto local endpoint slots
    void               BindRoomActor(uint32_t RoomActorIdentifier, uint32_t EndpointIdentifier) noexcept;
    [[nodiscard]] uint32_t QueryEndpointForRoomActor(uint32_t RoomActorIdentifier) const noexcept;
    [[nodiscard]] uint32_t QueryLocalRoomActor() const noexcept { return LocalRoomActor; }
    [[nodiscard]] uint32_t QueryPacketsTransmitted() const noexcept { return PacketsTransmitted; }
    [[nodiscard]] uint32_t QueryPacketsReceived() const noexcept { return PacketsReceived; }

    [[nodiscard]] TransportChannelCategory QueryChannelCategory() const noexcept { return TransportChannelCategory::PhotonRealtime; }
    [[nodiscard]] bool                     QueryChannelOperational() const noexcept { return ChannelOpen; }
    [[nodiscard]] bool                     QueryChannelReady() const noexcept;
    [[nodiscard]] PhotonRoomPhase          QueryRoomPhase() const noexcept { return RoomPhase; }
    [[nodiscard]] RelayRegionCluster       QueryBoundRegionCluster() const noexcept { return Configuration.BoundRegionCluster; }
    [[nodiscard]] static bool              QuerySdkCompiled() noexcept;
    [[nodiscard]] std::string_view         InspectRedactedDiagnostic() const noexcept { return RedactedDiagnostic; }

    // 📝 Callbacks from the SDK translation unit, kept behind plain arguments so this header stays SDK-free
    void IntakeCloudConnected(std::string_view RegionCluster, std::string_view Diagnostic);
    void IntakeCloudFailed(std::string_view Diagnostic);
    void IntakeRoomJoined(uint32_t RoomActorIdentifier, std::string_view Diagnostic);
    void IntakeRoomDisconnected(std::string_view Diagnostic);
    void IntakeRoomEvent(uint32_t RoomActorIdentifier, std::span<const uint8_t> WireBytes);

private:
    struct CloudState;                              // Photon SDK translation-unit state (opaque here)

    [[nodiscard]] bool IssueCloudConnect() noexcept;
    void               FailRoom(std::string_view RedactedCause) noexcept;
    void               ResolveRoomPhase(PhotonRoomPhase Phase, std::string_view RedactedDiagnostic);

    PhotonRoomConfiguration Configuration   {};
    LoopbackPacketSwitch*   SimulatedBridge = nullptr;
    std::unique_ptr<CloudState> Cloud       {};
    std::deque<PacketDatagram> ArrivedDatagrams {};
    std::vector<PhotonEndpointMapping> RoomActors {};
    RelayRegionCluster      BoundClusterReading = RelayRegionCluster::EuCentralFrankfurt;
    uint32_t                LocalEndpoint   = 1u;
    uint32_t                LocalRoomActor  = 0u;
    uint32_t                PacketsTransmitted = 0u;
    uint32_t                PacketsReceived    = 0u;
    bool                    AuthConfigured  = false;
    bool                    ChannelOpen     = false;
    PhotonRoomPhase         RoomPhase       = PhotonRoomPhase::Unconfigured;
    std::string             RedactedDiagnostic = "photon=unconfigured";
};

static_assert(PacketTransportChannel<PhotonRealtimeTransport>, "PhotonRealtimeTransport must satisfy PacketTransportChannel");

} // namespace Frontier::NetworkingSpace
