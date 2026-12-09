import { motion, AnimatePresence } from 'framer-motion';
import { TrendingUp, Download } from 'lucide-react';
import {
  Area, ComposedChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer,
  Tooltip, ReferenceLine, Label,
} from 'recharts';
import type { ScenarioData, CombinedDataRow } from '../../utils/forecastHelpers';
import { downloadCsv } from '../../utils/exportCsv';

interface TooltipPayloadItem {
  dataKey: string;
  color?: string;
  name?: string;
  value?: number | [number, number];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  const lines = payload.filter((p) => p.dataKey !== 'primary_range');
  const range = payload.find((p) => p.dataKey === 'primary_range');

  return (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[rgba(11,17,32,0.95)] backdrop-blur-xl p-3 shadow-2xl text-sm space-y-1.5">
      <p className="text-[var(--color-text-muted)] font-mono">{label}</p>
      {lines.map((p, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4">
          <span style={{ color: p.color }} className="font-medium">{p.name}</span>
          <span className="font-mono text-[var(--color-text-primary)]">{Math.round(Number(p.value) || 0).toLocaleString()}</span>
        </div>
      ))}
      {range && Array.isArray(range.value) && (
        <div className="flex items-center justify-between gap-4 pt-1 mt-1 border-t border-[var(--color-border-subtle)]">
          <span className="text-[var(--color-text-muted)] text-[10px]">95% CI bounds</span>
          <span className="font-mono text-[var(--color-text-muted)]">
            {Math.round(range.value[0]).toLocaleString()} - {Math.round(range.value[1]).toLocaleString()}
          </span>
        </div>
      )}
    </div>
  );
}

interface Props {
  scenarios: ScenarioData[];
  combinedData: CombinedDataRow[];
  selectedState: string;
  isRunning: boolean;
  showTable: boolean;
  onToggleTable: () => void;
}

export default function ForecastChartCard({
  scenarios,
  combinedData,
  selectedState,
  isRunning,
  showTable,
  onToggleTable,
}: Props) {
  return (
    <div className="flex-1 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5 flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-semibold text-white">Resource Demand Projection</h2>
          <p className="text-sm text-[var(--color-text-muted)] mt-0.5">
            {scenarios.length > 0
              ? `${scenarios[0].wardType} forecast for ${selectedState}${scenarios.length > 1 ? ` (${scenarios.length} scenarios)` : ''}`
              : 'Configure and run a forecast'}
          </p>
        </div>
        {scenarios.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleTable}
              className="text-xs font-mono text-[var(--color-text-muted)] hover:text-white transition-colors"
            >
              {showTable ? 'Hide' : 'Show'} Data
            </button>
            <Download
              className="w-3.5 h-3.5 text-[var(--color-text-muted)] cursor-pointer hover:text-white transition-colors"
              onClick={() => downloadCsv(combinedData, 'forecast.csv')}
            />
          </div>
        )}
      </div>

      <div className="flex-1 min-h-[400px] relative">
        {isRunning && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--color-bg-card)]/50 backdrop-blur-sm rounded-xl">
            <div className="flex flex-col items-center">
              <div className="w-8 h-8 border-3 border-[var(--color-accent-cyan)] border-t-transparent rounded-full animate-spin" />
              <p className="mt-3 text-xs text-[var(--color-accent-cyan)] font-mono animate-pulse">Running ML Prediction...</p>
            </div>
          </div>
        )}
        {scenarios.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={combinedData} margin={{ top: 20, right: 30, bottom: 40, left: 0 }}>
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--color-accent-cyan)" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="var(--color-accent-cyan)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
              <XAxis dataKey="month" stroke="var(--color-text-muted)" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} minTickGap={30} dy={8} />
              <YAxis domain={[0, 'auto']} stroke="var(--color-text-muted)" tick={{ fill: 'var(--color-text-muted)', fontSize: 10 }} tickLine={false} axisLine={false} dx={-8} />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.02)' }} />
              <ReferenceLine y={500} stroke="var(--color-accent-amber)" strokeDasharray="6 3" strokeWidth={1}>
                <Label value="Current Capacity" position="right" fill="var(--color-accent-amber)" fontSize={10} />
              </ReferenceLine>
              <ReferenceLine y={800} stroke="var(--color-accent-rose)" strokeDasharray="6 3" strokeWidth={1}>
                <Label value="Surge Threshold (85%)" position="right" fill="var(--color-accent-rose)" fontSize={10} />
              </ReferenceLine>
              <Area type="monotone" dataKey="primary_range" stroke="none" fill="url(#barGrad)" name="Confidence Interval" />
              {scenarios.map((s, i) => (
                <Line
                  key={s.id}
                  type="monotone"
                  dataKey={`s_${s.id}`}
                  name={s.label}
                  stroke={s.color}
                  strokeWidth={2.5}
                  dot={false}
                  activeDot={{ r: 4, fill: '#fff', stroke: s.color, strokeWidth: 2 }}
                  strokeDasharray={i > 0 ? '5 5' : 'none'}
                  style={i === 0 ? { filter: 'drop-shadow(0 0 6px rgba(0,240,255,0.3))' } : undefined}
                />
              ))}
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-[var(--color-text-muted)]">
            <TrendingUp className="w-12 h-12 mb-3 opacity-20" />
            <p className="text-base font-medium text-white/70">Ready for Simulation</p>
            <p className="text-sm mt-1 text-center max-w-xs">Select parameters and run a forecast</p>
          </div>
        )}
      </div>

      {/* Collapsible data table */}
      <AnimatePresence>
        {showTable && scenarios.length > 0 && (
          <motion.div
            initial={{ maxHeight: 0, opacity: 0 }}
            animate={{ maxHeight: 300, opacity: 1 }}
            exit={{ maxHeight: 0, opacity: 0 }}
            className="overflow-hidden mt-4 border-t border-[var(--color-border-subtle)] pt-3"
          >
            <div className="max-h-[250px] overflow-y-auto text-sm font-mono">
              <table className="w-full">
                <thead>
                  <tr className="text-xs text-[var(--color-text-muted)] uppercase">
                    <th className="text-left py-1 pr-3">Month</th>
                    {scenarios.map((s) => (
                      <th key={s.id} className="text-right py-1 px-2" style={{ color: s.color }}>{s.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {combinedData.map((row: CombinedDataRow, i: number) => (
                    <tr key={i} className="border-t border-[var(--color-border-subtle)]/50">
                      <td className="py-1 pr-3 text-[var(--color-text-muted)]">{row.month}</td>
                      {scenarios.map((s) => (
                        <td key={s.id} className="text-right py-1 px-2 text-[var(--color-text-primary)]">
                          {row[`s_${s.id}`]?.toLocaleString() || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
