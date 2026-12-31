# Manni Design System — Cross-Agent UI Specification

> **Single Source of Truth** for all web and PWA apps in this workspace.
> Every AI coding agent (Claude Code, OpenAI Codex, Antigravity, Cursor, GitHub Copilot) MUST follow this specification when creating or modifying any UI.

---

## 1. Design Philosophy
- **Editorial, Calm, High-Contrast (Light + System-Default Obsidian Dark):**
  - **Light Mode:** Pure white canvas (`#FFFFFF`) paired with deep navy ink (`#0B1221`) and borderless cool-alabaster surfaces (`#F4F6F9`).
  - **Dark Mode (System Default):** Ultra-minimal Gemini/Linear-inspired obsidian canvas (`#070709`) with a whisper-soft bottom-center midnight radial glow (`rgba(29, 53, 130, 0.28)`), neutral graphite surfaces (`#121216` / `#16161B`), hairline `rgba(255, 255, 255, 0.08)` borders, and restrained monochrome controls (zero muddy slate-blue or loud neon pills).
  - Always follow `prefers-color-scheme: dark` by default with a `rounded-full` Sun/Moon toggle pill in the top bar (persisted in `localStorage` and applied via `html.dark` before first paint to prevent theme flash).
- **Tactile Pill Geometry:** All interactive actions, nav tabs, and status indicators use `rounded-full` pills; section containers use generous `rounded-3xl` radii; inner list items use `rounded-2xl`.
- **Zero Visual Clutter:** Prefer whitespace, typographic hierarchy (`Plus Jakarta Sans` + `Inter`), and soft surface fills over heavy borders or drop shadows.
- **Mobile & Tablet First:** Clean sticky top bar on desktop, flat fixed bottom navigation on mobile (`md:hidden`), generous touch targets (`py-2.5 px-4+`).

---

## 2. Color Tokens (Exact Hex Values)

| Token | Hex | Tailwind Class | Usage |
| :--- | :--- | :--- | :--- |
| `--brand-bg` | `#FFFFFF` | `bg-white` | Page canvas, modal card body, inner feed rows |
| `--brand-surface` | `#F4F6F9` | `bg-[#F4F6F9]` | Borderless section cards, stat cards, feed containers, input fills |
| `--brand-surface-hover` | `#E9EEF5` | `hover:bg-[#E9EEF5]` | Subtle hover state for surface elements |
| `--brand-pill` | `#EBF0F5` | `bg-[#EBF0F5]` | Secondary pill buttons, active desktop nav tab, online status pill |
| `--brand-pill-hover` | `#E1E8F0` | `hover:bg-[#E1E8F0]` | Hover state for secondary pills |
| `--brand-border` | `#E2E8F0` / `#E6EAF0` | `border-[#E2E8F0]` | Hairline dividers, mobile bottom bar top border, focused/white inputs |
| `--brand-ink` | `#0B1221` | `text-[#0B1221]` | Primary headings, body text, brand mark background |
| `--brand-muted` | `#526077` | `text-[#526077]` | Eyebrow subtitles, labels, secondary descriptions |
| `--brand-subtle` | `#7C8BA1` | `text-[#7C8BA1]` | Placeholders, captions, inactive bottom nav icons |
| `--brand-cobalt` | `#2563EB` | `bg-[#2563EB]` / `text-[#2563EB]` | Primary CTA pill, active badges, progress bars, focus rings |
| `--brand-cobalt-hover` | `#1D4ED8` | `hover:bg-[#1D4ED8]` | Primary CTA hover |
| `--brand-cobalt-soft` | `#EFF6FF` | `bg-[#EFF6FF] text-[#1D4ED8]` | Soft cobalt highlights, info tags, active room pills |
| `--brand-positive` | `#0D9488` | `text-[#0D9488]` / `bg-[#0D9488]` | Positive values, online dot, translations, success accents |
| `--brand-positive-soft` | `#F0FDFA` | `bg-[#F0FDFA] text-[#0F766E]` | Soft teal callouts, subtitles, positive badges |
| `--brand-warning-soft` | `#FEF3C7` | `bg-[#FEF3C7] text-[#B45309]` | Amber highlights, learning state, dialect tags |
| `--brand-danger` | `#BE123C` | `text-[#BE123C]` / `bg-[#BE123C]` | Destructive actions, active stop-recording CTA, offline/error text |
| `--brand-danger-soft` | `#FEE2E2` | `bg-[#FEE2E2] text-[#BE123C]` | Error banners, offline status pill, danger hover fills |

