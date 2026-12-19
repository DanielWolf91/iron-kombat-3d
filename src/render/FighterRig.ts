import '@babylonjs/loaders/glTF';
import {
  AssetContainer,
  Color3,
  Matrix,
  MeshBuilder,
  Quaternion,
  SceneLoader,
  ShadowGenerator,
  StandardMaterial,
  Texture,
  TransformNode,
  Vector3
} from '@babylonjs/core';
import type { Mesh, Scene } from '@babylonjs/core';
import { getCharacterDef } from '../data/characters/index.ts';
import type {
  AuraColorId,
  CharacterId,
  FighterAppearance,
  FighterSnapshot,
  HairStyle,
  MoveData
} from '../engine/types.ts';
import { generateHeadFaceDataUrl } from './FaceFilter.ts';
import { MOVE_ANIMATIONS_100 } from './MoveAnimations100.ts';
import type { MoveAnimDef } from './MoveAnimations100.ts';
import { convertGlbMaterialsToToon } from './ToonMaterial.ts';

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
  torsoLeanZ: -0.10,
  torsoTwistY: -0.24,
  headNodZ: 0.06,
  lShoulderZ: 0.72,
  lShoulderX: 0.16,
  lElbowZ: 1.05,
  rShoulderZ: 0.52,
  rShoulderX: -0.16,
  rElbowZ: 1.25,
  lHipZ: 0.24,
  lKneeZ: -0.34,
  rHipZ: -0.26,
  rKneeZ: -0.18
};

const AURA_HEX: Record<AuraColorId, string> = {
  crimson: '#ef4444',
  gold: '#fbbf24',
  cyan: '#22d3ee',
  emerald: '#34d399'
};

type BoneKey =
  | 'hips'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'shoulderL'
  | 'upperArmL'
  | 'forearmL'
  | 'shoulderR'
  | 'upperArmR'
  | 'forearmR'
  | 'thighL'
  | 'shinL'
  | 'thighR'
  | 'shinR';

const BONE_ALIASES: Record<BoneKey, string[]> = {
  hips: ['hips', 'j_bip_c_hips', 'mixamorighips', 'pelvis', 'root'],
  spine: ['spine', 'j_bip_c_spine', 'mixamorigspine', 'spine1'],
  chest: ['chest', 'upperchest', 'j_bip_c_upperchest', 'j_bip_c_chest', 'mixamorigspine2', 'torso'],
  neck: ['neck', 'j_bip_c_neck', 'mixamorigneck'],
  head: ['head', 'j_bip_c_head', 'mixamorighead'],
  shoulderL: ['shoulder_l', 'j_bip_l_shoulder', 'mixamorigleftshoulder', 'leftshoulder'],
  upperArmL: ['upperarm_l', 'j_bip_l_upperarm', 'mixamorigleftarm', 'leftupperarm', 'leftarm'],
  forearmL: ['forearm_l', 'j_bip_l_lowerarm', 'mixamorigleftforearm', 'leftlowerarm', 'leftforearm'],
  shoulderR: ['shoulder_r', 'j_bip_r_shoulder', 'mixamorigrightshoulder', 'rightshoulder'],
  upperArmR: ['upperarm_r', 'j_bip_r_upperarm', 'mixamorigrightarm', 'rightupperarm', 'rightarm'],
  forearmR: ['forearm_r', 'j_bip_r_lowerarm', 'mixamorigrightforearm', 'rightlowerarm', 'rightforearm'],
  thighL: ['thigh_l', 'j_bip_l_upperleg', 'mixamorigleftupleg', 'leftupperleg', 'leftupleg'],
  shinL: ['shin_l', 'j_bip_l_lowerleg', 'mixamorigleftleg', 'leftlowerleg', 'leftleg'],
  thighR: ['thigh_r', 'j_bip_r_upperleg', 'mixamorigrightupleg', 'rightupperleg', 'rightupleg'],
  shinR: ['shin_r', 'j_bip_r_lowerleg', 'mixamorigrightleg', 'rightlowerleg', 'rightleg']
};

interface BoundBone {
  node: TransformNode;
  restLocalQuat: Quaternion;
  invParentRestWorld: Matrix;
  parentDetSign: number;
  restPos: Vector3;
}

function normName(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9_]/g, '');
}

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

function rotZYX(z: number, y: number, x: number): Quaternion {
  return Quaternion.RotationAxis(Vector3.Forward(), z)
    .multiply(Quaternion.RotationAxis(Vector3.Up(), y))
    .multiply(Quaternion.RotationAxis(Vector3.Right(), x));
}

function rootQuatToParentLocal(q: Quaternion, invParentMat: Matrix, detSign: number): Quaternion {
  const len = Math.hypot(q.x, q.y, q.z);
  if (len < 1e-6) return Quaternion.Identity();
  const signW = q.w < 0 ? -1 : 1;
  const angle = 2 * Math.atan2(len, q.w * signW);
  const rootAxis = new Vector3((q.x * signW) / len, (q.y * signW) / len, (q.z * signW) / len);
  const localAxis = Vector3.TransformNormal(rootAxis, invParentMat);
  if (localAxis.lengthSquared() < 1e-8) return Quaternion.Identity();
  localAxis.normalize();
  return Quaternion.RotationAxis(localAxis, angle * detSign);
}

const containerCache = new Map<string, Promise<AssetContainer>>();

