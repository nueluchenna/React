export type Language = 'de' | 'en'

export type AppTab = 'rules' | 'posters' | 'pulse' | 'directory'

export type RuleCategory =
  | 'kitchen'
  | 'bathroom'
  | 'trash'
  | 'living'
  | 'quiet'
  | 'general'

export type RuleFrequency = 'daily' | 'weekly' | 'as_needed'

export type RulePriority = 'high' | 'normal'

export interface WgMember {
  id: string
  name: string
  awayFrom?: string
  awayUntil?: string
  excludedItems?: string[]
}

export interface WgFlatInfo {
  wifiSsid?: string
  wifiPassword?: string
  rundfunkNumber?: string
  landlordContact?: string
}

export interface ChoreRotationState {
  captainIndex: number
  lastCompletedBy?: string
  lastCompletedAt?: number
  monthlyExtraIndex: number
  completedMicroIds: string[]
  completedWeekend: boolean
  completedMonthly: boolean
}

export interface WgProfile {
  id?: number
  name: string
  city: string
  district: string
  inviteCode: string
  isPublic: boolean
  pinCode?: string
  members: WgMember[]
  flatInfo?: WgFlatInfo
  choreRotation?: ChoreRotationState
  description: string
  joined: boolean
  createdAt: number
}

export interface WgRule {
  id?: number
  wgId: number
  title: string
  details?: string
  category: RuleCategory
  frequency: RuleFrequency
  priority: RulePriority
  completed: boolean
  sourceFile?: string
  createdAt: number
}

export type PosterFormat =
  | 'poster_a4'
  | 'card_a5'
  | 'stickers'
  | 'welcome_sheet'

export type PosterTheme = 'bauhaus' | 'warm_kitchen' | 'ink_saver'

export type PosterTone = 'friendly' | 'ordnungsamt' | 'cheeky'

export interface ParsedRuleDraft {
  tempId: string
  title: string
  details?: string
  category: RuleCategory
  frequency: RuleFrequency
  priority: RulePriority
  selected: boolean
}

// WG Pulse types
export type PulseTimerKey = 'washer' | 'dryer' | 'bathroom'

export interface PulseTimer {
  id?: number
  wgId: number
  resource: PulseTimerKey
  startedBy: string
  endsAt: number
  note?: string
  updatedAt: number
}

export type RestockStatus = 'needed' | 'claimed' | 'stocked'

export interface RestockItem {
  id?: number
  wgId: number
  name: string
  status: RestockStatus
  claimedBy?: string
  updatedAt: number
}

export interface PulseNudge {
  id?: number
  wgId: number
  textDe: string
  textEn: string
  expiresAt: number
  createdAt: number
}

export type MaintenanceStatus = 'open' | 'reported' | 'fixed'

export interface MaintenanceIssue {
  id?: number
  wgId: number
  title: string
  status: MaintenanceStatus
  reportedBy?: string
  createdAt: number
  updatedAt: number
}

export type BorrowShareKind = 'borrow' | 'free'

export interface BorrowShareItem {
  id?: number
  wgId: number
  kind: BorrowShareKind
  text: string
  author: string
  createdAt: number
}

export function normalizeMembers(raw: unknown): WgMember[] {
  if (!Array.isArray(raw)) return []
  return raw
    .map((item, idx): WgMember | null => {
      if (typeof item === 'string' && item.trim()) {
        return { id: `m-${idx}-${item.trim().toLowerCase()}`, name: item.trim() }
      }
      if (item && typeof item === 'object' && 'name' in item) {
        const obj = item as Partial<WgMember>
        if (typeof obj.name === 'string' && obj.name.trim()) {
          return {
            id: obj.id || `m-${idx}-${obj.name.trim().toLowerCase()}`,
            name: obj.name.trim(),
            awayFrom: obj.awayFrom || undefined,
            awayUntil: obj.awayUntil || undefined,
            excludedItems: Array.isArray(obj.excludedItems)
              ? obj.excludedItems
              : undefined,
          }
        }
      }
      return null
    })
    .filter((m): m is WgMember => m !== null)
}

export function isMemberAwayToday(member: WgMember): boolean {
  if (!member.awayFrom && !member.awayUntil) return false
  const today = new Date().toISOString().slice(0, 10)
  const fromOk = !member.awayFrom || today >= member.awayFrom
  const untilOk = !member.awayUntil || today <= member.awayUntil
  return fromOk && untilOk
}
