# Clarity — Personal & Work Workspace

![Clarity iOS & Android Hero Banner](assets/store/store-hero-ios-android.jpg)

A minimalist, zero-bloat personal and work workspace built with an offline-first architecture and a classic grounded design system. Runs seamlessly on **Web**, **Windows Desktop PWA**, **macOS Desktop PWA**, **Standalone macOS App + Native Menu Bar Widget (Tauri v2)**, **iPhone**, and **Android**.

- **Live Web / PWA:** https://garikapatisurya10-cpu.github.io/clarity-workspace/
- **Standalone macOS App (`Clarity.dmg`):** Built automatically via GitHub Actions (`.github/workflows/build-macos.yml`)

---

## Standout Features

![Clarity Standout Features](assets/store/store-features-bento.jpg)

- **Isolated `Personal` & `Work` Workspaces:** Completely separate IndexedDB databases remembered per device and synced live with the Menu Bar widget.
- **Home Command Center:** Open editorial layout with configurable greeting, rotating productivity quotes, Today & Tomorrow Tasks, Habits, Milestones, and Events.
- **Tasks (List & Colorful Gradient Kanban):** Customizable stage colors, drag-and-drop Kanban with left-to-right color wash, collapsed `Display` filter/sort/group popover, and bulk actions.
- **Habits + 14-Day Analytics:** Good habits (`Cultivate`) and Bad habits (`Mindful Limits`), 14-day interactive heatmap & bar chart, and full-page celebration / *"Don't Give Up"* quotes.
- **Milestones & Recurring Events:** Atmospheric cover hero banners with live countdowns and linked task/habit progress.
- **Antinote-Style Time Conversion:** Instant offline natural-language timezone & city conversion (`9AM IST to NewYork`).
- **Scratchbook:** Multi-note distraction-free writing canvas with `Serif`, `Sans`, and `Comic` (`Bangers`) fonts plus XSS-safe `Ctrl/Cmd + B/I/U/Shift+X` rich formatting.
- **Native macOS Menu Bar Widget:** Compact 4-tab popover (`Tasks`, `Habits`, `Events`, `Time`) living in your MacBook menu bar.

![Clarity macOS App & Menu Bar Showcase](assets/store/store-hero-macos.jpg)

---

## Documentation Suite

Complete handoff documentation for engineers, designers, and AI systems:

- **[Product Requirements Document (PRD)](docs/PRD.md)** — Vision, user requirements, section specifications, and roadmap.
- **[Technical Requirements Document (TRD)](docs/TRD.md)** — Architecture, `DataRepository` boundary, IndexedDB schema, Tauri v2 macOS shell, CI/CD, and security posture.
- **[Design System & Motion Spec](docs/DESIGN_SYSTEM.md)** — Classic grounded palette, typography rules, component invariants, and animation specs.
- **[Developer & AI Handoff Guide](docs/HANDOFF_GUIDE.md)** — Directory map, invariants, and Phase 2 Supabase cloud sync migration guide.
- **[Deployment & Multi-Platform Guide](DEPLOYMENT.md)** — Local dev, Desktop PWA, GitHub Pages, Tauri v2 macOS `.dmg`, and Capacitor iOS/Android packaging.

### App Store & Launch Assets (`assets/store/`)
- `assets/store/splash-screen-mobile.jpg` — 9:16 iPhone / Android Splash Screen
- `assets/store/store-hero-ios-android.jpg` — 16:9 App Store & Google Play Feature Graphic
- `assets/store/store-hero-macos.jpg` — 16:9 macOS App Store Hero Showcase
- `assets/store/store-features-bento.jpg` — 16:9 Standout Features Bento Graphic

---

## Local Development

```bash
npm install
npm run dev      # http://localhost:5173/ (Menu Bar preview at /#/menubar)
npm run test     # Vitest unit & PWA readiness suite
npm run build    # TypeScript + Vite production & PWA bundle
```
