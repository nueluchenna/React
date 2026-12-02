import {
  Check,
  Compass,
  Flag,
  Languages,
  Printer,
  Scissors,
  Sparkles,
  Wifi,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  CATEGORY_ORDER,
  getCategoryLabel,
  getCopy,
  getFrequencyLabel,
} from '../i18n'
import {
  buildShareableWgUrl,
  type NewRuleInput,
  type WgUpdatePatch,
} from '../lib/wgStore'
import type {
  Language,
  PosterFormat,
  PosterTheme,
  PosterTone,
  RuleCategory,
  WgProfile,
  WgRule,
} from '../types'
import { CATEGORY_META } from '../utils/categoryMeta'
import {
  buildWifiQrPayload,
  findBilingualPartner,
  formatRuleWithTone,
  getToneHeaderTag,
  SURVIVAL_PACKS,
  type SurvivalPack,
} from '../utils/posterContent'
import { QrCodeSvg } from './QrCodeSvg'

interface PosterStudioProps {
  lang: Language
  wg: WgProfile
  rules: WgRule[]
  initialRoom: RuleCategory | 'all'
  onAddRulesBulk: (rules: NewRuleInput[]) => Promise<void>
  onUpdateWg: (wgId: number, patch: WgUpdatePatch) => Promise<void>
}

