# Clarity — Product Requirements Document (PRD)

**Current Version:** `v0.2.16` (Clarity v2.1)  
**Owner:** Surya  
**Platforms:** macOS Desktop App + Native Menu Bar Widget (Tauri v2), Web & Mobile PWA (GitHub Pages), iOS-ready architecture  

---

## 1. Product Vision & Core Principles

**Clarity** is an ultra-lightweight, distraction-free personal & work workspace combining tasks, habits, long-term milestones, events, and an Antinote-inspired Smart Scratchbook in one calm, cohesive interface.

### Non-Negotiable Design & Engineering Guardrails
1. **Minimalism First:** Features stay tucked away until needed (right-click context menus, collapsible completed drawers, quiet status footers). No bloated toolbars or visual noise.
2. **Lightweight & Minimal RAM Rule (Permanent Global Constraint):** Clarity is a companion tool that runs all day in the macOS Menu Bar. It must consume minimal idle RAM and zero background CPU. Every future feature must explicitly evaluate RAM/CPU/battery impact before adoption. Heavy background daemons (e.g., always-on local LLMs) are strictly OFF by default.
3. **Offline-First & Cloud-Sync Ready:** Every data read/write goes through a clean `DataRepository` abstraction (currently backed by local Dexie/IndexedDB per space) so a future online backend (e.g., Supabase) can be swapped in without rewriting UI components.
4. **Cross-Format Parity:** Every major capability works cleanly across Desktop (`1440×900`), Menu Bar (`404×548`), Mobile PWA (`384×824`), and Light/Dark themes with zero horizontal overflow.

---

## 2. Workspaces & Access Control

- **Dual Isolated Spaces (`Personal` & `Work`):** Completely separate IndexedDB databases (`ClarityWorkspaceDB` vs `ClarityWorkspaceWorkDB`), synced seamlessly across Main App and Menu Bar via `BroadcastChannel` + `localStorage`.
- **Master PIN & Space PIN Lock:**
  - Configured inside **Settings → Space PIN Lock**.
  - Protected by a **4–6 digit Master PIN** (auto-relocks whenever Settings closes).
  - Independent optional PINs for switching into **Personal** or **Work** space — enforced in both Main App (modal dialog) and Menu Bar (in-panel glassmorphic overlay) with auto-submit on digit length match.
- **Reset Active Profile:** One-click confirmed wipe in Settings to clear the active space and start fresh without affecting the other space.

---

## 3. Core Modules

### 3.1 Home (`HomePage.tsx`)
- Quiet, natural-case editorial greeting (`Good morning/afternoon/evening, <Name>`), date, subtle space pill, and open count.
- Pull-quote with refresh control.
- Color-coded bands for **Tasks** (Today, Tomorrow, collapsible Completed Today), **Habits** (quick-log + 14-day progress), **Milestones**, and **Upcoming Events**.
- Full right-click `TaskContextMenu` on every task row.

### 3.2 Tasks (`TasksPage.tsx`)
- **List View** and **Kanban View** (supports both Stage Kanban and Milestone-grouped Multi-Kanban).
- Custom workflow stages (create, reorder, color-code, mark completion stage).
- Subtasks, due dates, descriptions, and minimalistic Milestone/Event taggings.
- **Universal Right-Click Context Menu (`TaskContextMenu`):** Due Today, Due Tomorrow, Clear Due Date, Move Stage, Mark Complete / Undo Completion, Delete Task (with Undo toast) — identical across Home, Tasks, Detail Pages, and Menu Bar.
- Collapsible **Completed** history with `completedAt` timestamps and Undo support.

### 3.3 Habits (`HabitsPage.tsx`)
- Good and bad habit polarity, daily/weekly/monthly cadence, target counts, streak tracking, and 14-day analytics.
- Minimalistic Milestone & Event linking + dark matte procedural cover textures (`public/covers/*.webp`).

