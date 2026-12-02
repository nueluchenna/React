import * as pdfjsLib from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import type {
  Language,
  ParsedRuleDraft,
  RuleCategory,
  RuleFrequency,
  RulePriority,
} from '../types'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc

const CATEGORY_KEYWORDS: Record<RuleCategory, RegExp[]> = {
  kitchen: [
    /\b(küche|kueche|spülmaschine|spuelmaschine|geschirr|herd|ofen|backofen|kühlschrank|kuehlschrank|arbeitsplatte|spüle|spuele|kochen|pfanne|topf|mikrowelle|kaffee|wasserkocher)\b/i,
    /\b(kitchen|dishwasher|dishes|stove|oven|fridge|refrigerator|counter|sink|cook|pan|pot|microwave|coffee)\b/i,
  ],
  bathroom: [
    /\b(bad|badezimmer|dusche|duschen|wc|toilette|waschbecken|abfluss|haare|schimmel|handtuch|handtücher|spiegel|lüften|lueften|klobrille|klobürste)\b/i,
    /\b(bath|bathroom|shower|toilet|drain|hair|mold|towel|mirror|ventilate|ventilation|soap)\b/i,
  ],
  trash: [
    /\b(müll|muell|biomüll|biomuell|restmüll|restmuell|altpapier|papier|gelber\s*sack|gelbe\s*tonne|wertstoff|pfand|altglas|glascontainer|kompost|trennen|mülltrennung|tonne)\b/i,
    /\b(trash|garbage|rubbish|waste|recycling|recycle|compost|bio|paper|plastic|bottle|bin|bins)\b/i,
  ],
  living: [
    /\b(wohnzimmer|flur|balkon|eingang|schuhe|saugen|staubsauger|wischen|sofa|couch|tisch|pflanzen|treppenhaus|putzplan|putzen)\b/i,
    /\b(living\s*room|hallway|balcony|entrance|shoes|vacuum|mop|sofa|couch|plants|stairway|cleaning\s*plan)\b/i,
  ],
  quiet: [
    /\b(ruhe|ruhezeit|nachtruhe|leise|musik|laut|lautstärke|gäste|gaeste|besuch|übernachtung|party|feiern|waschmaschine|home\s*office)\b/i,
    /\b(quiet|silence|noise|loud|music|guest|guests|visitor|overnight|party|sleep|night)\b/i,
  ],
  general: [
    /\b(tür|tuer|abschließen|schlüssel|schluessel|heizung|fenster|licht|strom|wlan|wifi|post|paket|einkauf|kasse|allgemein)\b/i,
    /\b(door|lock|key|keys|heating|window|light|electricity|wifi|mail|package|general)\b/i,
  ],
}

