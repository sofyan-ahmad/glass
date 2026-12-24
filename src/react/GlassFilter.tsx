import { useEffect } from 'react';
import { supportsBackdropRefraction } from '../core/lens';

// The check lives in core/lens.ts, framework-free. Re-exported so imports of this file keep
// working.
export { supportsBackdropRefraction } from '../core/lens';

/**
 * Mount once near the app root. Provides the `#lg-refract` displacement filter
 * used by `.glass-refract` and flags support on <html data-lg-refract>.
 */
export function GlassFilter() {
  useEffect(() => {
    if (!supportsBackdropRefraction()) return;
    const root = document.documentElement;
    root.setAttribute('data-lg-refract', '');
    return () => {
      root.removeAttribute('data-lg-refract');
    };
  }, []);

  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <filter
        id="lg-refract"
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency="0.008 0.012"
          numOctaves="2"
          seed="7"
          result="noise"
        />
        <feGaussianBlur in="noise" stdDeviation="2" result="softNoise" />
        <feDisplacementMap
          in="SourceGraphic"
          in2="softNoise"
          scale="18"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
