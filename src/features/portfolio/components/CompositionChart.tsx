import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import type { CompositionSlice } from '@/features/portfolio/services/composition';
import { formatCurrency } from '@/utils';

// Cores vibrantes para o gráfico de composição (Rosca)
const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#ec4899', '#06b6d4', '#10b981'];

interface CompositionChartProps {
  title: string;
  /** O que cada fatia mede, mostrado no tooltip (ex: "Valor total", "Custo total"). */
  valueLabel: string;
  slices: CompositionSlice[];
}

/** Rosca com a fatia de cada ativo. */
export function CompositionChart({ title, valueLabel, slices }: CompositionChartProps) {
  return (
    <div className="rounded-xl border bg-card p-6 shadow-sm flex flex-col">
      <h3 className="mb-4 text-lg font-semibold tracking-tight">{title}</h3>
      <div style={{ width: '100%', height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices.map((slice) => ({ ...slice }))}
              cx="50%"
              cy="50%"
              innerRadius={70}
              outerRadius={90}
              paddingAngle={5}
              dataKey="value"
              stroke="none"
            >
              {slices.map((slice, index) => (
                <Cell key={slice.name} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <RechartsTooltip
              formatter={(value) => [formatCurrency(Number(value)), valueLabel]}
              contentStyle={{ borderRadius: '8px', backgroundColor: '#18181b', border: '1px solid #333', color: '#fff' }}
              itemStyle={{ color: '#e4e4e7' }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
