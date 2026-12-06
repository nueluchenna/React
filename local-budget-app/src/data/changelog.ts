export interface AppUpdateEntry {
  id: string;
  date: string;
  tag: 'New' | 'Improved' | 'Design';
  title: string;
  summary: string;
}

export const LATEST_UPDATE_ID = '2026-12-06-smart-import';

export const RECENT_UPDATES: AppUpdateEntry[] = [
  {
    id: '2026-12-06-smart-import',
    date: 'Dec 6',
    tag: 'New',
    title: 'Smart CSV, Bank & Spendee Import',
    summary:
      'Import transactions from Spendee, N26, Revolut, Sparkasse, Excel CSVs, or pasted tables with auto column detection, category mapping, and duplicate protection.',
  },
  {
    id: '2026-11-30-landing',
    date: 'Nov 30',
    tag: 'New',
    title: 'Built-in AI Vision — No API Key Needed',
    summary:
      'Receipt scanning now works out of the box for everyone without setting up an API key, with faster non-thinking vision responses.',
  },
  {
    id: '2026-11-29-wakelock',
    date: 'Nov 29',
    tag: 'Improved',
    title: 'Mobile WakeLock & Background Auto-Resume',
    summary:
      'Keeps your phone awake during receipt scans and automatically resumes queued receipts if you switch apps mid-scan.',
  },
  {
    id: '2026-11-28-redesign',
    date: 'Nov 28',
    tag: 'Design',
    title: 'Refreshed Midnight Obsidian & Cobalt Theme',
    summary:
      'A cleaner, calmer interface with borderless alabaster cards, sharper contrast, and instant double-tap protection on manual entries.',
  },
];
