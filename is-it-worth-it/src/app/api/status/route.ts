import { NextResponse } from "next/server";
import { getRuntimeCapabilities } from "@/lib/adapters/registry";
import { resultCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

export function GET() {
  const capabilities = getRuntimeCapabilities();
  return NextResponse.json({
    ...capabilities,
    cache: resultCache.stats(),
  });
}
