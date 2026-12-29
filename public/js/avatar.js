// Stylized anime-inspired 3D host "Tara (तारा)" + @pixiv/three-vrm model loader
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

export const AVATAR_PRESETS = {
  crimson: {
    label: 'Crimson Studio',
    hair: '#222436',
    hairHighlight: '#525b86',
    eyeTop: '#241b35',
    eyeMid: '#c64652',
    eyeBottom: '#ffac8d',
    jacket: '#2c303e',
    accent: '#e05348',
    ribbon: '#d64545',
    gold: '#f0b85a',
    skirt: '#232633',
    skin: '#ffe6d8'
  },
  mint: {
    label: 'Sky Mint',
    hair: '#2d3f54',
    hairHighlight: '#6fb6cf',
    eyeTop: '#16384d',
    eyeMid: '#37a4b5',
    eyeBottom: '#9cf5df',
    jacket: '#f4f7f9',
    accent: '#39a99d',
    ribbon: '#2c8fa3',
    gold: '#f3c669',
    skirt: '#2c3d4f',
    skin: '#ffeadc'
  },
  amber: {
    label: 'Amber Dusk',
    hair: '#4b2d24',
    hairHighlight: '#a56747',
    eyeTop: '#331c15',
    eyeMid: '#d4743b',
    eyeBottom: '#ffdf8c',
    jacket: '#32292a',
    accent: '#e08a3d',
    ribbon: '#cf5d3c',
    gold: '#f7c966',
    skirt: '#2b2425',
    skin: '#fde1cf'
  },
  ink: {
    label: 'Ink Classic',
    hair: '#1e1f26',
    hairHighlight: '#5a6073',
    eyeTop: '#151822',
    eyeMid: '#4c7be0',
    eyeBottom: '#a7d7ff',
    jacket: '#20242d',
    accent: '#6393eb',
    ribbon: '#d84f53',
    gold: '#eac16a',
    skirt: '#1b1d26',
    skin: '#ffe9dc'
  }
};

