# How We Built Clarity — A Plain-English Guide for Product Managers

*Written for Surya — a first-time PM builder who went from zero code to shipping a native macOS desktop app, Menu Bar widget, and mobile PWA in 16 releases (`v0.2.1` → `v0.2.16`).*

---

## 1. The Big Picture: How One App Runs Everywhere

Normally, companies hire **three separate engineering teams** to build:
1. A website / mobile web app,
2. A Mac desktop app (`.dmg`), and
3. An iPhone/Android app.

We avoided that by using a **"Write Once, Wrap Natively"** architecture:
- **90% of Clarity** (every screen, button, animation, calendar, and note editor) is built with modern web technologies (**React + TypeScript + Tailwind CSS**).
- For **Web & Mobile (PWA)**, that exact code is hosted on **GitHub Pages** — free, fast, and installable on iPhone/Android via Safari's *"Add to Home Screen"*.
- For **macOS (`.dmg` + Menu Bar)**, we wrap that exact same UI inside **Tauri v2** (written in **Rust**). Instead of bundling a bloated 200 MB Chrome browser like Electron apps (Slack, VS Code, Notion) do, Tauri uses the **built-in Safari engine (`WKWebView`) already inside macOS**. That's why `Clarity.app` is only **~12 MB** and uses minimal RAM!

---

## 2. Every Language & Framework We Used (And Why)

| Tool / Language | Plain-English Analogy | What It Does in Clarity |
| :--- | :--- | :--- |
| **TypeScript** | JavaScript with a spell-checker & blueprint | Writes all UI logic and catches bugs (like typos or missing fields) *before* the app ever runs. |
| **React 19** | LEGO bricks for screens | Lets us build reusable pieces (`TaskContextMenu`, `CompactCalendar`, `SmartResultsBar`) and snap them together in both the Main App and Menu Bar. |
| **Tailwind CSS v4** | A precision design-system ruler | Controls colors, spacing, dark/light mode, rounded corners, and the Antinote dot-grid without messy CSS files. |
| **Framer Motion** | The choreography engine | Powers smooth spring tab pills, list completion slides, and calendar transitions at 60 FPS. |
| **Radix UI** | Invisible accessibility plumbing | Handles tricky interactions (right-click context menus, modals, dropdowns, Escape-to-close) so they feel like native macOS controls. |
| **Dexie.js (IndexedDB)** | A private filing cabinet inside the app | Stores all your Tasks, Habits, Milestones, Events, and Notes locally on your machine — 100% offline, instant reads/writes, zero server cost. |
| **Vite** | The factory assembly line | Takes hundreds of developer files and compresses them into a tiny, super-fast production bundle (`dist/`) in ~2.5 seconds. |
| **Rust (inside Tauri v2)** | The native macOS engine room | Talks directly to macOS system APIs that web browsers cannot touch: the floating Menu Bar `NSPanel`, `Option + C` global shortcut, Apple `Vision.framework` OCR, and the one-click in-app updater. |

---

## 3. How Data Structures Were Designed (And Why They Matter)

Think of data structures as **the spreadsheets behind the scenes**. Good PMs care about data models because a bad data model makes future features 10× harder to build.

Here is how Clarity's data model is structured:
- **Hierarchy:** `Event` → has many `Milestones` → each has many `Tasks` & `Habits`.
  - Instead of nesting tasks *inside* a milestone object (which makes showing a global "All Tasks" list painful), each `Task` simply carries a lightweight reference (`milestoneId`). That's why adding a task inside a Milestone detail page automatically makes it appear in your global Tasks list and Menu Bar!
- **Soft-History & Undo (`completedAt`):**
  - Early on, completing a task only changed its stage. We added `completedAt` timestamps so Clarity can show "Completed Today", power future weekly/daily analytics, and support instant Undo.
- **The `DataRepository` Wall (Cloud-Sync Insurance):**
  - No UI screen is allowed to talk directly to your local database. Every screen talks to a clean middleman called `DataRepository`.
  - Right now, `DataRepository` saves to your laptop's IndexedDB. Later, when you want iPhone ↔ MacBook sync, we just plug a cloud database (like **Supabase**) behind `DataRepository` — **zero screens need to be rewritten**.
- **Two Completely Isolated Filing Cabinets (`Personal` vs `Work`):**
  - Instead of mixing Personal and Work items in one table with a filter flag (risky if a filter bugs out!), they live in two totally separate databases (`ClarityWorkspaceDB` and `ClarityWorkspaceWorkDB`).

---

## 4. The Two Git / Release Workflows We Used

As a PM, understanding **Git** and **CI/CD** is a superpower:
- **Git** is like "Track Changes + Time Machine" for code. Every `commit` is a saved snapshot; `git push origin main` uploads your snapshots to **GitHub** (the cloud backup your other laptop can pull from).

