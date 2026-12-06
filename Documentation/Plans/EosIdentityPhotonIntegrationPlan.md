# 🧩 EOS Identity Configuration & Photon Realtime Integration Plan (`2026-12-06`)

> **TL;DR**: **Yes (`Y`) — both Google Drive folders are accessible and active.** Using `EOS Flattened` (`1.19.2.1`, folder `1GvNZdsPDj26vF57-h9pHdc6sGJI2BZPb`) and `photon-realtime-core-6.0.0-preview-347` (`RealtimeCore::Matchmaking`, folder `1QoR3DeBGHkP2CmnLAlCLyQSKslfJBtEs`), both the **EOS `1.19.2.1` login/runtime layer** and the **Photon Realtime C++20 room/event transport** are compiled, linked, and verified end-to-end (`305 / 305` CTest assertions passing in **both** open-source stub mode and real dual-SDK mode with `0` warnings; zero proprietary SDK bytes or secrets committed to Git).

---

## 🏁 1. Milestone Ledger

| Step | Component | Status | Verification Evidence |
| :--- | :--- | :---: | :--- |
| **Step 0** | Workspace import from `unassignedinbox/Frontier@arena/a2523367-frontier` | 🟢 | `0` tree delta across `2,926` files (`0c68da7`) |
| **Step 1** | **EOS Login Configuration (`Engine/NetworkingSpace/` + `NetworkCodec`)** | 🟢 | `.NetworkSpace` public IDs + `Frontier.local.ini` / `Charge.local.ini` + `PersistentWithPortalFallback` (`9cd69a3`) |
| **Step 2** | **Google Drive Access & SDK Staging (`EOS Flattened` + `photon-realtime-core-6.0.0-preview-347`)** | 🟢 | **Both folders accessible (`Y`) & staged outside Git**; `libEOSSDK-Linux-Shipping.so` SHA-256 `05c88b7adb10bfe3dc89d133af7318422838ab6909c06dcd3e74bd2af4ac2309` verified |
| **Step 3** | **Real EOS `1.19.2.1` SDK Build & Live `EOS_Platform_Create` Runtime Check** | 🟢 | Fixed `EOS_Sessions_JoinSessionCallbackInfo` ABI mismatch; live `EOS_Initialize` -> `EOS_Platform_Create` -> `EOS_Shutdown` verified (`0` warnings) |
| **Step 4** | **Photon Realtime `6.0.0-preview-347` (`RealtimeClient` + Epic JWT + Room Events)** | 🟢 | **`305 / 305`** assertions passed in **both** Stub mode and Dual-SDK mode + [NetworkingSpaceRoutingExhibit.png](../../Exhibits/Images/NetworkingSpace/NetworkingSpaceRoutingExhibit.png) |

---

## 🧭 2. Google Drive Folder Access & Inventory (`Y / Y`)

| Drive Folder ID | Folder Name | Accessible | Usable | Verified Contents |
| :--- | :--- | :---: | :---: | :--- |
| `1GvNZdsPDj26vF57-h9pHdc6sGJI2BZPb` | **`EOS Flattened`** (`1.19.2.1`) | ✔️ **`Y`** | ✔️ **`Y`** | `Include/` (`80` headers + `Linux/`, `Mac/`, `Windows/`), `Bin/` (`libEOSSDK-Linux-Shipping.so` `26.7 MB`, `EOSSDK-Win64-Shipping.dll` `19.5 MB`, `libEOSSDK-Mac-Shipping.dylib`, `arm64/`, `x64/`), `Lib/` (`EOSSDK-Win64-Shipping.lib`, `EOSSDK-Win64-Shippingarm64.lib`) |
| `1QoR3DeBGHkP2CmnLAlCLyQSKslfJBtEs` | **`photon-realtime-core-6.0.0-preview-347`** | ✔️ **`Y`** | ✔️ **`Y`** | `RealtimeCore/Common/` (`16` C++20 headers), `RealtimeCore/Matchmaking/` (`30` C++20 headers incl. `RealtimeClient.h`, `AuthenticationValues.h`, `CustomAuthenticationType.h`), `RealtimeCore/CAPI/`, `RealtimeCore/cmake/`, `RealtimeCore/lib/{linux,windows,macos,android,ios,tvos,visionos,wasm}/` |

