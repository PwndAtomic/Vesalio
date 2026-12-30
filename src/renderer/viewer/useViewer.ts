// React hook that owns the viewer engine's lifetime and mirrors its state.
import { useEffect, useRef, useState } from 'react';
import type { Bootstrap } from '../../shared/types';
import { ViewerEngine, type SmokeReport } from './engine';
import type { ViewerState } from './state';
import { publishTourState } from '../extras/noticeQueue';

export interface ViewerReport extends SmokeReport { webgl: boolean }

export function useViewer(boot: Bootstrap | null, theme: 'dark' | 'light', onReport: (r: ViewerReport) => void) {
  const stageRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<ViewerEngine | null>(null);
  const [state, setState] = useState<ViewerState | null>(null);
  const reportRef = useRef(onReport);
  reportRef.current = onReport;

  useEffect(() => {
    if (!boot || !stageRef.current || !labelRef.current) return;
    let eng: ViewerEngine;
    try {
      eng = new ViewerEngine({ container: stageRef.current, labelHost: labelRef.current, boot, theme, onState: (next) => { setState(next); publishTourState(next); } });
    } catch (e) {
      reportRef.current({ webgl: false, rendered: false, modelsLoaded: [], fallbackSkeleton: false, triangles: 0, error: String(e) });
      return;
    }
    setEngine(eng);
    eng.start()
      .then((r) => reportRef.current({ ...r, webgl: true }))
      .catch((e: unknown) => reportRef.current({ webgl: true, rendered: false, modelsLoaded: [], fallbackSkeleton: false, triangles: 0, error: String(e) }));
    return () => { eng.dispose(); setEngine(null); setState(null); publishTourState(null); };
    // The engine is created once per bootstrap; theme changes are applied by the effect below.
  }, [boot]);

  useEffect(() => { engine?.setTheme(theme); }, [engine, theme]);

  return { stageRef, labelRef, engine, state };
}