### Dark Mode Tokens (`html.dark` — System Default)

| Role | Value | Usage |
| :--- | :--- | :--- |
| Canvas | `#070709` + bottom radial glow `rgba(29, 53, 130, 0.28)` | Full-screen obsidian canvas (`meta[name="theme-color"] = #070709`) |
| Surface (alabaster) | `#121216` (hover `#1C1C22`) | Section cards, stat cards, feed containers |
| Nested Card / Modal | `#16161B` | Inner rows, dialog cards, dropdown menus |
| Smoked Glass | `rgba(10, 10, 13, 0.84)` / `rgba(14, 14, 18, 0.84)` | Sticky headers, floating docks, video overlays |
| Secondary Pill | `#18181E` (hover `#24242C`) | Secondary buttons, inactive dock actions |
| Hairline Border | `rgba(255, 255, 255, 0.08)` | Dividers, glass overlays, modal borders |
| Primary / Muted / Subtle Ink | `#F4F4F5` / `#A1A1AA` / `#71717A` | Headings, body, captions |
| Active Toggle Pill | `#F4F4F5` fill + `#09090B` ink | Active cam/mic/filter pills (restrained monochrome — no loud neon teal) |
| Danger Pill | `rgba(244, 63, 94, 0.14)` fill + `#FB7185` ink | Leave / destructive actions |

---

## 3. Typography

### Fonts (`index.html`)
Always load **Inter** (400, 500, 600, 700) and **Plus Jakarta Sans** (600, 700, 800) from Google Fonts:
```html
<link
  href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
  rel="stylesheet"
/>
```

### Scale & Rules
- **Body:** `Inter`, `bg-white text-[#0B1221] antialiased selection:bg-[#2563EB] selection:text-white`.
- **Display / Headings (`h1, h2, h3, .font-display`):** `Plus Jakarta Sans`, `letter-spacing: -0.025em`.
- **Page Hero Title:** `text-3xl sm:text-4xl` (or `text-4xl sm:text-5xl` for hero metrics) `font-display font-extrabold text-[#0B1221] tracking-tight`.
- **Eyebrow / Section Label:** `text-xs font-semibold uppercase tracking-wider text-[#526077]`.
- **Numbers / Counters / Prices / Timers:** ALWAYS include `tabular-nums`.

---

## 4. Layout Shell & Spacing
- **Canvas:** `min-h-screen bg-white text-[#0B1221] flex flex-col`.
- **Content Width:** `max-w-4xl w-full mx-auto px-5 sm:px-8 pt-6 sm:pt-10 pb-28 space-y-8`.
- **PWA Meta:** Always set `<meta name="theme-color" content="#ffffff" />` and manifest `theme_color: "#ffffff"`, `background_color: "#ffffff"`.

---

## 5. Standard Component Recipes

