/** SVG filter that roughens lines like a hand-drawn stroke (the same as in shared-list). Rendered once at the root. */
export const DoodleDefs = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
    <filter id="wobble" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.4" />
    </filter>
  </svg>
)