*(No `.local.ini` secret file is stored in Google Drive — `Frontier.local.ini` / `Charge.local.ini` remains purely local beside the executable or repository root and git-ignored.)*

---

## 🏆 3. EOS + Photon Architecture & Security Summary

| Unit | Concrete Mechanism |
| :--- | :--- |
| **`AuthenticationScopePolicy.{h,cpp}`** | Mandatory 4-scope check (`BasicProfile \| FriendsList \| Presence \| Country`); `1..64` printable ASCII `client_id` / `client_secret` check; `Frontier.local.ini` / `Charge.local.ini` (`<= 2048 B`) + `FRONTIER_EOS_*` / `FRONTIER_PHOTON_APP_ID` loader with volatile `ZeroSensitiveBytes` wipe; redacted `ClassifyPlatformDiagnosticMessage`. |
| **`EpicOnlineTransport.{h,cpp}` (`1.19.2.1`)** | `PersistentWithPortalFallback` (`EOS_LCT_PersistentAuth` -> single fallback to `EOS_LCT_AccountPortal`), `DeveloperToolEndpoint`, `CacheDirectory` wiring for `EncryptionKey`, `EOS_Sessions_JoinSessionCallbackInfo` C-ABI alignment against real `1.19.2.1` headers, `EOS_UserInfo` profile reading, and platform-preserving `SignOut()`. |
| **`PhotonRealtimeTransport.{h,cpp}` (`6.0.0-preview-347`)** | Native C++20 `RealtimeCore::Matchmaking::RealtimeClient` adapter: `CustomAuthenticationType::Epic` (`Parameters = "token=<eos_jwt>"` wiped immediately after `Connect()`), `char8_t` (`std::u8string`) UTF-8 boundary helpers, `ResolvePhotonRegionCode` (`us` / `eu` / `asia` / `jp`), `WeakSession`-guarded `DriveCloudRoomJoinCoroutine` (`Connect` -> `SelectRegion` -> `JoinOrCreateRoom`), event codes `101..103` mapped to `DeliveryChannel`, participant-targeted `EventOptions::TargetPlayers`, and live `VerifySdkClientConstruction`. |
| **`PhotonStubTransport.cpp`** | Full ABI parity (`PhotonRoomPhase`, `RegisterParticipantNumber`, `ResolvePhotonRegionCode`, JWT verification & scrubbing) for zero-proprietary-SDK open-source builds. |
| **`NetworkingExtension.{h,cpp}`** | `ConfigureEpicLoginFromDirectory()` merges `.NetworkSpace` + `.local.ini` + env, immediately invokes `EpicChannel.InitializeSdk()` when compiled with `FRONTIER_ENABLE_EOS_SDK=ON` (creating `EOS_HPlatform` and wiping `ClientSecret`/`EncryptionHexKey` from RAM), and `BindPhotonRoomFromEpicIdentity()` forwards the Epic JWT, Product User ID, display name, session room name, and minimax relay cluster into `PhotonChannel`. |

---

## 🛠️ 4. Local CMake & Runtime Activation Reference

```bash
# Configure with locally staged (git-ignored) EOS 1.19.2.1 + Photon Realtime Core 6.0.0-preview-347 packages
cmake -B Build -G Ninja \
  -DFRONTIER_ENABLE_EOS_SDK=ON \
  -DFRONTIER_EOS_SDK_ROOT="<path-to-EOS-Flattened>" \
  -DFRONTIER_ENABLE_PHOTON_SDK=ON \
  -DFRONTIER_PHOTON_SDK_ROOT="<path-to-photon-realtime-core-6.0.0-preview-347>"
```

```ini
# Frontier.local.ini (place beside executable or repo root — git-ignored, <= 2048 B)
version=1
product_id=fbf3442817da41bda43997bd3d87e875
sandbox_id=p-ewz29ujngay2pm7t5twt8drcvbr8ru
deployment_id=bb5140b152114e8b92021b0afd8c9df1
client_id=xyza7891AKjtZj8wTzcmI5F3oc1zLU4s
client_secret=<1..64 printable ASCII secret from Epic Developer Portal>
storage_key=<64-character hex cipher key>
photon_app_id=08ec2e74-b472-42d4-942e-27894128e8fb
login_method=persistent
```
