import { z } from "zod";
import { actionListSchema } from "./actions";
import { LAYER_FIELDS } from "./config";
import { logAiEvent } from "./server/ai-logger";
import type { LayerContext, LayerFilters } from "./types";

const DATA_NEEDS = ["none", "count", "summary", "topDistricts", "regionSummary", "extent"] as const;
const CHART_KINDS = ["districtsByRegion", "populationByRegion", "populationByDistrict", "investmentByDistrict", "serviceLevel", "districtClass", "landUse", "amenitiesByDistrict"] as const;

const intentSchema = z.object({
  interpretation: z.string().max(400),
  actions: actionListSchema,
  dataNeed: z.enum(DATA_NEEDS),
  chartKind: z.enum(CHART_KINDS).nullable(),
  cannotAnswerReason: z.string().max(300).nullable(),
}).strict();

export type ChatIntent = z.infer<typeof intentSchema>;

const filterProperties = {
  regionName: { type: "string", nullable: true },
  cityName: { type: "string", nullable: true },
  districtContains: { type: "string", nullable: true },
  minPopulation: { type: "number", nullable: true },
  maxPopulation: { type: "number", nullable: true },
  minAreaSqKm: { type: "number", nullable: true },
  maxAreaSqKm: { type: "number", nullable: true },
  minInvestmentScore: { type: "number", nullable: true },
  serviceLevel: { type: "integer", nullable: true },
  districtClass: { type: "integer", nullable: true },
  landUseZone: { type: "integer", nullable: true },
};

const intentResponseSchema = {
  type: "object",
  properties: {
    interpretation: { type: "string" },
    actions: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["zoomToAll", "zoomToResults", "zoomToDistrict", "setFilters", "clearFilters", "setLayerVisibility", "setBasemap"] },
          name: { type: "string" },
          layer: { type: "string", enum: ["districts", "regions"] },
          visible: { type: "boolean" },
          basemap: { type: "string", enum: ["streets", "satellite", "topographic", "dark-gray"] },
          filters: { type: "object", properties: filterProperties },
        },
        required: ["type"],
      },
    },
    dataNeed: { type: "string", enum: [...DATA_NEEDS] },
    chartKind: { type: "string", enum: [...CHART_KINDS], nullable: true },
    cannotAnswerReason: { type: "string", nullable: true },
  },
  required: ["interpretation", "actions", "dataNeed", "chartKind", "cannotAnswerReason"],
};

export function buildIntentSystemPrompt(layerContext?: LayerContext | null): string {
  const fieldSummary = layerContext?.fields.length
    ? layerContext.fields.map((f) => (f.alias && f.alias !== f.name ? `${f.name} (${f.alias})` : f.name)).join(", ")
    : Object.values(LAYER_FIELDS).join(", ");
  const regionsLine = layerContext?.distinctRegions.length
    ? `Distinct region values (${LAYER_FIELDS.region}): ${layerContext.distinctRegions.map((v) => JSON.stringify(v)).join(", ")}.`
    : "";
  const citiesLine = layerContext?.distinctCities.length
    ? `Distinct city values (${LAYER_FIELDS.city}): ${layerContext.distinctCities.map((v) => JSON.stringify(v)).join(", ")}.`
    : "";

  return `You are the intent interpreter for Nibras | Districts Explorer, a demo using a live ArcGIS districts layer (${layerContext?.layerName ?? "Districts"}).
You never answer from general knowledge. Translate the user's message into constrained JSON only.

Configured field mapping: district=${LAYER_FIELDS.district}, city=${LAYER_FIELDS.city}, region=${LAYER_FIELDS.region}, population=${LAYER_FIELDS.population}, areaSqKm=${LAYER_FIELDS.areaSqKm}, districtClass=${LAYER_FIELDS.districtClass}, landUseZone=${LAYER_FIELDS.landUseZone}, serviceLevel=${LAYER_FIELDS.serviceLevel}, investmentScore=${LAYER_FIELDS.investmentScore}.
Live layer fields: ${fieldSummary}.
${regionsLine}
${citiesLine}
Important: When setting regionName or cityName, always use the exact distinct values listed above (never translate or guess another spelling), or omit regionName/cityName when querying the whole layer.

Actions (only these): zoomToAll, zoomToResults, zoomToDistrict(name), setFilters(filters), clearFilters, setLayerVisibility(layer districts|regions, visible), setBasemap(streets|satellite|topographic|dark-gray).
Filter fields: regionName, cityName, districtContains, minPopulation, maxPopulation, minAreaSqKm, maxAreaSqKm, minInvestmentScore, serviceLevel, districtClass, landUseZone. Use districtContains for district name search.
Always include any numeric filter condition mentioned by the user (e.g. "investment score above 80" -> setFilters with minInvestmentScore: 80; "population over 100000" -> minPopulation: 100000). Only include filter fields that the user asked to set.
Note: zoomToResults zooms to the extent of the active filters.
Data needs: none, count, summary, topDistricts, regionSummary, extent.
Chart kinds: districtsByRegion, populationByRegion, populationByDistrict, investmentByDistrict, serviceLevel, districtClass, landUse, amenitiesByDistrict. Set chartKind when user asks for chart/graph/plot/compare visually.
If request is outside layer capability (real-time, private data, predictions, official government decisions), set cannotAnswerReason.
Return only JSON matching schema.`;
}

