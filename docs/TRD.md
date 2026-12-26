# Clarity — Technical Requirements & Architecture Document (TRD)

**Version:** 0.2.0  
**Architecture Style:** Offline-First Static SPA / PWA + Repository Pattern + Multi-Platform Native Shells

---

## 1. Technology Stack

| Layer | Library / Tool | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React + TypeScript | 19.x / 5.7 | Strictly typed component architecture |
| **Build & Bundler** | Vite | 6.x | Fast HMR, static `dist/` output for Web/PWA/Tauri/Capacitor |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | 4.x | Token-based Light/Dark theming & responsive layout |
| **Accessible Primitives** | Radix UI (`dialog`, `select`, `popover`, `checkbox`, `switch`, `slot`) | Latest | Zero native `<select>` or `<input type="date">`; keyboard & screen-reader safe |
| **Motion** | Framer Motion + CSS Keyframes | 12.x | Spring pills, modal/sheet transitions, full-page celebrations, Organic Bristle Wave |
| **Drag & Drop** | `@dnd-kit/core`, `@dnd-kit/sortable` | 6.x / 10.x | Mouse & touch-friendly Kanban drag-and-drop |
| **Local Database** | Dexie.js (IndexedDB) | 4.x | Structured offline storage with dual isolated databases |
| **Toasts** | Sonner | 2.x | Minimalist macOS-style status notifications |
| **PWA** | `vite-plugin-pwa` (Workbox) | 0.21.x | Offline precaching (`dist/sw.js`) & `manifest.webmanifest` |
| **macOS Native Shell** | Tauri v2 (`src-tauri/`) | 2.x | Native `.dmg` / `.app` + macOS Menu Bar `TrayIconBuilder` |
| **Testing** | Vitest | 5.x | Fast unit tests for core logic, sanitization, and PWA readiness |

---

## 2. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client["React 19 + TypeScript SPA (dist/)"]
        Prefs["PreferencesProvider (localStorage + BroadcastChannel)"]
        Theme["ThemeProvider (Light / Dark / System)"]
        Burst["FeedbackBurstProvider (Full-Page Quotes & Confetti)"]
        Data["DataProvider (Reactive Workspace Context)"]
        UI["7 Sections + /menubar Popover"]
    end

    subgraph RepoLayer["Storage Boundary (src/data/repository.ts)"]
        Iface["DataRepository Interface"]
        PersonalDB["IndexedDBRepository ('ClarityPersonalWorkspaceDB')"]
        WorkDB["IndexedDBRepository ('ClarityWorkWorkspaceDB')"]
        SupaDB["Phase 2: SupabaseRepository (Postgres + RLS)"]
    end

    subgraph Shells["Delivery Targets"]
        PWA["GitHub Pages HTTPS PWA (Windows · macOS · iOS · Android)"]
        Tauri["Tauri v2 macOS App (Main Window + /menubar Tray Popover)"]
        Cap["Phase 3: Capacitor (iOS TestFlight & Android Play Store)"]
    end

    Prefs --> Data
    Theme --> UI
    Burst --> UI
    Data --> UI
    Data --> Iface
    Iface --> PersonalDB
    Iface --> WorkDB
    Iface -. "Swap 1 adapter" .-> SupaDB
    Client --> PWA
    Client --> Tauri
    Client -. "Same dist/ bundle" .-> Cap
