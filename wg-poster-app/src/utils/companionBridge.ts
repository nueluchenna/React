import { buildShareableWgUrl } from '../lib/wgStore'
import type { Language, PulseTimerKey, RestockItem, WgProfile } from '../types'

export function openWhatsAppShare(text: string) {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

export function buildChoreCaptainWhatsAppText(
  wg: WgProfile,
  captainName: string,
  nextUpName: string | undefined,
  monthlyExtra: string,
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'rules' })
  if (lang === 'de') {
    return [
      `🧭 *WG-Kompass · Putzplan (${wg.name})*`,
      `👑 Diese Woche: *${captainName}*${nextUpName && nextUpName !== captainName ? ` (danach: ${nextUpName})` : ''}`,
      ``,
      `• Unter der Woche: Biomüll (48h), Bad-Wischlappen, Kühlschrankboden`,
      `• Wochenende: Küche, Bad & Flur`,
      `• Monats-Extra: ${monthlyExtra}`,
      ``,
      `Live-Checkliste: ${link}`,
    ].join('\n')
  }
  return [
    `🧭 *WG-Kompass · Chore Captain (${wg.name})*`,
    `👑 This week: *${captainName}*${nextUpName && nextUpName !== captainName ? ` (next up: ${nextUpName})` : ''}`,
    ``,
    `• Mid-week: Bio trash (48h), swap bath mop rag, wipe fridge bottom`,
    `• Weekend: Kitchen, bathroom & hallway`,
    `• Monthly extra: ${monthlyExtra}`,
    ``,
    `Live checklist: ${link}`,
  ].join('\n')
}

export function buildRestockWhatsAppText(
  wg: WgProfile,
  neededItems: RestockItem[],
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'pulse' })
  const list = neededItems.map((i) => `• ${i.name}`).join('\n')
  if (lang === 'de') {
    return [
      `🛒 *WG-Kompass · Geht zur Neige (${wg.name})*`,
      list,
      ``,
      `Wer einkaufen geht, kann es hier kurz abhaken: ${link}`,
    ].join('\n')
  }
  return [
    `🛒 *WG-Kompass · Running Low (${wg.name})*`,
    list,
    ``,
    `Heading to the store? Claim it here: ${link}`,
  ].join('\n')
}

export function buildTimerWhatsAppText(
  wg: WgProfile,
  resource: PulseTimerKey,
  startedBy: string,
  remainingMin: number,
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'pulse' })
  if (resource === 'bathroom') {
    return lang === 'de'
      ? `🚿 *WG-Kompass Vorwarnung (${wg.name})*\n${startedBy} duscht gleich länger (~${Math.max(remainingMin, 5)} Min.) — muss noch jemand kurz aufs Bad?\n${link}`
      : `🚿 *WG-Kompass Heads-Up (${wg.name})*\n${startedBy} is taking a long shower (~${Math.max(remainingMin, 5)} min) — anyone need the toilet first?\n${link}`
  }
  const labelDe = resource === 'washer' ? 'Waschmaschine' : 'Trockner'
  const labelEn = resource === 'washer' ? 'Washing machine' : 'Dryer'
  if (remainingMin <= 0) {
    return lang === 'de'
      ? `🧺 *WG-Kompass (${wg.name})*\n${labelDe} (${startedBy}) ist fertig & kann ausgeräumt werden.\n${link}`
      : `🧺 *WG-Kompass (${wg.name})*\n${labelEn} (${startedBy}) is done & ready to unload.\n${link}`
  }
  return lang === 'de'
    ? `🧺 *WG-Kompass (${wg.name})*\n${labelDe} läuft gerade (${startedBy}, noch ca. ${remainingMin} Min.).\n${link}`
    : `🧺 *WG-Kompass (${wg.name})*\n${labelEn} is running (${startedBy}, ~${remainingMin} min left).\n${link}`
}

export function buildNudgeWhatsAppText(
  wg: WgProfile,
  nudgeText: string,
  lang: Language,
): string {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'pulse' })
  return lang === 'de'
    ? `🔔 *WG-Kompass Hinweis (${wg.name})*\n${nudgeText}\n${link}`
    : `🔔 *WG-Kompass Heads-Up (${wg.name})*\n${nudgeText}\n${link}`
}

function formatIcsDateLocal(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(date.getHours())}${pad(date.getMinutes())}00`
  )
}

function nextWeekdayDate(targetDay: number, hour: number): Date {
  const d = new Date()
  const diff = (targetDay - d.getDay() + 7) % 7
  d.setDate(d.getDate() + (diff === 0 ? 7 : diff))
  d.setHours(hour, 0, 0, 0)
  return d
}

function escapeIcsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

export function downloadChoreCalendarIcs(
  wg: WgProfile,
  captainName: string,
  monthlyExtra: string,
  lang: Language,
) {
  const link = buildShareableWgUrl(wg.inviteCode, { tab: 'rules' })
  const stamp = formatIcsDateLocal(new Date())

  // Event 1: Mid-Week Micro-Duties (Wednesday 18:00, 30 min)
  const midStart = nextWeekdayDate(3, 18)
  const midEnd = new Date(midStart.getTime() + 30 * 60 * 1000)

  // Event 2: Weekend Clean + Monthly Extra (Sunday 11:00, 60 min)
  const sunStart = nextWeekdayDate(0, 11)
  const sunEnd = new Date(sunStart.getTime() + 60 * 60 * 1000)

  const midSummary =
    lang === 'de'
      ? `WG-Putzplan Mid-Week (${captainName}) · ${wg.name}`
      : `WG Mid-Week Duties (${captainName}) · ${wg.name}`
  const midDesc =
    lang === 'de'
      ? `Biomüll (48h), Bad-Wischlappen tauschen, Kühlschrankboden abwischen.\nLive-Checkliste: ${link}`
      : `Bio trash (48h), swap bathroom mop rag, wipe fridge bottom.\nLive checklist: ${link}`

  const sunSummary =
    lang === 'de'
      ? `WG-Wochenendputz (${captainName}) · ${wg.name}`
      : `WG Weekend Clean (${captainName}) · ${wg.name}`
  const sunDesc =
    lang === 'de'
      ? `Küche, Bad & Flur + Monats-Extra: ${monthlyExtra}.\nLive-Checkliste: ${link}`
      : `Kitchen, bathroom & hallway + Monthly extra: ${monthlyExtra}.\nLive checklist: ${link}`

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//WG-Kompass//Chore Rotation//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:wg-midweek-${wg.inviteCode}-${stamp}@wg-kompass`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsDateLocal(midStart)}`,
    `DTEND:${formatIcsDateLocal(midEnd)}`,
    `SUMMARY:${escapeIcsText(midSummary)}`,
    `DESCRIPTION:${escapeIcsText(midDesc)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(midSummary)}`,
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:wg-weekend-${wg.inviteCode}-${stamp}@wg-kompass`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${formatIcsDateLocal(sunStart)}`,
    `DTEND:${formatIcsDateLocal(sunEnd)}`,
    `SUMMARY:${escapeIcsText(sunSummary)}`,
    `DESCRIPTION:${escapeIcsText(sunDesc)}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT30M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(sunSummary)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `wg-kompass-${wg.inviteCode.toLowerCase()}-putzplan.ics`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
