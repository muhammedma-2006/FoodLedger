import {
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
} from 'recharts';
import type { CategoryBreakdownItem } from '../../utils/calculations';
import { formatINR } from '../../utils/currency';

const CATEGORY_COLORS: Record<string, string> = {
  breakfast: '#86EFAC',
  lunch: '#4ADE80',
  dinner: '#FBBF24',
};

export function MonthlyLineChart({
  data,
}: {
  data: Array<{ label: string; actual: number; estimatedMax: number }>;
}) {
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={220} minHeight={220}>
        <LineChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border-color)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `₹${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.75rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(value) => formatINR(Number(value ?? 0))}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="actual"
            name="Actual Spending"
            stroke="#4ADE80"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#4ADE80' }}
            activeDot={{ r: 5 }}
          />
          <Line
            type="monotone"
            dataKey="estimatedMax"
            name="Planned Estimate"
            stroke="#9CA3AF"
            strokeWidth={1.75}
            strokeDasharray="4 4"
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPieChart({ breakdown }: { breakdown: CategoryBreakdownItem[] }) {
  const nonZero = breakdown.filter((b) => b.total > 0);
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={220} minHeight={220}>
        <PieChart>
          <Pie
            data={nonZero}
            dataKey="total"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={92}
            paddingAngle={3}
          >
            {nonZero.map((entry) => (
              <Cell
                key={entry.category}
                fill={CATEGORY_COLORS[entry.category] ?? '#4ADE80'}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.75rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(value) => formatINR(Number(value ?? 0))}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function EstimateVsActualChart({
  data,
}: {
  data: Array<{ label: string; estimatedMin: number; estimatedMax: number; actual: number }>;
}) {
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={220} minHeight={220}>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border-color)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `₹${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.75rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(value) => formatINR(Number(value ?? 0))}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="estimatedMin" name="Est. Min" fill="#3B5B48" radius={[4, 4, 0, 0]} />
          <Bar dataKey="estimatedMax" name="Est. Max" fill="#6B8E79" radius={[4, 4, 0, 0]} />
          <Bar dataKey="actual" name="Actual" fill="#4ADE80" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DayWiseBarChart({
  data,
}: {
  data: Array<{ day: string; actual: number; average: number }>;
}) {
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={220} minHeight={220}>
        <BarChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
          <XAxis
            dataKey="day"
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
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.75rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(value) => formatINR(Number(value ?? 0))}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="actual" name="Total Spent" fill="#4ADE80" radius={[6, 6, 0, 0]} />
          <Bar dataKey="average" name="Daily Average" fill="#FBBF24" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function DailyAverageTrendChart({
  data,
}: {
  data: Array<{ label: string; dailyAvg: number }>;
}) {
  return (
    <div className="h-72 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%" minWidth={220} minHeight={220}>
        <LineChart data={data} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={{ stroke: 'var(--border-color)' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `₹${v}`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-color)',
              borderRadius: '0.75rem',
              color: 'var(--text-primary)',
              fontSize: '12px',
            }}
            formatter={(value) => formatINR(Number(value ?? 0))}
          />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Line
            type="monotone"
            dataKey="dailyAvg"
            name="Cumulative Daily Avg"
            stroke="#86EFAC"
            strokeWidth={2.5}
            dot={{ r: 3, fill: '#86EFAC' }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
