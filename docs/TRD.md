# Clarity — Technical Requirements & Architecture Document (TRD)

**Version:** `v0.2.16`  
**Repository:** `https://github.com/garikapatisurya10-cpu/clarity-workspace`  
**Live PWA:** `https://garikapatisurya10-cpu.github.io/clarity-workspace/`  

---

## 1. Tech Stack Overview

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **UI Framework** | React 19 + TypeScript 5 | Component architecture & strict static typing |
| **Build & Bundler** | Vite 6 + `vite-plugin-pwa` | Sub-3s production builds + offline PWA Service Worker |
| **Styling & Motion** | Tailwind CSS v4 + Framer Motion | Grounded color-coded design system, dark/light themes, spring animations |
| **Accessible Primitives** | Radix UI (`Dialog`, `Popover`, `Select`, `Switch`, `ContextMenu`) | Keyboard-accessible overlays & right-click menus |
| **Icons & Toasts** | `lucide-react`, `sonner` | Crisp iconography & non-blocking Undo/status toasts |
| **Local Persistence** | Dexie.js (IndexedDB) + `localStorage` + `BroadcastChannel` | Zero-latency offline storage with cross-window sync |
| **Desktop Runtime** | Tauri v2 (Rust) + `objc2` Cocoa/AppKit/Vision bindings | Lightweight (~12 MB) native macOS `.app` & `.dmg` |
| **Testing** | Vitest (`npm test`) | Unit tests for core logic, Smart Notes parser, and PWA config |

---

## 2. Repository Map

```text
clarity-workspace/
├── docs/
│   ├── PRD.md                   # Product Requirements (v0.2.16)
│   ├── TRD.md                   # This technical architecture document
│   ├── DESIGN_SYSTEM.md         # Color palettes, typography, motion rules
│   ├── HANDOFF_GUIDE.md         # Engineering invariants & agent onboarding
│   └── PM_BUILD_GUIDE.md        # Non-technical PM guide to how Clarity works
├── public/covers/               # 12 dark matte procedural .webp cover textures
├── scripts/
│   └── release-macos.sh         # Fast local Apple Silicon build + GitHub Release script
├── src/
│   ├── App.tsx                  # Root routing (Main App vs #/menubar standalone window)
│   ├── main.tsx                 # Entrypoint + Tauri WKWebView SW cache cleanup
│   ├── index.css                # Theme tokens, Antinote dot-grid, animation keyframes
│   ├── types/models.ts          # Canonical TypeScript data models
│   ├── data/
│   │   ├── DataRepository.ts    # Storage abstraction interface (future cloud-sync boundary)
│   │   ├── DataProvider.tsx     # React context wrapping active DataRepository
│   │   └── indexedDbRepository.ts # Dexie v3 IndexedDB implementation (Personal & Work DBs)
│   ├── components/
│   │   ├── brand/               # ClarityLogo & SectionIcons (useId-scoped SVG defs)
│   │   ├── layout/AppShell.tsx  # Collapsible desktop sidebar + mobile bottom nav
│   │   ├── settings/            # PreferencesProvider, SettingsDialog, SpacePinPrompt
│   │   ├── shared/              # SectionHeaderBand, CoverArt, EntityJournal, FeedbackBurst
│   │   └── ui/                  # Reusable Radix-backed UI primitives
│   ├── features/
│   │   ├── home/                # HomePage
│   │   ├── tasks/               # TasksPage, TaskListView, TaskKanbanView, TaskContextMenu
│   │   ├── habits/              # HabitsPage, HabitCard, HabitDialog
│   │   ├── milestones/          # MilestonesPage, MilestoneDetailPage
│   │   ├── events/              # EventsPage, EventDetailPage
│   │   ├── scratchbook/         # ScratchbookPage, SmartResultsBar (merged Smart Notes)
│   │   └── menubar/             # MenuBarPopover, CompactScratchbook, CompactCalendar
│   └── lib/
│       ├── antinoteCommands.ts  # ~list, ~to-do, beforeinput guard, clipboard OCR paste
│       ├── noteOcr.ts           # Tauri IPC bridge for native Vision OCR
│       ├── sanitizeHtml.ts      # Strict HTML sanitizer + extractNoteLines()
│       ├── smartNotes.ts        # Offline math, dates, relative days, month calendar parser
│       ├── timeConversion.ts    # 180+ country/city IANA time zone resolver
│       ├── events.ts            # Recurrence & countdown resolution
│       ├── habits.ts            # 14-day analytics & streak evaluation
│       └── sectionThemes.ts     # Color-coded palette tokens per section
└── src-tauri/
    ├── Cargo.toml               # Rust dependencies (tauri v2, objc2, global-shortcut)
    ├── build.rs                 # Links macOS Vision.framework + Tauri build script
    ├── tauri.conf.json          # App version, bundle config, main & menubar window defs
    ├── icons/tray-icon.png      # Monochrome macOS template menu bar icon
    └── src/main.rs              # NSPanel subclass, tray positioning, Vision OCR, updater
```

---

## 3. Data Architecture & Cloud-Sync Readiness

### 3.1 Repository Boundary (`src/data/DataRepository.ts`)
UI components **never** access Dexie/IndexedDB directly. They call `useWorkspace()` from `DataProvider.tsx`, which delegates to a `DataRepository` instance (`personalRepository` or `workRepository`).

