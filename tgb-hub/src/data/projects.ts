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
  instagramHandle: '@tgbuilds',
  instagramUrl: 'https://instagram.com/tgbuilds',
  /** Update this once tgb-hub is deployed so <BuiltByTGB /> links right back here */
  hubUrl: 'https://tgbuilds.vercel.app',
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
    liveUrl: '', // Swap in your deployed Klar URL when ready
    instagramUrl: TGB_CONFIG.instagramUrl,
    tag: 'study · audio',
  },
  {
    id: 'manni',
    name: 'Manni',
    oneLiner:
      'Local-first receipt scanner and expense tracker that queues receipts offline, tracks monthly budgets, and keeps your data on your device.',
    status: 'Live Beta',
    liveUrl: '', // Swap in your deployed Manni URL when ready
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
];
