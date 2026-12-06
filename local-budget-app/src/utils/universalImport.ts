import {
  normalizeCategory,
  getSetting,
  type SpendeeCategory,
  type Transaction,
} from '../db/db';
import {
  DEFAULT_OPENROUTER_MODEL,
  resolveOpenRouterEndpoint,
} from '../services/openRouterReceiptParser';

export interface ParsedTable {
  headers: string[];
  rows: string[][];
  format: 'csv' | 'tsv' | 'json';
  delimiter?: string;
}

export interface ColumnMapping {
  dateCol: string;
  amountCol: string;
  typeCol: string;
  categoryCol: string;
  merchantCol: string;
  noteCol: string;
  currencyCol: string;
}

export interface ImportOptions {
  defaultCurrency: string;
  skipTransfers: boolean;
  skipDuplicates: boolean;
}

export interface ImportBuildResult {
  transactions: Transaction[];
  stats: {
    totalRows: number;
    validCount: number;
    incomeCount: number;
    expenseCount: number;
    skippedTransfers: number;
    skippedDuplicates: number;
    skippedInvalid: number;
  };
}

/**
 * Parses a single RFC-4180 delimited text string (handles quotes, escaped "", and embedded newlines).
 */
function parseDelimitedRows(input: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((c) => c.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((c) => c.length > 0)) rows.push(row);
  return rows;
}

function detectBestDelimiter(sample: string): string {
  const candidates = [',', ';', '\t'];
  const lines = sample
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 8);

  if (lines.length === 0) return ',';

  let bestDelim = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = lines.map((line) => parseDelimitedRows(line, delim)[0]?.length ?? 1);
    const maxCols = Math.max(...counts);
    if (maxCols <= 1) continue;
    // Prefer delimiters that yield consistent multi-column rows
    const modeCount = counts.filter((c) => c === counts[counts.length - 1] && c > 1).length;
    const score = modeCount * 10 + maxCols;
    if (score > bestScore) {
      bestScore = score;
      bestDelim = delim;
    }
  }

  return bestDelim;
}

/**
 * Parses CSV, TSV (including pasted Excel/Sheets cells), or JSON into a uniform table.
 */
