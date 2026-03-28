import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { VelocityPoint } from "@/bindings";

interface VelocityChartProps {
  data: VelocityPoint[];
}

export function VelocityChart({ data }: VelocityChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex h-[300px] items-center justify-center text-sm text-muted-foreground">
        No data for this period
      </div>
    );
  }
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
        <YAxis allowDecimals={false} />
        <Tooltip />
        <Legend />
        <Area
          type="monotone"
          dataKey="opened"
          stroke="#6366f1"
          fill="#6366f133"
          strokeWidth={2}
          name="Opened"
        />
        <Area
          type="monotone"
          dataKey="closed"
          stroke="#22c55e"
          fill="#22c55e33"
          strokeWidth={2}
          name="Closed"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
