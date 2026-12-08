import { useEffect, useState } from 'react';

export interface SystemHealth {
  api: boolean;
  db: boolean;
  ml: boolean;
}

export function useSystemHealth(intervalMs: number = 30000): SystemHealth {
  const [health, setHealth] = useState<SystemHealth>({ api: true, db: true, ml: true });

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/v1/health');
        const data = await res.json();
        setHealth({
          api: data.status === 'healthy',
          db: data.database === 'connected',
          ml: (data.models_loaded || 0) > 0,
        });
      } catch {
        setHealth({ api: false, db: false, ml: false });
      }
    };
    check();
    const id = setInterval(check, intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return health;
}
