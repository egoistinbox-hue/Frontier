# Frontier Wallet

Single authoritative folder for the selected wallet app archives and kept card-design reference on branch `arena/3b48aa68-frontier`.

## Contents

| Item | Size / Source | Role |
| :--- | :--- | :--- |
| `-wallet-3.zip` | `184 KB` (commit `595e85a`) | Selected wallet app archive (Next.js + Drizzle + API routes `/api/health`, `/api/wallet`, components). |
| `-wallet-3 (1).zip` | `252 KB` (commit `595e85a`) | Selected wallet app archive (`Interchange` revision with `Bodywork`, `Exchange`, `Garage`, `Licence`, `Market`, `Membership`, `Racing`, `Settlement`, `Specimen`, `Vault`, `README.md`). |
| `pilot-app-rebranding-and-redesign.zip` | `407 KB` (commit `595e85a`) | Selected wallet app archive (rebranded Pilot app, scripts for bake & economy-parity tests, routes under `src/app/(pilot)/`). |
| `PixelCoinVaultCardReference/` | From `https://github.com/SultanAladin/Frontier/tree/arena%2F4bdc348e-frontier/Experimental/PixelCoinVault` | **Kept strictly for its card designs & shaders** (`Source/SurfaceShaderLibrary.js`, `Source/VaultCatalogue.js`, `Source/EngravingTextureForge.js`, `Source/PedestalRasterizer.js`, `Source/VaultInteraction.js`, `VaultStyles.css`). |

## Run the `PixelCoinVault` Card Design Reference

```sh
cd Wallet/PixelCoinVaultCardReference
npm install
PORT=5182 npm start
```

Open `http://0.0.0.0:5182/`.

## Removed Wallets

Per explicit user decision, all other wallet apps were removed from this branch so only the apps above remain:
- Removed `Experimental/PixelReserve/` (recoverable in git history prior to this commit).
- Removed `Experimental/Customizable3DCoinInterface/` (recoverable in git history prior to this commit).
- Unmerged external candidates (`tools/pixel-wallet`, `tools/pixelmint-wallet`, `PixelReserve` PR #23, `pixel-coin-wallet-app.zip`) are not included on this branch.
