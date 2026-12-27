# Clarity — Product Requirements Document (PRD)

**Product Name:** Clarity — Personal & Work Workspace  
**Version:** 0.2.0  
**Owner:** Surya  
**Status:** Live (Web, PWA, Mobile Web, Standalone macOS App)  
**Live URL:** https://garikapatisurya10-cpu.github.io/clarity-workspace/  
**Repository:** https://github.com/garikapatisurya10-cpu/clarity-workspace

---

## 1. Product Vision & Philosophy

**Clarity** is a minimalist, zero-bloat personal and work management platform designed as an antidote to bloated productivity suites. Every screen prioritizes:
- **Calm, editorial visual craft** inspired by Apple macOS apps, Things 3, Linear, Bear, and Antinote.
- **Grounded, non-neon section identity** (Dark Navy, Dark Forest Green, Dark Crimson, Antique Gold, Espresso Brown, Deep Wine) with subtle adaptive surface tints and smooth tactile micro-animations.
- **Offline-first privacy & speed** — 100% functional offline on day one with zero mandatory login, while architected behind a clean `DataRepository` boundary for effortless cloud sync later.
- **True multi-platform reach** — one codebase running on Web, Windows Desktop PWA, macOS Desktop PWA, Standalone macOS App + Native Menu Bar Widget (Tauri v2), iPhone (Safari PWA / future TestFlight), and Android (Chrome PWA / future Play Store).

---

## 2. Target Platforms & Form Factors

| Platform | Distribution | Key UX Requirements |
| :--- | :--- | :--- |
| **Web (Desktop)** | GitHub Pages HTTPS | Collapsible left sidebar, keyboard shortcuts, mouse hover pills |
| **Windows Laptop** | Installable PWA (Edge / Chrome) | Standalone desktop window, offline service worker, JSON/CSV export |
| **macOS (MacBook)** | Standalone `.dmg` (Tauri v2) + PWA | Native macOS Menu Bar icon & floating 4-tab popover (`/menubar`), hides main window on close so Menu Bar stays alive |
| **iPhone (17 Pro Max)** | Safari PWA (Add to Home Screen) + future Capacitor TestFlight | `440×956` layout, `viewport-fit=cover`, 180×180 PNG Apple Touch Icon, 7-tab bottom bar, touch-friendly controls |
| **Android (Samsung S23 Ultra)** | Chrome / Samsung Internet PWA + future Play Store | `384×824` layout, 192×192 & 512×512 maskable PNG icons, zero horizontal overflow |

---

## 3. Core Functional Requirements

### 3.1 Isolated Workspaces (`Personal` & `Work`)
- Users can toggle between **Personal** and **Work** workspaces via the sidebar, mobile top bar, or Menu Bar widget.
- Data is **strictly isolated** per workspace (separate databases; items cannot leak or be moved between spaces).
- Active workspace selection is remembered **per device** and synced in real time between the main app and the Menu Bar widget.
- Disabling the Work profile in Settings displays a destructive confirmation modal warning that all Work data will be permanently deleted, and wipes Work storage upon confirmation.

### 3.2 Section 1 — Home (Command Center)
- Open, borderless editorial layout (no nested box-in-box cards).
- Time-aware greeting (`Good morning/afternoon/evening, <Display Name>`) + formatted date + active space indicator.
- Curated rotating productivity quote with one-click refresh.
- Color-coded editorial sections with clean hairline rows and quick actions:
  - **Tasks** separated into **Today** (due today/overdue or open undated fallback) and **Tomorrow**, with one-tap completion.
  - **Habits** with cover artwork, 14-day rate, and one-tap `+` check-in.
  - **Milestones** with target date, linked task progress, and countdown badge.
  - **Events** with cover artwork, next occurrence date, and countdown badge.

### 3.3 Section 2 — Tasks (Dark Navy Blue)
- **Task Fields:** Heading (`title`), Description, Subtasks checklist (`subtasks[]`), Due Date (custom Light/Dark `DatePicker`), Stage (`stageId`), and optional linked Milestone (`milestoneId`).
- **List View:**
  - Clean neutral rows (no rainbow rows) with flush-left completion circles and titles at rest.
  - Default sort: **Earliest due date first**.
  - Collapsed **`Display`** popover containing Filters (`Stage`, `Milestone`, `Due Date`), Sort (`Due Date`, `Manual`, `Stage`, `Milestone`), and Group By (`None`, `Stage`, `Milestone`, `Due Date` — each group showing a header, count pill, and short explanation).
  - Minimalist **`Select`** toggle next to `Display` reveals per-row checkboxes, `Select all`, and a floating bottom **Bulk Action Bar** (`Move stage`, `Set due date`, `Set milestone`, `Delete`).
- **Kanban View:**
  - Horizontal columns driven dynamically by user-defined stages.
  - Distinct grounded stage colors (8 classic presets, auto-cycled for new stages); cards smoothly transform into their destination stage's tinted gradient using a **Left-to-Right Color Wash** on drop with zero retrace.
  - Dedicated **Kanban Stages** floating inspector sheet to add, rename, reorder, recolor, toggle "completed stage", and safely delete stages (reassigning existing tasks).
- **Task Detail Inspector:** Floating rounded macOS sheet (`rounded-2xl`) with quick complete pill, uniformly aligned `Stage` / `Due date` / `Milestone` controls (custom Radix `Select` & `DatePicker`), Description, Subtasks checklist, and Primary (`Done`) / Secondary (`Delete task`) CTAs.

