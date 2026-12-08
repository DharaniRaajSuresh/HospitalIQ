import { useState } from 'react';
import { ChevronRight, Info } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, ReferenceLine, LineChart, Line,
} from 'recharts';
import type { PandemicScenarioResponse, PandemicMonthlyPoint, HospitalRiskItem } from '../../types/api';
import type { DiseaseOption } from './ScenarioControls';

interface Props {
  result: PandemicScenarioResponse;
  chartData: PandemicMonthlyPoint[];
  disease: DiseaseOption;
}

export default function ScenarioResultsSection({ result, chartData, disease }: Props) {
  const [showCases, setShowCases] = useState(true);
  const [expandedHospital, setExpandedHospital] = useState<number | null>(null);

  if (result.r0_source === 'manual') {
    return (
      <div className="rounded-xl border border-[var(--color-accent-violet)]/30 bg-[var(--color-accent-violet)]/5 p-5 text-center">
        <p className="text-sm font-semibold text-[var(--color-accent-violet)] mb-2">
          Manual R₀ Mode — ML Forecasts Bypassed
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">
          Using R₀ = {result.outbreak_summary.avg_reproduction_rate}. Scaled figures reflect your manual override.
          Enable <strong>Auto (ML)</strong> mode for full ML-driven projections.
        </p>
      </div>
    );
  }

  return (
    <>
      {result.yearly_r0_trend && result.yearly_r0_trend.length > 1 && (
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5">
          <h3 className="text-sm font-semibold text-white mb-3">Yearly R₀ Trend</h3>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={result.yearly_r0_trend} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
                <XAxis dataKey="year" stroke="var(--color-text-muted)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <YAxis stroke="var(--color-text-muted)" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{ background: 'rgba(11,17,32,0.9)', border: '1px solid var(--color-border-subtle)', borderRadius: '8px', fontSize: '11px' }}
                />
                <ReferenceLine
                  y={3.0}
                  stroke="var(--color-accent-rose)"
                  strokeDasharray="4 4"
                  label={{ value: 'Lockdown Threshold', fill: 'var(--color-accent-rose)', fontSize: 9 }}
                />
                <Line type="monotone" dataKey="avg_r0" stroke="var(--color-accent-cyan)" strokeWidth={2} dot={{ r: 3 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-white">Monthly Forecast</h3>
            <div className="flex gap-1 p-0.5 rounded-md bg-[var(--color-surface-2)]">
              <button
                onClick={() => setShowCases(true)}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-all ${showCases ? 'bg-[var(--color-accent-cyan)] text-black' : 'text-[var(--color-text-muted)]'}`}
              >
                Cases
              </button>
              <button
                onClick={() => setShowCases(false)}
                className={`px-2.5 py-1 text-xs font-mono rounded transition-all ${!showCases ? 'bg-[var(--color-accent-rose)] text-black' : 'text-[var(--color-text-muted)]'}`}
              >
                Deaths
              </button>
            </div>
          </div>
          <div className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-subtle)" vertical={false} />
                <XAxis dataKey="month" stroke="var(--color-text-muted)" tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }} tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--color-text-muted)"
                  tick={{ fontSize: 10, fill: 'var(--color-text-muted)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(v))}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                  contentStyle={{ background: 'rgba(11,17,32,0.9)', border: '1px solid var(--color-border-subtle)', borderRadius: '8px', fontSize: '11px' }}
                />
                <ReferenceLine
                  x={new Date().toLocaleString('default', { month: 'short' }).slice(0, 3)}
                  stroke="var(--color-accent-amber)"
                  strokeDasharray="4 4"
                  label={{ value: 'TODAY', fill: 'var(--color-accent-amber)', fontSize: 9 }}
                />
                <Bar
                  dataKey={showCases ? 'confirmed_cases' : 'deaths'}
                  fill={showCases ? disease.color : 'var(--color-accent-rose)'}
                  radius={[3, 3, 0, 0]}
                  maxBarSize={24}
                  animationBegin={200}
                  animationDuration={800}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Info className="w-3.5 h-3.5 text-[var(--color-accent-amber)]" />
            Intelligence Briefing
          </h3>
          <div className="space-y-2">
            {result.recommendations.map((rec, i) => (
              <div
                key={i}
                className="p-2.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-2)] text-xs leading-relaxed"
                style={{
                  borderLeft: `3px solid ${
                    i === 0 ? 'var(--color-accent-rose)' : i === 1 ? 'var(--color-accent-amber)' : 'var(--color-accent-cyan)'
                  }`,
                }}
              >
                <span className="text-[11px] font-mono text-[var(--color-text-muted)]">PRIORITY {i + 1}</span>
                <p className="text-[var(--color-text-primary)] mt-0.5">{rec}</p>
              </div>
            ))}
          </div>

          {result.hospitals_at_risk.length > 0 && (
            <div>
              <p className="text-xs font-mono text-[var(--color-text-muted)] uppercase tracking-wider mb-2">At-Risk Hospitals</p>
              <div className="space-y-1 max-h-[180px] overflow-y-auto">
                {result.hospitals_at_risk.map((h: HospitalRiskItem, i: number) => (
                  <div key={i}>
                    <button
                      onClick={() => setExpandedHospital(expandedHospital === i ? null : i)}
                      className="w-full flex items-center justify-between p-2 rounded-lg text-sm text-left hover:bg-[var(--color-surface-2)] transition-colors"
                    >
                      <span className="text-[var(--color-text-primary)] truncate flex-1">{h.name}</span>
                      <span className="text-[var(--color-text-muted)] font-mono text-xs">{h.beds} beds</span>
                      <ChevronRight className={`w-3 h-3 text-[var(--color-text-muted)] transition-transform ${expandedHospital === i ? 'rotate-90' : ''}`} />
                    </button>
                    {expandedHospital === i && (
                      <div className="px-2 pb-2 text-xs text-[var(--color-text-muted)] font-mono space-y-0.5">
                        <p>{h.district} · {h.type}</p>
                        <p>ICU: {h.icu_beds} · Specialists: {h.specialists}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
