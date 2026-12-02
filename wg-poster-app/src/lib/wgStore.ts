import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useState } from 'react'
import { db, ensureSeedData } from '../db'
import {
  normalizeMembers,
  type AppTab,
  type BorrowShareItem,
  type BorrowShareKind,
  type ChoreRotationState,
  type MaintenanceIssue,
  type MaintenanceStatus,
  type PulseNudge,
  type PulseTimer,
  type PulseTimerKey,
  type RestockItem,
  type RestockStatus,
  type RuleCategory,
  type RuleFrequency,
  type RulePriority,
  type WgFlatInfo,
  type WgMember,
  type WgProfile,
  type WgRule,
} from '../types'
import { isSupabaseConfigured, supabase } from './supabase'

const JOINED_WGS_KEY = 'wg-kompass-joined-wgs'

function readJoinedIds(): Set<number> {
  try {
    const raw = window.localStorage.getItem(JOINED_WGS_KEY)
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((n): n is number => typeof n === 'number'))
  } catch {
    return new Set()
  }
}

function writeJoinedIds(ids: Set<number>) {
  window.localStorage.setItem(JOINED_WGS_KEY, JSON.stringify([...ids]))
}

interface SupabaseWgRow {
  id: number
  name: string
  city: string
  district: string
  invite_code: string
  is_public?: boolean
  pin_code?: string | null
  members: unknown
  flat_info?: WgFlatInfo | null
  chore_rotation?: ChoreRotationState | null
  description: string
  created_at: string
}

interface SupabaseRuleRow {
  id: number
  wg_id: number
  title: string
  details: string | null
  category: RuleCategory
  frequency: RuleFrequency
  priority: RulePriority
  completed: boolean
  source_file: string | null
  created_at: string
}

interface SupabasePulseTimerRow {
  id: number
  wg_id: number
  resource: PulseTimerKey
  started_by: string
  ends_at: string
  note: string | null
  updated_at: string
}

interface SupabaseRestockRow {
  id: number
  wg_id: number
  name: string
  status: RestockStatus
  claimed_by: string | null
  updated_at: string
}

interface SupabaseNudgeRow {
  id: number
  wg_id: number
  text_de: string
  text_en: string
  expires_at: string
  created_at: string
}

interface SupabaseMaintenanceRow {
  id: number
  wg_id: number
  title: string
  status: MaintenanceStatus
  reported_by: string | null
  created_at: string
  updated_at: string
}

interface SupabaseBorrowShareRow {
  id: number
  wg_id: number
  kind: BorrowShareKind
  text: string
  author: string
  created_at: string
}

function mapWgRow(row: SupabaseWgRow, joinedIds: Set<number>): WgProfile {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    district: row.district,
    inviteCode: row.invite_code,
    isPublic: Boolean(row.is_public),
    pinCode: row.pin_code ?? undefined,
    members: normalizeMembers(row.members),
    flatInfo: row.flat_info ?? undefined,
    choreRotation: row.chore_rotation ?? undefined,
    description: row.description ?? '',
    joined: joinedIds.has(row.id),
    createdAt: Date.parse(row.created_at) || Date.now(),
  }
}

function mapRuleRow(row: SupabaseRuleRow): WgRule {
  return {
    id: row.id,
    wgId: row.wg_id,
    title: row.title,
    details: row.details ?? undefined,
    category: row.category,
    frequency: row.frequency,
    priority: row.priority,
    completed: row.completed,
    sourceFile: row.source_file ?? undefined,
    createdAt: Date.parse(row.created_at) || Date.now(),
  }
}

export interface DeepLinkParams {
  wgCode: string | null
  tab: AppTab | null
  room: RuleCategory | 'all' | null
}

const VALID_TABS: AppTab[] = ['rules', 'posters', 'pulse', 'directory']
const VALID_ROOMS: (RuleCategory | 'all')[] = [
  'all',
  'kitchen',
  'bathroom',
  'trash',
  'living',
  'quiet',
  'general',
]

export function getDeepLinkParams(): DeepLinkParams {
  const params = new URLSearchParams(window.location.search)
  let wgCode = params.get('wg')?.trim()?.toUpperCase() || null

  if (!wgCode) {
    const match = window.location.pathname.match(/^\/wg\/([^/]+)$/i)
    if (match?.[1]) wgCode = decodeURIComponent(match[1]).toUpperCase()
  }

  const rawTab = params.get('tab')?.trim().toLowerCase() as AppTab | null
  const tab = rawTab && VALID_TABS.includes(rawTab) ? rawTab : null

  const rawRoom = params.get('room')?.trim().toLowerCase() as
    | RuleCategory
    | 'all'
    | null
  const room = rawRoom && VALID_ROOMS.includes(rawRoom) ? rawRoom : null

  return { wgCode, tab, room }
}

