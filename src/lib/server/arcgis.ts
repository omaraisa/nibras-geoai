import "./env";
import { buildWhereClause } from "../filters";
import { getLayerUrl, LAYER_FIELDS, resolveLayerFields, type LayerFieldMap } from "../config";
import type { BoundingExtent, DistrictFeature, LayerContext, LayerFilters, QueryResult } from "../types";

const PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL ?? "https://ENG-PC:7443/arcgis").replace(/\/$/, "");
let cachedToken: { value: string; expiresAt: number } | null = null;

function authError(json: any): boolean {
  return [498, 499].includes(json?.error?.code) || /token/i.test(json?.error?.message ?? "");
}

export async function getPortalToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  if (process.env.ARCGIS_TOKEN?.trim()) {
    cachedToken = { value: process.env.ARCGIS_TOKEN.trim(), expiresAt: Date.now() + 10 * 60_000 };
    return cachedToken.value;
  }
  const username = process.env.ARCGIS_USERNAME;
  const password = process.env.ARCGIS_PASSWORD;
  if (!username || !password) {
    throw new Error("ArcGIS credentials are not configured. Set ARCGIS_USERNAME and ARCGIS_PASSWORD (or ARCGIS_TOKEN) in .env.local.");
  }
  const body = new URLSearchParams({ username, password, client: "requestip", expiration: "60", f: "json" });
  const response = await fetch(`${PORTAL_URL}/sharing/rest/generateToken`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body, cache: "no-store",
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json.error || !json.token) {
    throw new Error(`ArcGIS token generation failed (${response.status}): ${json?.error?.message ?? "unknown error"}`);
  }
  cachedToken = { value: json.token, expiresAt: Date.now() + Math.max(1, Number(json.expires ?? 3600000)) - 120_000 };
  return cachedToken.value;
}

export async function arcgisFetch(
  url: string,
  params: Record<string, string | number | boolean>,
  options: { auth?: "auto" | "required" | "none"; method?: "GET" | "POST" } = {},
): Promise<any> {
  const auth = options.auth ?? "auto";
  const method = options.method ?? "GET";
  const base = new URLSearchParams(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])));
  base.set("f", "json");
  let response = await fetch(`${url}?${base.toString()}`, { method, cache: "no-store" });
  let json = await response.json().catch(() => ({}));
  if (auth !== "none" && (auth === "required" || authError(json))) {
    const token = await getPortalToken();
    const withToken = new URLSearchParams(base);
    withToken.set("token", token);
    response = await fetch(`${url}?${withToken.toString()}`, { method, cache: "no-store" });
    json = await response.json().catch(() => ({}));
  }
  if (!response.ok || json?.error) {
    throw new Error(`ArcGIS request failed (${json?.error?.code ?? response.status}): ${json?.error?.message ?? `HTTP ${response.status}`}`);
  }
  return json;
}

export function layerQueryUrl(where: string): string {
  const params = new URLSearchParams({ where, outFields: "*", returnGeometry: "false", outSR: "4326", f: "json" });
  return `${getLayerUrl()}/query?${params.toString()}`;
}

export async function queryDistricts(filters: LayerFilters, fields: LayerFieldMap = LAYER_FIELDS): Promise<QueryResult> {
  const where = buildWhereClause(filters, fields);
  const countJson = await arcgisFetch(`${getLayerUrl()}/query`, { where, returnCountOnly: true });
  const count = Number(countJson.count ?? 0);

  const pageSize = 2000;
  const features: DistrictFeature[] = [];
  for (let offset = 0; offset < count && offset < 20000; offset += pageSize) {
    const json = await arcgisFetch(`${getLayerUrl()}/query`, {
      where,
      outFields: "*",
      returnGeometry: "false",
      outSR: "4326",
      resultOffset: offset,
      resultRecordCount: pageSize,
    });
    const batch = (json.features ?? []).map((f: any) => ({ type: "Feature", geometry: null, properties: f.attributes ?? {} }));
    features.push(...batch);
    if (batch.length < pageSize) break;
  }

  // Lightweight extent: query with returnExtentOnly if supported, else null.
  let extent: BoundingExtent | null = null;
  try {
    const ext = await arcgisFetch(`${getLayerUrl()}/query`, { where, returnExtentOnly: true, outSR: "4326" });
    if (ext?.extent?.xmin !== undefined) extent = { ...ext.extent, spatialReference: { wkid: 4326 } };
  } catch { /* optional */ }

  return { where, count, features, extent, sourceQueryUrl: layerQueryUrl(where) };
}

// Compatibility export
export const queryEarthquakes = queryDistricts;

export async function checkLayer(): Promise<{ url: string; count: number }> {
  const json = await arcgisFetch(`${getLayerUrl()}/query`, { where: "1=1", returnCountOnly: true });
  return { url: getLayerUrl(), count: Number(json.count ?? 0) };
}

let cachedContext: { value: LayerContext; expiresAt: number } | null = null;

async function distinctValues(field: string): Promise<string[]> {
  try {
    const json = await arcgisFetch(`${getLayerUrl()}/query`, {
      where: "1=1",
      outFields: field,
      returnGeometry: false,
      returnDistinctValues: true,
    });
    return (json.features ?? [])
      .map((f: any) => f?.attributes?.[field])
      .filter((v: unknown): v is string => typeof v === "string" && v.trim().length > 0);
  } catch {
    return [];
  }
}

export async function getLayerContext(): Promise<LayerContext | null> {
  if (cachedContext && cachedContext.expiresAt > Date.now()) return cachedContext.value;
  try {
    const meta = await arcgisFetch(getLayerUrl(), {});
    const fields: LayerContext["fields"] = Array.isArray(meta?.fields)
      ? meta.fields.map((f: any) => ({ name: String(f.name ?? ""), alias: String(f.alias ?? f.name ?? ""), type: String(f.type ?? "") }))
      : [];
    const fieldMap = resolveLayerFields(fields, typeof meta?.displayField === "string" ? meta.displayField : null);
    const [distinctRegions, distinctCities] = await Promise.all([
      distinctValues(fieldMap.region),
      distinctValues(fieldMap.city),
    ]);
    const value: LayerContext = {
      layerName: String(meta?.name ?? "Districts"),
      fields,
      fieldMap,
      distinctRegions,
      distinctCities,
    };
    cachedContext = { value, expiresAt: Date.now() + 10 * 60_000 };
    return value;
  } catch {
    return null;
  }
}
