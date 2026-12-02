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

export type LayerFieldMap = {
  district: string;
  city: string;
  region: string;
  population: string;
  areaSqKm: string;
  districtClass: string;
  landUseZone: string;
  serviceLevel: string;
  investmentScore: string;
  amenityFields: string[];
};

export const LAYER_FIELDS: LayerFieldMap = {
  district: process.env.NEXT_PUBLIC_FIELD_DISTRICT ?? "a09_name",
  city: process.env.NEXT_PUBLIC_FIELD_CITY ?? "a08_name",
  region: process.env.NEXT_PUBLIC_FIELD_REGION ?? "a01_name",
  population: process.env.NEXT_PUBLIC_FIELD_POPULATION ?? "populati_1",
  areaSqKm: process.env.NEXT_PUBLIC_FIELD_AREA ?? "area_sqkm",
  districtClass: process.env.NEXT_PUBLIC_FIELD_DISTRICT_CLASS ?? "district_class",
  landUseZone: process.env.NEXT_PUBLIC_FIELD_LAND_USE ?? "land_use_zone",
  serviceLevel: process.env.NEXT_PUBLIC_FIELD_SERVICE_LEVEL ?? "service_level",
  investmentScore: process.env.NEXT_PUBLIC_FIELD_INVESTMENT ?? "investment_score",
  amenityFields: [
    "fast_food_count", "restaurant_count", "cafe_count", "school_count",
    "university_count", "hotel_count", "company_count", "supermarket_count",
    "n_fastfood", "n_restaura", "n_cafes", "n_schools",
    "n_universi", "n_hotels", "n_company", "supermark",
  ],
};

export function resolveLayerFields(
  fields: Array<{ name: string; alias?: string | null; type?: string | null }> = [],
  displayField?: string | null,
): LayerFieldMap {
  if (!fields.length) return LAYER_FIELDS;
  const pick = (patterns: RegExp[], fallback: string): string => {
    for (const re of patterns) {
      const hit = fields.find((f) => re.test(f.name) || (f.alias ? re.test(f.alias) : false));
      if (hit) return hit.name;
    }
    return fallback;
  };
  const amenityFields = fields
    .filter((f) => /_count$|^n_[a-z]+$|^supermark|^clothing/i.test(f.name) && !/oid|string/i.test(f.type ?? ""))
    .map((f) => f.name);

  return {
    district: pick([/^district_name$/i, /^a09_name$/i, /district.*name/i], displayField || LAYER_FIELDS.district),
    city: pick([/^city_name$/i, /^a08_name$/i, /city.*name/i], LAYER_FIELDS.city),
    region: pick([/^region_name$/i, /^a01_name$/i, /region.*name/i], LAYER_FIELDS.region),
    population: pick([/^population$/i, /^populati_1$/i, /^populat/i], LAYER_FIELDS.population),
    areaSqKm: pick([/^area_sqkm$/i, /area.*sqkm|area.*km/i], LAYER_FIELDS.areaSqKm),
    districtClass: pick([/^district_class$/i, /district.*class/i], LAYER_FIELDS.districtClass),
    landUseZone: pick([/^land_use_zone$/i, /land.*use/i], LAYER_FIELDS.landUseZone),
    serviceLevel: pick([/^service_level$/i, /service.*level/i], LAYER_FIELDS.serviceLevel),
    investmentScore: pick([/^investment_score$/i, /investment/i], LAYER_FIELDS.investmentScore),
    amenityFields: amenityFields.length ? amenityFields : LAYER_FIELDS.amenityFields,
  };
}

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
