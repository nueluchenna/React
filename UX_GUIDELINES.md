# Workspace UX Guidelines & HCI Rating Scale

> **Single Source of Truth for Interaction Design, Behavior & UX Writing** across all projects in this workspace.
> Companion to `DESIGN_SYSTEM.md`: `DESIGN_SYSTEM.md` defines **how apps look**; `UX_GUIDELINES.md` defines **how apps behave, feel, and speak**.
> Grounded in **Apple Human Interface Guidelines (HIG)** and **Human-Computer Interaction (HCI)** principles (Nielsen's 10 Usability Heuristics, Fitts's Law, Hick's Law, and Jakob's Law).

---

## 1. Core Principles (Apple HIG + HCI)

1. **Clarity Above Everything**
   - A first-time user should understand what a screen does and what to click within **5 seconds**.
   - One clear primary action per screen or modal (one cobalt primary pill; everything else is secondary or subtle).
   - Never hide core functionality behind mysterious icons without labels or tooltips.

2. **Deference (Content First, Chrome Quiet)**
   - The user's content (study video, budget numbers, flashcards, tasks) is the hero — headers, docks, and banners stay minimal and out of the way.
   - Use progressive disclosure: show the 1–3 most common actions directly, and tuck secondary controls (e.g., camera switcher, breakout room list, report user) into clean popovers or drawers.

3. **Forgiveness & Reversible Actions**
   - Users should never lose progress from an accidental tap.
   - **Destructive or session-ending actions** (Leave Call, Delete Account, Clear Data, Reset Shared Timer) MUST require either:
     - A clear confirmation dialog with explicit button verbs (`Leave Call` / `Stay in Room`, never vague `OK` / `Cancel`), **or**
     - An instant Undo / Cancel path (e.g., toggling off a vote or restoring an item).
   - If a button cannot work on the user's current device (e.g., mobile screen sharing), **never let it fail silently or throw a raw browser error** — style it calmly and explain why in plain language.

4. **Immediate, Honest Feedback (Visibility of System Status)**
   - Every user action must produce visible feedback within **100 ms**: loading spinners on async buttons (`Sending...`, `Joining...`), active toggle highlights, `"Copied!"` pills, or brief status toasts.
   - Always design **all 4 UI states** for every data view:
     - **Loading** (clean skeleton or calm pill spinner, no layout jump)
     - **Empty** (friendly message + clear next step)
     - **Error** (plain English explanation + one-click Retry or fix)
     - **Populated** (scannable hierarchy, `tabular-nums` on live counters)

5. **Continuity & Zero Unnecessary Friction**
   - Remember user context across transitions: persist login sessions automatically, preserve preferences (`localStorage` theme, selected camera, active goal/tag) when switching views or rooms.
   - Never force a user to repeat a step they already completed (e.g., skip Pre-Join when hopping from Pomodoro → Breakout Room).
   - Auto-fill predictable input parts (e.g., domain suffix `@stud.th-deg.de`) and accept both full and partial pastes gracefully.

6. **Ergonomics & Touch-First Targets (Fitts's Law)**
   - Minimum interactive touch target: **40×40 px** (`h-10` / `py-2.5 px-4`) on mobile and tablet.
   - Place frequent controls within easy thumb/cursor reach (bottom floating dock or mobile bottom nav); keep destructive buttons visually separated from primary actions.
   - Support keyboard dismissal (`Escape`) and backdrop click on every modal and popover.

7. **Calm, Predictable Mental Models (Jakob's Law & Hick's Law)**
   - Match patterns users already know from Apple iOS, Google Meet, and Linear (e.g., back arrow, PiP pop-out, spotlight screen share, bottom control bar).
   - Keep choice lists tight (ideally ≤ 5–7 options visible at once; group longer lists cleanly like Bachelor/Master degree groups).

---

## 2. UX Writing & Microcopy Rules

- **Plain, Everyday English:** Write at an easy, international-friendly level. Avoid academic, clinical, or startup jargon.
  - **Avoid:** *"Virtual body-doubling"*, *"1 micro-goal"*, *"Exclusively verified"*, *"Egress quota"*, *"Invalid payload"*.
  - **Use:** *"Focus buddy"*, *"Accountability partner"*, *"1 study goal"*, *"Only for TH Deggendorf"*, *"Couldn't connect — try again"*.
- **Action-Specific Buttons:** Every button label should finish the sentence *"I want to..."*
  - **Good:** `Join Room`, `Leave Call`, `Pop Out`, `Switch Camera`, `Verify Once & Enter`.
  - **Bad:** `Submit`, `OK`, `Yes`, `Proceed`.
- **Relatable Examples:** Placeholders and demo cards should feel realistic, diverse, and natural for the actual audience (never awkward acronyms or robotic names).
- **Helpful Error Messages:** State **(1) what happened** and **(2) what to do next** in 1–2 short sentences. Never expose raw technical stack traces or HTTP codes to end users.
- **Honest Privacy & Trust Cues:** Keep privacy notices short, factual, and visible at the moment of trust (login, pre-join, in-room header).

---

## 3. The 1–5 UX Rating Scale (Scorecard)

Use this rubric to audit any page, flow, or new feature **before shipping**.
Each of the **6 dimensions** is scored from **1 to 5** (max total: **30 / 30**).

### Rating Scale Key
| Score | Level | Meaning |
| :---: | :--- | :--- |
| **5** | **Apple-Grade** | Effortless, obvious in < 5s, forgiving, crisp copy, zero friction on desktop & mobile. |
| **4** | **Ship-Ready** | Clear, reliable, and smooth with only minor polish opportunities. |
| **3** | **Usable, Needs Polish** | Works, but has noticeable friction, stiff wording, or missing feedback. |
| **2** | **Confusing / Fragile** | Users hesitate, hit dead ends, or risk accidental mistakes. |
| **1** | **Broken UX** | Blocking bug, cryptic error, or severe frustration. |

### The 6 Audit Dimensions

| # | Dimension | What to Check |
| :-: | :--- | :--- |
| 1 | **First-5-Second Clarity** | Is the purpose and primary next action immediately obvious without reading a paragraph? |
| 2 | **Friction & Flow** | Are steps minimized? Are preferences/sessions remembered across transitions? |
| 3 | **Feedback & System Status** | Does every action give instant feedback? Are loading, empty, and error states handled cleanly? |
| 4 | **Forgiveness & Safety** | Are destructive actions guarded? Are unsupported device features handled gracefully? |
| 5 | **Plain-English Copy** | Is the wording warm, simple, jargon-free, with clear action verbs on every button? |
| 6 | **Mobile & Ergonomics** | Are touch targets ≥ 40px, layouts clean on small screens, and modals easy to dismiss? |

### Ship Bar
- **Minimum to ship:** Every dimension **≥ 4 / 5** (total **≥ 24 / 30**).
- **Target for flagship screens** (Landing, Login, Core Workspace): **≥ 27 / 30**.
- Any dimension scoring **≤ 3 / 5** MUST be fixed before calling the feature done.

### Audit Template (Copy when reviewing a screen)
```markdown
### UX Audit: <Page / Flow Name>
- First-5-Second Clarity: X/5 — <short note>
- Friction & Flow: X/5 — <short note>
- Feedback & System Status: X/5 — <short note>
- Forgiveness & Safety: X/5 — <short note>
- Plain-English Copy: X/5 — <short note>
- Mobile & Ergonomics: X/5 — <short note>
**Total: XX/30** — Top fixes: <1-3 concrete items>
```
