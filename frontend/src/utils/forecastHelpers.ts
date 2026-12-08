import type { BedForecastResponse, ForecastDataPoint } from '../types/api';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const WARD_TYPES = ['General', 'ICU', 'Maternity', 'Emergency'];
export const SCENARIO_COLORS = [
  'var(--color-accent-cyan)',
  'var(--color-accent-violet)',
  'var(--color-accent-emerald)',
];

export interface ScenarioDataPoint {
  month: string;
  timestamp: number;
  predicted: number;
  range: [number, number];
}

export interface ScenarioData {
  id: number;
  wardType: string;
  pandemicMode: boolean;
  surgePct: number;
  color: string;
  label: string;
  data: ScenarioDataPoint[];
}

export interface CombinedDataRow {
  month: string;
  timestamp: number;
  [key: string]: string | number | [number, number] | undefined;
}

export function transformForecastData(
  result: BedForecastResponse,
  selectedYear: number,
  pandemicMode: boolean,
  surgePct: number
): ScenarioDataPoint[] {
  let forecast = result.forecast || [];
  const nested = forecast[0] as (ForecastDataPoint & { forecast?: ForecastDataPoint[] }) | undefined;
  if (nested?.forecast) forecast = nested.forecast;

  const sf = pandemicMode ? 1 + surgePct / 100 : 1;
  return forecast.map((f: ForecastDataPoint, i: number) => ({
    month: f.year
      ? `${(f.month_name || MONTHS[(f.month || 1) - 1] || '').slice(0, 3)} ${f.year}`
      : (f.month_name || (f.month ? String(f.month) : '')),
    timestamp: (f.year || selectedYear) * 12 + (f.month || i + 1),
    predicted: Math.round((f.predicted_beds || 0) * sf),
    range: [
      Math.round(((f as unknown as Record<string, number>).lower_bound || (f.predicted_beds || 0) * 0.9) * sf),
      Math.round(((f as unknown as Record<string, number>).upper_bound || (f.predicted_beds || 0) * 1.1) * sf),
    ] as [number, number],
  }));
}

export function combineScenarios(scenarios: ScenarioData[]): CombinedDataRow[] {
  if (scenarios.length === 0) return [];
  const map = new Map<string, CombinedDataRow>();
  scenarios.forEach((s, idx) => {
    s.data.forEach((d) => {
      if (!map.has(d.month)) {
        map.set(d.month, { month: d.month, timestamp: d.timestamp });
      }
      const existing = map.get(d.month)!;
      existing[`s_${s.id}`] = d.predicted;
      if (idx === 0) existing['primary_range'] = d.range;
    });
  });
  return Array.from(map.values()).sort((a, b) => a.timestamp - b.timestamp);
}