### 3.2 Core Entities (`src/types/models.ts`)
- `WorkflowStage`: `{ id, name, color, order, isCompleted }`
- `Task`: `{ id, title, description, subtasks[], dueDate, stageId, order, milestoneId, eventId?, completedAt, createdAt, updatedAt }`
- `Habit`: `{ id, title, polarity ('good'|'bad'), cadence, targetCount, milestoneId, eventId?, coverId, createdAt }`
- `HabitLog`: `{ id, habitId, date (YYYY-MM-DD), count }`
- `Milestone`: `{ id, title, description, targetDate, completed, eventId, coverId, journalHtml, journalUpdatedAt, createdAt }`
- `CalendarEvent`: `{ id, title, date, recurrence, notes, coverId, completed, completedAt, journalHtml, journalUpdatedAt, createdAt }`
- `ScratchNote`: `{ id, title, content (sanitized HTML), pinned, createdAt, updatedAt }`

### 3.3 Cross-Window Sync
Main App and Menu Bar run in two separate `WKWebView` windows on the same origin (`tauri://localhost`):
- IndexedDB is shared automatically; `DataProvider` reloads on window `focus` and `BroadcastChannel('clarity-workspace-sync')` notifications.
- `PreferencesProvider` syncs `activeSpace` and `AppPreferences` (including PIN lock config) across windows via `localStorage` + `BroadcastChannel`.

---

## 4. Native macOS Capabilities (`src-tauri/src/main.rs`)

1. **Non-Activating Floating `NSPanel` (`ClarityMenuBarPanel`):**
   - Custom `objc2::define_class!` subclass of `NSPanel` with `NSWindowStyleMask::NonactivatingPanel`, `NSFloatingWindowLevel`, and `NSWindowCollectionBehavior::CanJoinAllSpaces | FullScreenAuxiliary`.
   - Opens smoothly over full-screen apps without stealing focus from macOS menu bar expanders.
   - Disables `WKWebView` horizontal back/forward swipe navigation (`allowsBackForwardNavigationGestures = false`) on both windows.
2. **Exact Tray Icon Anchoring:**
   - Reads `app.tray_by_id("clarity-tray").rect()` to center the popover and emit exact `arrowX` to React for the top caret pointer — works identically on click and `Option + C` global shortcut.
3. **Native Apple Vision OCR (`ocr_clipboard_image` & `ocr_image_base64`):**
   - Links `Vision.framework` directly in `src-tauri/build.rs` (0 subprocesses, 0 Xcode dependency, 0 MB idle RAM).
   - Reads raw `NSPasteboardTypePNG` / `NSPasteboardTypeTIFF` directly from `NSPasteboard` in Rust (eliminating 20 MB JS Base64 IPC).
   - Runs `VNRecognizeTextRequest` with `VNRequestTextRecognitionLevelAccurate` (`0`), `recognitionLanguages = ["en-US"]`, and `usesLanguageCorrection = NO` (~10–150ms warm on Apple Neural Engine).
4. **WKWebView Cache Safety (`src/main.tsx`):**
   - On startup inside Tauri (`'__TAURI__' in window`), unregisters any stale PWA Service Workers and clears Workbox caches so in-app updates always render fresh JS/CSS immediately.
5. **One-Click In-App Auto-Updater (`check_for_updates` & `install_update`):**
   - Queries GitHub Releases `releases/latest` API, compares semver, downloads `Clarity-macos-aarch64.tar.gz`, extracts to `/Applications/Clarity.app`, removes `com.apple.quarantine`, and relaunches.

---

## 5. Build, Test & Release Workflows

### Local Development & Verification
```bash
npm test                                       # Vitest unit suite (20 tests)
npm run build                                  # TypeScript check (tsc -b) + Vite PWA bundle
cargo check --manifest-path src-tauri/Cargo.toml  # Verify Rust & objc2 bindings
```

### Two Deployment Workflows
1. **Web & Mobile PWA (GitHub Actions — Automatic):**
   - Pushing to `main` triggers `.github/workflows/deploy.yml`, which builds `dist/` and deploys to GitHub Pages (`https://garikapatisurya10-cpu.github.io/clarity-workspace/`).
2. **macOS Desktop Release (Local Apple Silicon Script — ~15s compile):**
   - `bash scripts/release-macos.sh <version>` (or `npm run release:macos`) bumps `src-tauri/tauri.conf.json`, compiles native `aarch64` `.app` + `.dmg`, tarballs `Clarity-macos-aarch64.tar.gz`, and publishes the GitHub Release via `gh release create`.
   - Preferred over GitHub Actions macOS runners because local compilation takes ~15s vs 5–10 min on CI and avoids intermittent GitHub runner timeouts.

---

## 6. Hard Engineering Invariants
- Never bypass `DataRepository` (`useWorkspace()`).
- Keep `* { border-color: var(--border); }` inside `@layer base` in `src/index.css`.
- Never use raw `<select>` or `<input type="date">` — always use Radix primitives / custom components.
- Scope all SVG `<defs>` IDs with React `useId()`.
- Sanitize all Scratchbook HTML via `sanitizeNoteHtml()`.
- Keep section page wrappers homogeneous (`max-w-5xl` across Home, Tasks, Habits, Milestones, Events).
- Maintain zero horizontal overflow at `1440×900`, `404×548`, and `384×824`.
