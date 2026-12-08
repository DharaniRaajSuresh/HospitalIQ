import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ShieldAlert, AlertTriangle } from 'lucide-react';
import { getPatient, getPatientRisk, getViruses } from '../api';
import { PatientDetailData, PatientRiskResponse } from '../types/api';
import { PipelineStepDef, usePipelineAnimation } from '../hooks/usePipelineAnimation';
import PatientIdentityCard from '../components/patients/PatientIdentityCard';
import PatientRiskPanel, { VirusRecord } from '../components/patients/PatientRiskPanel';
import PatientTimelinePanel from '../components/patients/PatientTimelinePanel';

const PIPELINE_STEPS: readonly PipelineStepDef[] = [
  { label: 'Loading patient profile...', status: 'pending' },
  { label: 'Running RandomForest model...', status: 'pending' },
  { label: 'Running GradientBoosting model...', status: 'pending' },
  { label: 'Running XGBoost model...', status: 'pending' },
  { label: 'Ensemble aggregation...', status: 'pending' },
  { label: 'Computing risk score...', status: 'pending' },
];

const FALLBACK_VIRUSES: VirusRecord[] = [
  { id: 1, virusName: 'COVID-19', fatalityRate: 0.02, reproductiveRate: 2.5, vaccineAvailable: true, treatmentAvailable: true, transmissionMode: 'Airborne', incubationPeriodDays: 5 },
  { id: 2, virusName: 'Ebola', fatalityRate: 0.67, reproductiveRate: 1.8, vaccineAvailable: true, treatmentAvailable: false, transmissionMode: 'Contact', incubationPeriodDays: 8 },
  { id: 3, virusName: 'H1N1', fatalityRate: 0.02, reproductiveRate: 1.5, vaccineAvailable: true, treatmentAvailable: true, transmissionMode: 'Airborne', incubationPeriodDays: 4 },
  { id: 4, virusName: 'Marburg', fatalityRate: 0.88, reproductiveRate: 1.3, vaccineAvailable: false, treatmentAvailable: false, transmissionMode: 'Contact', incubationPeriodDays: 10 },
  { id: 5, virusName: 'Nipah', fatalityRate: 0.75, reproductiveRate: 0.5, vaccineAvailable: false, treatmentAvailable: false, transmissionMode: 'Contact', incubationPeriodDays: 14 },
  { id: 6, virusName: 'SARS', fatalityRate: 0.10, reproductiveRate: 3.0, vaccineAvailable: false, treatmentAvailable: true, transmissionMode: 'Airborne', incubationPeriodDays: 5 },
];

export default function PatientDetail() {
  useEffect(() => {
    document.title = 'Patient Detail | HOSPi';
  }, []);
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<PatientDetailData | null>(null);
  const [viruses, setViruses] = useState<VirusRecord[]>([]);
  const [virus, setVirus] = useState('COVID-19');
  const [risk, setRisk] = useState<PatientRiskResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [riskLoading, setRiskLoading] = useState(false);
  const [error, setError] = useState('');

  const { steps: pipelineSteps, start: startPipeline, complete: completePipeline, stop: stopPipeline } =
    usePipelineAnimation(PIPELINE_STEPS, riskLoading, 350);

  useEffect(() => {
    getViruses<{ viruses: Record<string, unknown>[] }>()
      .then((res) => {
        if (res.viruses?.length) {
          const mapped: VirusRecord[] = res.viruses.map((v) => ({
            id: Number(v.id),
            virusName: (v.virusName || v.virus_name) as string,
            fatalityRate: (v.fatalityRate !== undefined ? v.fatalityRate : v.fatality_rate) as number | null,
            reproductiveRate: (v.reproductiveRate !== undefined ? v.reproductiveRate : v.reproductive_rate) as number | null,
            vaccineAvailable: (v.vaccineAvailable !== undefined ? v.vaccineAvailable : v.vaccine_available) as boolean | null,
            treatmentAvailable: (v.treatmentAvailable !== undefined ? v.treatmentAvailable : v.treatment_available) as boolean | null,
            transmissionMode: (v.transmissionMode || v.transmission_mode) as string | null,
            incubationPeriodDays: (v.incubationPeriodDays !== undefined ? v.incubationPeriodDays : v.incubation_period_days) as number | null,
          }));
          setViruses(mapped);
          setVirus(mapped[0].virusName);
        }
      })
      .catch(() => setViruses(FALLBACK_VIRUSES));
  }, []);

  useEffect(() => {
    if (!id) return;
    getPatient<PatientDetailData>(id)
      .then(setData)
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const computeRisk = () => {
    if (!id) return;
    setRiskLoading(true);
    setRisk(null);
    startPipeline();

    getPatientRisk<PatientRiskResponse>(id, virus)
      .then((d) => {
        setRisk(d);
        completePipeline();
      })
      .catch((e: Error) => {
        setError(e.message);
        stopPipeline();
      })
      .finally(() => setRiskLoading(false));
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-6 h-6 border-2 border-[var(--color-accent-cyan)] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  if (!data) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-[var(--color-text-muted)]">
        <ShieldAlert className="w-6 h-6 mr-2 opacity-50" /> Patient not found
      </div>
    );
  }

  const patient = ('patient' in data ? (data as unknown as Record<string, unknown>).patient : data) as Record<string, unknown>;
  const root = data as unknown as Record<string, unknown>;

  return (
    <div className="space-y-4">
      <Link
        to="/dashboard/patients"
        className="inline-flex items-center gap-1.5 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-accent-cyan)] transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Patients
      </Link>

      {error && (
        <div className="flex items-center gap-2 text-sm text-[var(--color-accent-rose)] bg-[var(--color-accent-rose)]/10 rounded-lg px-3 py-2">
          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr_280px] gap-4">
        <PatientIdentityCard
          patientId={Number(patient.id || root.id || 0)}
          patientName={String(patient.patient_name || root.patient_name || 'Unknown')}
          age={(patient.age ?? root.age) as number | string | null}
          gender={String(patient.gender || root.gender || 'N/A')}
          bloodGroup={String(patient.blood_group || root.blood_group || 'N/A')}
          dob={String(patient.dob || root.dob || 'N/A')}
          state={String(patient.state || root.state || 'N/A')}
          district={String(patient.district || root.district || 'N/A')}
          contact={String(patient.contact || root.contact || 'N/A')}
          preExisting={String(patient.pre_existing_conditions || root.pre_existing_conditions || '')}
        />

        <PatientRiskPanel
          viruses={viruses}
          virus={virus}
          onVirusChange={setVirus}
          onAssess={computeRisk}
          riskLoading={riskLoading}
          pipelineSteps={pipelineSteps}
          risk={risk}
        />

        <PatientTimelinePanel
          vaccineHistory={data.vaccine_history || []}
          travelHistory={data.travel_history || []}
          familyHistory={data.family_history || []}
        />
      </div>
    </div>
  );
}
