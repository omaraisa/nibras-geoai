"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import ChartPanel from "./ChartPanel";
import ChatPanel from "./ChatPanel";
import LayersPanel from "./LayersPanel";
import type { MapHandle } from "./MapView";
import { APP_TITLE } from "@/lib/config";
import { DEFAULT_FILTERS, filtersToSearchParams, parseFilters } from "@/lib/filters";
import type { BasemapId, ChartPayload, ChatResponse, LayerFilters, MapAction, QueryResult } from "@/lib/types";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="map-message"><div className="card">Loading map…</div></div>,
});

async function query(params: URLSearchParams): Promise<QueryResult> {
  const response = await fetch(`/api/query?${params.toString()}`, { cache: "no-store" });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error ?? "ArcGIS query failed.");
  return payload as QueryResult;
}

export default function NibrasApp() {
  const mapRef = useRef<MapHandle | null>(null);
  const [activePane, setActivePane] = useState<"chat" | "layers">("chat");
  const [filters, setFilters] = useState<LayerFilters>(DEFAULT_FILTERS);
  const [districtsVisible, setDistrictsVisible] = useState(true);
  const [regionsVisible, setRegionsVisible] = useState(true);
  const [basemap, setBasemap] = useState<BasemapId>("topographic");
  const [chart, setChart] = useState<ChartPayload | null>(null);
  const [chartOpen, setChartOpen] = useState(false);
  const [mapStatus, setMapStatus] = useState<"loading" | "ready" | "error">("loading");
  const [mapMessage, setMapMessage] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/query?${filtersToSearchParams(filters).toString()}`, { cache: "no-store", signal: controller.signal })
      .then(async (r) => { const p = await r.json(); if (!r.ok) throw new Error(p.error); setCount(p.count as number); })
      .catch(() => { if (!controller.signal.aborted) setCount(null); });
    return () => controller.abort();
  }, [filters]);

  const applyActions = useCallback(async (actions: MapAction[], responseFilters: LayerFilters) => {
    setFilters(responseFilters);
    for (const action of actions) {
      try {
        switch (action.type) {
          case "setFilters": setFilters(parseFilters(action.filters, responseFilters)); break;
          case "clearFilters": setFilters({ ...DEFAULT_FILTERS }); mapRef.current?.reset(); break;
          case "setLayerVisibility":
            if (action.layer === "districts") setDistrictsVisible(action.visible);
            if (action.layer === "regions") setRegionsVisible(action.visible);
            break;
          case "setBasemap": setBasemap(action.basemap); break;
          case "zoomToAll": {
            const result = await query(filtersToSearchParams(DEFAULT_FILTERS));
            if (result.extent) await mapRef.current?.zoomToExtent(result.extent);
            else mapRef.current?.reset();
            break;
          }
          case "zoomToResults": {
            const result = await query(filtersToSearchParams(responseFilters));
            if (result.extent) await mapRef.current?.zoomToExtent(result.extent);
            break;
          }
          case "zoomToDistrict":
            await mapRef.current?.zoomToDistrict(action.name);
            break;
        }
      } catch (error) {
        setMapMessage(error instanceof Error ? error.message : "A map action could not be completed.");
      }
    }
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
    mapRef.current?.reset();
  }, []);

  function handleChatResponse(response: ChatResponse) {
    if (response.chart) { setChart(response.chart); setChartOpen(true); }
    void applyActions(response.actions, response.filters);
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="app-title">{APP_TITLE}</h1>
          <p className="app-subtitle">Saudi districts (أحياء) · hosted ArcGIS layer · demo</p>
        </div>
        <div className="header-actions">
          <span className="status-pill">{count === null ? "—" : `${count} districts`}</span>
          <button type="button" className="button small" onClick={clearFilters}>Clear filter</button>
          <button type="button" className="button small" onClick={() => mapRef.current?.reset()}>Reset view</button>
        </div>
      </header>

      <main className="workspace">
        <div className="map-region">
          <MapView
            ref={mapRef}
            filters={filters}
            districtsVisible={districtsVisible}
            regionsVisible={regionsVisible}
            basemap={basemap}
            onStatus={(status, message) => { setMapStatus(status); setMapMessage(message ?? null); }}
          />
          {(mapStatus === "loading" || mapStatus === "error") && (
            <div className="map-message" role={mapStatus === "error" ? "alert" : "status"}>
              <div className="card">
                <strong>{mapStatus === "error" ? "Map unavailable" : "Loading map…"}</strong>
                <p className="hint">{mapMessage ?? "Connecting to ArcGIS layers."}</p>
              </div>
            </div>
          )}
        </div>

        <aside className="sidebar" aria-label="Sidebar">
          <div className="pane-toggle" role="tablist" aria-label="Sidebar pane">
            <button type="button" role="tab" aria-selected={activePane === "chat"} className={activePane === "chat" ? "active" : ""} onClick={() => setActivePane("chat")}>Chatbot</button>
            <button type="button" role="tab" aria-selected={activePane === "layers"} className={activePane === "layers" ? "active" : ""} onClick={() => setActivePane("layers")}>Layers</button>
          </div>

          {activePane === "chat" ? (
            <ChatPanel filters={filters} onResponse={handleChatResponse} />
          ) : (
            <LayersPanel
              filters={filters}
              districtsVisible={districtsVisible}
              regionsVisible={regionsVisible}
              basemap={basemap}
              mapStatus={mapStatus}
              onDistrictsVisible={setDistrictsVisible}
              onRegionsVisible={setRegionsVisible}
              onBasemapChange={setBasemap}
              onClearFilters={clearFilters}
            />
          )}
        </aside>
      </main>

      <ChartPanel chart={chart} open={chartOpen} onToggle={() => setChartOpen((o) => !o)} />
    </div>
  );
}
