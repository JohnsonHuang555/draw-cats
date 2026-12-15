import type * as Three from 'three';
import type * as Graphics from './graphics';
import { getCard, ranks, suits, seq } from './game';
const label = (c: ReturnType<typeof getCard>) =>
  c.moves.map((x) => suits[x]).join('／');
const num = (i: number) => String(i + 1).padStart(3, '0');
type Texture = Three.CanvasTexture & {
  paint: (img: HTMLImageElement | null) => void;
};
let renderer: Three.WebGLRenderer | undefined,
  sceneCleanup = () => {};
export let openingEffect: {
  cut: () => void;
  drag: (f: number) => void;
} | null = null;
export function clearFX() {
  sceneCleanup();
  sceneCleanup = () => {};
  openingEffect = null;
}
export async function show3D() {
  clearFX();
  const host = document.querySelector<HTMLElement>('[data-stage]');
  if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    const T = await import('./graphics');
    if (host.isConnected) mount3D(host, T);
  } catch (e) {
    clearFX();
    host.classList.remove('live');
    console.warn(e);
  }
}
function mount3D(host: HTMLElement, T: typeof Graphics) {
  const mode = host.dataset.stage,
    pack = mode === 'pack',
    clash = mode === 'duel',
    w = host.clientWidth,
    h = host.clientHeight;
  if (!w || !h) return;
  renderer ??= new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  });
  const R = renderer,
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, w / h, 0.1, 60);
  const canvas = R.domElement;
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  R.setSize(w, h, false);
  host.append(canvas);
  let raf = 0,
    disposed = false,
    tx = 0,
    ty = 0,
    ripAt: number | null = null,
    progress = 0;
  const start = performance.now();
  let lastTime = -100;
  const owned = new Set<{ dispose(): void }>(),
    hold = <A extends { dispose(): void }>(v: A) => {
      owned.add(v);
      return v;
    };
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.position.z = Math.max(8, 4.5 / camera.aspect);
    camera.updateProjectionMatrix();
    R.setSize(host.clientWidth, host.clientHeight, false);
  }
  resize();
  window.addEventListener('resize', resize);
  function tilt(e: PointerEvent) {
    let b = host.getBoundingClientRect();
    tx = (e.clientX - b.left) / b.width - 0.5;
    ty = (e.clientY - b.top) / b.height - 0.5;
  }
  host.addEventListener('pointermove', tilt);
  function leave() {
    tx = 0;
    ty = 0;
  }
  host.addEventListener('pointerleave', leave);
  sceneCleanup = () => {
    disposed = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
    host.removeEventListener('pointermove', tilt);
    host.removeEventListener('pointerleave', leave);
    owned.forEach((o) => o.dispose());
    canvas.remove();
    host.classList.remove('live');
  };
  const keyLight = new T.DirectionalLight(0xfff5df, 2.1);
  keyLight.position.set(-3, 4, 5);
  const flash = new T.PointLight(0xffc7e6, 6, 14);
  flash.position.set(1, 2, 2);
  scene.add(new T.AmbientLight(0xffffff, 1.45), keyLight, flash);
  function texture(
    paint: (
      ctx: CanvasRenderingContext2D,
      img: HTMLImageElement | null,
    ) => void,
  ) {
    const sheet = document.createElement('canvas');
    sheet.width = 512;
    sheet.height = 768;
    const ctx = sheet.getContext('2d')!,
      map = hold(new T.CanvasTexture(sheet)) as Texture;
    map.colorSpace = T.SRGBColorSpace;
    const update = (img: HTMLImageElement | null) => {
      if (disposed) return;
      paint(ctx, img);
      map.needsUpdate = true;
    };
    update(null);
    map.paint = update;
    return map;
  }
  function paintLabel(
    c: CanvasRenderingContext2D,
    txt: string,
    y: number,
    size: number,
  ) {
    c.fillStyle = '#844050';
    c.font = '900 ' + size + 'px system-ui';
    c.textAlign = 'center';
    c.fillText(txt, 256, y);
  }
  const cover = pack
    ? texture((c, img) => {
        c.fillStyle = '#ffdee4';
        c.fillRect(0, 0, 512, 768);
        if (img)
          c.drawImage(
            img,
            img.width * 0.446,
            0,
            img.width * 0.5,
            img.height,
            0,
            85,
            512,
            512,
          );
        c.strokeStyle = '#fff9ed';
        c.lineWidth = 5;
        c.strokeRect(17, 16, 478, 735);
        c.strokeRect(26, 24, 460, 718);
        paintLabel(c, 'M E O W   D U E L', 68, 29);
        paintLabel(c, '喵 喵 猜 拳 社', 663, 45);
        paintLabel(c, 'SAKURA PICNIC     /     01', 717, 22);
        c.fillStyle = '#ffeab2';
        for (let k = 0; k < 512; k += 24) c.fillRect(k, 8, 14, 4);
        for (let i = 0; i < 64; i++) {
          c.fillStyle = i % 2 ? '#f38a9f' : '#ffdeb0';
          c.fillRect(i * 8, 750, 8, 18);
        }
      })
    : null;
  let ready = clash,
    waiting = false;
  function loadTexture(img: HTMLImageElement, map: Texture) {
    const paint = () => {
      if (disposed || !img.naturalWidth) return;
      try {
        map.paint(img);
        ready = true;
        if (waiting) raf = requestAnimationFrame(frame);
      } catch (err) {
        console.warn(err);
      }
    };
    if (img.complete) paint();
    else img.addEventListener('load', paint, { once: true });
  }
  function getImg(src: string, map: Texture) {
    const img = new Image();
    img.src = src;
    loadTexture(img, map);
  }
  if (cover) getImg('/duel/picnic.webp', cover);
  const back = texture((c) => {
    c.fillStyle = '#ffb6c3';
    c.fillRect(0, 0, 512, 768);
    c.fillStyle = '#fff5db55';
    for (let n = 0; n < 768; n += 80) {
      c.fillRect(n, 0, 40, 768);
      c.fillRect(0, n, 512, 40);
    }
    c.strokeStyle = '#fffdf1';
    c.lineWidth = 10;
    c.strokeRect(18, 18, 476, 732);
    function dot(x: number, y: number, r: number, color: string) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = color;
      c.fill();
    }
    dot(256, 384, 196, '#f08d99');
    dot(256, 384, 186, '#fffaf0');
    for (let i = 0; i < 5; i++) {
      let t = (i * 2 * Math.PI) / 5;
      dot(256 + 86 * Math.sin(t), 384 - 86 * Math.cos(t), 69, '#ffa0b6');
    }
    dot(256, 384, 49, '#ffe098');
    dot(237, 379, 6, '#703c41');
    dot(275, 379, 6, '#703c41');
    paintLabel(c, 'MEOW DUEL', 669, 40);
  });
  const rim = hold(
    new T.MeshStandardMaterial({
      color: 0xffae87,
      metalness: 0.44,
      roughness: 0.25,
    }),
  );
  const mat = (map: Texture) =>
    hold(new T.MeshStandardMaterial({ map, roughness: 0.36, metalness: 0.22 }));
  const reverse = mat(back);
  function body(width: number, height: number, depth: number, front: Texture) {
    let mesh = new T.Mesh(hold(new T.BoxGeometry(width, height, depth)), [
      rim,
      rim,
      rim,
      rim,
      mat(front),
      reverse,
    ]);
    scene.add(mesh);
    return mesh;
  }
  const group = new T.Group();
  scene.add(group);
  let packet: Three.Mesh, strip: Three.Mesh;
  if (cover) {
    packet = body(2.55, 3.82, 0.14, cover);
    strip = body(
      2.57,
      0.31,
      0.16,
      texture((c) => {
        for (let j = 0; j < 64; j++) {
          c.fillStyle = j % 2 ? '#ed8595' : '#ffdfbc';
          c.fillRect(j * 8, 0, 8, 768);
        }
      }),
    );
    group.add(packet, strip);
    packet.position.y = -0.15;
    strip.position.y = 1.93;
    openingEffect = {
      cut: () => {
        ripAt = performance.now();
      },
      drag: (f) => (progress = f),
    };
  }
  const meshes: Three.Mesh[] = [];
  if (pack) {
    for (let j = -1; j <= 1; j++) {
      let m = body(2.1, 3.14, 0.045, back);
      m.visible = false;
      meshes.push(m);
    }
  }
  if (clash)
    for (let j = 0; j < Number(host.dataset.count); j++)
      meshes.push(body(1.75, 2.62, 0.06, back));
  if (mode === 'foil') {
    const id = Number(host.dataset.id),
      c = getCard(id);
    const map = texture((p, img) => {
      p.fillStyle = ['#e9eaf5', '#b4e4ff', '#e4c5ff', '#ffdd87'][c.rarity];
      p.fillRect(0, 0, 512, 768);
      p.fillStyle = '#fff6ed';
      p.fillRect(12, 12, 488, 744);
      if (img) {
        const y =
            c.atlas === 2
              ? [0, 240, 480, 721, 945, 1145]
              : seq(6).map((i) => (i * img.height) / 5),
          row = Math.floor(c.tile / 6);
        p.drawImage(
          img,
          ((c.tile % 6) * img.width) / 6 + 2,
          y[row] + 2,
          img.width / 6 - 4,
          y[row + 1] - y[row] - 4,
          23,
          93,
          466,
          466,
        );
      }
      paintLabel(p, ranks[c.rarity] + '       #' + num(id), 67, 39);
      paintLabel(p, c.name, 631, 48);
      paintLabel(p, label(c), 708, 38);
    });
    getImg(
      '/duel/' + ['minimal', 'paper', 'meme', 'stickers'][c.atlas] + '.webp',
      map,
    );
    meshes.push(body(2.94, 4.41, 0.1, map));
  }
  const dust = hold(new T.BufferGeometry()),
    points = [];
  for (let i = 0; i < 150; i++)
    points.push(
      Math.random() * 10 - 5,
      Math.random() * 6 - 3,
      Math.random() * 3 - 1.6,
    );
  dust.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const petal = texture((c) => {
    c.fillStyle = 'white';
    c.beginPath();
    c.moveTo(256, 680);
    c.bezierCurveTo(0, 455, 42, 42, 256, 186);
    c.bezierCurveTo(470, 42, 512, 455, 256, 680);
    c.fill();
  });
  const stars = new T.Points(
    dust,
    hold(
      new T.PointsMaterial({
        color: 0xff81a4,
        map: petal,
        size: clash ? 0.13 : 0.23,
        depthWrite: false,
        transparent: true,
        opacity: 0.8,
        blending: T.NormalBlending,
      }),
    ),
  );
  scene.add(stars);
  function frame(now: number) {
    if (disposed) return;
    if (now - lastTime < 30 && ripAt === null) {
      raf = requestAnimationFrame(frame);
      return;
    }
    lastTime = now;
    const t = (now - start) / 1000,
      u = ripAt === null ? 0 : Math.min(1, (now - ripAt) / 720),
      turn = Math.sin(t * 1.45);
    stars.rotation.z = 0.07 * t;
    stars.position.y = 0.45 * Math.cos(t);
    stars.scale.setScalar(1 + u * 1.25);
    flash.position.x = 3 * turn;
    flash.intensity = 5 + Math.sin(u * Math.PI) * 36;
    if (pack) {
      group.rotation.set(
        ty * 0.22,
        turn * 0.21 + tx * 0.43,
        0.03 * Math.sin(t * 2),
      );
      group.position.y = 0.07 * Math.sin(t * 2);
      strip.position.x = u * 4;
      strip.position.y = 1.93 + progress * 0.14 + u * 2;
      strip.rotation.z = progress * 0.09 + u * 1.4;
      packet.position.y = -0.15 - u * u * 6;
      meshes.forEach((m, j) => {
        m.visible = u > 0.15;
        m.position.set((j - 1) * u * 1.38, -2.5 + u * 2.4, -0.3 + j * 0.07);
        m.rotation.z = (1 - j) * u * 0.36;
      });
    } else if (clash) {
      meshes.forEach((m, j) => {
        let k = j - (meshes.length - 1) / 2;
        m.position.set(k * 1.28, 0.45 - 0.09 * k * k + 0.05 * turn, j * 0.11);
        m.rotation.set(-0.1, 0.12 * turn, -k * 0.18);
      });
    } else {
      const m = meshes[0],
        q = Math.min(1, t / 0.72);
      m.rotation.set(
        ty * 0.4,
        Math.PI * (1 - q) ** 3 + turn * 0.19 + tx * 0.78,
        0.04 * turn,
      );
      m.position.y = -3 * (1 - q) ** 3;
    }
    if (!ready) {
      waiting = true;
      return;
    }
    R.render(scene, camera);
    host.classList.add('live');
    raf = requestAnimationFrame(frame);
  }
  frame(start);
}
