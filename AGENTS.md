# Workspace Agent Instructions

## Mandatory UI, UX & Design System Rules
Before creating, editing, or reviewing ANY UI component, page, modal, layout, copy, or CSS file in any project inside this workspace:
1. Read `DESIGN_SYSTEM.md` (visual system) and `UX_GUIDELINES.md` (Apple HIG + HCI interaction, UX writing, and 1–5 UX Rating Scale) at the repository root in full.
2. Strictly follow the **Manni Design System**:
   - **Light Mode:** Pure white canvas (`#FFFFFF`), deep navy ink (`#0B1221`), muted text (`#526077`), subtle text (`#7C8BA1`), borderless cool-alabaster cards (`bg-[#F4F6F9] rounded-3xl`) with crisp white inner rows (`bg-white rounded-2xl`).
   - **Dark Mode (System Default with Toggle):** Obsidian canvas (`#070709`) with a subtle bottom-center midnight radial glow (`rgba(29, 53, 130, 0.28)`), neutral graphite surfaces (`#121216` / `#16161B`), hairline `rgba(255, 255, 255, 0.08)` borders, `#F4F4F5` ink, and restrained monochrome active pills. Always follow `prefers-color-scheme: dark` by default and include a `rounded-full` Sun/Moon toggle persisted in `localStorage`.
   - Pill buttons everywhere (`rounded-full`): primary cobalt (`#2563EB`), secondary alabaster (`#EBF0F5` / `#18181E`), danger (`#FEE2E2` / `#BE123C`).
   - Typography: `Plus Jakarta Sans` for headings/display, `Inter` for body, `tabular-nums` on all dynamic numbers.
3. Never introduce muddy slate dark backgrounds (`bg-slate-950`), loud neon pills in dark mode, boxy `rounded-md` buttons, or heavy static card shadows.
4. Reusable CSS tokens are available in `design-system/tokens.css`.
