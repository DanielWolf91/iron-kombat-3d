import {
  Color3,
  Color4,
  DirectionalLight,
  Engine,
  GlowLayer,
  HemisphericLight,
  Scene,
  ShadowGenerator,
  TargetCamera,
  Vector3
} from '@babylonjs/core';
import { getArenaDef } from '../data/arenas/index.ts';
import type { ArenaId } from '../data/arenas/index.ts';
import type { CombatEvent, FighterAppearance, MatchSnapshot } from '../engine/types.ts';
import { bindToonCamera } from './ToonMaterial.ts';
import { buildArena, disposeArena } from './ArenaBuilder.ts';
import type { ArenaRefs } from './ArenaBuilder.ts';
import { FighterRig } from './FighterRig.ts';
import { HitboxDebugRenderer } from './HitboxDebugRenderer.ts';
import { VfxManager } from './VfxManager.ts';

export class SceneManager {
  private engine: Engine;
  private scene: Scene;
  private camera: TargetCamera;
  private shadowGenerator: ShadowGenerator;
  private arena: ArenaRefs;
  private activeArenaId: ArenaId = 'sky_tournament';
  private baseHemiIntensity = 0.96;
  private baseKeyIntensity = 1.55;
  private p1Rig: FighterRig;
  private p2Rig: FighterRig;
  private vfx: VfxManager;
  private debugBoxes: HitboxDebugRenderer;
  private hemiLight: HemisphericLight;
  private keyLight: DirectionalLight;

  private clockSeconds = 0;
  private shakeFrames = 0;
  private shakeIntensity = 0;
  private camZoomBoost = 0;
  private throwCamFrames = 0;
  private throwCamAttacker: 1 | 2 | null = null;
  private throwCamPhase: 'GRAB' | 'EXECUTE' = 'GRAB';
  private wallFlashTimer = 0;
  private camPos = new Vector3(0, 2.05, -6.4);
  private camTarget = new Vector3(0, 1.15, 0);

  constructor(canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, {
      preserveDrawingBuffer: true,
      stencil: true,
      antialias: true
    });

    this.scene = new Scene(this.engine);
    this.scene.fogMode = Scene.FOGMODE_EXP2;

    this.camera = new TargetCamera('fightCam', this.camPos.clone(), this.scene);
    this.camera.fov = 0.72;
    this.camera.minZ = 0.1;
    this.camera.setTarget(this.camTarget.clone());

    this.hemiLight = new HemisphericLight('hemiLight', new Vector3(0, 1, 0), this.scene);
    this.keyLight = new DirectionalLight('keyLight', new Vector3(-0.35, -1, 0.52), this.scene);
    this.keyLight.position = new Vector3(4, 10, -5);

    this.shadowGenerator = new ShadowGenerator(1024, this.keyLight);
    this.shadowGenerator.useBlurExponentialShadowMap = true;
    this.shadowGenerator.blurKernel = 12;

    const glow = new GlowLayer('glowLayer', this.scene, {
      mainTextureFixedSize: 256,
      blurKernelSize: 32
    });
    glow.intensity = 0.55;

    bindToonCamera(this.scene);
    this.arena = buildArena(this.activeArenaId, this.scene, this.shadowGenerator);
    this.applyArenaLighting(this.activeArenaId);
    this.p1Rig = new FighterRig(1, 'kaze', this.scene, this.shadowGenerator);
    this.p2Rig = new FighterRig(2, 'vex', this.scene, this.shadowGenerator);
    this.vfx = new VfxManager(this.scene);
    this.debugBoxes = new HitboxDebugRenderer(this.scene);

