import { randomUUID } from "node:crypto";
import { buildFacts, buildChart } from "./analytics";
import { validateActions } from "./actions";
import { DEFAULT_FILTERS, parseFilters } from "./filters";
import { generateAnswer, interpretMessage, type ChatIntent } from "./gemini";
import { logAiEvent } from "./server/ai-logger";
import { getLayerContext, queryDistricts } from "./server/arcgis";
import type { ChatResponse, MapAction } from "./types";

const NO_DATA_REPLY = "I could not interpret that request safely. Try asking about Saudi districts, population, regions, filters, layers, basemaps, or charts.";

function extractTopLimit(message: string, fallback = 10): number {
  const match = /\btop\s+(\d+)\b/i.exec(message);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed >= 1 ? Math.min(25, parsed) : fallback;
}

export async function handleChat(message: string, incomingFilters: unknown): Promise<ChatResponse> {
  const startedAt = Date.now();
  const requestId = randomUUID().slice(0, 8);
  const initialFilters = parseFilters(incomingFilters ?? {});
  let filters = initialFilters;
  let interpretation = "Request interpreted.";
  let actions: MapAction[] = [];
  let facts: Record<string, unknown> | null = null;
  let chart: ChatResponse["chart"] = null;
  let intent: ChatIntent | null = null;

  try {
    const layerContext = await getLayerContext();
    const fieldMap = layerContext?.fieldMap;
    intent = await interpretMessage(message, filters, layerContext);
    interpretation = intent.interpretation;
    actions = validateActions(intent.actions);

    for (const action of actions) {
      if (action.type === "setFilters") filters = parseFilters({ ...action.filters, districtNames: null }, filters);
      if (action.type === "clearFilters") filters = { ...DEFAULT_FILTERS };
    }

    if (intent.cannotAnswerReason) {
      const reply = `I can't answer that from this layer: ${intent.cannotAnswerReason} This is a demo, not an official government service.`;
      await logAiEvent("chat_turn", {
        requestId, message, incomingFilters: initialFilters, intent, actions, filters, reply, durationMs: Date.now() - startedAt,
      });
      return { reply, interpretation, actions, filters, chart: null, facts: null };
    }

    const isTopTenQuery =
      intent.dataNeed === "topDistricts" ||
      intent.chartKind === "populationByDistrict" ||
      intent.chartKind === "investmentByDistrict" ||
      intent.chartKind === "amenitiesByDistrict";

    if (isTopTenQuery && filters.districtNames?.length) {
      filters = parseFilters({ districtNames: null }, filters);
    }

    const topLimit = extractTopLimit(message, 10);
    const needsData = intent.dataNeed !== "none" || intent.chartKind !== null;
    if (needsData) {
      const result = await queryDistricts(filters, fieldMap);
      facts = buildFacts(result, filters, topLimit, fieldMap);
      if (intent.chartKind) chart = buildChart(intent.chartKind, result, filters, topLimit, fieldMap);

      if (isTopTenQuery && result.features.length > 0) {
        const useAmenities = intent.chartKind === "amenitiesByDistrict" || /amenit/i.test(message);
        const useInvestment = !useAmenities && (intent.chartKind === "investmentByDistrict" || /invest/i.test(message));
        const key = useAmenities ? "topDistrictsByAmenities" : useInvestment ? "topDistrictsByInvestment" : "topDistrictsByPopulation";
        const topList = (facts[key] as Array<{ district: string | null }> | undefined) ?? [];
        const topNames = topList.map((d) => d.district).filter((name): name is string => Boolean(name && name.trim()));
        if (topNames.length > 0) {
          filters = parseFilters({ districtNames: topNames }, filters);
          if (!actions.some((a) => a.type === "zoomToResults")) {
            actions = [...actions, { type: "zoomToResults" }];
          }
        }
      }
    }

    const reply = await generateAnswer(message, facts ?? {}, intent, filters);
    await logAiEvent("chat_turn", {
      requestId, message, incomingFilters: initialFilters, intent, actions, filters, facts, chart, reply, durationMs: Date.now() - startedAt,
    });
    return { reply, interpretation, actions, filters, chart, facts };
  } catch (error) {
    const detail = error instanceof Error ? error.message : "unknown error";
    await logAiEvent("chat_turn", {
      requestId, message, incomingFilters: initialFilters, intent, actions, filters, facts, chart, reply: NO_DATA_REPLY, error: detail, durationMs: Date.now() - startedAt,
    });
    return { reply: NO_DATA_REPLY, interpretation, actions: [], filters, chart: null, facts: null, error: detail };
  }
}
