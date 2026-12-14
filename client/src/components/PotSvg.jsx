import { useId } from 'react';
import { SHAPES, COBALT } from '../lib/shapes.js';

// Hình SVG của một món gốm, vẽ từ dáng (shape) và kiểu men (pattern).
// Dùng khi sản phẩm chưa có ảnh hoặc ảnh tải lỗi.
export function PotSvg({ p }) {
  // Mỗi SVG cần id riêng cho clipPath và gradient; useId cho id duy nhất trong trang.
  const uid = 'p' + useId().replace(/[^\w-]/g, '');
  const pts = SHAPES[p.shape] ?? SHAPES.vase;
  const k = 70, cx = 100, base = 200;
  const H = Math.max(...pts.map((q) => q[1]));
  const R = Math.max(...pts.map((q) => q[0]));
  const top = base - H * k;
  const pat = p.pattern;
  const P = ([r, y], s) => (cx + s * r * k).toFixed(1) + ',' + (base - y * k).toFixed(1);
  const outline = 'M' + pts.map((q) => P(q, 1)).join('L') + 'L' + pts.slice().reverse().map((q) => P(q, -1)).join('L') + 'Z';
  const lip = pts[pts.length - 1];
  const body = { lam: '#f3f5fb', solid: p.color, ash: '#7a5b40', crackle: '#e4e0d7', flambe: `url(#f${uid})` }[pat] ?? '#ccc';
  const inside = { lam: '#c9d1e8', solid: '#5e8f82', ash: '#4d3828', crackle: '#bdb7aa', flambe: '#5a1710' }[pat] ?? '#999';

  let deco = null;
  if (pat === 'lam') {
    const mid = base - H * k * .48;
    const wave = Array.from({ length: 11 }, (_, i) => `Q${i * 20 + 5},${mid + (i % 2 ? 32 : 20)} ${i * 20 + 10},${mid + 26}`).join(' ');
    deco = (
      <>
        <rect x="0" y={top + 4} width="200" height="7" fill={COBALT} />
        <rect x="0" y={top + 15} width="200" height="2" fill={COBALT} />
        <rect x="0" y={base - 14} width="200" height="8" fill={COBALT} />
        {[-2, -1, 0, 1, 2].map((i) => (
          <path key={i} d={`M${cx + i * 30},${mid + 18} q-12,-18 0,-38 q12,20 0,38z`} fill={COBALT} opacity=".9" />
        ))}
        <path d={`M0,${mid + 26} ${wave}`} fill="none" stroke={COBALT} strokeWidth="2.5" />
      </>
    );
  } else if (pat === 'ash') {
    // Viền men sáng ở vai hũ, rồi các vệt men chảy xuống có đầu tròn.
    deco = (
      <>
        <rect x="0" y={top} width="200" height={(H * k * .16).toFixed(1)} fill="#c9ad79" />
        {Array.from({ length: 11 }, (_, i) => {
          const w = 5 + (i % 3) * 2, len = H * k * (.2 + .2 * ((i * 7) % 5) / 4);
          return <rect key={i} x={4 + i * 18 + (i % 3) * 3} y={top} width={w} height={len.toFixed(1)} rx={w / 2} fill="#c9ad79" opacity=".9" />;
        })}
      </>
    );
  } else if (pat === 'crackle') {
    deco = Array.from({ length: 14 }, (_, i) => (
      <path key={i} d={`M${(i * 37) % 200},${top + (i * 23) % (H * k)} l${12 + (i % 5) * 4},${8 - (i % 3) * 6} l${6 + (i % 4) * 3},10`} fill="none" stroke="#9b968b" strokeWidth="1" />
    ));
  }

  return (
    <svg viewBox="0 0 200 215" role="img" aria-label={p.name}>
      <defs>
        <clipPath id={`c${uid}`}><path d={outline} /></clipPath>
        <linearGradient id={`s${uid}`}>
          <stop offset="0" stopColor="#000" stopOpacity=".38" />
          <stop offset=".32" stopColor="#fff" stopOpacity=".4" />
          <stop offset=".46" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".42" />
        </linearGradient>
        <linearGradient id={`f${uid}`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#5a1710" />
          <stop offset=".45" stopColor="#c75a2e" />
          <stop offset=".75" stopColor="#a8442a" />
          <stop offset="1" stopColor="#3e5591" />
        </linearGradient>
      </defs>
      <ellipse cx={cx} cy={base + 4} rx={(R * k * .95).toFixed(1)} ry="8" fill="#000" opacity=".16" />
      <g clipPath={`url(#c${uid})`}>
        <rect x="0" y="0" width="200" height="215" fill={body} />
        {deco}
        <rect x={cx - R * k} y="0" width={2 * R * k} height="215" fill={`url(#s${uid})`} />
      </g>
      {lip[0] > .05 && (
        <ellipse cx={cx} cy={(base - lip[1] * k).toFixed(1)} rx={(lip[0] * k).toFixed(1)} ry={(lip[0] * k * .2).toFixed(1)} fill={inside} />
      )}
    </svg>
  );
}