### 3.4 Section 3 — Habits (Dark Forest Green)
- Two habit polarities organized under editorial subheadings with curated quotes:
  - **Cultivate · Good Habits:** Target frequency (`daily`, `X× / week`, `X× / month`). Meeting or exceeding target = `Completed`.
  - **Mindful Limits · Habits to Curb:** Limit frequency (`daily`, `X× / week`, `X× / month`). Staying at/under limit = `On track` / `At limit`; exceeding = `Exceeded`.
- **Habit Cards:** Atmospheric cover artwork tile, bold title, frequency rule + `14d` consistency %, one-tap `- / +` today stepper, and a tactile animated 7-day interactive calendar strip.
- **Habit Detail Sheet:** Opens on card click with 2 tabs:
  1. **14-Day Analytics (default):** 3 KPI cards (`14-Day Rate`, `Active / Clean Days`, `Streak`), 14-day daily performance bar chart, 14-day interactive tap grid, and Notes.
  2. **Settings & Cover:** Polarity, target/frequency, supporting Milestone, and Cover Artwork picker.

### 3.5 Section 4 — Milestones (Dark Crimson Red)
- Long-term visions with target dates, notes, and completion toggle.
- **Purposeful Hero Cover Banner:** Displays target date pill, completion check toggle, bold countdown (`19 days left`), and linked progress % directly over the atmospheric cover artwork.
- Automatically aggregates linked Tasks completion (respecting custom `isCompleted` Kanban stages) and displays linked Habit status badges.

### 3.6 Section 5 — Events (Antique Gold)
- Chronological **Upcoming** list (automatically computing next occurrence for `monthly` and `yearly` recurring events with countdown badges) and a collapsible **Past** list.
- Each event carries an auto-assigned atmospheric cover tile and optional notes.

### 3.7 Section 6 — Time Conversion (Rich Espresso Brown)
- **Antinote-inspired live inline pad:** Type natural language lines (`9AM CST to EST`, `9AM IST to NewYork`, `3:30pm London to Tokyo`, `now in San Francisco`) with zero forms or submit buttons.
- 100% offline, DST-aware IANA conversion displaying instant right-aligned result pills with day-shift indicators (`+1d` / `-1d`) and one-click clipboard copy.
- Persisted independently per workspace (`Personal` vs `Work`).

### 3.8 Section 7 — Scratchbook (Deep Wine Ink)
- Multiple minimalist notes with collapsible note list, pin, search, and quiet debounced auto-save.
- **3 Curated Writing Fonts:** Editorial `Serif` (`Newsreader`), Clean `Sans` (`Inter`), and playful `Comic` (`Bangers`, matching the Scratchbook header).
- **Safe Rich Formatting:** Bold (`Ctrl/Cmd+B`), Italic (`Ctrl/Cmd+I`), Underline (`Ctrl/Cmd+U`), and Strikethrough (`Ctrl/Cmd+Shift+X`) via both keyboard shortcuts and Zen-fading toolbar buttons, backed by strict HTML sanitization.

### 3.9 macOS Menu Bar Widget (`/menubar`)
- Compact 4-tab popover (`Tasks`, `Habits`, `Events`, `Time`) with live `Personal | Work` workspace toggle.
- Previewable inside the web app and mounted natively in the macOS Menu Bar via Tauri v2.

### 3.10 Celebration & Mindful Feedback Animations
- Full-page Light/Dark adaptive **Glass Spotlight + Falling Confetti + Rotating Quotes**:
  - **Task Completed:** Dark Navy spotlight + productivity win quote.
  - **Good Habit Logged/Completed:** Dark Forest Green spotlight + positive habit quote.
  - **Bad Habit Logged/Exceeded:** Dark Crimson / Amber breathing spotlight + compassionate *"Don't Give Up"* quote (no confetti).
  - Dismissible on tap/click or auto-closes cleanly.

### 3.11 Configurable Settings & Data Portability
- **Display Name:** Configurable (updates Home greeting live).
- **Work Profile Toggle:** Enable/disable isolated Work space (with destructive data-loss confirmation when disabling).
- **Menu Bar Widget Toggle:** Show/hide Menu Bar widget trigger in sidebar.
- **Appearance:** `Light`, `Dark`, or `System`.
- **Backup & Export:** One-click full workspace `.json` backup/restore and Excel-ready `.csv` task export.

---

## 4. Non-Functional Requirements & Roadmap

- **Performance & Minimal RAM Mandate:** Instant interactive loads (<1s), 60fps GPU-accelerated animations (`transform`, `clip-path`, `opacity`), and strictly minimal RAM/CPU footprint on macOS & laptops. Any proposed enhancement with potential RAM, CPU, battery, or background-service impact must be explicitly called out before implementation.
- **Privacy & Security:** 0 runtime `npm audit` vulnerabilities, 100% local IndexedDB storage in Phase 1, strict XSS sanitization on rich text notes.
- **Phase 2 (Planned — Cloud Sync):** Implement `SupabaseRepository` behind `DataRepository` with Supabase Auth + Postgres Row-Level Security (RLS) for real-time sync across Windows, macOS, iPhone, and Android.
- **Phase 3 (Planned — App Stores):** Package `dist/` with **Capacitor** (`@capacitor/ios` for Apple TestFlight / App Store, `@capacitor/android` for Google Play Store) and sign/notarize the Tauri v2 macOS `.dmg` for macOS App Store.