function loadAssetCached(urlKey: string, rootUrl: string, fileName: string, scene: Scene, ext?: string): Promise<AssetContainer> {
  const cacheKey = `${scene.uid}_${urlKey}`;
  let pending = containerCache.get(cacheKey);
  if (!pending) {
    pending = SceneLoader.LoadAssetContainerAsync(rootUrl, fileName, scene, undefined, ext);
    containerCache.set(cacheKey, pending);
  }
  return pending;
}

export class FighterRig {
  readonly playerId: 1 | 2;
  private characterId: CharacterId;
  private scene: Scene;
  private shadowGenerator: ShadowGenerator;

  private root: TransformNode;
  private modelPivot: TransformNode;
  private smearMesh!: Mesh;
  private smearMat!: StandardMaterial;
  private auraMat!: StandardMaterial;
  private auraCones: Mesh[] = [];

  private meshes: Mesh[] = [];
  private instanceMaterials: StandardMaterial[] = [];
  private disposableNodes: { dispose: () => void }[] = [];
  private bones: Partial<Record<BoneKey, BoundBone>> = {};
  private faceMat: StandardMaterial | null = null;
  private defaultFaceTex: Texture | null = null;
  private customFaceTex: Texture | null = null;

  private appearance: FighterAppearance | null = null;
  private loadedKey = '';
  private loadToken = 0;
  private armDropAngle = 0.76;
  private currentPose: PoseAngles = { ...NEUTRAL_POSE };
  private previewAnim: MoveAnimDef | null = null;
  private previewElapsed = 0;

  playCatalogPreview(animId: string): void {
    const def = MOVE_ANIMATIONS_100[animId];
    if (!def) return;
    this.previewAnim = def;
    this.previewElapsed = 0;
  }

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
    this.modelPivot = new TransformNode(`fighter_${playerId}_pivot`, scene);
    this.modelPivot.parent = this.root;
    this.modelPivot.rotation.y = Math.PI / 2; // glTF front (+Z) -> fighter forward (+X)

