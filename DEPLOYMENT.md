# Go-Live & Multi-Platform Guide

This workspace is built as a static, offline-first React + TypeScript + Vite PWA with a clean `DataRepository` boundary (`src/data/repository.ts`), so the **exact same codebase** powers Web, Windows/macOS Desktop, macOS Menu Bar, and iPhone.

---

## 1. Run Locally (Windows / macOS)

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. All data is stored privately in your browser's IndexedDB.

---

## 2. Install as a Desktop Web App (Free — Today)

- **Windows (Edge / Chrome):** Open the app -> click the **Install app** icon in the address bar -> launches in its own standalone desktop window.
- **macOS (Safari 17+ / Chrome):** Open the app -> Safari **File -> Add to Dock** (or Chrome **Install Clarity**).
- **iPhone (Safari — Free):** Open the deployed URL in Safari -> **Share -> Add to Home Screen**.

---

## 3. Go Online & Sync Across Devices (Free Tier)

1. **Free Hosting:** Push this repo to GitHub and connect it to **Vercel** or **Cloudflare Pages** (`npm run build`, output folder `dist`).
2. **Online Sync (Supabase Free Tier):**
   - Create a free Supabase project and enable **Auth + Row-Level Security (RLS)** on tables matching `src/types/models.ts` (`stages`, `tasks`, `habits`, `habit_logs`, `milestones`, `events`, `scratch_notes`).
   - Implement `SupabaseRepository implements DataRepository` (see `src/data/repository.ts`) and pass it to `<DataProvider repository={supabaseRepo}>` in `src/App.tsx`. Zero UI changes required.

---

## 4. Dedicated macOS Menu Bar App (Tauri v2 — Free, Open Source)

Because browser PWAs cannot attach directly to the macOS menu bar, wrap `dist/` with **Tauri v2**:

1. Install Rust and Tauri CLI on your Mac (`npm install -D @tauri-apps/cli && npx tauri init`).
2. Configure two windows in `src-tauri/tauri.conf.json`:
   - **Main window:** points to `/`
   - **Tray popover window:** `380x500`, frameless, transparent, always-on-top, points to `/menubar` (already built in `src/features/menubar/MenuBarPopover.tsx`).
3. Bind `tauri-plugin-tray` + `tauri-plugin-global-shortcut` (e.g., `Option + Space`) to toggle the `/menubar` popover right under the menu bar icon.

---

## 5. iPhone TestFlight App (Capacitor)

When ready for a native iOS TestFlight build (requires an Apple Developer account, $99/yr, and Xcode on macOS):

```bash
npm install @capacitor/core @capacitor/cli @capacitor/ios
npx cap init Clarity com.personal.clarity --web-dir dist
npm run build
npx cap add ios
npx cap open ios
```

Archive in Xcode and upload to **App Store Connect -> TestFlight**.
