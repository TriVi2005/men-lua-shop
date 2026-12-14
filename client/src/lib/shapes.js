// Dáng của từng loại gốm, mô tả bằng các điểm [bán kính, chiều cao] từ đáy lên miệng.
// Bản 3D xoay đường này quanh trục đứng (LatheGeometry); hình SVG vẽ nửa trái và nửa phải của nó.
const RAW = {
  vase: [[0, 0], [.42, 0], [.46, .04], [.6, .5], [.78, 1.1], [.74, 1.5], [.5, 1.95], [.3, 2.25], [.27, 2.55], [.36, 2.75], [.34, 2.78]],
  bottle: [[0, 0], [.5, 0], [.55, .05], [.75, .5], [.78, .9], [.6, 1.25], [.2, 1.55], [.15, 2.3], [.22, 2.55], [.2, 2.57]],
  jar: [[0, 0], [.5, 0], [.55, .05], [.85, .55], [.88, .9], [.7, 1.3], [.5, 1.4], [.53, 1.45], [.48, 1.5], [.3, 1.6], [.12, 1.66], [.1, 1.8], [.15, 1.86], [0, 1.9]],
  bowl: [[0, 0], [.32, 0], [.34, .12], [.7, .4], [.95, .72], [1.02, .85], [.99, .87]],
  cup: [[0, 0], [.38, 0], [.4, .08], [.5, .6], [.58, 1.05], [.6, 1.12], [.57, 1.13]],
};

// Làm mềm dáng gốm bằng đường cong Catmull-Rom, để thân bình cong đều thay vì gãy góc như đa giác.
function smooth(a, sub = 10) {
  const out = [];
  const at = (i) => a[Math.max(0, Math.min(a.length - 1, i))];
  for (let i = 0; i < a.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < sub; s++) {
      const t = s / sub, t2 = t * t, t3 = t2 * t;
      const f = (j) => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push([Math.max(0, f(0)), Math.max(0, f(1))]);
    }
  }
  out.push(a[a.length - 1]);
  return out;
}

// Co giãn để mọi dáng có cùng khổ, vừa khung hình.
function normalize(a) {
  const h = Math.max(...a.map((p) => p[1])), r = Math.max(...a.map((p) => p[0]));
  const s = Math.min(2.4 / h, 1.25 / r);
  return a.map(([x, y]) => [x * s, y * s]);
}

// Lấy lại n điểm cách đều nhau theo chiều dài đường cong.
function resample(a, n) {
  const seg = [0];
  for (let i = 1; i < a.length; i++) seg.push(seg[i - 1] + Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]));
  const L = seg[seg.length - 1], out = [];
  for (let k = 0; k < n; k++) {
    const d = L * k / (n - 1);
    let i = 1;
    while (i < seg.length - 1 && seg[i] < d) i++;
    const t = (d - seg[i - 1]) / ((seg[i] - seg[i - 1]) || 1);
    out.push([a[i - 1][0] + (a[i][0] - a[i - 1][0]) * t, a[i - 1][1] + (a[i][1] - a[i - 1][1]) * t]);
  }
  return out;
}

export const SHAPES = {};
for (const k in RAW) SHAPES[k] = resample(smooth(normalize(RAW[k])), 72);

export const COBALT = '#2440a8';