export function setWgCodeInUrl(inviteCode: string) {
  const url = new URL(window.location.href)
  if (url.pathname.startsWith('/wg/')) {
    url.pathname = '/'
  }
  url.searchParams.set('wg', inviteCode)
  window.history.replaceState({}, '', url.toString())
}

export function buildShareableWgUrl(
  inviteCode: string,
  options?: { tab?: AppTab; room?: RuleCategory | 'all' },
): string {
  const url = new URL(window.location.origin)
  url.searchParams.set('wg', inviteCode)
  if (options?.room) url.searchParams.set('room', options.room)
  if (options?.tab) url.searchParams.set('tab', options.tab)
  return url.toString()
}

export interface CreateWgInput {
  name: string
  city: string
  district: string
  inviteCode: string
  isPublic: boolean
  pinCode?: string
  members: WgMember[]
  flatInfo?: WgFlatInfo
  description: string
}

export type WgUpdatePatch = Partial<
  Pick<
    WgProfile,
    | 'name'
    | 'city'
    | 'district'
    | 'isPublic'
    | 'pinCode'
    | 'members'
    | 'flatInfo'
    | 'choreRotation'
    | 'description'
  >
>

export type NewRuleInput = Omit<WgRule, 'id' | 'createdAt'>

export type RuleUpdatePatch = Partial<
  Pick<
    WgRule,
    'title' | 'details' | 'category' | 'frequency' | 'priority' | 'completed'
  >
>

export interface WgDataStore {
  mode: 'supabase' | 'local'
  ready: boolean
  syncError: string | null
  wgs: WgProfile[]
  rules: WgRule[]
  pulseTimers: PulseTimer[]
  restockItems: RestockItem[]
  pulseNudges: PulseNudge[]
  maintenanceIssues: MaintenanceIssue[]
  borrowShareItems: BorrowShareItem[]
  createWg: (input: CreateWgInput) => Promise<number | undefined>
  updateWg: (wgId: number, patch: WgUpdatePatch) => Promise<void>
  setWgJoined: (wgId: number, joined: boolean) => Promise<void>
  addRule: (input: NewRuleInput) => Promise<void>
  addRulesBulk: (inputs: NewRuleInput[]) => Promise<void>
  updateRule: (ruleId: number, patch: RuleUpdatePatch) => Promise<void>
  deleteRule: (ruleId: number) => Promise<void>
  resetCompletedRules: (wgId: number) => Promise<void>
  setPulseTimer: (
    wgId: number,
    resource: PulseTimerKey,
    startedBy: string,
    durationMinutes: number,
    note?: string,
  ) => Promise<void>
  clearPulseTimer: (wgId: number, resource: PulseTimerKey) => Promise<void>
  updateRestockItem: (
    itemId: number,
    status: RestockStatus,
    claimedBy?: string,
  ) => Promise<void>
  addRestockItem: (wgId: number, name: string) => Promise<void>
  addPulseNudge: (
    wgId: number,
    textDe: string,
    textEn: string,
    durationHours?: number,
  ) => Promise<void>
  addMaintenanceIssue: (
    wgId: number,
    title: string,
    reportedBy?: string,
  ) => Promise<void>
  updateMaintenanceStatus: (
    issueId: number,
    status: MaintenanceStatus,
    reportedBy?: string,
  ) => Promise<void>
  deleteMaintenanceIssue: (issueId: number) => Promise<void>
  addBorrowShareItem: (
    wgId: number,
    kind: BorrowShareKind,
    text: string,
    author: string,
  ) => Promise<void>
  deleteBorrowShareItem: (itemId: number) => Promise<void>
}

