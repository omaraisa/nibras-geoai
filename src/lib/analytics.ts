import { activeFilterSummary } from "./filters";
import { LAYER_FIELDS } from "./config";
import type { ChartKind, ChartPayload, DistrictFeature, LayerFilters, QueryResult } from "./types";

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v : null;
}

function n(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function topN<T>(items: T[], get: (t: T) => number, limit = 10) {
  return [...items].sort((a, b) => get(b) - get(a)).slice(0, limit);
}

const AMENITY_FIELDS: string[] = [
  "n_fastfood", "n_restaura", "n_cafes", "n_schools",
  "n_universi", "n_hotels", "n_company", "supermark",
];

function amenityTotal(f: DistrictFeature): number {
  return AMENITY_FIELDS.reduce((sum, k) => sum + (n(f.properties[k]) ?? 0), 0);
}

export function buildFacts(result: QueryResult, filters: LayerFilters, topLimit = 10): Record<string, unknown> {
  const features = result.features;
  const populations = features.map((f) => n(f.properties[LAYER_FIELDS.population])).filter((v): v is number => v !== null);
  const areas = features.map((f) => n(f.properties[LAYER_FIELDS.areaSqKm])).filter((v): v is number => v !== null);
  const investments = features.map((f) => n(f.properties[LAYER_FIELDS.investmentScore])).filter((v): v is number => v !== null);
  const totalPopulation = populations.reduce((a, b) => a + b, 0);

  const byRegion = new Map<string, { count: number; population: number }>();
  for (const f of features) {
    const region = str(f.properties[LAYER_FIELDS.region]) ?? "Unknown";
    const cur = byRegion.get(region) ?? { count: 0, population: 0 };
    cur.count += 1;
    cur.population += n(f.properties[LAYER_FIELDS.population]) ?? 0;
    byRegion.set(region, cur);
  }
  const topRegion = [...byRegion.entries()].sort((a, b) => b[1].count - a[1].count)[0];

  const topPopDistricts = topN(features.filter((f) => n(f.properties[LAYER_FIELDS.population]) !== null), (f) => n(f.properties[LAYER_FIELDS.population])!, topLimit)
    .map((f) => ({ district: str(f.properties[LAYER_FIELDS.district]), city: str(f.properties[LAYER_FIELDS.city]), region: str(f.properties[LAYER_FIELDS.region]), population: f.properties[LAYER_FIELDS.population] }));
  const topInvestment = topN(features.filter((f) => n(f.properties[LAYER_FIELDS.investmentScore]) !== null), (f) => n(f.properties[LAYER_FIELDS.investmentScore])!, topLimit)
    .map((f) => ({ district: str(f.properties[LAYER_FIELDS.district]), city: str(f.properties[LAYER_FIELDS.city]), region: str(f.properties[LAYER_FIELDS.region]), investment_score: f.properties[LAYER_FIELDS.investmentScore] }));
  const topAmenities = topN(features, amenityTotal, topLimit)
    .map((f) => ({ district: str(f.properties[LAYER_FIELDS.district]), city: str(f.properties[LAYER_FIELDS.city]), region: str(f.properties[LAYER_FIELDS.region]), amenity_count: amenityTotal(f) }));

  return {
    count: result.count,
    activeFilters: activeFilterSummary(filters),
    totalPopulation: Math.round(totalPopulation),
    avgPopulation: populations.length ? Math.round(totalPopulation / populations.length) : null,
    maxPopulation: populations.length ? Math.max(...populations) : null,
    minPopulation: populations.length ? Math.min(...populations) : null,
    totalAreaSqKm: Number(areas.reduce((a, b) => a + b, 0).toFixed(1)),
    avgInvestmentScore: investments.length ? Number((investments.reduce((a, b) => a + b, 0) / investments.length).toFixed(2)) : null,
    regionWithMostDistricts: topRegion ? { region: topRegion[0], districts: topRegion[1].count, population: Math.round(topRegion[1].population) } : null,
    topDistrictsByPopulation: topPopDistricts,
    topDistrictsByInvestment: topInvestment,
    topDistrictsByAmenities: topAmenities,
    where: result.where,
    sourceQueryUrl: result.sourceQueryUrl,
  };
}

function makeChart(kind: ChartKind, title: string, categories: string[], values: number[], valueLabel: string, result: QueryResult, filters: LayerFilters, extra = ""): ChartPayload {
  return {
    kind, title, categories, values, valueLabel,
    note: `Source: ${result.count} district record${result.count === 1 ? "" : "s"} from the published SaudiArabia ArcGIS layer. Active filters: ${activeFilterSummary(filters)}.${extra ? ` ${extra}` : ""}`,
    emptyMessage: result.count === 0 ? "No districts matched the active filters, so no chart was produced." : undefined,
  };
}

function labelDistrict(f: DistrictFeature): string {
  return str(f.properties[LAYER_FIELDS.district]) ?? `District ${f.properties.OBJECTID ?? f.properties.objectid ?? "?"}`;
}

export function buildChart(kind: ChartKind, result: QueryResult, filters: LayerFilters, topLimit = 10): ChartPayload {
  const features = result.features;

  if (kind === "districtsByRegion" || kind === "populationByRegion") {
    const byRegion = new Map<string, { count: number; pop: number }>();
    for (const f of features) {
      const r = str(f.properties[LAYER_FIELDS.region]) ?? "Unknown";
      const cur = byRegion.get(r) ?? { count: 0, pop: 0 };
      cur.count += 1; cur.pop += n(f.properties[LAYER_FIELDS.population]) ?? 0;
      byRegion.set(r, cur);
    }
    const entries = [...byRegion.entries()].sort((a, b) => (kind === "populationByRegion" ? b[1].pop - a[1].pop : b[1].count - a[1].count));
    return makeChart(kind,
      kind === "populationByRegion" ? "Population by region" : "District count by region",
      entries.map(([r]) => r),
      entries.map(([, v]) => kind === "populationByRegion" ? Math.round(v.pop) : v.count),
      kind === "populationByRegion" ? "Population" : "Districts",
      result, filters);
  }

  if (kind === "populationByDistrict" || kind === "investmentByDistrict") {
    const field = kind === "populationByDistrict" ? LAYER_FIELDS.population : LAYER_FIELDS.investmentScore;
    const items = topN(features.filter((f) => n(f.properties[field]) !== null), (f) => n(f.properties[field])!, topLimit);
    return makeChart(kind,
      kind === "populationByDistrict" ? `Top ${topLimit} districts by population` : `Top ${topLimit} districts by investment score`,
      items.map(labelDistrict),
      items.map((f) => Number(n(f.properties[field])!.toFixed(2))),
      kind === "populationByDistrict" ? "Population" : "Investment score",
      result, filters, `Showing top ${topLimit} districts from the current filter.`);
  }

  if (kind === "serviceLevel" || kind === "districtClass" || kind === "landUse") {
    const field = kind === "serviceLevel" ? LAYER_FIELDS.serviceLevel : kind === "districtClass" ? LAYER_FIELDS.districtClass : LAYER_FIELDS.landUseZone;
    const label = kind === "serviceLevel" ? "Service level" : kind === "districtClass" ? "District class" : "Land use zone";
    const counts = new Map<string, number>();
    for (const f of features) {
      const v = f.properties[field];
      const key = v === null || v === undefined ? "Unknown" : String(v);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const entries = [...counts.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
    return makeChart(kind, `Districts by ${label.toLowerCase()}`, entries.map(([k]) => `${label} ${k}`), entries.map(([, v]) => v), "Districts", result, filters);
  }

  // amenitiesByDistrict
  const amenityKeys: Array<[keyof DistrictFeature["properties"], string]> = [
    ["n_fastfood", "Fast food"], ["n_restaura", "Restaurants"], ["n_cafes", "Cafes"],
    ["n_schools", "Schools"], ["n_universi", "Universities"], ["n_hotels", "Hotels"],
    ["n_company", "Companies"], ["supermark", "Supermarkets"],
  ];
  const items = topN(features, amenityTotal, topLimit);
  return makeChart(kind, `Top ${topLimit} districts by amenity count`,
    items.map(labelDistrict),
    items.map((f) => amenityTotal(f)),
    "Amenity count", result, filters, "Amenities summed: fast food, restaurants, cafes, schools, universities, hotels, companies, supermarkets.");
}

export const CHART_KINDS: { kind: ChartKind; label: string }[] = [
  { kind: "districtsByRegion", label: "Districts by region" },
  { kind: "populationByRegion", label: "Population by region" },
  { kind: "populationByDistrict", label: "Top districts by population" },
  { kind: "investmentByDistrict", label: "Top districts by investment score" },
  { kind: "serviceLevel", label: "Districts by service level" },
  { kind: "districtClass", label: "Districts by class" },
  { kind: "landUse", label: "Districts by land use zone" },
  { kind: "amenitiesByDistrict", label: "Top districts by amenities" },
];