export function PosterStudio({
  lang,
  wg,
  rules,
  initialRoom,
  onAddRulesBulk,
  onUpdateWg,
}: PosterStudioProps) {
  const t = getCopy(lang)

  const [room, setRoom] = useState<RuleCategory | 'all'>(initialRoom)
  const [format, setFormat] = useState<PosterFormat>('poster_a4')
  const [theme, setTheme] = useState<PosterTheme>('bauhaus')
  const [tone, setTone] = useState<PosterTone>('friendly')
  const [bilingualPrint, setBilingualPrint] = useState(false)
  const [customTitle, setCustomTitle] = useState('')
  const [customSubtitle, setCustomSubtitle] = useState('')
  const [showCheckboxes, setShowCheckboxes] = useState(true)
  const [showBadges, setShowBadges] = useState(true)
  const [showFooter, setShowFooter] = useState(true)
  const [excludedIds, setExcludedIds] = useState<Set<number>>(new Set())
  const [packToast, setPackToast] = useState<string | null>(null)

  const roomRules = useMemo(() => {
    if (room === 'all' || format === 'welcome_sheet') return rules
    return rules.filter((r) => r.category === room)
  }, [rules, room, format])

  const activeRules = useMemo(() => {
    return roomRules.filter((r) => r.id == null || !excludedIds.has(r.id))
  }, [roomRules, excludedIds])

  const defaultHeadline = useMemo(() => {
    if (format === 'welcome_sheet') {
      return lang === 'de' ? `Willkommen in der ${wg.name}` : `Welcome to ${wg.name}`
    }
    if (room === 'all') {
      return lang === 'de' ? 'Unsere WG-Regeln' : 'Our House Rules'
    }
    const label = getCategoryLabel(room, lang)
    return lang === 'de' ? `${label}-Regeln` : `${label} Rules`
  }, [room, lang, format, wg.name])

  const headline = customTitle.trim() || defaultHeadline
  const subtitle =
    customSubtitle.trim() || `${wg.name} · ${getToneHeaderTag(tone, lang)}`

  const accentHex =
    room === 'all' || format === 'welcome_sheet'
      ? '#D95D39'
      : CATEGORY_META[room].accentHex
  const softHex =
    room === 'all' || format === 'welcome_sheet'
      ? '#FEF3EC'
      : CATEGORY_META[room].softHex

  const RoomIcon =
    room === 'all' || format === 'welcome_sheet'
      ? Compass
      : CATEGORY_META[room].icon

  const pulseQrUrl = buildShareableWgUrl(wg.inviteCode, {
    room,
    tab: 'pulse',
  })

  function toggleRule(id: number | undefined) {
    if (id == null) return
    setExcludedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleRoomChange(nextRoom: RuleCategory | 'all') {
    setRoom(nextRoom)
    setExcludedIds(new Set())
    setCustomTitle('')
  }

  async function handleLoadSurvivalPack(pack: SurvivalPack) {
    if (wg.id == null) return
    const existingTitles = new Set(rules.map((r) => r.title.toLowerCase()))
    const toInsert: NewRuleInput[] = pack.rules
      .map((r) => ({
        wgId: wg.id!,
        title: lang === 'de' ? r.titleDe : r.titleEn,
        details: lang === 'de' ? r.detailsDe : r.detailsEn,
        category: r.category,
        frequency: r.frequency,
        priority: r.priority,
        completed: false,
        sourceFile: lang === 'de' ? pack.labelDe : pack.labelEn,
      }))
      .filter((r) => !existingTitles.has(r.title.toLowerCase()))

    if (toInsert.length > 0) {
      await onAddRulesBulk(toInsert)
    }
    setRoom(pack.room)
    setExcludedIds(new Set())
    setCustomTitle('')
    setPackToast(
      `${lang === 'de' ? pack.labelDe : pack.labelEn}: +${toInsert.length} ${t.posters.survivalPackAdded}`,
    )
    window.setTimeout(() => setPackToast(null), 3000)
  }

  async function handleUpdateFlatInfoField(
    field: 'wifiSsid' | 'wifiPassword' | 'rundfunkNumber' | 'landlordContact',
    value: string,
  ) {
    if (wg.id == null) return
    await onUpdateWg(wg.id, {
      flatInfo: {
        ...(wg.flatInfo ?? {}),
        [field]: value || undefined,
      },
    })
  }

  const themeClasses = {
    bauhaus: {
      canvas: 'bg-white border-[3px] border-stone-900 rounded-none',
      headerStyle: { backgroundColor: accentHex, color: '#FFFFFF' },
      ruleCard: 'border-2 border-stone-900 bg-white',
      badge: 'border border-stone-900 bg-stone-100 text-stone-900',
      checkbox: 'border-2 border-stone-900',
      footer: 'border-t-2 border-stone-900 bg-stone-100 text-stone-800',
    },
    warm_kitchen: {
      canvas: 'bg-[#FFFBF2] border-2 border-stone-200 rounded-3xl',
      headerStyle: { backgroundColor: softHex, color: '#1C1917' },
      ruleCard: 'border border-stone-200/90 bg-white/90 rounded-2xl',
      badge: 'bg-stone-100 text-stone-700 rounded-full',
      checkbox: 'border-2 border-stone-400 rounded-md',
      footer:
        'border-t border-stone-200 bg-[#F7F1E3] text-stone-700 rounded-b-3xl',
    },
    ink_saver: {
      canvas: 'bg-white border-2 border-black rounded-lg',
      headerStyle: {
        backgroundColor: '#FFFFFF',
        color: '#000000',
        borderBottom: '2px solid #000000',
      },
      ruleCard: 'border border-black/80 bg-white rounded-md',
      badge: 'border border-black text-black bg-white rounded-sm',
      checkbox: 'border-2 border-black',
      footer: 'border-t-2 border-black bg-white text-black',
    },
  }[theme]

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Studio Header (hidden on print) */}
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-stone-900">
            {t.posters.heading}
          </h1>
          <p className="mt-1 text-sm text-stone-600">{t.posters.subheading}</p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          disabled={format !== 'welcome_sheet' && activeRules.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#c14f2d] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Printer className="h-4 w-4" />
          <span>{t.posters.printBtn}</span>
        </button>
      </div>

      {/* 1-Click Real WG Survival Packs Bar */}
      <div className="no-print mt-5 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
            <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" />
            <span>{t.posters.survivalPacksLabel}</span>
          </div>
          {packToast && (
            <span className="rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-800">
              {packToast}
            </span>
          )}
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {SURVIVAL_PACKS.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => void handleLoadSurvivalPack(pack)}
              className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-1.5 text-xs font-semibold text-stone-800 transition-colors hover:border-[#D95D39] hover:bg-[#D95D39]/5 hover:text-[#D95D39]"
            >
              + {lang === 'de' ? pack.labelDe : pack.labelEn}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Controls Sidebar (hidden on print) */}
        <aside className="no-print space-y-5 lg:col-span-4">
          {/* Format Picker */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {t.posters.formatLabel}
            </h2>
            <div className="mt-2.5 grid grid-cols-1 gap-2">
              {(
                [
                  'poster_a4',
                  'card_a5',
                  'stickers',
                  'welcome_sheet',
                ] as PosterFormat[]
              ).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-colors ${
                    format === fmt
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-[#FAF8F5] text-stone-700 hover:border-stone-400'
                  }`}
                >
                  <span>{t.posters.formats[fmt]}</span>
                  {format === fmt && <Check className="h-4 w-4" />}
                </button>
              ))}
            </div>
          </div>

          {/* Tone / Vibe Dial */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {t.posters.toneLabel}
            </h2>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(['friendly', 'ordnungsamt', 'cheeky'] as PosterTone[]).map(
                (tn) => (
                  <button
                    key={tn}
                    type="button"
                    onClick={() => setTone(tn)}
                    className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                      tone === tn
                        ? 'border-[#D95D39] bg-[#D95D39] text-white'
                        : 'border-stone-200 bg-[#FAF8F5] text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {t.posters.tones[tn]}
                  </button>
                ),
              )}
            </div>

            <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs font-semibold text-stone-800">
              <input
                type="checkbox"
                checked={bilingualPrint}
                onChange={(e) => setBilingualPrint(e.target.checked)}
                className="h-4 w-4 accent-[#D95D39]"
              />
              <Languages className="h-3.5 w-3.5 text-[#D95D39]" />
              <span>{t.posters.bilingualPrint}</span>
            </label>
          </div>

          {/* Room Scope (for posters/cards/stickers) */}
          {format !== 'welcome_sheet' ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {t.posters.roomLabel}
              </h2>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleRoomChange('all')}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    room === 'all'
                      ? 'border-stone-900 bg-stone-900 text-white'
                      : 'border-stone-200 bg-[#FAF8F5] text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {getCategoryLabel('all', lang)}
                </button>
                {CATEGORY_ORDER.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleRoomChange(cat)}
                    className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                      room === cat
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-[#FAF8F5] text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {getCategoryLabel(cat, lang)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* Quick Flat Info Editor for Welcome Sheet */
            <div className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {t.directory.flatInfoHeading}
              </h2>
              <input
                type="text"
                defaultValue={wg.flatInfo?.wifiSsid ?? ''}
                onBlur={(e) =>
                  void handleUpdateFlatInfoField('wifiSsid', e.target.value)
                }
                placeholder={t.directory.wifiSsidLabel}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900"
              />
              <input
                type="text"
                defaultValue={wg.flatInfo?.wifiPassword ?? ''}
                onBlur={(e) =>
                  void handleUpdateFlatInfoField('wifiPassword', e.target.value)
                }
                placeholder={t.directory.wifiPassLabel}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900"
              />
              <input
                type="text"
                defaultValue={wg.flatInfo?.rundfunkNumber ?? ''}
                onBlur={(e) =>
                  void handleUpdateFlatInfoField(
                    'rundfunkNumber',
                    e.target.value,
                  )
                }
                placeholder={t.directory.rundfunkLabel}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900"
              />
              <input
                type="text"
                defaultValue={wg.flatInfo?.landlordContact ?? ''}
                onBlur={(e) =>
                  void handleUpdateFlatInfoField(
                    'landlordContact',
                    e.target.value,
                  )
                }
                placeholder={t.directory.landlordLabel}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900"
              />
            </div>
          )}

          {/* Visual Theme */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {t.posters.themeLabel}
            </h2>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {(['bauhaus', 'warm_kitchen', 'ink_saver'] as PosterTheme[]).map(
                (th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => setTheme(th)}
                    className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold transition-colors ${
                      theme === th
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-[#FAF8F5] text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {t.posters.themes[th]}
                  </button>
                ),
              )}
            </div>
          </div>

          {/* Customize Text & Toggles */}
          <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {t.posters.customizeLabel}
            </h2>
            <input
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              placeholder={defaultHeadline}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
            />
            <input
              type="text"
              value={customSubtitle}
              onChange={(e) => setCustomSubtitle(e.target.value)}
              placeholder={subtitle}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
            />
            <div className="space-y-2 pt-1 text-xs font-medium text-stone-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showCheckboxes}
                  onChange={(e) => setShowCheckboxes(e.target.checked)}
                  className="h-4 w-4 accent-stone-900"
                />
                <span>{t.posters.showCheckboxes}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showBadges}
                  onChange={(e) => setShowBadges(e.target.checked)}
                  className="h-4 w-4 accent-stone-900"
                />
                <span>{t.posters.showBadges}</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showFooter}
                  onChange={(e) => setShowFooter(e.target.checked)}
                  className="h-4 w-4 accent-stone-900"
                />
                <span>{t.posters.showFooter}</span>
              </label>
            </div>
          </div>

          {/* Included Rules Picker */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                {t.posters.includedRules} ({activeRules.length}/{roomRules.length})
              </h2>
              {excludedIds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setExcludedIds(new Set())}
                  className="text-xs font-semibold text-[#D95D39] hover:underline"
                >
                  {t.posters.selectAll}
                </button>
              )}
            </div>
            <div className="mt-2.5 max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {roomRules.map((rule) => {
                const included = rule.id == null || !excludedIds.has(rule.id)
                return (
                  <label
                    key={rule.id}
                    className="flex cursor-pointer items-start gap-2 rounded-lg p-1.5 text-xs hover:bg-stone-50"
                  >
                    <input
                      type="checkbox"
                      checked={included}
                      onChange={() => toggleRule(rule.id)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-stone-900"
                    />
                    <span
                      className={
                        included ? 'text-stone-800' : 'text-stone-400 line-through'
                      }
                    >
                      {rule.title}
                    </span>
                  </label>
                )
              })}
            </div>
          </div>
        </aside>

        {/* Right Live Print Preview */}
        <div className="print-only-wrapper lg:col-span-8">
          <div className="no-print mb-2 flex items-center justify-between text-xs text-stone-500">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" />
              {t.posters.formats[format]} · {t.posters.themes[theme]} ·{' '}
              {t.posters.tones[tone]}
            </span>
            <span>
              {activeRules.length} {t.rules.totalRules}
            </span>
          </div>

          {format === 'welcome_sheet' ? (
            /* 1-PAGE NEW FLATMATE / SUBTENANT WELCOME SHEET */
            <div
              className={`print-canvas overflow-hidden shadow-lg ${themeClasses.canvas}`}
            >
              <div style={themeClasses.headerStyle} className="p-6 sm:p-8">
                <div className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-80">
                  {lang === 'de'
                    ? 'NEUE MITBEWOHNER*INNEN & UNTERMIETE'
                    : 'NEW FLATMATE & SUBTENANT WELCOME SHEET'}
                </div>
                <h2 className="mt-1 font-display text-3xl font-bold tracking-tight">
                  {headline}
                </h2>
                <p className="mt-1 text-sm opacity-85">
                  {wg.district}, {wg.city} ·{' '}
                  {wg.members.map((m) => m.name).join(' · ')}
                </p>
              </div>

              <div className="space-y-5 p-6 sm:p-8">
                {/* Wi-Fi + Rundfunk + Landlord Strip */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className={`flex items-center justify-between gap-3 p-4 ${themeClasses.ruleCard}`}>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-500">
                        <Wifi className="h-3.5 w-3.5 text-[#D95D39]" />
                        <span>Wi-Fi / WLAN</span>
                      </div>
                      <p className="mt-1 font-mono text-sm font-bold text-stone-900">
                        {wg.flatInfo?.wifiSsid || '—'}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-stone-600">
                        {wg.flatInfo?.wifiPassword || '—'}
                      </p>
                    </div>
                    {wg.flatInfo?.wifiSsid && (
                      <QrCodeSvg
                        value={buildWifiQrPayload(
                          wg.flatInfo.wifiSsid,
                          wg.flatInfo.wifiPassword,
                        )}
                        size={72}
                        label="Wi-Fi QR Code"
                      />
                    )}
                  </div>

                  <div className={`space-y-2 p-4 ${themeClasses.ruleCard}`}>
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                        {t.directory.rundfunkLabel}
                      </div>
                      <p className="font-mono text-sm font-bold text-stone-900">
                        {wg.flatInfo?.rundfunkNumber || '—'}
                      </p>
                    </div>
                    <div className="border-t border-stone-200 pt-2">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
                        {t.directory.landlordLabel}
                      </div>
                      <p className="text-xs font-medium text-stone-700">
                        {wg.flatInfo?.landlordContact || '—'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Top House Rules */}
                <div>
                  <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-stone-500">
                    {lang === 'de'
                      ? 'Die wichtigsten WG-Regeln auf einen Blick'
                      : 'Top House Rules at a Glance'}
                  </h3>
                  <div className="space-y-2">
                    {activeRules.slice(0, 7).map((rule, idx) => {
                      const toned = formatRuleWithTone(
                        rule.title,
                        idx,
                        tone,
                        lang,
                      )
                      const partner = bilingualPrint
                        ? findBilingualPartner(rule.title, lang)
                        : null
                      return (
                        <div
                          key={rule.id ?? idx}
                          className={`flex items-start gap-3 p-3 ${themeClasses.ruleCard}`}
                        >
                          <span className="font-display text-sm font-bold text-[#D95D39]">
                            {idx + 1}.
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-stone-900">
                              {toned}
                            </p>
                            {partner && (
                              <p className="mt-0.5 text-xs italic text-stone-500">
                                {partner}
                              </p>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>

              {/* Welcome Sheet QR Footer */}
              <div
                className={`flex items-center justify-between gap-4 px-6 py-4 ${themeClasses.footer}`}
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider">
                    {t.posters.wgCodeFooter}
                  </p>
                  <p className="mt-0.5 font-mono text-sm font-bold">
                    {wg.inviteCode}
                    {wg.pinCode ? ` · PIN: ${wg.pinCode}` : ''}
                  </p>
                </div>
                <QrCodeSvg value={pulseQrUrl} size={74} />
              </div>
            </div>
          ) : activeRules.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-stone-300 bg-white/70 p-16 text-center text-sm text-stone-500">
              {t.posters.emptyPoster}
            </div>
          ) : format === 'stickers' ? (
            /* STICKER SHEET FORMAT (6 Cut-Out Stickers with QR) */
            <div className="print-canvas rounded-3xl border border-stone-200 bg-white p-6 shadow-md sm:p-8">
              <div className="mb-5 flex items-center justify-between border-b border-dashed border-stone-300 pb-3">
                <div>
                  <div className="font-display text-xl font-bold text-stone-900">
                    {headline}
                  </div>
                  <div className="text-xs text-stone-500">{subtitle}</div>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
                  <Scissors className="h-4 w-4" />
                  <span>{t.posters.cutLineHint}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {activeRules.slice(0, 6).map((rule, idx) => {
                  const meta = CATEGORY_META[rule.category]
                  const Icon = meta.icon
                  const isInkSaver = theme === 'ink_saver'
                  const toned = formatRuleWithTone(rule.title, idx, tone, lang)
                  const partner = bilingualPrint
                    ? findBilingualPartner(rule.title, lang)
                    : null
                  const stickerUrl = buildShareableWgUrl(wg.inviteCode, {
                    room: rule.category,
                    tab: 'pulse',
                  })
                  return (
                    <div
                      key={rule.id ?? idx}
                      className="flex flex-col justify-between rounded-2xl border-2 border-dashed border-stone-400 p-4"
                      style={{
                        backgroundColor: isInkSaver
                          ? '#FFFFFF'
                          : theme === 'warm_kitchen'
                            ? meta.softHex
                            : '#FFFFFF',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: isInkSaver
                              ? '#000000'
                              : meta.accentHex,
                            color: '#FFFFFF',
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <QrCodeSvg value={stickerUrl} size={48} />
                      </div>

                      <div className="mt-3">
                        <p className="font-display text-base font-bold leading-snug text-stone-900">
                          {toned}
                        </p>
                        {partner && (
                          <p className="mt-1 text-xs italic text-stone-600">
                            {partner}
                          </p>
                        )}
                        {rule.details && (
                          <p className="mt-1 text-xs leading-snug text-stone-600">
                            {rule.details}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-2 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                        <span>{getCategoryLabel(rule.category, lang)}</span>
                        <span>{wg.inviteCode}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            /* WALL POSTER (A4) OR FRIDGE CARD (A5) */
            <div
              className={`print-canvas mx-auto overflow-hidden shadow-lg ${themeClasses.canvas} ${
                format === 'card_a5' ? 'max-w-lg' : 'w-full'
              }`}
            >
              <div
                style={themeClasses.headerStyle}
                className={format === 'card_a5' ? 'p-5 sm:p-6' : 'p-6 sm:p-8'}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex shrink-0 items-center justify-center ${
                        format === 'card_a5' ? 'h-11 w-11' : 'h-14 w-14'
                      } ${
                        theme === 'bauhaus'
                          ? 'border-2 border-white/40 bg-black/15'
                          : theme === 'ink_saver'
                            ? 'border-2 border-black bg-white text-black'
                            : 'rounded-2xl bg-white shadow-xs'
                      }`}
                    >
                      <RoomIcon
                        className={format === 'card_a5' ? 'h-6 w-6' : 'h-7 w-7'}
                        style={
                          theme === 'warm_kitchen'
                            ? { color: accentHex }
                            : undefined
                        }
                      />
                    </div>
                    <div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.2em] opacity-80">
                        {wg.name} · {wg.city}
                      </div>
                      <h2
                        className={`font-display font-bold leading-tight tracking-tight ${
                          format === 'card_a5'
                            ? 'text-2xl'
                            : 'text-3xl sm:text-4xl'
                        }`}
                      >
                        {headline}
                      </h2>
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-xs font-medium opacity-85 sm:text-sm">
                  {subtitle}
                </p>
              </div>

              <div
                className={
                  format === 'card_a5'
                    ? 'space-y-2.5 p-5'
                    : 'space-y-3 p-6 sm:p-8'
                }
              >
                {activeRules.map((rule, index) => {
                  const Icon = CATEGORY_META[rule.category].icon
                  const toned = formatRuleWithTone(
                    rule.title,
                    index,
                    tone,
                    lang,
                  )
                  const partner = bilingualPrint
                    ? findBilingualPartner(rule.title, lang)
                    : null
                  return (
                    <div
                      key={rule.id ?? index}
                      className={`flex items-start gap-3.5 ${
                        format === 'card_a5' ? 'p-3' : 'p-4'
                      } ${themeClasses.ruleCard}`}
                    >
                      {showCheckboxes ? (
                        <div
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center ${themeClasses.checkbox}`}
                        />
                      ) : (
                        <span className="font-display mt-0.5 w-5 shrink-0 text-center text-sm font-bold text-stone-500">
                          {index + 1}.
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p
                              className={`font-semibold leading-snug text-stone-900 ${
                                format === 'card_a5' ? 'text-sm' : 'text-base'
                              }`}
                            >
                              {toned}
                            </p>
                            {partner && (
                              <p className="mt-0.5 text-xs italic text-stone-500">
                                {partner}
                              </p>
                            )}
                          </div>
                          {rule.priority === 'high' && (
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                theme === 'ink_saver'
                                  ? 'border border-black text-black'
                                  : 'rounded-full bg-[#D95D39]/15 text-[#D95D39]'
                              }`}
                            >
                              <Flag className="h-3 w-3" />
                              {t.rules.priorityHigh}
                            </span>
                          )}
                        </div>

                        {rule.details && (
                          <p className="mt-1 text-xs leading-relaxed text-stone-600">
                            {rule.details}
                          </p>
                        )}

                        {showBadges && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            {room === 'all' && (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold ${themeClasses.badge}`}
                              >
                                <Icon className="h-3 w-3" />
                                {getCategoryLabel(rule.category, lang)}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 text-[10px] font-semibold ${themeClasses.badge}`}
                            >
                              {getFrequencyLabel(rule.frequency, lang)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>

              {showFooter && (
                <div
                  className={`flex items-center justify-between gap-4 px-6 py-4 text-xs ${themeClasses.footer}`}
                >
                  <div className="space-y-1">
                    <div className="font-semibold">
                      {wg.members.map((m) => m.name).join(' · ')}
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                      <span className="font-sans font-normal opacity-80">
                        {t.posters.wgCodeFooter}:
                      </span>
                      <span className="rounded border border-current px-2 py-0.5">
                        {wg.inviteCode}
                      </span>
                    </div>
                  </div>
                  <QrCodeSvg value={pulseQrUrl} size={68} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
