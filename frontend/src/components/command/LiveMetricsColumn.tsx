import { BedDouble, Activity, Building2, Sparkles, MapPin, Users } from 'lucide-react';
import MetricCard from '../ui/MetricCard';
import SkeletonLoader from '../ui/SkeletonLoader';
import type { StatsResponse, LocationStatsResponse } from '../../types/api';

const SPARKLINE_DATA = [65, 72, 68, 78, 82, 76, 80, 85, 82, 88, 84, 90];

interface Props {
  stats: StatsResponse | null;
  locationStats: LocationStatsResponse | null;
  isLoading: boolean;
}

export default function LiveMetricsColumn({ stats, locationStats, isLoading }: Props) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] font-mono text-[var(--color-text-muted)] uppercase tracking-widest">Live Metrics</p>
      {isLoading ? (
        <SkeletonLoader variant="stat-card" rows={6} />
      ) : (
        <>
          <MetricCard label="Total Beds" value={stats?.beds || 0} icon={<BedDouble />} color="var(--color-accent-cyan)" sparklineData={SPARKLINE_DATA} suffix="" />
          <MetricCard label="Occupancy Rate" value={Math.round(locationStats?.beds?.avg_occupancy || 0)} icon={<Building2 />} color="var(--color-accent-amber)" suffix="%" />
          <MetricCard
            label="Avg Mortality"
            value={locationStats?.mortality?.avg_death_rate ? parseFloat(locationStats.mortality.avg_death_rate.toFixed(1)) : 0}
            icon={<Activity />}
            color="var(--color-accent-rose)"
            suffix="%"
          />
          <MetricCard label="Districts Covered" value={stats?.districts || 0} icon={<MapPin />} color="var(--color-accent-violet)" />
          <MetricCard label="States &amp; UTs" value={stats?.states || 0} icon={<Users />} color="var(--color-accent-amber)" />
          <MetricCard label="Hospital Records" value={stats?.hospitals || 0} icon={<Sparkles />} color="var(--color-accent-emerald)" suffix="" />
        </>
      )}
    </div>
  );
}
