import { NextRequest, NextResponse } from "next/server";
import { DISTRICTS_LAYER_URL } from "@/lib/config";
import { getPortalToken } from "@/lib/server/arcgis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PATH = /^FeatureServer(?:\/[012](?:\/[a-zA-Z0-9_]+)?)?$/;

function getServiceRoot(): string {
  return DISTRICTS_LAYER_URL.replace(/\/FeatureServer\/\d+\/?$/, "");
}

async function proxyArcgis(request: NextRequest, pathSegments: string[]) {
  const joined = pathSegments.join("/");
  if (!ALLOWED_PATH.test(joined)) {
    return NextResponse.json({ error: "Unsupported ArcGIS resource path." }, { status: 400 });
  }

  let token: string;
  try {
    token = await getPortalToken();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ArcGIS authentication failed." },
      { status: 500 },
    );
  }

  const upstream = new URL(`${getServiceRoot()}/${joined}`);
  request.nextUrl.searchParams.forEach((value, key) => {
    upstream.searchParams.set(key, value);
  });

  const init: RequestInit = { method: request.method, cache: "no-store" };

  if (request.method === "POST") {
    const contentType = request.headers.get("content-type") ?? "application/x-www-form-urlencoded";
    if (contentType.includes("application/x-www-form-urlencoded")) {
      const form = new URLSearchParams(await request.text());
      form.set("token", token);
      init.headers = { "Content-Type": "application/x-www-form-urlencoded" };
      init.body = form.toString();
    } else {
      upstream.searchParams.set("token", token);
      init.headers = { "Content-Type": contentType };
      init.body = await request.arrayBuffer();
    }
  } else {
    upstream.searchParams.set("token", token);
  }

  const response = await fetch(upstream.toString(), init);
  const body = await response.arrayBuffer();
  const headers = new Headers();
  const resType = response.headers.get("content-type");
  if (resType) headers.set("Content-Type", resType);
  headers.set("Cache-Control", "no-store");

  return new NextResponse(body, { status: response.status, headers });
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyArcgis(request, path);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxyArcgis(request, path);
}