For shipping macOS builds (`.dmg` + one-click updates), we explored **two ways**:

### Way 1: Cloud Builds via GitHub Actions (CI/CD)
- **How it works:** You push code to GitHub → GitHub spins up a rented Mac in the cloud → downloads Rust + Node → compiles Clarity → uploads `.dmg` to GitHub Releases.
- **Pros:** Automated; works even if you're not on a Mac.
- **Cons we hit:** Free GitHub Mac runners were slow (5–10+ minutes) and intermittently timed out or failed on environment/runner quirks (`macos-latest` vs `macos-14`).

### Way 2: Local Apple Silicon Build + `gh` CLI (`scripts/release-macos.sh`) — *What We Adopted*
- **How it works:** Your own Apple Silicon MacBook compiles the Rust + React app locally in **~15 seconds**, packages `Clarity.app`, `Clarity.dmg`, and `Clarity-macos-aarch64.tar.gz`, and uploads them directly to GitHub Releases using the GitHub CLI (`gh`). Then we `git push origin main` so your GitHub repo AND Web/PWA (GitHub Pages) are 100% in sync.
- **Pros:** **20× faster** (~45s total vs 10 min), zero cloud runner flakiness, identical result on GitHub Releases & GitHub Pages.
- **Tradeoff:** Builds on your Mac for Apple Silicon (`aarch64`). If you ever distribute publicly to Intel Mac users, you'd re-enable GitHub Actions for universal/Intel builds.

---

## 5. How Engineering Decisions Evolved as the Product Grew

Real software is never designed perfectly on Day 1. Look at the smart pivots we made based on real usage:

1. **Local LLM AI → Turned OFF by Default (The RAM Lesson):**
   - *Initial idea:* Run a local LLM (LM Studio) to answer Smart Notes questions offline.
   - *Real-world reality:* Keeping an LLM server loaded ate gigabytes of RAM and slowed down your laptop.
   - *Pivot:* Added a global **Lightweight & Minimal RAM Rule**, turned Local AI OFF by default, and kept all instant Smart Notes (time zones, math, dates, calendars) 100% pure JavaScript (<1ms, 0 MB RAM).
2. **Swift Subprocess OCR → Native Rust `Vision.framework` + `NSPasteboard` OCR:**
   - *v1:* Spawned `/usr/bin/swift -` on the fly (~73 seconds, required Xcode tools).
   - *v2:* Compiled native Apple Vision into Rust, but sent 20 MB Base64 images over JS IPC (>10s).
   - *v3:* Switched to `Fast` mode (~0.3s) — fast, but misread slashed monospace `0` as `e` (`ve.2.14`).
   - *v4 (Final):* Direct zero-copy `NSPasteboard` read + **`Accurate` Neural Engine (`en-US`, no language correction)** → **`"v0.2.14"` in 10ms–125ms** with **0 MB idle RAM**!
3. **Stale Updates After In-App Update (The Service Worker Trap):**
   - *Bug:* After updating from `v0.2.10` → `v0.2.11`, frontend fixes didn't appear!
   - *Root cause:* Our PWA Service Worker (meant for offline web) was also caching old JS/CSS inside the macOS desktop app's `WKWebView`.
   - *Fix:* Auto-unregister Service Workers whenever running inside Tauri (`src/main.tsx`).
4. **Separate Smart Notes Tab → Merged into Scratchbook:**
   - *Realization:* Deciding *before* typing whether something belongs in "Notes" or "Smart Notes" adds friction. Merging them (just like Antinote) gave us a cleaner 3-tab Menu Bar (`Tasks · Notes · Calendar`) and automatic live results on any note line.
5. **Trackpad Swipe Overscroll → Momentum-Locked Gestures:**
   - *Problem:* macOS trackpads fire dozens of momentum scroll events after a single flick, jumping 3 months or creating infinite blank notes.
   - *Fix:* Added an empty-note guard (`"Current note is empty"`), light friction (`48px`), and a gesture pause gate (`72px` + `240ms` pause) on Calendar so 1 flick = 1 month.

---

## 6. Key Glossary for Your Next Project
- **PWA (Progressive Web App):** A website with a manifest + Service Worker that installs to a phone's Home Screen and works offline.
- **IPC (Inter-Process Communication):** The bridge between the UI (React/JS) and the native OS layer (Rust/Tauri).
- **NSPanel:** A special macOS floating window (like Spotlight or Antinote) that can appear over full-screen apps without stealing focus from your active app.
- **IndexedDB:** A structured, fast database built directly into every web browser and `WKWebView`.
- **Semver (`0.2.16`):** `MAJOR.MINOR.PATCH` version numbering used by auto-updaters to know when a newer release exists.
