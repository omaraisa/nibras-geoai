"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import esriConfig from "@arcgis/core/config";
import Basemap from "@arcgis/core/Basemap";
import Extent from "@arcgis/core/geometry/Extent";
import FeatureLayer from "@arcgis/core/layers/FeatureLayer";
import Map from "@arcgis/core/Map";
import MapView from "@arcgis/core/views/MapView";
import { DEFAULT_EXTENT, SUPPORTED_BASEMAPS } from "@/lib/config";
import { buildWhereClause } from "@/lib/filters";
import type { BasemapId, BoundingExtent, LayerFilters } from "@/lib/types";

esriConfig.assetsPath = "/arcgis-assets";

export type MapHandle = {
  zoomToExtent: (extent: BoundingExtent) => Promise<void>;
  zoomToDistrict: (name: string) => Promise<boolean>;
  reset: () => void;
};

type Props = {
  filters: LayerFilters;
  districtsVisible: boolean;
  regionsVisible: boolean;
  basemap: BasemapId;
  onStatus: (status: "loading" | "ready" | "error", message?: string) => void;
};

const MapViewComponent = forwardRef<MapHandle, Props>(function MapViewComponent(
  { filters, districtsVisible, regionsVisible, basemap, onStatus },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<MapView | null>(null);
  const mapRef = useRef<Map | null>(null);
  const districtsRef = useRef<FeatureLayer | null>(null);
  const regionsRef = useRef<FeatureLayer | null>(null);
  const onStatusRef = useRef(onStatus);
  const filtersRef = useRef(filters);
  onStatusRef.current = onStatus;
  filtersRef.current = filters;

  useEffect(() => {
    if (!containerRef.current) return;
    let destroyed = false;

    const proxyBase = `${window.location.origin}/api/arcgis/FeatureServer`;
    const regions = new FeatureLayer({
      url: `${proxyBase}/2`,
      title: "Saudi Regions",
      visible: regionsVisible,
      opacity: 0.3,
      outFields: ["region_arabicname", "region_englishname", "ksa_population_pop2022", "region_area"],
      popupTemplate: {
        title: "{region_englishname}",
        content: [{ type: "fields", fieldInfos: [{ fieldName: "region_arabicname", label: "Arabic name" }, { fieldName: "ksa_population_pop2022", label: "Population (2022)", format: { digitSeparator: true, places: 0 } }] }],
      },
      renderer: { type: "simple", symbol: { type: "simple-fill", color: [30, 64, 110, 0.05], outline: { color: [30, 64, 110, 0.55], width: 1.2 } } } as any,
    });
    regionsRef.current = regions;

    const districts = new FeatureLayer({
      url: `${proxyBase}/1`,
      title: "Saudi Districts",
      visible: districtsVisible,
      definitionExpression: buildWhereClause(filtersRef.current),
      outFields: ["a09_name", "a08_name", "a01_name", "populati_1", "area_sqkm", "district_class", "service_level", "investment_score", "land_use_zone"],
      popupTemplate: {
        title: "{a09_name}",
        content: [{
          type: "fields",
          fieldInfos: [
            { fieldName: "a08_name", label: "City" },
            { fieldName: "a01_name", label: "Region" },
            { fieldName: "populati_1", label: "Population", format: { digitSeparator: true, places: 0 } },
            { fieldName: "area_sqkm", label: "Area (km²)", format: { digitSeparator: true, places: 1 } },
            { fieldName: "district_class", label: "District class" },
            { fieldName: "service_level", label: "Service level" },
            { fieldName: "land_use_zone", label: "Land use zone" },
            { fieldName: "investment_score", label: "Investment score" },
          ],
        }],
      },
      renderer: { type: "simple", symbol: { type: "simple-fill", color: [14, 122, 122, 0.18], outline: { color: [14, 122, 122, 0.75], width: 0.7 } } } as any,
    });
    districtsRef.current = districts;

    const map = new Map({ basemap: Basemap.fromId("topo"), layers: [regions, districts] });
    mapRef.current = map;
    const view = new MapView({ container: containerRef.current, map, extent: new Extent({ ...DEFAULT_EXTENT }), constraints: { minZoom: 4, maxZoom: 16 } });
    viewRef.current = view;

    onStatusRef.current("loading", "Loading Saudi districts…");
    view.when(() => { if (!destroyed) onStatusRef.current("ready"); }, (e: unknown) => { if (!destroyed) onStatusRef.current("error", `Map failed to load: ${String(e)}`); });
    districts.when(() => undefined, (e: unknown) => { if (!destroyed) onStatusRef.current("error", `District layer failed to load: ${String(e)}`); });

    return () => { destroyed = true; view.destroy(); };
  }, []);

  useEffect(() => { if (districtsRef.current) districtsRef.current.definitionExpression = buildWhereClause(filters); }, [filters]);
  useEffect(() => { if (districtsRef.current) districtsRef.current.visible = districtsVisible; }, [districtsVisible]);
  useEffect(() => { if (regionsRef.current) regionsRef.current.visible = regionsVisible; }, [regionsVisible]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const option = SUPPORTED_BASEMAPS.find((b) => b.id === basemap) ?? SUPPORTED_BASEMAPS[0];
    map.basemap = Basemap.fromId(option.esriId);
  }, [basemap]);

  useImperativeHandle(ref, () => ({
    async zoomToExtent(extent: BoundingExtent) {
      const view = viewRef.current;
      if (!view) return;
      await view.goTo(new Extent({ xmin: extent.xmin, ymin: extent.ymin, xmax: extent.xmax, ymax: extent.ymax, spatialReference: { wkid: 4326 } }).expand(1.2), { duration: 700 });
    },
    async zoomToDistrict(name: string) {
      const view = viewRef.current;
      const layer = districtsRef.current;
      if (!view || !layer) return false;
      const safe = name.replace(/'/g, "''");
      const q = layer.createQuery();
      q.where = `UPPER(a09_name) LIKE UPPER('%${safe}%')`;
      q.returnGeometry = true;
      q.outFields = ["a09_name"];
      q.num = 1;
      const res = await layer.queryFeatures(q);
      const feature = res.features[0];
      if (!feature) return false;
      await view.goTo(feature.geometry, { duration: 700 });
      view.openPopup({ features: [feature] });
      return true;
    },
    reset() {
      const view = viewRef.current;
      if (view) {
        view.closePopup();
        void view.goTo(new Extent({ ...DEFAULT_EXTENT, spatialReference: { wkid: 4326 } }), { duration: 700 });
      }
    },
  }));

  return <div ref={containerRef} className="esri-map" aria-label="Map of Saudi districts and regions" />;
});

export default MapViewComponent;
