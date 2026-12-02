import { NextResponse } from "next/server";
import { filtersFromSearchParams } from "@/lib/filters";
import { getLayerContext, queryDistricts } from "@/lib/server/arcgis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const filters = filtersFromSearchParams(params);
    const layerContext = await getLayerContext();
    const result = await queryDistricts(filters, layerContext?.fieldMap);
    return NextResponse.json({ filters, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Query failed." },
      { status: 400 },
    );
  }
}
