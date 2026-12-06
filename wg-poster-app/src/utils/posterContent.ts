import type {
  Language,
  PosterFormat,
  PosterTone,
  RuleCategory,
  RuleFrequency,
  RulePriority,
} from '../types'

export interface SurvivalPackRule {
  titleDe: string
  titleEn: string
  detailsDe?: string
  detailsEn?: string
  category: RuleCategory
  frequency: RuleFrequency
  priority: RulePriority
}

export interface SurvivalPack {
  id: string
  labelDe: string
  labelEn: string
  room: RuleCategory
  recommendedFormat?: PosterFormat
  rules: SurvivalPackRule[]
}

export const SURVIVAL_PACKS: SurvivalPack[] = [
  {
    id: 'laundry',
    labelDe: 'Waschmaschine & Trockner',
    labelEn: 'Washer & Dryer Survival',
    room: 'general',
    rules: [
      {
        titleDe: 'Waschmittel nur in Fach II — max. 8 kg Beladung',
        titleEn: 'Detergent goes in Slot II only — max 8 kg load',
        category: 'general',
        frequency: 'as_needed',
        priority: 'high',
      },
      {
        titleDe: 'Waschmaschine & Trockner nie gleichzeitig an einer Steckdose laufen lassen',
        titleEn: 'Never run washer & dryer simultaneously on the same socket',
        detailsDe: 'Schont die Sicherung!',
        detailsEn: 'Prevents tripping the fuse!',
        category: 'general',
        frequency: 'as_needed',
        priority: 'high',
      },
      {
        titleDe: 'Nach dem Trocknen: Flusensieb reinigen & Wassertank leeren',
        titleEn: 'After drying: clean lint filter & empty the water tank',
        category: 'general',
        frequency: 'as_needed',
        priority: 'high',
      },
      {
        titleDe: 'Haare vor dem Waschen draußen von Wischlappen ausschütteln',
        titleEn: 'Shake hair & dust off mop rags outside before washing',
        category: 'general',
        frequency: 'weekly',
        priority: 'normal',
      },
    ],
  },
  {
    id: 'cleaning_cabinet',
    labelDe: 'Putzschrank & Nachkauf-QR',
    labelEn: 'Cleaning Cabinet & Restock QR',
    room: 'bathroom',
    recommendedFormat: 'card_a5',
    rules: [
      {
        titleDe: 'WC-Reiniger, Spüli oder Biomüll-Tüten fast leer? QR-Code scannen & antippen',
        titleEn: 'Running low on toilet cleaner, dish soap, or bio bags? Scan QR & tap Low',
        detailsDe: 'Keine leeren Flaschen zurück in den Schrank stellen.',
        detailsEn: 'Never put empty bottles back in the cabinet.',
        category: 'bathroom',
        frequency: 'as_needed',
        priority: 'high',
      },
      {
        titleDe: 'Küchen- und Bad-Wischlappen strikt getrennt lagern & bei 60 °C waschen',
        titleEn: 'Keep kitchen & bathroom mop rags strictly separate & wash at 60 °C',
        category: 'bathroom',
        frequency: 'weekly',
        priority: 'high',
      },
      {
        titleDe: 'Wer bei Rossmann/Aldi vorbeigeht: kurz Nachkaufliste per QR checken',
        titleEn: 'Passing Aldi or Rossmann? Quick-check the QR restock list to claim items',
        category: 'bathroom',
        frequency: 'as_needed',
        priority: 'normal',
      },
    ],
  },
  {
    id: 'heating',
    labelDe: 'Stoßlüften & Heizen',
    labelEn: 'Stoßlüften & Heating',
    room: 'living',
    rules: [
      {
        titleDe: 'Fenster auf = Heizung auf 0 (nie auf Stufe 5 stehen lassen)',
        titleEn: 'Window open = Radiator set to 0 (never leave on 5)',
        detailsDe: 'Standard im Winter: Stufe 3.',
        detailsEn: 'Default winter setting: 3.',
        category: 'living',
        frequency: 'daily',
        priority: 'high',
      },
      {
        titleDe: 'Nach Kochen & Duschen 10 Min. quer Stoßlüften (kein Schimmel!)',
        titleEn: 'Cross-ventilate 10 min after cooking & showering to prevent mold',
        category: 'living',
        frequency: 'daily',
        priority: 'high',
      },
    ],
  },
  {
    id: 'trash',
    labelDe: 'Müll & Mülltrennung',
    labelEn: 'Trash & Mülltrennung',
    room: 'trash',
    rules: [
      {
        titleDe: 'Kartons & Milchtüten immer flach falten, Dosen kurz ausspülen',
        titleEn: 'Always flatten cardboard & milk cartons; rinse cans briefly',
        category: 'trash',
        frequency: 'daily',
        priority: 'normal',
      },
      {
        titleDe: 'Biomüll alle 48 Stunden runterbringen — keine Plastiktüten!',
        titleEn: 'Empty bio-trash every 48 hours — strictly no plastic bags!',
        category: 'trash',
        frequency: 'daily',
        priority: 'high',
      },
      {
        titleDe: 'Kein Gelber Sack ins Altpapier — sauber trennen',
        titleEn: 'Keep packaging (Yellow Bin) out of the paper bin',
        category: 'trash',
        frequency: 'as_needed',
        priority: 'normal',
      },
    ],
  },
  {
    id: 'bathroom',
    labelDe: 'Bad-Exit-Check',
    labelEn: 'Bathroom Exit Check',
    room: 'bathroom',
    rules: [
      {
        titleDe: 'Nach dem Duschen: Glaswand abziehen & Abfluss-Sieb leeren',
        titleEn: 'After showering: squeegee glass wall & clear drain strainer',
        category: 'bathroom',
        frequency: 'daily',
        priority: 'high',
      },
      {
        titleDe: 'Spülen prüfen & Badtür danach angelehnt lassen (gegen Schimmel)',
        titleEn: 'Double-check flush & leave bathroom door propped open to air out',
        category: 'bathroom',
        frequency: 'daily',
        priority: 'high',
      },
      {
        titleDe: 'Vor dem Wischen zuerst Haare aufsaugen',
        titleEn: 'Vacuum hair off the floor before mopping',
        category: 'bathroom',
        frequency: 'weekly',
        priority: 'normal',
      },
    ],
  },
  {
    id: 'fridge',
    labelDe: 'Kühlschrank & Auftauen',
    labelEn: 'Fridge & Defrost',
    room: 'kitchen',
    rules: [
      {
        titleDe: 'Auftauendes Fleisch/Fisch immer auf einen Teller stellen',
        titleEn: 'Always put a plate under defrosting meat or fish',
        category: 'kitchen',
        frequency: 'as_needed',
        priority: 'high',
      },
      {
        titleDe: 'Keine leeren Dosen horten & Gefrierfach fest schließen',
        titleEn: 'No empty containers hoarding shelf space; close freezer firmly',
        category: 'kitchen',
        frequency: 'weekly',
        priority: 'normal',
      },
    ],
  },
]