function createToonRamp() {
  const data = new Uint8Array([
    130, 130, 130, 255,
    188, 188, 188, 255,
    235, 235, 235, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function createEyeTexture(topHex, midHex, botHex) {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // Sclera background
  ctx.fillStyle = '#fff9f5';
  ctx.fillRect(0, 0, size, size);

  // Subtle top eyelid shadow across sclera
  const scleraShade = ctx.createLinearGradient(0, 0, 0, size * 0.48);
  scleraShade.addColorStop(0, 'rgba(130, 108, 128, 0.34)');
  scleraShade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = scleraShade;
  ctx.fillRect(0, 0, size, size * 0.5);

  const cx = size * 0.5;
  const cy = size * 0.53;
  const rx = size * 0.32;
  const ry = size * 0.38;

  // Iris clip
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  const irisGrad = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
  irisGrad.addColorStop(0.0, topHex);
  irisGrad.addColorStop(0.45, midHex);
  irisGrad.addColorStop(0.82, botHex);
  irisGrad.addColorStop(1.0, '#fff7e8');
  ctx.fillStyle = irisGrad;
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);

  // Radial iris fibers
  for (let i = 0; i < 42; i++) {
    const ang = (i / 42) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(10,10,20,0.16)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rx * 0.32, cy + Math.sin(ang) * ry * 0.32);
    ctx.lineTo(cx + Math.cos(ang) * rx * 0.96, cy + Math.sin(ang) * ry * 0.96);
    ctx.stroke();
  }

  // Deep pupil
  ctx.fillStyle = '#181422';
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.04, rx * 0.34, ry * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bottom glowing crescent
  ctx.strokeStyle = 'rgba(255,252,235,0.82)';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + ry * 0.14, rx * 0.62, 0.28 * Math.PI, 0.72 * Math.PI);
  ctx.stroke();

  // Outer iris dark ring
  ctx.strokeStyle = topHex;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  // Catchlights (classic glossy anime shine)
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.36, cy - ry * 0.36, rx * 0.26, ry * 0.2, -0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(cx + rx * 0.38, cy + ry * 0.32, rx * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.arc(cx + rx * 0.14, cy - ry * 0.5, rx * 0.07, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlushTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(255, 118, 128, 0.72)');
  g.addColorStop(0.55, 'rgba(255, 132, 138, 0.28)');
  g.addColorStop(1, 'rgba(255, 132, 138, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle cute diagonal blush lines
  ctx.strokeStyle = 'rgba(235, 92, 108, 0.26)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    const x = size * 0.5 + i * 26;
    ctx.beginPath();
    ctx.moveTo(x - 6, size * 0.56);
    ctx.lineTo(x + 8, size * 0.44);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarSpriteTexture(colorHex) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = colorHex;
  ctx.shadowColor = colorHex;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 38 : 11;
    const a = (i * Math.PI) / 4;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftBackdropTexture() {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Warm dusk broadcast studio backdrop (charcoal-plum-terracotta glow, zero neon cliché)
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 40, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#3e2f38');
  bg.addColorStop(0.45, '#25212a');
  bg.addColorStop(1, '#141319');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Warm studio rim halo
  const halo = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.36, w * 0.36);
  halo.addColorStop(0, 'rgba(235, 118, 96, 0.28)');
  halo.addColorStop(0.55, 'rgba(240, 184, 90, 0.08)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, h);

  // Subtle soft bokeh circles
  const spots = [
    [0.18, 0.24, 58, 'rgba(240,184,90,0.08)'],
    [0.82, 0.20, 74, 'rgba(229,89,76,0.09)'],
    [0.14, 0.70, 90, 'rgba(255,214,190,0.05)'],
    [0.86, 0.66, 80, 'rgba(240,184,90,0.06)'],
    [0.34, 0.16, 36, 'rgba(255,235,220,0.06)'],
    [0.68, 0.78, 52, 'rgba(229,89,76,0.06)']
  ];
  for (const [x, y, r, col] of spots) {
    const sg = ctx.createRadialGradient(w * x, h * y, 0, w * x, h * y, r);
    sg.addColorStop(0, col);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(w * x, h * y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarShape(outerR, innerR) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createSculptedHeadGeometry() {
  const geo = new THREE.SphereGeometry(0.165, 42, 34);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Slightly taller & softer anime oval with subtle chin taper
    y *= 1.07;
    if (y < 0) {
      const t = Math.min(1, -y / 0.175);
      const chinTaper = 1 - t * 0.24;
      x *= chinTaper;
      z *= 1 - t * 0.12;
      if (z > 0) {
        // Gentle forward chin line
        z += t * (1 - t) * 0.025;
      }
      // Subtle cheek fullness near upper lower-face
      const cheek = Math.exp(-Math.pow((t - 0.34) / 0.26, 2));
      x *= 1 + cheek * 0.065;
    } else {
      // Slightly wider cranium for cute anime silhouette
      x *= 1.02;
    }

    // Very subtly flatten face front for clean anime eyes
    if (z > 0.08 && y < 0.06 && y > -0.10) {
      z = 0.08 + (z - 0.08) * 0.86;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export class AvatarStage {
  constructor(canvas, voiceEngine) {
    this.canvas = canvas;
    this.voice = voiceEngine;
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.mood = 'happy';
    this.moodTimer = 0;
    this.action = 'idle'; // idle | wave | cheer | dance | think
    this.actionTimer = 0;
    this.presetKey = 'crimson';
    this.showAccessories = true;
    this.bgMode = 'studio'; // studio | room | green | blue | transparent
    this.frameMode = 'bust'; // bust | closeup | full
    this.activeModel = 'builtin'; // builtin | vrm

    // Gaze pointer tracking
    this.lookTarget = { x: 0, y: 0 };
    this.lookSmooth = { x: 0, y: 0 };

    // Blink state
    this.blinkTimer = 2.6;
    this.blinkProgress = 0; // 0 open -> 1 closed

    // Hair spring state
    this.hairSwayX = 0;
    this.hairSwayVelX = 0;
    this.hairSwayZ = 0;
    this.hairSwayVelZ = 0;
    this.lastHeadRotY = 0;

    // Celebration particles
    this.particles = [];

    // VRM state
    this.vrm = null;
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.register((parser) => new VRMLoaderPlugin(parser));

    this._initScene();
    this._initBackdrop();
    this._buildTara();
    this._bindEvents();
    this.setFraming('bust');
    this.setBackground('studio');
    this._loop();
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(28, 16 / 9, 0.1, 30);
    this.camTarget = new THREE.Vector3(0, 1.38, 0);
    this.camPosGoal = new THREE.Vector3(0, 1.44, 1.55);
    this.camLookGoal = new THREE.Vector3(0, 1.38, 0);
    this.camera.position.copy(this.camPosGoal);
    this.camera.lookAt(this.camLookGoal);

    // Warm studio 3-point lighting tailored for anime cel shading
    this.hemiLight = new THREE.HemisphereLight('#fff4ee', '#3d3448', 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff2e6', 1.75);
    this.keyLight.position.set(1.6, 2.4, 2.2);
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#d6e2ff', 0.55);
    this.fillLight.position.set(-1.8, 1.6, 1.4);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight('#ff9b85', 1.05);
    this.rimLight.position.set(-0.8, 1.9, -2.0);
    this.scene.add(this.rimLight);

    this.toonRamp = createToonRamp();
    this.studioBgTex = createSoftBackdropTexture();
    this.starTexGold = createStarSpriteTexture('#f7cf73');
    this.starTexCoral = createStarSpriteTexture('#ff8b7d');
    this.starTexCream = createStarSpriteTexture('#fff4e2');

    // Floating celebration group
    this.fxGroup = new THREE.Group();
    this.scene.add(this.fxGroup);
  }

  _initBackdrop() {
    this.roomGroup = new THREE.Group();

    // Soft glowing stage floor ring
    const floorGeo = new THREE.RingGeometry(0.46, 0.52, 64);
    const floorMat = new THREE.MeshBasicMaterial({
      color: '#e05348',
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(floorGeo, floorMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    this.roomGroup.add(ring);

    const floorDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.47, 64),
      new THREE.MeshBasicMaterial({
        color: '#1b171f',
        transparent: true,
        opacity: 0.58
      })
    );
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = 0.005;
    this.roomGroup.add(floorDisc);

    // Subtle glowing arch behind Tara (Broadcast studio motif)
    const archMat = new THREE.MeshBasicMaterial({
      color: '#f0b85a',
      transparent: true,
      opacity: 0.24
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.012, 12, 80, Math.PI * 1.15), archMat);
    arch.position.set(0, 1.15, -1.2);
    arch.rotation.z = -0.23;
    this.roomGroup.add(arch);

    const arch2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.008, 12, 80),
      new THREE.MeshBasicMaterial({ color: '#e5594c', transparent: true, opacity: 0.16 })
    );
    arch2.position.set(0, 1.32, -1.35);
    this.roomGroup.add(arch2);

    this.scene.add(this.roomGroup);
    this.stageRing = ring;
  }

  _buildTara() {
    const p = AVATAR_PRESETS[this.presetKey];
    const root = new THREE.Group();
    this.taraRoot = root;
    this.scene.add(root);

    // Shared materials (kept on this.taraMats for live preset switching!)
    this.taraMats = {
      skin: new THREE.MeshToonMaterial({ color: p.skin, gradientMap: this.toonRamp }),
      hair: new THREE.MeshToonMaterial({ color: p.hair, gradientMap: this.toonRamp, side: THREE.DoubleSide }),
      hairHighlight: new THREE.MeshToonMaterial({
        color: p.hairHighlight,
        gradientMap: this.toonRamp,
        transparent: true,
        opacity: 0.55
      }),
      jacket: new THREE.MeshToonMaterial({ color: p.jacket, gradientMap: this.toonRamp }),
      shirt: new THREE.MeshToonMaterial({ color: '#fff8f1', gradientMap: this.toonRamp }),
      accent: new THREE.MeshToonMaterial({ color: p.accent, gradientMap: this.toonRamp }),
      ribbon: new THREE.MeshToonMaterial({ color: p.ribbon, gradientMap: this.toonRamp }),
      gold: new THREE.MeshStandardMaterial({ color: p.gold, metalness: 0.72, roughness: 0.25 }),
      skirt: new THREE.MeshToonMaterial({ color: p.skirt, gradientMap: this.toonRamp }),
      lash: new THREE.MeshBasicMaterial({ color: '#211926' }),
      brow: new THREE.MeshBasicMaterial({ color: p.hair }),
      mouthInner: new THREE.MeshBasicMaterial({ color: '#9c2d3f' }),
      tongue: new THREE.MeshBasicMaterial({ color: '#ee7585' }),
      blush: new THREE.MeshBasicMaterial({
        map: createBlushTexture(),
        transparent: true,
        opacity: 0.52,
        depthWrite: false
      }),
      eye: new THREE.MeshBasicMaterial({
        map: createEyeTexture(p.eyeTop, p.eyeMid, p.eyeBottom)
      })
    };

    // --- Pelvis / Lower Body ---
    const body = new THREE.Group();
    body.position.set(0, 0.92, 0);
    root.add(body);
    this.taraBody = body;

    // Legs (visible in Full view)
    const legGeo = new THREE.CapsuleGeometry(0.056, 0.52, 8, 16);
    const sockMat = new THREE.MeshToonMaterial({ color: '#262833', gradientMap: this.toonRamp });
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, this.taraMats.skin);
      leg.position.set(side * 0.088, -0.34, 0);
      body.add(leg);

      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.34, 16), sockMat);
      sock.position.set(side * 0.088, -0.58, 0);
      body.add(sock);

      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.06, 6, 12), this.taraMats.jacket);
      shoe.rotation.x = Math.PI / 2;
      shoe.position.set(side * 0.088, -0.78, 0.032);
      body.add(shoe);
    }

    // Pleated Skirt
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.24, 0.28, 28), this.taraMats.skirt);
    skirt.position.set(0, -0.02, 0);
    body.add(skirt);

    const skirtTrim = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.008, 8, 40), this.taraMats.accent);
    skirtTrim.rotation.x = Math.PI / 2;
    skirtTrim.position.set(0, -0.145, 0);
    body.add(skirtTrim);

    // --- Upper Torso ---
    const torso = new THREE.Group();
    torso.position.set(0, 0.11, 0);
    body.add(torso);
    this.taraTorso = torso;

    // Blouse core
    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.105, 0.22, 24), this.taraMats.shirt);
    waist.position.y = 0.06;
    torso.add(waist);

    // Tailored Jacket Chest
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.115, 0.24, 24), this.taraMats.jacket);
    chest.scale.set(1.08, 1, 0.78);
    chest.position.y = 0.16;
    torso.add(chest);

    // Jacket white front lapel V-opening
    const lapelGeo = new THREE.BoxGeometry(0.06, 0.16, 0.025);
    const lapelL = new THREE.Mesh(lapelGeo, this.taraMats.shirt);
    lapelL.position.set(-0.026, 0.19, 0.095);
    lapelL.rotation.z = 0.22;
    torso.add(lapelL);
    const lapelR = new THREE.Mesh(lapelGeo, this.taraMats.shirt);
    lapelR.position.set(0.026, 0.19, 0.095);
    lapelR.rotation.z = -0.22;
    torso.add(lapelR);

    // Crimson Jacket Collar Trim
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.016, 10, 28), this.taraMats.accent);
    collar.rotation.x = Math.PI / 2 + 0.14;
    collar.position.set(0, 0.282, 0.015);
    torso.add(collar);

    // Cute Ribbon Bow & Gold Star Brooch
    const bowGroup = new THREE.Group();
    bowGroup.position.set(0, 0.245, 0.116);
    for (const side of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.068, 4), this.taraMats.ribbon);
      loop.rotation.z = side * Math.PI / 2;
      loop.scale.set(0.7, 1, 0.35);
      loop.position.set(side * 0.038, 0, 0);
      bowGroup.add(loop);

      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.085, 0.01), this.taraMats.ribbon);
      tail.position.set(side * 0.02, -0.048, -0.004);
      tail.rotation.z = side * -0.26;
      bowGroup.add(tail);
    }
    const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.019, 0.008), {
      depth: 0.008,
      bevelEnabled: false
    });
    const brooch = new THREE.Mesh(starGeo, this.taraMats.gold);
    brooch.position.set(0, 0, 0.008);
    bowGroup.add(brooch);
    torso.add(bowGroup);

    // --- Arms (Pivot at shoulders!) ---
    this.taraArms = {};
    for (const side of [-1, 1]) {
      const key = side === -1 ? 'L' : 'R';
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.17, 0.25, 0);
      torso.add(shoulder);

      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 8, 16), this.taraMats.jacket);
      sleeve.position.set(0, -0.1, 0);
      shoulder.add(sleeve);

      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.008, 8, 20), this.taraMats.accent);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.19, 0);
      shoulder.add(cuff);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.2, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.16, 8, 14), this.taraMats.shirt);
      forearm.position.set(0, -0.085, 0);
      elbow.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 14, 12), this.taraMats.skin);
      hand.scale.set(0.95, 1.15, 0.72);
      hand.position.set(0, -0.185, 0.006);
      elbow.add(hand);

      this.taraArms[key] = { shoulder, elbow, side };
    }

    // --- Neck & Head ---
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.1, 18), this.taraMats.skin);
    neck.position.set(0, 0.315, 0);
    torso.add(neck);

    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.365, 0.01);
    torso.add(headPivot);
    this.taraHead = headPivot;

    // Sculpted anime face/head
    const headMesh = new THREE.Mesh(createSculptedHeadGeometry(), this.taraMats.skin);
    headMesh.position.set(0, 0.145, 0);
    headPivot.add(headMesh);

    // Subtle cute ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), this.taraMats.skin);
      ear.scale.set(0.55, 1.0, 0.85);
      ear.position.set(side * 0.158, 0.125, -0.015);
      headPivot.add(ear);
    }

    // Tiny cute nose dot/bump
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.022, 8), this.taraMats.skin);
    nose.rotation.x = Math.PI / 2 - 0.15;
    nose.position.set(0, 0.105, 0.156);
    headPivot.add(nose);

    // Cheek Blush Planes
    this.taraBlush = [];
    for (const side of [-1, 1]) {
      const blush = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.038), this.taraMats.blush);
      blush.position.set(side * 0.088, 0.095, 0.139);
      blush.rotation.y = side * 0.36;
      blush.rotation.x = 0.05;
      headPivot.add(blush);
      this.taraBlush.push(blush);
    }

    // --- Expressive Anime Eyes ---
    this.taraEyes = [];
    this.taraBrows = [];
    for (const side of [-1, 1]) {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.064, 0.136, 0.145);
      eyeGroup.rotation.y = side * 0.22;

      // Slightly curved eye plane
      const eyePlane = new THREE.Mesh(new THREE.CircleGeometry(0.041, 24), this.taraMats.eye);
      eyePlane.scale.set(0.94, 1.05, 1);
      eyeGroup.add(eyePlane);

      // Thick curved anime upper eyelash
      const lash = new THREE.Mesh(
        new THREE.TorusGeometry(0.041, 0.0055, 8, 24, Math.PI * 0.92),
        this.taraMats.lash
      );
      lash.position.set(0, 0.005, 0.004);
      lash.rotation.z = 0.12;
      lash.scale.set(1.03, 1.06, 0.6);
      eyeGroup.add(lash);

      // Eyelid shutter (for blinking)
      const eyelid = new THREE.Mesh(new THREE.PlaneGeometry(0.094, 0.094), this.taraMats.skin);
      eyelid.position.set(0, 0.047, 0.006);
      eyelid.scale.set(1, 0.01, 1);
      eyeGroup.add(eyelid);

      // Happy squint arc (shown during happy/excited blink!)
      const happyArc = new THREE.Mesh(
        new THREE.TorusGeometry(0.032, 0.005, 8, 20, Math.PI),
        this.taraMats.lash
      );
      happyArc.position.set(0, -0.004, 0.008);
      happyArc.visible = false;
      eyeGroup.add(happyArc);

      headPivot.add(eyeGroup);
      this.taraEyes.push({ group: eyeGroup, plane: eyePlane, lash, eyelid, happyArc, side });

      // Expressive eyebrow
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.042, 4, 8), this.taraMats.brow);
      brow.rotation.z = Math.PI / 2 - side * 0.08;
      brow.position.set(side * 0.064, 0.194, 0.146);
      brow.rotation.y = side * 0.20;
      headPivot.add(brow);
      this.taraBrows.push({ mesh: brow, side, baseY: 0.194 });
    }

    // --- Articulated Anime Mouth ---
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, 0.062, 0.154);
    headPivot.add(mouthGroup);
    this.taraMouth = mouthGroup;

    // Smile line (shown when closed / gentle smile)
    const smileLine = new THREE.Mesh(
      new THREE.TorusGeometry(0.021, 0.0028, 6, 18, Math.PI * 0.85),
      this.taraMats.lash
    );
    smileLine.rotation.z = Math.PI + 0.24;
    smileLine.position.set(0, 0.006, 0.003);
    mouthGroup.add(smileLine);

    // Open mouth interior (scales smoothly with real-time TTS volume!)
    const mouthOpen = new THREE.Group();
    const mouthCavity = new THREE.Mesh(new THREE.CircleGeometry(0.023, 18), this.taraMats.mouthInner);
    mouthCavity.scale.set(1.0, 0.72, 1);
    mouthOpen.add(mouthCavity);

    const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.014, 14), this.taraMats.tongue);
    tongue.position.set(0, -0.007, 0.001);
    tongue.scale.set(1.05, 0.72, 1);
    mouthOpen.add(tongue);
    mouthOpen.visible = false;
    mouthGroup.add(mouthOpen);

    this.taraSmileLine = smileLine;
    this.taraMouthOpen = mouthOpen;

    // --- Stylized Layered Anime Hair ---
    const hairGroup = new THREE.Group();
    headPivot.add(hairGroup);

    // Main top hair cap (tilted back so the front hairline stays cleanly above the eyebrows!)
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.186, 34, 26, 0, Math.PI * 2, 0, Math.PI * 0.44),
      this.taraMats.hair
    );
    cap.scale.set(1.03, 1.06, 1.04);
    cap.position.set(0, 0.165, -0.018);
    cap.rotation.x = -0.34;
    hairGroup.add(cap);

    // Back skull shell so there are no gaps behind the ears
    const backCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.184, 28, 22, Math.PI * 0.15, Math.PI * 1.7, Math.PI * 0.32, Math.PI * 0.42),
      this.taraMats.hair
    );
    backCap.rotation.y = Math.PI / 2;
    backCap.scale.set(1.02, 1.04, 1.02);
    backCap.position.set(0, 0.15, -0.025);
    hairGroup.add(backCap);

    // Soft anime angel-ring hair highlight band
    const sheen = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.011, 8, 36, Math.PI * 0.8),
      this.taraMats.hairHighlight
    );
    sheen.rotation.x = Math.PI / 2 - 0.55;
    sheen.rotation.z = 0.28;
    sheen.position.set(0, 0.282, 0.042);
    hairGroup.add(sheen);

    // Front parted bangs (short tapered strands resting above the eyebrows!)
    const bangSpecs = [
      { x: -0.108, y: 0.236, z: 0.145, rz: 0.26, rx: -0.22, sx: 0.65, sy: 1.08, h: 0.115 },
      { x: -0.052, y: 0.258, z: 0.162, rz: 0.12, rx: -0.22, sx: 0.58, sy: 0.94, h: 0.095 },
      { x: 0.002,  y: 0.266, z: 0.166, rz: -0.04, rx: -0.20, sx: 0.44, sy: 0.85, h: 0.088 },
      { x: 0.054,  y: 0.258, z: 0.162, rz: -0.12, rx: -0.22, sx: 0.58, sy: 0.94, h: 0.095 },
      { x: 0.11,   y: 0.236, z: 0.145, rz: -0.26, rx: -0.22, sx: 0.65, sy: 1.08, h: 0.115 }
    ];
    for (const b of bangSpecs) {
      const strand = new THREE.Mesh(new THREE.ConeGeometry(0.044, b.h, 10), this.taraMats.hair);
      strand.rotation.x = Math.PI + b.rx;
      strand.rotation.z = b.rz;
      strand.scale.set(b.sx, b.sy, 0.32);
      strand.position.set(b.x, b.y, b.z);
      hairGroup.add(strand);
    }

    // Side framing locks (with subtle spring sway!)
    this.taraSideHair = new THREE.Group();
    this.taraSideHair.position.set(0, 0.18, 0.068);
    hairGroup.add(this.taraSideHair);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.ConeGeometry(0.044, 0.29, 12), this.taraMats.hair);
      lock.rotation.x = Math.PI + 0.05;
      lock.rotation.z = side * 0.08;
      lock.scale.set(0.75, 1.0, 0.5);
      lock.position.set(side * 0.156, -0.105, 0.015);
      this.taraSideHair.add(lock);
    }

    // Long flowing back hair (spring-animated!)
    this.taraBackHair = new THREE.Group();
    this.taraBackHair.position.set(0, 0.16, -0.095);
    hairGroup.add(this.taraBackHair);

    const backCurtain = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.23, 0.48, 22, 1, false, Math.PI * 0.6, Math.PI * 1.8),
      this.taraMats.hair
    );
    backCurtain.position.set(0, -0.2, 0.02);
    backCurtain.scale.set(1.06, 1, 0.66);
    this.taraBackHair.add(backCurtain);

    // Playful high twin side-ribbons + Tara Star Hairpin
    this.taraTails = new THREE.Group();
    this.taraTails.position.set(0, 0.25, -0.08);
    hairGroup.add(this.taraTails);
    for (const side of [-1, 1]) {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.012, 8, 18), this.taraMats.accent);
      tie.position.set(side * 0.16, 0.01, -0.02);
      tie.rotation.y = side * 0.7;
      this.taraTails.add(tie);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.42, 14), this.taraMats.hair);
      tail.rotation.x = Math.PI + 0.1;
      tail.rotation.z = side * -0.22;
      tail.scale.set(0.85, 1, 0.62);
      tail.position.set(side * 0.22, -0.17, -0.04);
      this.taraTails.add(tail);
    }

    // --- Toggleable Streamer Accessories (Star Hairpin + Studio Headset) ---
    this.taraAccessories = new THREE.Group();
    headPivot.add(this.taraAccessories);

    // Signature Himalayan Gold Star Hairpin ("Tara")
    const hairpin = new THREE.Mesh(
      new THREE.ExtrudeGeometry(createStarShape(0.036, 0.015), { depth: 0.01, bevelEnabled: false }),
      this.taraMats.gold
    );
    hairpin.position.set(0.118, 0.258, 0.145);
    hairpin.rotation.y = 0.44;
    hairpin.rotation.z = -0.25;
    this.taraAccessories.add(hairpin);

    // Sleek Broadcast Headset + Boom Mic
    const bandMat = new THREE.MeshStandardMaterial({ color: '#242731', metalness: 0.45, roughness: 0.4 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.012, 10, 36, Math.PI * 1.02), bandMat);
    band.position.set(0, 0.155, -0.005);
    band.rotation.z = -0.01;
    this.taraAccessories.add(band);

    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.036, 22), bandMat);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(side * 0.188, 0.135, -0.005);
      this.taraAccessories.add(cup);

      const cupRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.005, 8, 24), this.taraMats.accent);
      cupRing.rotation.y = Math.PI / 2;
      cupRing.position.set(side * 0.207, 0.135, -0.005);
      this.taraAccessories.add(cupRing);
    }

    // Boom Mic curve
    const boomCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.19, 0.115, 0.01),
      new THREE.Vector3(-0.18, 0.065, 0.095),
      new THREE.Vector3(-0.085, 0.052, 0.16)
    ]);
    const boom = new THREE.Mesh(new THREE.TubeGeometry(boomCurve, 16, 0.0045, 8, false), bandMat);
    this.taraAccessories.add(boom);

    const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 12, 10), this.taraMats.accent);
    micTip.scale.set(1.2, 0.85, 0.85);
    micTip.position.set(-0.082, 0.052, 0.162);
    this.taraAccessories.add(micTip);
  }

  applyPreset(key) {
    const p = AVATAR_PRESETS[key];
    if (!p) return;
    this.presetKey = key;
    this.taraMats.hair.color.set(p.hair);
    this.taraMats.hairHighlight.color.set(p.hairHighlight);
    this.taraMats.brow.color.set(p.hair);
    this.taraMats.jacket.color.set(p.jacket);
    this.taraMats.accent.color.set(p.accent);
    this.taraMats.ribbon.color.set(p.ribbon);
    this.taraMats.gold.color.set(p.gold);
    this.taraMats.skirt.color.set(p.skirt);
    this.taraMats.skin.color.set(p.skin);

    if (this.taraMats.eye.map) this.taraMats.eye.map.dispose();
    this.taraMats.eye.map = createEyeTexture(p.eyeTop, p.eyeMid, p.eyeBottom);
    this.taraMats.eye.needsUpdate = true;

    if (this.stageRing) {
      this.stageRing.material.color.set(p.accent);
    }
  }

  setAccessoriesVisible(visible) {
    this.showAccessories = Boolean(visible);
    if (this.taraAccessories) this.taraAccessories.visible = this.showAccessories;
  }

  setBackground(mode) {
    this.bgMode = mode;
    if (mode === 'green') {
      this.scene.background = new THREE.Color('#00b140');
      this.roomGroup.visible = false;
    } else if (mode === 'blue') {
      this.scene.background = new THREE.Color('#0047bb');
      this.roomGroup.visible = false;
    } else if (mode === 'transparent') {
      this.scene.background = null;
      this.renderer.setClearAlpha(0);
      this.roomGroup.visible = false;
    } else if (mode === 'room') {
      this.scene.background = this.studioBgTex;
      this.roomGroup.visible = true;
    } else {
      this.scene.background = this.studioBgTex;
      this.roomGroup.visible = true;
    }
  }

  setFraming(mode) {
    this.frameMode = mode;
    const isPortrait = this.camera.aspect < 1.05;
    if (mode === 'closeup') {
      this.camPosGoal.set(0, 1.48, isPortrait ? 1.52 : 1.18);
      this.camLookGoal.set(0, 1.41, 0);
    } else if (mode === 'full') {
      this.camPosGoal.set(0, 1.05, isPortrait ? 3.85 : 3.35);
      this.camLookGoal.set(0, 0.90, 0);
    } else {
      this.camPosGoal.set(0, 1.40, isPortrait ? 2.15 : 1.72);
      this.camLookGoal.set(0, 1.28, 0);
    }
  }

  setMood(mood, duration = 4.5) {
    this.mood = mood || 'happy';
    this.moodTimer = duration;
    if (mood === 'excited') {
      this.triggerAction('cheer', 2.4);
      this.spawnBurst(18);
    } else if (mood === 'wave') {
      this.triggerAction('wave', 2.2);
    } else if (mood === 'think') {
      this.triggerAction('think', 2.6);
    } else if (mood === 'surprised') {
      this.spawnBurst(8);
    }
  }

  triggerAction(action, duration = 2.4) {
    this.action = action;
    this.actionTimer = duration;
    if (action === 'cheer' || action === 'dance') {
      this.spawnBurst(20);
    }
  }

  spawnBurst(count = 16) {
    const textures = [this.starTexGold, this.starTexCoral, this.starTexCream];
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: textures[i % textures.length],
        transparent: true,
        opacity: 1,
        depthWrite: false
      });
      const sprite = new THREE.Sprite(mat);
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const radius = 0.22 + Math.random() * 0.22;
      sprite.position.set(
        Math.cos(angle) * radius,
        1.25 + Math.random() * 0.35,
        0.15 + Math.random() * 0.25
      );
      const scale = 0.065 + Math.random() * 0.06;
      sprite.scale.set(scale, scale, 1);
      this.fxGroup.add(sprite);
      this.particles.push({
        sprite,
        vx: Math.cos(angle) * (0.28 + Math.random() * 0.35),
        vy: 0.45 + Math.random() * 0.55,
        vz: (Math.random() - 0.5) * 0.25,
        life: 0,
        maxLife: 1.1 + Math.random() * 0.7
      });
    }
  }

  async loadVRM(file) {
    const url = typeof file === 'string' ? file : URL.createObjectURL(file);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      const vrm = gltf.userData.vrm;
      if (!vrm) throw new Error('File does not contain valid VRM avatar data');

      VRMUtils.removeUnnecessaryVertices(gltf.scene);
      VRMUtils.combineSkeletons(gltf.scene);
      VRMUtils.rotateVRM0(vrm);

      if (this.vrm) {
        this.scene.remove(this.vrm.scene);
        VRMUtils.deepDispose(this.vrm.scene);
      }

      vrm.scene.traverse((obj) => {
        obj.frustumCulled = false;
      });

      this.vrm = vrm;
      this.scene.add(vrm.scene);
      this.taraRoot.visible = false;
      this.activeModel = 'vrm';
      this.spawnBurst(14);
      return { ok: true, name: file?.name || 'Custom VRM' };
    } finally {
      if (typeof file !== 'string') {
        URL.revokeObjectURL(url);
      }
    }
  }

  useBuiltinAvatar() {
    if (this.vrm) {
      this.vrm.scene.visible = false;
    }
    this.taraRoot.visible = true;
    this.activeModel = 'builtin';
  }

  _bindEvents() {
    window.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.lookTarget.x = Math.max(-1, Math.min(1, nx));
      this.lookTarget.y = Math.max(-1, Math.min(1, -ny));
    });
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.frameMode) this.setFraming(this.frameMode);
  }

  _updateBlink(dt) {
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt * 11;
      if (this.blinkProgress >= Math.PI) {
        this.blinkProgress = 0;
        this.blinkTimer = Math.random() < 0.16 ? 0.2 : 2.2 + Math.random() * 3.4;
      }
    }
    return Math.sin(this.blinkProgress);
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.sprite);
        p.sprite.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      const t = p.life / p.maxLife;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.vy -= 0.4 * dt;
      p.sprite.material.opacity = 1 - t * t;
      p.sprite.scale.multiplyScalar(1 - dt * 0.25);
    }
  }

  _updateTara(dt, talkLevel, blinkAmount) {
    const t = this.elapsed;
    const speaking = this.voice?.isSpeaking;

    // Gentle breathing & idle sway
    const breath = Math.sin(t * 2.1) * 0.008;
    const bounce = this.action === 'cheer'
      ? Math.abs(Math.sin(t * 9.2)) * 0.055
      : this.action === 'dance'
        ? Math.abs(Math.sin(t * 6.5)) * 0.032
        : 0;

    this.taraBody.position.y = 0.92 + breath + bounce;
    this.taraBody.rotation.z = this.action === 'dance'
      ? Math.sin(t * 3.25) * 0.075
      : Math.sin(t * 0.9) * 0.014;

    // Head tracking + lively talking nods
    const nod = speaking ? Math.sin(t * 10.5) * talkLevel * 0.075 : 0;
    const tilt =
      this.mood === 'shy' ? 0.14 :
      this.mood === 'think' ? -0.11 :
      this.mood === 'happy' ? Math.sin(t * 1.1) * 0.045 :
      Math.sin(t * 0.85) * 0.028;

    const headRotY = this.lookSmooth.x * 0.26 + Math.sin(t * 0.7) * 0.035;
    const headRotX = -this.lookSmooth.y * 0.14 + nod + (this.mood === 'shy' ? 0.06 : 0);

    this.taraHead.rotation.y = headRotY;
    this.taraHead.rotation.x = headRotX;
    this.taraHead.rotation.z = tilt;

    // Secondary hair spring physics
    const headVelY = (headRotY - this.lastHeadRotY) / Math.max(dt, 0.008);
    this.lastHeadRotY = headRotY;
    const targetSwayZ = -tilt * 0.45 - Math.max(-0.25, Math.min(0.25, headVelY * 0.12)) + Math.sin(t * 1.7) * 0.025;
    this.hairSwayVelZ += (targetSwayZ - this.hairSwayZ) * 48 * dt;
    this.hairSwayVelZ *= Math.pow(0.06, dt);
    this.hairSwayZ += this.hairSwayVelZ * dt;

    const targetSwayX = -headRotX * 0.35 + bounce * 1.8;
    this.hairSwayVelX += (targetSwayX - this.hairSwayX) * 44 * dt;
    this.hairSwayVelX *= Math.pow(0.08, dt);
    this.hairSwayX += this.hairSwayVelX * dt;

    this.taraBackHair.rotation.z = this.hairSwayZ;
    this.taraBackHair.rotation.x = Math.max(-0.18, Math.min(0.28, this.hairSwayX));
    this.taraSideHair.rotation.z = this.hairSwayZ * 0.75;
    this.taraTails.rotation.z = this.hairSwayZ * 1.15;
    this.taraTails.rotation.x = Math.max(-0.12, Math.min(0.24, this.hairSwayX * 0.85));

    // Arms animation
    const { L, R } = this.taraArms;
    let lZ = -0.16, lX = 0.04, lElX = -0.12;
    let rZ = 0.16, rX = 0.04, rElX = -0.12;

    if (this.action === 'wave') {
      rZ = 2.05 + Math.sin(t * 10) * 0.25;
      rX = -0.25;
      rElX = -0.35;
      lZ = -0.22;
    } else if (this.action === 'cheer') {
      rZ = 2.25 + Math.sin(t * 11) * 0.16;
      lZ = -2.25 - Math.sin(t * 11) * 0.16;
      rElX = -0.22;
      lElX = -0.22;
    } else if (this.action === 'dance') {
      rZ = 0.85 + Math.sin(t * 6.5) * 0.45;
      lZ = -0.85 + Math.sin(t * 6.5) * 0.45;
      rElX = -0.75;
      lElX = -0.75;
    } else if (this.action === 'think') {
      rZ = 0.32;
      rX = -1.25;
      rElX = -1.15;
    } else if (speaking) {
      rZ = 0.22 + Math.sin(t * 3.8) * 0.08;
      rX = -0.18 - talkLevel * 0.18;
      rElX = -0.45 - talkLevel * 0.22;
      lZ = -0.2 + Math.cos(t * 3.4) * 0.06;
      lX = -0.12 - talkLevel * 0.1;
      lElX = -0.32;
    } else {
      lZ = -0.14 - Math.sin(t * 1.4) * 0.025;
      rZ = 0.14 + Math.sin(t * 1.4) * 0.025;
    }

    const lerpA = Math.min(1, dt * 10);
    L.shoulder.rotation.z += (lZ - L.shoulder.rotation.z) * lerpA;
    L.shoulder.rotation.x += (lX - L.shoulder.rotation.x) * lerpA;
    L.elbow.rotation.x += (lElX - L.elbow.rotation.x) * lerpA;
    R.shoulder.rotation.z += (rZ - R.shoulder.rotation.z) * lerpA;
    R.shoulder.rotation.x += (rX - R.shoulder.rotation.x) * lerpA;
    R.elbow.rotation.x += (rElX - R.elbow.rotation.x) * lerpA;

    // Eyes & expressions
    const isHappySquint = this.mood === 'excited' && this.action === 'cheer' && Math.sin(t * 5) > 0.35;
    for (const eye of this.taraEyes) {
      if (isHappySquint) {
        eye.plane.visible = false;
        eye.lash.visible = false;
        eye.eyelid.visible = false;
        eye.happyArc.visible = true;
      } else {
        eye.plane.visible = true;
        eye.lash.visible = true;
        eye.eyelid.visible = true;
        eye.happyArc.visible = false;
        const closeFactor = this.mood === 'surprised' ? 0 : blinkAmount;
        eye.eyelid.scale.y = Math.max(0.01, closeFactor);
        eye.eyelid.position.y = 0.046 - closeFactor * 0.046;
        eye.plane.scale.y = this.mood === 'surprised' ? 1.12 : 1.04;
      }
    }

    // Eyebrows
    for (const b of this.taraBrows) {
      let yOff = 0;
      let rot = 0;
      if (this.mood === 'excited' || this.mood === 'surprised') yOff = 0.014;
      else if (this.mood === 'sad') { yOff = -0.004; rot = b.side * 0.22; }
      else if (this.mood === 'think') { yOff = b.side === 1 ? 0.012 : -0.006; rot = b.side === -1 ? -0.14 : 0.06; }
      else if (this.mood === 'shy') { yOff = 0.005; rot = b.side * 0.14; }
      b.mesh.position.y = b.baseY + yOff;
      b.mesh.rotation.z = Math.PI / 2 - b.side * 0.08 + rot;
    }

    // Blush intensity
    const blushGoal = this.mood === 'shy' ? 0.92 : this.mood === 'excited' ? 0.78 : this.mood === 'happy' ? 0.56 : 0.36;
    this.taraMats.blush.opacity += (blushGoal - this.taraMats.blush.opacity) * Math.min(1, dt * 6);

    // Lip-sync mouth
    const open = Math.max(talkLevel, this.mood === 'surprised' ? 0.52 : 0);
    if (open > 0.08) {
      this.taraMouthOpen.visible = true;
      this.taraSmileLine.visible = false;
      this.taraMouthOpen.scale.set(
        this.mood === 'surprised' ? 0.65 : 0.78 + open * 0.36,
        0.3 + open * 1.18,
        1
      );
    } else {
      this.taraMouthOpen.visible = false;
      this.taraSmileLine.visible = true;
      this.taraSmileLine.rotation.z = this.mood === 'sad' ? 0.24 : Math.PI + 0.24;
      this.taraSmileLine.position.y = this.mood === 'sad' ? -0.006 : 0.006;
    }
  }

  _updateVRM(dt, talkLevel, blinkAmount) {
    if (!this.vrm) return;
    const t = this.elapsed;
    const em = this.vrm.expressionManager;
    if (em) {
      em.setValue('happy', this.mood === 'happy' || this.mood === 'excited' || this.mood === 'wave' ? 0.85 : 0);
      em.setValue('surprised', this.mood === 'surprised' ? 0.9 : 0);
      em.setValue('sad', this.mood === 'sad' ? 0.8 : 0);
      em.setValue('relaxed', this.mood === 'shy' ? 0.65 : 0);
      em.setValue('blink', blinkAmount);
      em.setValue('aa', Math.min(1, talkLevel * 1.1));
      em.setValue('oh', this.mood === 'surprised' ? 0.5 : 0);
    }

    const hum = this.vrm.humanoid;
    if (hum) {
      const head = hum.getNormalizedBoneNode('head');
      if (head) {
        head.rotation.y = this.lookSmooth.x * 0.22;
        head.rotation.x = -this.lookSmooth.y * 0.1 + (this.voice?.isSpeaking ? Math.sin(t * 9) * talkLevel * 0.07 : 0);
        head.rotation.z = Math.sin(t * 1.0) * 0.04;
      }
      const spine = hum.getNormalizedBoneNode('spine');
      if (spine) {
        spine.rotation.x = Math.sin(t * 1.9) * 0.015;
      }
      const rArm = hum.getNormalizedBoneNode('rightUpperArm');
      const lArm = hum.getNormalizedBoneNode('leftUpperArm');
      if (rArm && lArm) {
        if (this.action === 'wave') {
          rArm.rotation.z = 0.65 + Math.sin(t * 9) * 0.2;
          lArm.rotation.z = 1.2;
        } else if (this.action === 'cheer') {
          rArm.rotation.z = -0.5 + Math.sin(t * 10) * 0.15;
          lArm.rotation.z = 0.5 - Math.sin(t * 10) * 0.15;
        } else {
          rArm.rotation.z = -1.25;
          lArm.rotation.z = 1.25;
        }
      }
    }

    this.vrm.update(dt);
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    // Smooth look tracking
    this.lookSmooth.x += (this.lookTarget.x - this.lookSmooth.x) * Math.min(1, dt * 6);
    this.lookSmooth.y += (this.lookTarget.y - this.lookSmooth.y) * Math.min(1, dt * 6);

    // Smooth camera framing transition
    this.camera.position.lerp(this.camPosGoal, Math.min(1, dt * 5));
    this.camTarget.lerp(this.camLookGoal, Math.min(1, dt * 5));
    this.camera.lookAt(this.camTarget);

    // Mood / action timers
    if (this.moodTimer > 0) {
      this.moodTimer -= dt;
      if (this.moodTimer <= 0) this.mood = 'happy';
    }
    if (this.actionTimer > 0) {
      this.actionTimer -= dt;
      if (this.actionTimer <= 0) this.action = 'idle';
    }

    const talkLevel = this.voice ? this.voice.sampleLevel(dt) : 0;
    const blinkAmount = this._updateBlink(dt);

    if (this.activeModel === 'vrm' && this.vrm) {
      this._updateVRM(dt, talkLevel, blinkAmount);
    } else {
      this._updateTara(dt, talkLevel, blinkAmount);
    }

    this._updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
