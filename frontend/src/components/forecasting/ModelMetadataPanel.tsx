import StatusBadge from '../ui/StatusBadge';

interface Props {
  status?: string;
  scenarioCount: number;
}

export default function ModelMetadataPanel({ status, scenarioCount }: Props) {
  const isMl = !status || status === 'ml_model';
  return (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4 space-y-2">
      <p className="text-[10px] font-mono text-[var(--color-text-muted)] uppercase tracking-wider">Model Intelligence</p>
      <div className="space-y-1.5 text-sm">
        <div className="flex justify-between">
          <span className="text-[var(--color-text-muted)]">Algorithm</span>
          <span className="text-[var(--color-text-primary)] font-mono">{isMl ? 'GradientBoosting' : 'DB Linear Trend'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-text-muted)]">Features</span>
          <span className="text-[var(--color-text-primary)] font-mono">{isMl ? '11 engineered' : '3-mo SQL slope'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-text-muted)]">Held-out Test R²</span>
          <span className="text-[var(--color-text-primary)] font-mono">{isMl ? '0.80' : 'N/A'}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-text-muted)]">Horizon</span>
          <span className="text-[var(--color-text-primary)] font-mono">Up to 24 months</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[var(--color-text-muted)]">Data Source</span>
          <StatusBadge status={(status as 'ml_model' | 'db_trend' | 'estimated') || 'ml_model'} />
        </div>
      </div>
      {scenarioCount > 1 && (
        <p className="text-[10px] font-mono text-[var(--color-accent-cyan)] pt-2 border-t border-[var(--color-border-subtle)]">
          {scenarioCount} scenarios active
        </p>
      )}
    </div>
  );
}
