import { z } from "zod";
import { partialLayerFilterSchema } from "./filters";
import type { MapAction } from "./types";

const chartKindSchema = z.enum([
  "districtsByRegion",
  "populationByRegion",
  "populationByDistrict",
  "investmentByDistrict",
  "serviceLevel",
  "districtClass",
  "landUse",
  "amenitiesByDistrict",
]);

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("zoomToAll") }),
  z.object({ type: z.literal("zoomToResults") }),
  z.object({ type: z.literal("zoomToDistrict"), name: z.string().min(1).max(120) }),
  z.object({ type: z.literal("setFilters"), filters: partialLayerFilterSchema }),
  z.object({ type: z.literal("clearFilters") }),
  z.object({ type: z.literal("setLayerVisibility"), layer: z.enum(["districts", "regions"]), visible: z.boolean() }),
  z.object({ type: z.literal("setBasemap"), basemap: z.enum(["streets", "satellite", "topographic", "dark-gray"]) }),
]);

export const actionListSchema = z.array(actionSchema).max(8);

export function validateActions(actions: unknown): MapAction[] {
  return actionListSchema.parse(actions ?? []);
}

export { chartKindSchema };
