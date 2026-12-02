"use client";

import { SUPPORTED_BASEMAPS } from "@/lib/config";
import { activeFilterSummary } from "@/lib/filters";
import type { BasemapId, LayerFilters } from "@/lib/types";

type Props = {
  filters: LayerFilters;
  districtsVisible: boolean;
  regionsVisible: boolean;
  basemap: BasemapId;
  mapStatus: "loading" | "ready" | "error";
  onDistrictsVisible: (v: boolean) => void;
  onRegionsVisible: (v: boolean) => void;
  onBasemapChange: (b: BasemapId) => void;
  onClearFilters: () => void;
};

export default function LayersPanel({ filters, districtsVisible, regionsVisible, basemap, mapStatus, onDistrictsVisible, onRegionsVisible, onBasemapChange, onClearFilters }: Props) {
  return (
    <div className="pane-body">
      <div className="panel-block">
        <div className="panel-heading">
          <h2>Layers</h2>
          <span className={`status-pill ${mapStatus === "error" ? "error" : ""}`}>{mapStatus === "ready" ? "Ready" : mapStatus === "loading" ? "Loading" : "Error"}</span>
        </div>

        <label className="layer-row">
          <input type="checkbox" checked={districtsVisible} onChange={(e) => onDistrictsVisible(e.target.checked)} />
          <span><strong>Districts (أحياء)</strong><small>SaudiArabia FeatureServer/1</small></span>
        </label>

        <label className="layer-row">
          <input type="checkbox" checked={regionsVisible} onChange={(e) => onRegionsVisible(e.target.checked)} />
          <span><strong>Regions (مناطق)</strong><small>SaudiArabia FeatureServer/2</small></span>
        </label>
      </div>

      <div className="panel-block">
        <label className="field" htmlFor="basemap-select">Basemap
          <select id="basemap-select" value={basemap} onChange={(e) => onBasemapChange(e.target.value as BasemapId)}>
            {SUPPORTED_BASEMAPS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </label>
      </div>

      <div className="panel-block">
        <div className="panel-heading"><h3>Active filters</h3><button type="button" className="button small" onClick={onClearFilters}>Clear</button></div>
        <p className="hint">{activeFilterSummary(filters)}</p>
      </div>

      <p className="hint disclaimer">Demo only. District data is from the hosted SaudiArabia ArcGIS service; not an official government product.</p>
    </div>
  );
}
