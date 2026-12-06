# Epic Identity & Photon Realtime — Bringup Report

> **Branch**: `arena/9b82f2aa-frontier`
> **Scope**: finish the EOS sign-in path, then the Photon Realtime cloud-room path, inside `Engine/NetworkingSpace/`.
> **Status**: both transports now carry a complete, compiling implementation; live cloud runs still need the proprietary SDK binaries and Dev Portal credentials staged locally.

---

## 1. What changed (decision summary)

| Question | Answer in this pass |
| :--- | :--- |
| Did the EOS transport work at all? | It was close: it **did not compile** against a real EOS 1.19 header set, and it could only sign in through the browser portal. Both are fixed. |
| Does sign-in survive a second launch? | Yes. Saved-profile login is now the default, with exactly one Account Portal fallback when the token is absent or revoked. |
| Is there any silent account creation? | No. `EOS_InvalidUser` still parks at `ProductUserConsentRequired` for an explicit 180 s decision. |
| Was Photon real? | No — `PhotonRealtimeTransport.cpp` validated configuration and then only wrote to a loopback test switch. It is now a real Realtime client. |
| Can the no-SDK build lie? | No. Both stubs report `sdk_not_compiled` / `cloud_room_unavailable` and never claim an authenticated identity or a joined cloud room. |

---

## 2. Epic Online Services — what was broken

| Defect | Evidence | Fix |
| :--- | :--- | :--- |
| **Would not compile** | `EOS_Sessions_JoinSessionCallbackInfo` has no `SessionName` member in `eos_sessions_types.h` (1.19) | Uses the locally requested session name that the transport already owns |
| Portal-only sign-in | Only `EOS_LCT_AccountPortal` was issued, so every launch opened the browser | `EpicLoginMethod` (`AutomaticSavedProfile` / `AccountPortalAlways` / `DeveloperCredential`) with `BeginEpicLogin()` |
| No saved-token fallback | A first run or revoked token failed the whole sign-in | One `EOS_LCT_PersistentAuth` → portal fallback, recorded in `QuerySavedProfileFallbackUsed()` |
| PIN-grant progress treated as terminal | `EOS_Auth_PinGrantCode` etc. fell into the failure branch | `EOS_EResult_IsOperationComplete` gates every Auth/Connect/Session callback |
| No way to sign out or forget a device | `SignOut()` released the platform only | `SignOut()` (keeps configuration) and `SignOutAndForgetSavedProfile()` (`EOS_Auth_DeletePersistentAuth`) |
| No identity visible to UI | Only the product-user id existed | `EpicAccountIdentifier` plus `ReadAccountProfile()` → `EpicAccountReading` (display name, country, language) |
| No sign-in timeout | A closed portal hung forever | 300 s `AccountPortalLoginTimeoutSeconds` watchdog through `AdvanceChannel` |
| Session registration policy was dead code | `EvaluateSessionRegistrationPolicy` was never called by the transport | `RegisterPlayers` after start/join; `EOS_ClientPolicyMissingAction` degrades to an unregistered lifecycle run |

`AdvanceChannel` continues to tick `EOS_Platform_Tick` even when Photon or UDP carries the packets, so Auth/Connect/Sessions callbacks always complete.

---

## 3. Photon Realtime — what was missing

| Area | Before | Now |
| :--- | :--- | :--- |
| Client | None; configuration was stored and dropped | `ExitGames::LoadBalancing::Client` with `CustomAuthenticationType::EPIC` and `token=<Epic JWT>` |
| Room | `OpenChannel()` just set a flag | `opJoinOrCreateRoom` with the configured room name, visibility, and occupant ceiling |
| Events | Nothing | `opRaiseEvent` on event code `1`; inbound `FP1` datagrams are queued as `PacketDatagram` |
| Identity | Actor numbers ignored | `BindRoomActor` maps cloud actors onto Frontier endpoint slots; unmapped actors are dropped |
| Failure handling | None | `PhotonRoomPhase` (8 phases) plus `DisconnectCause` readings such as `cloud_ccu_limit`, `identity_token_expired`, `epic_authentication_refused` |
| Timeout | None | 30 s connect budget covering nameserver + auth + join |
| Teardown | Flag reset | `opLeaveRoom` before `disconnect()` so the cloud slot is released |
| Build config | `RealtimeCore::Matchmaking` linked, headers never included | CMake applies the package include set and defines `_EG_WINDOWS_PLATFORM` / `_EG_APPLE_PLATFORM` / `_EG_ANDROID_PLATFORM` / `_EG_LINUX_PLATFORM` as the headers require |

