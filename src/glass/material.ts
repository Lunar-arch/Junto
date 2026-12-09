import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

type GlassModule = typeof import('expo-glass-effect');

function loadGlass(): GlassModule | null {
  try {
    return require('expo-glass-effect') as GlassModule;
  } catch {
    return null;
  }
}

const glass = loadGlass();

export const hasSystemGlass: boolean = (() => {
  if (Platform.OS !== 'ios') return false;
  if (!glass) return false;
  try {
    return glass.isLiquidGlassAvailable() && glass.isGlassEffectAPIAvailable();
  } catch {
    return false;
  }
})();

export function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceTransparencyEnabled?.().then((value) => {
      if (mounted) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      (value: boolean) => setReduced(value)
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduced;
}

export { glass };
