import type { ProductIdentifierAdapter } from "@/lib/adapters/interfaces";
import {
  IdentifiedProductSchema,
  type CheckRequest,
  type IdentifiedProduct,
} from "@/lib/types";

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl);
  if (!match) return null;
  return { mimeType: match[1], data: match[2] };
}

export class GeminiIdentifierAdapter implements ProductIdentifierAdapter {
  readonly id = "gemini-vision";
  readonly mode = "live" as const;

  constructor(private readonly apiKey: string) {}

  async identify(request: CheckRequest): Promise<IdentifiedProduct> {
    const parts: Array<
      | { text: string }
      | { inline_data: { mime_type: string; data: string } }
    > = [];

    const systemPrompt = [
      "You are a retail product identification engine.",
      "Identify the exact consumer product from the user's photo, barcode/article code, or description.",
      "Return ONLY valid JSON matching this exact schema (no markdown fences):",
      JSON.stringify({
        canonicalName: "Brand Model Colorway",
        brand: "Brand",
        model: "Model",
        colorway: "Colorway",
        category: "shoes | apparel | accessories | electronics | other",
        material: "optional material",
        articleCode: "optional SKU/EAN/style code",
        retailRrp: 120,
        confidence: 0.9,
        candidates: ["Top match", "Alternative candidate"],
        searchQuery: "clean concise search query for marketplaces",
        matchedBy: "barcode | vision | text",
      }),
    ].join("\n");

    parts.push({ text: systemPrompt });

    const userContext = [
      request.barcode ? `Barcode / Article Code: ${request.barcode}` : "",
      request.query ? `User description: ${request.query}` : "",
      request.inStorePrice ? `Observed in-store price: ${request.inStorePrice}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    if (userContext) {
      parts.push({ text: userContext });
    }

    if (request.imageDataUrl) {
      const parsed = parseDataUrl(request.imageDataUrl);
      if (parsed) {
        parts.push({
          inline_data: {
            mime_type: parsed.mimeType,
            data: parsed.data,
          },
        });
      }
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status})`);
    }

    const json = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error("Gemini returned an empty identification response.");
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    const parsedJson = JSON.parse(cleaned) as Record<string, unknown>;

    return IdentifiedProductSchema.parse({
      ...parsedJson,
      matchedBy: request.barcode
        ? "barcode"
        : request.imageDataUrl
          ? "vision"
          : "text",
    });
  }
}
