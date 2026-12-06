/*============================================================================================================================================
                                                            EPICONLINETRANSPORT.H
============================================================================================================================================*/
// Epic Online Services Auth/Connect identity, P2P packet transport, and Sessions fallback.

#pragma once

#include "Engine/NetworkingSpace/Policies/AuthenticationScopePolicy.h"
#include "Engine/NetworkingSpace/Transports/LoopbackTransport.h"
#include "Engine/NetworkingSpace/Transports/TransportInterface.h"

#include <cstdint>
#include <memory>
#include <span>
#include <string>
#include <string_view>

namespace Frontier::NetworkingSpace
{

enum class EpicLoginMethod : uint8_t
{
    AutomaticSavedProfile,   // [-] - Saved refresh token first, one Account Portal fallback when the token is absent or rejected
    AccountPortalAlways,     // [-] - Skip the saved token and open the Epic Account Portal every launch
    DeveloperCredential,     // [-] - Local developer identity (host:port + credential name); never a shipped-player path
};

struct EpicSessionCredentials
{
    std::string     ProductIdentifier{};
    std::string     SandboxIdentifier{};
    std::string     DeploymentIdentifier{};
    std::string     ClientIdentifier{};
    std::string     ClientSecret{}; // Local secret only. Never put this in project TOML or source control.
    std::string     ProductName{"Frontier"};
    std::string     ProductVersion{"1.0.0"};
    std::string     EncryptionHexKey{};
    uint32_t        RequestedScopeMask = static_cast<uint32_t>(IdentityScopeMask::EnableMandatoryPortalMask);
    EpicLoginMethod LoginMethod       = EpicLoginMethod::AutomaticSavedProfile;
    bool            EnableEpicOverlay = true;                    // [-] - Account Portal browser window vs. headless PIN grant
    std::string     DeveloperHost     = "localhost:6547";        // [-] - Developer login identity host (Developer method only)
    std::string     DeveloperName     {};                        // [-] - Developer login credential name (Developer method only)
};

struct EpicAccountReading
{
    bool        ProfileQueried  = false; // [-] - A profile query reached EOS and completed
    std::string DisplayName     {};      // [-] - Portal display name (empty until the query completes)
    std::string CountryCode     {};      // [-] - ISO country code granted by the mandatory scope
    std::string PreferredLanguage {};    // [-] - ISO 639 preferred language
};

enum class EpicIdentityPhase : uint8_t
{
    Unconfigured,
    PlatformReady,
    AuthPending,
    ConnectPending,
    ProductUserConsentRequired,
    Authenticated,
    Failed,
};

enum class EpicSessionPhase : uint8_t
{
    None,
    Creating,
    Ready,
    Starting,
    Searching,
    Joining,
    Registering,
    Active,
    Leaving,
    Failed,
};

class EpicOnlineTransport final
{
public:
    EpicOnlineTransport();
    ~EpicOnlineTransport() noexcept;

    EpicOnlineTransport(const EpicOnlineTransport&) = delete;
    EpicOnlineTransport& operator=(const EpicOnlineTransport&) = delete;
    EpicOnlineTransport(EpicOnlineTransport&&) = delete;
    EpicOnlineTransport& operator=(EpicOnlineTransport&&) = delete;

    [[nodiscard]] bool ConfigureCredentials(const EpicSessionCredentials& Credentials);
    [[nodiscard]] bool InitializeSdk() noexcept;
    [[nodiscard]] bool BeginEpicLogin() noexcept;
    [[nodiscard]] bool BeginEpicAccountPortalLogin() noexcept;
    [[nodiscard]] bool ResolveProductUserConsent(bool CreateNewProductUser) noexcept;
    void               SignOut() noexcept;
    void               SignOutAndForgetSavedProfile() noexcept;
    [[nodiscard]] EpicIdentityPhase QueryIdentityPhase() const noexcept { return IdentityPhase; }
    [[nodiscard]] std::string_view QueryProductUserIdentifier() const noexcept { return ProductUserIdentifier; }
    [[nodiscard]] std::string_view QueryEpicAccountIdentifier() const noexcept { return EpicAccountIdentifier; }
    [[nodiscard]] EpicLoginMethod  QueryActiveLoginMethod() const noexcept { return ActiveLoginMethod; }
    [[nodiscard]] bool             QuerySavedProfileFallbackUsed() const noexcept { return SavedProfileFallbackUsed; }
    [[nodiscard]] bool             QueryLoginTimedOut() const noexcept { return LoginTimedOut; }
    [[nodiscard]] std::string       CopyEpicIdentityJwt() const;

