'use client';

import { useState, useEffect } from 'react';

export type DeviceLayoutMode =
  | 'phone-portrait'
  | 'phone-landscape'
  | 'fold-tablet-square'
  | 'desktop-tablet-wide';

export interface DeviceLayoutState {
  mode: DeviceLayoutMode;
  isPhone: boolean;
  isPhonePortrait: boolean;
  isPhoneLandscape: boolean;
  isFoldOrPortraitTablet: boolean;
  isWideStudio: boolean;
  width: number;
  height: number;
}

/**
 * Classifies viewport across all 4 form factors:
 * - 'phone-portrait' / 'phone-landscape': shortEdge < 540px (iPhones, Android phones, Fold cover)
 * - 'fold-tablet-square': shortEdge >= 540px && width < 1024px (Unfolded Galaxy Z Fold, iPad/Tablet portrait)
 * - 'desktop-tablet-wide': shortEdge >= 540px && width >= 1024px (iPad Landscape M5, Tablet landscape, Desktop)
 */
function classifyViewport(width: number, height: number): DeviceLayoutMode {
  const shortEdge = Math.min(width, height);
  if (shortEdge < 540) {
    return height >= width ? 'phone-portrait' : 'phone-landscape';
  }
  if (width < 1024) {
    return 'fold-tablet-square';
  }
  return 'desktop-tablet-wide';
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
    mode: 'desktop-tablet-wide',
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
    isPhone: dims.mode === 'phone-portrait' || dims.mode === 'phone-landscape',
    isPhonePortrait: dims.mode === 'phone-portrait',
    isPhoneLandscape: dims.mode === 'phone-landscape',
    isFoldOrPortraitTablet: dims.mode === 'fold-tablet-square',
    isWideStudio: dims.mode === 'desktop-tablet-wide',
    width: dims.width,
    height: dims.height,
  };
}
