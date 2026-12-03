"use client";

import { useId, useState } from "react";
import { FaHistory } from "react-icons/fa";

import { EmptyState } from "@/src/components/ui/empty-state";

import type {
  DailyAccess,
  LoadState,
} from "@/src/types/home.types";

import { HomeQueryState } from "./home-query-state";

interface HomeAccessChartProps {
  state: LoadState<DailyAccess[]>;
  retry: () => void;
}

interface ChartPoint {
  x: number;
  y: number;
  row: DailyAccess;
}

const CHART = {
  width: 400,
  height: 240,
  left: 36,
  right: 380,
  top: 20,
  bottom: 210,
} as const;

function createSmoothPath(
  points: ChartPoint[],
): string {
  if (points.length === 0) return "";

  let path = `M ${points[0].x} ${points[0].y}`;

  for (let i = 1; i < points.length; i++) {
    const previous = points[i - 1];
    const current = points[i];

    const middleX =
      (previous.x + current.x) / 2;

    path += `
      C ${middleX} ${previous.y},
        ${middleX} ${current.y},
        ${current.x} ${current.y}
    `;
  }

  return path;
}

function AccessMetric({
  title,
  value,
  color,
}: {
  title: string;
  value: number;
  color: "primary" | "secondary" | "fourth";
}) {
  const backgrounds = {
    primary: "bg-primary/6",
    secondary: "bg-secondary/8",
    fourth: "bg-fourth/8",
  };

  return (
    <div
      className={`min-w-0 rounded-2xl p-3 2xl:p-4 ${backgrounds[color]}`}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wide text-(--text-darken)">
        {title}
      </p>

      <p className="mt-2 text-2xl font-semibold text-(--title)">
        {value.toLocaleString("pt-BR")}
      </p>
    </div>
  );
}

