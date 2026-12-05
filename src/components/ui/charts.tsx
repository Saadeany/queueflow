"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface Series {
  key: string;
  label: string;
  color?: string;
}
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

const tooltipStyle = {
  background: "var(--elevated)",
  border: "1px solid var(--line)",
  borderRadius: 10,
  boxShadow: "var(--shadow-lg)",
  color: "var(--fg)",
  fontSize: 13,
};
const axis = { fontSize: 12, fill: "var(--muted)" };

export function TrendChart({
  data,
  xKey,
  series,
  kind = "area",
  height = 260,
  unit,
  label,
  stacked,
  yDomain,
}: {
  data: object[];
  xKey: string;
  series: Series[];
  kind?: "area" | "bar" | "line";
  height?: number;
  unit?: string;
  label: string;
  stacked?: boolean;
  yDomain?: [number, number];
}) {
  const common = { data, margin: { top: 8, right: 8, bottom: 0, left: -12 } };
  const grid = <CartesianGrid stroke="var(--line)" strokeDasharray="3 3" vertical={false} />;
  const xa = <XAxis dataKey={xKey} tick={axis} tickLine={false} axisLine={{ stroke: "var(--line)" }} interval="preserveStartEnd" minTickGap={16} />;
  const ya = <YAxis tick={axis} tickLine={false} axisLine={false} width={44} domain={yDomain} unit={unit} />;
  const tip = <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--neutral-soft)", stroke: "var(--line-strong)" }} formatter={(v, n) => [`${v}${unit ?? ""}`, n]} />;
  const legend = series.length > 1 ? <Legend wrapperStyle={{ fontSize: 12, color: "var(--muted)" }} /> : null;
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {kind === "bar" ? (
          <BarChart {...common}>
            {grid}{xa}{ya}{tip}{legend}
            {series.map((s, i) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? COLORS[i % 5]} radius={[4, 4, 0, 0]} stackId={stacked ? "a" : undefined} maxBarSize={36} />
            ))}
          </BarChart>
        ) : kind === "line" ? (
          <LineChart {...common}>
            {grid}{xa}{ya}{tip}{legend}
            {series.map((s, i) => (
              <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color ?? COLORS[i % 5]} strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} type="monotone" />
            ))}
          </LineChart>
        ) : (
          <AreaChart {...common}>
            <defs>
              {series.map((s, i) => (
                <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color ?? COLORS[i % 5]} stopOpacity={0.28} />
                  <stop offset="100%" stopColor={s.color ?? COLORS[i % 5]} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            {grid}{xa}{ya}{tip}{legend}
            {series.map((s, i) => (
              <Area key={s.key} dataKey={s.key} name={s.label} stroke={s.color ?? COLORS[i % 5]} strokeWidth={2.5} fill={`url(#g-${s.key})`} type="monotone" stackId={stacked ? "a" : undefined} />
            ))}
          </AreaChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

export function DonutChart({ data, height = 220, label }: { data: { name: string; value: number; color?: string }[]; height?: number; label: string }) {
  const total = data.reduce((a, b) => a + b.value, 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div style={{ height, width: height }} className="relative shrink-0" role="img" aria-label={label}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="92%" paddingAngle={2} stroke="none">
              {data.map((d, i) => (
                <Cell key={d.name} fill={d.color ?? COLORS[i % 5]} />
              ))}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-semibold text-fg tabular-nums">{total.toLocaleString()}</span>
          <span className="text-xs text-muted">total</span>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {data.map((d, i) => (
          <li key={d.name} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-fg">
              <span className="size-2.5 rounded-full" style={{ background: d.color ?? COLORS[i % 5] }} aria-hidden="true" />
              {d.name}
            </span>
            <span className="tabular-nums text-muted">
              {d.value.toLocaleString()} · {total ? Math.round((d.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
