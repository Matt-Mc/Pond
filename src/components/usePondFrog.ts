import { useLayoutEffect, useRef, useState } from 'react';
import { advanceFrog, createFrog, frogFrame, frogFrameDelay } from '../lib/frogMotion';
import type { FrogConditions, FrogFrame } from '../lib/frogSceneTypes';

const maxFrameDeltaMs = 64;

export default function usePondFrog({ light, motion }: FrogConditions): FrogFrame {
  const [state, setState] = useState(() => createFrog({ light, motion }));
  const latest = useRef(state);

  useLayoutEffect(() => {
    const conditions = { light, motion };
    let stopped = false;
    let frameId: number | undefined;
    let restTimer: ReturnType<typeof setTimeout> | undefined;

    function update(deltaMs: number) {
      const next = advanceFrog(latest.current, conditions, deltaMs);
      if (next === latest.current) return;
      latest.current = next;
      setState(next);
    }

    function schedule(previous: number) {
      const delay = frogFrameDelay(latest.current);
      if (stopped || delay === null) return;

      if (delay > 0) {
        restTimer = setTimeout(() => {
          update(delay);
          schedule(performance.now());
        }, delay);
        return;
      }

      frameId = requestAnimationFrame((now) => {
        update(Math.min(maxFrameDeltaMs, now - previous));
        schedule(now);
      });
    }

    update(0);
    schedule(performance.now());
    return () => {
      stopped = true;
      if (frameId !== undefined) cancelAnimationFrame(frameId);
      if (restTimer !== undefined) clearTimeout(restTimer);
    };
  }, [light, motion]);

  return frogFrame(advanceFrog(state, { light, motion }, 0));
}
