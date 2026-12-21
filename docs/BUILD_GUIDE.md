# Build, Run & Packaging Guide — CARTOON FOOTBALL

## 1. Prerequisites
- Node.js `>= 20.x`
- npm `>= 10.x`
- (Optional for native C++ module builds) CMake `>= 3.24` & MSVC / Clang C++20 compiler

## 2. Local Development (Web & Full-Stack Server)
```bash
npm install
npm run dev          # Starts Express + Vite + WebSocket server on port 3000
```
- Player Client: `http://localhost:3000/`
- Football Studio (Admin/Live Ops): `http://localhost:3000/?admin=1`
- Mobile Controller QR Bridge: `http://localhost:3000/controller`

## 3. Running Windows PC Desktop Edition (Electron)
```bash
# Development Electron (connects to local server on port 3000)
NODE_ENV=development npx electron electron/main.cjs

# Production Electron (loads built dist/index.html)
npm run build
npx electron electron/main.cjs

# Desktop Football Studio
npm run studio:electron
```

## 4. Packaging Windows Installer (`electron-builder.yml`)
```bash
npm run build
npx electron-builder --win nsis
```
Produces a signed-ready Windows NSIS installer (`x64`) with per-user install option and desktop/Start Menu shortcuts.

## 5. Verification Before Release
```bash
npm run lint
npm test
npm run build
```
