import {
  Check,
  FileUp,
  Flag,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import {
  CATEGORY_ORDER,
  getCategoryLabel,
  getCopy,
  getFrequencyLabel,
} from '../i18n'
import type {
  NewRuleInput,
  RuleUpdatePatch,
  WgUpdatePatch,
} from '../lib/wgStore'
import type {
  Language,
  RuleCategory,
  RuleFrequency,
  RulePriority,
  WgProfile,
  WgRule,
} from '../types'
import { CATEGORY_META } from '../utils/categoryMeta'
import { ChoreRotationCard } from './ChoreRotationCard'
import { PdfImportModal } from './PdfImportModal'

interface RulesChecklistProps {
  lang: Language
  wg: WgProfile
  rules: WgRule[]
  onAddRule: (rule: NewRuleInput) => Promise<void>
  onAddRulesBulk: (rules: NewRuleInput[]) => Promise<void>
  onUpdateRule: (ruleId: number, patch: RuleUpdatePatch) => Promise<void>
  onDeleteRule: (ruleId: number) => Promise<void>
  onResetCompleted: (wgId: number) => Promise<void>
  onUpdateWg: (wgId: number, patch: WgUpdatePatch) => Promise<void>
  onOpenPosterForRoom: (room: RuleCategory | 'all') => void
}

export function RulesChecklist({
  lang,
  wg,
  rules,
  onAddRule,
  onAddRulesBulk,
  onUpdateRule,
  onDeleteRule,
  onResetCompleted,
  onUpdateWg,
  onOpenPosterForRoom,
}: RulesChecklistProps) {
  const t = getCopy(lang)

  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<
    RuleCategory | 'all'
  >('all')
  const [selectedFrequency, setSelectedFrequency] = useState<
    RuleFrequency | 'all'
  >('all')
  const [importantOnly, setImportantOnly] = useState(false)

  const [showPdfModal, setShowPdfModal] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [importBanner, setImportBanner] = useState<string | null>(null)

  // Add form state
  const [newTitle, setNewTitle] = useState('')
  const [newDetails, setNewDetails] = useState('')
  const [newCategory, setNewCategory] = useState<RuleCategory>('kitchen')
  const [newFrequency, setNewFrequency] = useState<RuleFrequency>('daily')
  const [newPriority, setNewPriority] = useState<RulePriority>('normal')

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDetails, setEditDetails] = useState('')
  const [editCategory, setEditCategory] = useState<RuleCategory>('kitchen')
  const [editFrequency, setEditFrequency] = useState<RuleFrequency>('daily')

  const categoryCounts = useMemo(() => {
    const counts: Record<RuleCategory, number> = {
      kitchen: 0,
      bathroom: 0,
      trash: 0,
      living: 0,
      quiet: 0,
      general: 0,
    }
    for (const rule of rules) {
      counts[rule.category] += 1
    }
    return counts
  }, [rules])

  const filteredRules = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rules.filter((rule) => {
      if (selectedCategory !== 'all' && rule.category !== selectedCategory) {
        return false
      }
      if (selectedFrequency !== 'all' && rule.frequency !== selectedFrequency) {
        return false
      }
      if (importantOnly && rule.priority !== 'high') {
        return false
      }
      if (!q) return true
      return (
        rule.title.toLowerCase().includes(q) ||
        (rule.details?.toLowerCase().includes(q) ?? false) ||
        getCategoryLabel(rule.category, lang).toLowerCase().includes(q)
      )
    })
  }, [rules, search, selectedCategory, selectedFrequency, importantOnly, lang])

  const completedCount = rules.filter((r) => r.completed).length

  async function handleAddRule(e: FormEvent) {
    e.preventDefault()
    if (!newTitle.trim() || wg.id == null) return

    await onAddRule({
      wgId: wg.id,
      title: newTitle.trim(),
      details: newDetails.trim() || undefined,
      category: newCategory,
      frequency: newFrequency,
      priority: newPriority,
      completed: false,
    })

    setNewTitle('')
    setNewDetails('')
    setNewPriority('normal')
    setShowAddForm(false)
  }

  async function handleToggleComplete(rule: WgRule) {
    if (rule.id == null) return
    await onUpdateRule(rule.id, { completed: !rule.completed })
  }

  async function handleTogglePriority(rule: WgRule) {
    if (rule.id == null) return
    await onUpdateRule(rule.id, {
      priority: rule.priority === 'high' ? 'normal' : 'high',
    })
  }

  async function handleDelete(rule: WgRule) {
    if (rule.id == null) return
    await onDeleteRule(rule.id)
  }

  function startEditing(rule: WgRule) {
    if (rule.id == null) return
    setEditingId(rule.id)
    setEditTitle(rule.title)
    setEditDetails(rule.details ?? '')
    setEditCategory(rule.category)
    setEditFrequency(rule.frequency)
  }

  async function saveEdit(e: FormEvent) {
    e.preventDefault()
    if (editingId == null || !editTitle.trim()) return
    await onUpdateRule(editingId, {
      title: editTitle.trim(),
      details: editDetails.trim() || undefined,
      category: editCategory,
      frequency: editFrequency,
    })
    setEditingId(null)
  }

  async function handleResetChecks() {
    if (wg.id == null) return
    await onResetCompleted(wg.id)
  }

  return (
    <section className="mx-auto max-w-5xl px-5 pt-6 pb-20 sm:px-8 sm:pt-10">
      {/* Top Header & Pill Action Rail */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <p className="text-sm font-medium text-[#526077]">
            {wg.name} · {wg.district}, {wg.city}
          </p>
          <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[#0B1221] sm:text-4xl">
            {t.rules.heading}
          </h1>
          <p className="mt-1.5 text-sm text-[#526077]">{t.rules.subheading}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowPdfModal(true)}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
          >
            <FileUp className="h-4 w-4" />
            <span>{t.rules.uploadPdf}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowAddForm((prev) => !prev)
              if (selectedCategory !== 'all') setNewCategory(selectedCategory)
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EBF0F5] px-4 py-2.5 text-sm font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
          >
            <Plus className="h-4 w-4" />
            <span>{t.rules.addRule}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenPosterForRoom(selectedCategory)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EBF0F5] px-4 py-2.5 text-sm font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
          >
            <Printer className="h-4 w-4 text-[#2563EB]" />
            <span>{t.rules.makePoster}</span>
          </button>
        </div>
      </div>

      {/* This Week's Chore Captain */}
      <ChoreRotationCard lang={lang} wg={wg} onUpdateWg={onUpdateWg} />

      {/* Import Success Toast */}
      {importBanner && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-2xl bg-[#F0FDFA] px-4 py-3 text-sm font-semibold text-[#0F766E]">
          <div className="flex items-center gap-2">
            <Check className="h-4 w-4 text-[#0D9488]" />
            <span>{importBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setImportBanner(null)}
            className="cursor-pointer rounded-full p-1 text-[#0F766E] hover:bg-white/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Quick Add Rule Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddRule}
          className="mt-6 rounded-3xl bg-[#F4F6F9] p-5 sm:p-6"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t.rules.ruleTitlePlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <input
                type="text"
                value={newDetails}
                onChange={(e) => setNewDetails(e.target.value)}
                placeholder={t.rules.ruleDetailsPlaceholder}
                className="w-full rounded-2xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as RuleCategory)}
                className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1221] focus:border-[#2563EB] focus:outline-none"
              >
                {CATEGORY_ORDER.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryLabel(cat, lang)}
                  </option>
                ))}
              </select>

              <select
                value={newFrequency}
                onChange={(e) =>
                  setNewFrequency(e.target.value as RuleFrequency)
                }
                className="rounded-full border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1221] focus:border-[#2563EB] focus:outline-none"
              >
                <option value="daily">{getFrequencyLabel('daily', lang)}</option>
                <option value="weekly">
                  {getFrequencyLabel('weekly', lang)}
                </option>
                <option value="as_needed">
                  {getFrequencyLabel('as_needed', lang)}
                </option>
              </select>

              <button
                type="button"
                onClick={() =>
                  setNewPriority((p) => (p === 'high' ? 'normal' : 'high'))
                }
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  newPriority === 'high'
                    ? 'bg-[#FEE2E2] text-[#BE123C]'
                    : 'bg-white text-[#526077]'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{t.rules.priorityHigh}</span>
              </button>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="cursor-pointer rounded-full bg-[#EBF0F5] px-4 py-2 text-xs font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
                >
                  {t.rules.cancel}
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1D4ED8]"
                >
                  {t.rules.save}
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Search + Filters */}
      <div className="mt-6 space-y-3">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#7C8BA1]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.rules.searchPlaceholder}
              className="w-full rounded-full border border-[#E2E8F0] bg-[#F4F6F9] py-2.5 pr-4 pl-11 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedFrequency}
              onChange={(e) =>
                setSelectedFrequency(e.target.value as RuleFrequency | 'all')
              }
              className="rounded-full bg-[#EBF0F5] px-4 py-2.5 text-xs font-semibold text-[#0B1221] focus:outline-none"
            >
              <option value="all">{getFrequencyLabel('all', lang)}</option>
              <option value="daily">{getFrequencyLabel('daily', lang)}</option>
              <option value="weekly">{getFrequencyLabel('weekly', lang)}</option>
              <option value="as_needed">
                {getFrequencyLabel('as_needed', lang)}
              </option>
            </select>

            <button
              type="button"
              onClick={() => setImportantOnly((v) => !v)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold transition ${
                importantOnly
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#EBF0F5] text-[#0B1221] hover:bg-[#E1E8F0]'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              <span>{t.rules.importantOnly}</span>
            </button>

            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => void handleResetChecks()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EBF0F5] px-4 py-2.5 text-xs font-semibold text-[#526077] transition hover:bg-[#E1E8F0] hover:text-[#0B1221]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t.rules.resetChecks}</span>
              </button>
            )}
          </div>
        </div>

        {/* Room Category Chips */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition tabular-nums ${
              selectedCategory === 'all'
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#EBF0F5] text-[#0B1221] hover:bg-[#E1E8F0]'
            }`}
          >
            <span>{getCategoryLabel('all', lang)}</span>
            <span className="opacity-75">{rules.length}</span>
          </button>

          {CATEGORY_ORDER.map((cat) => {
            const Icon = CATEGORY_META[cat].icon
            const isSelected = selectedCategory === cat
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition tabular-nums ${
                  isSelected
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#EBF0F5] text-[#0B1221] hover:bg-[#E1E8F0]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{getCategoryLabel(cat, lang)}</span>
                <span className="opacity-75">{categoryCounts[cat]}</span>
              </button>
            )
          })}

          <div className="ml-auto hidden text-xs font-semibold text-[#526077] tabular-nums sm:block">
            {completedCount}/{rules.length} {t.rules.checkedCount}
          </div>
        </div>
      </div>

      {/* Rules Feed Container */}
      <div className="mt-6 rounded-3xl bg-[#F4F6F9] p-3 sm:p-4">
        {filteredRules.length === 0 ? (
          <div className="rounded-2xl bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(11,18,33,0.04)]">
            <p className="font-display text-lg font-bold text-[#0B1221]">
              {t.rules.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-[#526077]">{t.rules.emptyDesc}</p>
            <div className="mt-5 flex justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowPdfModal(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
              >
                <FileUp className="h-4 w-4" />
                <span>{t.rules.uploadPdf}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#EBF0F5] px-4 py-2.5 text-sm font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
              >
                <Plus className="h-4 w-4" />
                <span>{t.rules.addRule}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredRules.map((rule) => {
              const CategoryIcon = CATEGORY_META[rule.category].icon
              const isEditing = editingId === rule.id

              if (isEditing) {
                return (
                  <form
                    key={rule.id}
                    onSubmit={saveEdit}
                    className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)]"
                  >
                    <div className="space-y-2.5">
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full rounded-2xl border border-[#E2E8F0] bg-[#F4F6F9] px-4 py-2.5 text-sm font-medium text-[#0B1221] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editDetails}
                        onChange={(e) => setEditDetails(e.target.value)}
                        placeholder={t.rules.ruleDetailsPlaceholder}
                        className="w-full rounded-2xl border border-[#E2E8F0] bg-[#F4F6F9] px-4 py-2 text-xs text-[#0B1221] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={editCategory}
                          onChange={(e) =>
                            setEditCategory(e.target.value as RuleCategory)
                          }
                          className="rounded-full bg-[#EBF0F5] px-3 py-1.5 text-xs font-semibold text-[#0B1221]"
                        >
                          {CATEGORY_ORDER.map((cat) => (
                            <option key={cat} value={cat}>
                              {getCategoryLabel(cat, lang)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={editFrequency}
                          onChange={(e) =>
                            setEditFrequency(e.target.value as RuleFrequency)
                          }
                          className="rounded-full bg-[#EBF0F5] px-3 py-1.5 text-xs font-semibold text-[#0B1221]"
                        >
                          <option value="daily">
                            {getFrequencyLabel('daily', lang)}
                          </option>
                          <option value="weekly">
                            {getFrequencyLabel('weekly', lang)}
                          </option>
                          <option value="as_needed">
                            {getFrequencyLabel('as_needed', lang)}
                          </option>
                        </select>
                        <div className="ml-auto flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="cursor-pointer rounded-full bg-[#EBF0F5] px-3.5 py-1.5 text-xs font-semibold text-[#0B1221]"
                          >
                            {t.rules.cancel}
                          </button>
                          <button
                            type="submit"
                            className="cursor-pointer rounded-full bg-[#2563EB] px-4 py-1.5 text-xs font-semibold text-white"
                          >
                            {t.rules.save}
                          </button>
                        </div>
                      </div>
                    </div>
                  </form>
                )
              }

              return (
                <div
                  key={rule.id}
                  className="group flex items-start gap-3.5 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(11,18,33,0.04)] transition"
                >
                  <button
                    type="button"
                    onClick={() => void handleToggleComplete(rule)}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                      rule.completed
                        ? 'border-[#0D9488] bg-[#0D9488] text-white'
                        : 'border-[#E2E8F0] bg-white hover:border-[#2563EB]'
                    }`}
                    aria-label="Toggle completed"
                  >
                    {rule.completed && <Check className="h-3.5 w-3.5" />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold leading-snug ${
                        rule.completed
                          ? 'text-[#7C8BA1] line-through'
                          : 'text-[#0B1221]'
                      }`}
                    >
                      {rule.title}
                    </p>
                    {rule.details && (
                      <p
                        className={`mt-1 text-xs leading-relaxed ${
                          rule.completed ? 'text-[#7C8BA1]' : 'text-[#526077]'
                        }`}
                      >
                        {rule.details}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                        <CategoryIcon className="h-3 w-3" />
                        {getCategoryLabel(rule.category, lang)}
                      </span>

                      <span className="rounded-full bg-[#F4F6F9] px-2.5 py-0.5 text-[11px] font-medium text-[#526077]">
                        {getFrequencyLabel(rule.frequency, lang)}
                      </span>

                      {rule.priority === 'high' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#BE123C]">
                          <Flag className="h-3 w-3" />
                          {t.rules.priorityHigh}
                        </span>
                      )}

                      {rule.sourceFile && (
                        <span className="rounded-full bg-[#F4F6F9] px-2.5 py-0.5 text-[10px] font-medium text-[#7C8BA1]">
                          {t.rules.fromPdf}: {rule.sourceFile}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => void handleTogglePriority(rule)}
                      title={t.rules.priorityHigh}
                      className={`cursor-pointer rounded-full p-1.5 transition ${
                        rule.priority === 'high'
                          ? 'text-[#BE123C] hover:bg-[#FEE2E2]'
                          : 'text-[#7C8BA1] hover:bg-[#F4F6F9] hover:text-[#0B1221]'
                      }`}
                    >
                      <Flag className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditing(rule)}
                      title={t.rules.edit}
                      className="cursor-pointer rounded-full p-1.5 text-[#7C8BA1] transition hover:bg-[#F4F6F9] hover:text-[#0B1221]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(rule)}
                      title={t.rules.delete}
                      className="cursor-pointer rounded-full p-1.5 text-[#7C8BA1] transition hover:bg-[#FEE2E2] hover:text-[#BE123C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* PDF Importer Modal */}
      {showPdfModal && wg.id != null && (
        <PdfImportModal
          lang={lang}
          wgId={wg.id}
          onAddRulesBulk={onAddRulesBulk}
          onClose={() => setShowPdfModal(false)}
          onImported={(count) => {
            setShowPdfModal(false)
            setImportBanner(
              lang === 'de'
                ? `${count} Regeln erfolgreich importiert.`
                : `Successfully imported ${count} rules.`,
            )
          }}
        />
      )}
    </section>
  )
}
