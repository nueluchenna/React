import { NextRequest } from "next/server";
import { runCheckPipeline } from "@/lib/pipeline/orchestrator";
import { CheckRequestSchema, type StreamEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function formatSse(event: StreamEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON request body." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const parsed = CheckRequestSchema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({
        error: "Invalid check parameters.",
        details: parsed.error.flatten(),
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const requestData = parsed.data;
  if (
    !requestData.query &&
    !requestData.barcode &&
    !requestData.imageDataUrl
  ) {
    return new Response(
      JSON.stringify({
        error: "Provide a product description, barcode, or photo to check.",
      }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: StreamEvent) => {
        try {
          controller.enqueue(encoder.encode(formatSse(event)));
        } catch {
          // Client disconnected
        }
      };

      try {
        await runCheckPipeline(requestData, emit);
      } catch (err) {
        emit({
          type: "error",
          message:
            err instanceof Error
              ? err.message
              : "Unexpected error running price check.",
        });
      } finally {
        try {
          controller.close();
        } catch {
          // Stream already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
