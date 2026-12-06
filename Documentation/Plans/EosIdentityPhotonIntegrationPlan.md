# 🧩 EOS Identity Configuration & Photon Realtime Integration Plan (`2026-12-06`)

> **TL;DR**: Workspace `unassignedinbox/Frontier` (`arena/a2523367-frontier`, `2,926` files) is imported onto `arena/e55bb220-frontier`, and the **EOS Login Configuration** layer (`Frontier.local.ini` / `Charge.local.ini` loader, `.NetworkSpace` non-secret IDs, `PersistentWithPortalFallback`, `EOS_Platform_Create` storage directory & redacted diagnostic classifier, and `EOS_UserInfo` reading) is implemented and verified (`302 / 302` assertions passing). **Google Drive (`google_drive`) is currently disconnected** — connect Google Drive in Arena to stage the authorized **EOS SDK `1.19.2`**, local credentials, and **Photon Realtime Core `6.0.0-preview-347`** packages.

---

## 🏁 1. Milestone Ledger

| Step | Component | Status | Verification Evidence |
| :--- | :--- | :---: | :--- |
| **Step 0** | Workspace import from `unassignedinbox/Frontier@arena/a2523367-frontier` | 🟢 | `0` tree delta across `2,926` files; pushed to `origin/arena/e55bb220-frontier` |
| **Step 1** | **EOS Login Configuration (`Engine/NetworkingSpace/` + `NetworkCodec`)** | 🟢 | **`302 / 302`** assertions passed (`g++ -std=c++20 -Wall -Wextra -Werror`) + `EpicOnlineTransport.cpp` ABI compile check (`0` warnings) + [NetworkingSpaceRoutingExhibit.png](../../Exhibits/Images/NetworkingSpace/NetworkingSpaceRoutingExhibit.png) |
| **Step 2** | **Google Drive SDK & Local Credential Staging (`EOSSDK` + `.local.ini`)** | 🔴 | Blocked on `google_drive` connector (`status: disconnected` — awaiting user connection) |
| **Step 3** | **Live EOS `1.19.2` SDK Build & Platform / Auth Verification** | 🚧 | Ready to run `-DFRONTIER_ENABLE_EOS_SDK=ON` immediately once Drive files are staged |
| **Step 4** | **Photon Realtime Core `6.0.0-preview-347` (`LoadBalancingClient` + Epic JWT)** | 🚧 | `BindPhotonRoomFromEpicIdentity()` wired; live room/event transport awaits Drive package |

---

## 🏆 2. EOS Credential Configuration Decision Matrix

*Legend — Secret Leak Risk: ✔️ = lowest (best) · Portability & Zero-Re-Entry UX: 🔴 = highest (best).*

| Option | Mechanism | Secret Leak Risk | Portability | Zero-Re-Entry UX | Quality | Rank |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Two-Tier Split (`.NetworkSpace` Public IDs + Git-Ignored `.local.ini` / Env Secrets + `PersistentAuth`)** | Non-secret `ProductId` / `SandboxId` / `DeploymentId` / `ClientId` / `PhotonAppId` in `.NetworkSpace`; `client_secret` & `64`-hex `storage_key` in git-ignored `Frontier.local.ini` (or `Charge.local.ini` / `FRONTIER_EOS_*`); `PersistentAuth` tried first with single fallback to `AccountPortal` | ✔️ | 🔴 | 🔴 | ⭐⭐⭐⭐⭐ | 🥇 🏆 |
| Environment Variables Only (`FRONTIER_EOS_*`) | Requires shell wrapper on every launch; awkward for portable Windows `.zip` packages | ✔️ | 🚩 | 🚩 | ⭐⭐⭐ | 🥈 |
| Inline Secrets in `.NetworkSpace` / Project TOML | Risks leaking `ClientSecret` and `64`-hex `EncryptionKey` into Git history or build artifacts | 🔴 | 🔴 | 🔴 | ⭐ | 🥉 |

⭐ **Selected & Implemented (`🥇 🏆`)**: Two-Tier Split across `Engine/Codecs/NetworkCodec.{h,cpp}`, `Engine/NetworkingSpace/Policies/AuthenticationScopePolicy.{h,cpp}`, `Engine/NetworkingSpace/Transports/EpicOnlineTransport.{h,cpp}`, and `Engine/NetworkingSpace/NetworkingExtension.{h,cpp}`.

---

## 📝 3. Implemented EOS Login Configuration Mechanics

