import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import type { StatsResponse, LocationStatsResponse } from '../../types/api';

export interface AlertItem {
  id: number;
  severity: 'critical' | 'warning' | 'info' | 'success';
  message: string;
  state: string;
  time: string;
}

const SEVERITY_CONFIG = {
  critical: { color: 'var(--color-accent-rose)', icon: '🔴' },
  warning: { color: 'var(--color-accent-amber)', icon: '⚠️' },
  info: { color: 'var(--color-accent-cyan)', icon: 'ℹ️' },
  success: { color: 'var(--color-accent-emerald)', icon: '✅' },
} as const;

export function generateAlerts(stats: StatsResponse | null, locationStats: LocationStatsResponse | null): AlertItem[] {
  const alerts: AlertItem[] = [];
  if (stats) {
    alerts.push(
      { id: 1, severity: 'info', message: `${stats.districts} districts across ${stats.states} states tracked`, state: 'All India', time: '2 min ago' },
      { id: 2, severity: 'success', message: `${stats.beds.toLocaleString()} bed records processed`, state: 'System', time: '5 min ago' },
      { id: 3, severity: 'info', message: `${stats.mortality_records.toLocaleString()} mortality records analyzed`, state: 'System', time: '8 min ago' },
    );
  }
  if (locationStats?.hospitals) {
    const sr = locationStats.hospitals.avg_success_rate;
    if (sr && sr > 75) alerts.push({ id: 4, severity: 'success', message: `National avg success rate: ${sr.toFixed(1)}%`, state: 'All India', time: '12 min ago' });
  }
  if (locationStats?.beds) {
    const occ = locationStats.beds.avg_occupancy;
    if (occ && occ > 80) alerts.push({ id: 5, severity: 'warning', message: `Bed occupancy at ${occ.toFixed(1)}% — above threshold`, state: 'All India', time: '15 min ago' });
  }
  return alerts;
}

interface Props {
  alerts: AlertItem[];
}

export default function IntelligenceFeed({ alerts }: Props) {
  const navigate = useNavigate();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-[10px] font-mono text-[var(--color-text-muted)] uppercase tracking-widest">Intelligence Feed</p>
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--color-accent-cyan)] opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--color-accent-cyan)]" />
        </span>
      </div>
      <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
        {alerts.map((alert, idx) => {
          const cfg = SEVERITY_CONFIG[alert.severity];
          return (
            <motion.div
              key={alert.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-3"
            >
              <div className="flex items-start gap-2.5">
                <span className="text-xs mt-0.5">{cfg.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-[var(--color-text-primary)] leading-relaxed">{alert.message}</p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: `${cfg.color}15`, color: cfg.color }}>{alert.state}</span>
                    <span className="text-[10px] text-[var(--color-text-muted)]">{alert.time}</span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
      <button
        onClick={() => navigate('/dashboard/analytics')}
        className="w-full text-[10px] font-mono text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors py-2 border-t border-[var(--color-border-subtle)]"
      >
        View All Intelligence →
      </button>
    </div>
  );
}