    this.buildSharedVfx();
    void this.loadModel(characterId, null);
  }

  private buildSharedVfx(): void {
    const p = this.playerId;
    const def = getCharacterDef(this.characterId);

    this.smearMat = new StandardMaterial(`p${p}_smear`, this.scene);
    this.smearMat.diffuseColor = Color3.FromHexString(def.colors.glow);
    this.smearMat.emissiveColor = Color3.FromHexString(def.colors.glow);
    this.smearMat.disableLighting = true;
    this.smearMat.alpha = 0.62;
    this.smearMesh = MeshBuilder.CreateTorus(`p${p}_smearArc`, { diameter: 1.05, thickness: 0.07, tessellation: 18 }, this.scene);
    this.smearMesh.parent = this.root;
    this.smearMesh.position = new Vector3(0.65, 1.15, 0);
    this.smearMesh.scaling = new Vector3(1.1, 0.55, 0.4);
    this.smearMesh.material = this.smearMat;
    this.smearMesh.isVisible = false;
    this.smearMesh.isPickable = false;

    this.auraMat = new StandardMaterial(`p${p}_aura`, this.scene);
    this.auraMat.diffuseColor = Color3.FromHexString('#ef4444');
    this.auraMat.emissiveColor = Color3.FromHexString('#ef4444');
    this.auraMat.disableLighting = true;
    this.auraMat.alpha = 0.35;

    const N = 9;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const h = 1.15 + (i % 3) * 0.45;
      const c = MeshBuilder.CreateCylinder(
        `p${p}_flame${i}`,
        { height: h, diameterTop: 0, diameterBottom: 0.28, tessellation: 6 },
        this.scene
      );
      c.parent = this.root;
      c.position = new Vector3(Math.cos(a) * 0.38, h / 2 + 0.05, Math.sin(a) * 0.38);
      c.rotation.z = -Math.cos(a) * 0.12;
      c.rotation.x = Math.sin(a) * 0.12;
      c.material = this.auraMat;
      c.isVisible = false;
      c.isPickable = false;
      this.auraCones.push(c);
    }
  }

  setCharacter(characterId: CharacterId): void {
    const modelSrc = this.appearance?.customModelUrl ?? '';
    const key = `${characterId}|${modelSrc}`;
    if (this.characterId === characterId && this.loadedKey === key) return;
    this.characterId = characterId;
    const def = getCharacterDef(characterId);
    this.smearMat.diffuseColor = Color3.FromHexString(def.colors.glow);
    this.smearMat.emissiveColor = Color3.FromHexString(def.colors.glow);
    void this.loadModel(characterId, this.appearance);
  }

  setAppearance(appearance: FighterAppearance | null): void {
    const next = appearance ?? null;
    if (JSON.stringify(next) === JSON.stringify(this.appearance)) return;
    const prevCustomModel = this.appearance?.customModelUrl ?? '';
    const nextCustomModel = next?.customModelUrl ?? '';
    this.appearance = next;

    if (prevCustomModel !== nextCustomModel) {
      void this.loadModel(this.characterId, next);
      return;
    }
    this.applyAppearanceToLoadedModel();
  }

  private disposeLoadedModel(): void {
    for (const m of this.meshes) {
      this.shadowGenerator.removeShadowCaster(m);
      m.dispose(false, false);
    }
    this.meshes = [];
    for (const mat of this.instanceMaterials) mat.dispose(false, false);
    this.instanceMaterials = [];
    for (const d of this.disposableNodes) d.dispose();
    this.disposableNodes = [];
    if (this.customFaceTex) {
      this.customFaceTex.dispose();
      this.customFaceTex = null;
    }
    this.bones = {};
    this.faceMat = null;
    this.defaultFaceTex = null;
  }

  private async loadModel(charId: CharacterId, app: FighterAppearance | null): Promise<void> {
    const customUrl = app?.customModelUrl ?? '';
    const key = `${charId}|${customUrl}`;
    this.loadedKey = key;
    const token = ++this.loadToken;

    let container: AssetContainer;
    try {
      if (customUrl) {
        container = await loadAssetCached(`custom_${customUrl}`, '', customUrl, this.scene, '.glb');
      } else {
        const modelId = charId === 'nova' ? 'vex' : charId;
        container = await loadAssetCached(`char_${modelId}`, './models/', `${modelId}.glb`, this.scene);
      }
    } catch (err) {
      console.error('Failed to load fighter .glb:', key, err);
      return;
    }

    if (token !== this.loadToken) return;

    this.disposeLoadedModel();

    const p = this.playerId;
    const inst = container.instantiateModelsToScene((n) => `p${p}_${n}`, true);
    const gltfRoot = inst.rootNodes[0] as TransformNode | undefined;
    if (!gltfRoot) return;

    gltfRoot.parent = this.modelPivot;
    gltfRoot.position.set(0, 0, 0);
    gltfRoot.setEnabled(true);

    // Collect all instantiated meshes & skeletons for cleanup and conversion
    const loadedMeshes: Mesh[] = [];
    const collectMeshes = (node: TransformNode) => {
      if ('getTotalVertices' in node && (node as Mesh).getTotalVertices() > 0) {
        loadedMeshes.push(node as Mesh);
      }
      for (const ch of node.getChildTransformNodes(true)) {
        collectMeshes(ch);
      }
    };
    collectMeshes(gltfRoot);
    // Also grab meshes attached directly under rootNodes
    for (const rn of inst.rootNodes) {
      for (const cm of rn.getChildMeshes(false)) {
        if (!loadedMeshes.includes(cm as Mesh) && cm.getTotalVertices() > 0) {
          loadedMeshes.push(cm as Mesh);
        }
      }
      if (rn !== gltfRoot) this.disposableNodes.push(rn);
    }
    this.disposableNodes.push(gltfRoot);
    for (const sk of inst.skeletons) this.disposableNodes.push(sk);
    for (const ag of inst.animationGroups) ag.dispose();

    // Normalize .glb / .vrm height & grounding so every fighter stands cleanly on the arena floor
    this.modelPivot.scaling.setAll(1);
    this.modelPivot.position.set(0, 0, 0);
    if (loadedMeshes.length > 0) {
      let minY = Infinity;
      let maxY = -Infinity;
      this.root.computeWorldMatrix(true);
      for (const m of loadedMeshes) {
        m.computeWorldMatrix(true);
        const bb = m.getBoundingInfo().boundingBox;
        minY = Math.min(minY, bb.minimumWorld.y);
        maxY = Math.max(maxY, bb.maximumWorld.y);
      }
      const h = maxY - minY;
      if (h > 0.05 && isFinite(h)) {
        const s = 1.78 / h;
        this.modelPivot.scaling.setAll(s);
        this.modelPivot.position.y = -minY * s;
      }
    }

    const toon = convertGlbMaterialsToToon(loadedMeshes, this.scene, 0.010);
    this.faceMat = toon.faceMat;
    this.defaultFaceTex = (toon.faceMat?.diffuseTexture as Texture) ?? null;
    this.instanceMaterials = toon.materials;

    for (const m of loadedMeshes) {
      m.isPickable = false;
      this.shadowGenerator.addShadowCaster(m);
      this.meshes.push(m);
    }

    // Build lookup of transform nodes from skeleton bones + hierarchy
    const allNodes: TransformNode[] = [];
    const seen = new Set<number>();
    const addNode = (n: TransformNode | null | undefined) => {
      if (!n || seen.has(n.uniqueId)) return;
      seen.add(n.uniqueId);
      allNodes.push(n);
      for (const c of n.getChildTransformNodes(true)) addNode(c);
    };
    addNode(gltfRoot);
    for (const sk of inst.skeletons) {
      for (const b of sk.bones) addNode(b.getTransformNode());
    }

    // Detect VRM / VRoid J_Bip T-pose rigs (face -Z in glTF -> -90° Y faces +X in Babylon)
    const isVroid = allNodes.some((n) => normName(n.name).includes('j_bip_'));
    if (isVroid) {
      this.modelPivot.rotation.y = -Math.PI / 2;
      this.armDropAngle = 1.38;
    } else if (customUrl) {
      this.modelPivot.rotation.y = Math.PI / 2;
      this.armDropAngle = 0.25;
    } else {
      this.modelPivot.rotation.y = Math.PI / 2;
      this.armDropAngle = 0.76;
    }

    // Capture rest quaternions inside this.root space cleanly at zero root rotation
    const savedPos = this.root.position.clone();
    const savedRot = this.root.rotation.clone();
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.computeWorldMatrix(true);
    for (const n of allNodes) n.computeWorldMatrix(true);

    for (const keyName of Object.keys(BONE_ALIASES) as BoneKey[]) {
      const aliases = BONE_ALIASES[keyName];
      const match =
        allNodes.find((n) => {
          const nn = normName(n.name.replace(/^p\d+_/, ''));
          return aliases.some((a) => nn === a);
        }) ??
        allNodes.find((n) => {
          const nn = normName(n.name.replace(/^p\d+_/, ''));
          return aliases.some((a) => nn.endsWith(a));
        });
      if (!match) continue;
      if (!match.rotationQuaternion) {
        match.rotationQuaternion = Quaternion.FromEulerVector(match.rotation);
      }
      const pNode = match.parent as TransformNode | null;
      const pWorldMat = pNode ? pNode.getWorldMatrix().clone() : Matrix.Identity();
      const det = pWorldMat.determinant();
      this.bones[keyName] = {
        node: match,
        restLocalQuat: match.rotationQuaternion.clone(),
        invParentRestWorld: pWorldMat.invert(),
        parentDetSign: det < 0 ? -1 : 1,
        restPos: match.position.clone()
      };
    }

    this.root.position.copyFrom(savedPos);
    this.root.rotation.copyFrom(savedRot);

    this.applyAppearanceToLoadedModel();
  }

  private applyAppearanceToLoadedModel(): void {
    const app = this.appearance;
    const charId = this.characterId;

    const hair: HairStyle =
      app?.hairStyle ?? (charId === 'kaze' ? 'SPIKY' : charId === 'vex' ? 'SPIKY' : 'SLICK');
    const showHeadband = app ? !!app.headband : charId === 'kaze';
    const showGlasses = app ? !!app.glasses : charId === 'marcus';
    const showBeard = app ? !!app.beard : false;
    const showOniMask = app
      ? hair === 'MASKED' || (charId === 'vex' && !app.faceDataUrl)
      : charId === 'vex';

    for (const m of this.meshes) {
      const n = m.name;
      if (n.includes('Hair_SPIKY')) {
        m.isVisible = hair === 'SPIKY' || (hair === 'MASKED' && charId !== 'marcus');
      } else if (n.includes('Hair_SLICK')) {
        m.isVisible = hair === 'SLICK' || (hair === 'MASKED' && charId === 'marcus');
      } else if (n.includes('Hair_PONYTAIL')) {
        m.isVisible = hair === 'PONYTAIL';
      } else if (n.includes('Acc_Headband')) {
        m.isVisible = showHeadband;
      } else if (n.includes('Acc_Glasses')) {
        m.isVisible = showGlasses;
      } else if (n.includes('Acc_Beard')) {
        m.isVisible = showBeard;
      } else if (n.includes('Acc_OniMask')) {
        m.isVisible = showOniMask;
      }
    }

    if (this.faceMat) {
      if (app?.faceDataUrl) {
        const def = getCharacterDef(charId);
        const token = this.loadToken;
        void generateHeadFaceDataUrl(app.faceDataUrl, def.colors.skin).then((url) => {
          if (token !== this.loadToken || !this.faceMat) return;
          if (this.customFaceTex) this.customFaceTex.dispose();
          const tex = new Texture(url, this.scene, true, true);
          this.customFaceTex = tex;
          this.faceMat.diffuseTexture = tex;
        });
      } else {
        if (this.customFaceTex) {
          this.customFaceTex.dispose();
          this.customFaceTex = null;
        }
        if (this.defaultFaceTex) {
          this.faceMat.diffuseTexture = this.defaultFaceTex;
        }
      }
    }
  }

  private applyBone(key: BoneKey, deltaInRoot: Quaternion, parentDelta: Quaternion): Quaternion {
    const b = this.bones[key];
    if (!b) return deltaInRoot;
    const rel = Quaternion.Inverse(parentDelta).multiply(deltaInRoot);
    const localDelta = rootQuatToParentLocal(rel, b.invParentRestWorld, b.parentDetSign);
    b.node.rotationQuaternion = localDelta.multiply(b.restLocalQuat);
    return deltaInRoot;
  }

  private computeAttackPose(fighter: FighterSnapshot, move: MoveData): PoseAngles {
    const id = move.id;
    const isLow = move.height === 'LOW';
    const isSweep = id === 'iron_sweep' || id === 'hellslide_sweep' || id === 'chair_sweep';
    const isDownPoke = id === 'down_poke';
    const isAxeKick = id === 'combo_axe_d4';
    const isBackKick = id === 'combo_kick_b4';
    const isLowKick = isLow && !isSweep && !isDownPoke;
    const isHighKick = id === 'spinning_high' || id === 'high_kick' || id === 'coffee_backfist' || isBackKick;
    const isLauncher = id === 'df2_launcher' || id === 'rising_dragon' || id === 'corporate_slam' || move.launches;
    const isHookOrElbow =
      id === 'shattering_elbow' ||
      id === 'reaper_overhead' ||
      id === 'overtime_lariat' ||
      id === 'deadline_hook' ||
      id === 'combo_mid_b2';
    const isThrow = move.category === 'THROW';
    const isProjectile = !!move.isProjectile;
    const isSuper = move.category === 'SUPER' || move.category === 'FINISHER';
    const isBrutality = move.finisherType === 'BRUTALITY';
    const isOverdrive = move.finisherType === 'OVERDRIVE';

    let startupPose: PoseAngles;
    let activePose: PoseAngles;

    if (isBrutality) {
      const flurry = Math.sin(fighter.moveFrame * 1.45);
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.78,
        torsoLeanZ: 0.22,
        torsoTwistY: -0.55,
        lShoulderZ: 0.85,
        lElbowZ: 0.95,
        rShoulderZ: -0.45,
        rElbowZ: 1.15,
        lHipZ: 0.52,
        lKneeZ: -0.68,
        rHipZ: -0.42,
        rKneeZ: -0.32
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.86,
        torsoLeanZ: 0.32,
        torsoTwistY: 0.65 * flurry,
        headNodZ: -0.14,
        lShoulderZ: flurry > 0 ? 1.92 : 0.65,
        lElbowZ: flurry > 0 ? 0.08 : 1.05,
        rShoulderZ: flurry > 0 ? 0.55 : 1.98,
        rElbowZ: flurry > 0 ? 1.05 : 0.08,
        lHipZ: 0.45,
        lKneeZ: -0.38,
        rHipZ: -0.45,
        rKneeZ: -0.22
      };
    } else if (isOverdrive) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.62,
        torsoLeanZ: -0.28,
        torsoTwistY: -0.52,
        headNodZ: 0.25,
        lShoulderZ: -0.75,
        lElbowZ: 1.15,
        rShoulderZ: -0.75,
        rElbowZ: 1.15,
        lHipZ: 0.78,
        lKneeZ: -1.18,
        rHipZ: -0.55,
        rKneeZ: -0.95
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 1.24,
        torsoLeanZ: -0.18,
        torsoTwistY: 0.48,
        headNodZ: -0.28,
        lShoulderZ: 2.35,
        lElbowZ: 0.12,
        rShoulderZ: 2.45,
        rElbowZ: 0.08,
        lHipZ: 0.68,
        lKneeZ: -0.82,
        rHipZ: -0.28,
        rKneeZ: -0.22
      };
    } else if (isDownPoke) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.64,
        torsoLeanZ: 0.22,
        torsoTwistY: -0.35,
        lShoulderZ: 0.35,
        lElbowZ: 1.15,
        lHipZ: 0.72,
        lKneeZ: -1.18,
        rHipZ: -0.35,
        rKneeZ: -0.88
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.62,
        torsoLeanZ: 0.34,
        torsoTwistY: 0.42,
        lShoulderZ: 1.65,
        lElbowZ: 0.06,
        rShoulderZ: -0.25,
        rElbowZ: 1.05,
        lHipZ: 0.72,
        lKneeZ: -1.18,
        rHipZ: -0.42,
        rKneeZ: -0.82
      };
    } else if (isAxeKick) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.96,
        torsoLeanZ: -0.28,
        torsoTwistY: 0.38,
        rHipZ: 1.85,
        rKneeZ: -0.32,
        lHipZ: -0.12,
        lKneeZ: -0.25,
        lShoulderZ: 0.65,
        rShoulderZ: -0.45
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.78,
        torsoLeanZ: 0.46,
        torsoTwistY: -0.32,
        rHipZ: 1.08,
        rKneeZ: -0.05,
        lHipZ: -0.45,
        lKneeZ: -0.32,
        lShoulderZ: -0.55,
        rShoulderZ: 0.95
      };
    } else if (isSuper) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.72,
        torsoLeanZ: -0.34,
        torsoTwistY: -0.78,
        headNodZ: 0.18,
        lShoulderZ: -0.55,
        lElbowZ: 1.35,
        rShoulderZ: -0.65,
        rElbowZ: 1.35,
        lHipZ: 0.62,
        lKneeZ: -0.92,
        rHipZ: -0.45,
        rKneeZ: -0.55
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 1.02,
        torsoLeanZ: 0.24,
        torsoTwistY: 0.72,
        headNodZ: -0.18,
        lShoulderZ: 1.72,
        lElbowZ: 0.10,
        rShoulderZ: 2.15,
        rElbowZ: 0.08,
        lHipZ: 0.32,
        lKneeZ: -0.22,
        rHipZ: -0.42,
        rKneeZ: -0.12
      };
    } else if (isSweep) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.56,
        torsoLeanZ: -0.38,
        torsoTwistY: 0.65,
        rHipZ: -0.75,
        rKneeZ: -1.15,
        lHipZ: 0.85,
        lKneeZ: -1.45
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.42,
        torsoLeanZ: 0.42,
        torsoTwistY: -0.92,
        rHipZ: 1.48,
        rKneeZ: -0.05,
        lHipZ: -0.88,
        lKneeZ: -1.18,
        lShoulderZ: -0.55,
        rShoulderZ: -0.35
      };
    } else if (isLowKick) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.76,
        torsoLeanZ: 0.12,
        torsoTwistY: 0.28,
        rHipZ: 0.52,
        rKneeZ: -1.15
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.74,
        torsoLeanZ: 0.26,
        torsoTwistY: -0.38,
        rHipZ: 1.18,
        rKneeZ: -0.08,
        lHipZ: -0.22,
        lKneeZ: -0.42,
        lShoulderZ: 0.55,
        rShoulderZ: -0.35
      };
    } else if (isHighKick) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.88,
        torsoLeanZ: 0.18,
        torsoTwistY: 0.58,
        rHipZ: 0.98,
        rKneeZ: -1.68,
        lShoulderZ: 0.35,
        rShoulderZ: 0.25
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.92,
        torsoLeanZ: 0.58,
        torsoTwistY: -0.78,
        headNodZ: -0.22,
        rHipZ: 1.88,
        rKneeZ: -0.04,
        lHipZ: -0.18,
        lKneeZ: -0.18,
        lShoulderZ: -0.48,
        rShoulderZ: -0.55
      };
    } else if (isProjectile) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.84,
        torsoLeanZ: -0.24,
        torsoTwistY: -0.68,
        lShoulderZ: -0.38,
        lElbowZ: 1.38,
        rShoulderZ: -0.46,
        rElbowZ: 1.42
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.86,
        torsoLeanZ: -0.38,
        torsoTwistY: 0.32,
        lShoulderZ: 1.58,
        lElbowZ: 0.08,
        rShoulderZ: 1.58,
        rElbowZ: 0.08,
        lHipZ: 0.42,
        rHipZ: -0.42
      };
    } else if (isLauncher) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.66,
        torsoLeanZ: -0.48,
        torsoTwistY: -0.48,
        rShoulderZ: -0.82,
        rElbowZ: 1.15,
        lHipZ: 0.68,
        lKneeZ: -1.12,
        rHipZ: -0.52,
        rKneeZ: -0.82
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: id === 'rising_dragon' ? 1.14 : 0.99,
        torsoLeanZ: 0.28,
        torsoTwistY: 0.56,
        headNodZ: -0.2,
        rShoulderZ: 2.42,
        rElbowZ: 0.14,
        lShoulderZ: 0.28,
        lElbowZ: 1.45,
        rHipZ: 0.42,
        rKneeZ: -0.45
      };
    } else if (isThrow) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.86,
        torsoLeanZ: -0.22,
        lShoulderZ: 0.85,
        rShoulderZ: 0.85,
        lElbowZ: 0.45,
        rElbowZ: 0.45
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.84,
        torsoLeanZ: -0.42,
        lShoulderZ: 1.68,
        rShoulderZ: 1.68,
        lElbowZ: 0.12,
        rElbowZ: 0.12,
        lHipZ: 0.48,
        rHipZ: -0.42
      };
    } else if (id === 'jab') {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.90,
        torsoTwistY: -0.36,
        lShoulderZ: 0.48,
        lElbowZ: 1.48,
        rShoulderZ: 0.52,
        rElbowZ: 1.55
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.90,
        torsoLeanZ: -0.24,
        torsoTwistY: -0.62,
        lShoulderZ: 1.64,
        lElbowZ: 0.05,
        rShoulderZ: 0.58,
        rElbowZ: 1.58,
        lHipZ: 0.38,
        rHipZ: -0.38
      };
    } else if (isHookOrElbow) {
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.84,
        torsoLeanZ: 0.14,
        torsoTwistY: -0.78,
        rShoulderZ: 1.12,
        rShoulderX: -0.58,
        rElbowZ: 1.25
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.86,
        torsoLeanZ: -0.34,
        torsoTwistY: 0.88,
        rShoulderZ: 1.62,
        rShoulderX: 0.32,
        rElbowZ: 0.65,
        lShoulderZ: 0.32,
        lElbowZ: 1.52,
        lHipZ: 0.42,
        rHipZ: -0.36
      };
    } else {
      // Crisp right cross / mid straight
      const highBias = move.height === 'HIGH' ? 0.22 : 0;
      startupPose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.86,
        torsoLeanZ: 0.16,
        torsoTwistY: -0.66,
        rShoulderZ: -0.45,
        rElbowZ: 1.22,
        lShoulderZ: 0.62,
        lElbowZ: 1.38
      };
      activePose = {
        ...NEUTRAL_POSE,
        pelvisY: 0.88,
        torsoLeanZ: -0.36,
        torsoTwistY: 0.78,
        rShoulderZ: 1.62 + highBias,
        rElbowZ: 0.06,
        lShoulderZ: 0.28,
        lElbowZ: 1.52,
        lHipZ: 0.42,
        rHipZ: -0.42
      };
    }

    if (isThrow) {
      if (fighter.state === 'THROW_STARTUP' || fighter.state === 'ATTACK_STARTUP') {
        const raw = Math.min(1, fighter.stateFrame / Math.max(1, move.startup));
        const reachPose: PoseAngles = {
          ...NEUTRAL_POSE,
          pelvisY: 0.84,
          torsoLeanZ: -0.34,
          torsoTwistY: -0.18,
          lShoulderZ: 1.62,
          lElbowZ: 0.25,
          rShoulderZ: 1.68,
          rElbowZ: 0.25,
          lHipZ: 0.56,
          lKneeZ: -0.62,
          rHipZ: -0.45,
          rKneeZ: -0.25
        };
        return lerpPose(NEUTRAL_POSE, reachPose, raw * raw);
      }
      // During ATTACK_RECOVERY (grab hold -> overhead hoist -> explosive hurl!)
      const total = Math.max(1, fighter.stateDuration || 30);
      const t = Math.min(1, fighter.stateFrame / total);
      const hoistPose: PoseAngles = {
        ...NEUTRAL_POSE,
        pelvisY: 0.78,
        torsoLeanZ: 0.28,
        torsoTwistY: -0.65,
        headNodZ: -0.18,
        lShoulderZ: 2.35,
        lElbowZ: 0.45,
        rShoulderZ: 2.25,
        rElbowZ: 0.45,
        lHipZ: 0.48,
        lKneeZ: -0.78,
        rHipZ: -0.42,
        rKneeZ: -0.42
      };
      const tossPose: PoseAngles = {
        ...NEUTRAL_POSE,
        pelvisY: 0.92,
        torsoLeanZ: -0.52,
        torsoTwistY: 0.92,
        headNodZ: 0.22,
        lShoulderZ: 1.98,
        lElbowZ: 0.08,
        rShoulderZ: 2.08,
        rElbowZ: 0.08,
        lHipZ: 0.65,
        lKneeZ: -0.32,
        rHipZ: -0.62,
        rKneeZ: -0.18
      };
      if (t < 0.48) {
        return lerpPose(NEUTRAL_POSE, hoistPose, t / 0.48);
      }
      if (t < 0.68) {
        return lerpPose(hoistPose, tossPose, (t - 0.48) / 0.2);
      }
      return lerpPose(tossPose, NEUTRAL_POSE, (t - 0.68) / 0.32);
    }

    if (fighter.state === 'ATTACK_STARTUP' || fighter.state === 'THROW_STARTUP') {
      const raw = Math.min(1, fighter.stateFrame / Math.max(1, move.startup));
      const t = raw * raw; // Snappy ease-in anticipation wind-up
      return lerpPose(NEUTRAL_POSE, startupPose, t);
    }
    if (fighter.state === 'ATTACK_ACTIVE') {
      // Instant anime snap into key pose held sharply through active frames
      return activePose;
    }
    const raw = Math.min(1, fighter.stateFrame / Math.max(1, move.recovery));
    const t = 1 - (1 - raw) * (1 - raw); // Crisp settle back to guard stance
    return lerpPose(activePose, NEUTRAL_POSE, t);
  }

  updateFromSnapshot(fighter: FighterSnapshot, clockSeconds: number, dt = 1 / 60): void {
    this.setCharacter(fighter.characterId);

    this.root.position.set(fighter.x, fighter.y, fighter.z);
    this.root.rotation.y = fighter.facing === 1 ? 0 : Math.PI;
    this.root.rotation.z = 0;

    const def = getCharacterDef(fighter.characterId);
    const move = fighter.currentMoveId ? def.moves[fighter.currentMoveId] ?? null : null;

    let pose: PoseAngles = { ...NEUTRAL_POSE };
    const phase = clockSeconds * 6.2 + this.playerId * 1.4;
    const breathe = Math.sin(phase) * 0.036;
    const sway = Math.cos(phase * 0.5) * 0.06;

    switch (fighter.state) {
      case 'IDLE':
        // Energetic Dragon Ball fighting stance bob: knee flex, shoulder roll, guard pulse, counter-bob head
        pose.pelvisY = NEUTRAL_POSE.pelvisY - 0.035 + breathe;
        pose.torsoLeanZ = -0.14 + Math.sin(phase) * 0.045;
        pose.torsoTwistY = -0.22 + sway;
        pose.headNodZ = 0.08 - Math.sin(phase) * 0.04;
        pose.lShoulderZ = 0.62 + breathe * 2.8;
        pose.rShoulderZ = 0.44 - breathe * 2.4;
        pose.lElbowZ = 1.42 - Math.sin(phase) * 0.08;
        pose.rElbowZ = 1.56 + Math.sin(phase) * 0.08;
        pose.lHipZ = 0.36 - breathe * 1.2;
        pose.rHipZ = -0.34 + breathe * 1.2;
        pose.lKneeZ = -0.46 + breathe * 1.6;
        pose.rKneeZ = -0.38 + breathe * 1.6;
        break;
      case 'WALK_FORWARD':
      case 'WALK_BACKWARD': {
        const stride = Math.sin(clockSeconds * 15) * 0.68;
        pose.pelvisY = 0.90 + Math.abs(Math.cos(clockSeconds * 15)) * 0.055;
        pose.lHipZ = stride;
        pose.rHipZ = -stride;
        pose.lKneeZ = -0.42 - Math.max(0, stride) * 0.48;
        pose.rKneeZ = -0.42 - Math.max(0, -stride) * 0.48;
        pose.torsoLeanZ = fighter.state === 'WALK_FORWARD' ? -0.26 : 0.12;
        pose.torsoTwistY = -stride * 0.28;
        pose.lShoulderZ = 0.55 - stride * 0.35;
        pose.rShoulderZ = 0.50 + stride * 0.35;
        break;
      }
      case 'DASH':
      case 'BACKDASH':
        pose.pelvisY = 0.80;
        pose.torsoLeanZ = fighter.state === 'DASH' ? -0.58 : 0.36;
        pose.headNodZ = fighter.state === 'DASH' ? 0.35 : -0.18;
        pose.lHipZ = fighter.state === 'DASH' ? 0.72 : -0.55;
        pose.rHipZ = fighter.state === 'DASH' ? -0.78 : 0.55;
        pose.lKneeZ = -0.65;
        pose.rKneeZ = -0.25;
        pose.lShoulderZ = -0.65;
        pose.rShoulderZ = -0.45;
        break;
      case 'SIDESTEP':
        pose.pelvisY = 0.85;
        pose.torsoLeanZ = -0.28;
        pose.torsoTwistY = fighter.sidestepDir * 0.78;
        break;
      case 'CROUCH':
        pose.pelvisY = 0.54;
        pose.torsoLeanZ = -0.34;
        pose.lHipZ = 1.02;
        pose.lKneeZ = -1.72;
        pose.rHipZ = 0.76;
        pose.rKneeZ = -1.62;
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
        pose.pelvisY = 0.55;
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
      case 'THROWN': {
        const flail = Math.sin(clockSeconds * 26);
        this.root.rotation.z = -fighter.facing * (0.28 + Math.min(0.65, fighter.stateFrame * 0.04));
        pose.pelvisY = 0.86;
        pose.torsoLeanZ = 0.55;
        pose.headNodZ = 0.35;
        pose.lShoulderZ = -0.65 + flail * 0.45;
        pose.rShoulderZ = -0.55 - flail * 0.45;
        pose.lElbowZ = 0.55;
        pose.rElbowZ = 0.65;
        pose.lHipZ = 0.72 + flail * 0.25;
        pose.lKneeZ = -0.95;
        pose.rHipZ = 0.45 - flail * 0.25;
        pose.rKneeZ = -0.75;
        break;
      }
      case 'LAUNCHED':
        if (Math.abs(fighter.vx) > 0.12) {
          // Dramatic tumbling spin as the fighter flies across the arena!
          this.root.rotation.z = fighter.facing * fighter.stateFrame * 0.34;
        }
        pose.pelvisY = 0.95;
        pose.torsoLeanZ = 0.85;
        pose.lHipZ = 0.85;
        pose.lKneeZ = -0.95;
        pose.rHipZ = 0.55;
        pose.rKneeZ = -0.65;
        pose.lShoulderZ = -0.95;
        pose.rShoulderZ = -0.85;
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
        this.root.rotation.z = Math.PI * 0.5 * (1 - t);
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
        if (move) pose = this.computeAttackPose(fighter, move);
        break;
      default:
        break;
    }

    if (this.previewAnim) {
      this.previewElapsed += Math.max(0.001, dt);
      const totalSec = Math.max(0.45, this.previewAnim.durationFrames / 60);
      const u = this.previewElapsed / totalSec;
      if (u >= 1) {
        this.previewAnim = null;
      } else {
        const a = this.previewAnim;
        if (u < 0.34) {
          pose = lerpPose(NEUTRAL_POSE, a.startup, u / 0.34);
        } else if (u < 0.62) {
          pose = lerpPose(a.startup, a.active, Math.min(1, (u - 0.34) / 0.14));
        } else {
          pose = lerpPose(a.active, NEUTRAL_POSE, (u - 0.62) / 0.38);
        }
        if (a.spinZ !== 0) {
          this.root.rotation.z = fighter.facing * a.spinZ * Math.sin(u * Math.PI);
        }
        if (a.bodyBobY !== 0) {
          this.root.position.y = fighter.y + a.bodyBobY * Math.sin(u * Math.PI);
        }
      }
    }

    // Smooth fighting-game pose blending: razor-sharp snap on active hit frames, fluid flow on movement/recovery
    const isSnapState =
      fighter.state === 'ATTACK_ACTIVE' ||
      fighter.state === 'HITSTUN' ||
      fighter.state === 'WALL_SPLAT';
    const blendSpeed = isSnapState ? 52 : fighter.state === 'ATTACK_STARTUP' ? 32 : 18;
    const alpha = Math.min(1, 1 - Math.exp(-blendSpeed * Math.max(0.001, dt)));
    this.currentPose = lerpPose(this.currentPose, pose, alpha);
    const p = this.currentPose;

    // Apply pose angles to rigged humanoid skeleton using root-space retargeting
    const hipsBone = this.bones.hips;
    const pelvisDeltaY = p.pelvisY - NEUTRAL_POSE.pelvisY;
    if (hipsBone) {
      hipsBone.node.position.y = hipsBone.restPos.y + pelvisDeltaY;
    }

    const dHips = this.applyBone('hips', Quaternion.Identity(), Quaternion.Identity());
    const dSpine = this.applyBone('spine', rotZYX(p.torsoLeanZ * 0.45, p.torsoTwistY * 0.45, 0), dHips);
    const dChest = this.applyBone('chest', rotZYX(p.torsoLeanZ, p.torsoTwistY, 0), dSpine);
    const dNeck = this.applyBone('neck', rotZYX(p.headNodZ * 0.35, -p.torsoTwistY * 0.25, 0), dChest);
    // Counter-rotate head so eyes always stay locked on opponent regardless of P1/P2 side
    this.applyBone('head', rotZYX(p.headNodZ, -p.torsoTwistY * 0.65, 0), dNeck);

    const drop = this.armDropAngle;
    const dShL = this.applyBone('shoulderL', dChest, dChest);
    const dArmL = this.applyBone(
      'upperArmL',
      rotZYX(p.lShoulderZ, p.torsoTwistY * 0.45, p.lShoulderX + drop),
      dShL
    );
    this.applyBone('forearmL', dArmL.multiply(rotZYX(p.lElbowZ, 0, 0)), dArmL);

    const dShR = this.applyBone('shoulderR', dChest, dChest);
    const dArmR = this.applyBone(
      'upperArmR',
      rotZYX(p.rShoulderZ, p.torsoTwistY * 0.45, p.rShoulderX - drop),
      dShR
    );
    this.applyBone('forearmR', dArmR.multiply(rotZYX(p.rElbowZ, 0, 0)), dArmR);

    const dThighL = this.applyBone('thighL', rotZYX(p.lHipZ, 0, 0), dHips);
    this.applyBone('shinL', dThighL.multiply(rotZYX(p.lKneeZ, 0, 0)), dThighL);

    const dThighR = this.applyBone('thighR', rotZYX(p.rHipZ, 0, 0), dHips);
    this.applyBone('shinR', dThighR.multiply(rotZYX(p.rKneeZ, 0, 0)), dThighR);

    // Active attack smear arc visibility
    const showSmear = fighter.state === 'ATTACK_ACTIVE' && move !== null && !move.isProjectile;
    this.smearMesh.isVisible = showSmear;
    if (showSmear && move) {
      this.smearMesh.position.y = move.height === 'LOW' ? 0.55 : move.height === 'HIGH' ? 1.48 : 1.1;
      this.smearMesh.rotation.z = move.id === 'df2_launcher' ? 1.1 : 0.25;
    }

    // Dragon Ball Ki flame aura cones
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
  }
}
