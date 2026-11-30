// Nachthimmel mit Dünen – als SVG gezeichnet, keine Bilddatei nötig.
import { memo } from 'react';

function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

export const Background = memo(function Background() {
  const r = rng(42);
  const stars = Array.from({ length: 220 }, () => ({
    x: r() * 1600, y: r() * 620, s: r() * 1.1 + 0.25, o: r() * 0.6 + 0.2,
  }));
  return (
    <svg className="bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0f2a36" />
          <stop offset="0.45" stopColor="#24505f" />
          <stop offset="0.62" stopColor="#5d8792" />
          <stop offset="0.7" stopColor="#8fb0b4" />
        </linearGradient>
        <linearGradient id="dune1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3f6573" />
          <stop offset="1" stopColor="#1b3440" />
        </linearGradient>
        <linearGradient id="dune2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#243f4c" />
          <stop offset="1" stopColor="#0d1a21" />
        </linearGradient>
        <linearGradient id="dune3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1a2f39" />
          <stop offset="1" stopColor="#0a1318" />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#sky)" />
      {stars.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.s} fill="#fff" opacity={s.o} />)}
      <path d="M0 640 C 200 610, 380 600, 560 625 S 900 610, 1080 590 S 1400 560, 1600 575 L1600 1000 L0 1000Z" fill="url(#dune1)" opacity="0.9" />
      <path d="M0 720 C 260 690, 520 700, 760 690 C 980 680, 1150 600, 1600 560 L1600 1000 L0 1000Z" fill="url(#dune2)" />
      <path d="M0 860 C 300 800, 700 760, 1000 800 C 1250 835, 1450 820, 1600 790 L1600 1000 L0 1000Z" fill="url(#dune3)" />
    </svg>
  );
});
