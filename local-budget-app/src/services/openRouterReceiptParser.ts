/**
 * Isolated OpenRouter Vision Receipt Parser (src/services/openRouterReceiptParser.ts)
 * Supports:
 * 1. User's custom OpenRouter API key (if entered in Settings)
 * 2. Local `.env.local` key (`import.meta.env.VITE_OPENROUTER_API_KEY`) for local dev
 * 3. Built-in Vercel serverless proxy (`/api/openrouter`) using the server's `OPENROUTER_API_KEY`
 *    so users can scan receipts out-of-the-box without needing their own API key!
 */
import {
  SPENDEE_CATEGORIES,
  normalizeCategory,
  getSetting,
  type LineItem,
  type SpendeeCategory,
} from '../db/db';
import { compressImageToDataUrl } from '../utils/imageCompression';

export const DEFAULT_OPENROUTER_MODEL = 'openrouter/free';

export const BUILTIN_FREE_OPENROUTER_VISION_MODELS: string[] = [
  'openrouter/free',
  'nvidia/nemotron-nano-12b-v2-vl:free',
  'google/gemma-3-27b-it:free',
];

export interface OpenRouterParsedReceipt {
  merchant: string;
  date: string;
  currency: string;
  totalAmount: number;
  taxAmount?: number;
  category: SpendeeCategory;
  summaryNote: string;
  lineItems: LineItem[];
  modelUsed: string;
  durationMs: number;
  rawJson: string;
}

/**
 * Resolves the OpenRouter endpoint and headers:
 * - If the user entered a key in Settings (or set `VITE_OPENROUTER_API_KEY` in `.env.local`),
 *   calls `https://openrouter.ai/api/v1/chat/completions` directly.
 * - Otherwise, calls `/api/openrouter` (our built-in Vercel serverless proxy) which uses
 *   the app owner's `OPENROUTER_API_KEY` environment variable automatically!
 */
export function resolveOpenRouterEndpoint(customApiKey?: string): {
  url: string;
  headers: Record<string, string>;
  usingBuiltInServerKey: boolean;
} {
  const envKey = (
    (import.meta.env?.VITE_OPENROUTER_API_KEY as string | undefined) || ''
  ).trim();
  const directKey = (customApiKey || '').trim() || envKey;

  if (directKey.length > 10) {
    return {
      url: 'https://openrouter.ai/api/v1/chat/completions',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${directKey}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Manni Expense Tracker',
      },
      usingBuiltInServerKey: !(customApiKey || '').trim(),
    };
  }

  return {
    url: '/api/openrouter',
    headers: {
      'Content-Type': 'application/json',
    },
    usingBuiltInServerKey: true,
  };
}

export function hasLocalEnvOpenRouterKey(): boolean {
  const envKey = (
    (import.meta.env?.VITE_OPENROUTER_API_KEY as string | undefined) || ''
  ).trim();
  return envKey.length > 10;
}

function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

function sanitizeDateISO(raw?: string): string {
  if (!raw) return todayISO();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().split('T')[0];
  return todayISO();
}

/**
 * Extracts a JSON object from raw model output, or repairs a truncated JSON object
 * if the model hit finish_reason: length mid-stream after outputting merchant/total/items.
 */
function extractOrRepairJsonObject(raw: string): string | null {
  if (!raw) return null;
  const stripped = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  const firstBrace = stripped.indexOf('{');
  if (firstBrace === -1) return null;

  const lastBrace = stripped.lastIndexOf('}');
  if (lastBrace > firstBrace) {
    const candidate = stripped.slice(firstBrace, lastBrace + 1);
    try {
      const parsed = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && ('merchant' in parsed || 'totalAmount' in parsed)) {
        return candidate;
      }
    } catch {
      // fall through to truncation repair
    }
  }

  const partial = stripped.slice(firstBrace);
  if (!partial.includes('"merchant"') && !partial.includes('"totalAmount"')) {
    return null;
  }

  const lastCompleteItemEnd = partial.lastIndexOf('}');
  if (lastCompleteItemEnd > 0 && partial.includes('"lineItems"')) {
    const repaired = partial.slice(0, lastCompleteItemEnd + 1) + ']}';
    try {
      JSON.parse(repaired);
      return repaired;
    } catch {
      // ignore
    }
  }

  return null;
}

/**
 * Fetches live `:free` vision-capable models from OpenRouter's public catalog,
 * prioritizing fast vision models (NVIDIA Nemotron VL, Qwen VL, Mistral, Llama Vision).
 */
