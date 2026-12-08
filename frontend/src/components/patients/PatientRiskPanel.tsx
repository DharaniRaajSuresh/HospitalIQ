import { useEffect, useRef, useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import { PatientRiskResponse } from '../../types/api';
import PipelineVisualizer from '../ui/PipelineVisualizer';
import StatusBadge from '../ui/StatusBadge';
import Button from '../ui/Button';
import { PipelineStepDef } from '../../hooks/usePipelineAnimation';

export interface VirusRecord {
  id: number;
  virusName: string;
  fatalityRate: number | null;
  reproductiveRate: number | null;
  vaccineAvailable: boolean | null;
  treatmentAvailable: boolean | null;
  transmissionMode: string | null;
  incubationPeriodDays: number | null;
}

const CATEGORY_ORDER = ['demographic', 'medical', 'lifestyle', 'genetic'];
const CATEGORY_LABELS: Record<string, string> = {
  demographic: 'Demographic',
  medical: 'Medical History',
  lifestyle: 'Lifestyle',
  genetic: 'Genetic',
};

function RiskGauge({ score }: { score: number }) {
  const [animatedScore, setAnimatedScore] = useState(0);
  const ref = useRef<number>(0);

  useEffect(() => {
    const duration = 1200;
    const start = performance.now();
    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedScore(Math.round(score * eased));
      if (progress < 1) ref.current = requestAnimationFrame(animate);
    };
    ref.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(ref.current);
  }, [score]);

  const color =
    score < 30
      ? 'var(--color-accent-emerald)'
      : score < 55
        ? 'var(--color-accent-amber)'
        : score < 80
          ? '#f97316'
          : 'var(--color-accent-rose)';
  const r = 60;
  const circ = Math.PI * r;
  const offset = circ - (animatedScore / 100) * circ;

  return (
    <div className="flex flex-col items-center">
      <svg width="160" height="100" viewBox="0 0 160 120">
        <path d="M 20 100 A 60 60 0 0 1 140 100" fill="none" stroke="var(--color-surface-3)" strokeWidth="12" strokeLinecap="round" />
        <path
          d="M 20 100 A 60 60 0 0 1 140 100"
          fill="none"
          stroke={color}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.3s ease' }}
        />
        <text x="80" y="70" textAnchor="middle" fill="white" fontSize="28" fontWeight="bold" fontFamily="var(--font-mono)">
          {animatedScore}
        </text>
        <text x="80" y="88" textAnchor="middle" fill="var(--color-text-muted)" fontSize="9">
          Risk Score
        </text>
      </svg>
    </div>
  );
}

function FeatureBar({ name, value, weight }: { name: string; value: number; weight: number }) {
  const pct = Math.min(value * 100, 100);
  const opacity = 0.3 + weight * 0.7;
  return (
    <div className="space-y-0.5">
      <div className="flex justify-between text-[10px]">
        <span className="text-[var(--color-text-muted)] truncate">{name}</span>
        <span className="text-[var(--color-text-primary)] font-mono">{pct.toFixed(0)}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--color-surface-3)] overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[var(--color-accent-cyan)] to-[var(--color-accent-violet)]"
          style={{ width: `${pct}%`, opacity, transition: 'width 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        />
      </div>
    </div>
  );
}

interface PatientRiskPanelProps {
  viruses: VirusRecord[];
  virus: string;
  onVirusChange: (v: string) => void;
  onAssess: () => void;
  riskLoading: boolean;
  pipelineSteps: PipelineStepDef[];
  risk: PatientRiskResponse | null;
}

