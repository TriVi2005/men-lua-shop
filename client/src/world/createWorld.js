// Thế giới 3D phía sau trang: hành lang trưng bày, camera bay xuyên qua khi cuộn, và vòng sản phẩm.
// Viết bằng Three.js thuần (không phải React) vì mỗi khung hình đều thay đổi vị trí camera:
// để React vẽ lại 60 lần mỗi giây sẽ rất chậm. Component World3D chỉ tạo và dọn dẹp thế giới này.
import * as T from 'three';
import { SHAPES, COBALT } from '../lib/shapes.js';

// Bốn món đứng dọc hành lang, ứng với bốn đoạn chữ của phần Story.
const STORY = [
  { shape: 'vase', pattern: 'lam' },
  { shape: 'jar', pattern: 'ash' },
  { shape: 'bowl', pattern: 'lam' },
  { shape: 'cup', pattern: 'flambe' },
];
const DECOR = [
  { shape: 'bottle', pattern: 'solid', color: '#8fb8ad' }, { shape: 'vase', pattern: 'lam' }, { shape: 'jar', pattern: 'lam' },
  { shape: 'cup', pattern: 'flambe' }, { shape: 'bowl', pattern: 'crackle' }, { shape: 'jar', pattern: 'ash' }, { shape: 'bottle', pattern: 'lam' },
];

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas
 * @param {HTMLElement} o.story     phần Story: vị trí cuộn trong phần này điều khiển camera
 * @param {HTMLElement} o.gallery   phần phòng trưng bày: cuộn trong phần này xoay vòng sản phẩm
 * @param {HTMLElement} o.stick     khung dính trong phòng trưng bày, nơi kéo chuột để xoay
 * @param {HTMLElement} o.shop      phần Cửa hàng: khi nó che hết màn hình thì ngừng vẽ
 * @param {() => boolean} o.isReduced  true nếu đang ở chế độ ít chuyển động
 * @param {(id: string) => void} o.onFront  báo món nào đang đứng giữa vòng
 */