    [[nodiscard]] bool          ReadAccountProfile() noexcept;
    [[nodiscard]] bool          QuerySessionRegistrationDegraded() const noexcept { return SessionRegistrationDegraded; }
    [[nodiscard]] std::string_view InspectSessionRegistrationNote() const noexcept { return SessionRegistrationNote; }
    [[nodiscard]] EpicAccountReading InspectAccountProfile() const noexcept { return AccountProfile; }

    [[nodiscard]] bool RegisterPeer(uint32_t EndpointIdentifier, std::string_view ProductUserIdentifier);
    void               UnregisterPeer(uint32_t EndpointIdentifier) noexcept;
    void               AttachSimulatedBridgeSwitch(LoopbackPacketSwitch* BridgeSwitch, uint32_t LocalEndpointIdentifier) noexcept;

    [[nodiscard]] bool CreateMatchSession(std::string_view SessionName, std::string_view BucketIdentifier, uint32_t MaxPlayers) noexcept;
    [[nodiscard]] bool StartMatchSession() noexcept;
    [[nodiscard]] bool SearchMatchSessions(std::string_view BucketIdentifier, uint32_t MaxResults = 16u) noexcept;
    [[nodiscard]] bool JoinMatchSession(uint32_t SearchResultIndex, std::string_view LocalSessionName) noexcept;
    [[nodiscard]] bool LeaveMatchSession() noexcept;
    [[nodiscard]] EpicSessionPhase QuerySessionPhase() const noexcept { return SessionPhase; }
    [[nodiscard]] uint32_t QuerySessionSearchResultCount() const noexcept { return SessionSearchResultCount; }
    [[nodiscard]] std::string_view QueryActiveSessionName() const noexcept { return ActiveSessionName; }

    void               ScrubSensitiveCredentials() noexcept;
    [[nodiscard]] bool OpenChannel() noexcept;
    void               CloseChannel() noexcept;
    void               AdvanceChannel(double Δt) noexcept;

    [[nodiscard]] bool TransmitDatagram(
        uint32_t                 TargetEndpointIdentifier,
        DeliveryChannel          Channel,
        std::span<const uint8_t> WireBytes);
    [[nodiscard]] bool ReceiveDatagram(PacketDatagram& OutDatagram);

    [[nodiscard]] TransportChannelCategory QueryChannelCategory() const noexcept { return TransportChannelCategory::EpicOnline; }
    [[nodiscard]] bool QueryChannelOperational() const noexcept { return ChannelOpen; }
    [[nodiscard]] bool QueryChannelReady() const noexcept;
    [[nodiscard]] static bool QuerySdkCompiled() noexcept;
    [[nodiscard]] std::string_view InspectRedactedDiagnostic() const noexcept { return RedactedDiagnostic; }

private:
    [[nodiscard]] bool IssueEpicLogin() noexcept;

    struct SdkState;
    std::unique_ptr<SdkState> Sdk;
    EpicSessionCredentials Credentials{};
    LoopbackPacketSwitch* SimulatedBridge = nullptr;
    uint32_t LocalEndpoint = 1u;
    EpicIdentityPhase IdentityPhase = EpicIdentityPhase::Unconfigured;
    EpicSessionPhase SessionPhase = EpicSessionPhase::None;
    EpicLoginMethod ActiveLoginMethod = EpicLoginMethod::AutomaticSavedProfile;
    EpicAccountReading AccountProfile{};
    std::string ProductUserIdentifier{};
    std::string EpicAccountIdentifier{};
    std::string ActiveSessionName{};
    std::string RedactedDiagnostic{"eos=unconfigured"};
    uint32_t SessionSearchResultCount = 0u;
    bool CredentialsValid = false;
    bool SavedProfileFallbackUsed = false;
    bool LoginTimedOut = false;
    bool SessionRegistrationDegraded = false;
    std::string SessionRegistrationNote{};
    bool ChannelOpen = false;
};

static_assert(PacketTransportChannel<EpicOnlineTransport>, "EpicOnlineTransport must satisfy PacketTransportChannel");

} // namespace Frontier::NetworkingSpace
