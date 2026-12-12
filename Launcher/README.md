# Frontier Launcher

Unified multi-game launcher for **Frontier Engine** titles (**AutoSpace** active now; **Project: Battlezone** slot queued).

## Shared Credential Flow Across All Games
1. Player signs in **once** in the Launcher (Google via Xsolla, or Epic Account Services).
2. Launcher resolves one canonical `account_id` + `.UserProfile` from `Cloud/Worker`.
3. When launching any game (`AutoSpaceLaunch`, future `BattlezoneLaunch`), the Launcher writes a short-lived `FrontierSession.handoff` file and passes:
   - `-FRONTIER_GAME_ID=<game_id>`
   - `-FRONTIER_CANONICAL_ACCOUNT=<acct_id>`
   - `-FRONTIER_PROFILE_PATH=<.../*.UserProfile>`
   - `-FRONTIER_HANDOFF_FILE=<.../FrontierSession.handoff>`
   - `-AUTH_TYPE=exchangecode -AUTH_PASSWORD=<code>` (for Epic Store / EOS)
4. Every Frontier game parses those arguments automatically in `NetworkingExtension::ApplyStoreLauncherArguments(argc, argv)` (`Engine/NetworkingSpace/Policies/AuthenticationScopePolicy.cpp`) and wipes sensitive tokens immediately after login.

## Preview Locally
```bash
python3 -m http.server 4174 --bind 0.0.0.0 --directory Launcher
```
Wrap with **Tauri** or **Electron** when packaging the desktop `.exe`/`.AppImage` installer.
