"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useMoney } from "@/hooks/useMoney";
import type { ApiForecast } from "@/lib/api";
import { formatDay } from "@/lib/listing";
import { compactNumber } from "@/lib/pockets";

const SHORT = { day: "numeric", month: "short" } as const;

/** Expected balance per day. One series, so the card title names it. */
export function ForecastChart({ forecast }: { forecast: ApiForecast }) {
  const reducedMotion = useReducedMotion();
  const { money, hidden } = useMoney();
  return (
    <div
      role="img"
      aria-label={`Perkiraan saldo ${forecast.horizon} hari, dari ${money(forecast.startingBalance, forecast.currency)} menjadi ${money(forecast.endingBalance, forecast.currency)}`}
      className="h-52"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={forecast.points} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={(date: string) => formatDay(date, SHORT)}
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={36}
          />
          <YAxis
            stroke="var(--muted-foreground)"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            width={48}
            tickFormatter={(value: number) => (hidden ? "•••" : compactNumber(value))}
          />
          {forecast.negativeRisk ? (
            <ReferenceLine y={0} stroke="var(--destructive)" />
          ) : null}
          <Tooltip
            cursor={{ stroke: "var(--muted-foreground)" }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as ApiForecast["points"][number] | undefined;
              if (!active || !point) return null;
              return (
                <ChartTooltip
                  title={formatDay(point.date)}
                  rows={[
                    { label: "Saldo", value: money(point.balance, forecast.currency) },
                  ]}
                  notes={point.events}
                />
              );
            }}
          />
          <Area
            type="stepAfter"
            dataKey="balance"
            stroke="var(--income)"
            strokeWidth={2}
            fill="var(--income)"
            fillOpacity={0.12}
            activeDot={{ r: 5, fill: "var(--income)", stroke: "var(--card)", strokeWidth: 2 }}
            isAnimationActive={!reducedMotion}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
