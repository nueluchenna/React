export type ProjectStatus = 'Live Beta' | 'In Progress' | 'Prototype';

export interface ProjectItem {
  id: string;
  /** Public product name shown on the card */
  name: string;
  /** Plain-English description of the everyday problem it solves */
  oneLiner: string;
  /** Current build stage */
  status: ProjectStatus;
  /** Live deployment URL — leave empty ("") until deployed */
  liveUrl: string;
  /** Instagram profile or build-log post URL */
  instagramUrl: string;
  /** Short monospace category label */
  tag: string;
}

export const TGB_CONFIG = {
  brandShort: 'TGB',
  brandFull: 'TG Builds',
  instagramHandle: '@tg.builds_',
  instagramUrl: 'https://instagram.com/tg.builds_',
  /** Update this once tgb-hub is deployed so <BuiltByTGB /> links right back here */
  hubUrl: 'https://tg-builds.vercel.app/',
} as const;

/**
 * Edit this list to rename tools, update statuses, or swap in live URLs.
 * Dev folders are intentionally omitted from the public UI.
 */
export const PROJECTS: ProjectItem[] = [
  {
    id: 'klar',
    name: 'Klar',
    oneLiner:
      'Live German and Bavarian lecture captions with instant English translation, shared lecture rooms, and tap-to-save study flashcards.',
    status: 'Live Beta',
    liveUrl: 'https://offline-vocab-pwa.vercel.app/',
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'study · audio',
  },
  {
    id: 'manni',
    name: 'Manni',
    oneLiner:
      'Local-first receipt scanner and expense tracker that queues receipts offline, tracks monthly budgets, and keeps your data on your device.',
    status: 'Live Beta',
    liveUrl: 'https://local-budget-app-silk.vercel.app/',
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'finance · local',
  },
  {
    id: 'thd-room-finder',
    name: 'THD Room Finder',
    oneLiner:
      'Real-time empty classroom finder for THD campus—shows which rooms are free right now, how long they stay open, and seating capacity.',
    status: 'Live Beta',
    liveUrl: 'https://my-uni-room-finder.vercel.app/',
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'campus · live',
  },
  {
    id: 'wg-kompass',
    name: 'WG-Kompass',
    oneLiner:
      'Shared-flat house rules checklist and printable room poster maker (DE/EN) with shareable invite codes for roommates.',
    status: 'In Progress',
    liveUrl: '', // Swap in your deployed WG-Kompass URL when ready
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'flatshare · print',
  },
  {
    id: 'thd-studyroom',
    name: 'THD StudyRoom',
    oneLiner:
      'Calm virtual body-doubling study rooms exclusively for THD students—drop into a live room to focus together.',
    status: 'In Progress',
    liveUrl: '', // Swap in your deployed THD StudyRoom URL when ready
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'campus · focus',
  },
  {
    id: 'worth-it',
    name: 'Worth It',
    oneLiner:
      'Snap a photo, scan a barcode, or type a product in-store to compare new retail and secondhand prices across Idealo, eBay, Vinted, and Kleinanzeigen.',
    status: 'In Progress',
    liveUrl: '', // Swap in your deployed Worth It URL when ready
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'shopping · price',
  },
  {
    id: 'workspace-snap',
    name: 'Workspace Snap',
    oneLiner:
      'Chrome extension to save and restore multi-monitor window layouts, open tabs, pinned states, and tab groups locally.',
    status: 'Prototype',
    liveUrl: '', // Swap in your Chrome Web Store / release URL when ready
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'chrome · ext',
  },
];
