import { Syringe, Plane, Users, AlertTriangle } from 'lucide-react';
import { FamilyRecord, TravelRecord, VaccineRecord } from '../../types/api';

interface PatientTimelinePanelProps {
  vaccineHistory: VaccineRecord[];
  travelHistory: TravelRecord[];
  familyHistory: FamilyRecord[];
}

export default function PatientTimelinePanel({
  vaccineHistory,
  travelHistory,
  familyHistory,
}: PatientTimelinePanelProps) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
          <Syringe className="w-3.5 h-3.5 text-emerald-400" />
          Vaccines <span className="text-[var(--color-text-muted)] font-normal">({vaccineHistory.length})</span>
        </h3>
        {vaccineHistory.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No vaccination records</p>
        ) : (
          <div className="space-y-2">
            {vaccineHistory.map((v, i) => (
              <div key={i} className="flex items-center gap-3 py-2 border-b border-[var(--color-border-subtle)] last:border-0">
                <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
                  <Syringe className="w-3 h-3 text-emerald-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">{v.vaccine_name}</p>
                  <p className="text-xs text-[var(--color-text-muted)] font-mono">
                    {v.virus_name || 'General'} · Dose {v.dose_number}
                    {v.vaccination_date ? ` · ${v.vaccination_date}` : ''}
                  </p>
                </div>
                {v.effectiveness !== undefined && (
                  <span className="text-xs font-mono text-emerald-400">{(v.effectiveness * 100).toFixed(0)}%</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
          <Plane className="w-3.5 h-3.5 text-cyan-400" />
          Travel <span className="text-[var(--color-text-muted)] font-normal">({travelHistory.length})</span>
        </h3>
        {travelHistory.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No travel records</p>
        ) : (
          <div className="space-y-2">
            {travelHistory.map((t, i) => (
              <div key={i} className="flex items-center gap-3 py-2 border-b border-[var(--color-border-subtle)] last:border-0">
                <div className="w-6 h-6 rounded-full bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center flex-shrink-0">
                  <Plane className="w-3 h-3 text-cyan-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">
                    {t.from_location} → {t.to_location}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] font-mono">
                    {t.travel_date || ''}
                    {t.return_date ? ` to ${t.return_date}` : ''}
                    {t.purpose ? ` · ${t.purpose}` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-4">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2 mb-3">
          <Users className="w-3.5 h-3.5 text-violet-400" />
          Family <span className="text-[var(--color-text-muted)] font-normal">({familyHistory.length})</span>
        </h3>
        {familyHistory.length === 0 ? (
          <p className="text-sm text-[var(--color-text-muted)]">No family history records</p>
        ) : (
          <div className="space-y-2">
            {familyHistory.map((f, i) => (
              <div key={i} className="flex items-center gap-3 py-2 border-b border-[var(--color-border-subtle)] last:border-0">
                <div className="w-6 h-6 rounded-full bg-violet-500/10 border border-violet-500/20 flex items-center justify-center flex-shrink-0">
                  <Users className="w-3 h-3 text-violet-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white truncate">
                    <span className="text-[var(--color-text-muted)]">{f.relationship}:</span> {f.condition}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)] font-mono">
                    Age {f.age_at_diagnosis || '?'}
                    {f.is_deceased ? ' · Deceased' : ''}
                  </p>
                </div>
                {f.is_deceased && <AlertTriangle className="w-3.5 h-3.5 text-[var(--color-accent-rose)] flex-shrink-0" />}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