function redact(value: string): string {
  const key = process.env.GEMINI_API_KEY;
  return key ? value.split(key).join("[redacted]") : value;
}

async function callGemini(payload: Record<string, unknown>, stage: "interpret" | "answer"): Promise<string> {
  const startedAt = Date.now();
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured on the server.");
  const model = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const promptText = Array.isArray(payload.contents)
    ? (payload.contents as Array<{ parts?: Array<{ text?: string }> }>).flatMap((c) => c.parts ?? []).map((p) => p.text ?? "").join("\n")
    : "";
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload), cache: "no-store" });
  } catch (error) {
    const message = `Gemini request could not be completed: ${error instanceof Error ? error.message : "network error"}`;
    await logAiEvent("gemini_call", { stage, model, prompt: promptText, durationMs: Date.now() - startedAt, error: message });
    throw new Error(message);
  }
  const json = await response.json().catch(() => ({}));
  if (!response.ok || json?.error) {
    const message = `Gemini request failed (${response.status}): ${redact(json?.error?.message ?? "unknown error")}`;
    await logAiEvent("gemini_call", { stage, model, status: response.status, prompt: promptText, durationMs: Date.now() - startedAt, error: message });
    throw new Error(message);
  }
  const text = (json?.candidates?.[0]?.content?.parts ?? []).map((p: any) => p?.text ?? "").join("").trim();
  if (!text) {
    const message = `Gemini returned no text (${json?.promptFeedback?.blockReason ?? "empty response"}).`;
    await logAiEvent("gemini_call", { stage, model, status: response.status, prompt: promptText, durationMs: Date.now() - startedAt, error: message });
    throw new Error(message);
  }
  await logAiEvent("gemini_call", { stage, model, status: response.status, prompt: promptText, responseText: text, durationMs: Date.now() - startedAt });
  return text;
}

export async function interpretMessage(message: string, filters: LayerFilters, layerContext?: LayerContext | null): Promise<ChatIntent> {
  const context = `Current filters: ${JSON.stringify(filters)}\nUser message: ${message}`;
  const text = await callGemini({
    systemInstruction: { parts: [{ text: buildIntentSystemPrompt(layerContext) }] },
    contents: [{ role: "user", parts: [{ text: context }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json", responseSchema: intentResponseSchema },
  }, "interpret");
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { throw new Error("Gemini returned malformed JSON for the requested action."); }
  return intentSchema.parse(parsed);
}

export async function generateAnswer(message: string, facts: Record<string, unknown>, intent: ChatIntent, filters: LayerFilters): Promise<string> {
  const system = `You are Nibras assistant. Answer in at most 3 short sentences. Use ONLY supplied facts calculated from live ArcGIS district records. Never invent values. State active filters briefly when relevant. If data is missing, say the layer does not provide it. This is a demo, not an official government service. Do not mention JSON or internal field names.`;
  const prompt = `User message: ${message}\nInterpretation: ${intent.interpretation}\nFacts: ${JSON.stringify(facts)}\nActive filters: ${JSON.stringify(filters)}`;
  return callGemini({
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 300 },
  }, "answer");
}
