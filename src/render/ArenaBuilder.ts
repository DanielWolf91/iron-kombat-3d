import {
  Color3,
  Color4,
  DynamicTexture,
  MeshBuilder,
  ParticleSystem,
  PointLight,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3
} from '@babylonjs/core';
import type { AbstractMesh, Scene } from '@babylonjs/core';
import { CRIMSON_SANCTUM } from '../data/arenas/crimsonSanctum.ts';
import { CYBER_DOJO, SKY_TOURNAMENT } from '../data/arenas/index.ts';
import type { ArenaId } from '../data/arenas/index.ts';
import { applyInkOutline, createToonMaterial } from './ToonMaterial.ts';

function createMoonTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('moonTex', { width: 256, height: 256 }, scene, true);
  const ctx = tex.getContext();
  ctx.fillStyle = '#d42a3a';
  ctx.fillRect(0, 0, 256, 256);
  const craters: [number, number, number][] = [[90, 80, 34], [170, 120, 26], [110, 170, 22], [60, 150, 14], [190, 60, 14], [150, 200, 16]];
  for (const [x, y, r] of craters) {
    ctx.fillStyle = '#9c1624';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ff6b6b';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x - 2, y - 2, r, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
  }
  tex.update();
  return tex;
}

export function createRadialParticleTexture(scene: Scene, name = 'sparkTex'): DynamicTexture {
  const tex = new DynamicTexture(name, { width: 64, height: 64 }, scene, false);
  const ctx = tex.getContext();
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.35, 'rgba(255, 230, 180, 0.85)');
  grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

function createStoneFloorTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('stoneFloorTex', { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext();

  ctx.fillStyle = '#1b1d26';
  ctx.fillRect(0, 0, 512, 512);

  // Flagstone grid with subtle weathered noise
  const tileW = 64;
  const tileH = 64;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const offsetX = row % 2 === 0 ? 0 : tileW * 0.5;
      const x = (col * tileW + offsetX) % 512;
      const y = row * tileH;
      const shade = 28 + ((row * 13 + col * 29) % 14);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 8})`;
      ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);

      ctx.strokeStyle = 'rgba(10, 10, 14, 0.75)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, tileW - 2, tileH - 2);
    }
  }

  // Ink-drawn cracks (manga style)
  ctx.strokeStyle = 'rgba(5, 5, 8, 0.9)';
  ctx.lineWidth = 3;
  const cracks: [number, number][][] = [
    [[40, 60], [70, 90], [64, 130], [100, 150]],
    [[430, 40], [400, 90], [420, 140], [380, 190]],
    [[60, 420], [110, 400], [130, 440], [180, 450]],
    [[440, 380], [410, 420], [450, 460]]
  ];
  for (const c of cracks) {
    ctx.beginPath();
    ctx.moveTo(c[0][0], c[0][1]);
    for (const [x, y] of c.slice(1)) ctx.lineTo(x, y);
    ctx.stroke();
  }

  // Central bronze/crimson combat sigil ring
  ctx.strokeStyle = 'rgba(184, 29, 42, 0.55)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 175, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(256, 256, 148, 0, Math.PI * 2);
  ctx.stroke();

  // Diagonal crosshairs inside medallion
  ctx.strokeStyle = 'rgba(184, 29, 42, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(130, 130);
  ctx.lineTo(382, 382);
  ctx.moveTo(382, 130);
  ctx.lineTo(130, 382);
  ctx.stroke();

  tex.update();
  return tex;
}

export interface ArenaRefs {
  root: TransformNode;
  wallLeft: AbstractMesh;
  wallRight: AbstractMesh;
  braziers: ParticleSystem[];
  ambientAsh: ParticleSystem;
  wallFlashMat: StandardMaterial;
  brazierLights: PointLight[];
}

export function buildCrimsonSanctumArena(
  scene: Scene,
  shadowGenerator: ShadowGenerator
): ArenaRefs {
  const root = new TransformNode('arenaRoot', scene);
  const sparkTex = createRadialParticleTexture(scene, 'arenaEmberTex');

  // Main stone combat platform
  const floorWidth = CRIMSON_SANCTUM.halfWidth * 2 + 1.4;
  const floorDepth = 5.8;
  const floor = MeshBuilder.CreateBox(
    'arenaFloor',
    { width: floorWidth, height: 0.5, depth: floorDepth },
    scene
  );
  floor.position = new Vector3(0, -0.25, 0);
  floor.receiveShadows = true;
  floor.parent = root;

  const floorMat = new StandardMaterial('arenaFloorMat', scene);
  floorMat.diffuseTexture = createStoneFloorTexture(scene);
  floorMat.specularColor = new Color3(0.18, 0.16, 0.2);
  floorMat.specularPower = 36;
  floor.material = floorMat;

  // Crimson boundary rim trims at front & back
  const rimMat = new StandardMaterial('rimMat', scene);
  rimMat.diffuseColor = Color3.FromHexString('#3b1218');
  rimMat.emissiveColor = Color3.FromHexString('#22080c');
  for (const zSign of [-1, 1]) {
    const trim = MeshBuilder.CreateBox(
      `floorTrim_${zSign}`,
      { width: floorWidth + 0.2, height: 0.12, depth: 0.18 },
      scene
    );
    trim.position = new Vector3(0, 0.04, zSign * (floorDepth * 0.5));
    trim.material = rimMat;
    trim.parent = root;
  }

  // Visible Wall-Splat boundary pillars & energy walls at x = ±(ARENA_HALF_WIDTH + 0.5)
  const wallMat = createToonMaterial('arenaWallToon', scene, {
    color: '#454a63',
    shadow: '#30304a',
    rim: '#9db0ff'
  });

  const wallFlashMat = new StandardMaterial('wallBoundaryMat', scene);
  wallFlashMat.diffuseColor = Color3.FromHexString('#7a1622');
  wallFlashMat.emissiveColor = Color3.FromHexString('#4a0b12');
  wallFlashMat.alpha = 0.28;

  const wallX = CRIMSON_SANCTUM.halfWidth + 0.55;
  const createBoundary = (side: -1 | 1, name: string): AbstractMesh => {
    const wall = MeshBuilder.CreateBox(
      name,
      { width: 0.32, height: 3.6, depth: floorDepth },
      scene
    );
    wall.position = new Vector3(side * wallX, 1.8, 0);
    wall.material = wallFlashMat;
    wall.parent = root;

    // Two carved stone pillars framing each side
    for (const pz of [-2.5, 2.5]) {
      const pillar = MeshBuilder.CreateBox(
        `${name}_pillar_${pz}`,
        { width: 0.65, height: 4.5, depth: 0.65 },
        scene
      );
      pillar.position = new Vector3(side * (wallX + 0.25), 2.25, pz);
      pillar.material = wallMat;
      pillar.parent = root;
      applyInkOutline(pillar, 0.05);
      shadowGenerator.addShadowCaster(pillar);
    }
    return wall;
  };

  const wallLeft = createBoundary(-1, 'wallLeft');
  const wallRight = createBoundary(1, 'wallRight');

  // 4 Corner Braziers with live flame particles and warm point lights
  const brazierMat = createToonMaterial('brazierToon', scene, {
    color: '#4a3d42',
    shadow: '#2a2030',
    rim: '#ffb066'
  });

  const emberMat = new StandardMaterial('emberCoreMat', scene);
  emberMat.emissiveColor = Color3.FromHexString('#ff6b1a');
  emberMat.diffuseColor = Color3.FromHexString('#ff8800');

  const braziers: ParticleSystem[] = [];
  const brazierLights: PointLight[] = [];
  const brazierPositions = [
    new Vector3(-5.8, 0, 2.5),
    new Vector3(5.8, 0, 2.5),
    new Vector3(-5.8, 0, -2.5),
    new Vector3(5.8, 0, -2.5)
  ];

  brazierPositions.forEach((pos, idx) => {
    const stand = MeshBuilder.CreateCylinder(
      `brazier_${idx}`,
      { height: 0.95, diameterTop: 0.6, diameterBottom: 0.4, tessellation: 8 },
      scene
    );
    stand.position = new Vector3(pos.x, 0.47, pos.z);
    stand.material = brazierMat;
    stand.parent = root;
    applyInkOutline(stand, 0.035);

    const coal = MeshBuilder.CreateSphere(`brazierCoal_${idx}`, { diameter: 0.42, segments: 6 }, scene);
    coal.position = new Vector3(pos.x, 0.95, pos.z);
    coal.material = emberMat;
    coal.parent = root;

    const fire = new ParticleSystem(`brazierFire_${idx}`, 32, scene);
    fire.particleTexture = sparkTex;
    fire.emitter = new Vector3(pos.x, 1.0, pos.z);
    fire.minEmitBox = new Vector3(-0.14, 0, -0.14);
    fire.maxEmitBox = new Vector3(0.14, 0.05, 0.14);
    fire.color1 = new Color4(1, 0.55, 0.1, 0.9);
    fire.color2 = new Color4(0.95, 0.18, 0.05, 0.85);
    fire.colorDead = new Color4(0.2, 0.02, 0, 0);
    fire.minSize = 0.14;
    fire.maxSize = 0.34;
    fire.minLifeTime = 0.25;
    fire.maxLifeTime = 0.6;
    fire.emitRate = 28;
    fire.direction1 = new Vector3(-0.15, 1.4, -0.15);
    fire.direction2 = new Vector3(0.15, 2.2, 0.15);
    fire.minEmitPower = 0.4;
    fire.maxEmitPower = 0.9;
    fire.start();
    braziers.push(fire);

    if (pos.z > 0) {
      const light = new PointLight(`brazierLight_${idx}`, new Vector3(pos.x, 1.7, pos.z - 0.5), scene);
      light.diffuse = Color3.FromHexString('#ff6b2b');
      light.intensity = 1.6;
      light.range = 10;
      brazierLights.push(light);
    }
  });

  // Background silhouette pagoda roofs & blood moon
  const silhouetteMat = createToonMaterial('bgSilhouetteToon', scene, {
    color: '#2a2d44',
    shadow: '#1a1c2e',
    rim: '#6a5acd'
  });
  const shojiMat = new StandardMaterial('shojiGlowMat', scene);
  shojiMat.emissiveColor = Color3.FromHexString('#ffb347');
  shojiMat.diffuseColor = Color3.FromHexString('#ffb347');
  shojiMat.disableLighting = true;

  for (let i = -2; i <= 2; i++) {
    const tower = MeshBuilder.CreateBox(
      `bgTower_${i}`,
      { width: 2.2, height: 3.6 + Math.abs(i) * 0.6, depth: 1.4 },
      scene
    );
    tower.position = new Vector3(i * 4.4, 0.4, 9.5 + Math.abs(i) * 1.4);
    tower.material = silhouetteMat;
    tower.parent = root;
    applyInkOutline(tower, 0.06);
    const th = 3.6 + Math.abs(i) * 0.6;
    for (let wy = 0; wy < 2; wy++) {
      for (const wx of [-0.5, 0.5]) {
        const win = MeshBuilder.CreatePlane(`shoji_${i}_${wy}_${wx}`, { width: 0.42, height: 0.62 }, scene);
        win.position = new Vector3(tower.position.x + wx, tower.position.y - th * 0.5 + 1.3 + wy * 1.1, tower.position.z - 0.72);
        win.material = shojiMat;
        win.parent = root;
      }
    }

    const roof = MeshBuilder.CreateCylinder(
      `bgRoof_${i}`,
      { diameterTop: 0.4, diameterBottom: 3.4, height: 0.85, tessellation: 4 },
      scene
    );
    roof.rotation.y = Math.PI * 0.25;
    roof.position = new Vector3(
      tower.position.x,
      tower.position.y + (3.6 + Math.abs(i) * 0.6) * 0.5 + 0.4,
      tower.position.z
    );
    roof.material = silhouetteMat;
    roof.parent = root;
    applyInkOutline(roof, 0.06);
  }

  // Torii / Crimson Arch silhouette at center back
  const archMat = createToonMaterial('toriiToon', scene, {
    color: '#c8202f',
    shadow: '#5a1020',
    rim: '#ff8a8a'
  });
  for (const ax of [-2.1, 2.1]) {
    const post = MeshBuilder.CreateCylinder(
      `toriiPost_${ax}`,
      { height: 8.5, diameter: 0.34, tessellation: 8 },
      scene
    );
    post.position = new Vector3(ax, 0.65, 6.2);
    post.material = archMat;
    post.parent = root;
    applyInkOutline(post, 0.05);
  }
  const lintel = MeshBuilder.CreateBox(
    'toriiLintel',
    { width: 5.6, height: 0.35, depth: 0.42 },
    scene
  );
  lintel.position = new Vector3(0, 4.75, 6.2);
  lintel.material = archMat;
  lintel.parent = root;
  applyInkOutline(lintel, 0.05);
  for (const side of [-1, 1]) {
    const tip = MeshBuilder.CreateBox(`kasagiTip_${side}`, { width: 1.1, height: 0.3, depth: 0.46 }, scene);
    tip.position = new Vector3(side * 3.1, 4.95, 6.2);
    tip.rotation.z = side * 0.28;
    tip.material = archMat;
    tip.parent = root;
    applyInkOutline(tip, 0.05);
  }

  const subLintel = MeshBuilder.CreateBox(
    'toriiSubLintel',
    { width: 4.9, height: 0.24, depth: 0.32 },
    scene
  );
  subLintel.position = new Vector3(0, 4.05, 6.2);
  subLintel.material = archMat;
  subLintel.parent = root;
  applyInkOutline(subLintel, 0.05);

  // Blood Moon disc in the night sky
  const moonMat = new StandardMaterial('bloodMoonMat', scene);
  const moonTex = createMoonTexture(scene);
  moonMat.emissiveTexture = moonTex;
  moonMat.diffuseColor = Color3.Black();
  moonMat.disableLighting = true;
  moonMat.specularColor = Color3.Black();
  const moon = MeshBuilder.CreateDisc('bloodMoon', { radius: 2.8, tessellation: 28 }, scene);
  moon.position = new Vector3(-3.8, 6.2, 19.0);
  moon.material = moonMat;
  moon.parent = root;

  // Drifting ambient ash / embers across the stage
  const ambientAsh = new ParticleSystem('ambientAsh', 80, scene);
  ambientAsh.particleTexture = sparkTex;
  ambientAsh.emitter = new Vector3(0, 2.5, 1.0);
  ambientAsh.minEmitBox = new Vector3(-7.5, -2.0, -2.5);
  ambientAsh.maxEmitBox = new Vector3(7.5, 2.5, 3.0);
  ambientAsh.color1 = new Color4(1, 0.45, 0.15, 0.45);
  ambientAsh.color2 = new Color4(0.8, 0.15, 0.2, 0.35);
  ambientAsh.colorDead = new Color4(0.1, 0.05, 0.05, 0);
  ambientAsh.minSize = 0.03;
  ambientAsh.maxSize = 0.08;
  ambientAsh.minLifeTime = 2.0;
  ambientAsh.maxLifeTime = 4.5;
  ambientAsh.emitRate = 22;
  ambientAsh.direction1 = new Vector3(-0.35, 0.15, -0.1);
  ambientAsh.direction2 = new Vector3(0.35, 0.5, 0.1);
  ambientAsh.minEmitPower = 0.2;
  ambientAsh.maxEmitPower = 0.6;
  ambientAsh.start();

  return {
    root,
    wallLeft,
    wallRight,
    braziers,
    ambientAsh,
    wallFlashMat,
    brazierLights
  };
}

function createTournamentFloorTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('tourneyFloorTex', { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext();
  ctx.fillStyle = '#e8eef7';
  ctx.fillRect(0, 0, 512, 512);

  // Clean martial-arts marble grid (Dragon Ball World Tournament style)
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const even = (row + col) % 2 === 0;
      ctx.fillStyle = even ? '#f0f4fa' : '#dce6f3';
      ctx.fillRect(col * 64 + 1, row * 64 + 1, 62, 62);
      ctx.strokeStyle = 'rgba(39, 50, 82, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * 64, row * 64, 64, 64);
    }
  }

  // Sello NX sky-blue & amber-gold center emblem ring
  ctx.strokeStyle = '#2fb3f7';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 178, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#eca114';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(256, 256, 152, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#273252';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 256);
  ctx.lineTo(448, 256);
  ctx.moveTo(256, 64);
  ctx.lineTo(256, 448);
  ctx.stroke();

  tex.update();
  return tex;
}

function createCyberFloorTexture(scene: Scene): DynamicTexture {
  const tex = new DynamicTexture('cyberFloorTex', { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext();
  ctx.fillStyle = '#12162a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i <= 8; i++) {
    const p = i * 64;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.55)' : 'rgba(34, 211, 238, 0.20)';
    ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(p, 0); ctx.lineTo(p, 512);
    ctx.moveTo(0, p); ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Hexagonal neon battle core
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = 256 + Math.cos(a) * 165;
    const y = 256 + Math.sin(a) * 165;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 118, 0, Math.PI * 2);
  ctx.stroke();

  tex.update();
  return tex;
}

export function buildSkyTournamentArena(
  scene: Scene,
  shadowGenerator: ShadowGenerator
): ArenaRefs {
  const root = new TransformNode('arenaRoot', scene);
  const sparkTex = createRadialParticleTexture(scene, 'skyPetalTex');

  const floorWidth = SKY_TOURNAMENT.halfWidth * 2 + 1.4;
  const floorDepth = 5.8;
  const floor = MeshBuilder.CreateBox('tourneyFloor', { width: floorWidth, height: 0.55, depth: floorDepth }, scene);
  floor.position = new Vector3(0, -0.275, 0);
  floor.receiveShadows = true;
  floor.parent = root;

  const floorMat = new StandardMaterial('tourneyFloorMat', scene);
  floorMat.diffuseTexture = createTournamentFloorTexture(scene);
  floorMat.specularColor = new Color3(0.22, 0.28, 0.36);
  floorMat.specularPower = 48;
  floor.material = floorMat;

  // InsERT Navy & Amber rim trims
  const trimMat = createToonMaterial('tourneyTrimMat', scene, { color: '#273252', shadow: '#161e33', rim: '#5ec8ff' });
  const goldMat = createToonMaterial('tourneyGoldMat', scene, { color: '#eca114', shadow: '#b97506', rim: '#ffe08a' });
  for (const zSign of [-1, 1]) {
    const trim = MeshBuilder.CreateBox(`tourneyTrim_${zSign}`, { width: floorWidth + 0.35, height: 0.16, depth: 0.22 }, scene);
    trim.position = new Vector3(0, 0.02, zSign * (floorDepth * 0.5));
    trim.material = trimMat;
    trim.parent = root;
  }

  // Visible Wall-Splat boundary barriers & gold-capped tournament pillars
  const wallFlashMat = new StandardMaterial('tourneyWallMat', scene);
  wallFlashMat.diffuseColor = Color3.FromHexString('#2fb3f7');
  wallFlashMat.emissiveColor = Color3.FromHexString('#1479b8');
  wallFlashMat.alpha = 0.22;

  const wallX = SKY_TOURNAMENT.halfWidth + 0.55;
  const makeWall = (side: -1 | 1, name: string) => {
    const wall = MeshBuilder.CreateBox(name, { width: 0.3, height: 3.4, depth: floorDepth }, scene);
    wall.position = new Vector3(side * wallX, 1.7, 0);
    wall.material = wallFlashMat;
    wall.parent = root;
    for (const pz of [-2.4, 2.4]) {
      const col = MeshBuilder.CreateCylinder(`${name}_col_${pz}`, { height: 4.4, diameter: 0.58, tessellation: 10 }, scene);
      col.position = new Vector3(side * (wallX + 0.25), 2.2, pz);
      col.material = createToonMaterial(`${name}_colMat_${pz}`, scene, { color: '#eef3fa', shadow: '#b5c7e0', rim: '#ffffff' });
      col.parent = root;
      applyInkOutline(col, 0.03);
      shadowGenerator.addShadowCaster(col);

      const cap = MeshBuilder.CreateCylinder(`${name}_cap_${pz}`, { height: 0.34, diameter: 0.78, tessellation: 10 }, scene);
      cap.position = new Vector3(side * (wallX + 0.25), 4.48, pz);
      cap.material = goldMat;
      cap.parent = root;
      applyInkOutline(cap, 0.025);
    }
    return wall;
  };
  const wallLeft = makeWall(-1, 'wallLeft');
  const wallRight = makeWall(1, 'wallRight');

  // Grand back banners in Sello blue & amber
  const bannerBlueMat = createToonMaterial('bannerBlueMat', scene, { color: '#2fb3f7', shadow: '#1679b3', rim: '#a5e1ff' });
  const bannerGoldMat = createToonMaterial('bannerGoldMat', scene, { color: '#eca114', shadow: '#b47408', rim: '#ffe082' });
  for (let i = -2; i <= 2; i++) {
    const bx = i * 2.8;
    const pole = MeshBuilder.CreateCylinder(`bannerPole_${i}`, { height: 6.2, diameter: 0.16, tessellation: 8 }, scene);
    pole.position = new Vector3(bx, 3.1, 5.2);
    pole.material = trimMat;
    pole.parent = root;
    const flag = MeshBuilder.CreateBox(`bannerFlag_${i}`, { width: 1.15, height: 2.8, depth: 0.08 }, scene);
    flag.position = new Vector3(bx, 4.3, 5.05);
    flag.material = i % 2 === 0 ? bannerBlueMat : bannerGoldMat;
    flag.parent = root;
    applyInkOutline(flag, 0.03);
  }

  // Stylized floating cel-shaded clouds & distant sky islands
  const cloudMat = createToonMaterial('cloudToonMat', scene, { color: '#ffffff', shadow: '#c5e2fa', rim: '#ffffff' });
  const cloudCoords: [number, number, number, number][] = [
    [-8.5, 3.8, 12.5, 2.2],
    [-3.2, 5.1, 14.5, 1.8],
    [4.2, 4.4, 13.0, 2.4],
    [9.4, 3.2, 12.0, 2.0],
    [0.0, -0.8, 11.2, 3.0],
    [-6.5, -1.2, 9.5, 2.4],
    [6.8, -1.0, 9.8, 2.6]
  ];
  cloudCoords.forEach(([x, y, z, s], i) => {
    const puff = MeshBuilder.CreateSphere(`cloud_${i}`, { diameter: s, segments: 8 }, scene);
    puff.scaling = new Vector3(1.8, 0.62, 0.9);
    puff.position = new Vector3(x, y, z);
    puff.material = cloudMat;
    puff.parent = root;
  });

  // Warm sunlit golden disc
  const sunMat = new StandardMaterial('skySunMat', scene);
  sunMat.emissiveColor = Color3.FromHexString('#fff0b3');
  sunMat.diffuseColor = Color3.Black();
  sunMat.disableLighting = true;
  const sun = MeshBuilder.CreateDisc('skySun', { radius: 2.4, tessellation: 28 }, scene);
  sun.position = new Vector3(4.2, 6.8, 20.5);
  sun.material = sunMat;
  sun.parent = root;

  // Bright drifting sunlit dust/petals
  const ambientAsh = new ParticleSystem('skyPetals', 70, scene);
  ambientAsh.particleTexture = sparkTex;
  ambientAsh.emitter = new Vector3(0, 2.2, 1.0);
  ambientAsh.minEmitBox = new Vector3(-7.5, -1.5, -2.5);
  ambientAsh.maxEmitBox = new Vector3(7.5, 3.0, 3.0);
  ambientAsh.color1 = new Color4(1, 0.95, 0.72, 0.55);
  ambientAsh.color2 = new Color4(0.55, 0.88, 1.0, 0.45);
  ambientAsh.colorDead = new Color4(1, 1, 1, 0);
  ambientAsh.minSize = 0.04;
  ambientAsh.maxSize = 0.09;
  ambientAsh.minLifeTime = 2.4;
  ambientAsh.maxLifeTime = 5.0;
  ambientAsh.emitRate = 20;
  ambientAsh.direction1 = new Vector3(-0.6, -0.2, -0.1);
  ambientAsh.direction2 = new Vector3(0.2, 0.35, 0.1);
  ambientAsh.minEmitPower = 0.25;
  ambientAsh.maxEmitPower = 0.65;
  ambientAsh.start();

  return {
    root,
    wallLeft,
    wallRight,
    braziers: [],
    ambientAsh,
    wallFlashMat,
    brazierLights: []
  };
}

export function buildCyberDojoArena(
  scene: Scene,
  shadowGenerator: ShadowGenerator
): ArenaRefs {
  const root = new TransformNode('arenaRoot', scene);
  const sparkTex = createRadialParticleTexture(scene, 'cyberSparkTex');

  const floorWidth = CYBER_DOJO.halfWidth * 2 + 1.4;
  const floorDepth = 5.8;
  const floor = MeshBuilder.CreateBox('cyberFloor', { width: floorWidth, height: 0.5, depth: floorDepth }, scene);
  floor.position = new Vector3(0, -0.25, 0);
  floor.receiveShadows = true;
  floor.parent = root;

  const floorMat = new StandardMaterial('cyberFloorMat', scene);
  floorMat.diffuseTexture = createCyberFloorTexture(scene);
  floorMat.specularColor = new Color3(0.15, 0.35, 0.42);
  floorMat.specularPower = 64;
  floor.material = floorMat;

  const cyanGlow = new StandardMaterial('cyberCyanGlow', scene);
  cyanGlow.emissiveColor = Color3.FromHexString('#22d3ee');
  cyanGlow.diffuseColor = Color3.FromHexString('#22d3ee');
  cyanGlow.disableLighting = true;

  const amberGlow = new StandardMaterial('cyberAmberGlow', scene);
  amberGlow.emissiveColor = Color3.FromHexString('#f59e0b');
  amberGlow.diffuseColor = Color3.FromHexString('#f59e0b');
  amberGlow.disableLighting = true;

  for (const zSign of [-1, 1]) {
    const rail = MeshBuilder.CreateBox(`cyberRail_${zSign}`, { width: floorWidth + 0.3, height: 0.10, depth: 0.14 }, scene);
    rail.position = new Vector3(0, 0.04, zSign * (floorDepth * 0.5));
    rail.material = zSign < 0 ? cyanGlow : amberGlow;
    rail.parent = root;
  }

  const wallFlashMat = new StandardMaterial('cyberWallMat', scene);
  wallFlashMat.diffuseColor = Color3.FromHexString('#22d3ee');
  wallFlashMat.emissiveColor = Color3.FromHexString('#0891b2');
  wallFlashMat.alpha = 0.25;

  const pillarMat = createToonMaterial('cyberPillarMat', scene, { color: '#273252', shadow: '#12182d', rim: '#22d3ee' });
  const wallX = CYBER_DOJO.halfWidth + 0.55;
  const makeGate = (side: -1 | 1, name: string) => {
    const wall = MeshBuilder.CreateBox(name, { width: 0.28, height: 3.6, depth: floorDepth }, scene);
    wall.position = new Vector3(side * wallX, 1.8, 0);
    wall.material = wallFlashMat;
    wall.parent = root;
    for (const pz of [-2.5, 2.5]) {
      const p = MeshBuilder.CreateBox(`${name}_p_${pz}`, { width: 0.45, height: 4.8, depth: 0.45 }, scene);
      p.position = new Vector3(side * (wallX + 0.22), 2.4, pz);
      p.material = pillarMat;
      p.parent = root;
      applyInkOutline(p, 0.03);
      shadowGenerator.addShadowCaster(p);

      const strip = MeshBuilder.CreateBox(`${name}_s_${pz}`, { width: 0.10, height: 4.4, depth: 0.10 }, scene);
      strip.position = new Vector3(side * (wallX - 0.02), 2.35, pz);
      strip.material = side < 0 ? cyanGlow : amberGlow;
      strip.parent = root;
    }
    return wall;
  };
  const wallLeft = makeGate(-1, 'wallLeft');
  const wallRight = makeGate(1, 'wallRight');

  // Neon skyline skyscrapers
  const skyMat = createToonMaterial('cyberSkyMat', scene, { color: '#1b2244', shadow: '#0d1024', rim: '#22d3ee' });
  for (let i = -4; i <= 4; i++) {
    const h = 4.5 + ((Math.abs(i * 3) + 1) % 4) * 2.1;
    const b = MeshBuilder.CreateBox(`skyTower_${i}`, { width: 2.3, height: h, depth: 1.8 }, scene);
    b.position = new Vector3(i * 3.1, h * 0.5 - 2.5, 11.5 + Math.abs(i) * 0.9);
    b.material = skyMat;
    b.parent = root;
    applyInkOutline(b, 0.04);

    // Neon top accent bar
    const bar = MeshBuilder.CreateBox(`skyBar_${i}`, { width: 2.1, height: 0.14, depth: 0.12 }, scene);
    bar.position = new Vector3(b.position.x, h - 2.65, b.position.z - 0.92);
    bar.material = i % 2 === 0 ? cyanGlow : amberGlow;
    bar.parent = root;
  }

  // Dramatic glowing point lights
  const brazierLights: PointLight[] = [];
  for (const [x, col] of [[-5.4, '#22d3ee'], [5.4, '#f59e0b']] as const) {
    const light = new PointLight(`cyberLight_${x}`, new Vector3(x, 2.2, 2.0), scene);
    light.diffuse = Color3.FromHexString(col);
    light.intensity = 1.9;
    light.range = 12;
    brazierLights.push(light);
  }

  // Rising cyber sparks
  const ambientAsh = new ParticleSystem('cyberSparks', 80, scene);
  ambientAsh.particleTexture = sparkTex;
  ambientAsh.emitter = new Vector3(0, 1.5, 1.2);
  ambientAsh.minEmitBox = new Vector3(-7.5, -1.5, -2.5);
  ambientAsh.maxEmitBox = new Vector3(7.5, 2.5, 3.0);
  ambientAsh.color1 = new Color4(0.13, 0.83, 0.93, 0.65);
  ambientAsh.color2 = new Color4(0.96, 0.62, 0.04, 0.55);
  ambientAsh.colorDead = new Color4(0.05, 0.05, 0.12, 0);
  ambientAsh.minSize = 0.03;
  ambientAsh.maxSize = 0.08;
  ambientAsh.minLifeTime = 1.8;
  ambientAsh.maxLifeTime = 3.8;
  ambientAsh.emitRate = 26;
  ambientAsh.direction1 = new Vector3(-0.15, 0.8, -0.05);
  ambientAsh.direction2 = new Vector3(0.15, 1.5, 0.05);
  ambientAsh.minEmitPower = 0.25;
  ambientAsh.maxEmitPower = 0.65;
  ambientAsh.start();

  return {
    root,
    wallLeft,
    wallRight,
    braziers: [],
    ambientAsh,
    wallFlashMat,
    brazierLights
  };
}

function buildSelloOfficeArena(
  scene: Scene,
  shadowGenerator: ShadowGenerator
): ArenaRefs {
  const root = new TransformNode('selloOfficeRoot', scene);
  const sparkTex = createRadialParticleTexture(scene, 'selloSparkTex');

  const floorW = 14.4;
  const floorD = 5.8;
  const floor = MeshBuilder.CreateBox('selloFloor', { width: floorW, height: 0.5, depth: floorD }, scene);
  floor.position = new Vector3(0, -0.25, 0);
  floor.receiveShadows = true;
  floor.parent = root;

  // Crisp corporate tile floor texture with Sello.pl sky blue + amber logo ring
  const tex = new DynamicTexture('selloFloorTex', { width: 512, height: 512 }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.fillStyle = '#273252';
  ctx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#2f3e66' : '#243050';
      ctx.fillRect(c * 64 + 2, r * 64 + 2, 60, 60);
    }
  }
  ctx.strokeStyle = 'rgba(47, 179, 247, 0.85)';
  ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(256, 256, 168, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(236, 161, 20, 0.8)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(256, 256, 140, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(233, 238, 246, 0.2)';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NX', 256, 258);
  tex.update();

  const floorMat = new StandardMaterial('selloFloorMat', scene);
  floorMat.diffuseTexture = tex;
  floorMat.specularColor = new Color3(0.28, 0.36, 0.5);
  floorMat.specularPower = 48;
  floor.material = floorMat;

  const trimMat = new StandardMaterial('selloTrimMat', scene);
  trimMat.diffuseColor = Color3.FromHexString('#2fb3f7');
  trimMat.emissiveColor = Color3.FromHexString('#187cb5');
  for (const zSign of [-1, 1]) {
    const trim = MeshBuilder.CreateBox(`selloTrim_${zSign}`, { width: floorW + 0.2, height: 0.12, depth: 0.18 }, scene);
    trim.position = new Vector3(0, 0.04, zSign * (floorD * 0.5));
    trim.material = trimMat;
    trim.parent = root;
  }

  // Server racks & office glass backdrop
  const rackMat = createToonMaterial('selloRackMat', scene, {
    color: '#1b2640',
    shadow: '#111829',
    rim: '#2fb3f7'
  });
  const ledBlue = new StandardMaterial('selloLedBlue', scene);
  ledBlue.emissiveColor = Color3.FromHexString('#2fb3f7');
  const ledAmber = new StandardMaterial('selloLedAmber', scene);
  ledAmber.emissiveColor = Color3.FromHexString('#eca114');
  const ledTeal = new StandardMaterial('selloLedTeal', scene);
  ledTeal.emissiveColor = Color3.FromHexString('#22d99c');

  for (let i = -4; i <= 4; i++) {
    const rack = MeshBuilder.CreateBox(`serverRack_${i}`, { width: 1.05, height: 3.4, depth: 0.7 }, scene);
    rack.position = new Vector3(i * 1.55, 1.7, 3.35);
    rack.material = rackMat;
    applyInkOutline(rack, 0.025, '#0b101e');
    rack.parent = root;

    for (let row = 0; row < 4; row++) {
      const strip = MeshBuilder.CreateBox(`led_${i}_${row}`, { width: 0.72, height: 0.08, depth: 0.05 }, scene);
      strip.position = new Vector3(i * 1.55, 0.8 + row * 0.65, 2.98);
      strip.material = (Math.abs(i) + row) % 3 === 0 ? ledAmber : row % 2 === 0 ? ledBlue : ledTeal;
      strip.parent = root;
    }
  }

  // Wall-splat glass barriers
  const wallFlashMat = new StandardMaterial('selloWallFlash', scene);
  wallFlashMat.diffuseColor = Color3.FromHexString('#2fb3f7');
  wallFlashMat.emissiveColor = Color3.FromHexString('#1d7fb8');
  wallFlashMat.alpha = 0.24;

  const wallX = 6.75;
  const wallLeft = MeshBuilder.CreateBox('selloWallL', { width: 0.2, height: 3.2, depth: floorD }, scene);
  wallLeft.position = new Vector3(-wallX, 1.6, 0);
  wallLeft.material = wallFlashMat;
  wallLeft.parent = root;

  const wallRight = MeshBuilder.CreateBox('selloWallR', { width: 0.2, height: 3.2, depth: floorD }, scene);
  wallRight.position = new Vector3(wallX, 1.6, 0);
  wallRight.material = wallFlashMat;
  wallRight.parent = root;

  // Big hanging "SELLOKEN NX" banner sign
  const signTex = new DynamicTexture('selloSignTex', { width: 512, height: 128 }, scene, true);
  const sctx = signTex.getContext() as CanvasRenderingContext2D;
  sctx.fillStyle = '#1b2640';
  sctx.fillRect(0, 0, 512, 128);
  sctx.strokeStyle = '#eca114';
  sctx.lineWidth = 8;
  sctx.strokeRect(4, 4, 504, 120);
  sctx.fillStyle = '#ffffff';
  sctx.font = 'bold 46px sans-serif';
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  sctx.fillText('SELLOKEN', 205, 66);
  sctx.fillStyle = '#2fb3f7';
  sctx.fillText('NX', 392, 66);
  signTex.update();

  const sign = MeshBuilder.CreatePlane('selloSign', { width: 5.2, height: 1.3 }, scene);
  sign.position = new Vector3(0, 4.15, 3.0);
  const signMat = new StandardMaterial('selloSignMat', scene);
  signMat.diffuseTexture = signTex;
  signMat.emissiveTexture = signTex;
  sign.material = signMat;
  sign.parent = root;
  shadowGenerator.addShadowCaster(sign);

  const brazierLights: PointLight[] = [];
  for (const x of [-4.6, 4.6]) {
    const l = new PointLight(`selloLight_${x}`, new Vector3(x, 2.8, 1.5), scene);
    l.diffuse = Color3.FromHexString(x < 0 ? '#2fb3f7' : '#eca114');
    l.intensity = 1.4;
    l.range = 10;
    brazierLights.push(l);
  }

  const ambientAsh = new ParticleSystem('selloDataMotes', 65, scene);
  ambientAsh.particleTexture = sparkTex;
  ambientAsh.emitter = new Vector3(0, 1.6, 1.5);
  ambientAsh.minEmitBox = new Vector3(-7.0, -1.4, -2.2);
  ambientAsh.maxEmitBox = new Vector3(7.0, 2.6, 2.8);
  ambientAsh.color1 = new Color4(0.18, 0.7, 0.97, 0.6);
  ambientAsh.color2 = new Color4(0.92, 0.63, 0.08, 0.55);
  ambientAsh.colorDead = new Color4(0.1, 0.14, 0.25, 0);
  ambientAsh.minSize = 0.025;
  ambientAsh.maxSize = 0.07;
  ambientAsh.minLifeTime = 2.0;
  ambientAsh.maxLifeTime = 4.0;
  ambientAsh.emitRate = 22;
  ambientAsh.direction1 = new Vector3(-0.1, 0.5, -0.05);
  ambientAsh.direction2 = new Vector3(0.1, 1.1, 0.05);
  ambientAsh.minEmitPower = 0.2;
  ambientAsh.maxEmitPower = 0.5;
  ambientAsh.start();

  return {
    root,
    wallLeft,
    wallRight,
    braziers: [],
    ambientAsh,
    wallFlashMat,
    brazierLights
  };
}

export function buildArena(
  arenaId: ArenaId,
  scene: Scene,
  shadowGenerator: ShadowGenerator
): ArenaRefs {
  switch (arenaId) {
    case 'sky_tournament':
      return buildSkyTournamentArena(scene, shadowGenerator);
    case 'cyber_dojo':
      return buildCyberDojoArena(scene, shadowGenerator);
    case 'sello_office':
      return buildSelloOfficeArena(scene, shadowGenerator);
    case 'crimson_sanctum':
    default:
      return buildCrimsonSanctumArena(scene, shadowGenerator);
  }
}

export function disposeArena(arena: ArenaRefs): void {
  for (const ps of arena.braziers) ps.dispose();
  arena.ambientAsh.dispose();
  for (const l of arena.brazierLights) l.dispose();
  arena.root.dispose(false, true);
}