### 3.4 Milestones & Events Hierarchy
- **Hierarchy:** `Event` (major life/work outcome) → multiple `Milestones` → `Tasks` + `Habits`.
- Separate expandable **Milestones** and **Events** dropdowns in the left sidebar.
- Dedicated `EventDetailPage.tsx` and `MilestoneDetailPage.tsx` with:
  - Linked Tasks (List + Kanban) and Linked Habits (creating from detail page auto-syncs globally).
  - Persistent **Entity Journal** (`EntityJournal.tsx`) for long-form reflections.
  - Recurring events (`none`, `monthly`, `yearly`), completion tracking, and countdown badges.

### 3.5 Unified Smart Scratchbook (`ScratchbookPage.tsx` & Menu Bar `Notes`)
Merged Scratchbook + Smart Notes into a single Antinote-inspired pad:
- **Subtle Dot-Grid Paper Canvas:** `24×24px` `1px` understated dot grid with toolbar toggle (`Show/Hide dot grid`, persisted in `localStorage`) and wide, respectable edge-to-edge margins.
- **Rich Text & Mixed-Case Fonts:** Bold, Italic, Underline, Strikethrough (`Cmd/Ctrl+B/I/U/Shift+X`) + 3 fonts (`Serif`, `Sans`, `Comic Neue`).
- **Inline Slash/Tilde Commands (`antinoteCommands.ts`):**
  - `~list` + Space → auto-incrementing numbered list (`1.`, `2.`, …) with Enter continuation & double-Enter exit.
  - `~to-do` + Space → interactive checkboxes (`☐` / green `☑`) with click toggle & Enter continuation.
- **Two-Finger Horizontal Swipe:** Flip smoothly between notes with light intentional friction (`48px` threshold / `460ms` cooldown); swiping past the last note creates at most **one** blank note, and swiping again on an empty note displays `"Current note is empty"`.
- **Automatic Live Smart Results (`SmartResultsBar.tsx`):** Any line containing a time zone conversion (180+ countries & cities, e.g. `9AM India to Germany`), math expression (`15% of 4800`, `multiply 12 by 8`), date (`27 Dec 2026`), relative day (`next thursday`), or month (`January`) automatically surfaces ready-to-copy output pills (and interactive month calendar popovers) with **zero extra clicks**.
- **Global Note Search (`Cmd+F` / 🔍)** and sliding 7-dot pagination footer.
- **Native macOS Image-Paste Auto-OCR (0 MB Idle RAM):** Pasting any screenshot or image reads raw bytes directly from macOS `NSPasteboard` and runs Apple `Vision.framework` (`VNRequestTextRecognitionLevelAccurate`, `en-US`, `usesLanguageCorrection = NO`) in **~10–150ms** on the Apple Neural Engine.

---

## 4. Native macOS Menu Bar Widget (`MenuBarPopover.tsx`)

- **3 Color-Coded Tabs:** `Tasks` · `Notes` · `Calendar` — pixel-identical rounded container boxes (`rounded-xl border`) and balanced header typography.
- **Non-Activating Floating `NSPanel`:** Opens smoothly over full-screen macOS apps without collapsing Apple's menu bar expander, anchored directly to the center of Clarity's monochrome template tray icon via `tray.rect()` with a connected top caret pointer.
- **Global Shortcut:** `Option + C` toggles the Menu Bar widget straight to the unified `Notes` tab.
- **Calendar Tab (`CompactCalendar.tsx`):** Clean single-row `«` (Prev Year) · `‹` (Prev Month) · `Month Year` · `›` (Next Month) · `»` (Next Year) header, momentum-locked single-month horizontal swipe (`72px` threshold + gesture pause gate), gold dots for Events, rose diamonds for Milestones, and hover/click peek badges in the footer.
- **One-Click In-App Auto-Updater:** Settings → Check for Updates → Update & Relaunch downloads the latest GitHub Release `.tar.gz`, swaps `/Applications/Clarity.app`, clears quarantine, and relaunches automatically.

---

## 5. Planned Roadmap (Next)
1. **iPhone Deployment:** Instant iOS Home Screen PWA (available today) + optional native Tauri iOS build (`tauri ios`).
2. **Cloud Sync & Auth:** Swap/layer a Supabase `DataRepository` implementation for real-time sync across Personal Mac, Work Mac, and iPhone.
