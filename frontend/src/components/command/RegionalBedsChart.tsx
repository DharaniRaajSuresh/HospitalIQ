import { useNavigate } from 'react-router-dom';
import { TrendingUp } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip } from 'recharts';
import StatusBadge from '../ui/StatusBadge';

export interface RegionChartPoint {
  name: string;
  beds: number;
  hospitals: number;
  occupancy: number;
}

interface Props {
  regionChartData: RegionChartPoint[];
}

export default function RegionalBedsChart({ regionChartData }: Props) {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-white flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--color-accent-cyan)]" />
            State-wise Bed Distribution
          </h2>
          <div className="flex items-center gap-2">
            <StatusBadge status="live" />
            <button
              className="text-[10px] font-mono text-[var(--color-text-muted)] hover:text-white transition-colors"
              onClick={() => navigate('/dashboard/beds')}
            >
              Full Forecast →
            </button>
          </div>
        </div>
        {regionChartData.length > 0 ? (
          <div className="h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={regionChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="barFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-accent-cyan)" stopOpacity={0.3} />
                    <stop offset="100%" stopColor="var(--color-accent-cyan)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
                <XAxis dataKey="name" stroke="var(--color-text-muted)" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} angle={-30} textAnchor="end" height={60} interval={0} />
                <YAxis stroke="var(--color-text-muted)" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(v: number) => `${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,240,255,0.03)' }}
                  contentStyle={{
                    background: 'rgba(11,17,32,0.9)',
                    border: '1px solid var(--color-border-subtle)',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                  itemStyle={{ color: 'var(--color-accent-cyan)' }}
                />
                <Area type="monotone" dataKey="beds" name="Total Beds" stroke="var(--color-accent-cyan)" strokeWidth={2} fill="url(#barFill)" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[320px] flex items-center justify-center text-sm text-[var(--color-text-muted)]">Loading state data...</div>
        )}
        <div className="flex items-center gap-3 mt-3 pt-3 border-t border-[var(--color-border-subtle)]">
          <span className="text-[10px] text-[var(--color-text-muted)] font-mono">Occupancy:</span>
          <div className="flex items-center gap-1">
            {['#00ff9d', '#ffd700', '#ff8c00', '#ff3d6e'].map((c, i) => (
              <span key={i} className="w-4 h-2 rounded" style={{ background: c }} />
            ))}
          </div>
          <span className="text-[10px] text-[var(--color-text-muted)] font-mono">Low → High</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          onClick={() => navigate('/dashboard/pandemic')}
          className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4 text-left hover:border-[var(--color-border-strong)] transition-all group"
        >
          <p className="text-xs font-semibold text-white group-hover:text-[var(--color-accent-rose)] transition-colors">Run Pandemic Simulation</p>
          <p className="text-[10px] text-[var(--color-text-muted)] mt-1">9 predictors · 6 diseases</p>
        </button>
        <button
          onClick={() => navigate('/dashboard/ai')}
          className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4 text-left hover:border-[var(--color-border-strong)] transition-all group"
        >
          <p className="text-xs font-semibold text-white group-hover:text-[var(--color-accent-cyan)] transition-colors">Ask AI Assistant</p>
          <p className="text-[10px] text-[var(--color-text-muted)] mt-1">SQL-grounded RAG over 1.4M+ records</p>
        </button>
      </div>
    </div>
  );
}