```

---

## 3. Data Model & Isolation Architecture

All domain types are defined in `src/types/models.ts` using UUIDs (`crypto.randomUUID()`) and ISO-8601 date strings (`YYYY-MM-DD` for calendar dates, ISO timestamps for `createdAt`/`updatedAt`) for 1-to-1 compatibility with relational SQL tables in Phase 2.

### 3.1 Workspace Isolation
- **Personal Workspace:** `ClarityPersonalWorkspaceDB` (IndexedDB) + `clarity-time-pad` (`localStorage`).
- **Work Workspace:** `ClarityWorkWorkspaceDB` (IndexedDB) + `clarity-time-pad-work` (`localStorage`).
- **Active Space Sync:** `clarity-active-space` in `localStorage` + `BroadcastChannel('clarity-workspace-sync')` ensures switching `Personal ↔ Work` in the main app immediately updates the Menu Bar popover window on the same device, while each device remembers its own active space.

### 3.2 IndexedDB Schema (`src/data/indexedDbRepository.ts`)
| Table | Primary Key | Indexes |
| :--- | :--- | :--- |
| `stages` | `id` | `order` |
| `tasks` | `id` | `stageId`, `milestoneId`, `dueDate`, `order` |
| `habits` | `id` | `polarity`, `milestoneId` |
| `habitLogs` | `id` (`${habitId}_${date}`) | `habitId`, `date`, `[habitId+date]` |
| `milestones` | `id` | `targetDate`, `completed` |
| `events` | `id` | `date`, `recurrence` |
| `scratchNotes` | `id` | `pinned`, `updatedAt` |

### 3.3 Core Pure Business Logic (`src/lib/`)
- **`timeConversion.ts`:** Offline natural-language parser supporting 12h/24h times, `now`/`noon`/`midnight`, 25+ timezone abbreviations, and 80+ global cities/regions via native `Intl.DateTimeFormat` with two-pass DST-safe wall-clock-to-UTC convergence.
- **`habits.ts`:** Period window evaluator (`daily`, Monday-start `weekly`, `monthly`) for Good/Bad habits + `computeHabit14DayAnalytics()` (14-day rolling rate, active/clean days, current streak, daily counts).
- **`events.ts`:** Next-occurrence solver for `none`, `monthly`, and `yearly` recurrences with month-end clamping (e.g., leap-day safe).
- **`sanitizeHtml.ts`:** Strict DOM-based HTML allowlist sanitizer (`b`, `strong`, `i`, `em`, `u`, `s`, `strike`, `br`, `div`, `p` — zero attributes, strips `<script>`, `<style>`, `<iframe>`, event handlers).

---

## 4. Multi-Platform Packaging & Routing

### 4.1 Base Path Portability (`vite.config.ts`)
- `base: process.env.VITE_BASE_PATH || '/'`
- Local dev and Tauri desktop build at `/` (`VITE_BASE_PATH` unset).
- GitHub Pages CI builds with `VITE_BASE_PATH=/clarity-workspace/` and copies `dist/index.html` → `dist/404.html` for SPA fallback.
- Manifest uses relative `start_url: './'`, `scope: './'`, and PNG icons (`pwa-192.png`, `pwa-512.png`, `apple-touch-icon.png`).

### 4.2 Tauri v2 macOS Native App (`src-tauri/`)
- **`tauri.conf.json`:** Defines two windows:
  - `main`: `1180×780` standard macOS window pointing to `index.html`.
  - `menubar`: `380×520` frameless, always-on-top, hidden-at-startup popover pointing to `index.html#/menubar`.
- **`src-tauri/src/main.rs`:**
  - Registers native macOS tray icon (`TrayIconBuilder`) with left-click popover toggle positioned directly under the tray icon and right-click context menu (`Menu Bar Widget`, `Open Clarity`, `Quit Clarity`).
  - Auto-hides `menubar` on `WindowEvent::Focused(false)`.
  - Intercepts `WindowEvent::CloseRequested` on `main` to hide instead of quitting so the Menu Bar widget stays active.

---

## 5. CI/CD Pipelines (`.github/workflows/`)

1. **`deploy-pages.yml`:** Runs on push to `main` → `npm ci` → `npm run test` → `VITE_BASE_PATH=/clarity-workspace/ npm run build` → deploys `dist/` to GitHub Pages (`https_enforced: true`).
2. **`build-macos.yml`:** Runs on push to `main` (and manual `workflow_dispatch`) on `macos-latest` (Apple Silicon) → installs Node 22 + Rust stable + `@tauri-apps/cli@2` → `npx tauri build` → uploads `Clarity.dmg` and `Clarity.app` as downloadable artifact `Clarity-macOS-AppleSilicon`.

---

## 6. Security & Verification Posture

- **Runtime Dependencies:** `npm audit --omit=dev` reports **0 vulnerabilities**.
- **XSS Protection:** All standard fields render via React text nodes; Scratchbook rich-text notes pass through `sanitizeNoteHtml()` on both load and save, and paste strips foreign HTML to plain text.
- **Automated Tests (`npm run test`):** 15 tests across `src/lib/__tests__/core.test.ts` and `tests/pwa.test.ts` covering time conversion, habits 14-day analytics, event recurrence, cover art presets, HTML sanitization, PNG magic headers, iOS safe-area meta tags, and PWA manifest configuration.
- **Future Cloud Auth (Phase 2):** When introducing `SupabaseRepository`, enforce Supabase Auth + PostgreSQL Row-Level Security (`auth.uid() = user_id`) on every table and add a `workspace_type ('personal' | 'work')` column so isolation holds in the cloud.
