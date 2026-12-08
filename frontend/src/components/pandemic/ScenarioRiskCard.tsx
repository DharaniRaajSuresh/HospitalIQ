import { Lock } from 'lucide-react';
import StatusBadge from '../ui/StatusBadge';
import type { PandemicScenarioResponse } from '../../types/api';
import { DISEASES, type DiseaseOption } from './ScenarioControls';

function RiskGauge({ score, level, verdict }: { score: number; level: string; verdict: string }) {
  const getColor = () => {
    if (score < 30) return 'var(--color-accent-emerald)';
    if (score < 55) return 'var(--color-accent-amber)';
    if (score < 80) return '#f97316';
    return 'var(--color-accent-rose)';
  };
  const color = getColor();
  const r = 70;
  const circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;

  return (
    <div className="flex flex-col items-center">
      <svg width="180" height="180" viewBox="0 0 180 180">
        <circle cx="90" cy="90" r={r} fill="none" stroke="var(--color-surface-3)" strokeWidth="14" />
        <circle
          cx="90"
          cy="90"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 90 90)"
          style={{ transition: 'stroke-dashoffset 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        />
        <text x="90" y="76" textAnchor="middle" fill="white" fontSize="32" fontWeight="bold" fontFamily="var(--font-mono)">{score}</text>
        <text x="90" y="98" textAnchor="middle" fill="var(--color-text-muted)" fontSize="13">Risk Score</text>
        <text x="90" y="118" textAnchor="middle" fill={color} fontSize="12" fontWeight="bold" fontFamily="var(--font-mono)">{level}</text>
      </svg>
      <p className="text-sm text-[var(--color-text-primary)] mt-2 text-center leading-relaxed max-w-[200px]">{verdict}</p>
    </div>
  );
}

function SatelliteMetric({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="text-[22px] font-bold font-mono" style={{ color }}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </span>
      <span className="text-[11px] font-mono text-[var(--color-text-muted)] uppercase tracking-wider">{label}</span>
    </div>
  );
}

interface Props {
  result: PandemicScenarioResponse;
  fallbackDisease: DiseaseOption;
}

export default function ScenarioRiskCard({ result, fallbackDisease }: Props) {
  const matchedDisease = DISEASES.find((d) => d.api === result.disease) || fallbackDisease;

  return (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5">
      <div className="flex items-center gap-4 mb-4">
        <span className="text-sm font-semibold text-white">{matchedDisease.name}</span>
        <StatusBadge status="live" />
        <span className="text-sm text-[var(--color-text-muted)] font-mono">
          {result.state} · {result.projection_year}
        </span>
        <span className="text-sm text-[var(--color-text-muted)] font-mono">
          R₀={result.outbreak_summary.avg_reproduction_rate} · CFR={result.outbreak_summary.avg_case_fatality_rate}%
        </span>
        {result.lockdown_recommended !== undefined && (
          <span
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono font-bold border ${
              result.lockdown_recommended
                ? 'bg-[var(--color-accent-rose)]/20 text-[var(--color-accent-rose)] border-[var(--color-accent-rose)]/40 shadow-[0_0_12px_rgba(244,67,54,0.3)]'
                : 'bg-[var(--color-accent-emerald)]/20 text-[var(--color-accent-emerald)] border-[var(--color-accent-emerald)]/40'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            {result.lockdown_recommended ? 'LOCKDOWN RECOMMENDED' : 'Unlock'}
          </span>
        )}
      </div>
      <div className="flex items-center justify-center gap-8 flex-wrap">
        <RiskGauge
          score={result.tolerability.risk_score}
          level={result.tolerability.risk_level}
          verdict={result.tolerability.verdict}
        />
        <div className="grid grid-cols-2 gap-x-8 gap-y-4">
          <SatelliteMetric label="Total Cases" value={result.outbreak_summary.total_confirmed_cases} color="var(--color-accent-cyan)" />
          <SatelliteMetric label="Deaths" value={result.outbreak_summary.total_deaths} color="var(--color-accent-rose)" />
          <SatelliteMetric label="Bed Demand" value={result.projected_impact.projected_bed_demand} color="var(--color-accent-violet)" />
          <SatelliteMetric label="CFR" value={`${result.outbreak_summary.avg_case_fatality_rate}%`} color="var(--color-accent-amber)" />
        </div>
      </div>
    </div>
  );
}
