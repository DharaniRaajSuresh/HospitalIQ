import { useState, useEffect } from 'react';
import { ShieldAlert, Download } from 'lucide-react';
import { getStates, getPandemicScenario } from '../api';
import { useApi } from '../hooks/useApi';
import { usePipelineAnimation } from '../hooks/usePipelineAnimation';
import type { PandemicScenarioResponse } from '../types/api';
import Button from '../components/ui/Button';
import PipelineVisualizer from '../components/ui/PipelineVisualizer';
import ScenarioControls, { DISEASES, PIPELINE_STEPS } from '../components/pandemic/ScenarioControls';
import ScenarioRiskCard from '../components/pandemic/ScenarioRiskCard';
import ScenarioResultsSection from '../components/pandemic/ScenarioResultsSection';
import { downloadCsv } from '../utils/exportCsv';

export default function PandemicScenario() {
  useEffect(() => { document.title = 'Pandemic Scenario | HOSPi'; }, []);

  const statesApi = useApi(() => getStates<string[]>(), []);
  const [disease, setDisease] = useState(DISEASES[0]);
  const [selectedState, setSelectedState] = useState('');
  const [year, setYear] = useState(2025);
  const [manualR0, setManualR0] = useState<number | null>(null);
  const [result, setResult] = useState<PandemicScenarioResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pipeline = usePipelineAnimation(PIPELINE_STEPS, loading, 400);
  const states = statesApi.state.status === 'success' ? statesApi.state.data : [];

  const handleRun = async () => {
    if (!selectedState) { setError('Select a state first'); return; }
    setError('');
    setLoading(true);
    setResult(null);
    pipeline.start();

    try {
      const data = await getPandemicScenario<PandemicScenarioResponse>(
        disease.api,
        selectedState,
        String(year),
        manualR0 ?? undefined
      );
      setResult(data);
      pipeline.complete();
    } catch (e: unknown) {
      setError((e as Error).message);
      pipeline.stop();
    }
    setLoading(false);
  };

  const chartData = (result?.monthly_breakdown || []).filter((m) => m.year === year);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[var(--color-accent-rose)]" />
            Pandemic Scenario Simulator
          </h1>
          <p className="text-sm text-[var(--color-text-muted)] mt-0.5">7-ML Model Orchestration · Disease Outbreak Intelligence</p>
        </div>
        <div className="flex items-center gap-3">
          {result && (
            <Button variant="ghost" icon={Download} onClick={() => downloadCsv(chartData, 'pandemic.csv')}>Export</Button>
          )}
        </div>
      </div>

      <ScenarioControls
        disease={disease}
        onSelectDisease={setDisease}
        states={states}
        selectedState={selectedState}
        onSelectState={setSelectedState}
        year={year}
        onChangeYear={setYear}
        manualR0={manualR0}
        onChangeManualR0={setManualR0}
        error={error}
        loading={loading}
        onRun={handleRun}
      />

      <div className="space-y-4 mt-5">
        {loading && <PipelineVisualizer steps={pipeline.steps} title="Model Pipeline" />}

        {!result && !loading && (
          <div className="flex flex-col items-center justify-center h-[400px] rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]">
            <ShieldAlert className="w-12 h-12 text-[var(--color-text-muted)] opacity-30 mb-3" />
            <p className="text-base text-[var(--color-text-muted)]">Select disease, state, and run a scenario</p>
          </div>
        )}

        {result && (
          <>
            <ScenarioRiskCard result={result} fallbackDisease={disease} />
            <ScenarioResultsSection result={result} chartData={chartData} disease={disease} />
          </>
        )}
      </div>
    </div>
  );
}
