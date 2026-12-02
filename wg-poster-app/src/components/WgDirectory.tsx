import {
  ArrowRight,
  Building2,
  Check,
  Globe,
  KeyRound,
  Lock,
  MapPin,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { getCopy } from '../i18n'
import type { CreateWgInput } from '../lib/wgStore'
import { isMemberAwayToday, type Language, type WgProfile } from '../types'

interface WgDirectoryProps {
  lang: Language
  wgs: WgProfile[]
  ruleCountByWg: Record<number, number>
  activeWgId: number | null
  onSelectWg: (wgId: number) => void
  onCreateWg: (input: CreateWgInput) => Promise<number | undefined>
  onSetWgJoined: (wgId: number, joined: boolean) => Promise<void>
}

function generateInviteCode(name: string): string {
  const prefix =
    name
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'WG'
  const suffix = Math.floor(10 + Math.random() * 89)
  return `${prefix}-${suffix}`
}

export function WgDirectory({
  lang,
  wgs,
  ruleCountByWg,
  activeWgId,
  onSelectWg,
  onCreateWg,
  onSetWgJoined,
}: WgDirectoryProps) {
  const t = getCopy(lang)
  const [query, setQuery] = useState('')
  const [showCreate, setShowCreate] = useState(false)

  // Private Invite Code + PIN Lookup
  const [inviteLookup, setInviteLookup] = useState('')
  const [pinInput, setPinInput] = useState('')
  const [lookupError, setLookupError] = useState<string | null>(null)
  const [pinPromptWg, setPinPromptWg] = useState<WgProfile | null>(null)

  // New WG form state (default private!)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [district, setDistrict] = useState('')
  const [membersInput, setMembersInput] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [description, setDescription] = useState('')
  const [wifiSsid, setWifiSsid] = useState('')
  const [wifiPassword, setWifiPassword] = useState('')
  const [rundfunkNumber, setRundfunkNumber] = useState('')
  const [landlordContact, setLandlordContact] = useState('')

  const filteredWgs = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return wgs
    return wgs.filter(
      (wg) =>
        wg.name.toLowerCase().includes(q) ||
        wg.city.toLowerCase().includes(q) ||
        wg.district.toLowerCase().includes(q),
    )
  }, [wgs, query])

  const joinedWgs = filteredWgs.filter((wg) => wg.joined)
  // Discover ONLY lists public WGs!
  const discoverWgs = filteredWgs.filter((wg) => !wg.joined && wg.isPublic)

  async function handleJoinAndOpen(wg: WgProfile) {
    if (wg.id == null) return
    if (!wg.joined && wg.pinCode) {
      setPinPromptWg(wg)
      setPinInput('')
      setLookupError(null)
      return
    }
    if (!wg.joined) {
      await onSetWgJoined(wg.id, true)
    }
    onSelectWg(wg.id)
  }

  async function handleInviteLookup(e: FormEvent) {
    e.preventDefault()
    setLookupError(null)
    const code = inviteLookup.trim().toUpperCase()
    if (!code) return
    const match = wgs.find((w) => w.inviteCode.toUpperCase() === code)
    if (!match || match.id == null) {
      setLookupError(t.directory.inviteNotFound)
      return
    }
    if (match.pinCode && match.pinCode !== pinInput.trim()) {
      setPinPromptWg(match)
      if (pinInput.trim()) {
        setLookupError(t.directory.wrongPin)
      }
      return
    }
    await onSetWgJoined(match.id, true)
    setInviteLookup('')
    setPinInput('')
    setPinPromptWg(null)
    onSelectWg(match.id)
  }

  async function handleConfirmPin(e: FormEvent) {
    e.preventDefault()
    if (!pinPromptWg?.id) return
    if (pinPromptWg.pinCode && pinPromptWg.pinCode !== pinInput.trim()) {
      setLookupError(t.directory.wrongPin)
      return
    }
    await onSetWgJoined(pinPromptWg.id, true)
    const targetId = pinPromptWg.id
    setPinPromptWg(null)
    setPinInput('')
    setLookupError(null)
    onSelectWg(targetId)
  }

  async function handleLeave(wg: WgProfile) {
    if (wg.id == null) return
    await onSetWgJoined(wg.id, false)
  }

  async function handleCreateWg(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || !city.trim()) return

    const memberNames = membersInput
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean)

    const members = (memberNames.length > 0 ? memberNames : ['Du']).map(
      (mName, idx) => ({
        id: `m-${Date.now()}-${idx}`,
        name: mName,
      }),
    )

    const cleanPin = pinCode.replace(/\D/g, '').slice(0, 4)

    const id = await onCreateWg({
      name: name.trim(),
      city: city.trim(),
      district: district.trim() || 'Zentrum',
      inviteCode: generateInviteCode(name),
      isPublic,
      pinCode: cleanPin.length === 4 ? cleanPin : undefined,
      members,
      flatInfo: {
        wifiSsid: wifiSsid.trim() || undefined,
        wifiPassword: wifiPassword.trim() || undefined,
        rundfunkNumber: rundfunkNumber.trim() || undefined,
        landlordContact: landlordContact.trim() || undefined,
      },
      description:
        description.trim() ||
        (lang === 'de'
          ? 'Unsere gemeinsame WG auf WG-Kompass.'
          : 'Our shared flat on WG-Kompass.'),
    })

    setName('')
    setCity('')
    setDistrict('')
    setMembersInput('')
    setPinCode('')
    setIsPublic(false)
    setDescription('')
    setWifiSsid('')
    setWifiPassword('')
    setRundfunkNumber('')
    setLandlordContact('')
    setShowCreate(false)
    if (id != null) {
      onSelectWg(id)
    }
  }

  function renderWgCard(wg: WgProfile) {
    const id = wg.id ?? -1
    const isActive = id === activeWgId
    const rulesCount = ruleCountByWg[id] ?? 0

    return (
      <div
        key={id}
        className={`group flex flex-col justify-between rounded-2xl border bg-white p-5 transition-all ${
          isActive
            ? 'border-stone-900 ring-2 ring-stone-900/10'
            : 'border-stone-200 hover:border-stone-300 hover:shadow-sm'
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isActive
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-700'
                }`}
              >
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold leading-snug text-stone-900">
                  {wg.name}
                </h3>
                <div className="flex items-center gap-1 text-xs text-stone-500">
                  <MapPin className="h-3.5 w-3.5 text-[#D95D39]" />
                  <span>
                    {wg.district}, {wg.city}
                  </span>
                </div>
              </div>
            </div>

            {isActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white">
                <Check className="h-3 w-3" />
                {t.directory.activeBadge}
              </span>
            ) : wg.joined ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                {t.directory.joinedBadge}
              </span>
            ) : null}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            {wg.description}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-600">
            <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 font-medium">
              <Users className="h-3.5 w-3.5 text-stone-500" />
              {wg.members.length} {t.directory.membersLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 font-medium">
              {rulesCount} {t.directory.rulesLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
                wg.isPublic
                  ? 'bg-sky-50 text-sky-800'
                  : 'bg-amber-50 text-amber-900'
              }`}
            >
              {wg.isPublic ? (
                <Globe className="h-3 w-3" />
              ) : (
                <Lock className="h-3 w-3" />
              )}
              {wg.isPublic ? t.directory.publicBadge : t.directory.privateBadge}
            </span>
            {wg.pinCode && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2 py-1 text-[11px] font-semibold text-stone-700">
                <KeyRound className="h-3 w-3 text-[#D95D39]" />
                {t.directory.pinProtected}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-lg border border-dashed border-stone-300 bg-[#FAF8F5] px-2.5 py-1 font-mono text-[11px] font-semibold text-stone-700">
              {wg.inviteCode}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {wg.members.map((member) => {
              const away = isMemberAwayToday(member)
              return (
                <span
                  key={member.id}
                  className={`rounded-full border px-2.5 py-0.5 text-xs ${
                    away
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : 'border-stone-200 bg-white text-stone-600'
                  }`}
                >
                  {member.name}
                  {away ? ` (${t.rotation.awayBadge})` : ''}
                </span>
              )
            })}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-stone-100 pt-4">
          {wg.joined ? (
            <>
              <button
                type="button"
                onClick={() => void handleJoinAndOpen(wg)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-stone-800"
              >
                <span>{t.directory.openBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {!isActive && (
                <button
                  type="button"
                  onClick={() => void handleLeave(wg)}
                  className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-stone-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  {t.directory.leaveBtn}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => void handleJoinAndOpen(wg)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D95D39] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#c14f2d]"
            >
              <Plus className="h-4 w-4" />
              <span>{t.directory.joinBtn}</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-stone-900">
            {t.directory.heading}
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            {t.directory.subheading}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-stone-800"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{t.directory.createBtn}</span>
        </button>
      </div>

      {/* Private Invite Code Lookup */}
      <form
        onSubmit={handleInviteLookup}
        className="mt-6 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
      >
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-stone-500">
          <KeyRound className="h-3.5 w-3.5 text-[#D95D39]" />
          <span>{t.directory.inviteLookupTitle}</span>
        </div>
        <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={inviteLookup}
            onChange={(e) => {
              setInviteLookup(e.target.value)
              setLookupError(null)
            }}
            placeholder={t.directory.inviteLookupPlaceholder}
            className="flex-1 rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 font-mono text-sm uppercase text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder={t.directory.pinPlaceholder}
            className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 font-mono text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none sm:w-52"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#D95D39] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#c14f2d]"
          >
            {t.directory.inviteLookupBtn}
          </button>
        </div>
        {lookupError && (
          <p className="mt-2 text-xs font-medium text-red-600">{lookupError}</p>
        )}
      </form>

      {/* PIN Modal for protected WG */}
      {pinPromptWg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmPin}
            className="w-full max-w-sm rounded-3xl border border-stone-200 bg-white p-6 shadow-xl"
          >
            <h2 className="font-display text-xl font-bold text-stone-900">
              {pinPromptWg.name}
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              {t.directory.pinPlaceholder}
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              className="mt-4 w-full rounded-xl border border-stone-300 bg-[#FAF8F5] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
            />
            {lookupError && (
              <p className="mt-2 text-xs font-medium text-red-600">
                {lookupError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPinPromptWg(null)
                  setLookupError(null)
                }}
                className="rounded-xl border border-stone-200 px-4 py-2 text-xs font-semibold text-stone-600"
              >
                {t.rules.cancel}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-white"
              >
                {t.directory.openBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create New WG Form */}
      {showCreate && (
        <form
          onSubmit={handleCreateWg}
          className="mt-6 rounded-2xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <h2 className="font-display text-xl font-bold text-stone-900">
            {t.directory.createTitle}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                {t.directory.nameLabel} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.directory.namePlaceholder}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                {t.directory.cityLabel} *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.directory.cityPlaceholder}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                {t.directory.districtLabel}
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder={t.directory.districtPlaceholder}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                {t.directory.membersInputLabel}
              </label>
              <input
                type="text"
                value={membersInput}
                onChange={(e) => setMembersInput(e.target.value)}
                placeholder={t.directory.membersPlaceholder}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                {t.directory.pinLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 font-mono text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-500">
                {t.directory.descLabel}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.directory.descPlaceholder}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2 text-sm text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="h-4 w-4 accent-stone-900"
                />
                <span>{t.directory.publicToggleLabel}</span>
              </label>
            </div>

            <div className="border-t border-stone-100 pt-3 sm:col-span-3">
              <p className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
                {t.directory.flatInfoHeading}
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  placeholder={t.directory.wifiSsidLabel}
                  className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                  placeholder={t.directory.wifiPassLabel}
                  className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={rundfunkNumber}
                  onChange={(e) => setRundfunkNumber(e.target.value)}
                  placeholder={t.directory.rundfunkLabel}
                  className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={landlordContact}
                  onChange={(e) => setLandlordContact(e.target.value)}
                  placeholder={t.directory.landlordLabel}
                  className="rounded-xl border border-stone-200 bg-[#FAF8F5] px-3 py-2 text-xs text-stone-900 focus:border-stone-900 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-50"
            >
              {t.rules.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#D95D39] px-5 py-2 text-sm font-semibold text-white hover:bg-[#c14f2d]"
            >
              {t.directory.createSubmit}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-stone-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.directory.searchPlaceholder}
          className="w-full rounded-2xl border border-stone-200 bg-white py-3 pr-4 pl-11 text-sm text-stone-900 shadow-xs placeholder:text-stone-400 focus:border-stone-900 focus:outline-none"
        />
      </div>

      {/* Results */}
      {joinedWgs.length === 0 && discoverWgs.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center text-sm text-stone-500">
          {t.directory.noMatches}
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {joinedWgs.length > 0 && (
            <div>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
                {t.directory.myWgs} ({joinedWgs.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {joinedWgs.map(renderWgCard)}
              </div>
            </div>
          )}

          {discoverWgs.length > 0 && (
            <div>
              <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-500">
                {t.directory.discoverWgs} ({discoverWgs.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {discoverWgs.map(renderWgCard)}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
