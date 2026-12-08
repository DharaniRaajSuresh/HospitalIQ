import { Activity } from 'lucide-react';
import { getInitialColor, getInitials } from '../../utils/patientUtils';

interface PatientIdentityCardProps {
  patientId: number;
  patientName: string;
  age: number | string | null | undefined;
  gender: string;
  bloodGroup: string;
  dob: string;
  state: string;
  district: string;
  contact: string;
  preExisting: string;
}

export default function PatientIdentityCard({
  patientId,
  patientName,
  age,
  gender,
  bloodGroup,
  dob,
  state,
  district,
  contact,
  preExisting,
}: PatientIdentityCardProps) {
  return (
    <div className="rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-1)] p-5">
      <div className="flex flex-col items-center text-center">
        <div
          className={`w-20 h-20 rounded-full bg-gradient-to-br ${getInitialColor(patientId)} flex items-center justify-center text-2xl font-bold text-white mb-3`}
        >
          {getInitials(patientName)}
        </div>
        <h2 className="text-2xl font-bold text-white">{patientName}</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 w-full mt-4 text-sm">
          <div>
            <span className="text-[var(--color-text-muted)]">Age</span>
            <p className="text-white font-mono mt-0.5">{age || 'N/A'}</p>
          </div>
          <div>
            <span className="text-[var(--color-text-muted)]">Gender</span>
            <p className="text-white mt-0.5">{gender}</p>
          </div>
          <div>
            <span className="text-[var(--color-text-muted)]">Blood</span>
            <p className="text-white font-mono mt-0.5">{bloodGroup}</p>
          </div>
          <div>
            <span className="text-[var(--color-text-muted)]">DOB</span>
            <p className="text-white font-mono mt-0.5 text-xs">{dob}</p>
          </div>
          <div className="col-span-2">
            <span className="text-[var(--color-text-muted)]">State</span>
            <p className="text-white mt-0.5">
              {state}
              {district ? ` · ${district}` : ''}
            </p>
          </div>
          <div className="col-span-2">
            <span className="text-[var(--color-text-muted)]">Contact</span>
            <p className="text-white font-mono mt-0.5 text-xs break-all">{contact}</p>
          </div>
        </div>
        {preExisting && (
          <div className="mt-3 w-full">
            <div className="flex items-start gap-1.5 text-sm p-2.5 rounded-lg bg-[var(--color-accent-amber)]/10 border border-[var(--color-accent-amber)]/20">
              <Activity className="w-3.5 h-3.5 text-[var(--color-accent-amber)] mt-0.5 flex-shrink-0" />
              <div>
                <span className="text-[var(--color-text-muted)]">Pre-existing:</span>
                <p className="text-[var(--color-accent-amber)]">{preExisting}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