export function createWorld({ canvas, story, gallery, stick, shop, isReduced, onFront }) {
  const FOG = 0x070c2e;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true }); // ném lỗi nếu máy không hỗ trợ WebGL
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(FOG);
  const scene = new T.Scene();
  scene.fog = new T.Fog(FOG, 10, 36);
  const cam = new T.PerspectiveCamera(38, 1, .1, 140);

  scene.add(new T.HemisphereLight(0xc9d4ff, 0x140c26, .75));
  const keyLight = new T.DirectionalLight(0xffffff, 1.25); keyLight.position.set(-5, 9, 6); scene.add(keyLight);
  const rimLight = new T.DirectionalLight(0x6f8cff, .9); rimLight.position.set(6, 3, -6); scene.add(rimLight);
  const fire = new T.PointLight(0xff6a2b, 0, 9, 1.4); scene.add(fire);

  // Số ngẫu nhiên có hạt giống cố định: mỗi lần mở trang, gốm và tàn lửa đều nằm đúng chỗ cũ.
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* ---- men gốm: vẽ lên canvas 2D rồi dán quanh thân (u = vòng quanh, v = từ đáy lên miệng) ---- */
  const matCache = {}, geoCache = {};
  function glazeCanvas(pattern, color) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    if (pattern === 'lam') {
      g.fillStyle = '#f2f5fb'; g.fillRect(0, 0, 512, 256);
      g.fillStyle = COBALT;
      g.fillRect(0, 8, 512, 12); g.fillRect(0, 26, 512, 3); g.fillRect(0, 228, 512, 3); g.fillRect(0, 236, 512, 14);
      for (let i = 0; i < 4; i++) {
        [-.7, -.35, 0, .35, .7].forEach((a) => {
          g.save(); g.translate(64 + i * 128, 150); g.rotate(a);
          g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-15, -32, 0, -62); g.quadraticCurveTo(15, -32, 0, 0);
          g.globalAlpha = .9; g.fill(); g.restore();
        });
      }
      g.globalAlpha = 1; g.strokeStyle = COBALT; g.lineWidth = 4; g.beginPath();
      for (let x = 0; x <= 512; x += 4) g.lineTo(x, 178 + 9 * Math.sin(x / 64 * Math.PI));
      g.stroke();
      for (let i = 0; i < 260; i++) { g.globalAlpha = .15; g.fillRect(rnd() * 512, rnd() * 256, 2, 2); }
    } else if (pattern === 'ash') {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#d2b783'); gr.addColorStop(.35, '#8f6a48'); gr.addColorStop(1, '#5a4030');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 70; i++) {
        g.globalAlpha = .25 + rnd() * .3; g.fillStyle = '#e2c995';
        const x = rnd() * 512, w = 3 + rnd() * 6, h = 40 + rnd() * 110;
        g.fillRect(x, 0, w, h); g.beginPath(); g.arc(x + w / 2, h, w / 2 + 1, 0, 7); g.fill();
      }
      g.fillStyle = '#2a1c12';
      for (let i = 0; i < 500; i++) { g.globalAlpha = .3; g.fillRect(rnd() * 512, rnd() * 256, 1.5, 1.5); }
    } else if (pattern === 'flambe') {
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#3e5591'); gr.addColorStop(.22, '#a8442a'); gr.addColorStop(.6, '#c75a2e'); gr.addColorStop(1, '#5a1710');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      for (let i = 0; i < 40; i++) {
        g.globalAlpha = .12 + rnd() * .25; g.fillStyle = rnd() > .5 ? '#5b6fb8' : '#e2874f';
        g.fillRect(rnd() * 512, 0, 2 + rnd() * 8, 60 + rnd() * 150);
      }
    } else if (pattern === 'crackle') {
      g.fillStyle = '#e6e2d9'; g.fillRect(0, 0, 512, 256);
      g.strokeStyle = 'rgba(90,80,70,.45)'; g.lineWidth = 1;
      for (let i = 0; i < 140; i++) {
        let x = rnd() * 512, y = rnd() * 256; g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 3; s++) { x += (rnd() - .5) * 40; y += (rnd() - .5) * 40; g.lineTo(x, y); }
        g.stroke();
      }
    } else {
      g.fillStyle = color || '#8fb8ad'; g.fillRect(0, 0, 512, 256);
      const gr = g.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.35)');
      g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
      g.fillStyle = '#000';
      for (let i = 0; i < 300; i++) { g.globalAlpha = .12; g.fillRect(rnd() * 512, rnd() * 256, 1.5, 1.5); }
    }
    return c;
  }
  function matFor(pattern, color) {
    const k = pattern + (color || '');
    if (!matCache[k]) {
      const tex = new T.CanvasTexture(glazeCanvas(pattern, color));
      tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
      matCache[k] = new T.MeshPhysicalMaterial({ map: tex, roughness: pattern === 'ash' ? .5 : .22, clearcoat: 1, clearcoatRoughness: .1, side: T.DoubleSide });
    }
    return matCache[k];
  }
  const geoFor = (shape) => geoCache[shape] || (geoCache[shape] = new T.LatheGeometry((SHAPES[shape] ?? SHAPES.vase).map(([r, y]) => new T.Vector2(Math.max(r, .001), y)), 64));

  /* ---- một món gốm trên bệ, kèm bản phản chiếu lộn ngược dưới sàn ---- */
  const PED = .55;
  const pedGeo = new T.CylinderGeometry(1.15, 1.25, PED, 48);
  const pedMat = new T.MeshStandardMaterial({ color: 0x0a1034, roughness: .45, metalness: .35 });
  const edgeGeo = new T.TorusGeometry(1.16, .022, 8, 72);
  const edgeMat = new T.MeshBasicMaterial({ color: 0xff7a3d });
  const pairs = [];
  function piece(spec, scale = 1) {
    const g = new T.Group();
    const ped = new T.Mesh(pedGeo, pedMat); ped.position.y = PED / 2; g.add(ped);
    const edge = new T.Mesh(edgeGeo, edgeMat); edge.rotation.x = Math.PI / 2; edge.position.y = PED; g.add(edge);
    const pot = new T.Mesh(geoFor(spec.shape), matFor(spec.pattern, spec.color)); pot.position.y = PED; g.add(pot);
    g.scale.setScalar(scale);
    scene.add(g);
    const mirror = g.clone(); scene.add(mirror);
    pairs.push([g, mirror]);
    return g;
  }
  function syncMirrors() {
    for (const [g, m] of pairs) {
      m.position.set(g.position.x, -g.position.y, g.position.z);
      m.rotation.copy(g.rotation);
      m.scale.set(g.scale.x, -g.scale.y, g.scale.z);
      m.children[2].rotation.y = g.children[2].rotation.y;
      m.children[2].position.y = g.children[2].position.y;
      m.visible = g.visible;
    }
  }

  /* ---- sàn bóng có lưới mờ: bản phản chiếu nhìn xuyên qua nó ---- */
  const gc = document.createElement('canvas'); gc.width = gc.height = 64;
  const gg = gc.getContext('2d');
  gg.fillStyle = 'rgba(7,12,46,.74)'; gg.fillRect(0, 0, 64, 64);
  gg.strokeStyle = 'rgba(120,150,255,.22)'; gg.lineWidth = 1.5; gg.strokeRect(0, 0, 64, 64);
  const gridTex = new T.CanvasTexture(gc);
  gridTex.wrapS = gridTex.wrapT = T.RepeatWrapping; gridTex.repeat.set(45, 80); gridTex.anisotropy = 8;
  const floor = new T.Mesh(new T.PlaneGeometry(90, 160), new T.MeshBasicMaterial({ map: gridTex, transparent: true }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = -30; scene.add(floor);

  /* ---- các vòm sáng nối tiếp nhau: camera bay xuyên qua ---- */
  const archGeo = new T.TorusGeometry(4.3, .035, 8, 96, Math.PI);
  const archMat = new T.MeshBasicMaterial({ color: 0xff8a4c, transparent: true, opacity: .85 });
  for (let k = 0; k < 7; k++) { // vòm chỉ có ở hành lang (z từ 3 đến -33), để trống khoảng quanh vòng trưng bày
    for (const s of [1, -1]) {
      const a = new T.Mesh(archGeo, archMat); a.position.z = 3 - k * 6; a.scale.y = s; scene.add(a);
    }
  }

  /* ---- bốn món chính của phần Story, và gốm nhỏ bày hai bên hành lang ---- */
  const storyPieces = STORY.map((spec, k) => { const g = piece(spec); g.position.set(0, 0, -12 * k); return g; });
  const decor = [];
  for (let i = 0; i < 18; i++) {
    const side = i % 2 ? 1 : -1;
    const g = piece(DECOR[i % DECOR.length], .5 + rnd() * .25);
    g.position.set(side * (5.4 + rnd() * 2), 0, 5 - i * 3.1);
    g.children[2].rotation.y = rnd() * 6;
    decor.push(g);
  }

  /* ---- tàn lửa bay lơ lửng khắp không gian ---- */
  const EM = 700, ep = new Float32Array(EM * 3), speeds = [];
  for (let i = 0; i < EM; i++) { ep.set([(rnd() - .5) * 22, rnd() * 8, 10 - rnd() * 75], i * 3); speeds.push(.12 + rnd() * .35); }
  const eg = new T.BufferGeometry(); eg.setAttribute('position', new T.BufferAttribute(ep, 3));
  const emat = new T.PointsMaterial({ color: 0xff9a5c, size: .06, transparent: true, opacity: .45, blending: T.AdditiveBlending, depthWrite: false });
  scene.add(new T.Points(eg, emat));

  /* ---- vòng trưng bày: các sản phẩm thật lấy từ API ---- */
  const RING_C = new T.Vector3(0, 0, -56), RING_R = 4.6;
  let ringItems = [], front = -1, dragAngle = 0, ringAngle = 0;
  const step = () => Math.PI * 2 / Math.max(1, ringItems.length);
  const snap = () => Math.round(dragAngle / step()) * step();
  const prev = () => { dragAngle = snap() + step(); };
  const next = () => { dragAngle = snap() - step(); };

  function setProducts(list) {
    if (ringItems.length) return; // vòng chỉ dựng một lần; tồn kho, giá mới do React hiển thị
    ringItems = list.map((p) => ({ id: p.id, g: piece({ shape: p.shape, pattern: p.pattern, color: p.color }) }));
    front = -1;
  }

  /* ---- sự kiện: ghi lại để dispose() gỡ ra hết ---- */
  const listeners = [];
  const on = (target, type, fn) => { target.addEventListener(type, fn); listeners.push([target, type, fn]); };

  // Kéo sang ngang để xoay vòng; thả tay thì vòng tự dừng đúng vào một món.
  let dragX = null;
  on(stick, 'pointerdown', (e) => { if (!e.target.closest('button')) dragX = e.clientX; });
  on(window, 'pointermove', (e) => { if (dragX !== null) { dragAngle += (e.clientX - dragX) * .006; dragX = e.clientX; } });
  on(window, 'pointerup', () => { if (dragX !== null) { dragX = null; dragAngle = snap(); } });
  on(window, 'keydown', (e) => {
    const r = gallery.getBoundingClientRect();
    if (r.top > 0 || r.bottom < innerHeight || e.target.closest('input,textarea,select,dialog')) return;
    if (e.key === 'ArrowLeft') prev();
    if (e.key === 'ArrowRight') next();
  });

  // Di chuột: cảnh lệch nhẹ theo, tạo cảm giác chiều sâu.
  let mx = 0, my = 0, pmx = 0, pmy = 0;
  on(window, 'pointermove', (e) => { if (e.pointerType === 'mouse') { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; } });

  /* ---- vị trí camera ở từng chặng ---- */
  let wide = true;
  function key(k) {
    if (k >= STORY.length) { // chặng cuối: nhìn hơi chếch xuống vòng trưng bày, để vòng nằm dưới dòng tiêu đề
      return { pos: new T.Vector3(0, wide ? 3.6 : 5, RING_C.z + RING_R + (wide ? 10.5 : 15)), look: new T.Vector3(0, wide ? 2.4 : .9, RING_C.z) };
    }
    const side = k % 2 ? -1 : 1;           // +1: món gốm nằm bên phải màn hình, chữ bên trái
    const off = wide ? -side * 2.1 : 0;    // điện thoại: món gốm ở giữa, nửa trên màn hình
    const z = -12 * k;
    const dist = [6.4, 6.6, 7.6, 8.4][k] + (wide ? 0 : 5); // bát và chén rộng miệng nên đứng xa hơn
    return { pos: new T.Vector3(off, wide ? 2.1 : 3.6, z + dist), look: new T.Vector3(off, wide ? 1.5 : .3, z) };
  }

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    wide = innerWidth > 800;
  }
  resize();
  on(window, 'resize', resize);

  const cards = [...story.querySelectorAll('.copy'), ...gallery.querySelectorAll('.gHead')];
  const ease = (t) => t * t * (3 - 2 * t);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // u chạy từ 0 đến 4: 0..3 là bốn món của Story, 4 là vòng trưng bày. spin: 0..1 khi cuộn qua phòng trưng bày.
  function track() {
    const vh = innerHeight, sr = story.getBoundingClientRect(), gr = gallery.getBoundingClientRect();
    const s = clamp(-sr.top / (sr.height - vh), 0, 1) * (STORY.length - 1);
    const enter = clamp(1 - gr.top / vh, 0, 1);
    const spin = clamp(-gr.top / (gr.height - vh), 0, 1);
    return { u: s + enter, spin };
  }

  let u = track().u, prevTime = performance.now(), raf = 0, wasReduced = false;
  const born = prevTime;
  const pos = new T.Vector3(), look = new T.Vector3();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - prevTime) / 1000); prevTime = now;
    if (shop.getBoundingClientRect().top <= 0) return; // canvas đã bị phần Cửa hàng che hết, không cần vẽ
    const rm = isReduced();

    const tr = track();
    u = rm ? tr.u : u + (tr.u - u) * Math.min(1, dt * 4);

    // Camera: nội suy giữa hai chặng, bay vòng lên và nghiêng cánh khi chuyển chặng.
    const i = Math.min(Math.floor(u), STORY.length - 1), t = ease(clamp(u - i, 0, 1));
    const A = key(i), B = key(i + 1);
    pos.lerpVectors(A.pos, B.pos, t); look.lerpVectors(A.look, B.look, t);
    // Giữa hai chặng camera lượn sang bên 2,8 đơn vị để đi vòng qua món vừa xem, không xuyên qua thân bình.
    // Đường vòng này luôn chạy, kể cả ở chế độ ít chuyển động.
    const swoop = Math.sin(Math.PI * t);
    pos.y += swoop * .6; pos.x += swoop * (i % 2 ? 1 : -1) * 2.8;
    // Lúc mới mở trang: camera từ xa bay vào.
    const intro = rm ? 1 : clamp((now - born) / 2400, 0, 1), io = 1 - (1 - intro) ** 3;
    pos.z += (1 - io) * 16; pos.y += (1 - io) * 4;
    pmx += (mx - pmx) * .05; pmy += (my - pmy) * .05;
    if (!rm) { pos.x += pmx * .7; pos.y -= pmy * .4; }
    cam.position.copy(pos); cam.lookAt(look);
    if (!rm) cam.rotateZ(swoop * (i % 2 ? -1 : 1) * .1);

    // Gốm tự xoay; món đang được xem nhô lên một chút.
    const time = now / 1000;
    storyPieces.forEach((g, k) => {
      const near = Math.max(0, 1 - Math.abs(u - k));
      g.children[2].rotation.y = (rm ? 0 : time * .35) + u * 1.6 + k;
      g.children[2].position.y = PED + near * .25 + (rm ? 0 : Math.sin(time * 1.3 + k) * .05);
    });
    if (!rm) decor.forEach((g, k) => { g.children[2].rotation.y += dt * (k % 2 ? .2 : -.2); });

    // Vòng trưng bày: cuộn quay một vòng qua mọi món, kéo tay để quay thêm.
    if (ringItems.length) {
      const n = ringItems.length, goal = -tr.spin * step() * (n - 1) + dragAngle;
      ringAngle = rm ? goal : ringAngle + (goal - ringAngle) * Math.min(1, dt * 5);
      const f = ((Math.round(-ringAngle / step()) % n) + n) % n;
      ringItems.forEach(({ g }, k) => {
        const th = k * step() + ringAngle;
        g.position.set(RING_C.x + Math.sin(th) * RING_R, 0, RING_C.z + Math.cos(th) * RING_R);
        const sc = k === f ? 1.12 : .85;
        g.scale.setScalar(g.scale.x + (sc - g.scale.x) * Math.min(1, dt * 6));
        g.children[2].rotation.y = (rm ? 0 : time * .4) + k;
      });
      if (f !== front) { front = f; onFront(ringItems[f].id); }
    }

    // Lò nung "nóng lên" ở món cuối của Story.
    const heat = Math.max(0, 1 - Math.abs(u - 3) * 1.3);
    fire.position.set(0, 1.2, -34); fire.intensity = heat * 3.2;
    emat.opacity = .35 + heat * .5;
    if (!rm) {
      for (let k = 0; k < EM; k++) {
        ep[k * 3 + 1] += speeds[k] * dt * (1 + heat * 2);
        if (ep[k * 3 + 1] > 8) ep[k * 3 + 1] = 0;
      }
      eg.attributes.position.needsUpdate = true;
    }

    // Khung chữ nghiêng và lùi sâu theo vị trí trên màn hình, như đang nằm trong không gian 3D.
    if (!rm) {
      cards.forEach((el) => {
        const r = el.getBoundingClientRect();
        const d = clamp((r.top + r.height / 2 - innerHeight / 2) / innerHeight, -1.2, 1.2);
        const side = el.closest('.r') ? -1 : 1;
        el.style.transform = `perspective(1000px) translate3d(0,${(d * 50).toFixed(1)}px,${(-Math.abs(d) * 280).toFixed(1)}px) rotateX(${(-d * 20).toFixed(2)}deg) rotateY(${(side * d * 12).toFixed(2)}deg)`;
        el.style.opacity = (1 - Math.min(.85, Math.abs(d) * .9)).toFixed(3);
      });
    } else if (!wasReduced) {
      cards.forEach((el) => { el.style.transform = ''; el.style.opacity = ''; }); // vừa tắt hiệu ứng: trả chữ về vị trí thường
    }
    wasReduced = rm;

    syncMirrors();
    renderer.render(scene, cam);
  }
  raf = requestAnimationFrame(frame);

  // Dọn dẹp khi component bị gỡ: dừng vòng lặp, gỡ sự kiện, giải phóng bộ nhớ GPU.
  function dispose() {
    cancelAnimationFrame(raf);
    for (const [target, type, fn] of listeners) target.removeEventListener(type, fn);
    cards.forEach((el) => { el.style.transform = ''; el.style.opacity = ''; });
    const seen = new Set();
    scene.traverse((obj) => {
      for (const res of [obj.geometry, obj.material, obj.material?.map]) {
        if (res && !seen.has(res)) { seen.add(res); res.dispose(); }
      }
    });
    renderer.dispose();
  }

  return { setProducts, prev, next, dispose };
}
