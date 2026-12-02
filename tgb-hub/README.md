# tgb-hub — TG Builds Workbench

Personal maker workbench and landing page for **TGB (TG Builds)**, styled with the workspace's Manni Design System (`../DESIGN_SYSTEM.md`).

## Run locally

```bash
npm install
npm run dev
```

## Updating tools (`src/data/projects.ts`)

All project cards are configured in `src/data/projects.ts`. Edit `name`, `oneLiner`, `status` (`"Live Beta"` | `"In Progress"` | `"Prototype"`), `liveUrl`, or `instagramUrl` in one place.

- Leaving `liveUrl` as `""` displays a muted `"Link coming soon"` pill.
- Adding a URL automatically activates the `"Open tool ↗"` pill.

## Using `<BuiltByTGB />` in Klar, Manni, and other apps

`src/components/BuiltByTGB.tsx` has zero external dependencies so you can copy it directly into any sibling app:

1. Copy `tgb-hub/src/components/BuiltByTGB.tsx` into `<your-app>/src/components/BuiltByTGB.tsx`.
2. Update the default `hubUrl` prop once `tgb-hub` is deployed.
3. Import and render it at the bottom of your app shell:

```tsx
import { BuiltByTGB } from './components/BuiltByTGB';

// Inside your main layout
<BuiltByTGB />
```