---

## 4. New readiness rule (UI contract)

`Policies/SignedInSessionPolicy` is SDK-free, so the editor UI, the stub build, and CI share one rule:

```
PlatformNotCompiled → CredentialsMissing → SignInRequired → SignInInFlight
      → ConsentRequired → SignInRefused → ProductUserPending
      → TransportNotLinked → SessionReady
```

Each outcome carries `SignInControlVisible`, `ConsentPromptVisible`, and one `NextStepDirective` (for example `ask_player_to_create_or_decline_product_user`). `NetworkingExtension::EvaluateSignedInSessionReadiness()` feeds it from live transport state.

---

## 5. Credentials handling

- Copy `Configuration/EpicLogin.template.toml` → `Configuration/EpicLogin.secrets.toml`. The existing `**/*.secrets.toml` ignore rule already covers it (verified with `git check-ignore`).
- `Codecs::LoadEpicLoginDocument` decodes flat `Key = "Value"` lines, accepts an optional `[EpicIdentity]` header, and refuses placeholder or over-long secrets.
- Diagnostics name keys only (`client_secret_refused_placeholder_or_bounds`); the secret value is never echoed.
- The client secret is zeroed right after `EOS_Platform_Create`; Epic JWTs are zeroed on sign-out and on Photon token scrub.

---

## 6. Verification performed here

| Check | Result |
| :--- | :--- |
| `EpicOnlineTransport.cpp` against real EOS **1.19.1** headers | compiles (0 errors) |
| `PhotonRealtimeTransport.cpp` against real Photon Realtime **5.0.14** headers | compiles (0 errors) |
| Stubs, `NetworkingExtension`, `EpicLoginCodec`, `SignedInSessionPolicy`, `NetworkingSpaceValidation` | compile (0 errors) |
| Readiness + document runner (14 assertions) | all pass |
| Photon room runner (17 assertions: config refusal, redaction, switch join, actor binding, datagram round trip) | all pass |
| `Exhibits/NetworkingSpaceValidation` | 14 sign-in + 6 Photon assertions added (compile-verified) |

Header sets used for compile proof came from public mirrors of the vendor headers and are **not** committed; the SDK binaries remain external as the repository requires.

---

## 7. Remaining work (blocked, not skipped)

| Item | Why it is blocked | What unblocks it |
| :--- | :--- | :--- |
| Live Epic sign-in (saved profile + portal) | `EOSSDK` binaries are in Drive and this session has **no Google Drive connection** | Connect Drive, then stage `Include/`, `Lib/`, `Bin/` under `ExternalPackages/eos-sdk/` and configure with `-DFRONTIER_ENABLE_EOS_SDK=ON` |
| Live Photon cloud room | Realtime Core 6.0.0-preview-347 ZIP (≈185 MiB) is in Drive; it also exceeds the 100 MiB transfer ceiling | Stage the package locally, configure with `-DFRONTIER_ENABLE_PHOTON_SDK=ON` |
| Real Dev Portal values | Product/Sandbox/Deployment/Client id+secret and a Photon AppId must come from your Epic + Photon dashboards | Fill `Configuration/EpicLogin.secrets.toml` (never commit it) |
| Ephemeral dev port | The client secret is intentionally scrubbed after platform creation, so the ephemeral dev port inherited from the engine can no longer create a second platform | Keep the transport alive for the process lifetime, or capture the port before scrubbing if re-login without a fresh secret is required |
| Lobby + RTC voice, friend roster | Out of scope for this pass (sessions only) | Follow-up step |
| Windows/live smoke run | No CMake toolchain or SDK binaries in this sandbox (compile-only verification) | A Windows machine with the staged SDKs |

---

## 8. Next step

1. Reconnect Google Drive so the EOS SDK folder and the Photon package can be staged (the Photon ZIP needs splitting under 100 MiB, or a direct Package-root upload).
2. Provide the Epic Product/Sandbox/Deployment/Client values and the Photon AppId — the placeholder template shows exactly where they go.
3. Then run: `cmake -DFRONTIER_ENABLE_EOS_SDK=ON -DFRONTIER_EOS_SDK_ROOT=... -DFRONTIER_ENABLE_PHOTON_SDK=ON -DFRONTIER_PHOTON_SDK_ROOT=...` and a live sign-in followed by a two-endpoint room join.
