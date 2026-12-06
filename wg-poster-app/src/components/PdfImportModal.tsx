import {
  AlertCircle,
  Check,
  FileText,
  Loader2,
  MessageSquareText,
  Sparkles,
  Upload,
  X,
} from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { CATEGORY_ORDER, getCategoryLabel, getCopy } from '../i18n'
import type { NewRuleInput } from '../lib/wgStore'
import type { Language, ParsedRuleDraft, RuleCategory } from '../types'
import {
  extractTextFromPdf,
  parseRulesFromText,
  parseWhatsAppChatToRules,
  SAMPLE_WG_RULES,
  SAMPLE_WHATSAPP_CHAT,
} from '../utils/pdfParser'

interface PdfImportModalProps {
  lang: Language
  wgId: number
  onAddRulesBulk: (rules: NewRuleInput[]) => Promise<void>
  onClose: () => void
  onImported: (count: number) => void
}

type ImportMode = 'pdf' | 'text' | 'whatsapp'

export function PdfImportModal({
  lang,
  wgId,
  onAddRulesBulk,
  onClose,
  onImported,
}: PdfImportModalProps) {
  const t = getCopy(lang)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [mode, setMode] = useState<ImportMode>('pdf')
  const [isDragging, setIsDragging] = useState(false)
  const [isParsing, setIsParsing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pasteText, setPasteText] = useState('')
  const [whatsappText, setWhatsappText] = useState('')
  const [sourceFileName, setSourceFileName] = useState<string | undefined>()
  const [drafts, setDrafts] = useState<ParsedRuleDraft[] | null>(null)

  async function processPdfFile(file: File) {
    setError(null)
    setIsParsing(true)
    setSourceFileName(file.name)
    try {
      const text = await extractTextFromPdf(file)
      const parsed = parseRulesFromText(text)
      if (parsed.length === 0) {
        setError(t.pdf.noRulesFound)
        setDrafts(null)
      } else {
        setDrafts(parsed)
      }
    } catch {
      setError(t.pdf.errorReading)
      setDrafts(null)
    } finally {
      setIsParsing(false)
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file && (file.type === 'application/pdf' || file.name.endsWith('.pdf'))) {
      void processPdfFile(file)
    } else if (file) {
      setError(t.pdf.errorReading)
    }
  }

  function handleParseText(input: string, label?: string) {
    setError(null)
    const parsed = parseRulesFromText(input)
    if (parsed.length === 0) {
      setError(t.pdf.noRulesFound)
      return
    }
    setSourceFileName(label)
    setDrafts(parsed)
  }

  function handleParseWhatsApp(input: string, label = 'WhatsApp-Chat') {
    setError(null)
    const parsed = parseWhatsAppChatToRules(input, lang)
    if (parsed.length === 0) {
      setError(t.pdf.noRulesFound)
      return
    }
    setSourceFileName(label)
    setDrafts(parsed)
  }

  function handleLoadSamplePdf() {
    const sample = SAMPLE_WG_RULES[lang]
    setPasteText(sample)
    handleParseText(
      sample,
      lang === 'de' ? 'Beispiel-WG-Regeln.pdf' : 'Sample-WG-Rules.pdf',
    )
  }

  function handleLoadSampleWhatsApp() {
    const sample = SAMPLE_WHATSAPP_CHAT[lang]
    setWhatsappText(sample)
    handleParseWhatsApp(sample, 'WhatsApp-Chat')
  }

  function updateDraft(
    tempId: string,
    patch: Partial<Pick<ParsedRuleDraft, 'title' | 'category' | 'selected'>>,
  ) {
    setDrafts((prev) =>
      prev
        ? prev.map((d) => (d.tempId === tempId ? { ...d, ...patch } : d))
        : prev,
    )
  }

  function setAllSelected(selected: boolean) {
    setDrafts((prev) => (prev ? prev.map((d) => ({ ...d, selected })) : prev))
  }

  async function handleConfirmImport() {
    if (!drafts) return
    const selected = drafts.filter((d) => d.selected && d.title.trim())
    if (selected.length === 0) return

    await onAddRulesBulk(
      selected.map((d) => ({
        wgId,
        title: d.title.trim(),
        details: d.details?.trim() || undefined,
        category: d.category,
        frequency: d.frequency,
        priority: d.priority,
        completed: false,
        sourceFile: sourceFileName,
      })),
    )

    onImported(selected.length)
  }

  const selectedCount = drafts ? drafts.filter((d) => d.selected).length : 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1221]/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] bg-white px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EFF6FF] text-[#1D4ED8]">
              {mode === 'whatsapp' ? (
                <MessageSquareText className="h-5 w-5" />
              ) : (
                <FileText className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#0B1221]">
                {drafts ? t.pdf.reviewHeading : t.pdf.modalTitle}
              </h2>
              <p className="text-xs text-[#526077]">
                {drafts ? t.pdf.reviewSubheading : t.pdf.modalSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#F4F6F9] text-[#526077] transition hover:bg-[#E9EEF5] hover:text-[#0B1221]"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        {!drafts && !isParsing && (
          <div className="flex gap-1.5 border-b border-[#E2E8F0] bg-white px-6 py-3">
            {(
              [
                { id: 'pdf', label: t.pdf.tabPdf },
                { id: 'whatsapp', label: t.pdf.tabWhatsapp },
                { id: 'text', label: t.pdf.tabText },
              ] as { id: ImportMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id)
                  setError(null)
                }}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  mode === tab.id
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#EBF0F5] text-[#526077] hover:text-[#0B1221]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[#FEE2E2] p-3.5 text-sm font-medium text-[#BE123C]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {isParsing ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#2563EB]" />
              <p className="mt-3 text-sm font-medium text-[#526077]">
                {t.pdf.parsing}
              </p>
            </div>
          ) : !drafts ? (
            mode === 'pdf' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-3xl border-2 border-dashed p-10 text-center transition ${
                  isDragging
                    ? 'border-[#2563EB] bg-[#EFF6FF]'
                    : 'border-[#E2E8F0] bg-[#F4F6F9]'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#2563EB]">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#0B1221]">
                  {t.pdf.dropTitle}
                </p>
                <p className="mt-1 text-xs text-[#526077]">{t.pdf.dropHint}</p>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void processPdfFile(file)
                  }}
                />

                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
                  >
                    {t.pdf.chooseFile}
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSamplePdf}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-[#0B1221] transition hover:bg-[#EBF0F5]"
                  >
                    <Sparkles className="h-4 w-4 text-[#2563EB]" />
                    <span>{t.pdf.loadSample}</span>
                  </button>
                </div>
              </div>
            ) : mode === 'whatsapp' ? (
              <div className="space-y-3">
                <p className="text-xs leading-relaxed text-[#526077]">
                  {t.pdf.whatsappHint}
                </p>
                <textarea
                  rows={8}
                  value={whatsappText}
                  onChange={(e) => setWhatsappText(e.target.value)}
                  placeholder={t.pdf.whatsappPlaceholder}
                  className="w-full rounded-2xl border border-transparent bg-[#F4F6F9] p-4 font-mono text-xs text-[#0B1221] placeholder:font-sans placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleLoadSampleWhatsApp}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EBF0F5] px-4 py-2 text-xs font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#2563EB]" />
                    <span>{t.pdf.loadWhatsappSample}</span>
                  </button>
                  <button
                    type="button"
                    disabled={whatsappText.trim().length < 12}
                    onClick={() => handleParseWhatsApp(whatsappText)}
                    className="cursor-pointer rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t.pdf.parseWhatsappBtn}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  rows={8}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder={t.pdf.pastePlaceholder}
                  className="w-full rounded-2xl border border-transparent bg-[#F4F6F9] p-4 text-sm text-[#0B1221] placeholder:text-[#7C8BA1] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={pasteText.trim().length < 8}
                    onClick={() => handleParseText(pasteText, 'Text-Import')}
                    className="cursor-pointer rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t.pdf.parseTextBtn}
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-[#526077] tabular-nums">
                  {sourceFileName && (
                    <span className="rounded-full bg-[#EBF0F5] px-3 py-1 font-medium text-[#0B1221]">
                      {sourceFileName}
                    </span>
                  )}
                  <span>
                    {selectedCount} / {drafts.length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAllSelected(true)}
                    className="cursor-pointer text-xs font-semibold text-[#2563EB] underline-offset-2 hover:underline"
                  >
                    {t.pdf.selectAll}
                  </button>
                  <span className="text-[#7C8BA1]">·</span>
                  <button
                    type="button"
                    onClick={() => setAllSelected(false)}
                    className="cursor-pointer text-xs font-semibold text-[#526077] underline-offset-2 hover:underline"
                  >
                    {t.pdf.deselectAll}
                  </button>
                </div>
              </div>

              <div className="space-y-2.5 rounded-3xl bg-[#F4F6F9] p-3">
                {drafts.map((draft) => (
                  <div
                    key={draft.tempId}
                    className={`flex flex-col gap-2 rounded-2xl bg-white p-3.5 transition sm:flex-row sm:items-center ${
                      draft.selected ? '' : 'opacity-55'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft(draft.tempId, { selected: !draft.selected })
                      }
                      className={`flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border transition ${
                        draft.selected
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-[#E2E8F0] bg-white'
                      }`}
                      aria-label="Toggle rule selection"
                    >
                      {draft.selected && <Check className="h-3.5 w-3.5" />}
                    </button>

                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) =>
                        updateDraft(draft.tempId, { title: e.target.value })
                      }
                      className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1 text-sm font-medium text-[#0B1221] focus:border-[#2563EB] focus:bg-[#F4F6F9] focus:outline-none"
                    />

                    <select
                      value={draft.category}
                      onChange={(e) =>
                        updateDraft(draft.tempId, {
                          category: e.target.value as RuleCategory,
                        })
                      }
                      className="rounded-full bg-[#EBF0F5] px-3 py-1.5 text-xs font-semibold text-[#0B1221] focus:outline-none"
                    >
                      {CATEGORY_ORDER.map((cat) => (
                        <option key={cat} value={cat}>
                          {getCategoryLabel(cat, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        {drafts && (
          <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] bg-white px-6 py-4">
            <button
              type="button"
              onClick={() => {
                setDrafts(null)
                setError(null)
              }}
              className="cursor-pointer rounded-full bg-[#EBF0F5] px-4 py-2 text-sm font-semibold text-[#0B1221] transition hover:bg-[#E1E8F0]"
            >
              {t.pdf.backToUpload}
            </button>

            <button
              type="button"
              disabled={selectedCount === 0}
              onClick={() => void handleConfirmImport()}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8] tabular-nums disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              <span>
                {t.pdf.importSelected} ({selectedCount})
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