| Unit | Concrete Mechanism |
| :--- | :--- |
| **`AuthenticationScopePolicy.{h,cpp}`** | Enforces mandatory 4-scope mask (`BasicProfile \| FriendsList \| Presence \| Country`); `VerifyAsciiCredentialToken` (`1..64` printable non-whitespace ASCII, preventing `>64`-char `EOS_Platform_Create` null refusals); `InterpretPortableCredentialText` & `ResolvePortableCredentialFile` (`Frontier.local.ini` + `Charge.local.ini`, `<= 2048 B`, volatile `ZeroSensitiveBytes` wipe); `ResolveEnvironmentCredentials` (`FRONTIER_EOS_*`); and `ClassifyPlatformDiagnosticMessage` (redacted enum categories, zero raw SDK strings/paths). |
| **`NetworkCodec.{h,cpp}`** | Round-trips non-secret `EpicProductIdentifier`, `EpicSandboxIdentifier`, `EpicDeploymentIdentifier`, `EpicClientIdentifier`, `PhotonApplicationIdentifier`, and `EnablePersistentAutoLogin` inside `.NetworkSpace` `[.SessionRouting]`; byte-verified free of secret fields. |
| **`EpicOnlineTransport.{h,cpp}` & `EpicStubTransport.cpp`** | Supports `EpicLoginCredentialMethod::PersistentWithPortalFallback` (`EOS_LCT_PersistentAuth` -> single automatic fallback to `EOS_LCT_AccountPortal`, terminal stop on `EOS_Canceled`), `AccountPortalInteractive`, and `DeveloperToolEndpoint` (`EOS_LCT_Developer`); populates `EOS_Platform_Options::CacheDirectory` when `EncryptionHexKey` is set; guards all callbacks with `EOS_EResult_IsOperationComplete`; queries in-memory `EOS_UserInfo` (`EpicSignedInProfileReading`); and preserves `PlatformReady` across `SignOut()`. |
| **`NetworkingExtension.{h,cpp}`** | Adds `ConfigureEpicLoginFromDirectory`, `BeginEpicAuthentication`, `RevokeEpicPersistentAuthentication`, and `BindPhotonRoomFromEpicIdentity` (copies Epic JWT into `PhotonChannel` and immediately wipes temporary buffer). |
| **`.gitignore`** | Excludes `**/*.local.ini` alongside `**/ProjectSettings.local.toml` and `**/*.secrets.toml`. |

### Portable `Frontier.local.ini` / `Charge.local.ini` Format (`<= 2048 B`, Git-Ignored)

```ini
# Place beside Frontier.exe / AutoSpace.exe or in repository root (never committed to Git)
version=1
product_id=fbf3442817da41bda43997bd3d87e875
sandbox_id=p-ewz29ujngay2pm7t5twt8drcvbr8ru
deployment_id=bb5140b152114e8b92021b0afd8c9df1
client_id=xyza7891AKjtZj8wTzcmI5F3oc1zLU4s
client_secret=<1..64 printable ASCII secret from Drive / Epic Portal>
storage_key=<optional 64-character hex cipher key>
photon_app_id=08ec2e74-b472-42d4-942e-27894128e8fb
login_method=persistent
```

*(Existing 4-line `Charge.local.ini` files containing `version=1`, `client_id`, `client_secret`, and `storage_key` are also accepted directly without modification.)*

---

## 🏴 4. Required Google Drive Inputs (Next Turn)

Once **Google Drive** is connected in Arena, we will locate and stage (outside Git, SHA-256 verified):

| Package / File in Google Drive | Local Staging Path (Git-Ignored) | Purpose |
| :--- | :--- | :--- |
| **EOS SDK `1.19.2` Flattened Folder / Archive** (`Include/`, `Lib/`, `Bin/`) | `ExternalPackages/eos-sdk/` (`-DFRONTIER_ENABLE_EOS_SDK=ON`) | Compiles & links live `EpicOnlineTransport.cpp` (`libEOSSDK-Linux-Shipping.so` / `EOSSDK-Win64-Shipping.dll`) and runs live `EOS_Platform_Create` verification |
| **`Charge.local.ini` / `Frontier.local.ini`** (if stored in Drive) | Local runtime path (never committed; `.gitignore`-protected) | Supplies authorized `client_secret` & `64`-hex `storage_key` for live EOS platform & login checks |
| **Photon Realtime Core `6.0.0-preview-347`** (`RealtimeCore/` `/MD` x64) | `ExternalPackages/photon-sdk/` (`-DFRONTIER_ENABLE_PHOTON_SDK=ON`) | Completes `PhotonRealtimeTransport.cpp` (`LoadBalancing::Client`, Epic JWT custom auth, regional cluster connect, room join/create, and `'FP1'` datagram relay) |
