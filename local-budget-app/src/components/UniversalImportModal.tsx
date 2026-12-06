import React, { useMemo, useState } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ClipboardPaste,
} from 'lucide-react';
import { db, formatCurrency, type Transaction } from '../db/db';
import {
  parseAnyTabularInput,
  readFileSmartText,
  detectColumnMappingHeuristic,
  detectColumnMappingWithAI,
  buildImportedTransactions,
  type ParsedTable,
  type ColumnMapping,
} from '../utils/universalImport';

interface UniversalImportModalProps {
  currency: string;
  existingTransactions: Transaction[];
  onClose: () => void;
  onImported: (count: number) => void;
}

export const UniversalImportModal: React.FC<UniversalImportModalProps> = ({
  currency,
  existingTransactions,
  onClose,
  onImported,
}) => {
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [pasteText, setPasteText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({
    dateCol: '',
    amountCol: '',
    typeCol: '',
    categoryCol: '',
    merchantCol: '',
    noteCol: '',
    currencyCol: '',
  });
  const [skipTransfers, setSkipTransfers] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [aiMappingLoading, setAiMappingLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  const loadRawText = (text: string, sourceName: string) => {
    setError(null);
    setInfoBanner(null);
    try {
      const parsed = parseAnyTabularInput(text);
      const heuristic = detectColumnMappingHeuristic(parsed.headers, parsed.rows);
      setTable(parsed);
      setMapping(heuristic);
      setFileName(sourceName);
      if (!heuristic.dateCol || !heuristic.amountCol) {
        setInfoBanner(
          'Some columns could not be matched automatically. Select them below or tap "AI auto-map".'
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not parse this data.');
      setTable(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await readFileSmartText(file);
      loadRawText(text, file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read file.');
    }
  };

  const handleParsePaste = () => {
    if (!pasteText.trim()) {
      setError('Paste CSV, TSV, or JSON data first.');
      return;
    }
    loadRawText(pasteText, 'Pasted data');
  };

  const handleAIMap = async () => {
    if (!table) return;
    setAiMappingLoading(true);
    setError(null);
    setInfoBanner(null);
    try {
      const aiMap = await detectColumnMappingWithAI(table.headers, table.rows);
      setMapping((prev) => ({
        dateCol: aiMap.dateCol || prev.dateCol,
        amountCol: aiMap.amountCol || prev.amountCol,
        typeCol: aiMap.typeCol || prev.typeCol,
        categoryCol: aiMap.categoryCol || prev.categoryCol,
        merchantCol: aiMap.merchantCol || prev.merchantCol,
        noteCol: aiMap.noteCol || prev.noteCol,
        currencyCol: aiMap.currencyCol || prev.currencyCol,
      }));
      setInfoBanner('AI mapped your columns using the header and first 3 rows.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI auto-mapping failed.');
    } finally {
      setAiMappingLoading(false);
    }
  };

  const previewResult = useMemo(() => {
    if (!table || !mapping.dateCol || !mapping.amountCol) return null;
    return buildImportedTransactions(table, mapping, existingTransactions, {
      defaultCurrency: currency,
      skipTransfers,
      skipDuplicates,
    });
  }, [table, mapping, existingTransactions, currency, skipTransfers, skipDuplicates]);

  const handleCommitImport = async () => {
    if (!previewResult || previewResult.transactions.length === 0 || importing) return;
    setImporting(true);
    setError(null);
    try {
      await db.transactions.bulkPut(previewResult.transactions);
      onImported(previewResult.transactions.length);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save imported transactions.');
      setImporting(false);
    }
  };

  const mappingFields: Array<{ key: keyof ColumnMapping; label: string; required?: boolean }> = [
    { key: 'dateCol', label: 'Date', required: true },
    { key: 'amountCol', label: 'Amount', required: true },
    { key: 'typeCol', label: 'Type (Expense/Income)' },
    { key: 'categoryCol', label: 'Category' },
    { key: 'merchantCol', label: 'Merchant / Payee' },
    { key: 'noteCol', label: 'Note / Description' },
    { key: 'currencyCol', label: 'Currency' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B1221]/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 flex items-center justify-between border-b border-[#F1F5F9]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#F4F6F9] text-[#2563EB] flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-[#0B1221] text-base">
                Smart data import
              </h2>
              <p className="text-xs text-[#526077]">
                Import any CSV, TSV, Spendee, bank export, or pasted spreadsheet
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full bg-[#F4F6F9] hover:bg-[#E9EEF5] text-[#526077] hover:text-[#0B1221] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Source Selector (Upload File vs Paste Data) */}
          {!table ? (
            <div className="space-y-4">
              <div className="inline-flex rounded-full bg-[#EBF0F5] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setInputMode('file')}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full transition cursor-pointer ${
                    inputMode === 'file'
                      ? 'bg-white text-[#0B1221] shadow-2xs'
                      : 'text-[#526077] hover:text-[#0B1221]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload file</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('paste')}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full transition cursor-pointer ${
                    inputMode === 'paste'
                      ? 'bg-white text-[#0B1221] shadow-2xs'
                      : 'text-[#526077] hover:text-[#0B1221]'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste text</span>
                </button>
              </div>

              {inputMode === 'file' ? (
                <label className="block rounded-3xl bg-[#F4F6F9] hover:bg-[#E9EEF5] p-10 text-center space-y-3 transition cursor-pointer">
                  <div className="w-12 h-12 rounded-full bg-white text-[#2563EB] flex items-center justify-center mx-auto">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-display font-bold text-[#0B1221]">
                      Choose a CSV, TSV, or JSON file
                    </div>
                    <p className="text-xs text-[#526077] max-w-sm mx-auto">
                      Works with Spendee, N26, Revolut, Sparkasse, DKB, Excel CSV exports, and custom tables.
                    </p>
                  </div>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt,.json,text/csv,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={8}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={'Date,Wallet,Type,"Category name",Amount,Currency,Note\n2025-11-29,Cash,Expense,Groceries,-8.64,EUR,Hähnchen brust'}
                    className="w-full rounded-2xl bg-[#F4F6F9] border border-transparent focus:border-[#2563EB] focus:bg-white p-4 text-xs font-mono text-[#0B1221] placeholder:text-[#7C8BA1] focus:outline-none transition"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={handleParsePaste}
                      className="px-5 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-xs transition cursor-pointer"
                    >
                      Detect columns & preview
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-5">
              {/* Loaded File Summary Bar */}
              <div className="rounded-3xl bg-[#F4F6F9] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#0B1221] flex items-center gap-2">
                    <span>{fileName}</span>
                    <span className="text-[11px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-white text-[#2563EB]">
                      {table.format}
                    </span>
                  </div>
                  <div className="text-xs text-[#526077] tabular-nums mt-0.5">
                    {table.rows.length} rows · {table.headers.length} columns detected
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={aiMappingLoading}
                    onClick={() => void handleAIMap()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#E9EEF5] text-xs font-semibold text-[#2563EB] transition cursor-pointer disabled:opacity-50"
                  >
                    {aiMappingLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>{aiMappingLoading ? 'Mapping...' : 'AI auto-map'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTable(null);
                      setError(null);
                      setInfoBanner(null);
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition cursor-pointer"
                  >
                    Change source
                  </button>
                </div>
              </div>

              {/* Column Mapping Dropdowns */}
              <div className="rounded-3xl bg-[#F4F6F9] p-5 space-y-3.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#526077]">
                  Column mapping
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {mappingFields.map(({ key, label, required }) => (
                    <div key={key}>
                      <label className="block text-[11px] font-semibold text-[#526077] mb-1">
                        {label} {required && <span className="text-[#BE123C]">*</span>}
                      </label>
                      <select
                        value={mapping[key]}
                        onChange={(e) =>
                          setMapping((prev) => ({ ...prev, [key]: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-xs text-[#0B1221] focus:outline-none"
                      >
                        <option value="">— None —</option>
                        {table.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                {/* Smart Toggles */}
                <div className="pt-2 flex flex-wrap items-center gap-4 text-xs text-[#0B1221]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipTransfers}
                      onChange={(e) => setSkipTransfers(e.target.checked)}
                      className="rounded accent-[#2563EB]"
                    />
                    <span>Skip internal transfers</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={skipDuplicates}
                      onChange={(e) => setSkipDuplicates(e.target.checked)}
                      className="rounded accent-[#2563EB]"
                    />
                    <span>Skip duplicates already in Manni</span>
                  </label>
                </div>
              </div>

              {/* Preview Stats & Sample Rows */}
              {previewResult && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-2xl bg-[#F4F6F9] p-3.5">
                      <div className="text-[11px] font-semibold text-[#526077]">Ready to import</div>
                      <div className="text-lg font-display font-bold tabular-nums text-[#2563EB]">
                        {previewResult.stats.validCount}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#F4F6F9] p-3.5">
                      <div className="text-[11px] font-semibold text-[#526077]">Expenses</div>
                      <div className="text-lg font-display font-bold tabular-nums text-[#0B1221]">
                        {previewResult.stats.expenseCount}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#F4F6F9] p-3.5">
                      <div className="text-[11px] font-semibold text-[#526077]">Income</div>
                      <div className="text-lg font-display font-bold tabular-nums text-[#0D9488]">
                        {previewResult.stats.incomeCount}
                      </div>
                    </div>
                    <div className="rounded-2xl bg-[#F4F6F9] p-3.5">
                      <div className="text-[11px] font-semibold text-[#526077]">Skipped</div>
                      <div className="text-lg font-display font-bold tabular-nums text-[#7C8BA1]">
                        {previewResult.stats.skippedTransfers +
                          previewResult.stats.skippedDuplicates +
                          previewResult.stats.skippedInvalid}
                      </div>
                    </div>
                  </div>

                  {previewResult.transactions.length > 0 && (
                    <div className="rounded-3xl bg-[#F4F6F9] p-4 space-y-2">
                      <div className="text-xs font-semibold text-[#526077] px-1">
                        Preview (first {Math.min(5, previewResult.transactions.length)} transactions)
                      </div>
                      <div className="space-y-1.5">
                        {previewResult.transactions.slice(0, 5).map((tx) => (
                          <div
                            key={tx.id}
                            className="bg-white rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-[#0B1221] truncate">
                                {tx.merchant}
                              </div>
                              <div className="text-[11px] text-[#7C8BA1] tabular-nums">
                                {tx.date} · {tx.category}
                              </div>
                            </div>
                            <div
                              className={`font-bold tabular-nums shrink-0 ${
                                tx.type === 'income' ? 'text-[#0D9488]' : 'text-[#0B1221]'
                              }`}
                            >
                              {tx.type === 'income' ? '+' : '-'}
                              {formatCurrency(tx.amount, tx.currency)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {infoBanner && (
            <div className="p-3.5 rounded-2xl bg-[#EFF6FF] text-xs text-[#1D4ED8] flex items-start gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoBanner}</span>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-[#FEE2E2] text-xs text-[#BE123C] flex items-start gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#F1F5F9] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-full bg-[#EBF0F5] hover:bg-[#E1E8F0] text-xs font-semibold text-[#0B1221] transition cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!previewResult || previewResult.transactions.length === 0 || importing}
            onClick={() => void handleCommitImport()}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-40 text-white font-semibold text-xs sm:text-sm transition cursor-pointer"
          >
            {importing && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {importing
                ? 'Importing...'
                : previewResult
                ? `Import ${previewResult.transactions.length} transactions`
                : 'Import transactions'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
