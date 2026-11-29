/**
 * Isolated OpenRouter Vision Receipt Parser (src/services/openRouterReceiptParser.ts)
 * Uses OpenRouter's zero-credit-card free tier (`openrouter/free` smart vision router
 * or live `:free` vision models) with fast vision-optimized compression, timeout guards,
 * and automatic fallback if a free endpoint stalls or returns empty content.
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
  'qwen/qwen2.5-vl-32b-instruct:free',
  'qwen/qwen2.5-vl-72b-instruct:free',
  'mistralai/mistral-small-3.1-24b-instruct:free',
  'meta-llama/llama-3.2-11b-vision-instruct:free',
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

function extractJsonObject(raw: string): string | null {
  const stripped = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return stripped.slice(firstBrace, lastBrace + 1);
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
 * Live OpenRouter API Key verification helper for Settings
 */
export async function testOpenRouterApiKey(
  apiKey: string,
  modelName = DEFAULT_OPENROUTER_MODEL
): Promise<{ ok: boolean; provider: string; message: string; availableModels?: string[] }> {
  const trimmed = apiKey.trim();
  if (!trimmed) {
    return { ok: false, provider: 'OpenRouter', message: 'OpenRouter API key is empty.' };
  }

  let availableModels: string[] = [...BUILTIN_FREE_OPENROUTER_VISION_MODELS];
  try {
    availableModels = await fetchOpenRouterFreeVisionModels();
  } catch {
    // keep builtin defaults
  }

  const targetModel = (modelName || DEFAULT_OPENROUTER_MODEL).trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 18000);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${trimmed}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Manni Expense Tracker',
      },
      body: JSON.stringify({
        model: targetModel,
        messages: [{ role: 'user', content: 'Reply with OK' }],
        max_tokens: 256,
        reasoning: { effort: 'low' },
      }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return {
        ok: false,
        provider: 'OpenRouter',
        availableModels,
        message: `OpenRouter rejected "${targetModel}" (${res.status}): ${errBody.slice(0, 180)}`,
      };
    }

    const body = await res.json();
    const routedModel = body?.model || targetModel;

    return {
      ok: true,
      provider: 'OpenRouter',
      availableModels,
      message: `Connected via OpenRouter (${routedModel}). Loaded ${availableModels.length} free vision option(s).`,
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
  apiKey: string;
  model: string;
  systemPrompt: string;
  timeoutMs: number;
}): Promise<{ jsonText: string; actualModel: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);

  try {
    const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey.trim()}`,
        'HTTP-Referer': window.location.origin,
        'X-Title': 'Manni Expense Tracker',
      },
      body: JSON.stringify({
        model: params.model,
        temperature: 0.1,
        max_tokens: 4096,
        reasoning: { effort: 'low' },
        messages: [
          { role: 'system', content: params.systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Extract all receipt fields and itemized line items from this receipt photo into the required JSON object. Return JSON only.',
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
      throw new Error(`OpenRouter (${params.model}) HTTP ${res.status}: ${errText.slice(0, 180)}`);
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

    const jsonFromContent = extractJsonObject(rawContent);
    if (jsonFromContent) {
      return { jsonText: jsonFromContent, actualModel };
    }

    const jsonFromReasoning = extractJsonObject(rawReasoning);
    if (jsonFromReasoning) {
      return { jsonText: jsonFromReasoning, actualModel };
    }

    const finishReason = choice?.finish_reason || 'unknown';
    const preview = (rawContent || rawReasoning).slice(0, 100);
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
 * Always tries the user's selected model first. If that specific free endpoint is temporarily
 * rate-limited or unavailable, falls back across other OpenRouter `:free` vision models.
 */
export async function parseReceiptWithOpenRouter(params: {
  imageDataUrl: string;
  apiKey: string;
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

  const systemPrompt = `You are a precise multimodal receipt extraction engine. Look directly at the receipt image (ignoring any faint logo or QR code bleeding through from the back of the paper) and return ONLY a valid JSON object matching this exact structure:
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
6. Return ONLY raw JSON with no markdown fences or commentary.`;

  // Use locally cached/builtin model list instead of making a network fetch during receipt extraction
  const cachedOrModels = await getSetting<string[]>('cachedOpenRouterModels', []);
  const backupPool = Array.from(
    new Set([
      ...(Array.isArray(cachedOrModels) ? cachedOrModels : []),
      ...BUILTIN_FREE_OPENROUTER_VISION_MODELS,
    ])
  ).filter((m) => m !== DEFAULT_OPENROUTER_MODEL && m !== targetModel);

  // Try at most 2 models (user's chosen model + 1 fast backup) with a crisp 14s timeout each
  // so total OpenRouter time never exceeds ~28s and leaves plenty of headroom for Local OCR fallback.
  const candidates: string[] =
    targetModel === DEFAULT_OPENROUTER_MODEL
      ? [...backupPool.slice(0, 2), DEFAULT_OPENROUTER_MODEL].slice(0, 2)
      : [targetModel, ...backupPool.slice(0, 1)];

  const errors: string[] = [];
  let winner: { jsonText: string; actualModel: string } | null = null;

  for (const candidate of candidates) {
    try {
      winner = await callOpenRouterSingleModel({
        visionImageDataUrl,
        apiKey: params.apiKey,
        model: candidate,
        systemPrompt,
        timeoutMs: 14000,
      });
      break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(msg);
      console.warn(`OpenRouter candidate "${candidate}" failed:`, msg);
    }
  }

  if (!winner) {
    throw new Error(
      errors.length === 1
        ? errors[0]
        : `All OpenRouter free models failed (${errors.length} tried). First error: ${errors[0]}`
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
