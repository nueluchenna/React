export const THD_EMAIL_DOMAIN = '@stud.th-deg.de';

export function isThdEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith(THD_EMAIL_DOMAIN)) return false;
  const localPart = normalized.slice(0, -THD_EMAIL_DOMAIN.length);
  return localPart.length > 0 && !/\s/.test(normalized) && !localPart.includes('@');
}

export interface DegreeProgramOption {
  code: string;
  label: string;
  group:
    | 'Bachelor — Computer Science & AI'
    | 'Bachelor — Engineering & Technology'
    | 'Bachelor — Business & Management'
    | 'Bachelor — Health & Social Sciences'
    | 'Master Programmes (DIT)';
}

export const DEGREE_PROGRAMS: readonly DegreeProgramOption[] = [
  // Bachelor — Computer Science & AI
  { code: 'AI', label: 'Artificial Intelligence (B.Sc.)', group: 'Bachelor — Computer Science & AI' },
  { code: 'AIN', label: 'Applied Computer Science / Angewandte Informatik (B.Sc.)', group: 'Bachelor — Computer Science & AI' },
  { code: 'CYB', label: 'Cyber Security (B.Sc.)', group: 'Bachelor — Computer Science & AI' },
  { code: 'WI', label: 'Business Informatics / Wirtschaftsinformatik (B.Sc.)', group: 'Bachelor — Computer Science & AI' },
  { code: 'DCM', label: 'Data Center Management (B.Sc.)', group: 'Bachelor — Computer Science & AI' },
  { code: 'HIS', label: 'Health Informatics — ECRI Pfarrkirchen (B.Sc.)', group: 'Bachelor — Computer Science & AI' },

  // Bachelor — Engineering & Technology
  { code: 'EAI', label: 'Electronics Engineering for AI / Elektronik für KI (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'ET', label: 'Electrical Engineering & IT / Elektro- & Informationstechnik (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'EMR', label: 'Electromobility, Autonomous Driving & Mobile Robotics (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'MB', label: 'Mechanical Engineering / Maschinenbau (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'MT', label: 'Mechatronics / Mechatronik (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'MT-CH', label: 'Mechatronics & Digital Production — Cham (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'BI', label: 'Civil Engineering / Bauingenieurwesen (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'ENS', label: 'Sustainable Systems Engineering (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'MTP', label: 'Media Technology / Medientechnik (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'TM', label: 'Technology Management / Technisches Management (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'IE', label: 'Industrial Engineering — ECRI Pfarrkirchen (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'ESE', label: 'Energy Systems Engineering — ECRI Pfarrkirchen (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'BPP', label: 'Building Products & Processes — ECRI Pfarrkirchen (B.Eng.)', group: 'Bachelor — Engineering & Technology' },
  { code: 'UT', label: 'Environmental Engineering / Umwelttechnik (B.Eng.)', group: 'Bachelor — Engineering & Technology' },

  // Bachelor — Business & Management
  { code: 'BWL', label: 'Business Administration / Betriebswirtschaft (B.A.)', group: 'Bachelor — Business & Management' },
  { code: 'IM', label: 'International Management (B.A.)', group: 'Bachelor — Business & Management' },
  { code: 'AWP', label: 'Applied Business Psychology / Wirtschaftspsychologie (B.Sc.)', group: 'Bachelor — Business & Management' },
  { code: 'TMG', label: 'Tourism Management / Tourismusmanagement (B.A.)', group: 'Bachelor — Business & Management' },
  { code: 'BASM', label: 'Business Admin & Service Management — ECRI (B.A.)', group: 'Bachelor — Business & Management' },
  { code: 'ITM', label: 'International Tourism / Health & Medical Tourism — ECRI (B.A.)', group: 'Bachelor — Business & Management' },

  // Bachelor — Health & Social Sciences
  { code: 'PF', label: 'Nursing / Pflege (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'PT', label: 'Physiotherapy / Physiotherapie (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'ETP', label: 'Occupational Therapy / Ergotherapie (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'ASW', label: 'Applied Sports Sciences / Sportwissenschaften (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'DBM', label: 'Digital Biomedicine / Digitale Biomedizin (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'ANV', label: 'Out-of-Hospital Acute & Emergency Care (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'MGSR', label: 'Healthcare, Social & Rescue Management (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'MRW', label: 'Rescue Services Management / Rettungswesen (B.Sc.)', group: 'Bachelor — Health & Social Sciences' },
  { code: 'MIT', label: 'Inclusion & Participation Management (B.A.)', group: 'Bachelor — Health & Social Sciences' },

  // Master Programmes (DIT)
  { code: 'M-AIDS', label: 'AI & Data Science (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-ACS', label: 'Applied Computer Science (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-WI', label: 'Business Informatics (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-LSI', label: 'Life Science Informatics (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-HPC', label: 'High Performance / Quantum Computing (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-ASE', label: 'Automotive Software Engineering (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-AMS', label: 'Autonomous Mechatronic Systems (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-EEIT', label: 'Electrical Engineering & IT (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-EMOB', label: 'Electromobility (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-MB', label: 'Mechanical Engineering (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-MCPS', label: 'Mechatronic & Cyber-Physical Systems (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-ROB', label: 'Robotics — Cham (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-AISS', label: 'AI for Smart Sensors & Actuators — Cham (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-AIPM', label: 'Applied AI for Digital Production — Cham (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-ARE', label: 'Applied Research in Engineering Sciences (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-CEE', label: 'Civil & Environmental Engineering (M.Sc./M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-HSB', label: 'Healthy & Sustainable Buildings (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-MTP', label: 'Media Technology (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-DB', label: 'Digital Business (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-DBP', label: 'Digital Business Psychology (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-EGD', label: 'Entrepreneurial Game Development (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-HRM', label: 'Human Resource Management (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-ITD', label: 'International Tourism Development (M.A.)', group: 'Master Programmes (DIT)' },
  { code: 'M-SIM', label: 'Strategic & International Management (M.Eng.)', group: 'Master Programmes (DIT)' },
  { code: 'M-DH', label: 'Digital Health (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-GPH', label: 'Global Public Health (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-MH', label: 'Mental Health (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'M-ASW', label: 'Applied Sports Science (M.Sc.)', group: 'Master Programmes (DIT)' },
  { code: 'OTHER', label: 'Other DIT / THD Programme', group: 'Master Programmes (DIT)' },
];

export const FIXED_ROOM_SLUGS = {
  SILENT_LIBRARY: 'silent-library',
  POMODORO_25: 'pomodoro-25-5',
  POMODORO: 'pomodoro-50-10',
  BREAKOUT_1: 'breakout-1',
  BREAKOUT_2: 'breakout-2',
} as const;

/**
 * Bandwidth optimization caps (tuned for self-hosted 20 TB Hetzner VPS + campus Wi-Fi).
 * Webcam: 480p @ 24fps, max 650 kbps (sharper AI background blur edges + smooth motion;
 * LiveKit simulcast + adaptiveStream still scales down small/off-screen tiles automatically).
 * Screen share: crisp 1080p @ 15fps, max 3 Mbps with maintain-resolution so code/slides stay sharp.
 */
export const LIVEKIT_VIDEO_CONSTRAINTS = {
  webcam: {
    width: 854,
    height: 480,
    frameRate: 24,
    maxBitrate: 650_000,
  },
  screenShare: {
    width: 1920,
    height: 1080,
    frameRate: 15,
    maxBitrate: 3_000_000,
  },
} as const;

export const PRIVACY_NOTICE =
  'Live streams only — video and audio are never recorded or stored.';

export const ADMIN_EMAILS = ['uchenna.thankgod-ojali@stud.th-deg.de'] as const;

export function isAdminEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return ADMIN_EMAILS.includes(
    email.trim().toLowerCase() as (typeof ADMIN_EMAILS)[number],
  );
}

/**
 * Current infrastructure limits for the KPI dashboard
 * (Self-hosted LiveKit on Hetzner CX22 Nuremberg + Supabase/Brevo Free tiers).
 */
export const FREE_TIER_LIMITS = {
  livekitMonthlyParticipantMinutes: 100_000, // Unlimited on self-hosted Hetzner VPS (display gauge)
  livekitMonthlyEgressGb: 20_000, // 20 TB/month included on Hetzner CX22
  livekitConcurrentParticipants: 100, // Comfortable CX22 2-vCPU 360p headroom
  supabaseMonthlyActiveUsers: 50_000,
  supabaseRealtimeConnections: 200,
  brevoDailyEmails: 300,
} as const;
