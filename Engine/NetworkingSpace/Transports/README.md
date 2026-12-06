# 🧩 `Engine/NetworkingSpace/Transports/`

> **TL;DR**: Four packet transports behind one concept — loopback, sovereign UDP, Epic Online Services P2P (live SDK path), and Photon Realtime (live cloud-room path), each with a no-SDK stub that never claims a cloud connection it does not have.

---

## Files

| File | Purpose |
| :--- | :--- |
| `EpicOnlineTransport.cpp` | EOS SDK-backed sign-in (saved profile, portal, developer), Connect product user, profile reading, P2P datagrams, and Sessions with player registration; compiled only when `FRONTIER_ENABLE_EOS_SDK=ON` |
| `EpicOnlineTransport.h` | SDK-neutral identity/session API, login-method selection, account reading, endpoint-to-ProductUserId mapping, and packet transport |
| `EpicStubTransport.cpp` | Open-source no-SDK implementation; reports sign-in/session APIs unavailable and supports only the explicit loopback test switch |
| `LoopbackTransport.cpp` | Deterministic SplitMix64 intra-application packet switch and zero-socket LoopbackTransport implementation |
| `LoopbackTransport.h` | Deterministic intra-application packet switch with SplitMix64 latency, jitter, reordering, and loss simulation for offline/CI runs |
| `PhotonRealtimeTransport.cpp` | Live Photon Realtime client: Epic JWT `CustomAuthentication`, nameserver connect, join-or-create room, replicated `FP1` event datagrams, actor-to-endpoint roster, 30 s connect watchdog; compiled only when `FRONTIER_ENABLE_PHOTON_SDK=ON` |
| `PhotonRealtimeTransport.h` | SDK-free Photon transport interface, room configuration, room-phase reporting, actor roster binding, and token-scrubbing contract |
| `PhotonStubTransport.cpp` | Open-source zero-proprietary-SDK stub enforcing Epic JWT verification, token scrubbing, and an explicit cloud-room-unavailable reading |
| `SocketTransport.cpp` | Non-blocking BSD/Winsock2 UDP socket, RFC 5389 STUN reflexive discovery, RFC 8439 ChaCha20-Poly1305 AEAD, and zero-key relay |
| `SocketTransport.h` | Sovereign non-blocking OS UDP transport with RFC 5389 STUN NAT discovery, RFC 8439 ChaCha20-Poly1305 AEAD, and stateless relay |
| `TransportInterface.h` | Zero-vtable C++20 PacketTransportChannel concept and canonical wire datagram carrier across all four Frontier transports |

## Namespaces & Primary Types

- **Namespaces**: `Frontier::NetworkingSpace`
- **Primary Types**: `EpicSessionCredentials`, `EpicLoginMethod`, `EpicAccountReading`, `EpicIdentityPhase`, `EpicSessionPhase`, `PhotonRoomConfiguration`, `PhotonRoomPhase`, `PhotonEndpointMapping`, `LoopbackImpairmentProfile`, `IpSocketAddress`, `StatelessRelayRouteEntry`, `PacketDatagram`

---

## Epic Online Services — sign-in lifecycle

| Step | Call | Expected reading |
| :--- | :--- | :--- |
| 1 | `ConfigureCredentials(...)` | `eos=credentials_configured` or `eos=configuration_rejected` |
| 2 | `InitializeSdk()` | `eos=platform_ready` |
| 3 | `BeginEpicLogin()` | saved-profile login first (`eos=saved_profile_login_pending`) |
| 4 | saved token absent/revoked | one automatic portal fallback (`saved_profile_unavailable; falling_back_to_account_portal`) |
| 5 | portal open | `eos=account_portal_waiting_for_player` (PIN-grant progress is not a failure) |
| 6 | account accepted | `eos=authenticated` then Connect product user |
| 7 | new Epic account | `ProductUserConsentRequired` → `ResolveProductUserConsent(true/false)` within 180 s |
| 8 | product user accepted | `eos=authenticated`, display name/country reading requested |
| 9 | failed, cancelled, or 300 s elapsed | `eos=sign_in_refused`, no automatic retry |

- Credentials come from a local identity document, never from source: copy `Configuration/EpicLogin.template.toml` to `Configuration/EpicLogin.secrets.toml` (Git-ignored through the `**/*.secrets.toml` rule) and decode it with `Codecs::LoadEpicLoginDocument`.
- The client secret is scrubbed immediately after platform creation; identity JWTs are scrubbed on sign-out, and neither is written to a project file or diagnostic.
- `SignOutAndForgetSavedProfile()` calls `EOS_Auth_DeletePersistentAuth`, so the next launch requires the portal again.
- Lobby/RTC and friend roster work are **not** part of this transport; sessions are host/search/join/leave only.

## Photon Realtime — room lifecycle

| Phase | Meaning |
| :--- | :--- |
| `Unconfigured` | No valid AppId + Epic JWT + room accepted |
| `Ready` | Configuration validated (stub stops here and reports `cloud_room_unavailable`) |
| `Connecting` | Nameserver handshake with Epic `CustomAuthentication` (`token=<Epic JWT>`) |
| `Joining` | Authenticated; `opJoinOrCreateRoom` in flight |
| `Joined` | In the room; `opRaiseEvent` carries `FP1` datagrams on event code `1` |
| `Disconnected` / `Failed` | Left the room, or the attempt failed (`cause=<n>; reading=<mechanism>`) |

- Build with `-DFRONTIER_ENABLE_PHOTON_SDK=ON -DFRONTIER_PHOTON_SDK_ROOT=<package root>`; CMake links `RealtimeCore::Matchmaking` and defines the `_EG_*_PLATFORM` selector the headers require.
- Cloud actor numbers are mapped onto Frontier endpoint slots through `BindRoomActor`; an unmapped actor's events are dropped rather than guessed.
- The Epic JWT is single-use from the caller's perspective: `ScrubIdentityToken()` zeroes the stored copy, and every reading passes through `RedactCredentialText`.

---

## Build & Verification

- `EpicOnlineTransport.cpp` and `PhotonRealtimeTransport.cpp` are compiled **and syntax-checked** against real SDK headers (EOS `1.19.1`, Photon Realtime `5.0.14`) during development; the SDK packages themselves stay outside Git.
- The no-SDK stubs are the default build and are exercised by `Exhibits/NetworkingSpaceValidation`.
- A live Epic sign-in, a live Photon cloud room, and a real cross-border match still require the proprietary SDK binaries staged locally plus authorized Dev Portal credentials.
