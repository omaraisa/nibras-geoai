import { describe, expect, it } from "vitest";
import { buildWhereClause, parseFilters, filtersFromSearchParams, DEFAULT_FILTERS } from "@/lib/filters";

describe("filter validation", () => {
  it("builds validated district clauses", () => {
    const where = buildWhereClause(parseFilters({ regionName: "Mintaqat al-Riyad", minPopulation: 10000, districtContains: "Olaya" }, DEFAULT_FILTERS));
    expect(where).toContain("a01_name = 'Mintaqat al-Riyad'");
    expect(where).toContain("populati_1 >= 10000");
    expect(where).toContain("UPPER(a09_name) LIKE '%OLAYA%'");
  });

  it("rejects impossible ranges", () => {
    expect(() => parseFilters({ minPopulation: 100, maxPopulation: 10 }, DEFAULT_FILTERS)).toThrow();
  });

  it("strips SQL metacharacters from text", () => {
    const parsed = parseFilters({ districtContains: "Olaya' OR 1=1 --" }, DEFAULT_FILTERS);
    const where = buildWhereClause(parsed);
    expect(where).toContain("UPPER(a09_name) LIKE '%OLAYA OR 1=1 --%'");
    expect(where).not.toContain("Olaya'");
  });

  it("parses query-string filters", () => {
    const params = new URLSearchParams("minPopulation=5000&regionName=Mintaqat+al-Riyad");
    const parsed = filtersFromSearchParams(params);
    expect(parsed.minPopulation).toBe(5000);
    expect(parsed.regionName).toBe("Mintaqat al-Riyad");
  });
});