export function useWgData(): WgDataStore {
  const [localReady, setLocalReady] = useState(false)
  const [cloudReady, setCloudReady] = useState(false)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [cloudWgs, setCloudWgs] = useState<WgProfile[]>([])
  const [cloudRules, setCloudRules] = useState<WgRule[]>([])
  const [cloudTimers, setCloudTimers] = useState<PulseTimer[]>([])
  const [cloudRestock, setCloudRestock] = useState<RestockItem[]>([])
  const [cloudNudges, setCloudNudges] = useState<PulseNudge[]>([])
  const [cloudIssues, setCloudIssues] = useState<MaintenanceIssue[]>([])
  const [cloudBorrow, setCloudBorrow] = useState<BorrowShareItem[]>([])

  useEffect(() => {
    if (isSupabaseConfigured) return
    void ensureSeedData().then(() => setLocalReady(true))
  }, [])

  const dexieWgs = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as WgProfile[])
        : db.wgs.toArray().then((rows) =>
            rows.map((w) => ({
              ...w,
              members: normalizeMembers(w.members),
              isPublic: w.isPublic ?? true,
            })),
          ),
    [],
    [] as WgProfile[],
  )
  const dexieRules = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as WgRule[])
        : db.rules.toArray(),
    [],
    [] as WgRule[],
  )
  const dexieTimers = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as PulseTimer[])
        : db.pulseTimers.toArray(),
    [],
    [] as PulseTimer[],
  )
  const dexieRestock = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as RestockItem[])
        : db.restockItems.toArray(),
    [],
    [] as RestockItem[],
  )
  const dexieNudges = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as PulseNudge[])
        : db.pulseNudges.toArray(),
    [],
    [] as PulseNudge[],
  )
  const dexieIssues = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as MaintenanceIssue[])
        : db.maintenanceIssues.toArray(),
    [],
    [] as MaintenanceIssue[],
  )
  const dexieBorrow = useLiveQuery(
    () =>
      isSupabaseConfigured
        ? Promise.resolve([] as BorrowShareItem[])
        : db.borrowShareItems.toArray(),
    [],
    [] as BorrowShareItem[],
  )

  const refreshCloud = useCallback(async () => {
    if (!supabase) return
    const [wgsRes, rulesRes, timersRes, restockRes, nudgesRes, issuesRes, borrowRes] =
      await Promise.all([
        supabase.from('wgs').select('*').order('created_at', { ascending: false }),
        supabase.from('rules').select('*').order('created_at', { ascending: false }),
        supabase.from('pulse_timers').select('*'),
        supabase.from('restock_items').select('*').order('updated_at', { ascending: false }),
        supabase.from('pulse_nudges').select('*').order('created_at', { ascending: false }),
        supabase.from('maintenance_issues').select('*').order('created_at', { ascending: false }),
        supabase.from('borrow_share_items').select('*').order('created_at', { ascending: false }),
      ])

    const firstError =
      wgsRes.error ||
      rulesRes.error ||
      timersRes.error ||
      restockRes.error ||
      nudgesRes.error ||
      issuesRes.error ||
      borrowRes.error

    if (firstError) {
      setSyncError(firstError.message)
      setCloudReady(true)
      return
    }

    const joinedIds = readJoinedIds()
    setCloudWgs(
      ((wgsRes.data ?? []) as SupabaseWgRow[]).map((r) => mapWgRow(r, joinedIds)),
    )
    setCloudRules(((rulesRes.data ?? []) as SupabaseRuleRow[]).map(mapRuleRow))
    setCloudTimers(
      ((timersRes.data ?? []) as SupabasePulseTimerRow[]).map((r) => ({
        id: r.id,
        wgId: r.wg_id,
        resource: r.resource,
        startedBy: r.started_by,
        endsAt: Date.parse(r.ends_at),
        note: r.note ?? undefined,
        updatedAt: Date.parse(r.updated_at),
      })),
    )
    setCloudRestock(
      ((restockRes.data ?? []) as SupabaseRestockRow[]).map((r) => ({
        id: r.id,
        wgId: r.wg_id,
        name: r.name,
        status: r.status,
        claimedBy: r.claimed_by ?? undefined,
        updatedAt: Date.parse(r.updated_at),
      })),
    )
    setCloudNudges(
      ((nudgesRes.data ?? []) as SupabaseNudgeRow[]).map((r) => ({
        id: r.id,
        wgId: r.wg_id,
        textDe: r.text_de,
        textEn: r.text_en,
        expiresAt: Date.parse(r.expires_at),
        createdAt: Date.parse(r.created_at),
      })),
    )
    setCloudIssues(
      ((issuesRes.data ?? []) as SupabaseMaintenanceRow[]).map((r) => ({
        id: r.id,
        wgId: r.wg_id,
        title: r.title,
        status: r.status,
        reportedBy: r.reported_by ?? undefined,
        createdAt: Date.parse(r.created_at),
        updatedAt: Date.parse(r.updated_at),
      })),
    )
    setCloudBorrow(
      ((borrowRes.data ?? []) as SupabaseBorrowShareRow[]).map((r) => ({
        id: r.id,
        wgId: r.wg_id,
        kind: r.kind,
        text: r.text,
        author: r.author,
        createdAt: Date.parse(r.created_at),
      })),
    )
    setSyncError(null)
    setCloudReady(true)
  }, [])

  useEffect(() => {
    if (!supabase) return

    let active = true
    const init = async () => {
      await Promise.resolve()
      if (active) await refreshCloud()
    }
    void init()

    const channel = supabase
      .channel('wg-kompass-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'wgs' }, () => {
        void refreshCloud()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rules' }, () => {
        void refreshCloud()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pulse_timers' }, () => {
        void refreshCloud()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'restock_items' }, () => {
        void refreshCloud()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pulse_nudges' }, () => {
        void refreshCloud()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'maintenance_issues' }, () => {
        void refreshCloud()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'borrow_share_items' }, () => {
        void refreshCloud()
      })
      .subscribe()

    return () => {
      active = false
      void supabase?.removeChannel(channel)
    }
  }, [refreshCloud])

  const createWg = useCallback(
    async (input: CreateWgInput): Promise<number | undefined> => {
      const defaultRotation: ChoreRotationState = {
        captainIndex: 0,
        monthlyExtraIndex: 0,
        completedMicroIds: [],
        completedWeekend: false,
        completedMonthly: false,
      }
      if (supabase) {
        const { data, error } = await supabase
          .from('wgs')
          .insert({
            name: input.name,
            city: input.city,
            district: input.district,
            invite_code: input.inviteCode,
            is_public: input.isPublic,
            pin_code: input.pinCode ?? null,
            members: input.members,
            flat_info: input.flatInfo ?? {},
            chore_rotation: defaultRotation,
            description: input.description,
          })
          .select('id')
          .single()

        if (error) {
          setSyncError(error.message)
          return undefined
        }

        const newId = (data as { id: number }).id
        const joinedIds = readJoinedIds()
        joinedIds.add(newId)
        writeJoinedIds(joinedIds)
        await refreshCloud()
        return newId
      }

      return db.wgs.add({
        ...input,
        choreRotation: defaultRotation,
        joined: true,
        createdAt: Date.now(),
      })
    },
    [refreshCloud],
  )

  const updateWg = useCallback(
    async (wgId: number, patch: WgUpdatePatch) => {
      if (supabase) {
        const payload: Record<string, unknown> = {}
        if (patch.name !== undefined) payload.name = patch.name
        if (patch.city !== undefined) payload.city = patch.city
        if (patch.district !== undefined) payload.district = patch.district
        if (patch.isPublic !== undefined) payload.is_public = patch.isPublic
        if (patch.pinCode !== undefined) payload.pin_code = patch.pinCode ?? null
        if (patch.members !== undefined) payload.members = patch.members
        if (patch.flatInfo !== undefined) payload.flat_info = patch.flatInfo
        if (patch.choreRotation !== undefined)
          payload.chore_rotation = patch.choreRotation
        if (patch.description !== undefined)
          payload.description = patch.description

        const { error } = await supabase
          .from('wgs')
          .update(payload)
          .eq('id', wgId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.wgs.update(wgId, patch)
    },
    [refreshCloud],
  )

  const setWgJoined = useCallback(async (wgId: number, joined: boolean) => {
    if (supabase) {
      const joinedIds = readJoinedIds()
      if (joined) joinedIds.add(wgId)
      else joinedIds.delete(wgId)
      writeJoinedIds(joinedIds)
      setCloudWgs((prev) =>
        prev.map((w) => (w.id === wgId ? { ...w, joined } : w)),
      )
      return
    }
    await db.wgs.update(wgId, { joined })
  }, [])

  const addRule = useCallback(
    async (input: NewRuleInput) => {
      if (supabase) {
        const { error } = await supabase.from('rules').insert({
          wg_id: input.wgId,
          title: input.title,
          details: input.details ?? null,
          category: input.category,
          frequency: input.frequency,
          priority: input.priority,
          completed: input.completed,
          source_file: input.sourceFile ?? null,
        })
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.rules.add({ ...input, createdAt: Date.now() })
    },
    [refreshCloud],
  )

  const addRulesBulk = useCallback(
    async (inputs: NewRuleInput[]) => {
      if (inputs.length === 0) return
      if (supabase) {
        const { error } = await supabase.from('rules').insert(
          inputs.map((item) => ({
            wg_id: item.wgId,
            title: item.title,
            details: item.details ?? null,
            category: item.category,
            frequency: item.frequency,
            priority: item.priority,
            completed: item.completed,
            source_file: item.sourceFile ?? null,
          })),
        )
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      const now = Date.now()
      await db.rules.bulkAdd(
        inputs.map((item, idx) => ({ ...item, createdAt: now + idx })),
      )
    },
    [refreshCloud],
  )

  const updateRule = useCallback(
    async (ruleId: number, patch: RuleUpdatePatch) => {
      if (supabase) {
        const payload: Record<string, unknown> = {}
        if (patch.title !== undefined) payload.title = patch.title
        if (patch.details !== undefined) payload.details = patch.details ?? null
        if (patch.category !== undefined) payload.category = patch.category
        if (patch.frequency !== undefined) payload.frequency = patch.frequency
        if (patch.priority !== undefined) payload.priority = patch.priority
        if (patch.completed !== undefined) payload.completed = patch.completed

        const { error } = await supabase
          .from('rules')
          .update(payload)
          .eq('id', ruleId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.rules.update(ruleId, patch)
    },
    [refreshCloud],
  )

  const deleteRule = useCallback(
    async (ruleId: number) => {
      if (supabase) {
        const { error } = await supabase.from('rules').delete().eq('id', ruleId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.rules.delete(ruleId)
    },
    [refreshCloud],
  )

  const resetCompletedRules = useCallback(
    async (wgId: number) => {
      if (supabase) {
        const { error } = await supabase
          .from('rules')
          .update({ completed: false })
          .eq('wg_id', wgId)
          .eq('completed', true)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      const completed = await db.rules
        .where('wgId')
        .equals(wgId)
        .filter((r) => r.completed)
        .toArray()
      await Promise.all(
        completed
          .filter((r) => r.id != null)
          .map((r) => db.rules.update(r.id!, { completed: false })),
      )
    },
    [refreshCloud],
  )

  // WG Pulse mutations
  const setPulseTimer = useCallback(
    async (
      wgId: number,
      resource: PulseTimerKey,
      startedBy: string,
      durationMinutes: number,
      note?: string,
    ) => {
      const now = Date.now()
      const endsAt = now + durationMinutes * 60 * 1000
      if (supabase) {
        const { error } = await supabase.from('pulse_timers').upsert(
          {
            wg_id: wgId,
            resource,
            started_by: startedBy,
            ends_at: new Date(endsAt).toISOString(),
            note: note ?? null,
            updated_at: new Date(now).toISOString(),
          },
          { onConflict: 'wg_id,resource' },
        )
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      const existing = await db.pulseTimers
        .where('wgId')
        .equals(wgId)
        .filter((t) => t.resource === resource)
        .first()
      if (existing?.id != null) {
        await db.pulseTimers.update(existing.id, {
          startedBy,
          endsAt,
          note,
          updatedAt: now,
        })
      } else {
        await db.pulseTimers.add({
          wgId,
          resource,
          startedBy,
          endsAt,
          note,
          updatedAt: now,
        })
      }
    },
    [refreshCloud],
  )

  const clearPulseTimer = useCallback(
    async (wgId: number, resource: PulseTimerKey) => {
      if (supabase) {
        const { error } = await supabase
          .from('pulse_timers')
          .delete()
          .eq('wg_id', wgId)
          .eq('resource', resource)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      const existing = await db.pulseTimers
        .where('wgId')
        .equals(wgId)
        .filter((t) => t.resource === resource)
        .first()
      if (existing?.id != null) {
        await db.pulseTimers.delete(existing.id)
      }
    },
    [refreshCloud],
  )

  const updateRestockItem = useCallback(
    async (itemId: number, status: RestockStatus, claimedBy?: string) => {
      const now = Date.now()
      if (supabase) {
        const { error } = await supabase
          .from('restock_items')
          .update({
            status,
            claimed_by: status === 'claimed' ? (claimedBy ?? null) : null,
            updated_at: new Date(now).toISOString(),
          })
          .eq('id', itemId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.restockItems.update(itemId, {
        status,
        claimedBy: status === 'claimed' ? claimedBy : undefined,
        updatedAt: now,
      })
    },
    [refreshCloud],
  )

  const addRestockItem = useCallback(
    async (wgId: number, name: string) => {
      const now = Date.now()
      if (supabase) {
        const { error } = await supabase.from('restock_items').insert({
          wg_id: wgId,
          name,
          status: 'needed',
          updated_at: new Date(now).toISOString(),
        })
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.restockItems.add({
        wgId,
        name,
        status: 'needed',
        updatedAt: now,
      })
    },
    [refreshCloud],
  )

  const addPulseNudge = useCallback(
    async (
      wgId: number,
      textDe: string,
      textEn: string,
      durationHours = 3,
    ) => {
      const now = Date.now()
      const expiresAt = now + durationHours * 60 * 60 * 1000
      if (supabase) {
        const { error } = await supabase.from('pulse_nudges').insert({
          wg_id: wgId,
          text_de: textDe,
          text_en: textEn,
          expires_at: new Date(expiresAt).toISOString(),
        })
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.pulseNudges.add({
        wgId,
        textDe,
        textEn,
        expiresAt,
        createdAt: now,
      })
    },
    [refreshCloud],
  )

  const addMaintenanceIssue = useCallback(
    async (wgId: number, title: string, reportedBy?: string) => {
      const now = Date.now()
      if (supabase) {
        const { error } = await supabase.from('maintenance_issues').insert({
          wg_id: wgId,
          title,
          status: 'open',
          reported_by: reportedBy ?? null,
        })
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.maintenanceIssues.add({
        wgId,
        title,
        status: 'open',
        reportedBy,
        createdAt: now,
        updatedAt: now,
      })
    },
    [refreshCloud],
  )

  const updateMaintenanceStatus = useCallback(
    async (issueId: number, status: MaintenanceStatus, reportedBy?: string) => {
      const now = Date.now()
      if (supabase) {
        const payload: Record<string, unknown> = {
          status,
          updated_at: new Date(now).toISOString(),
        }
        if (reportedBy !== undefined) payload.reported_by = reportedBy
        const { error } = await supabase
          .from('maintenance_issues')
          .update(payload)
          .eq('id', issueId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.maintenanceIssues.update(issueId, {
        status,
        ...(reportedBy !== undefined ? { reportedBy } : {}),
        updatedAt: now,
      })
    },
    [refreshCloud],
  )

  const deleteMaintenanceIssue = useCallback(
    async (issueId: number) => {
      if (supabase) {
        const { error } = await supabase
          .from('maintenance_issues')
          .delete()
          .eq('id', issueId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.maintenanceIssues.delete(issueId)
    },
    [refreshCloud],
  )

  const addBorrowShareItem = useCallback(
    async (
      wgId: number,
      kind: BorrowShareKind,
      text: string,
      author: string,
    ) => {
      if (supabase) {
        const { error } = await supabase.from('borrow_share_items').insert({
          wg_id: wgId,
          kind,
          text,
          author,
        })
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.borrowShareItems.add({
        wgId,
        kind,
        text,
        author,
        createdAt: Date.now(),
      })
    },
    [refreshCloud],
  )

  const deleteBorrowShareItem = useCallback(
    async (itemId: number) => {
      if (supabase) {
        const { error } = await supabase
          .from('borrow_share_items')
          .delete()
          .eq('id', itemId)
        if (error) setSyncError(error.message)
        else await refreshCloud()
        return
      }
      await db.borrowShareItems.delete(itemId)
    },
    [refreshCloud],
  )

  return {
    mode: isSupabaseConfigured ? 'supabase' : 'local',
    ready: isSupabaseConfigured ? cloudReady : localReady,
    syncError,
    wgs: isSupabaseConfigured ? cloudWgs : dexieWgs,
    rules: isSupabaseConfigured ? cloudRules : dexieRules,
    pulseTimers: isSupabaseConfigured ? cloudTimers : dexieTimers,
    restockItems: isSupabaseConfigured ? cloudRestock : dexieRestock,
    pulseNudges: isSupabaseConfigured ? cloudNudges : dexieNudges,
    maintenanceIssues: isSupabaseConfigured ? cloudIssues : dexieIssues,
    borrowShareItems: isSupabaseConfigured ? cloudBorrow : dexieBorrow,
    createWg,
    updateWg,
    setWgJoined,
    addRule,
    addRulesBulk,
    updateRule,
    deleteRule,
    resetCompletedRules,
    setPulseTimer,
    clearPulseTimer,
    updateRestockItem,
    addRestockItem,
    addPulseNudge,
    addMaintenanceIssue,
    updateMaintenanceStatus,
    deleteMaintenanceIssue,
    addBorrowShareItem,
    deleteBorrowShareItem,
  }
}
