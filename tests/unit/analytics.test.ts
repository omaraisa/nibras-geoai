import { describe, expect, it } from "vitest";
import { buildFacts, buildChart } from "@/lib/analytics";
import { localResult, testFilters } from "./fixtures";

describe("analytics from queried district records", () => {
  const result = localResult();

  it("computes facts from real records", () => {
    const facts = buildFacts(result, testFilters);
    expect(facts.count).toBe(3);
    expect(facts.totalPopulation).toBe(160000);
    expect(facts.regionWithMostDistricts).toMatchObject({ region: "Mintaqat al-Riyad", districts: 2 });
  });

  it("population by region chart matches aggregation", () => {
    const chart = buildChart("populationByRegion", result, testFilters);
    expect(chart.categories).toEqual(["Mintaqat al-Riyad", "Makkah al-Mukarramah"]);
    expect(chart.values).toEqual([80000, 80000]);
  });

  it("top districts by population chart is sorted and limited", () => {
    const chart = buildChart("populationByDistrict", result, testFilters);
    expect(chart.categories[0]).toBe("Al Aziziyah");
    expect(chart.values[0]).toBe(80000);
  });

  it("returns an empty chart rather than misleading values", () => {
    const chart = buildChart("districtsByRegion", localResult([]), testFilters);
    expect(chart.categories).toEqual([]);
    expect(chart.emptyMessage).toContain("No districts matched");
  });
});
