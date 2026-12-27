# Clarity — Engineering & Agent Handoff Guide

**Current Release:** `v0.2.16`  
**Workspace Path:** `/Users/garikaptikrishnasurya/clarity-workspace`  
**GitHub Repo:** `https://github.com/garikapatisurya10-cpu/clarity-workspace`  

Read `docs/PRD.md`, `docs/TRD.md`, and `docs/DESIGN_SYSTEM.md` alongside this file before making changes.

---

## 1. Current State Snapshot (`v0.2.16`)

Everything below is built, verified, and deployed on `main` & GitHub Releases:
- **Dual Isolated Workspaces:** `Personal` & `Work` (separate Dexie/IndexedDB databases) with optional **Master PIN + per-Space PIN Lock** (`PreferencesProvider.tsx`, `SpacePinPrompt.tsx`, `SettingsDialog.tsx`).
- **Unified Smart Scratchbook:** Merged Scratchbook + Smart Notes (`ScratchbookPage.tsx`, `SmartResultsBar.tsx`, `antinoteCommands.ts`). Supports subtle toggleable dot-grid (`24×24px`), `~list` & `~to-do` inline commands with `beforeinput` guard, empty-note swipe guard with light friction (`48px`), Global Search, automatic live copyable outputs for time zones/math/dates/months, and native Apple Vision OCR (`~10–150ms`, `0 MB` idle RAM).
- **Consistent Layout & Universal Context Menus:**
  - Home, Tasks, Habits, Milestones, and Events all share homogeneous `max-w-5xl` container widths and uniform `SectionHeaderBand` proportions.
  - Right-click `TaskContextMenu` works identically across Home, Tasks, Detail pages, and Menu Bar (`compact` mode).
- **Native macOS Menu Bar Widget (`MenuBarPopover.tsx`):**
  - 3 tabs (`Tasks` · `Notes` · `Calendar`) with pixel-identical `rounded-xl` inner boxes, balanced header typography, and zero scrollbar flash.
  - `CompactCalendar.tsx` features `«`/`‹`/`›`/`»` year & month navigation, momentum-locked single-month swiping (`72px` + pause gate), gold Event dots, rose Milestone diamonds, and hover/click peek badges.
  - Non-activating floating `NSPanel` (`src-tauri/src/main.rs`), exact tray-center caret positioning, `Option + C` global shortcut, and one-click in-app auto-updater.

---

## 2. Mandatory Global Rules

1. **Lightweight & Minimal RAM Performance Rule:**
   - **Always proactively call out any RAM, CPU, battery, or background-process risks BEFORE implementing an enhancement.**
   - Clarity must remain lightweight (~12 MB bundle, minimal idle RAM). Never enable heavy local AI servers or background daemons by default.
2. **Architecture & UI Invariants:**
   - Never bypass `DataRepository` (`useWorkspace()`).
   - Never use raw `<select>` or `<input type="date">`.
   - Always sanitize Scratchbook HTML through `sanitizeNoteHtml()`.
   - Always scope SVG `<defs>` IDs with `useId()`.
   - Keep `* { border-color: var(--border); }` inside `@layer base`.
   - Never register a persistent PWA Service Worker inside Tauri (`src/main.tsx` actively unregisters it inside `__TAURI__`).
3. **Verification Before Deployment:**
   - Run `npm test && npm run build` and `cargo check --manifest-path src-tauri/Cargo.toml`.
   - Visually test in browser across Desktop (`1440×900`), Menu Bar (`404×548`), and Mobile (`384×824`) with **0 console errors** and **0 horizontal overflow** before publishing.

---

## 3. Release Playbook (How to Ship a New Version)

1. Verify tests & builds pass locally (`npm test && npm run build` + `cargo check`).
2. Run the local Apple Silicon release script (compiles in ~15s, packages `.app` + `.dmg` + `.tar.gz`, and publishes to GitHub Releases):
   ```bash
   bash scripts/release-macos.sh 0.2.17
   ```
3. Commit all changes (including the bumped `src-tauri/tauri.conf.json`) and push to `main`:
   ```bash
   git add ... && git commit -m "v0.2.17: ..." && git push origin main
   ```
4. GitHub Pages automatically deploys the updated Web & Mobile PWA from `main`. Users on macOS update in one click via **Clarity → Settings → Check for Updates → Update & Relaunch**.

---

## 4. Next Planned Milestones
- **iPhone Rollout:** iOS Home Screen PWA (live now) or native Tauri iOS build (`tauri ios`).
- **Cloud Sync:** Implement a `SupabaseRepository` behind `DataRepository` for real-time Personal & Work sync across laptops and iPhone.
