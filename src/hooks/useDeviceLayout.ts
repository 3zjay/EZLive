'use client';

import { useState, useEffect } from 'react';

export type DeviceLayoutMode = 'phone-portrait' | 'phone-landscape' | 'tablet-desktop';

export interface DeviceLayoutState {
  mode: DeviceLayoutMode;
  isPhone: boolean;
  isPhonePortrait: boolean;
  isPhoneLandscape: boolean;
  width: number;
  height: number;
}

/**
 * Classifies viewport strictly by shortest edge so:
 * - Unfolded Galaxy Z Fold (~673–768px short edge), iPad Mini/Air/Pro (744–1024px),
 *   Android tablets (>=720px), and Desktop/Laptops ALWAYS stay in 'tablet-desktop'.
 * - iPhones (375–440px), Android phones (360–450px), and Fold cover screen (~344px)
 *   get dedicated 'phone-portrait' / 'phone-landscape' studio shells.
 */
function classifyViewport(width: number, height: number): DeviceLayoutMode {
  const shortEdge = Math.min(width, height);
  if (shortEdge < 540) {
    return height >= width ? 'phone-portrait' : 'phone-landscape';
  }
  return 'tablet-desktop';
}

function readViewportSize(): { width: number; height: number } {
  const vv = window.visualViewport;
  const width = Math.round(vv?.width || window.innerWidth);
  const height = Math.round(vv?.height || window.innerHeight);
  return { width, height };
}

export function useDeviceLayout(): DeviceLayoutState {
  const [dims, setDims] = useState<{ width: number; height: number; mode: DeviceLayoutMode }>({
    width: 1280,
    height: 800,
    mode: 'tablet-desktop',
  });

  useEffect(() => {
    let timer1: ReturnType<typeof setTimeout> | null = null;
    let timer2: ReturnType<typeof setTimeout> | null = null;

    const clearTimers = () => {
      if (timer1) {
        clearTimeout(timer1);
        timer1 = null;
      }
      if (timer2) {
        clearTimeout(timer2);
        timer2 = null;
      }
    };

    const update = () => {
      const { width: w, height: h } = readViewportSize();
      const nextMode = classifyViewport(w, h);
      setDims((prev) =>
        prev.width === w && prev.height === h && prev.mode === nextMode
          ? prev
          : { width: w, height: h, mode: nextMode }
      );
    };

    // iOS Safari reports stale innerWidth/innerHeight synchronously on orientationchange,
    // then finishes swapping dimensions + collapsing the URL bar asynchronously.
    const handleOrientation = () => {
      update();
      clearTimers();
      timer1 = setTimeout(update, 120);
      timer2 = setTimeout(update, 350);
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', handleOrientation);

    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', update);
      vv.addEventListener('scroll', update);
    }

    const mql = window.matchMedia?.('(orientation: landscape)');
    const handleMql = () => handleOrientation();
    if (mql) {
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', handleMql);
      } else if (typeof (mql as MediaQueryList).addListener === 'function') {
        (mql as MediaQueryList).addListener(handleMql);
      }
    }

    return () => {
      clearTimers();
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', handleOrientation);
      if (vv) {
        vv.removeEventListener('resize', update);
        vv.removeEventListener('scroll', update);
      }
      if (mql) {
        if (typeof mql.removeEventListener === 'function') {
          mql.removeEventListener('change', handleMql);
        } else if (typeof (mql as MediaQueryList).removeListener === 'function') {
          (mql as MediaQueryList).removeListener(handleMql);
        }
      }
    };
  }, []);

  return {
    mode: dims.mode,
    isPhone: dims.mode !== 'tablet-desktop',
    isPhonePortrait: dims.mode === 'phone-portrait',
    isPhoneLandscape: dims.mode === 'phone-landscape',
    width: dims.width,
    height: dims.height,
  };
}