export function HomeAccessChart({
  state,
  retry,
}: HomeAccessChartProps) {
  const gradientId = useId();

  const [activeIndex, setActiveIndex] =
    useState<number | null>(null);

  const rows =
    state.status === "ready" ? state.data : [];

  const total = rows.reduce(
    (sum, row) => sum + row.ACESSOS,
    0,
  );

  const peak = Math.max(
    0,
    ...rows.map((row) => row.ACESSOS),
  );

  const average = rows.length
    ? Math.round(total / rows.length)
    : 0;

  const scale =
    Math.max(1, Math.ceil(peak / 4)) * 4;

  const chartWidth =
    CHART.right - CHART.left;

  const chartHeight =
    CHART.bottom - CHART.top;

  const points: ChartPoint[] = rows.map(
    (row, index) => ({
      x:
        CHART.left +
        (index * chartWidth) /
          Math.max(1, rows.length - 1),

      y:
        CHART.bottom -
        (row.ACESSOS / scale) * chartHeight,

      row,
    }),
  );

  const linePath = createSmoothPath(points);

  const firstPoint = points[0];

  const lastPoint = points[points.length - 1];

  const areaPath =
    firstPoint && lastPoint
      ? `${linePath}
         L ${lastPoint.x} ${CHART.bottom}
         L ${firstPoint.x} ${CHART.bottom}
         Z`
      : "";

  const activePoint =
    activeIndex !== null
      ? points[activeIndex]
      : undefined;

  return (
    <section className="overflow-hidden rounded-[28px] border border-primary/10 bg-white shadow-[0_10px_30px_rgba(16,24,40,0.05)]">

      {/* Cabeçalho */}
      <div className="border-b border-[#EAECF0] px-6 py-5">
        <div className="flex items-center gap-3">

          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <FaHistory
              aria-hidden="true"
              className="h-5 w-5"
            />
          </div>

          <div>
            <h2 className="text-base font-semibold text-(--title)">
              Acessos diários na intranet
            </h2>

            <p className="text-sm text-(--paragraph)">
              Usuários únicos por dia, nos últimos sete dias.
            </p>
          </div>

        </div>
      </div>

      {/* Conteúdo */}
      <div className="p-5">
        <HomeQueryState
          status={state.status}
          retry={retry}
        >
          {rows.length > 0 ? (
            <>
              {/* Indicadores */}
              <div className="mb-4 grid grid-cols-3 gap-3">
                <AccessMetric
                  title="Total semanal"
                  value={total}
                  color="primary"
                />

                <AccessMetric
                  title="Pico diário"
                  value={peak}
                  color="secondary"
                />

                <AccessMetric
                  title="Média diária"
                  value={average}
                  color="fourth"
                />
              </div>

              {/* Gráfico */}
              <div className="relative h-70 w-full rounded-3xl border border-[#EAECF0] bg-linear-to-b from-[#F8FFFE] to-white p-4">
                <svg
                  viewBox={`0 0 ${CHART.width} ${CHART.height}`}
                  className="h-full w-full"
                  role="img"
                  aria-label={rows
                    .map(
                      (row) =>
                        `${row.DIA}: ${row.ACESSOS} usuários`,
                    )
                    .join("; ")}
                  onMouseLeave={() =>
                    setActiveIndex(null)
                  }
                >
                  <defs>
                    <linearGradient
                      id={gradientId}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--primary)"
                        stopOpacity={0.35}
                      />

                      <stop
                        offset="100%"
                        stopColor="var(--primary)"
                        stopOpacity={0.03}
                      />
                    </linearGradient>
                  </defs>

                  {/* Linhas horizontais e eixo Y */}
                  {[0, 1, 2, 3, 4].map((index) => {
                    const y =
                      CHART.bottom -
                      (index * chartHeight) / 4;

                    return (
                      <g key={index}>
                        <line
                          x1={CHART.left}
                          x2={CHART.right}
                          y1={y}
                          y2={y}
                          stroke="#E4E7EC"
                          strokeDasharray="4 4"
                        />

                        <text
                          x={CHART.left - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="12"
                          fill="var(--text-darken)"
                        >
                          {(scale * index) / 4}
                        </text>
                      </g>
                    );
                  })}

                  {/* Preenchimento */}
                  <path
                    d={areaPath}
                    fill={`url(#${gradientId})`}
                  />

                  {/* Curva */}
                  <path
                    d={linePath}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {/* Eixo X */}
                  {points.map((point, index) => (
                    <text
                      key={`${point.row.DIA}-${index}`}
                      x={point.x}
                      y={CHART.bottom + 20}
                      textAnchor="middle"
                      fontSize="11"
                      fill="var(--text-darken)"
                    >
                      {point.row.DIA}
                    </text>
                  ))}

                  {/* Áreas de interação */}
                  {points.map((point, index) => {
                    const previous = points[index - 1];
                    const next = points[index + 1];

                    const start = previous
                      ? (previous.x + point.x) / 2
                      : CHART.left;

                    const end = next
                      ? (point.x + next.x) / 2
                      : CHART.right;

                    return (
                      <rect
                        key={index}
                        x={start}
                        y={CHART.top}
                        width={end - start}
                        height={chartHeight}
                        fill="transparent"
                        onMouseEnter={() =>
                          setActiveIndex(index)
                        }
                      />
                    );
                  })}

                  {/* Ponto ativo */}
                  {activePoint && (
                    <g pointerEvents="none">
                      <line
                        x1={activePoint.x}
                        x2={activePoint.x}
                        y1={CHART.top}
                        y2={CHART.bottom}
                        stroke="#D0D5DD"
                        strokeDasharray="4 4"
                      />

                      <circle
                        cx={activePoint.x}
                        cy={activePoint.y}
                        r="5"
                        fill="var(--primary)"
                        stroke="white"
                        strokeWidth="2"
                      />
                    </g>
                  )}
                </svg>

                {/* Tooltip */}
                {activePoint && (
                  <div className="pointer-events-none absolute right-5 top-5 rounded-2xl border border-[#E4E7EC] bg-white px-4 py-3 shadow-[0_10px_30px_rgba(16,24,40,0.08)]">
                    <p className="text-xs font-semibold text-(--title)">
                      {activePoint.row.DIA}
                    </p>

                    <p className="mt-1 text-sm font-medium text-primary">
                      Usuários:{" "}
                      {activePoint.row.ACESSOS.toLocaleString(
                        "pt-BR",
                      )}
                    </p>
                  </div>
                )}
              </div>

              <p className="mt-3 text-[11px] text-(--text-darken)">
                O total semanal corresponde à soma dos
                usuários únicos de cada dia.
              </p>
            </>
          ) : (
            <EmptyState
              icon={<FaHistory />}
              title="Nenhum dado de acesso disponível"
            />
          )}
        </HomeQueryState>
      </div>
    </section>
  );
}