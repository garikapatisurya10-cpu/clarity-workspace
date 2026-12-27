# Clarity — Developer & AI System Handoff Guide

This document enables any engineer or AI agent to take over, extend, or migrate **Clarity** cleanly without breaking existing invariants.

---

## 1. Quick Start

```bash
npm install
npm run dev      # Local dev server at http://localhost:5173/ (Menu Bar at /#/menubar)
npm run test     # Runs Vitest suite (core logic + PWA readiness)
npm run build    # TypeScript check (tsc -b) + Vite production & PWA bundle (dist/)
```

---

## 2. Directory Map

```text
├── .github/workflows/
│   ├── deploy-pages.yml         # Auto-deploys PWA to GitHub Pages on push to main
│   └── build-macos.yml          # Auto-builds macOS Apple Silicon Clarity.dmg (Tauri v2)
├── assets/store/                # HD App Store, Play Store, macOS Store & Splash images
├── docs/
│   ├── PRD.md                   # Product Requirements Document
│   ├── TRD.md                   # Technical Requirements & Architecture Document
│   ├── DESIGN_SYSTEM.md         # Colors, Typography, Components & Motion Spec
│   └── HANDOFF_GUIDE.md         # This file
├── public/                      # icon.svg, apple-touch-icon.png (180), pwa-192.png, pwa-512.png
├── src-tauri/                   # Native macOS app & Menu Bar tray (Tauri v2 + Rust)
├── src/
│   ├── components/
│   │   ├── brand/               # ClarityLogo.tsx (useId-scoped SVG), SectionIcons.tsx
│   │   ├── layout/              # AppShell.tsx (collapsible sidebar + 7-tab mobile bar)
│   │   ├── settings/            # PreferencesProvider.tsx, SettingsDialog.tsx
│   │   ├── shared/              # CoverArt.tsx, FeedbackBurst.tsx, SectionHeaderBand.tsx
│   │   ├── theme/               # ThemeProvider.tsx (light/dark/system)
│   │   └── ui/                  # shadcn/Radix primitives (button, dialog, sheet, select, date-picker, ...)
│   ├── data/
│   │   ├── repository.ts        # DataRepository interface (swap point for Supabase)
│   │   ├── indexedDbRepository.ts # Dual isolated Dexie DBs (Personal & Work)
│   │   └── DataProvider.tsx     # React Context exposing reactive workspace CRUD
│   ├── features/
│   │   ├── home/                # HomePage.tsx
│   │   ├── tasks/               # TasksPage, TaskListView, TaskKanbanView, TaskDetailSheet, KanbanSettingsSheet, stageColors
│   │   ├── habits/              # HabitsPage, HabitCard, HabitDialog, HabitDetailSheet
│   │   ├── milestones/          # MilestonesPage, MilestoneDialog
│   │   ├── events/              # EventsPage, EventDialog
│   │   ├── time/                # TimeConversionPage, TimeConversionPad
│   │   ├── scratchbook/         # ScratchbookPage (rich text + Serif/Sans/Comic)
│   │   └── menubar/             # MenuBarPopover (4-tab compact widget synced with active space)
│   ├── lib/                     # Pure tested logic (habits, events, timeConversion, coverArt, sanitizeHtml, sectionThemes)
│   └── types/models.ts          # Canonical TypeScript data models
└── tests/pwa.test.ts            # Automated PWA icon & manifest readiness tests
```

---

## 3. Critical Architectural Invariants (Do Not Break)

1. **Never bypass `DataRepository`:** UI components must talk only to `useWorkspace()` (`DataProvider`), never directly to Dexie/IndexedDB, so Phase 2 Supabase migration stays a 1-adapter swap.
2. **Preserve Tailwind v4 `@layer base`:** Keep `* { border-color: var(--border); }` inside `@layer base` in `src/index.css` so utility classes like `border-transparent` or `border-0` are never overridden.
3. **Never use raw `<select>` or `<input type="date">`:** Always use `Select` (`src/components/ui/select.tsx`) and `DatePicker` (`src/components/ui/date-picker.tsx`) for consistent Light/Dark styling across Windows, macOS, iOS, and Android.
4. **Always scope SVG `<defs>` IDs with `useId()`:** Both desktop sidebar and mobile top bar mount simultaneously (one hidden via CSS); hardcoded SVG gradient IDs break on mobile Safari/Chrome.
5. **Keep Scratchbook XSS-safe:** Always pass rich-text HTML through `sanitizeNoteHtml()` (`src/lib/sanitizeHtml.ts`) before rendering or saving.
6. **Maintain Mobile Viewport Zero-Overflow:** Verify every new feature at `384×824` (Samsung S23 Ultra) and `440×956` (iPhone 17 Pro Max) with `document.documentElement.scrollWidth <= window.innerWidth`.
7. **Lightweight & Minimal RAM Performance Rule (Mandatory):** Clarity is a lightweight companion app that must consume minimal RAM, CPU, and battery. **Before implementing any requested enhancement, proactively call out any potential laptop performance, RAM, CPU, battery, or background-process risks** to the user so they can decide whether the tradeoff is worth it. Never introduce heavy background services, large in-memory models, or polling loops without explicit sign-off.

---

## 4. How to Migrate to Online Sync (Supabase — Phase 2)

1. Create Postgres tables matching `src/types/models.ts` with `user_id uuid references auth.users` and `workspace text check (workspace in ('personal', 'work'))`.
2. Enable **Row-Level Security (RLS)** on all tables (`auth.uid() = user_id`).
3. Create `src/data/supabaseRepository.ts` implementing `DataRepository`.
4. Swap `getRepositoryForSpace(activeSpace)` in `src/App.tsx` to return the Supabase adapter (or an offline-first synced wrapper) — **zero UI changes required**.