const HEADING_PATTERNS: { category: RuleCategory; pattern: RegExp }[] = [
  { category: 'kitchen', pattern: /^(#+\s*)?(küche|kueche|kitchen)\b/i },
  { category: 'bathroom', pattern: /^(#+\s*)?(bad|badezimmer|wc|bathroom)\b/i },
  {
    category: 'trash',
    pattern: /^(#+\s*)?(müll|muell|mülltrennung|recycling|trash|waste)\b/i,
  },
  {
    category: 'living',
    pattern:
      /^(#+\s*)?(wohnzimmer|flur|gemeinschaft|putzplan|living|hallway|common)/i,
  },
  {
    category: 'quiet',
    pattern: /^(#+\s*)?(ruhe|ruhezeit|gäste|besuch|quiet|guests)/i,
  },
  {
    category: 'general',
    pattern: /^(#+\s*)?(allgemein|sonstiges|hausordnung|general|other)/i,
  },
]

function detectHeadingCategory(line: string): RuleCategory | null {
  const cleaned = line.replace(/[:\-–—]+$/, '').trim()
  if (cleaned.length > 42 || cleaned.split(/\s+/).length > 5) return null
  for (const { category, pattern } of HEADING_PATTERNS) {
    if (pattern.test(cleaned)) return category
  }
  return null
}

export function classifyCategory(
  text: string,
  fallback: RuleCategory = 'general',
): RuleCategory {
  let bestCategory: RuleCategory = fallback
  let bestScore = 0

  for (const [category, patterns] of Object.entries(CATEGORY_KEYWORDS) as [
    RuleCategory,
    RegExp[],
  ][]) {
    let score = 0
    for (const regex of patterns) {
      const matches = text.match(new RegExp(regex.source, 'gi'))
      if (matches) score += matches.length
    }
    if (score > bestScore) {
      bestScore = score
      bestCategory = category
    }
  }

  return bestCategory
}

export function detectFrequency(text: string): RuleFrequency {
  if (
    /\b(täglich|taeglich|jeden\s*tag|nach\s*jedem|sofort|direkt|immer|über\s*nacht|abends|morgens|daily|every\s*day|after\s*every|immediately|overnight)\b/i.test(
      text,
    )
  ) {
    return 'daily'
  }
  if (
    /\b(wöchentlich|woechentlich|jede\s*woche|einmal\s*pro\s*woche|sonntag|montag|dienstag|mittwoch|donnerstag|freitag|samstag|putzplan|rotation|weekly|every\s*week|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i.test(
      text,
    )
  ) {
    return 'weekly'
  }
  return 'as_needed'
}

export function detectPriority(text: string): RulePriority {
  if (
    /!|\b(wichtig|pflicht|unbedingt|niemals|nie|kein|keine|verboten|achtung|important|never|always|must|no\s+\w+\s+in)\b/i.test(
      text,
    )
  ) {
    return 'high'
  }
  return 'normal'
}

function cleanLine(line: string): string {
  return line
    .replace(/^\s*(?:[-•●▪◦*–—]|\d+[.)]|[a-zA-Z][.)]|\[[ xX]?\])\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function parseRulesFromText(rawText: string): ParsedRuleDraft[] {
  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)

  const drafts: ParsedRuleDraft[] = []
  let activeSection: RuleCategory = 'general'
  const seen = new Set<string>()

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]

    // Skip obvious document titles or page numbers
    if (/^(seite|page)\s*\d+(\s*\/\s*\d+)?$/i.test(line)) continue
    if (/^(wg-regeln|hausordnung|house\s*rules|putzplan)\s*$/i.test(line)) {
      continue
    }

    const headingCategory = detectHeadingCategory(line)
    if (headingCategory) {
      activeSection = headingCategory
      continue
    }

    const cleaned = cleanLine(line)
    if (cleaned.length < 8) continue

    const normalizedKey = cleaned.toLowerCase()
    if (seen.has(normalizedKey)) continue
    seen.add(normalizedKey)

    // Split optional detail after " — " or " - " if the first part is substantial
    let title = cleaned
    let details: string | undefined
    const dashSplit = cleaned.split(/\s+[—–]\s+/)
    if (dashSplit.length >= 2 && dashSplit[0].length >= 16) {
      title = dashSplit[0].trim()
      details = dashSplit.slice(1).join(' — ').trim()
    }

    const category = classifyCategory(cleaned, activeSection)
    const frequency = detectFrequency(cleaned)
    const priority = detectPriority(cleaned)

    drafts.push({
      tempId: `draft-${i}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      details,
      category,
      frequency,
      priority,
      selected: true,
    })
  }

  return drafts
}

interface PositionedItem {
  str: string
  x: number
  y: number
}

export async function extractTextFromPdf(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const loadingTask = pdfjsLib.getDocument({ data: buffer })
  const pdf = await loadingTask.promise

  const pageTexts: string[] = []

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum)
    const content = await page.getTextContent()

    const items: PositionedItem[] = []
    for (const item of content.items) {
      if ('str' in item && item.str.trim().length > 0) {
        const tx = item.transform
        items.push({
          str: item.str,
          x: tx[4],
          y: tx[5],
        })
      }
    }

    // Group items by similar Y coordinate (within ~4pt tolerance)
    items.sort((a, b) => b.y - a.y || a.x - b.x)
    const lines: PositionedItem[][] = []

    for (const item of items) {
      const lastLine = lines[lines.length - 1]
      if (lastLine && Math.abs(lastLine[0].y - item.y) <= 4.5) {
        lastLine.push(item)
      } else {
        lines.push([item])
      }
    }

    const pageLines = lines.map((lineItems) => {
      lineItems.sort((a, b) => a.x - b.x)
      return lineItems
        .map((it) => it.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    })

    pageTexts.push(pageLines.join('\n'))
  }

  return pageTexts.join('\n')
}

export const SAMPLE_WG_RULES: Record<Language, string> = {
  de: `WG-Regeln & Putzplan

Küche:
- Spülmaschine sofort einräumen und nicht über Nacht Geschirr in der Spüle lassen!
- Herd, Arbeitsplatte und Esstisch nach jedem Kochen feucht abwischen.
- Kühlschrank jeden Sonntag gemeinsam auf abgelaufene Sachen prüfen.
- Kaffeemaschine nach Benutzung ausspülen und Kaffeesatz in den Biomüll geben.

Müll & Trennung:
- Biomüll alle 2 Tage in die braune Tonne bringen — kein Plastik verwenden!
- Gelber Sack (Verpackungen) und Altpapier sauber trennen, Kartons flach falten.
- Pfandflaschen in die Kiste im Flur stellen; wer einkauft, nimmt eine Tasche mit.

Bad:
- Nach dem Duschen 5 Minuten Stoßlüften und Duschwand abziehen (Schimmel vermeiden!).
- Haare nach dem Duschen direkt aus dem Abfluss-Sieb entfernen.
- Bad-Putzplan wechselt jeden Sonntagabend (Waschbecken, Dusche, WC, Boden).

Ruhezeit & Gäste:
- Nachtruhe unter der Woche ab 22:30 Uhr — Waschmaschine nicht nach 21 Uhr starten.
- Übernachtungsgäste ab 2 Nächten bitte kurz in der WG-Gruppe ankündigen.

Wohnzimmer & Flur:
- Schuhe auf dem Regal neben der Tür abstellen und Flur wöchentlich saugen.`,
  en: `WG House Rules & Cleaning Plan

Kitchen:
- Load the dishwasher right away — never leave dirty dishes in the sink overnight!
- Wipe down the stove, counter, and dining table after every meal.
- Weekly Sunday fridge check: toss expired food and wipe shelves.
- Rinse the coffee maker after use and empty grounds into the bio bin.

Trash & Recycling:
- Take bio waste down every 2 days — no plastic bags in the bio bin!
- Separate recycling (yellow bin) and paper, and flatten all cardboard boxes.
- Store deposit bottles (Pfand) in the hallway crate for the next grocery run.

Bathroom:
- Open the window for 5 minutes and squeegee the shower glass after every shower!
- Clear hair from the shower drain immediately after use.
- Weekly bathroom cleaning rotation switches every Sunday evening.

Quiet Hours & Guests:
- Quiet hours on weeknights start at 22:30 — no washing machine after 21:00.
- Let the WG chat know if overnight guests are staying more than 2 nights.

Living Room & Hallway:
- Leave shoes on the entryway rack and vacuum the hallway once a week.`,
}

interface ComplaintRuleTemplate {
  id: string
  pattern: RegExp
  titleDe: string
  titleEn: string
  detailsDe?: string
  detailsEn?: string
  category: RuleCategory
  frequency: RuleFrequency
  priority: RulePriority
}

const WHATSAPP_COMPLAINT_TEMPLATES: ComplaintRuleTemplate[] = [
  {
    id: 'sink-strainer',
    pattern: /\b(sieb|spülbecken|abfluss.*küche|essensreste|strainer|food\s*scraps|clogged\s*sink)\b/i,
    titleDe: 'Spülbecken-Sieb immer einsetzen und Essensreste direkt in den Biomüll werfen',
    titleEn: 'Always keep the sink strainer in place and scrape food scraps into the bio bin',
    category: 'kitchen',
    frequency: 'daily',
    priority: 'high',
  },
  {
    id: 'bio-trash',
    pattern: /\b(biomüll|biomuell|fruchtfliegen|stinkt|kompost|bio\s*trash|bio\s*bin|fruit\s*flies)\b/i,
    titleDe: 'Biomüll alle 48 Stunden runterbringen — keine Plastiktüten verwenden',
    titleEn: 'Empty bio-trash every 48 hours — strictly no plastic bags',
    category: 'trash',
    frequency: 'daily',
    priority: 'high',
  },
  {
    id: 'mop-rags',
    pattern: /\b(wischlappen|putzlappen|lappen|mopp|mop\s*rag|cleaning\s*cloth)\b/i,
    titleDe: 'Wischlappen nach dem Putzen ausschütteln, ausspülen und regelmäßig tauschen',
    titleEn: 'Shake out, rinse, and regularly swap bathroom/kitchen mop rags',
    category: 'bathroom',
    frequency: 'weekly',
    priority: 'normal',
  },
  {
    id: 'shower-squeegee',
    pattern: /\b(abziehen|duschwand|glaswand|kalk|schimmel|haare.*dusche|squeegee|shower\s*glass|mold|hair.*drain)\b/i,
    titleDe: 'Nach dem Duschen Glaswand abziehen, Haare entfernen und 5 Min. Stoßlüften',
    titleEn: 'Squeegee shower glass, clear drain hair, and ventilate 5 min after showering',
    category: 'bathroom',
    frequency: 'daily',
    priority: 'high',
  },
  {
    id: 'heater-window',
    pattern: /\b(heizung|stufe\s*5|kipp|stoßlüften|stosslueften|fenster\s*offen|heater|radiator|window\s*open)\b/i,
    titleDe: 'Fenster auf = Heizung auf 0! Kurz Stoßlüften statt Dauer-Kipp',
    titleEn: 'Window open = Heater on 0! Shock-ventilate briefly instead of leaving tilted',
    category: 'general',
    frequency: 'daily',
    priority: 'high',
  },
  {
    id: 'laundry-dryer',
    pattern: /\b(waschmaschine|trockner|flusensieb|wassertank|wäsche|waschmittel|washer|dryer|lint\s*filter|laundry)\b/i,
    titleDe: 'Wäsche zeitnah ausräumen, Flusensieb & Wassertank nach dem Trockner leeren',
    titleEn: 'Unload laundry promptly and empty the dryer lint filter & water tank after use',
    category: 'bathroom',
    frequency: 'as_needed',
    priority: 'high',
  },
  {
    id: 'quiet-hours',
    pattern: /\b(laut|musik|nachtruhe|schlafen|ruhezeit|ruhestörung|noise|loud|quiet\s*hours|sleeping)\b/i,
    titleDe: 'Nachtruhe unter der Woche ab 22:30 Uhr beachten und Rücksicht nehmen',
    titleEn: 'Respect weeknight quiet hours starting at 22:30',
    category: 'quiet',
    frequency: 'daily',
    priority: 'high',
  },
  {
    id: 'door-security',
    pattern: /\b(haustür|wohnungstür|abschließen|abgeschlossen|tür\s*offen|front\s*door|lock\s*the\s*door|unlocked)\b/i,
    titleDe: 'Wohnungstür abends und beim Verlassen immer sauber schließen bzw. abschließen',
    titleEn: 'Always close and lock the front door at night and when leaving',
    category: 'general',
    frequency: 'daily',
    priority: 'high',
  },
  {
    id: 'fridge-defrost',
    pattern: /\b(auftauen|kühlschrank.*tropft|abgelaufen|tupper|defrost|fridge|expired|containers)\b/i,
    titleDe: 'Lebensmittel auf einem Teller auftauen und den Kühlschrank regelmäßig ausmisten',
    titleEn: 'Place a plate under defrosting food and clear expired items from the fridge weekly',
    category: 'kitchen',
    frequency: 'weekly',
    priority: 'normal',
  },
  {
    id: 'dishes-sink',
    pattern: /\b(spülmaschine|geschirr|töpfe|pfanne|spüle\s*voll|dishwasher|dirty\s*dishes|sink\s*full)\b/i,
    titleDe: 'Geschirr direkt in die Spülmaschine räumen — keine Berge über Nacht in der Spüle',
    titleEn: 'Load dishes straight into the dishwasher — no overnight sink piles',
    category: 'kitchen',
    frequency: 'daily',
    priority: 'high',
  },
]

const WA_PREFIX_REGEX =
  /^(?:\[?\d{1,2}[./]\d{1,2}[./]\d{2,4},?\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AP]M)?\]?\s*[-–]?\s*[^:]{1,40}:\s*)/i

const WA_NOISE_REGEX =
  /(<medien ausgeschlossen>|<media omitted>|datei angehängt|image omitted|video omitted|sticker omitted|audio omitted|ende-zu-ende-verschlüsselt|end-to-end encrypted|hat die gruppe|changed the subject|added you)/i

export function parseWhatsAppChatToRules(
  rawChat: string,
  lang: Language,
): ParsedRuleDraft[] {
  const cleanedMessages = rawChat
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !WA_NOISE_REGEX.test(line))
    .map((line) => line.replace(WA_PREFIX_REGEX, '').trim())
    .filter((msg) => msg.length >= 12)

  const combinedText = cleanedMessages.join('\n')
  const drafts: ParsedRuleDraft[] = []
  const matchedTemplateIds = new Set<string>()

  // 1. Detect recurring real-world complaint topics -> clean positive rules
  for (const tpl of WHATSAPP_COMPLAINT_TEMPLATES) {
    if (tpl.pattern.test(combinedText) && !matchedTemplateIds.has(tpl.id)) {
      matchedTemplateIds.add(tpl.id)
      drafts.push({
        tempId: `wa-tpl-${tpl.id}`,
        title: lang === 'de' ? tpl.titleDe : tpl.titleEn,
        details: lang === 'de' ? tpl.detailsDe : tpl.detailsEn,
        category: tpl.category,
        frequency: tpl.frequency,
        priority: tpl.priority,
        selected: true,
      })
    }
  }

  // 2. Also surface any explicit actionable sentences that didn't hit a template
  if (drafts.length < 3) {
    const fallbackDrafts = parseRulesFromText(cleanedMessages.join('\n'))
    for (const d of fallbackDrafts) {
      if (
        !drafts.some(
          (existing) => existing.title.toLowerCase() === d.title.toLowerCase(),
        )
      ) {
        drafts.push(d)
      }
    }
  }

  return drafts
}

export const SAMPLE_WHATSAPP_CHAT: Record<Language, string> = {
  de: `14.02.26, 18:12 - Hannah: <Medien ausgeschlossen>
14.02.26, 18:13 - Hannah: Leute, bitte wieder das Spülbecken-Sieb benutzen, sonst verstopft der Abfluss wieder mit Essensresten 😅
14.02.26, 18:15 - Lukas: Sorry war ich!
15.02.26, 09:40 - Mina: Der Biomüll hat schon wieder Fruchtfliegen, können wir den echt alle 2 Tage runterbringen?
16.02.26, 20:05 - Tobias: Wer hatte die Heizung im Bad auf Stufe 5 bei offenem Fenster? Bitte Heizung auf 0 beim Stoßlüften!
17.02.26, 22:55 - Hannah: Hey, die Waschmaschine schleudert gerade noch und das Flusensieb im Trockner war komplett voll
18.02.26, 08:20 - Lukas: Kurzer Hinweis: Wohnungstür war heute Nacht nicht abgeschlossen und die Glaswand in der Dusche bitte kurz abziehen 🙏`,
  en: `14.02.26, 18:12 - Hannah: <Media omitted>
14.02.26, 18:13 - Hannah: Hey guys, please keep the sink strainer in so food scraps don't clog the drain again 😅
14.02.26, 18:15 - Lukas: Oops my bad!
15.02.26, 09:40 - Mina: Fruit flies in the bio trash again — can we really empty it every 48 hours?
16.02.26, 20:05 - Tobias: Who left the bathroom heater on 5 with the window open?! Window open = heater 0 please!
17.02.26, 22:55 - Hannah: Quick reminder: dryer lint filter was completely full and the front door was unlocked last night
18.02.26, 08:20 - Lukas: Also please squeegee the shower glass after showering so we don't get mold 🙏`,
}
