# Clarity — Design System & Motion Specification

Clarity follows a **classic, grounded, zero-neon editorial aesthetic** combining the clarity of Things 3, the precision of Linear, the typography craft of Bear & iA Writer, and the color-themed spaces of Arc Browser.

---

## 1. Grounded Section Palette (Option B + C Hybrid)

Each section owns a classic, rich non-neon color applied to:
1. **Option C Solid Sidebar Active Pill** (crisp white label + inverted white emblem).
2. **Option C Adaptive Workspace Canvas & Sidebar Tint** (3–4% subtle stationery tint in Light mode, deep tinted charcoal in Dark mode).
3. **Option B Rounded Solid-Color Section Header Band** (`rounded-2xl`, white typography, frosted icon container, crisp white primary action button).

| Section | Classic Tone | Primary Hex | Light Canvas | Dark Canvas | Section Heading Font | Bespoke Emblem |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Home** | Deep Slate | `#1e293b` | `#fafafa` | `#0e0e10` | `Plus Jakarta Sans` | Architectural Hearth |
| **Tasks** | Dark Navy Blue | `#1e3a8a` | `#f6f8fc` | `#0d1018` | `Space Grotesk` | Clipboard Checkmark |
| **Habits** | Dark Forest Green | `#14532d` | `#f5faf7` | `#0c1410` | `Plus Jakarta Sans` | Botanical Sprouting Leaf |
| **Milestones** | Dark Crimson Red | `#7f1d1d` | `#fbf7f5` | `#160e0e` | `Playfair Display` | Mountain Summit & Flag |
| **Events** | Antique Gold | `#854d0e` | `#fcfaf4` | `#16130b` | `Fraunces` | Tear-off Calendar & Star |
| **Time** | Rich Espresso Brown | `#5c3a21` | `#faf7f4` | `#14100d` | `JetBrains Mono` | Pocket-Watch Horology Dial |
| **Scratchbook** | Deep Wine Ink | `#6b1d3a` | `#faf7f8` | `#140e11` | `Bangers` (Comic header) | Fountain-Pen Nib |

---

## 2. Typography Rules

- **Sidebar Navigation:** Strictly unified `Plus Jakarta Sans` (`font-display`, bold `13.5px`) so navigation stays calm and scannable.
- **Body & UI Copy:** `Inter` (`-apple-system` fallback), `13px–14px`, crisp tabular numerals (`tabular-nums`) for all counters, dates, and times.
- **Scratchbook Writing Canvas:** User-selectable toggle between:
  - **Serif:** `Newsreader` (`19px`, `1.82` line-height, `65ch` measure)
  - **Sans:** `Inter` (`15.5px`, `1.78` line-height)
  - **Comic:** `Bangers` (`22px`, `1.7` line-height, `0.05em` tracking)

---

## 3. Component & Interaction Invariants

1. **Zero Native OS `<select>` or `<input type="date">`:**
   - All dropdowns use `src/components/ui/select.tsx` (Radix `Select`, single animated chevron, floating `bg-popover` menu).
   - All date fields use `src/components/ui/date-picker.tsx` (Radix `Popover`, Light/Dark adaptive calendar grid, Today/Tomorrow/Clear shortcuts).
2. **Floating Rounded macOS Inspector Sheets (`src/components/ui/sheet.tsx`):**
   - Desktop: `sm:inset-y-3 sm:right-3 sm:rounded-2xl sm:border` with frosted `X` close button (`bg-card/85 backdrop-blur-md`).
   - Mobile: Full-screen `100% × 100%`.
   - Sticky footer with **Secondary destructive** (`variant="destructive-outline"`) on the left and **Solid Primary** (`variant="default"`) on the right.
3. **Refined Hover States:**
   - Open editorial rows (`HomePage`) use `-mx-2.5 rounded-xl px-2.5 py-2.5 hover:bg-foreground/[0.045] hover:shadow-[inset_0_0_0_1px_var(--border)]` so rest alignment is flush and hover wraps cleanly without harsh clipped edges.
   - Standalone cards (`HabitCard`, `MilestonesPage`) lift softly (`hover:-translate-y-[2px] hover:shadow-md`).
4. **Kanban vs List Color Separation:**
   - **Kanban View:** Colorful stage-tinted columns and gradient cards (8 distinct classic tones in `stageColors.ts`, auto-assigned to new stages).
   - **List View:** Strictly neutral card rows with a tiny stage dot pill (never rainbow cards).
5. **12 Offline Cover Art Presets (`src/lib/coverArt.ts`):**
   - Pure CSS + inline SVG organic atmospheric gradients (`Dawn`, `Ocean`, `Forest`, `Aurora`, `Ember`, `Dusk`, `Sand`, `Mist`, `Lagoon`, `Blossom`, `Alpine`, `Twilight`) — 0ms offline load, hidden behind a collapsible `Cover artwork` picker in dialogs and inside `Settings & Cover` in Habit Details.

---

## 4. Motion Specification

| Interaction | Animation | Duration & Easing |
| :--- | :--- | :--- |
| **Section Header Open** | **Option 2: Organic Bristle Wave** (`clarity-bristle-wave` SVG multi-lobe wave sweeping `translateX(-100% -> 0%)`) | `780ms`, `cubic-bezier(0.25, 0.92, 0.3, 1)` |
| **Kanban Card Land** | **K2: Left-to-Right Color Wash** (`clip-path: inset(0 100% 0 0) -> inset(0 0% 0 0)`), `dropAnimation={null}` (zero retrace) | `560ms`, `cubic-bezier(0.22, 1, 0.36, 1)` |
| **Sidebar / View Pill** | Framer Motion shared `layoutId` spring | `stiffness: 420–500, damping: 32–36` |
| **Sheet Slide-In** | `translateX(100%) -> 0` | `260ms`, `cubic-bezier(0.22, 1, 0.36, 1)` |
| **Task / Habit Feedback** | Full-page Light/Dark **Glass Spotlight + Falling Confetti + Curated Quotes** (auto-dismiss `2.3s` or tap anywhere) | `340ms` spring card + `1.35s–2.0s` ribbons |