    window.addEventListener('resize', this.handleResize);
  }

  private applyArenaLighting(arenaId: ArenaId): void {
    const def = getArenaDef(arenaId);
    this.scene.clearColor = Color4.FromHexString(`${def.palette.sky}ff`);
    this.scene.fogColor = Color3.FromHexString(def.palette.fog);
    if (arenaId === 'sky_tournament') {
      this.scene.fogDensity = 0.012;
      this.baseHemiIntensity = 1.05;
      this.baseKeyIntensity = 1.6;
      this.hemiLight.diffuse = Color3.FromHexString('#ffffff');
      this.hemiLight.groundColor = Color3.FromHexString('#7db9e8');
      this.keyLight.diffuse = Color3.FromHexString('#fff6e0');
    } else if (arenaId === 'cyber_dojo') {
      this.scene.fogDensity = 0.024;
      this.baseHemiIntensity = 0.78;
      this.baseKeyIntensity = 1.35;
      this.hemiLight.diffuse = Color3.FromHexString('#a8e4ff');
      this.hemiLight.groundColor = Color3.FromHexString('#1e1438');
      this.keyLight.diffuse = Color3.FromHexString('#d6f2ff');
    } else if (arenaId === 'sello_office') {
      this.scene.fogDensity = 0.016;
      this.baseHemiIntensity = 0.98;
      this.baseKeyIntensity = 1.5;
      this.hemiLight.diffuse = Color3.FromHexString('#e8f4ff');
      this.hemiLight.groundColor = Color3.FromHexString('#1e2a4a');
      this.keyLight.diffuse = Color3.FromHexString('#ffffff');
    } else {
      this.scene.fogDensity = 0.022;
      this.baseHemiIntensity = 0.88;
      this.baseKeyIntensity = 1.45;
      this.hemiLight.diffuse = Color3.FromHexString('#dce2f5');
      this.hemiLight.groundColor = Color3.FromHexString('#2d1822');
      this.keyLight.diffuse = Color3.FromHexString('#ffe6c9');
    }
    this.hemiLight.intensity = this.baseHemiIntensity;
    this.keyLight.intensity = this.baseKeyIntensity;
  }

  setArena(arenaId: ArenaId): void {
    if (arenaId === this.activeArenaId) return;
    this.activeArenaId = arenaId;
    disposeArena(this.arena);
    this.arena = buildArena(arenaId, this.scene, this.shadowGenerator);
    this.applyArenaLighting(arenaId);
  }

  getArenaId(): ArenaId {
    return this.activeArenaId;
  }

  private handleResize = (): void => {
    this.engine.resize();
  };

  processEvents(events: CombatEvent[]): void {
    this.vfx.handleEvents(events);
    for (const ev of events) {
      if (ev.type === 'HIT') {
        this.shakeFrames = ev.heavy ? 8 : 4;
        this.shakeIntensity = ev.heavy ? 0.14 : 0.055;
      } else if (ev.type === 'COUNTER_HIT') {
        this.shakeFrames = 10;
        this.shakeIntensity = 0.18;
        this.camZoomBoost = 0.85;
      } else if (ev.type === 'PARRY') {
        this.shakeFrames = 7;
        this.shakeIntensity = 0.12;
        this.camZoomBoost = 0.65;
      } else if (ev.type === 'COMBO_BREAKER') {
        this.shakeFrames = 12;
        this.shakeIntensity = 0.22;
        this.camZoomBoost = 0.9;
      } else if (ev.type === 'WALL_SPLAT') {
        this.shakeFrames = 10;
        this.shakeIntensity = 0.2;
        this.wallFlashTimer = 0.3;
        this.camZoomBoost = 0.7;
      } else if (ev.type === 'STAGE_BREAK') {
        this.shakeFrames = 18;
        this.shakeIntensity = 0.3;
        this.wallFlashTimer = 0.55;
        this.camZoomBoost = 1.25;
        const order: ArenaId[] = ['sky_tournament', 'sello_office', 'cyber_dojo', 'crimson_sanctum'];
        const nextIdx = (order.indexOf(this.activeArenaId) + 1) % order.length;
        this.setArena(order[nextIdx]);
      } else if (ev.type === 'KNOCKDOWN') {
        this.shakeFrames = 6;
        this.shakeIntensity = 0.11;
      } else if (ev.type === 'THROW_CONNECT') {
        this.throwCamFrames = 32;
        this.throwCamAttacker = ev.attackerId;
        this.throwCamPhase = 'GRAB';
        this.shakeFrames = 6;
        this.shakeIntensity = 0.09;
      } else if (ev.type === 'THROW_EXECUTE') {
        this.throwCamFrames = 52;
        this.throwCamAttacker = ev.attackerId;
        this.throwCamPhase = 'EXECUTE';
        this.shakeFrames = 14;
        this.shakeIntensity = 0.24;
        this.camZoomBoost = 1.2;
      } else if (ev.type === 'THROW_TECH') {
        this.throwCamFrames = 0;
        this.throwCamAttacker = null;
        this.shakeFrames = 8;
        this.shakeIntensity = 0.14;
      } else if (ev.type === 'FINISHER_IMPACT') {
        this.shakeFrames = 18;
        this.shakeIntensity = 0.3;
        this.camZoomBoost = 1.45;
      }
    }
  }

  renderFrame(dt: number, snapshot: MatchSnapshot, inMenuPreview: boolean): void {
    const frozen = snapshot.hitstopFrames > 0 || snapshot.superFreezeFrames > 0;
    if (!frozen) {
      this.clockSeconds += dt;
    }

    // Flicker corner brazier lights
    for (let i = 0; i < this.arena.brazierLights.length; i++) {
      const flicker = 1.45 + Math.sin(this.clockSeconds * 19 + i * 2.1) * 0.25;
      this.arena.brazierLights[i].intensity = flicker;
    }

    // Wall boundary pulse on Wall Splat
    if (this.wallFlashTimer > 0) {
      this.wallFlashTimer = Math.max(0, this.wallFlashTimer - dt);
      this.arena.wallFlashMat.alpha = 0.28 + this.wallFlashTimer * 1.4;
    } else {
      this.arena.wallFlashMat.alpha = 0.24;
    }

    // Super freeze / Finisher / Throw close-up dramatic lighting dim
    if (snapshot.superFreezeFrames > 0 || snapshot.phase === 'FINISHER_WINDOW') {
      this.hemiLight.intensity = this.baseHemiIntensity * 0.4;
      this.keyLight.intensity = this.baseKeyIntensity * 0.65;
    } else if (this.throwCamFrames > 0) {
      this.hemiLight.intensity = this.baseHemiIntensity * 0.62;
      this.keyLight.intensity = this.baseKeyIntensity * 1.15;
    } else {
      this.hemiLight.intensity = this.baseHemiIntensity;
      this.keyLight.intensity = this.baseKeyIntensity;
    }

    this.p1Rig.updateFromSnapshot(snapshot.p1, this.clockSeconds, dt);
    this.p2Rig.updateFromSnapshot(snapshot.p2, this.clockSeconds, dt);
    this.vfx.update(dt, snapshot.projectiles, frozen);
    this.debugBoxes.update(snapshot);

    this.updateCamera(dt, snapshot, inMenuPreview);
    this.scene.render();
  }

  private updateCamera(dt: number, snapshot: MatchSnapshot, inMenuPreview: boolean): void {
    const midX = (snapshot.p1.x + snapshot.p2.x) * 0.5;
    const midZ = (snapshot.p1.z + snapshot.p2.z) * 0.5;
    const dist = Math.abs(snapshot.p1.x - snapshot.p2.x);

    let desiredPos: Vector3;
    let desiredTarget: Vector3;
    let desiredFov = 0.72;

    if (inMenuPreview) {
      const orbit = Math.sin(this.clockSeconds * 0.35) * 1.1;
      desiredPos = new Vector3(orbit, 2.2, -6.2);
      desiredTarget = new Vector3(0, 1.25, 0);
    } else if (snapshot.superFreezeFrames > 0 && snapshot.superFreezeAttacker) {
      const atk = snapshot.superFreezeAttacker === 1 ? snapshot.p1 : snapshot.p2;
      desiredPos = new Vector3(atk.x + atk.facing * 1.4, 1.65, atk.z - 3.3);
      desiredTarget = new Vector3(atk.x, 1.2, atk.z);
      desiredFov = 0.6;
    } else if (this.throwCamFrames > 0 && this.throwCamAttacker) {
      this.throwCamFrames = Math.max(0, this.throwCamFrames - 1);
      const atk = this.throwCamAttacker === 1 ? snapshot.p1 : snapshot.p2;
      const def = this.throwCamAttacker === 1 ? snapshot.p2 : snapshot.p1;
      if (this.throwCamPhase === 'GRAB') {
        // Tight dramatic clinch close-up framing both grappled fighters!
        const cx = (atk.x + def.x) * 0.5;
        desiredPos = new Vector3(cx + atk.facing * 0.65, 1.48, atk.z - 3.1);
        desiredTarget = new Vector3(cx, 1.22 + def.y * 0.45, atk.z);
        desiredFov = 0.56;
      } else {
        // Cinematic toss follow-cam: tracks from thrower across to the flying defender!
        const followT = 1 - Math.min(1, this.throwCamFrames / 52);
        const tx = atk.x + (def.x - atk.x) * Math.min(1, 0.25 + followT * 0.9);
        const ty = 1.12 + def.y * 0.65;
        const panZ = -3.4 - followT * 2.1;
        desiredPos = new Vector3(tx + atk.facing * (0.8 - followT * 0.6), 1.38 + def.y * 0.3, atk.z + panZ);
        desiredTarget = new Vector3(tx, ty, def.z);
        desiredFov = 0.58 + followT * 0.14;
      }
      if (this.throwCamFrames === 0) this.throwCamAttacker = null;
    } else {
      this.camZoomBoost = Math.max(0, this.camZoomBoost - dt * 2.8);
      const zoomZ = -5.2 - Math.min(3.0, dist * 0.52) + this.camZoomBoost;
      const zTiltOffset = (snapshot.p1.z - snapshot.p2.z) * 0.38;
      desiredPos = new Vector3(midX + zTiltOffset, 1.98 + Math.min(0.45, dist * 0.05) - this.camZoomBoost * 0.18, zoomZ + midZ * 0.4);
      desiredTarget = new Vector3(midX, 1.12, midZ);
    }

    const smooth = Math.min(1, dt * (this.throwCamFrames > 0 ? 14 : 10));
    this.camPos = Vector3.Lerp(this.camPos, desiredPos, smooth);
    this.camTarget = Vector3.Lerp(this.camTarget, desiredTarget, smooth);
    this.camera.fov = this.camera.fov + (desiredFov - this.camera.fov) * Math.min(1, dt * 11);

    const shakeOffset = new Vector3(0, 0, 0);
    if (this.shakeFrames > 0) {
      const decay = this.shakeFrames / 10;
      shakeOffset.x = (Math.random() * 2 - 1) * this.shakeIntensity * decay;
      shakeOffset.y = (Math.random() * 2 - 1) * this.shakeIntensity * decay;
      this.shakeFrames--;
    }

    this.camera.position.copyFrom(this.camPos).addInPlace(shakeOffset);
    this.camera.setTarget(this.camTarget.clone().addInPlace(shakeOffset.scale(0.4)));
  }

  setAppearances(p1: FighterAppearance | null, p2: FighterAppearance | null): void {
    this.p1Rig.setAppearance(p1);
    this.p2Rig.setAppearance(p2);
  }

  previewCatalogAnim(animId: string): void {
    this.p1Rig.playCatalogPreview(animId);
  }

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.scene.dispose();
    this.engine.dispose();
  }
}
