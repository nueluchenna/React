# Workspace Agent Instructions

## Mandatory UI & Design System Rules
Before creating, editing, or reviewing ANY UI component, page, modal, layout, or CSS file in any project inside this workspace:
1. Read `DESIGN_SYSTEM.md` at the repository root in full.
2. Strictly follow the **Manni Design System**:
   - Pure white canvas (`#FFFFFF`), deep navy ink (`#0B1221`), muted text (`#526077`), subtle text (`#7C8BA1`).
   - Borderless cool-alabaster cards (`bg-[#F4F6F9] rounded-3xl`) with crisp white inner rows (`bg-white rounded-2xl`).
   - Pill buttons everywhere (`rounded-full`): primary cobalt (`#2563EB`), secondary alabaster (`#EBF0F5`), danger (`#FEE2E2` / `#BE123C`).
   - Typography: `Plus Jakarta Sans` for headings/display, `Inter` for body, `tabular-nums` on all dynamic numbers.
3. Never introduce dark themes (`bg-slate-950`), boxy `rounded-md` buttons, or heavy static card shadows unless explicitly requested by the user.
4. Reusable CSS tokens are available in `design-system/tokens.css`.
