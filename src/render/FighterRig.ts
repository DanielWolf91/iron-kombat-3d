import {
  Color3,
  MeshBuilder,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3
} from '@babylonjs/core';
import type { Mesh, Scene, ShaderMaterial } from '@babylonjs/core';
import { getCharacterDef } from '../data/characters/index.ts';
import type {
  AuraColorId,
  CharacterId,
  FighterAppearance,
  FighterSnapshot,
  HairStyle,
  MoveData
} from '../engine/types.ts';
import { createDefaultAnimePortrait } from './FaceFilter.ts';
import { applyInkOutline, createToonMaterial } from './ToonMaterial.ts';

const AURA_HEX: Record<AuraColorId, string> = {
  crimson: '#ef4444',
  gold: '#fbbf24',
  cyan: '#22d3ee',
  emerald: '#34d399'
};

interface PoseAngles {
  pelvisY: number;
  torsoLeanZ: number;
  torsoTwistY: number;
  headNodZ: number;
  lShoulderZ: number;
  lShoulderX: number;
  lElbowZ: number;
  rShoulderZ: number;
  rShoulderX: number;
  rElbowZ: number;
  lHipZ: number;
  lKneeZ: number;
  rHipZ: number;
  rKneeZ: number;
}

const NEUTRAL_POSE: PoseAngles = {
  pelvisY: 0.94,
  torsoLeanZ: -0.12,
  torsoTwistY: -0.25,
  headNodZ: 0.08,
  lShoulderZ: 0.72,
  lShoulderX: 0.15,
  lElbowZ: 1.05,
  rShoulderZ: 0.52,
  rShoulderX: -0.15,
  rElbowZ: 1.25,
  lHipZ: 0.25,
  lKneeZ: -0.35,
  rHipZ: -0.28,
  rKneeZ: -0.18
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpPose(a: PoseAngles, b: PoseAngles, t: number): PoseAngles {
  return {
    pelvisY: lerp(a.pelvisY, b.pelvisY, t),
    torsoLeanZ: lerp(a.torsoLeanZ, b.torsoLeanZ, t),
    torsoTwistY: lerp(a.torsoTwistY, b.torsoTwistY, t),
    headNodZ: lerp(a.headNodZ, b.headNodZ, t),
    lShoulderZ: lerp(a.lShoulderZ, b.lShoulderZ, t),
    lShoulderX: lerp(a.lShoulderX, b.lShoulderX, t),
    lElbowZ: lerp(a.lElbowZ, b.lElbowZ, t),
    rShoulderZ: lerp(a.rShoulderZ, b.rShoulderZ, t),
    rShoulderX: lerp(a.rShoulderX, b.rShoulderX, t),
    rElbowZ: lerp(a.rElbowZ, b.rElbowZ, t),
    lHipZ: lerp(a.lHipZ, b.lHipZ, t),
    lKneeZ: lerp(a.lKneeZ, b.lKneeZ, t),
    rHipZ: lerp(a.rHipZ, b.rHipZ, t),
    rKneeZ: lerp(a.rKneeZ, b.rKneeZ, t)
  };
}

export class FighterRig {
  readonly playerId: 1 | 2;
  private characterId: CharacterId;
  private scene: Scene;
  private shadowGenerator: ShadowGenerator;

  private root: TransformNode;
  private pelvis: TransformNode;
  private torso: TransformNode;
  private head: TransformNode;
  private lShoulder: TransformNode;
  private lElbow: TransformNode;
  private rShoulder: TransformNode;
  private rElbow: TransformNode;
  private lHip: TransformNode;
  private lKnee: TransformNode;
  private rHip: TransformNode;
  private rKnee: TransformNode;

  private smearMesh!: Mesh;
  private smearMat!: StandardMaterial;
  private auraMat!: StandardMaterial;
  private meshes: Mesh[] = [];
  private mats: (ShaderMaterial | StandardMaterial)[] = [];
  private textures: Texture[] = [];
  private auraCones: Mesh[] = [];
  private tieMesh: Mesh | null = null;
  private faceTex: Texture | null = null;
  private appearance: FighterAppearance | null = null;

  constructor(
    playerId: 1 | 2,
    characterId: CharacterId,
    scene: Scene,
    shadowGenerator: ShadowGenerator
  ) {
    this.playerId = playerId;
    this.characterId = characterId;
    this.scene = scene;
    this.shadowGenerator = shadowGenerator;

    this.root = new TransformNode(`fighter_${playerId}_root`, scene);
    this.pelvis = new TransformNode(`fighter_${playerId}_pelvis`, scene);
    this.torso = new TransformNode(`fighter_${playerId}_torso`, scene);
    this.head = new TransformNode(`fighter_${playerId}_head`, scene);
    this.lShoulder = new TransformNode(`fighter_${playerId}_lShoulder`, scene);
    this.lElbow = new TransformNode(`fighter_${playerId}_lElbow`, scene);
    this.rShoulder = new TransformNode(`fighter_${playerId}_rShoulder`, scene);
    this.rElbow = new TransformNode(`fighter_${playerId}_rElbow`, scene);
    this.lHip = new TransformNode(`fighter_${playerId}_lHip`, scene);
    this.lKnee = new TransformNode(`fighter_${playerId}_lKnee`, scene);
    this.rHip = new TransformNode(`fighter_${playerId}_rHip`, scene);
    this.rKnee = new TransformNode(`fighter_${playerId}_rKnee`, scene);

    this.assembleHierarchy();
    this.buildVisualMeshes(characterId);
  }

  private assembleHierarchy(): void {
    this.pelvis.parent = this.root;
    this.pelvis.position = new Vector3(0, 0.94, 0);

    this.torso.parent = this.pelvis;
    this.torso.position = new Vector3(0, 0.08, 0);

    this.head.parent = this.torso;
    this.head.position = new Vector3(0, 0.56, 0);

    this.lShoulder.parent = this.torso;
    this.lShoulder.position = new Vector3(0, 0.43, 0.25);
    this.lElbow.parent = this.lShoulder;
    this.lElbow.position = new Vector3(0, -0.28, 0);

    this.rShoulder.parent = this.torso;
    this.rShoulder.position = new Vector3(0, 0.43, -0.25);
    this.rElbow.parent = this.rShoulder;
    this.rElbow.position = new Vector3(0, -0.28, 0);

    this.lHip.parent = this.pelvis;
    this.lHip.position = new Vector3(0, -0.04, 0.13);
    this.lKnee.parent = this.lHip;
    this.lKnee.position = new Vector3(0, -0.43, 0);

    this.rHip.parent = this.pelvis;
    this.rHip.position = new Vector3(0, -0.04, -0.13);
    this.rKnee.parent = this.rHip;
    this.rKnee.position = new Vector3(0, -0.43, 0);
  }

  setCharacter(characterId: CharacterId): void {
    if (this.characterId === characterId && this.meshes.length > 0) return;
    this.characterId = characterId;
    this.disposeMeshes();
    this.buildVisualMeshes(characterId);
  }

  setAppearance(appearance: FighterAppearance | null): void {
    const next = appearance ?? null;
    if (JSON.stringify(next) === JSON.stringify(this.appearance)) return;
    this.appearance = next;
    this.disposeMeshes();
    this.buildVisualMeshes(this.characterId);
  }

  private disposeMeshes(): void {
    for (const m of this.meshes) {
      this.shadowGenerator.removeShadowCaster(m);
      m.dispose();
    }
    this.meshes = [];
    for (const mt of this.mats) mt.dispose();
    this.mats = [];
    for (const t of this.textures) t.dispose();
    this.textures = [];
    this.auraCones = [];
    this.tieMesh = null;
  }

  private toon(name: string, hex: string, opts: { shadow?: string; rim?: string; emissive?: number; texture?: Texture } = {}): ShaderMaterial {
    const m = createToonMaterial(`p${this.playerId}_${name}`, this.scene, {
      color: hex,
      shadow: opts.shadow,
      rim: opts.rim,
      emissive: opts.emissive,
      texture: opts.texture ?? null
    });
    this.mats.push(m);
    return m;
  }

  private glowMat(name: string, hex: string, alpha = 1): StandardMaterial {
    const mat = new StandardMaterial(`p${this.playerId}_${name}`, this.scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    mat.emissiveColor = Color3.FromHexString(hex);
    mat.disableLighting = true;
    mat.alpha = alpha;
    this.mats.push(mat);
    return mat;
  }

  private addPart(
    name: string,
    mesh: Mesh,
    parent: TransformNode,
    pos: Vector3,
    mat: ShaderMaterial | StandardMaterial,
    outline: number | null = 0.02
  ): Mesh {
    mesh.name = `f${this.playerId}_${name}`;
    mesh.parent = parent;
    mesh.position = pos;
    mesh.material = mat;
    if (outline !== null) applyInkOutline(mesh, outline);
    this.shadowGenerator.addShadowCaster(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  private sphere(d: number, sx = 1, sy = 1, sz = 1, slice = 1): Mesh {
    const m = MeshBuilder.CreateSphere('s', { diameter: d, segments: 14, slice }, this.scene);
    m.scaling.set(sx, sy, sz);
    return m;
  }

  private capsule(h: number, r: number): Mesh {
    return MeshBuilder.CreateCapsule('c', { height: h, radius: r, tessellation: 10, subdivisions: 2 }, this.scene);
  }

  private cone(h: number, dBottom: number, dTop = 0, tess = 8): Mesh {
    return MeshBuilder.CreateCylinder('k', { height: h, diameterTop: dTop, diameterBottom: dBottom, tessellation: tess }, this.scene);
  }

  private buildVisualMeshes(charId: CharacterId): void {
    const def = getCharacterDef(charId);
    const app = this.appearance;
    const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
    const ink = '#08090d';

    const skinHex = def.colors.skin;
    const skin = this.toon('skin', skinHex, { shadow: '#c8869a', rim: '#ffd9c0' });
    const secondary = this.toon('secondary', def.colors.secondary, { shadow: '#3b3d66' });
    const primary = this.toon('primary', def.colors.primary, { shadow: charId === 'marcus' ? '#9aa6c8' : '#5b1a3a' });
    const accent = this.toon('accent', def.colors.accent, { emissive: charId === 'vex' ? 0.1 : 0.04 });
    const hairHex = charId === 'marcus' ? '#3a2a1e' : charId === 'kaze' ? '#15171f' : '#14161e';
    const hairMat = this.toon('hair', hairHex, { shadow: '#0a0b10', rim: '#9fb4ff' });
    const darkMat = this.toon('dark', '#14161e', { shadow: '#050608' });
    const shoeMat = this.toon('shoe', charId === 'marcus' ? '#2a1a12' : '#14161e', { shadow: '#0a0605' });
    const glowHex = def.colors.glow;

    // --- Pelvis & belt
    this.addPart('pelvis', this.sphere(0.3, 0.85, 0.6, 1.25), this.pelvis, V(0, 0, 0), secondary);
    const beltMat = charId === 'kaze' ? darkMat : charId === 'marcus' ? this.toon('belt', '#1a1410') : accent;
    const belt = this.addPart('belt', MeshBuilder.CreateCylinder('belt', { height: 0.08, diameter: 0.3, tessellation: 16 }, this.scene), this.pelvis, V(0, 0.08, 0), beltMat);
    belt.scaling.set(0.9, 1, 1.28);
    if (charId === 'marcus') {
      this.addPart('buckle', MeshBuilder.CreateBox('b', { width: 0.02, height: 0.05, depth: 0.06 }, this.scene), this.pelvis, V(0.14, 0.08, 0), this.toon('gold', '#fbbf24', { emissive: 0.3 }), 0.01);
    }
    if (charId === 'kaze') {
      // obi knot + tails
      for (const s of [-1, 1]) {
        const t = this.addPart(`obiTail${s}`, MeshBuilder.CreateBox('t', { width: 0.04, height: 0.26, depth: 0.05 }, this.scene), this.pelvis, V(-0.14, -0.08, s * 0.05), darkMat, 0.012);
        t.rotation.z = 0.2 * s;
      }
    }

    // --- Torso (tapered, V-shaped)
    const torsoMat = charId === 'vex' ? secondary : primary;
    const torso = this.addPart('torso', this.cone(0.5, 0.34, 0.52, 16), this.torso, V(0, 0.24, 0), torsoMat, 0.022);
    torso.scaling.set(0.64, 1, 1);

    if (charId === 'kaze') {
      const chest = this.addPart('chestSkin', this.sphere(0.2, 0.35, 1.3, 0.8), this.torso, V(0.15, 0.3, 0), skin, 0.01);
      chest.rotation.z = 0;
      for (const s of [-1, 1]) {
        this.addPart(`lapel${s}`, MeshBuilder.CreateBox('l', { width: 0.02, height: 0.3, depth: 0.06 }, this.scene), this.torso, V(0.16, 0.3, s * 0.1), accent, 0.01).rotation.x = -s * 0.3;
      }
    } else if (charId === 'vex') {
      this.addPart('chestPlate', this.sphere(0.34, 0.55, 0.9, 1.1), this.torso, V(0.06, 0.32, 0), primary, 0.02);
      for (const s of [-1, 1]) {
        this.addPart(`pauldron${s}`, this.sphere(0.2, 1, 0.75, 1), this.torso, V(0, 0.47, s * 0.27), primary, 0.02);
      }
      for (let i = 0; i < 2; i++) {
        const sc = this.addPart(`scarf${i}`, MeshBuilder.CreateBox('sc', { width: 0.34, height: 0.07, depth: 0.1 }, this.scene), this.torso, V(-0.27 - i * 0.12, 0.46 - i * 0.06, i * 0.03), accent, 0.012);
        sc.rotation.z = 0.5 + i * 0.25;
      }
      this.addPart('vexSash', this.cone(0.1, 0.36, 0.34, 14), this.torso, V(0, 0.02, 0), primary, 0.015).scaling.set(0.68, 1, 1.1);
    } else {
      // collar + tie
      for (const s of [-1, 1]) {
        const col = this.addPart(`collar${s}`, MeshBuilder.CreateBox('co', { width: 0.07, height: 0.09, depth: 0.04 }, this.scene), this.torso, V(0.1, 0.5, s * 0.05), primary, 0.012);
        col.rotation.x = s * 0.5;
      }
      const tie = this.addPart('tie', MeshBuilder.CreateBox('tie', { width: 0.02, height: 0.34, depth: 0.065 }, this.scene), this.torso, V(0.17, 0.3, 0), accent, 0.012);
      tie.setPivotPoint(new Vector3(0, 0.17, 0));
      this.tieMesh = tie;
    }

    // --- Head
    const head = this.addPart('head', this.sphere(0.25, 0.78, 1.0, 0.92), this.head, V(0, 0.12, 0), charId === 'vex' ? darkMat : skin, 0.022);
    void head;
    this.faceTex = null;
    const faceUrl = app?.faceDataUrl;
    if (faceUrl) {
      const t = new Texture(faceUrl, this.scene, true, true);
      this.textures.push(t);
      this.faceTex = t;
    } else {
      const t = new Texture(createDefaultAnimePortrait(charId), this.scene, true, true);
      this.textures.push(t);
      this.faceTex = t;
    }
    const faceMat = this.toon('face', '#ffffff', { texture: this.faceTex, emissive: 0.32, shadow: '#e8d8e8' });
    faceMat.backFaceCulling = false;
    const face = MeshBuilder.CreateDisc('facePlate', { radius: 0.092, tessellation: 28 }, this.scene);
    face.rotation.y = -Math.PI / 2;
    this.addPart('faceDisc', face, this.head, V(0.104, 0.118, 0), faceMat, null);

    // --- Hair & accessories
    const hair: HairStyle = app?.hairStyle ?? (charId === 'kaze' ? 'SPIKY' : charId === 'vex' ? 'MASKED' : 'SLICK');
    const headband = app ? !!app.headband : charId === 'kaze';
    const glasses = app ? !!app.glasses : charId === 'marcus';
    const beard = app ? !!app.beard : false;
    const hv = (x: number, y: number, z: number) => V(x, y, z);

    if (hair !== 'BALD') {
      const cap = this.addPart('hairCap', this.sphere(0.27, 0.95, 0.95, 0.95, 0.5), this.head, hv(-0.035, 0.175, 0), hairMat, 0.018);
      void cap;
    }
    if (hair === 'SPIKY') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const sp = this.addPart(`spike${i}`, this.cone(0.2, 0.085), this.head, hv(-0.04 + Math.cos(a) * 0.075, 0.28, Math.sin(a) * 0.09), hairMat, 0.014);
        sp.rotation.z = Math.cos(a) > 0 ? -0.2 : 0.7;
        sp.rotation.x = Math.sin(a) * 0.5;
      }
    } else if (hair === 'PONYTAIL') {
      const pt = this.addPart('ponytail', this.cone(0.3, 0.07, 0.025), this.head, hv(-0.17, 0.12, 0), hairMat, 0.014);
      pt.rotation.z = 0.9;
    } else if (hair === 'SLICK') {
      this.addPart('hairBack', this.sphere(0.2, 0.9, 0.9, 1), this.head, hv(-0.07, 0.11, 0), hairMat, 0.014);
    } else if (hair === 'MASKED') {
      this.addPart('maskBack', this.sphere(0.27, 0.85, 1, 0.97), this.head, hv(-0.05, 0.12, 0), darkMat, 0.016);
      for (const s of [-1, 1]) {
        const horn = this.addPart(`horn${s}`, this.cone(0.18, 0.05, 0.005, 6), this.head, hv(0.0, 0.3, s * 0.09), primary, 0.012);
        horn.rotation.z = -0.35;
        horn.rotation.x = s * 0.35;
      }
    }
    if (headband) {
      const hb = this.addPart('headband', MeshBuilder.CreateTorus('hb', { diameter: 0.25, thickness: 0.04, tessellation: 20 }, this.scene), this.head, hv(-0.005, 0.2, 0), charId === 'kaze' || !app ? primary : this.toon('hbCustom', '#dc2626', { emissive: 0.05 }), 0.012);
      hb.scaling.set(0.82, 1, 0.95);
      for (const s of [-1, 1]) {
        const rb = this.addPart(`ribbon${s}`, MeshBuilder.CreateBox('rb', { width: 0.3, height: 0.03, depth: 0.05 }, this.scene), this.head, hv(-0.26, 0.15, s * 0.03), primary, 0.01);
        rb.rotation.z = 0.28 + (s > 0 ? 0.18 : 0);
        rb.rotation.y = s * 0.2;
      }
    }
    if (glasses) {
      for (const s of [-1, 1]) {
        const r = this.addPart(`lens${s}`, MeshBuilder.CreateTorus('g', { diameter: 0.075, thickness: 0.012, tessellation: 16 }, this.scene), this.head, hv(0.114, 0.13, s * 0.04), darkMat, null);
        r.rotation.z = Math.PI / 2;
      }
      this.addPart('bridge', MeshBuilder.CreateBox('br', { width: 0.01, height: 0.01, depth: 0.03 }, this.scene), this.head, hv(0.114, 0.14, 0), darkMat, null);
    }
    if (beard) {
      this.addPart('beard', this.sphere(0.17, 0.55, 0.55, 0.85, 0.6), this.head, hv(0.075, 0.035, 0), hairMat, 0.012).rotation.z = Math.PI;
    }

    // --- Arms
    const sleeveMat = charId === 'kaze' ? skin : charId === 'vex' ? secondary : primary;
    const buildArm = (shoulder: TransformNode, elbow: TransformNode, tag: string) => {
      this.addPart(`${tag}_upperArm`, this.capsule(0.3, 0.056), shoulder, V(0, -0.14, 0), sleeveMat, 0.018);
      const foreMat = charId === 'vex' ? secondary : skin;
      this.addPart(`${tag}_forearm`, this.capsule(0.28, 0.048), elbow, V(0, -0.13, 0), foreMat, 0.018);
      if (charId === 'kaze') {
        this.addPart(`${tag}_wrap`, MeshBuilder.CreateCylinder('w', { height: 0.14, diameter: 0.12, tessellation: 12 }, this.scene), elbow, V(0, -0.2, 0), accent, 0.014);
      } else if (charId === 'vex') {
        this.addPart(`${tag}_vambrace`, MeshBuilder.CreateCylinder('w', { height: 0.18, diameter: 0.12, tessellation: 12 }, this.scene), elbow, V(0, -0.16, 0), primary, 0.014);
        this.addPart(`${tag}_blade`, MeshBuilder.CreateBox('bl', { width: 0.025, height: 0.34, depth: 0.045 }, this.scene), elbow, V(-0.07, -0.26, 0), this.toon('blade', '#e5e7eb', { emissive: 0.25 }), 0.01);
      } else {
        this.addPart(`${tag}_cuff`, MeshBuilder.CreateCylinder('w', { height: 0.05, diameter: 0.115, tessellation: 12 }, this.scene), elbow, V(0, -0.02, 0), primary, 0.012);
      }
      const fistMat = charId === 'kaze' ? accent : charId === 'vex' ? darkMat : skin;
      this.addPart(`${tag}_fist`, this.sphere(0.135), elbow, V(0, -0.29, 0), fistMat, 0.016);
    };
    buildArm(this.lShoulder, this.lElbow, 'l');
    buildArm(this.rShoulder, this.rElbow, 'r');

    // --- Legs
    const legMat = charId === 'kaze' ? secondary : charId === 'vex' ? secondary : this.toon('slacks', '#3b4252', { shadow: '#1a1d2b' });
    const buildLeg = (hip: TransformNode, knee: TransformNode, tag: string) => {
      this.addPart(`${tag}_thigh`, this.capsule(0.46, 0.088), hip, V(0, -0.21, 0), legMat, 0.02);
      this.addPart(`${tag}_shin`, this.capsule(0.44, 0.068), knee, V(0, -0.21, 0), charId === 'vex' ? primary : legMat, 0.02);
      if (charId === 'vex') {
        this.addPart(`${tag}_greave`, MeshBuilder.CreateCylinder('g', { height: 0.2, diameter: 0.16, tessellation: 12 }, this.scene), knee, V(0, -0.28, 0), secondary, 0.014);
      }
      const foot = this.addPart(`${tag}_foot`, this.sphere(0.2, 1.2, 0.5, 0.75), knee, V(0.05, -0.45, 0), shoeMat, 0.018);
      void foot;
    };
    buildLeg(this.lHip, this.lKnee, 'l');
    buildLeg(this.rHip, this.rKnee, 'r');

    // --- Attack smear
    this.smearMat = this.glowMat('smear', glowHex, 0.6);
    this.smearMesh = MeshBuilder.CreateTorus(`p${this.playerId}_smearArc`, { diameter: 1.05, thickness: 0.07, tessellation: 18 }, this.scene);
    this.smearMesh.parent = this.torso;
    this.smearMesh.position = V(0.65, 0.2, 0);
    this.smearMesh.scaling = V(1.1, 0.55, 0.4);
    this.smearMesh.material = this.smearMat;
    this.smearMesh.isVisible = false;
    this.meshes.push(this.smearMesh);

    // --- Dragon Ball-style flame ki aura (cones)
    this.auraMat = this.glowMat('aura', '#ef4444', 0.35);
    this.auraCones = [];
    const N = 9;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const h = 1.1 + (i % 3) * 0.45;
      const c = MeshBuilder.CreateCylinder(`p${this.playerId}_flame${i}`, { height: h, diameterTop: 0, diameterBottom: 0.28, tessellation: 6 }, this.scene);
      c.parent = this.root;
      c.position = V(Math.cos(a) * 0.38, h / 2 + 0.05, Math.sin(a) * 0.38);
      c.rotation.z = -Math.cos(a) * 0.12;
      c.rotation.x = Math.sin(a) * 0.12;
      c.material = this.auraMat;
      c.isVisible = false;
      c.isPickable = false;
      this.meshes.push(c);
      this.auraCones.push(c);
    }
    void ink;
  }

  private computeAttackPose(fighter: FighterSnapshot, move: MoveData): PoseAngles {
    const isLow = move.height === 'LOW';
    const isKick = move.id === 'low_shin_kick' || move.id === 'iron_sweep' || move.id === 'spinning_high';
    const isLauncher = move.id === 'df2_launcher' || move.id === 'rising_dragon' || move.id === 'corporate_slam';
    const isThrow = move.category === 'THROW';
    const isSuper = move.category === 'SUPER' || move.category === 'FINISHER';

    let startupPose: PoseAngles;
    let activePose: PoseAngles;

    if (isLow) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.58,
        torsoLeanZ: -0.35,
        rHipZ: -0.7,
        rKneeZ: -0.9
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.44,
        torsoLeanZ: 0.35,
        torsoTwistY: 0.6,
        rHipZ: 1.45,
        rKneeZ: -0.05,
        lHipZ: -0.5,
        lKneeZ: -1.1
      };
    } else if (isKick) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.95,
        torsoLeanZ: 0.22,
        rHipZ: 0.95,
        rKneeZ: -1.45
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.98,
        torsoLeanZ: 0.45,
        torsoTwistY: 0.85,
        rHipZ: 1.95,
        rKneeZ: -0.05,
        lShoulderZ: -0.4
      };
    } else if (isLauncher) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.68,
        torsoLeanZ: -0.45,
        rShoulderZ: -0.55,
        rElbowZ: 0.7
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: isSuper || move.id === 'rising_dragon' ? 1.15 : 0.98,
        torsoLeanZ: 0.2,
        torsoTwistY: 0.5,
        rShoulderZ: 2.35,
        rElbowZ: 0.25,
        lShoulderZ: 0.2
      };
    } else if (isThrow) {
      startupPose = {
        ...NEUTRAL_POSE,
        torsoLeanZ: -0.25,
        lShoulderZ: 0.9,
        rShoulderZ: 0.9,
        lElbowZ: 0.3,
        rElbowZ: 0.3
      };
      activePose = {
        ...NEUTRAL_POSE,
        torsoLeanZ: -0.4,
        lShoulderZ: 1.65,
        rShoulderZ: 1.65,
        lElbowZ: 0.45,
        rElbowZ: 0.45
      };
    } else if (isSuper) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.78,
        torsoLeanZ: 0.25,
        torsoTwistY: -0.95,
        rShoulderZ: -0.9,
        lShoulderZ: 1.2,
        rElbowZ: 0.4
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.96,
        torsoLeanZ: -0.48,
        torsoTwistY: 0.95,
        rShoulderZ: 1.7,
        rElbowZ: 0.05,
        lShoulderZ: -0.6
      };
    } else {
      // Crisp HIGH / MID punch or slash
      const highBias = move.height === 'HIGH' ? 0.32 : 0.0;
      startupPose = {
        ...NEUTRAL_POSE,
        torsoLeanZ: -0.05,
        torsoTwistY: -0.65,
        rShoulderZ: -0.45,
        rElbowZ: 1.3
      };
      activePose = {
        ...NEUTRAL_POSE,
        torsoLeanZ: -0.28,
        torsoTwistY: 0.68,
        rShoulderZ: 1.55 + highBias,
        rElbowZ: 0.08,
        lShoulderZ: 0.35,
        lElbowZ: 1.4
      };
    }

    if (fighter.state === 'ATTACK_STARTUP' || fighter.state === 'THROW_STARTUP') {
      const t = Math.min(1, fighter.stateFrame / Math.max(1, move.startup));
      return lerpPose(NEUTRAL_POSE, startupPose, t);
    }
    if (fighter.state === 'ATTACK_ACTIVE') {
      const t = Math.min(1, fighter.stateFrame / Math.max(1, move.active));
      return lerpPose(startupPose, activePose, Math.min(1, t * 2.2));
    }
    const t = Math.min(1, fighter.stateFrame / Math.max(1, move.recovery));
    return lerpPose(activePose, NEUTRAL_POSE, t);
  }

  updateFromSnapshot(fighter: FighterSnapshot, clockSeconds: number): void {
    this.setCharacter(fighter.characterId);

    this.root.position.set(fighter.x, fighter.y, fighter.z);
    this.root.rotation.y = fighter.facing === 1 ? 0 : Math.PI;
    this.root.rotation.z = 0;

    const def = getCharacterDef(fighter.characterId);
    const move = fighter.currentMoveId ? def.moves[fighter.currentMoveId] ?? null : null;

    let pose: PoseAngles = { ...NEUTRAL_POSE };
    const breathe = Math.sin(clockSeconds * 5 + this.playerId) * 0.025;

    switch (fighter.state) {
      case 'IDLE':
        pose.pelvisY = NEUTRAL_POSE.pelvisY + breathe;
        pose.lShoulderZ += breathe * 2;
        pose.rShoulderZ -= breathe * 2;
        break;
      case 'WALK_FORWARD':
      case 'WALK_BACKWARD': {
        const stride = Math.sin(clockSeconds * 13) * 0.55;
        pose.pelvisY = 0.92 + Math.abs(Math.cos(clockSeconds * 13)) * 0.04;
        pose.lHipZ = stride;
        pose.rHipZ = -stride;
        pose.lKneeZ = -0.35 - Math.max(0, stride) * 0.4;
        pose.rKneeZ = -0.35 - Math.max(0, -stride) * 0.4;
        pose.torsoLeanZ = fighter.state === 'WALK_FORWARD' ? -0.18 : 0.06;
        break;
      }
      case 'DASH':
      case 'BACKDASH':
        pose.pelvisY = 0.86;
        pose.torsoLeanZ = fighter.state === 'DASH' ? -0.38 : 0.25;
        pose.lHipZ = 0.55;
        pose.rHipZ = -0.55;
        break;
      case 'SIDESTEP':
        pose.pelvisY = 0.88;
        pose.torsoLeanZ = -0.22;
        pose.torsoTwistY = fighter.sidestepDir * 0.65;
        break;
      case 'CROUCH':
        pose.pelvisY = 0.55;
        pose.torsoLeanZ = -0.3;
        pose.lHipZ = 0.95;
        pose.lKneeZ = -1.65;
        pose.rHipZ = 0.7;
        pose.rKneeZ = -1.55;
        break;
      case 'BLOCK_HIGH':
        pose.pelvisY = 0.9;
        pose.torsoLeanZ = 0.08;
        pose.lShoulderZ = 1.4;
        pose.lElbowZ = 1.65;
        pose.rShoulderZ = 1.35;
        pose.rElbowZ = 1.65;
        break;
      case 'BLOCK_LOW':
        pose.pelvisY = 0.54;
        pose.torsoLeanZ = -0.15;
        pose.lHipZ = 0.95;
        pose.lKneeZ = -1.65;
        pose.rHipZ = 0.7;
        pose.rKneeZ = -1.55;
        pose.lShoulderZ = 1.15;
        pose.lElbowZ = 1.5;
        pose.rShoulderZ = 1.1;
        pose.rElbowZ = 1.5;
        break;
      case 'BLOCKSTUN':
        pose.pelvisY = 0.88;
        pose.torsoLeanZ = 0.22;
        pose.lShoulderZ = 1.35;
        pose.lElbowZ = 1.7;
        pose.rShoulderZ = 1.35;
        pose.rElbowZ = 1.7;
        break;
      case 'HITSTUN':
      case 'WALL_SPLAT':
        pose.pelvisY = 0.86;
        pose.torsoLeanZ = 0.42;
        pose.headNodZ = 0.38;
        pose.lShoulderZ = -0.45;
        pose.rShoulderZ = -0.35;
        pose.lElbowZ = 0.4;
        pose.rElbowZ = 0.5;
        break;
      case 'LAUNCHED':
        pose.pelvisY = 0.95;
        pose.torsoLeanZ = 0.85;
        pose.lHipZ = 0.8;
        pose.rHipZ = 0.5;
        pose.lShoulderZ = -0.9;
        pose.rShoulderZ = -0.8;
        break;
      case 'KNOCKDOWN':
      case 'DEFEAT':
        this.root.rotation.z = Math.PI * 0.5;
        pose.pelvisY = 0.22;
        pose.torsoLeanZ = 0;
        pose.lShoulderZ = -0.2;
        pose.rShoulderZ = 0.2;
        pose.lElbowZ = 0.2;
        pose.rElbowZ = 0.2;
        pose.lHipZ = 0.1;
        pose.rHipZ = -0.1;
        pose.lKneeZ = -0.15;
        pose.rKneeZ = -0.15;
        break;
      case 'WAKEUP': {
        const t = Math.min(1, fighter.stateFrame / 16);
        this.root.rotation.z = (Math.PI * 0.5) * (1 - t);
        pose.pelvisY = lerp(0.45, NEUTRAL_POSE.pelvisY, t);
        break;
      }
      case 'DIZZY_FINISH': {
        const sway = Math.sin(clockSeconds * 8) * 0.24;
        pose.pelvisY = 0.85;
        pose.torsoLeanZ = sway;
        pose.headNodZ = -0.25 + sway;
        pose.lShoulderZ = -0.25;
        pose.rShoulderZ = -0.2;
        break;
      }
      case 'VICTORY':
        pose.pelvisY = 0.96;
        pose.torsoLeanZ = 0.05;
        pose.rShoulderZ = 2.4;
        pose.rElbowZ = 0.2;
        pose.lShoulderZ = -0.35;
        break;
      case 'JUMP':
        pose.pelvisY = 0.92;
        pose.lHipZ = 0.85;
        pose.lKneeZ = -1.35;
        pose.rHipZ = 0.45;
        pose.rKneeZ = -1.0;
        break;
      case 'THROW_STARTUP':
      case 'ATTACK_STARTUP':
      case 'ATTACK_ACTIVE':
      case 'ATTACK_RECOVERY':
        if (move) {
          pose = this.computeAttackPose(fighter, move);
        }
        break;
      default:
        break;
    }

    this.pelvis.position.y = pose.pelvisY;
    this.torso.rotation.z = pose.torsoLeanZ;
    this.torso.rotation.y = pose.torsoTwistY;
    this.head.rotation.z = pose.headNodZ;

    this.lShoulder.rotation.z = pose.lShoulderZ;
    this.lShoulder.rotation.x = pose.lShoulderX;
    this.lElbow.rotation.z = pose.lElbowZ;

    this.rShoulder.rotation.z = pose.rShoulderZ;
    this.rShoulder.rotation.x = pose.rShoulderX;
    this.rElbow.rotation.z = pose.rElbowZ;

    this.lHip.rotation.z = pose.lHipZ;
    this.lKnee.rotation.z = pose.lKneeZ;
    this.rHip.rotation.z = pose.rHipZ;
    this.rKnee.rotation.z = pose.rKneeZ;

    // Active smear arc visibility
    const showSmear = fighter.state === 'ATTACK_ACTIVE' && move !== null && !move.isProjectile;
    this.smearMesh.isVisible = showSmear;
    if (showSmear && move) {
      this.smearMesh.position.y = move.height === 'LOW' ? -0.35 : move.height === 'HIGH' ? 0.55 : 0.18;
      this.smearMesh.rotation.z = move.id === 'df2_launcher' ? 1.1 : 0.25;
    }

    // Ki aura (flame cones): armor = gold, rage/unblockable = fighter's aura colour
    const hasArmor =
      move?.armorFrames &&
      fighter.moveFrame >= move.armorFrames[0] &&
      fighter.moveFrame <= move.armorFrames[1];
    const isUnblockable = move?.height === 'UNBLOCKABLE';
    const customAura = this.appearance?.auraColor ? AURA_HEX[this.appearance.auraColor] : null;
    const auraOn = !!hasArmor || isUnblockable || fighter.rageActive || fighter.state === 'SUPER_FREEZE';
    const hex = hasArmor ? customAura ?? '#fbbf24' : customAura ?? '#ef4444';
    if (auraOn) {
      this.auraMat.diffuseColor = Color3.FromHexString(hex);
      this.auraMat.emissiveColor = Color3.FromHexString(hex);
      this.auraMat.alpha = hasArmor ? 0.42 : 0.28 + Math.abs(Math.sin(clockSeconds * 9)) * 0.14;
    }
    this.auraCones.forEach((c, i) => {
      c.isVisible = auraOn;
      if (auraOn) {
        const f = 1 + Math.sin(clockSeconds * 14 + i * 1.7) * 0.22;
        c.scaling.y = f;
        c.scaling.x = c.scaling.z = 0.85 + Math.cos(clockSeconds * 11 + i) * 0.15;
      }
    });

    this.head.rotation.y = fighter.facing * 0.85 - pose.torsoTwistY;
    if (this.tieMesh) {
      this.tieMesh.rotation.z = -0.1 - Math.abs(pose.torsoLeanZ) * 0.5 + Math.sin(clockSeconds * 6) * 0.06;
    }
  }
}
