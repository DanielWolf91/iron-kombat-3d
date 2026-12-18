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
  const wallMat = new StandardMaterial('arenaWallMat', scene);
  wallMat.diffuseColor = Color3.FromHexString('#232530');
  wallMat.specularColor = new Color3(0.25, 0.25, 0.3);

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
      shadowGenerator.addShadowCaster(pillar);
    }
    return wall;
  };

  const wallLeft = createBoundary(-1, 'wallLeft');
  const wallRight = createBoundary(1, 'wallRight');

  // 4 Corner Braziers with live flame particles and warm point lights
  const brazierMat = new StandardMaterial('brazierMat', scene);
  brazierMat.diffuseColor = Color3.FromHexString('#2c2528');
  brazierMat.specularColor = new Color3(0.4, 0.3, 0.2);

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
  const silhouetteMat = new StandardMaterial('bgSilhouetteMat', scene);
  silhouetteMat.diffuseColor = Color3.FromHexString('#12131c');
  silhouetteMat.emissiveColor = Color3.FromHexString('#08090e');
  silhouetteMat.specularColor = Color3.Black();

  for (let i = -2; i <= 2; i++) {
    const tower = MeshBuilder.CreateBox(
      `bgTower_${i}`,
      { width: 2.2, height: 3.6 + Math.abs(i) * 0.6, depth: 1.4 },
      scene
    );
    tower.position = new Vector3(i * 4.4, 0.4, 9.5 + Math.abs(i) * 1.4);
    tower.material = silhouetteMat;
    tower.parent = root;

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
  }

  // Torii / Crimson Arch silhouette at center back
  const archMat = new StandardMaterial('toriiMat', scene);
  archMat.diffuseColor = Color3.FromHexString('#3d0d14');
  archMat.emissiveColor = Color3.FromHexString('#1a0509');
  for (const ax of [-2.1, 2.1]) {
    const post = MeshBuilder.CreateCylinder(
      `toriiPost_${ax}`,
      { height: 8.5, diameter: 0.34, tessellation: 8 },
      scene
    );
    post.position = new Vector3(ax, 0.65, 6.2);
    post.material = archMat;
    post.parent = root;
  }
  const lintel = MeshBuilder.CreateBox(
    'toriiLintel',
    { width: 5.6, height: 0.35, depth: 0.42 },
    scene
  );
  lintel.position = new Vector3(0, 4.75, 6.2);
  lintel.material = archMat;
  lintel.parent = root;

  const subLintel = MeshBuilder.CreateBox(
    'toriiSubLintel',
    { width: 4.9, height: 0.24, depth: 0.32 },
    scene
  );
  subLintel.position = new Vector3(0, 4.05, 6.2);
  subLintel.material = archMat;
  subLintel.parent = root;

  // Blood Moon disc in the night sky
  const moonMat = new StandardMaterial('bloodMoonMat', scene);
  moonMat.emissiveColor = Color3.FromHexString('#b91c2c');
  moonMat.diffuseColor = Color3.FromHexString('#dc2626');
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
