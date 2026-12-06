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
        className={`group flex flex-col justify-between rounded-3xl bg-[#F4F6F9] p-6 transition ${
          isActive ? 'ring-2 ring-[#2563EB]' : ''
        }`}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isActive
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white text-[#0B1221]'
                }`}
              >
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold leading-snug text-[#0B1221]">
                  {wg.name}
                </h3>
                <div className="flex items-center gap-1 text-xs text-[#526077]">
                  <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>
                    {wg.district}, {wg.city}
                  </span>
                </div>
              </div>
            </div>

            {isActive ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-2.5 py-1 text-xs font-semibold text-white">
                <Check className="h-3 w-3" />
                {t.directory.activeBadge}
              </span>
            ) : wg.joined ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F0FDFA] px-2.5 py-1 text-xs font-semibold text-[#0F766E]">
                {t.directory.joinedBadge}
              </span>
            ) : null}
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#526077]">
            {wg.description}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[#526077] tabular-nums">
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-medium text-[#0B1221]">
              <Users className="h-3.5 w-3.5 text-[#526077]" />
              {wg.members.length} {t.directory.membersLabel}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-medium text-[#0B1221]">
              {rulesCount} {t.directory.rulesLabel}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                wg.isPublic
                  ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'bg-[#FEF3C7] text-[#B45309]'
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
              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0B1221]">
                <KeyRound className="h-3 w-3 text-[#2563EB]" />
                {t.directory.pinProtected}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-mono text-[11px] font-semibold text-[#0B1221]">
              {wg.inviteCode}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {wg.members.map((member) => {
              const away = isMemberAwayToday(member)
              return (
                <span
                  key={member.id}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    away
                      ? 'bg-[#FEF3C7] text-[#B45309]'
                      : 'bg-white text-[#526077]'
                  }`}
                >
                  {member.name}
                  {away ? ` (${t.rotation.awayBadge})` : ''}
                </span>
              )
            })}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 pt-2">
          {wg.joined ? (
            <>
              <button
                type="button"
                onClick={() => void handleJoinAndOpen(wg)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                <span>{t.directory.openBtn}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              {!isActive && (
                <button
                  type="button"
                  onClick={() => void handleLeave(wg)}
                  className="cursor-pointer rounded-full bg-[#FEE2E2] px-4 py-2.5 text-xs font-semibold text-[#BE123C] transition hover:bg-[#FECDD3]"
                >
                  {t.directory.leaveBtn}
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => void handleJoinAndOpen(wg)}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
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
    <section className="mx-auto max-w-5xl px-5 pt-6 pb-20 sm:px-8 sm:pt-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-[#0B1221] sm:text-4xl">
            {t.directory.heading}
          </h1>
          <p className="mt-1.5 text-sm text-[#526077]">
            {t.directory.subheading}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
        >
          {showCreate ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{t.directory.createBtn}</span>
        </button>
      </div>

      {/* Private Invite Code Lookup */}
      <form
        onSubmit={handleInviteLookup}
        className="mt-6 rounded-3xl bg-[#F4F6F9] p-5 sm:p-6"
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#526077]">
          <KeyRound className="h-3.5 w-3.5 text-[#2563EB]" />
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
            className="flex-1 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 font-mono text-sm uppercase text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
            placeholder={t.directory.pinPlaceholder}
            className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 font-mono text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none sm:w-52"
          />
          <button
            type="submit"
            className="cursor-pointer rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            {t.directory.inviteLookupBtn}
          </button>
        </div>
        {lookupError && (
          <p className="mt-2 text-xs font-semibold text-[#BE123C]">
            {lookupError}
          </p>
        )}
      </form>

      {/* PIN Modal for protected WG */}
      {pinPromptWg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleConfirmPin}
            className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B1221]">
                {pinPromptWg.name}
              </h2>
              <p className="mt-1 text-xs text-[#526077]">
                {t.directory.pinPlaceholder}
              </p>
            </div>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
              className="w-full rounded-2xl border border-transparent bg-[#F4F6F9] px-4 py-3 text-center font-mono text-lg tracking-[0.4em] text-[#0B1221] tabular-nums focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
            {lookupError && (
              <p className="text-xs font-semibold text-[#BE123C]">
                {lookupError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setPinPromptWg(null)
                  setLookupError(null)
                }}
                className="cursor-pointer rounded-full bg-[#EBF0F5] px-4 py-2 text-xs font-semibold text-[#0B1221]"
              >
                {t.rules.cancel}
              </button>
              <button
                type="submit"
                className="cursor-pointer rounded-full bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white"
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
          className="mt-6 rounded-3xl bg-[#F4F6F9] p-6"
        >
          <h2 className="font-display text-xl font-bold text-[#0B1221]">
            {t.directory.createTitle}
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.nameLabel} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.directory.namePlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.cityLabel} *
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder={t.directory.cityPlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.districtLabel}
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder={t.directory.districtPlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.membersInputLabel}
              </label>
              <input
                type="text"
                value={membersInput}
                onChange={(e) => setMembersInput(e.target.value)}
                placeholder={t.directory.membersPlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.pinLabel}
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value.replace(/\D/g, ''))}
                placeholder="1234"
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 font-mono text-sm text-[#0B1221] placeholder:text-[#7C8BA1] tabular-nums focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.descLabel}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.directory.descPlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#0B1221]">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>{t.directory.publicToggleLabel}</span>
              </label>
            </div>

            <div className="border-t border-[#E2E8F0] pt-4 sm:col-span-3">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#526077]">
                {t.directory.flatInfoHeading}
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  placeholder={t.directory.wifiSsidLabel}
                  className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
                />
                <input
                  type="text"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                  placeholder={t.directory.wifiPassLabel}
                  className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
                />
                <input
                  type="text"
                  value={rundfunkNumber}
                  onChange={(e) => setRundfunkNumber(e.target.value)}
                  placeholder={t.directory.rundfunkLabel}
                  className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
                />
                <input
                  type="text"
                  value={landlordContact}
                  onChange={(e) => setLandlordContact(e.target.value)}
                  placeholder={t.directory.landlordLabel}
                  className="rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="cursor-pointer rounded-full bg-[#EBF0F5] px-4 py-2.5 text-sm font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
            >
              {t.rules.cancel}
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
            >
              {t.directory.createSubmit}
            </button>
          </div>
        </form>
      )}

      {/* Search Bar */}
      <div className="relative mt-6">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#7C8BA1]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.directory.searchPlaceholder}
          className="w-full rounded-full border border-[#E2E8F0] bg-[#F4F6F9] py-3 pr-4 pl-11 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
        />
      </div>

      {/* Results */}
      {joinedWgs.length === 0 && discoverWgs.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-[#F4F6F9] p-10 text-center text-sm text-[#526077]">
          {t.directory.noMatches}
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          {joinedWgs.length > 0 && (
            <div>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#526077] tabular-nums">
                {t.directory.myWgs} ({joinedWgs.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {joinedWgs.map(renderWgCard)}
              </div>
            </div>
          )}

          {discoverWgs.length > 0 && (
            <div>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#526077] tabular-nums">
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
