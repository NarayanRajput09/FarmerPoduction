import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { ProcurementCentre } from "../../types";

interface CentreMapProps {
  centres: ProcurementCentre[];
  selectedCentreId?: number | null;
  onSelectCentre?: (centre: ProcurementCentre) => void;
  heightClass?: string;
}

function getMarkerColor(status: string): string {
  switch (status) {
    case "OPERATIONAL":
      return "#16a34a";
    case "DELAYED":
      return "#d97706";
    default:
      return "#dc2626";
  }
}

export const CentreMap: React.FC<CentreMapProps> = ({
  centres,
  selectedCentreId,
  onSelectCentre,
  heightClass = "h-72",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [23.2599, 77.4126],
      zoom: 7,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (centres.length === 0) return;

    const bounds: L.LatLngExpression[] = [];
    centres.forEach((c) => {
      if (!c.latitude || !c.longitude) return;
      const isSelected = c.id === selectedCentreId;
      const color = getMarkerColor(c.operational_status);
      const size = isSelected ? 22 : 16;

      const icon = L.divIcon({
        className: "kisanslot-map-pin",
        html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([c.latitude, c.longitude], { icon }).addTo(layer);
      marker.bindPopup(
        `<div style="min-width:170px">
          <div style="font-weight:700;font-size:13px">${c.name}</div>
          <div style="font-size:11px;color:#475569;margin-top:2px">${c.district}, ${c.state}</div>
          <div style="font-size:11px;margin-top:4px">Status: <b>${c.operational_status}</b></div>
          <div style="font-size:11px">Capacity: ${c.daily_capacity_slots} slots/day</div>
        </div>`
      );
      if (onSelectCentre) {
        marker.on("click", () => onSelectCentre(c));
      }
      bounds.push([c.latitude, c.longitude]);
    });

    if (bounds.length === 1) {
      map.setView(bounds[0], 11);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [30, 30], maxZoom: 10 });
    }
  }, [centres, selectedCentreId, onSelectCentre]);

  return (
    <div
      ref={containerRef}
      className={`w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-slate-900`}
    />
  );
};
