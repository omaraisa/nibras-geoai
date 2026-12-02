import type { LayerFieldMap } from "./config";

export type BoundingExtent = {
  xmin: number;
  ymin: number;
  xmax: number;
  ymax: number;
  spatialReference?: { wkid: number };
};

export type DistrictAttributes = {
  OBJECTID?: number;
  objectid?: number;
  a09_name: string | null; // district
  a08_name: string | null; // city/governorate
  a07_name: string | null;
  a01_name: string | null; // region
  area_sqkm: number | null;
  populati_1: number | null;
  district_class: number | null;
  land_use_zone: number | null;
  service_level: number | null;
  investment_score: number | null;
  n_fastfood: number | null;
  n_restaura: number | null;
  n_hotels: number | null;
  n_schools: number | null;
  n_universi: number | null;
  n_company: number | null;
  n_leisure: number | null;
  n_grocery: number | null;
  n_cafes: number | null;
  n_bekeries: number | null;
  supermark: number | null;
  clothing: number | null;
  purchasing: number | null;
  spending_c: number | null;
  [key: string]: string | number | null | undefined;
};

export type LayerContext = {
  layerName: string;
  fields: Array<{ name: string; alias: string; type: string }>;
  fieldMap: LayerFieldMap;
  distinctRegions: string[];
  distinctCities: string[];
};

export type DistrictFeature = {
  type: "Feature";
  geometry: { type: "Polygon" | "MultiPolygon"; coordinates: unknown } | null;
  properties: DistrictAttributes;
};

// Backward-compatible alias used in some modules during migration.
export type EarthquakeFeature = DistrictFeature;

export type QueryResult = {
  where: string;
  count: number;
  features: DistrictFeature[];
  extent: BoundingExtent | null;
  sourceQueryUrl: string;
};

export type ChartKind =
  | "districtsByRegion"
  | "populationByRegion"
  | "populationByDistrict"
  | "investmentByDistrict"
  | "serviceLevel"
  | "districtClass"
  | "landUse"
  | "amenitiesByDistrict";

export type ChartPayload = {
  kind: ChartKind;
  title: string;
  categories: string[];
  values: number[];
  valueLabel: string;
  note: string;
  emptyMessage?: string;
};

export type MapAction =
  | { type: "zoomToAll" }
  | { type: "zoomToResults" }
  | { type: "zoomToDistrict"; name: string }
  | { type: "setFilters"; filters: Partial<LayerFilters> }
  | { type: "clearFilters" }
  | { type: "setLayerVisibility"; layer: "districts" | "regions"; visible: boolean }
  | { type: "setBasemap"; basemap: BasemapId };

export type BasemapId = "streets" | "satellite" | "topographic" | "dark-gray";

export type LayerFilters = {
  regionName: string | null;
  cityName: string | null;
  districtContains: string | null;
  districtNames: string[] | null;
  minPopulation: number | null;
  maxPopulation: number | null;
  minAreaSqKm: number | null;
  maxAreaSqKm: number | null;
  minInvestmentScore: number | null;
  serviceLevel: number | null;
  districtClass: number | null;
  landUseZone: number | null;
};

export type ChatResponse = {
  reply: string;
  interpretation: string;
  actions: MapAction[];
  filters: LayerFilters;
  chart: ChartPayload | null;
  facts: Record<string, unknown> | null;
  error?: string;
};
