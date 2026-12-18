import {
  Color3,
  MeshBuilder,
  ShadowGenerator,
  StandardMaterial,
  TransformNode,
  Vector3
} from '@babylonjs/core';
import type { Mesh, Scene } from '@babylonjs/core';
import { getCharacterDef } from '../data/characters/index.ts';
import type { CharacterId, FighterSnapshot, MoveData } from '../engine/types.ts';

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
  private auraMesh!: Mesh;
  private auraMat!: StandardMaterial;
  private primaryMat!: StandardMaterial;
  private accentMat!: StandardMaterial;
  private meshes: Mesh[] = [];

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

  private disposeMeshes(): void {
    for (const m of this.meshes) {
      this.shadowGenerator.removeShadowCaster(m);
      m.dispose();
    }
    this.meshes = [];
  }

  private makeMat(name: string, hex: string, emissiveHex?: string): StandardMaterial {
    const mat = new StandardMaterial(name, this.scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    mat.specularColor = new Color3(0.25, 0.25, 0.28);
    if (emissiveHex) {
      mat.emissiveColor = Color3.FromHexString(emissiveHex);
    }
    return mat;
  }

  private addPart(
    name: string,
    mesh: Mesh,
    parent: TransformNode,
    pos: Vector3,
    mat: StandardMaterial
  ): Mesh {
    mesh.name = `f${this.playerId}_${name}`;
    mesh.parent = parent;
    mesh.position = pos;
    mesh.material = mat;
    this.shadowGenerator.addShadowCaster(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  private buildVisualMeshes(charId: CharacterId): void {
    const def = getCharacterDef(charId);
    const p = this.playerId;

    this.primaryMat = this.makeMat(`p${p}_primary`, def.colors.primary);
    const secondaryMat = this.makeMat(`p${p}_secondary`, def.colors.secondary);
    this.accentMat = this.makeMat(`p${p}_accent`, def.colors.accent, def.colors.accent);
    const skinMat = this.makeMat(`p${p}_skin`, def.colors.skin);
    const darkHairMat = this.makeMat(`p${p}_hair`, '#11131a');
    const glowMat = this.makeMat(`p${p}_glow`, def.colors.glow, def.colors.glow);

    // Pelvis & Belt
    this.addPart(
      'pelvisMesh',
      MeshBuilder.CreateBox('pelvisBox', { width: 0.26, height: 0.16, depth: 0.36 }, this.scene),
      this.pelvis,
      new Vector3(0, 0, 0),
      secondaryMat
    );
    this.addPart(
      'beltMesh',
      MeshBuilder.CreateBox('beltBox', { width: 0.29, height: 0.06, depth: 0.38 }, this.scene),
      this.pelvis,
      new Vector3(0, 0.07, 0),
      this.accentMat
    );

    // Torso (broad V-tapered fighting-game silhouette)
    this.addPart(
      'torsoMesh',
      MeshBuilder.CreateBox('torsoBox', { width: 0.28, height: 0.48, depth: 0.44 }, this.scene),
      this.torso,
      new Vector3(0, 0.24, 0),
      charId === 'kaze' ? this.primaryMat : secondaryMat
    );

    if (charId === 'kaze') {
      // Kaze: Crimson Gi trim & open chest V-plate
      this.addPart(
        'chestSkin',
        MeshBuilder.CreateBox('chest', { width: 0.05, height: 0.3, depth: 0.2 }, this.scene),
        this.torso,
        new Vector3(0.13, 0.28, 0),
        skinMat
      );
      // Shoulder pads
      for (const s of [-1, 1]) {
        this.addPart(
          `giShoulder_${s}`,
          MeshBuilder.CreateBox('sh', { width: 0.18, height: 0.1, depth: 0.15 }, this.scene),
          s === 1 ? this.lShoulder : this.rShoulder,
          new Vector3(0, 0.02, s * 0.02),
          this.primaryMat
        );
      }
    } else {
      // Vex: Assassin armored chestplate + amber sash
      this.addPart(
        'vexPlate',
        MeshBuilder.CreateBox('plate', { width: 0.31, height: 0.28, depth: 0.46 }, this.scene),
        this.torso,
        new Vector3(0.02, 0.31, 0),
        this.primaryMat
      );
      const sash = this.addPart(
        'vexScarf',
        MeshBuilder.CreateBox('scarf', { width: 0.5, height: 0.08, depth: 0.18 }, this.scene),
        this.torso,
        new Vector3(-0.28, 0.48, 0),
        this.primaryMat
      );
      sash.rotation.z = 0.42;
    }

    // Head + distinctive headgear
    this.addPart(
      'headMesh',
      MeshBuilder.CreateBox('headBox', { width: 0.22, height: 0.24, depth: 0.21 }, this.scene),
      this.head,
      new Vector3(0, 0.1, 0),
      charId === 'kaze' ? skinMat : darkHairMat
    );

    if (charId === 'kaze') {
      // Spiky hair + Crimson Headband & flowing tail
      this.addPart(
        'kazeHair',
        MeshBuilder.CreateBox('hair', { width: 0.24, height: 0.11, depth: 0.23 }, this.scene),
        this.head,
        new Vector3(-0.01, 0.22, 0),
        darkHairMat
      );
      this.addPart(
        'headband',
        MeshBuilder.CreateBox('band', { width: 0.24, height: 0.055, depth: 0.23 }, this.scene),
        this.head,
        new Vector3(0, 0.15, 0),
        this.primaryMat
      );
      const tail = this.addPart(
        'headbandTail',
        MeshBuilder.CreateBox('tail', { width: 0.36, height: 0.045, depth: 0.07 }, this.scene),
        this.head,
        new Vector3(-0.24, 0.12, 0),
        this.primaryMat
      );
      tail.rotation.z = 0.35;
    } else {
      // Vex: Bone Oni Mask + Glowing Amber Visor + Horns
      this.addPart(
        'oniMask',
        MeshBuilder.CreateBox('mask', { width: 0.07, height: 0.15, depth: 0.22 }, this.scene),
        this.head,
        new Vector3(0.11, 0.06, 0),
        this.accentMat
      );
      this.addPart(
        'oniEyes',
        MeshBuilder.CreateBox('eyes', { width: 0.06, height: 0.04, depth: 0.17 }, this.scene),
        this.head,
        new Vector3(0.115, 0.14, 0),
        glowMat
      );
      for (const side of [-1, 1]) {
        const horn = this.addPart(
          `horn_${side}`,
          MeshBuilder.CreateCylinder(
            'horn',
            { height: 0.16, diameterTop: 0.01, diameterBottom: 0.05, tessellation: 6 },
            this.scene
          ),
          this.head,
          new Vector3(0.06, 0.25, side * 0.08),
          this.primaryMat
        );
        horn.rotation.z = -0.35;
      }
    }

    // Arms & Forearms / Fists / Blades
    const buildArm = (shoulder: TransformNode, elbow: TransformNode, tag: string) => {
      this.addPart(
        `${tag}_upperArm`,
        MeshBuilder.CreateBox('ua', { width: 0.12, height: 0.27, depth: 0.12 }, this.scene),
        shoulder,
        new Vector3(0, -0.14, 0),
        charId === 'kaze' ? skinMat : secondaryMat
      );
      this.addPart(
        `${tag}_forearm`,
        MeshBuilder.CreateBox('fa', { width: 0.11, height: 0.25, depth: 0.11 }, this.scene),
        elbow,
        new Vector3(0, -0.13, 0),
        charId === 'kaze' ? this.accentMat : this.primaryMat
      );
      this.addPart(
        `${tag}_fist`,
        MeshBuilder.CreateBox('fist', { width: 0.12, height: 0.12, depth: 0.12 }, this.scene),
        elbow,
        new Vector3(0, -0.28, 0),
        charId === 'kaze' ? this.primaryMat : darkHairMat
      );
      if (charId === 'vex') {
        this.addPart(
          `${tag}_blade`,
          MeshBuilder.CreateBox('blade', { width: 0.04, height: 0.28, depth: 0.04 }, this.scene),
          elbow,
          new Vector3(-0.06, -0.24, 0),
          this.accentMat
        );
      }
    };
    buildArm(this.lShoulder, this.lElbow, 'l');
    buildArm(this.rShoulder, this.rElbow, 'r');

    // Legs & Shins / Feet
    const buildLeg = (hip: TransformNode, knee: TransformNode, tag: string) => {
      this.addPart(
        `${tag}_thigh`,
        MeshBuilder.CreateBox('th', { width: 0.16, height: 0.42, depth: 0.16 }, this.scene),
        hip,
        new Vector3(0, -0.21, 0),
        secondaryMat
      );
      this.addPart(
        `${tag}_shin`,
        MeshBuilder.CreateBox('shn', { width: 0.14, height: 0.41, depth: 0.14 }, this.scene),
        knee,
        new Vector3(0, -0.21, 0),
        charId === 'kaze' ? secondaryMat : this.primaryMat
      );
      this.addPart(
        `${tag}_foot`,
        MeshBuilder.CreateBox('ft', { width: 0.24, height: 0.1, depth: 0.14 }, this.scene),
        knee,
        new Vector3(0.05, -0.44, 0),
        darkHairMat
      );
    };
    buildLeg(this.lHip, this.lKnee, 'l');
    buildLeg(this.rHip, this.rKnee, 'r');

    // Active attack smear arc
    this.smearMat = this.makeMat(`p${p}_smear`, def.colors.glow, def.colors.glow);
    this.smearMat.alpha = 0.65;
    this.smearMesh = MeshBuilder.CreateTorus(
      `p${p}_smearArc`,
      { diameter: 1.05, thickness: 0.07, tessellation: 18 },
      this.scene
    );
    this.smearMesh.parent = this.torso;
    this.smearMesh.position = new Vector3(0.65, 0.2, 0);
    this.smearMesh.scaling = new Vector3(1.1, 0.55, 0.4);
    this.smearMesh.material = this.smearMat;
    this.smearMesh.isVisible = false;
    this.meshes.push(this.smearMesh);

    // Rage / Armor / Unblockable aura cylinder
    this.auraMat = this.makeMat(`p${p}_aura`, def.colors.glow, def.colors.glow);
    this.auraMat.alpha = 0.22;
    this.auraMesh = MeshBuilder.CreateCylinder(
      `p${p}_auraCyl`,
      { height: 1.85, diameterTop: 0.65, diameterBottom: 0.95, tessellation: 12 },
      this.scene
    );
    this.auraMesh.parent = this.root;
    this.auraMesh.position = new Vector3(0, 0.95, 0);
    this.auraMesh.material = this.auraMat;
    this.auraMesh.isVisible = false;
    this.meshes.push(this.auraMesh);
  }

  private computeAttackPose(fighter: FighterSnapshot, move: MoveData): PoseAngles {
    const isLow = move.height === 'LOW';
    const isKick = move.id === 'low_shin_kick' || move.id === 'iron_sweep' || move.id === 'spinning_high';
    const isLauncher = move.id === 'df2_launcher' || move.id === 'rising_dragon';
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

    // Rage / Armor / Unblockable aura visibility
    const hasArmor =
      move?.armorFrames &&
      fighter.moveFrame >= move.armorFrames[0] &&
      fighter.moveFrame <= move.armorFrames[1];
    const isUnblockable = move?.height === 'UNBLOCKABLE';

    if (hasArmor) {
      this.auraMesh.isVisible = true;
      this.auraMat.diffuseColor = Color3.FromHexString('#fbbf24');
      this.auraMat.emissiveColor = Color3.FromHexString('#f59e0b');
      this.auraMat.alpha = 0.34;
    } else if (isUnblockable || fighter.rageActive) {
      this.auraMesh.isVisible = true;
      this.auraMat.diffuseColor = Color3.FromHexString('#dc2626');
      this.auraMat.emissiveColor = Color3.FromHexString('#ef4444');
      this.auraMat.alpha = 0.14 + Math.abs(Math.sin(clockSeconds * 7)) * 0.14;
    } else {
      this.auraMesh.isVisible = false;
    }
  }
}
