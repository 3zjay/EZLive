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

export function useDeviceLayout(): DeviceLayoutState {
  const [dims, setDims] = useState<{ width: number; height: number; mode: DeviceLayoutMode }>({
    width: 1280,
    height: 800,
    mode: 'tablet-desktop',
  });

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextMode = classifyViewport(w, h);
      setDims((prev) =>
        prev.width === w && prev.height === h && prev.mode === nextMode
          ? prev
          : { width: w, height: h, mode: nextMode }
      );
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const vv = window.visualViewport;
    if (vv) {
      vv.addEventListener('resize', update);
    }

    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      if (vv) {
        vv.removeEventListener('resize', update);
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
