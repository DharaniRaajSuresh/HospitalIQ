import StatusBadge from '../ui/StatusBadge';
import Button from '../ui/Button';

export interface DiseaseOption {
  api: string;
  name: string;
  type: string;
  color: string;
}

export const DISEASES: DiseaseOption[] = [
  { api: 'COVID-19', name: 'COVID-19', type: 'Coronavirus', color: '#f97316' },
  { api: 'Ebola', name: 'Ebola', type: 'Viral Hemorrhagic Fever', color: '#ef4444' },
  { api: 'H1N1', name: 'H1N1 Influenza', type: 'Pandemic Influenza', color: '#22c55e' },
  { api: 'SARS', name: 'SARS', type: 'Coronavirus', color: '#eab308' },
  { api: 'Nipah', name: 'Nipah', type: 'Henipavirus', color: '#a855f7' },
  { api: 'Marburg', name: 'Marburg', type: 'Viral Hemorrhagic Fever', color: '#ec4899' },
];

export const PIPELINE_STEPS = [
  { label: 'Fetching outbreak data...', status: 'pending' as const },
  { label: 'Running R0Predictor...', status: 'pending' as const },
  { label: 'Running BedPredictor...', status: 'pending' as const },
  { label: 'Running MortalityPredictor...', status: 'pending' as const },
  { label: 'Running ForecastPredictor...', status: 'pending' as const },
  { label: 'Computing risk score...', status: 'pending' as const },
  { label: 'Generating recommendations...', status: 'pending' as const },
];

interface Props {
  disease: DiseaseOption;
  onSelectDisease: (d: DiseaseOption) => void;
  states: string[];
  selectedState: string;
  onSelectState: (s: string) => void;
  year: number;
  onChangeYear: (y: number) => void;
  manualR0: number | null;
  onChangeManualR0: (v: number | null) => void;
  error: string;
  loading: boolean;
  onRun: () => void;
}

export default function ScenarioControls({
  disease,
  onSelectDisease,
  states,
  selectedState,
  onSelectState,
  year,
  onChangeYear,
  manualR0,
  onChangeManualR0,
  error,
  loading,
  onRun,
}: Props) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4 h-full">
        <p className="text-xs font-mono text-[var(--color-text-muted)] uppercase tracking-wider mb-3">Step 1: Select Disease</p>
        <div className="grid grid-cols-2 gap-2.5">
          {DISEASES.map((d) => (
            <button
              key={d.api}
              onClick={() => onSelectDisease(d)}
              className={`px-3.5 py-2.5 rounded-lg border text-left transition-all ${
                d.api === disease.api
                  ? 'border-[var(--color-accent-cyan)] bg-[var(--color-accent-cyan)]/10 text-[var(--color-accent-cyan)] shadow-[0_0_12px_rgba(0,240,255,0.1)]'
                  : 'border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]'
              }`}
              style={{
                transform: d.api === disease.api ? 'scale(1.02)' : 'scale(1)',
                transition: 'transform 200ms cubic-bezier(0.34,1.56,0.64,1)',
              }}
            >
              <p className="text-[13px] font-medium">{d.name}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4 space-y-3 h-full flex flex-col justify-between">
        <p className="text-xs font-mono text-[var(--color-text-muted)] uppercase tracking-wider">Step 2: Parameters</p>
        <div className="space-y-2">
          <label className="text-[13px] text-[var(--color-text-secondary)]">State</label>
          <select
            value={selectedState}
            onChange={(e) => onSelectState(e.target.value)}
            className="w-full bg-[var(--color-bg-primary)] border border-[var(--color-border)] text-base rounded-lg px-3 py-2.5 text-[var(--color-text-primary)] focus:border-[var(--color-accent-cyan)] outline-none"
          >
            <option value="">Select...</option>
            {states.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>

        {manualR0 === null && (
          <div className="space-y-1">
            <label className="text-[13px] text-[var(--color-text-secondary)]">
              Year: <span className="text-[var(--color-accent-cyan)] font-mono">{year}</span>
            </label>
            <input
              type="range"
              min="2020"
              max="2040"
              value={year}
              onChange={(e) => onChangeYear(Number(e.target.value))}
              className="w-full accent-[var(--color-accent-cyan)]"
            />
            <div className="flex justify-between text-xs text-[var(--color-text-muted)] font-mono">
              <span>2020</span>
              <span>2040</span>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-[13px] text-[var(--color-text-secondary)]">R₀ Mode</label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onChangeManualR0(null)}
              className={`px-3 py-2 rounded-lg border text-center text-xs font-mono transition-all ${
                manualR0 === null
                  ? 'border-[var(--color-accent-cyan)] bg-[var(--color-accent-cyan)]/10 text-[var(--color-accent-cyan)] shadow-[0_0_8px_rgba(0,240,255,0.1)]'
                  : 'border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              Auto (ML)
            </button>
            <button
              onClick={() => onChangeManualR0(manualR0 ?? 2.5)}
              className={`px-3 py-2 rounded-lg border text-center text-xs font-mono transition-all ${
                manualR0 !== null
                  ? 'border-[var(--color-accent-violet)] bg-[var(--color-accent-violet)]/10 text-[var(--color-accent-violet)] shadow-[0_0_8px_rgba(168,85,247,0.1)]'
                  : 'border-[var(--color-border-subtle)] text-[var(--color-text-muted)] hover:border-[var(--color-border-strong)]'
              }`}
            >
              Manual
            </button>
          </div>
          {manualR0 !== null && (
            <div className="pt-1 space-y-1">
              <label className="text-[13px] text-[var(--color-text-secondary)]">
                R₀ Value: <span className="text-[var(--color-accent-violet)] font-mono">{manualR0.toFixed(1)}</span>
              </label>
              <input
                type="range"
                min="0.1"
                max="10"
                step="0.1"
                value={manualR0}
                onChange={(e) => onChangeManualR0(Number(e.target.value))}
                className="w-full accent-[var(--color-accent-violet)]"
              />
              <div className="flex justify-between text-xs text-[var(--color-text-muted)] font-mono">
                <span>0.1</span>
                <span>{manualR0 < 3 ? 'Low' : manualR0 < 6 ? 'Moderate' : 'High'}</span>
                <span>10.0</span>
              </div>
            </div>
          )}
        </div>

        {error && (
          <p className="text-sm text-[var(--color-accent-rose)] bg-[var(--color-accent-rose)]/10 rounded-lg px-3 py-2">{error}</p>
        )}
        <Button variant="primary" className="w-full justify-center" onClick={onRun} isLoading={loading}>
          {loading ? 'Simulating...' : manualR0 !== null ? 'Run Manual Scenario' : `Run ${year} Scenario`}
        </Button>

        <div className="pt-3 border-t border-[var(--color-border-subtle)] space-y-1.5 text-xs font-mono">
          <div className="flex justify-between text-[var(--color-text-muted)]">
            <span>Disease</span>
            <span className="text-[var(--color-text-primary)]">{disease.name}</span>
          </div>
          <div className="flex justify-between text-[var(--color-text-muted)]">
            <span>Models</span>
            <StatusBadge status={manualR0 !== null ? 'estimated' : 'ml_model'} label={manualR0 !== null ? 'Manual R₀' : '7 ML Ensemble'} />
          </div>
        </div>
      </div>
    </div>
  );
}
