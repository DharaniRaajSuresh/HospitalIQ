import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Settings2, Calendar, Building, ShieldAlert, Plus } from 'lucide-react';
import { getStates, getBedForecast } from '../api';
import { useApi } from '../hooks/useApi';
import type { BedForecastResponse } from '../types/api';
import Button from '../components/ui/Button';
import StateSelectDropdown from '../components/forecasting/StateSelectDropdown';
import ModelMetadataPanel from '../components/forecasting/ModelMetadataPanel';
import ForecastChartCard from '../components/forecasting/ForecastChartCard';
import {
  WARD_TYPES,
  SCENARIO_COLORS,
  transformForecastData,
  combineScenarios,
  type ScenarioData,
} from '../utils/forecastHelpers';

export default function ForecastingCenter() {
  useEffect(() => { document.title = 'Forecasting Center | HOSPi'; }, []);
  const statesApi = useApi(() => getStates<string[]>(), []);
  const [selectedState, setSelectedState] = useState('');
  const [wardType, setWardType] = useState('General');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [pandemicMode, setPandemicMode] = useState(false);
  const [surgePct, setSurgePct] = useState(50);
  const [scenarios, setScenarios] = useState<ScenarioData[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [showTable, setShowTable] = useState(false);
  const [error, setError] = useState('');

  const states = statesApi.state.status === 'success' ? statesApi.state.data : [];

  const runScenario = useCallback(async (wt: string, pm: boolean, sp: number, color: string, label: string) => {
    if (!selectedState) { setError('Select a state first'); return; }
    setError('');
    setIsRunning(true);
    try {
      const params: { state: string; ward_type: string; months_ahead: number; year?: string } = {
        state: selectedState,
        ward_type: wt,
        months_ahead: 12,
        year: String(selectedYear),
      };
      const result = await getBedForecast<BedForecastResponse>(params);
      const data = transformForecastData(result, selectedYear, pm, sp);
      const id = Date.now();
      setScenarios((prev) => [...prev, { id, wardType: wt, pandemicMode: pm, surgePct: sp, color, label, data }]);
    } catch (e: unknown) {
      setError((e as Error).message || 'An error occurred');
    }
    setIsRunning(false);
  }, [selectedState, selectedYear]);

  const removeScenario = (id: number) => setScenarios((prev) => prev.filter((s) => s.id !== id));

  const handleRun = () =>
    runScenario(
      wardType,
      pandemicMode,
      surgePct,
      SCENARIO_COLORS[scenarios.length % SCENARIO_COLORS.length],
      `${wardType} ${selectedYear}${pandemicMode ? ` +${surgePct}% surge` : ''}`
    );

  const combinedData = useMemo(() => combineScenarios(scenarios), [scenarios]);

  return (
    <div className="flex flex-col lg:flex-row gap-5 min-h-[calc(100vh-8rem)]">
      {/* LEFT — Controls */}
      <div className="w-full lg:w-[340px] flex-shrink-0 space-y-4">
        <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5 space-y-5">
          <div className="flex items-center gap-2 pb-3 border-b border-[var(--color-border-subtle)]">
            <Settings2 className="w-4 h-4 text-[var(--color-accent-cyan)]" />
            <h2 className="text-base font-semibold text-white">Intelligence Control</h2>
          </div>

          <div className="space-y-2">
            <label className="text-[13px] font-medium text-[var(--color-text-secondary)] flex items-center gap-1.5">
              <Building className="w-3.5 h-3.5" /> State
            </label>
            <StateSelectDropdown options={states} value={selectedState} onChange={setSelectedState} placeholder="Select a state..." />
          </div>

          <div className="space-y-2">
            <label className="text-[13px] font-medium text-[var(--color-text-secondary)]">Ward Type</label>
            <div className="flex gap-1 p-1 rounded-lg bg-[var(--color-bg-primary)] border border-[var(--color-border-subtle)]">
              {WARD_TYPES.map((wt) => (
                <button
                  key={wt}
                  onClick={() => setWardType(wt)}
                  className={`flex-1 px-2 py-1.5 text-sm font-medium rounded-md transition-all ${
                    wt === wardType
                      ? 'bg-[var(--color-accent-cyan)] text-black shadow-[0_0_12px_rgba(0,240,255,0.3)]'
                      : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                  title={`${wt}: historical data available`}
                >
                  {wt === 'General' ? 'Gen' : wt === 'Maternity' ? 'Mat' : wt.slice(0, 3)}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[13px] font-medium text-[var(--color-text-secondary)] flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="w-full bg-[var(--color-surface-2)] border border-[var(--color-border-subtle)] rounded-lg px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[var(--color-accent-cyan)]"
            >
              {Array.from({ length: 6 }, (_, i) => {
                const y = new Date().getFullYear() + i;
                return <option key={y} value={y} className="bg-[#0B1220] text-white">{y}</option>;
              })}
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t border-[var(--color-border-subtle)]">
            <button
              onClick={() => setPandemicMode(!pandemicMode)}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                pandemicMode
                  ? 'bg-[var(--color-accent-rose)]/15 text-[var(--color-accent-rose)] border border-[var(--color-accent-rose)]/30'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border border-[var(--color-border-subtle)]'
              }`}
            >
              <span className="flex items-center gap-2"><ShieldAlert className="w-3.5 h-3.5" />Pandemic Surge</span>
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-mono ${pandemicMode ? 'bg-[var(--color-accent-rose)]/20' : 'bg-[var(--color-surface-3)]'}`}>
                {pandemicMode ? 'ON' : 'OFF'}
              </span>
            </button>
            <AnimatePresence>
              {pandemicMode && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden space-y-2 pl-1"
                >
                  <div className="space-y-1">
                    <label className="text-xs text-[var(--color-text-muted)]">
                      Surge factor: <span className="text-[var(--color-accent-rose)] font-bold">{surgePct}%</span>
                    </label>
                    <input
                      type="range"
                      min="10"
                      max="200"
                      value={surgePct}
                      onChange={(e) => setSurgePct(Number(e.target.value))}
                      className="w-full accent-[var(--color-accent-rose)]"
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {error && (
            <p className="text-sm text-[var(--color-accent-rose)] bg-[var(--color-accent-rose)]/10 rounded-lg px-3 py-2">{error}</p>
          )}

          <Button variant="primary" className="w-full justify-center" onClick={handleRun} isLoading={isRunning}>
            {isRunning ? 'Running...' : 'Run Forecast'}
          </Button>
        </div>

        <ModelMetadataPanel status={scenarios.length > 0 ? 'ml_model' : undefined} scenarioCount={scenarios.length} />
      </div>

      {/* RIGHT — Chart */}
      <div className="flex-1 flex flex-col space-y-4">
        {scenarios.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {scenarios.map((s) => (
              <span
                key={s.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono font-medium"
                style={{ background: `${s.color}15`, color: s.color, border: `1px solid ${s.color}30` }}
              >
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.color }} />
                {s.label}
                <button onClick={() => removeScenario(s.id)} className="ml-0.5 hover:opacity-70">×</button>
              </span>
            ))}
            {scenarios.length < 3 && (
              <button
                onClick={handleRun}
                disabled={isRunning}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] text-[var(--color-text-muted)] border border-dashed border-[var(--color-border-subtle)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] transition-all"
              >
                <Plus className="w-3 h-3" /> Compare Scenario
              </button>
            )}
          </div>
        )}

        <ForecastChartCard
          scenarios={scenarios}
          combinedData={combinedData}
          selectedState={selectedState}
          isRunning={isRunning}
          showTable={showTable}
          onToggleTable={() => setShowTable((prev) => !prev)}
        />
      </div>
    </div>
  );
}
