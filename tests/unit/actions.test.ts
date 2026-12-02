import { describe, expect, it } from "vitest";
import { validateActions } from "@/lib/actions";

describe("map action validation", () => {
  it("accepts only allowlisted actions", () => {
    const actions = validateActions([
      { type: "setBasemap", basemap: "satellite" },
      { type: "setLayerVisibility", layer: "districts", visible: false },
      { type: "setFilters", filters: { minPopulation: 1000 } },
      { type: "zoomToResults" },
      { type: "zoomToDistrict", name: "Al Olaya" },
      { type: "clearFilters" },
    ]);
    expect(actions).toHaveLength(6);
  });

  it("rejects arbitrary basemaps, unknown actions, and invalid filters", () => {
    expect(() => validateActions([{ type: "setBasemap", basemap: "http://evil" }])).toThrow();
    expect(() => validateActions([{ type: "runCode", code: "fetch('/secret')" }])).toThrow();
    expect(() => validateActions([{ type: "setFilters", filters: { minPopulation: -5 } }])).toThrow();
  });
});
