import { NextResponse } from "next/server";
import { filtersFromSearchParams } from "@/lib/filters";
import { queryDistricts } from "@/lib/server/arcgis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    const filters = filtersFromSearchParams(params);
    const result = await queryDistricts(filters);
    return NextResponse.json(
      { type: "FeatureCollection", features: result.features },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Layer read failed." },
      { status: 400 },
    );
  }
}