export async function fetchOpenRouterFreeVisionModels(): Promise<string[]> {
  const res = await fetch('https://openrouter.ai/api/v1/models');
  if (!res.ok) {
    throw new Error(`Failed to load OpenRouter models (${res.status})`);
  }

  const data = (await res.json()) as {
    data?: Array<{
      id: string;
      architecture?: {
        modality?: string;
        input_modalities?: string[];
      };
    }>;
  };

  const scoreModel = (id: string) => {
    const lower = id.toLowerCase();
    if (lower.includes('nemotron') && lower.includes('nano')) return 0;
    if (lower.includes('nemotron') && (lower.includes('vl') || lower.includes('omni'))) return 1;
    if (lower.includes('qwen') && lower.includes('vl')) return 2;
    if (lower.includes('mistral') || lower.includes('pixtral')) return 3;
    if (lower.includes('llama')) return 4;
    if (lower.includes('gemma')) return 6;
    if (lower.includes('particle') || lower.includes('thinking') || lower.includes('r1')) return 8;
    return 5;
  };

  const freeVision = (data.data || [])
    .filter((m) => {
      const isFree = m.id.endsWith(':free') || m.id === 'openrouter/free';
      const modalities = m.architecture?.input_modalities || [];
      const modalityStr = m.architecture?.modality || '';
      const hasVision =
        modalities.includes('image') || /image/i.test(modalityStr);
      return isFree && hasVision;
    })
    .map((m) => m.id)
    .sort((a, b) => scoreModel(a) - scoreModel(b) || a.localeCompare(b));

  return [DEFAULT_OPENROUTER_MODEL, ...freeVision.filter((m) => m !== DEFAULT_OPENROUTER_MODEL)];
}

/**
 * Live OpenRouter API Key verification helper for Settings (tests either custom key or built-in key)
 */