### A. Sticky Minimal Top Bar
- Container: `sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#F1F5F9]` (`h-16`).
- **Left (Brand Mark):** `w-9 h-9 rounded-xl bg-[#0B1221]` with white geometric icon + `absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#2563EB] ring-2 ring-white`, next to lowercase bold wordmark (`font-display font-extrabold text-[#0B1221] text-lg tracking-tight`).
- **Center (Desktop Nav `hidden md:flex`):** `rounded-full px-4 py-2 text-sm`. Active: `bg-[#EBF0F5] text-[#0B1221] font-semibold`. Inactive: `text-[#526077] hover:text-[#0B1221] hover:bg-[#F4F6F9] font-medium`.
- **Right (Status Pill):** `inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold` — Online: `bg-[#EBF0F5] text-[#0B1221]` with `bg-[#0D9488]` dot; Offline: `bg-[#FEE2E2] text-[#BE123C]` with `bg-[#BE123C]` dot.

### B. Editorial Hero + Pill Action Rail
Every main tab starts with:
1. Small muted eyebrow (`text-sm font-medium text-[#526077]`)
2. Large `Plus Jakarta Sans` heading (`text-3xl sm:text-4xl font-display font-extrabold text-[#0B1221]`)
3. Horizontal pill action rail (`flex items-center gap-2.5 flex-wrap`):
   - **Primary Pill (max 1 per rail):** `inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm transition cursor-pointer`
   - **Secondary Pill:** `inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-[#0B1221] font-semibold text-sm transition cursor-pointer`
   - **Danger Pill:** `inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FEE2E2] hover:bg-[#FECDD3] text-[#BE123C] font-semibold text-sm transition cursor-pointer`

### C. Borderless Cool-Alabaster Cards & Inner Feed Rows
- **Stat / Section Card:** `bg-[#F4F6F9] rounded-3xl p-6` (NO border, NO heavy drop shadow).
- **Feed Container:** `bg-[#F4F6F9] rounded-3xl p-3 sm:p-4 space-y-2.5`.
- **Inner Feed Row:** `bg-white rounded-2xl p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]`.

### D. Inputs & Forms
- **Inside a white modal:** `bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white rounded-2xl px-4 py-3 text-sm text-[#0B1221] focus:outline-none transition`.
- **Inside a `#F4F6F9` alabaster card:** `bg-white border border-[#E2E8F0] focus:border-[#2563EB] rounded-2xl px-4 py-2.5 text-sm text-[#0B1221] focus:outline-none`.
- **Quick-add bar:** `flex items-center gap-2 bg-[#F4F6F9] rounded-full p-1.5 pl-5`.

### E. Modals & Bottom Sheets
- **Backdrop:** `fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-center justify-center p-4`.
- **Dialog Card:** `bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5`.
- **Close Button:** `w-8 h-8 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center`.

### F. Flat Mobile Bottom Navigation
- `md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E6EAF0] px-3 py-2 flex items-center justify-around`.
- Active tab: `text-[#0B1221] font-semibold` (`strokeWidth={2.2}`).
- Inactive tab: `text-[#7C8BA1] font-medium` (`strokeWidth={1.7}`).

---

## 6. Strict Anti-Patterns (NEVER Do These)
1. **NEVER** use muddy slate/gray dark backgrounds (`bg-slate-950`, `bg-gray-900`, `bg-zinc-900`) or loud neon/rainbow pills in dark mode — always use the defined Manni Obsidian Dark Mode tokens (`#070709` / `#121216` / `#18181E` + restrained monochrome active states) and default to the user's system theme with a toggle.
2. **NEVER** use boxy `rounded-md` or `rounded-lg` for primary buttons — always use `rounded-full` pills.
3. **NEVER** wrap `#F4F6F9` alabaster cards in dark or heavy borders (`border-slate-700`, `border-gray-300`).
4. **NEVER** put `shadow-lg` or `shadow-xl` on static page cards — reserve deep shadows (`shadow-2xl`) strictly for floating modals and toasts.
5. **NEVER** substitute generic Tailwind grays (`text-gray-500`, `bg-gray-100`) when `#0B1221`, `#526077`, `#7C8BA1`, `#F4F6F9`, and `#EBF0F5` are defined.
6. **NEVER** forget `tabular-nums` on dynamic metrics, counts, currencies, or intervals.
