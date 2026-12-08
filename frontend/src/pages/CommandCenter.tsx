import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Clock } from 'lucide-react';
import { getStats, getLocationStats, getStates } from '../api';
import { useApi } from '../hooks/useApi';
import { useISTClock } from '../hooks/useISTClock';
import { useSystemHealth } from '../hooks/useSystemHealth';
import { useKeyboardShortcut } from '../hooks/useKeyboardShortcut';
import type { StatsResponse, LocationStatsResponse } from '../types/api';
import CommandPalette from '../components/ui/CommandPalette';
import LiveMetricsColumn from '../components/command/LiveMetricsColumn';
import RegionalBedsChart, { type RegionChartPoint } from '../components/command/RegionalBedsChart';
import IntelligenceFeed, { generateAlerts, type AlertItem } from '../components/command/IntelligenceFeed';

export default function CommandCenter() {
  useEffect(() => { document.title = 'Command Center | HOSPi'; }, []);
  const navigate = useNavigate();
  const istTime = useISTClock();
  const health = useSystemHealth();
  const [commandOpen, setCommandOpen] = useState(false);
  const [regionChartData, setRegionChartData] = useState<RegionChartPoint[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const statsApi = useApi(() => getStats<StatsResponse>(), []);
  const locApi = useApi(() => getLocationStats<LocationStatsResponse>('', '').catch(() => null), []);

  useKeyboardShortcut('k', () => setCommandOpen(true), ['meta']);
  useKeyboardShortcut('k', () => setCommandOpen(true), ['ctrl']);

  useEffect(() => {
    if (statsApi.state.status === 'success' || locApi.state.status === 'success') {
      const s = statsApi.state.status === 'success' ? statsApi.state.data : null;
      const l = locApi.state.status === 'success' ? locApi.state.data : null;
      setAlerts(generateAlerts(s, l));
    }
  }, [statsApi.state.status, locApi.state.status]);

  useEffect(() => {
    getStates<string[]>()
      .then(async (states) => {
        const results = await Promise.allSettled(
          states.slice(0, 10).map((s) => getLocationStats<LocationStatsResponse>(s, '').catch(() => null)),
        );
        const data = results
          .filter((r) => r.status === 'fulfilled' && r.value)
          .map((r) => (r as PromiseFulfilledResult<LocationStatsResponse>).value)
          .filter(Boolean)
          .map((d) => ({
            name: d.state || 'Unknown',
            beds: d.beds?.total_beds || 0,
            hospitals: d.hospitals?.total || 0,
            occupancy: d.beds?.avg_occupancy || 0,
          }));
        setRegionChartData(data);
      })
      .catch(() => {});
  }, []);

  const stats = statsApi.state.status === 'success' ? statsApi.state.data : null;
  const locationStats = locApi.state.status === 'success' ? locApi.state.data : null;
  const isLoading = statsApi.state.status === 'loading' || locApi.state.status === 'loading';

  const healthDots: Array<{ label: string; ok: boolean }> = [
    { label: 'API', ok: health.api },
    { label: 'DB', ok: health.db },
    { label: 'ML', ok: health.ml },
  ];

  return (
    <>
      {commandOpen && (
        <CommandPalette
          onRunForecast={(s) => navigate(s ? `/dashboard/beds?state=${encodeURIComponent(s)}` : '/dashboard/beds')}
          onRunPandemic={() => navigate('/dashboard/pandemic')}
        />
      )}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Mission Control</h1>
            <p className="text-sm text-[var(--color-text-muted)] mt-0.5">Real-time healthcare intelligence · India</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]">
              <Clock className="w-3.5 h-3.5 text-[var(--color-accent-cyan)]" />
              <span className="text-sm font-mono font-medium text-[var(--color-text-primary)]">{istTime}</span>
              <span className="text-[10px] text-[var(--color-text-muted)] font-mono">IST</span>
            </div>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)]">
              {healthDots.map((dot) => (
                <span key={dot.label} className="flex items-center gap-1 text-[10px] font-mono text-[var(--color-text-muted)]">
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{
                      background: dot.ok ? 'var(--color-accent-emerald)' : 'var(--color-accent-rose)',
                      boxShadow: dot.ok ? '0 0 6px var(--color-accent-emerald)' : 'none',
                    }}
                  />
                  {dot.label}
                </span>
              ))}
            </div>
            <button
              onClick={() => setCommandOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] text-[11px] text-[var(--color-text-muted)] font-mono hover:text-[var(--color-text-primary)] hover:border-[var(--color-border-strong)] transition-all"
            >
              <Sparkles className="w-3 h-3" /> ⌘K
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr_300px] gap-5">
          <LiveMetricsColumn stats={stats} locationStats={locationStats} isLoading={isLoading} />
          <RegionalBedsChart regionChartData={regionChartData} />
          <IntelligenceFeed alerts={alerts} />
        </div>
      </div>
    </>
  );
}
