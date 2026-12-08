import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface PipelineStepDef {
  label: string;
  status: 'pending' | 'running' | 'done';
}

export function usePipelineAnimation(
  baseSteps: readonly PipelineStepDef[],
  isRunning: boolean,
  intervalMs: number = 350,
) {
  const [step, setStep] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const total = baseSteps.length;

  const stopTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => stopTimer, [stopTimer]);

  const start = useCallback(() => {
    stopTimer();
    setStep(0);
    intervalRef.current = setInterval(() => {
      setStep((prev) => {
        if (prev >= total - 1) {
          stopTimer();
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
  }, [intervalMs, stopTimer, total]);

  const complete = useCallback(() => {
    stopTimer();
    setStep(total);
  }, [stopTimer, total]);

  const steps = useMemo(
    () =>
      baseSteps.map((s, i) => ({
        ...s,
        status:
          i < step
            ? ('done' as const)
            : i === step && step < total && isRunning
              ? ('running' as const)
              : s.status,
      })),
    [baseSteps, isRunning, step, total],
  );

  return { step, steps, start, complete, stop: stopTimer };
}