export default function PatientRiskPanel({
  viruses,
  virus,
  onVirusChange,
  onAssess,
  riskLoading,
  pipelineSteps,
  risk,
}: PatientRiskPanelProps) {
  const selectedVirus = viruses.find((v) => v.virusName === virus);

  const groupedFeatures: Record<string, NonNullable<PatientRiskResponse['features']>> = {};
  if (risk?.features) {
    for (const f of risk.features) {
      const cat = f.category || 'other';
      if (!groupedFeatures[cat]) groupedFeatures[cat] = [];
      groupedFeatures[cat].push(f);
    }
  }

  const orderedCategories = [
    ...CATEGORY_ORDER.filter((c) => groupedFeatures[c]?.length),
    ...Object.keys(groupedFeatures).filter((c) => !CATEGORY_ORDER.includes(c)),
  ];

  return (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-white flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-[var(--color-accent-rose)]" />
          Risk Assessment
        </h3>
        <StatusBadge status="ml_model" label="3-Model Ensemble" />
      </div>

      <div className="flex items-center gap-3 mb-4">
        <div className="flex-1">
          <select
            value={virus}
            onChange={(e) => onVirusChange(e.target.value)}
            className="w-full bg-[var(--color-surface-2)] border border-[var(--color-border-subtle)] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[var(--color-accent-cyan)]"
          >
            {viruses.map((v) => (
              <option key={v.virusName} value={v.virusName} className="bg-[#0B1220] text-white">
                {v.virusName}
              </option>
            ))}
          </select>
          {selectedVirus && (
            <div className="flex gap-3 mt-1.5 flex-wrap">
              {selectedVirus.fatalityRate != null && (
                <span className="text-[10px] font-mono text-[var(--color-accent-rose)]">
                  CFR {(selectedVirus.fatalityRate * 100).toFixed(0)}%
                </span>
              )}
              {selectedVirus.reproductiveRate != null && (
                <span className="text-[10px] font-mono text-[var(--color-text-muted)]">
                  R₀ {selectedVirus.reproductiveRate}
                </span>
              )}
              {selectedVirus.vaccineAvailable != null && (
                <span
                  className={`text-[10px] font-mono ${selectedVirus.vaccineAvailable ? 'text-emerald-400' : 'text-[var(--color-text-muted)]'}`}
                >
                  {selectedVirus.vaccineAvailable ? '✓ Vaccine' : '✗ No vaccine'}
                </span>
              )}
              {selectedVirus.transmissionMode && (
                <span className="text-[10px] font-mono text-[var(--color-text-muted)]">
                  {selectedVirus.transmissionMode}
                </span>
              )}
            </div>
          )}
        </div>
        <Button variant="danger" size="sm" icon={ShieldAlert} onClick={onAssess} isLoading={riskLoading}>
          {riskLoading ? 'Assessing...' : 'Assess Risk'}
        </Button>
      </div>

      {riskLoading && <PipelineVisualizer steps={pipelineSteps} title="Model Pipeline" />}

      {risk && (
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-6 flex-wrap">
            <RiskGauge
              score={risk.risk_score_pct !== undefined ? risk.risk_score_pct : risk.risk_score ? risk.risk_score * 100 : 0}
            />
            <div>
              <span className="text-xs text-[var(--color-text-muted)] font-mono">Level</span>
              <p
                className={`text-lg font-bold mt-0.5 ${
                  risk.risk_level === 'Low'
                    ? 'text-emerald-400'
                    : risk.risk_level === 'Moderate'
                      ? 'text-amber-400'
                      : risk.risk_level === 'High'
                        ? 'text-rose-400'
                        : 'text-[var(--color-accent-rose)]'
                }`}
              >
                {risk.risk_level}
              </p>
            </div>
          </div>

          {orderedCategories.map((cat) => (
            <div key={cat}>
              <p className="text-xs font-mono text-[var(--color-text-muted)] uppercase tracking-wider mb-2">
                {CATEGORY_LABELS[cat] || cat}
              </p>
              <div className="space-y-1.5">
                {groupedFeatures[cat].map((f, i) => (
                  <FeatureBar key={i} name={f.name} value={f.value} weight={f.weight} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!risk && !riskLoading && (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <ShieldAlert className="w-8 h-8 text-[var(--color-text-muted)] opacity-30 mb-2" />
          <p className="text-sm text-[var(--color-text-muted)]">Select a virus and assess risk</p>
        </div>
      )}
    </div>
  );
}