const CHEEKY_PREFIXES_DE = [
  'Plot Twist:',
  'Pro-Tipp:',
  'Real Talk:',
  'WG-Karma +10:',
  'Bitte nicht vergessen:',
  'Geheimtipp:',
]

const CHEEKY_PREFIXES_EN = [
  'Plot twist:',
  'Pro tip:',
  'Real talk:',
  'Flat karma +10:',
  'Friendly PSA:',
  'Secret hack:',
]

export function formatRuleWithTone(
  title: string,
  index: number,
  tone: PosterTone,
  lang: Language,
): string {
  if (tone === 'friendly') return title
  if (tone === 'ordnungsamt') {
    const para = `§${index + 1} Abs. ${(index % 3) + 1}`
    return lang === 'de'
      ? `${para} (DIN-WG): ${title}`
      : `${para} (Official Flat Code): ${title}`
  }
  const prefixes = lang === 'de' ? CHEEKY_PREFIXES_DE : CHEEKY_PREFIXES_EN
  return `${prefixes[index % prefixes.length]} ${title}`
}

export function getToneHeaderTag(tone: PosterTone, lang: Language): string {
  if (tone === 'ordnungsamt') {
    return lang === 'de'
      ? 'AMTLICHE BEKANNTMACHUNG · DIN-WG 2026'
      : 'OFFICIAL FLAT ORDINANCE · DIN-WG 2026'
  }
  if (tone === 'cheeky') {
    return lang === 'de'
      ? 'DIE WAND SPIELT HEUTE POLIZEI'
      : 'THE WALL IS PLAYING BAD COP TODAY'
  }
  return lang === 'de' ? 'GEMEINSAM ENTSPANNT WOHNEN' : 'HAPPY SHARED LIVING'
}

// Match bilingual companion text from Survival Packs or common keywords
export function findBilingualPartner(
  title: string,
  currentLang: Language,
): string | null {
  const lower = title.toLowerCase()
  for (const pack of SURVIVAL_PACKS) {
    for (const r of pack.rules) {
      if (
        r.titleDe.toLowerCase() === lower ||
        r.titleEn.toLowerCase() === lower
      ) {
        return currentLang === 'de' ? r.titleEn : r.titleDe
      }
    }
  }

  // Fallback keyword hints for common WG rules
  const pairs: [RegExp, string, string][] = [
    [
      /(spülmaschine|dishwasher)/i,
      'Geschirr direkt in die Spülmaschine räumen.',
      'Load dishes straight into the dishwasher.',
    ],
    [
      /(biomüll|bio-trash|bio\s*waste)/i,
      'Biomüll alle 48 Std. leeren (kein Plastik).',
      'Empty bio-trash every 48h (no plastic).',
    ],
    [
      /(glaswand|abzieher|squeegee|dusche|shower)/i,
      'Nach dem Duschen abziehen & 5 Min. lüften.',
      'Squeegee glass & ventilate 5 min after showering.',
    ],
    [
      /(nachtruhe|quiet\s*hours|22:30)/i,
      'Nachtruhe unter der Woche ab 22:30 Uhr.',
      'Weeknight quiet hours start at 22:30.',
    ],
    [
      /(heizung|stoßlüften|heater|radiator)/i,
      'Fenster auf = Heizung auf 0 (Stoßlüften).',
      'Window open = Heater 0 (shock-ventilate).',
    ],
    [
      /(kühlschrank|fridge)/i,
      'Sonntags Kühlschrank kurz checken.',
      'Quick Sunday fridge check for expired items.',
    ],
  ]

  for (const [rx, de, en] of pairs) {
    if (rx.test(lower)) {
      return currentLang === 'de' ? en : de
    }
  }

  return null
}

export function buildWifiQrPayload(ssid: string, password?: string): string {
  const esc = (s: string) => s.replace(/([\\;,:"])/g, '\\$1')
  const auth = password ? 'WPA' : 'nopass'
  return `WIFI:T:${auth};S:${esc(ssid)};P:${esc(password ?? '')};;`
}
