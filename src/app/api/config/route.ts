import { NextResponse } from "next/server";
import { APP_TITLE, getDateRange, getLayerUrl, SUPPORTED_BASEMAPS } from "@/lib/config";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    title: APP_TITLE,
    layerUrl: getLayerUrl(),
    dateRange: getDateRange(),
    basemaps: SUPPORTED_BASEMAPS,
    disclaimer: "Demo only. Not an official Saudi monitoring system or early-warning service.",
  });
}
