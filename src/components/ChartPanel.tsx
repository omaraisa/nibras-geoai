"use client";

import type { ChartPayload } from "@/lib/types";

type Props = {
  chart: ChartPayload | null;
  open: boolean;
  onToggle: () => void;
};

function BarChart({ chart }: { chart: ChartPayload }) {
  const width = 820;
  const height = 245;
  const left = 64;
  const bottom = 70;
  const top = 18;
  const right = 18;
  const plotWidth = width - left - right;
  const plotHeight = height - bottom - top;
  const maxValue = Math.max(1, ...chart.values);
  const slot = plotWidth / Math.max(1, chart.values.length);
  const barWidth = Math.max(10, Math.min(52, slot * 0.65));
  const labelStep = Math.max(1, Math.ceil(chart.categories.length / 10));

  return (
    <>
      <svg className="chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${chart.title}. ${chart.categories.map((c, i) => `${c}: ${chart.values[i]} ${chart.valueLabel}`).join("; ")}`}>
        <line className="chart-axis" x1={left} y1={height - bottom} x2={width - right} y2={height - bottom} />
        <line className="chart-axis" x1={left} y1={top} x2={left} y2={height - bottom} />
        {[0, 0.5, 1].map((fraction) => {
          const y = height - bottom - fraction * plotHeight;
          const raw = maxValue * fraction;
          const value = maxValue < 10 && fraction > 0 ? raw.toFixed(1) : Math.round(raw).toLocaleString();
          return (
            <g key={fraction}>
              <line className="chart-axis" x1={left} y1={y} x2={width - right} y2={y} strokeDasharray="3 4" />
              <text className="chart-label" x={left - 8} y={y + 4} textAnchor="end">{value}</text>
            </g>
          );
        })}
        {chart.values.map((value, index) => {
          const x = left + index * slot + (slot - barWidth) / 2;
          const barHeight = (value / maxValue) * plotHeight;
          const y = height - bottom - barHeight;
          const fullLabel = chart.categories[index];
          const shortLabel = fullLabel.length > 22 ? `${fullLabel.slice(0, 20)}…` : fullLabel;
          return (
            <g key={`${fullLabel}-${index}`}>
              <title>{`${fullLabel}: ${value.toLocaleString()} ${chart.valueLabel}`}</title>
              <rect className="chart-bar-rect" x={x} y={y} width={barWidth} height={Math.max(0, barHeight)} rx={4} />
              <text className="chart-value" x={x + barWidth / 2} y={Math.max(12, y - 5)} textAnchor="middle">{value.toLocaleString()}</text>
              {index % labelStep === 0 && (
                <text className="chart-label" x={x + barWidth / 2} y={height - bottom + 14} textAnchor="end" transform={`rotate(-24 ${x + barWidth / 2} ${height - bottom + 14})`}>
                  {shortLabel}
                </text>
              )}
            </g>
          );
        })}
        <text className="chart-label" x={left} y={height - 6}>{chart.valueLabel}</text>
      </svg>
      <table className="visually-hidden"><caption>{chart.title}</caption><thead><tr><th>Category</th><th>{chart.valueLabel}</th></tr></thead><tbody>{chart.categories.map((c, i) => <tr key={`${c}-${i}`}><td>{c}</td><td>{chart.values[i]}</td></tr>)}</tbody></table>
    </>
  );
}

export default function ChartPanel({ chart, open, onToggle }: Props) {
  return (
    <section className="chart-panel" aria-labelledby="chart-heading">
      <button type="button" className="chart-bar" onClick={onToggle} aria-expanded={open} aria-controls="chart-content">
        <span id="chart-heading">Charts {chart ? `— ${chart.title}` : ""}</span>
        <span aria-hidden="true">{open ? "▲ Hide" : "▼ Show"}</span>
      </button>
      {open && (
        <div id="chart-content" className="chart-content">
          {chart ? (
            chart.categories.length === 0 ? <p className="chart-empty">{chart.emptyMessage ?? "No chart data available."}</p> : (
              <>
                <h3 className="chart-title">{chart.title}</h3>
                <p className="chart-note">{chart.note}</p>
                <BarChart chart={chart} />
              </>
            )
          ) : (
            <p className="chart-empty">Ask the Chatbot for a chart, e.g. “Create a chart of districts by service level” or “Show top districts by investment score”. Charts are generated from live ArcGIS query results.</p>
          )}
        </div>
      )}
    </section>
  );
}
