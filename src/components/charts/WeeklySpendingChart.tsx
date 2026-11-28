import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DaySummary } from '../../utils/calculations';
import { formatEstimateRange, formatINR } from '../../utils/currency';
import { formatShortDate, getDayName } from '../../utils/dates';

interface WeeklySpendingChartProps {
  daySummaries: DaySummary[];
  heightClass?: string;
}

interface ChartPoint {
  dayLabel: string;
  fullDate: string;
  plannedMin: number;
  plannedMax: number;
  actual: number;
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div
      className="rounded-xl border px-3.5 py-2.5 text-xs shadow-xl"
      style={{
        backgroundColor: 'var(--bg-card)',
        borderColor: 'var(--border-color)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="font-semibold mb-1.5">
        {getDayName(point.fullDate)} · {formatShortDate(point.fullDate)}
      </div>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span style={{ color: 'var(--text-secondary)' }}>Planned Estimate:</span>
          <span className="font-medium">
            {formatEstimateRange(point.plannedMin, point.plannedMax)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span style={{ color: 'var(--accent-primary)' }}>Actual Spending:</span>
          <span className="font-semibold" style={{ color: 'var(--accent-primary)' }}>
            {formatINR(point.actual)}
          </span>
        </div>
      </div>
    </div>
  );
}

export function WeeklySpendingChart({
  daySummaries,
  heightClass = 'h-72',
}: WeeklySpendingChartProps) {
  const data: ChartPoint[] = daySummaries.map((d) => ({
    dayLabel: getDayName(d.date, true),
    fullDate: d.date,
    plannedMin: d.estimatedMin,
    plannedMax: d.estimatedMax,
    actual: d.actualSpent,
  }));

  return (
    <div className={`w-full min-w-0 ${heightClass}`}>
      <ResponsiveContainer width="100%" height="100%" minWidth={220} minHeight={220}>
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
          <XAxis
            dataKey="dayLabel"
            tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
            axisLine={{ stroke: 'var(--border-color)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `₹${v}`}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--bg-secondary)', opacity: 0.5 }} />
          <Legend
            wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
            formatter={(value) => (
              <span style={{ color: 'var(--text-secondary)' }}>{value}</span>
            )}
          />
          <Bar
            dataKey="plannedMax"
            name="Planned (Max Est.)"
            fill="#2E4638"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="actual"
            name="Actual Spending"
            fill="#4ADE80"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