export async function testOpenRouterApiKey(
  apiKey?: string,
  modelName = DEFAULT_OPENROUTER_MODEL
): Promise<{ ok: boolean; provider: string; message: string; availableModels?: string[] }> {
  let availableModels: string[] = [...BUILTIN_FREE_OPENROUTER_VISION_MODELS];
  try {
    availableModels = await fetchOpenRouterFreeVisionModels();
  } catch {
    // keep builtin defaults
  }

  const { url, headers, usingBuiltInServerKey } = resolveOpenRouterEndpoint(apiKey);
  const targetModel = (modelName || DEFAULT_OPENROUTER_MODEL).trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        model: targetModel,
        messages: [
          { role: 'system', content: '/no_think\nReply concisely without reasoning.' },
          { role: 'user', content: 'Reply with OK' },
        ],
        reasoning: { enabled: false },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return {
        ok: false,
        provider: 'OpenRouter',
        availableModels,
        message: `OpenRouter (${usingBuiltInServerKey ? 'Built-in Key' : 'Custom Key'}) rejected "${targetModel}" (${res.status}): ${errBody.slice(0, 300)}`,
      };
    }

    const body = await res.json();
    const routedModel = body?.model || targetModel;

    return {
      ok: true,
      provider: 'OpenRouter',
      availableModels,
      message: `Connected via ${usingBuiltInServerKey ? 'Built-in Manni AI' : 'Custom OpenRouter Key'} (${routedModel}). Loaded ${availableModels.length} free vision option(s).`,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      provider: 'OpenRouter',
      availableModels,
      message: isTimeout
        ? `OpenRouter timed out on "${targetModel}". Select another fast :free vision model from the dropdown.`
        : `Network error connecting to OpenRouter: ${
            err instanceof Error ? err.message : String(err)
          }`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenRouterSingleModel(params: {
  visionImageDataUrl: string;
  apiKey?: string;
  model: string;
  systemPrompt: string;
  timeoutMs: number;
}): Promise<{ jsonText: string; actualModel: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);
  const { url, headers } = resolveOpenRouterEndpoint(params.apiKey);

  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: controller.signal,
      headers,
      body: JSON.stringify({
        model: params.model,
        temperature: 0,
        reasoning: { enabled: false },
        include_reasoning: false,
        messages: [
          { role: 'system', content: params.systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: '/no_think\nOutput ONLY the raw JSON object starting immediately with { and ending with }. Do NOT write any analysis, numbered steps, or explanation.',
              },
              {
                type: 'image_url',
                image_url: { url: params.visionImageDataUrl },
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenRouter (${params.model}) HTTP ${res.status}: ${errText.slice(0, 350)}`);
    }

    const data = await res.json();
    if (data?.error?.message) {
      throw new Error(`OpenRouter (${params.model}): ${data.error.message}`);
    }

    const choice = data?.choices?.[0];
    const actualModel: string = data?.model || params.model;
    const rawContent: string =
      typeof choice?.message?.content === 'string'
        ? choice.message.content
        : Array.isArray(choice?.message?.content)
        ? choice.message.content
            .map((p: { text?: string }) => p?.text || '')
            .join('\n')
        : '';

    const rawReasoning: string =
      typeof choice?.message?.reasoning === 'string' ? choice.message.reasoning : '';

    const jsonFromContent = extractOrRepairJsonObject(rawContent);
    if (jsonFromContent) {
      return { jsonText: jsonFromContent, actualModel };
    }

    const jsonFromReasoning = extractOrRepairJsonObject(rawReasoning);
    if (jsonFromReasoning) {
      return { jsonText: jsonFromReasoning, actualModel };
    }

    const finishReason = choice?.finish_reason || 'unknown';
    const preview = (rawContent || rawReasoning).slice(0, 500);
    throw new Error(
      `Model "${actualModel}" returned empty/non-JSON output (finish_reason: ${finishReason}${
        preview ? `, preview: "${preview}"` : ''
      })`
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(`OpenRouter (${params.model}) timed out after ${Math.round(params.timeoutMs / 1000)}s`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Direct Multimodal Vision Receipt Extraction via OpenRouter.
 * Works with either the user's custom key OR the built-in app key (`/api/openrouter` or `VITE_OPENROUTER_API_KEY`).
 */
export async function parseReceiptWithOpenRouter(params: {
  imageDataUrl: string;
  apiKey?: string;
  modelName?: string;
  defaultCurrency?: string;
}): Promise<OpenRouterParsedReceipt> {
  const start = performance.now();
  const today = todayISO();
  const defaultCurrency = params.defaultCurrency || 'EUR';
  const targetModel = (params.modelName || DEFAULT_OPENROUTER_MODEL).trim();

  const visionImageDataUrl = await compressImageToDataUrl(
    params.imageDataUrl,
    1024,
    0.74,
    2400
  );

  const systemPrompt = `/no_think
You are a precise multimodal receipt extraction engine. Do NOT think out loud, do NOT write numbered steps, and do NOT explain your analysis. Start your response immediately with the opening brace { of the JSON object:
{
  "merchant": "Store or restaurant name (never a street address or city)",
  "date": "YYYY-MM-DD (fallback to ${today} if illegible)",
  "currency": "3-letter ISO code like EUR, USD, GBP (default ${defaultCurrency})",
  "totalAmount": 0.00,
  "taxAmount": 0.00,
  "category": "One of: ${SPENDEE_CATEGORIES.join(', ')}",
  "summaryNote": "Short 3-6 word summary of what was bought",
  "lineItems": [
    { "name": "Item name", "quantity": 1, "unitPrice": 0.00, "totalPrice": 0.00 }
  ]
}
CRITICAL RULES:
1. Supermarkets (Lidl, Aldi, Aldi Süd, REWE, EDEKA, Kaufland, Netto, Penny, Carrefour, Tesco, BioMarkt, etc.) MUST ALWAYS be categorized as "Groceries".
2. Recognize brand logos at the top (e.g., LIDL, ALDI) or cues like "Lidl Plus" / "LDL-". Never use a street address as the merchant name.
3. European receipts use commas as decimals (49,22 = 49.22) and totals may be labeled "zu zahlen", "Summe", "ALDI PREIS", "Kreditkarte", "Kartenzahlung", or "TOTAL".
4. Parse multi-quantity items accurately (e.g. "Speisequark 0%  1,19 x 4  4,76 A" -> quantity: 4, unitPrice: 1.19, totalPrice: 4.76).
5. Strip leading 5-6 digit SKU codes. NEVER invent fake "Miscellaneous" filler items.
6. Return ONLY raw JSON starting with { and ending with }.`;

  const cachedOrModels = await getSetting<string[]>('cachedOpenRouterModels', []);
  const cachedList = Array.isArray(cachedOrModels) ? cachedOrModels : [];
  const allKnownFree = Array.from(
    new Set([...cachedList, ...BUILTIN_FREE_OPENROUTER_VISION_MODELS])
  ).filter((m) => m && m !== DEFAULT_OPENROUTER_MODEL);

  const getVendor = (id: string) => id.split('/')[0]?.toLowerCase() || id.toLowerCase();

  // Pick diverse cross-vendor backups so an outage at one provider (e.g., Nvidia HTTP 503)
  // immediately fails over to a different provider (e.g., Google Gemma, Qwen, Mistral, etc.).
  const nanoBackup = allKnownFree.find(
    (m) => m !== targetModel && m.toLowerCase().includes('nemotron') && m.toLowerCase().includes('nano')
  );

  const primary =
    targetModel === DEFAULT_OPENROUTER_MODEL ? nanoBackup || DEFAULT_OPENROUTER_MODEL : targetModel;
  const primaryVendor = getVendor(primary);

  const crossVendorBackups: string[] = [];
  const usedVendors = new Set<string>([primaryVendor]);
  for (const m of allKnownFree) {
    if (m === primary) continue;
    const vendor = getVendor(m);
    if (!usedVendors.has(vendor)) {
      usedVendors.add(vendor);
      crossVendorBackups.push(m);
      if (crossVendorBackups.length >= 2) break;
    }
  }

  const candidates: string[] = Array.from(
    new Set([primary, ...crossVendorBackups, DEFAULT_OPENROUTER_MODEL])
  );

  const errors: string[] = [];
  let winner: { jsonText: string; actualModel: string } | null = null;
  let fetchedLiveFallbacks = false;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    try {
      winner = await callOpenRouterSingleModel({
        visionImageDataUrl,
        apiKey: params.apiKey,
        model: candidate,
        systemPrompt,
        timeoutMs: 90000,
      });
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(msg);
      console.warn(`OpenRouter candidate "${candidate}" failed:`, msg);

      // If a provider is down (503/502/429/404) and we haven't checked the live catalog yet,
      // dynamically append up to 2 fresh non-failing-vendor `:free` vision models.
      if (!fetchedLiveFallbacks && /HTTP (404|429|502|503|504)/.test(msg)) {
        fetchedLiveFallbacks = true;
        try {
          const liveModels = await fetchOpenRouterFreeVisionModels();
          const failedVendor = getVendor(candidate);
          let added = 0;
          for (const lm of liveModels) {
            if (
              lm !== DEFAULT_OPENROUTER_MODEL &&
              !candidates.includes(lm) &&
              getVendor(lm) !== failedVendor
            ) {
              candidates.splice(i + 1, 0, lm);
              added += 1;
              if (added >= 2) break;
            }
          }
        } catch {
          // ignore catalog fetch error during fallback
        }
      }
    }
  }

  if (!winner) {
    throw new Error(
      errors.length === 1
        ? errors[0]
        : `All OpenRouter free models failed (${errors.length} tried):\n• ${errors.join('\n• ')}`
    );
  }

  const parsed = JSON.parse(winner.jsonText);

  const lineItems: LineItem[] = Array.isArray(parsed.lineItems)
    ? parsed.lineItems.map((it: Partial<LineItem>) => {
        const qty = Number(it.quantity) > 0 ? Number(it.quantity) : 1;
        const total = Number(it.totalPrice) || Number(it.unitPrice) || 0;
        const unit = Number(it.unitPrice) || Number((total / qty).toFixed(2));
        return {
          name: String(it.name || 'Item').trim(),
          quantity: qty,
          unitPrice: unit,
          totalPrice: total,
        };
      })
    : [];

  const computedTotal = lineItems.reduce((acc, i) => acc + i.totalPrice, 0);
  const totalAmount =
    Number(parsed.totalAmount) > 0
      ? Number(parsed.totalAmount)
      : Number(computedTotal.toFixed(2));

  return {
    merchant: String(parsed.merchant || 'Receipt Merchant').trim(),
    date: sanitizeDateISO(parsed.date),
    currency: String(parsed.currency || defaultCurrency).toUpperCase().slice(0, 3),
    totalAmount,
    taxAmount: Number(parsed.taxAmount) > 0 ? Number(parsed.taxAmount) : undefined,
    category: normalizeCategory(parsed.category),
    summaryNote: String(parsed.summaryNote || 'Receipt purchase').trim(),
    lineItems:
      lineItems.length > 0
        ? lineItems
        : [
            {
              name: String(parsed.merchant || 'Receipt Purchase'),
              quantity: 1,
              unitPrice: totalAmount,
              totalPrice: totalAmount,
            },
          ],
    modelUsed: winner.actualModel,
    durationMs: Math.round(performance.now() - start),
    rawJson: winner.jsonText,
  };
}