export function parseAnyTabularInput(rawText: string): ParsedTable {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    throw new Error('The input is empty.');
  }

  // 1. JSON array or object wrapper
  if (cleaned.startsWith('[') || cleaned.startsWith('{')) {
    try {
      const parsed = JSON.parse(cleaned);
      const list: Record<string, unknown>[] | null = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.transactions)
        ? parsed.transactions
        : Array.isArray(parsed?.data)
        ? parsed.data
        : Array.isArray(parsed?.items)
        ? parsed.items
        : null;

      if (list && list.length > 0 && typeof list[0] === 'object' && list[0] !== null) {
        const keySet = new Set<string>();
        for (const obj of list.slice(0, 50)) {
          if (obj && typeof obj === 'object') {
            for (const k of Object.keys(obj)) {
              if (typeof (obj as Record<string, unknown>)[k] !== 'object' || (obj as Record<string, unknown>)[k] === null) {
                keySet.add(k);
              }
            }
          }
        }
        const headers = Array.from(keySet);
        const rows = list.map((obj) =>
          headers.map((h) => {
            const v = (obj as Record<string, unknown>)?.[h];
            return v === null || v === undefined ? '' : String(v).trim();
          })
        );
        return { headers, rows, format: 'json' };
      }
    } catch {
      // Not valid JSON — fall through to CSV/TSV parser
    }
  }

  // 2. Delimited CSV / TSV
  const delimiter = detectBestDelimiter(cleaned);
  const allRows = parseDelimitedRows(cleaned, delimiter);
  if (allRows.length < 2) {
    throw new Error('Need at least a header row and 1 data row to import.');
  }

  // Skip leading bank metadata lines (e.g. Sparkasse/DKB export preambles with 1-2 columns)
  let headerIdx = 0;
  const targetColCount = Math.max(...allRows.slice(0, 15).map((r) => r.length));
  for (let i = 0; i < Math.min(12, allRows.length - 1); i++) {
    if (allRows[i].length >= Math.max(2, Math.floor(targetColCount * 0.6))) {
      headerIdx = i;
      break;
    }
  }

  const rawHeaders = allRows[headerIdx];
  const seen = new Map<string, number>();
  const headers = rawHeaders.map((h, idx) => {
    const base = h || `Column ${idx + 1}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  const rows = allRows.slice(headerIdx + 1).filter((r) => r.some((c) => c.length > 0));
  return {
    headers,
    rows,
    format: delimiter === '\t' ? 'tsv' : 'csv',
    delimiter,
  };
}

/**
 * Reads a File with automatic UTF-8 / Windows-1252 fallback so German umlauts (ä, ö, ü, ß) stay intact.
 */
export async function readFileSmartText(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  if (utf8.includes('\uFFFD')) {
    try {
      return new TextDecoder('windows-1252').decode(buf);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

export function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // ISO 8601: 2025-11-29 or 2025-11-29T10:30:28+00:00
  const isoMatch = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }

  // European DD.MM.YYYY or DD/MM/YYYY or DD-MM-YYYY (with optional time)
  const euMatch = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})/);
  if (euMatch) {
    const [, first, second, rawYear] = euMatch;
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    const b = Number(second);
    // If second > 12, it's MM/DD/YYYY; otherwise assume DD.MM.YYYY
    const day = b > 12 ? second : first;
    const month = b > 12 ? first : second;
    if (Number(month) >= 1 && Number(month) <= 12 && Number(day) >= 1 && Number(day) <= 31) {
      return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
  }

  const parsed = new Date(s);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return null;
}

export function parseFlexibleAmount(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;

  // Accounting parentheses: (12.50) -> -12.50
  let negative = false;
  if (s.startsWith('(') && s.endsWith(')')) {
    negative = true;
    s = s.slice(1, -1).trim();
  }

  // Strip currency codes/symbols and spaces
  s = s.replace(/[€$£¥\s]|EUR|USD|GBP|CHF|CAD|AUD|JPY/gi, '');
  if (!s) return null;

  if (s.startsWith('-')) {
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) {
    s = s.slice(1);
  }

  // Determine decimal separator:
  // If both ',' and '.' exist, whichever appears last is the decimal separator
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      // European: 1.234,56
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      // US: 1,234.56
      s = s.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    // Only comma: if 1-2 or 3+ digits after comma, treat single comma as decimal unless it's clearly thousands (e.g. 1,000)
    const decimals = s.length - lastComma - 1;
    if (decimals === 3 && s.split(',').length === 2 && Number(s.slice(0, lastComma)) >= 1) {
      // Ambiguous; treat 1,200 as 1200 only if integer-looking, else decimal
      s = s.replace(',', '.');
    } else {
      s = s.replace(',', '.');
    }
  }

  const num = Number(s);
  if (Number.isNaN(num)) return null;
  return negative ? -Math.abs(num) : num;
}

export function normalizeImportedCategory(
  raw: string,
  txType: 'expense' | 'income'
): SpendeeCategory {
  if (txType === 'income') return 'Income';
  const cleaned = raw.trim().toLowerCase();
  if (!cleaned) return 'Other';

  if (cleaned.includes('bill') || cleaned.includes('fee') || cleaned.includes('wlan') || cleaned.includes('data')) {
    return 'Utilities';
  }
  if (cleaned.includes('beauty') || cleaned.includes('cosmetic') || cleaned.includes('personal')) {
    return 'Shopping';
  }
  if (cleaned.includes('sport') || cleaned.includes('hobb') || cleaned.includes('gym') || cleaned.includes('leisure')) {
    return 'Entertainment';
  }
  if (cleaned.includes('gift') || cleaned.includes('family') || cleaned.includes('educat') || cleaned.includes('work')) {
    return 'Other';
  }
  return normalizeCategory(raw);
}

/**
 * Instant local heuristic column mapper (0ms, $0) covering Spendee, Revolut, N26, Sparkasse, DKB, and Manni CSVs.
 */
export function detectColumnMappingHeuristic(
  headers: string[],
  sampleRows: string[][]
): ColumnMapping {
  const lowerHeaders = headers.map((h) => h.toLowerCase().trim());

  const findByKeywords = (keywords: string[], exclude: string[] = []): string => {
    for (const kw of keywords) {
      const exactIdx = lowerHeaders.findIndex(
        (h, i) => h === kw && !exclude.includes(headers[i])
      );
      if (exactIdx !== -1) return headers[exactIdx];
    }
    for (const kw of keywords) {
      const partialIdx = lowerHeaders.findIndex(
        (h, i) => h.includes(kw) && !exclude.includes(headers[i])
      );
      if (partialIdx !== -1) return headers[partialIdx];
    }
    return '';
  };

  let dateCol = findByKeywords([
    'date',
    'datum',
    'buchungstag',
    'valuta',
    'timestamp',
    'time',
    'created',
    'booking date',
    'started date',
  ]);

  let amountCol = findByKeywords([
    'amount',
    'betrag',
    'summe',
    'total',
    'value',
    'umsatz',
    'price',
    'wert',
  ]);

  const typeCol = findByKeywords(
    ['type', 'typ', 'art', 'direction', 'transaction type', 'buchungsart'],
    [dateCol, amountCol]
  );

  const categoryCol = findByKeywords(
    ['category name', 'category', 'kategorie', 'cat', 'group'],
    [dateCol, amountCol, typeCol]
  );

  const currencyCol = findByKeywords(
    ['currency', 'währung', 'curr', 'ccy'],
    [dateCol, amountCol, typeCol, categoryCol]
  );

  const merchantCol = findByKeywords(
    [
      'merchant',
      'payee',
      'empfänger',
      'begünstigter',
      'auftraggeber',
      'vendor',
      'store',
      'shop',
      'counterparty',
      'title',
    ],
    [dateCol, amountCol, typeCol, categoryCol, currencyCol]
  );

  const noteCol = findByKeywords(
    [
      'note',
      'notes',
      'description',
      'verwendungszweck',
      'memo',
      'details',
      'buchungstext',
      'comment',
      'item',
      'label',
    ],
    [dateCol, amountCol, typeCol, categoryCol, currencyCol, merchantCol]
  );

  // Content-based fallback if header names were obscure (e.g., Column 1, Column 2)
  if (!dateCol && sampleRows.length > 0) {
    for (let c = 0; c < headers.length; c++) {
      const hits = sampleRows
        .slice(0, 5)
        .filter((r) => parseFlexibleDate(r[c] || '') !== null).length;
      if (hits >= Math.ceil(Math.min(5, sampleRows.length) * 0.6)) {
        dateCol = headers[c];
        break;
      }
    }
  }

  if (!amountCol && sampleRows.length > 0) {
    for (let c = 0; c < headers.length; c++) {
      if (headers[c] === dateCol) continue;
      const hits = sampleRows
        .slice(0, 5)
        .filter((r) => parseFlexibleAmount(r[c] || '') !== null).length;
      if (hits >= Math.ceil(Math.min(5, sampleRows.length) * 0.6)) {
        amountCol = headers[c];
        break;
      }
    }
  }

  return {
    dateCol,
    amountCol,
    typeCol,
    categoryCol,
    merchantCol,
    noteCol,
    currencyCol,
  };
}

/**
 * 1-Shot AI Schema Mapper: sends ONLY the header names + 3 sample rows (~300 tokens)
 * to OpenRouter so weird bank/app exports can be auto-mapped and then parsed locally in milliseconds.
 */
export async function detectColumnMappingWithAI(
  headers: string[],
  sampleRows: string[][]
): Promise<ColumnMapping> {
  const openRouterKey = await getSetting<string>('openRouterApiKey', '');
  const openRouterModel = await getSetting<string>('openRouterModel', DEFAULT_OPENROUTER_MODEL);
  const { url, headers: reqHeaders } = resolveOpenRouterEndpoint(openRouterKey);

  const samplePreview = sampleRows.slice(0, 3).map((r) =>
    Object.fromEntries(headers.map((h, idx) => [h, r[idx] ?? '']))
  );

  const prompt = `/no_think
Map these spreadsheet columns to a personal finance schema. Return ONLY valid JSON with exact header names from the list (or "" if a column does not exist):
Available headers: ${JSON.stringify(headers)}
Sample rows: ${JSON.stringify(samplePreview)}

Return ONLY this JSON shape:
{
  "dateCol": "",
  "amountCol": "",
  "typeCol": "",
  "categoryCol": "",
  "merchantCol": "",
  "noteCol": "",
  "currencyCol": ""
}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers: reqHeaders,
      body: JSON.stringify({
        model: openRouterModel || DEFAULT_OPENROUTER_MODEL,
        temperature: 0,
        reasoning: { enabled: false },
        include_reasoning: false,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!res.ok) {
      throw new Error(`AI schema detection failed (${res.status})`);
    }

    const data = await res.json();
    const raw: string = data?.choices?.[0]?.message?.content || '';
    const first = raw.indexOf('{');
    const last = raw.lastIndexOf('}');
    if (first === -1 || last <= first) {
      throw new Error('AI did not return a valid JSON mapping.');
    }

    const parsed = JSON.parse(raw.slice(first, last + 1)) as Partial<ColumnMapping>;
    const validHeader = (val?: string) => (val && headers.includes(val) ? val : '');

    return {
      dateCol: validHeader(parsed.dateCol),
      amountCol: validHeader(parsed.amountCol),
      typeCol: validHeader(parsed.typeCol),
      categoryCol: validHeader(parsed.categoryCol),
      merchantCol: validHeader(parsed.merchantCol),
      noteCol: validHeader(parsed.noteCol),
      currencyCol: validHeader(parsed.currencyCol),
    };
  } finally {
    clearTimeout(timer);
  }
}

export function makeTransactionFingerprint(tx: {
  date: string;
  type: 'expense' | 'income';
  amount: number;
  merchant: string;
}): string {
  return `${tx.date}|${tx.type}|${tx.amount.toFixed(2)}|${tx.merchant.trim().toLowerCase()}`;
}

/**
 * Applies the column mapping across all rows locally in milliseconds, with normalization & deduplication.
 */
export function buildImportedTransactions(
  table: ParsedTable,
  mapping: ColumnMapping,
  existingTransactions: Transaction[],
  options: ImportOptions
): ImportBuildResult {
  const colIdx = (name: string) => (name ? table.headers.indexOf(name) : -1);
  const iDate = colIdx(mapping.dateCol);
  const iAmount = colIdx(mapping.amountCol);
  const iType = colIdx(mapping.typeCol);
  const iCat = colIdx(mapping.categoryCol);
  const iMerch = colIdx(mapping.merchantCol);
  const iNote = colIdx(mapping.noteCol);
  const iCurr = colIdx(mapping.currencyCol);

  const existingFingerprints = new Set(
    existingTransactions.map((tx) => makeTransactionFingerprint(tx))
  );

  const transactions: Transaction[] = [];
  let incomeCount = 0;
  let expenseCount = 0;
  let skippedTransfers = 0;
  let skippedDuplicates = 0;
  let skippedInvalid = 0;

  const baseNow = Date.now();

  table.rows.forEach((row, idx) => {
    const rawDate = iDate >= 0 ? row[iDate] || '' : '';
    const rawAmount = iAmount >= 0 ? row[iAmount] || '' : '';
    const rawType = iType >= 0 ? (row[iType] || '').trim() : '';
    const rawCat = iCat >= 0 ? (row[iCat] || '').trim() : '';
    const rawMerch = iMerch >= 0 ? (row[iMerch] || '').trim() : '';
    const rawNote = iNote >= 0 ? (row[iNote] || '').trim() : '';
    const rawCurr = iCurr >= 0 ? (row[iCurr] || '').trim().toUpperCase() : '';

    // Transfer check
    const lowerType = rawType.toLowerCase();
    if (
      options.skipTransfers &&
      (lowerType.includes('transfer') || lowerType.includes('umbuchung'))
    ) {
      skippedTransfers += 1;
      return;
    }

    const parsedDate = parseFlexibleDate(rawDate);
    const parsedAmount = parseFlexibleAmount(rawAmount);

    if (!parsedDate || parsedAmount === null || Math.abs(parsedAmount) < 0.005) {
      skippedInvalid += 1;
      return;
    }

    // Infer expense vs income
    let txType: 'expense' | 'income';
    if (
      lowerType.includes('income') ||
      lowerType.includes('credit') ||
      lowerType.includes('eingang') ||
      lowerType.includes('deposit')
    ) {
      txType = 'income';
    } else if (
      lowerType.includes('expense') ||
      lowerType.includes('debit') ||
      lowerType.includes('ausgang') ||
      lowerType.includes('outgoing')
    ) {
      txType = 'expense';
    } else {
      txType = parsedAmount >= 0 ? 'income' : 'expense';
    }

    const roundedAmount = Math.round(Math.abs(parsedAmount) * 100) / 100;
    const category = normalizeImportedCategory(rawCat, txType);
    const merchant = rawMerch || rawNote || rawCat || (txType === 'income' ? 'Income' : 'Expense');
    const note = rawNote && rawNote !== merchant ? rawNote : rawCat ? `${rawCat}` : `${category} import`;
    const currency =
      rawCurr && /^[A-Z]{3}$/.test(rawCurr) ? rawCurr : options.defaultCurrency || 'EUR';

    const fp = makeTransactionFingerprint({
      date: parsedDate,
      type: txType,
      amount: roundedAmount,
      merchant,
    });

    if (options.skipDuplicates && existingFingerprints.has(fp)) {
      skippedDuplicates += 1;
      return;
    }

    // Track exact timestamp order when ISO timestamp is available
    const parsedTs = Date.parse(rawDate);
    const createdAt = !Number.isNaN(parsedTs) ? parsedTs : baseNow - idx;

    if (txType === 'income') incomeCount += 1;
    else expenseCount += 1;

    transactions.push({
      id: crypto.randomUUID(),
      type: txType,
      amount: roundedAmount,
      currency,
      category,
      merchant,
      date: parsedDate,
      createdAt,
      note,
      lineItems: [
        {
          name: merchant,
          quantity: 1,
          unitPrice: roundedAmount,
          totalPrice: roundedAmount,
        },
      ],
      source: 'csv_import',
      syncStatus: 'local_only',
    });
  });

  return {
    transactions,
    stats: {
      totalRows: table.rows.length,
      validCount: transactions.length,
      incomeCount,
      expenseCount,
      skippedTransfers,
      skippedDuplicates,
      skippedInvalid,
    },
  };
}
