import type { DistrictFeature, QueryResult } from "@/lib/types";

export const testFilters = {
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

export const sampleFeatures: DistrictFeature[] = [
  { type: "Feature", geometry: null, properties: { a09_name: "Al Olaya", a08_name: "Riyadh", a07_name: "", a01_name: "Mintaqat al-Riyad", area_sqkm: 10, populati_1: 50000, district_class: 1, land_use_zone: 4, service_level: 3, investment_score: 20, n_fastfood: 5, n_restaura: 10, n_hotels: 2, n_schools: 3, n_universi: 1, n_company: 20, n_leisure: 2, n_grocery: 4, n_cafes: 6, n_bekeries: 2, supermark: 3, clothing: 5, purchasing: 100, spending_c: 80 } },
  { type: "Feature", geometry: null, properties: { a09_name: "Al Malqa", a08_name: "Riyadh", a07_name: "", a01_name: "Mintaqat al-Riyad", area_sqkm: 20, populati_1: 30000, district_class: 2, land_use_zone: 3, service_level: 2, investment_score: 15, n_fastfood: 2, n_restaura: 4, n_hotels: 1, n_schools: 2, n_universi: 0, n_company: 8, n_leisure: 1, n_grocery: 2, n_cafes: 3, n_bekeries: 1, supermark: 1, clothing: 2, purchasing: 60, spending_c: 50 } },
  { type: "Feature", geometry: null, properties: { a09_name: "Al Aziziyah", a08_name: "Jeddah", a07_name: "", a01_name: "Makkah al-Mukarramah", area_sqkm: 15, populati_1: 80000, district_class: 1, land_use_zone: 4, service_level: 3, investment_score: 18, n_fastfood: 8, n_restaura: 12, n_hotels: 4, n_schools: 5, n_universi: 0, n_company: 15, n_leisure: 3, n_grocery: 6, n_cafes: 8, n_bekeries: 3, supermark: 4, clothing: 8, purchasing: 90, spending_c: 70 } },
];

export function localResult(features = sampleFeatures): QueryResult {
  return {
    where: "1=1",
    count: features.length,
    features,
    extent: null,
    sourceQueryUrl: "https://example.invalid/query",
  };
}
