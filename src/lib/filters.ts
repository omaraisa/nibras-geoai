import { z } from "zod";
import { LAYER_FIELDS } from "./config";
import type { LayerFilters } from "./types";

export const REGION_NAMES = [
  "Mintaqat al-Riyad",
  "Makkah al-Mukarramah",
  "al-Madinah al-Munawwarah",
  "Eastern Region",
  "Aseer",
  "Tabuk",
  "Hail",
  "Northern Border",
  "Jazan",
  "Qassim",
  "Al Bahah",
  "Al Jouf",
  "Najran",
] as const;

const safeText = z
  .string()
  .max(80)
  .transform((value) => value.replace(/[%_\\'"]/g, " ").replace(/\s+/g, " ").trim());

export const layerFilterInputSchema = z
  .object({
    regionName: safeText.nullable(),
    cityName: safeText.nullable(),
    districtContains: safeText.nullable(),
    districtNames: z.array(z.string().trim().min(1).max(120).transform((s) => s.replace(/[;\\]/g, ""))).max(50).nullable(),
    minPopulation: z.number().finite().min(0).max(5_000_000).nullable(),
    maxPopulation: z.number().finite().min(0).max(5_000_000).nullable(),
    minAreaSqKm: z.number().finite().min(0).max(20_000).nullable(),
    maxAreaSqKm: z.number().finite().min(0).max(20_000).nullable(),
    minInvestmentScore: z.number().finite().min(0).max(100).nullable(),
    serviceLevel: z.number().int().min(1).max(10).nullable(),
    districtClass: z.number().int().min(1).max(10).nullable(),
    landUseZone: z.number().int().min(1).max(20).nullable(),
  })
  .strict();

export const partialLayerFilterSchema = layerFilterInputSchema.partial();

export const DEFAULT_FILTERS: LayerFilters = {
  regionName: null,
  cityName: null,
  districtContains: null,
  districtNames: null,
  minPopulation: null,
  maxPopulation: null,
  minAreaSqKm: null,
  maxAreaSqKm: null,
  minInvestmentScore: null,
  serviceLevel: null,
  districtClass: null,
  landUseZone: null,
};

export function parseFilters(input: unknown, base: LayerFilters = DEFAULT_FILTERS): LayerFilters {
  const parsed = partialLayerFilterSchema.parse(input ?? {});
  const merged: LayerFilters = { ...base, ...stripUndefined(parsed) };

  const range = (min: number | null, max: number | null, label: string) => {
    if (min !== null && max !== null && min > max) throw new Error(`${label} min cannot be greater than max.`);
  };
  range(merged.minPopulation, merged.maxPopulation, "Population");
  range(merged.minAreaSqKm, merged.maxAreaSqKm, "Area");
  return merged;
}

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function sqlText(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

export function buildWhereClause(filters: LayerFilters): string {
  const clauses: string[] = ["1=1"];
  if (filters.regionName) clauses.push(`${LAYER_FIELDS.region} = ${sqlText(filters.regionName)}`);
  if (filters.cityName) clauses.push(`${LAYER_FIELDS.city} = ${sqlText(filters.cityName)}`);
  if (filters.districtContains) clauses.push(`UPPER(${LAYER_FIELDS.district}) LIKE ${sqlText(`%${filters.districtContains.toUpperCase()}%`)}`);
  if (filters.districtNames?.length) clauses.push(`${LAYER_FIELDS.district} IN (${filters.districtNames.map(sqlText).join(", ")})`);
  if (filters.minPopulation !== null) clauses.push(`${LAYER_FIELDS.population} >= ${filters.minPopulation}`);
  if (filters.maxPopulation !== null) clauses.push(`${LAYER_FIELDS.population} <= ${filters.maxPopulation}`);
  if (filters.minAreaSqKm !== null) clauses.push(`${LAYER_FIELDS.areaSqKm} >= ${filters.minAreaSqKm}`);
  if (filters.maxAreaSqKm !== null) clauses.push(`${LAYER_FIELDS.areaSqKm} <= ${filters.maxAreaSqKm}`);
  if (filters.minInvestmentScore !== null) clauses.push(`${LAYER_FIELDS.investmentScore} >= ${filters.minInvestmentScore}`);
  if (filters.serviceLevel !== null) clauses.push(`${LAYER_FIELDS.serviceLevel} = ${filters.serviceLevel}`);
  if (filters.districtClass !== null) clauses.push(`${LAYER_FIELDS.districtClass} = ${filters.districtClass}`);
  if (filters.landUseZone !== null) clauses.push(`${LAYER_FIELDS.landUseZone} = ${filters.landUseZone}`);
  return clauses.join(" AND ");
}

export function activeFilterSummary(filters: LayerFilters): string {
  const parts: string[] = [];
  if (filters.regionName) parts.push(`region ${filters.regionName}`);
  if (filters.cityName) parts.push(`city ${filters.cityName}`);
  if (filters.districtContains) parts.push(`district contains "${filters.districtContains}"`);
  if (filters.districtNames?.length) parts.push(`${filters.districtNames.length} selected districts`);
  if (filters.minPopulation !== null) parts.push(`population >= ${filters.minPopulation}`);
  if (filters.maxPopulation !== null) parts.push(`population <= ${filters.maxPopulation}`);
  if (filters.minAreaSqKm !== null) parts.push(`area >= ${filters.minAreaSqKm} km²`);
  if (filters.maxAreaSqKm !== null) parts.push(`area <= ${filters.maxAreaSqKm} km²`);
  if (filters.minInvestmentScore !== null) parts.push(`investment score >= ${filters.minInvestmentScore}`);
  if (filters.serviceLevel !== null) parts.push(`service level ${filters.serviceLevel}`);
  if (filters.districtClass !== null) parts.push(`district class ${filters.districtClass}`);
  if (filters.landUseZone !== null) parts.push(`land use zone ${filters.landUseZone}`);
  return parts.length ? parts.join("; ") : "No active filters (all Saudi districts).";
}

export function filtersToSearchParams(filters: LayerFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === "") continue;
    if (Array.isArray(value)) {
      if (value.length) params.set(key, JSON.stringify(value));
      continue;
    }
    params.set(key, String(value));
  }
  return params;
}

export function filtersFromSearchParams(params: URLSearchParams): LayerFilters {
  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(DEFAULT_FILTERS)) {
    const value = params.get(key);
    if (value === null) continue;
    if (key === "districtNames") {
      try { raw[key] = JSON.parse(value); } catch { /* ignore malformed array */ }
    } else if (!Number.isNaN(Number(value)) && value.trim() !== "") raw[key] = Number(value);
    else raw[key] = value;
  }
  return parseFilters(raw);
}
