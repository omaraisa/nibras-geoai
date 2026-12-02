export const APP_TITLE = "Nibras | Saudi Districts Explorer";

export const DEFAULT_EXTENT = {
  xmin: 46.3,
  ymin: 24.3,
  xmax: 47.35,
  ymax: 25.2,
  spatialReference: { wkid: 4326 },
};

export const SUPPORTED_BASEMAPS = [
  { id: "streets", label: "Streets", esriId: "streets" },
  { id: "satellite", label: "Satellite", esriId: "satellite" },
  { id: "topographic", label: "Topographic", esriId: "topo" },
  { id: "dark-gray", label: "Dark Gray", esriId: "dark-gray-vector" },
] as const;

export const DISTRICTS_LAYER_URL =
  process.env.NEXT_PUBLIC_DISTRICTS_LAYER_URL ??
  "https://eng-pc:6443/arcgis/rest/services/Hosted/SaudiArabia/FeatureServer/1";

export const REGIONS_LAYER_URL =
  process.env.NEXT_PUBLIC_REGIONS_LAYER_URL ??
  "https://eng-pc:6443/arcgis/rest/services/Hosted/SaudiArabia/FeatureServer/2";

export const CITIES_LAYER_URL =
  process.env.NEXT_PUBLIC_CITIES_LAYER_URL ??
  "https://eng-pc:6443/arcgis/rest/services/Hosted/SaudiArabia/FeatureServer/0";

export const LAYER_FIELDS = {
  district: process.env.NEXT_PUBLIC_FIELD_DISTRICT ?? "a09_name",
  city: process.env.NEXT_PUBLIC_FIELD_CITY ?? "a08_name",
  region: process.env.NEXT_PUBLIC_FIELD_REGION ?? "a01_name",
  population: process.env.NEXT_PUBLIC_FIELD_POPULATION ?? "populati_1",
  areaSqKm: process.env.NEXT_PUBLIC_FIELD_AREA ?? "area_sqkm",
  districtClass: process.env.NEXT_PUBLIC_FIELD_DISTRICT_CLASS ?? "district_class",
  landUseZone: process.env.NEXT_PUBLIC_FIELD_LAND_USE ?? "land_use_zone",
  serviceLevel: process.env.NEXT_PUBLIC_FIELD_SERVICE_LEVEL ?? "service_level",
  investmentScore: process.env.NEXT_PUBLIC_FIELD_INVESTMENT ?? "investment_score",
} as const;

// Backward-compatible name used by older modules.
export function getLayerUrl(): string {
  return DISTRICTS_LAYER_URL.replace(/\/$/, "");
}

export function getDateRange(): { start: string; end: string } {
  return { start: "", end: "" };
}

export function isBasemapId(value: string): value is (typeof SUPPORTED_BASEMAPS)[number]["id"] {
  return SUPPORTED_BASEMAPS.some((b) => b.id === value);
}
