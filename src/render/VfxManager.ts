import {
  Color3,
  Color4,
  DynamicTexture,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  StandardMaterial,
  Vector3
} from '@babylonjs/core';
import type { Scene } from '@babylonjs/core';
import type { CombatEvent, ProjectileSnapshot } from '../engine/types.ts';
import { createRadialParticleTexture } from './ArenaBuilder.ts';

interface TimedBurst {
  ps: ParticleSystem;
  ttlSeconds: number;
}

interface Popup {
  mesh: Mesh;
  ttl: number;
  max: number;
  base: number;
}

function makeStarTexture(scene: Scene, kind: 'star' | 'hex', c1: string, c2: string): DynamicTexture {
  const S = 256;
  const tex = new DynamicTexture(`popup_${kind}_${c1}`, { width: S, height: S }, scene, true);
  const g = tex.getContext() as CanvasRenderingContext2D;
  g.clearRect(0, 0, S, S);
  g.lineJoin = 'round';
  if (kind === 'star') {
    const pts = 12;
    const poly = (r1: number, r2: number) => {
      g.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const a = (i / (pts * 2)) * Math.PI * 2;
        const r = i % 2 === 0 ? r1 : r2;
        g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
      }
      g.closePath();
    };
    poly(122, 44); g.fillStyle = '#08090d'; g.fill();
    poly(112, 48); g.fillStyle = c2; g.fill();
    poly(72, 36); g.fillStyle = c1; g.fill();
    g.beginPath(); g.arc(S / 2, S / 2, 20, 0, Math.PI * 2); g.fillStyle = '#ffffff'; g.fill();
  } else {
    const hex = (r: number) => {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r);
      }
      g.closePath();
    };
    hex(116); g.lineWidth = 26; g.strokeStyle = '#08090d'; g.stroke();
    hex(116); g.lineWidth = 14; g.strokeStyle = c1; g.stroke();
    hex(84); g.lineWidth = 6; g.strokeStyle = c2; g.stroke();
  }
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

export class VfxManager {
  private popups: Popup[] = [];
  private starMat: StandardMaterial;
  private starHeavyMat: StandardMaterial;
  private hexMat: StandardMaterial;

  private scene: Scene;
  private tex: DynamicTexture;
  private activeBursts: TimedBurst[] = [];
  private projectileMeshes = new Map<number, { mesh: Mesh; ps: ParticleSystem }>();

  constructor(scene: Scene) {
    this.scene = scene;
    this.tex = createRadialParticleTexture(scene, 'vfxSparkTex');
    const mk = (name: string, t: DynamicTexture) => {
      const m = new StandardMaterial(name, scene);
      m.diffuseTexture = t;
      m.emissiveTexture = t;
      m.opacityTexture = t;
      m.disableLighting = true;
      m.backFaceCulling = false;
      return m;
    };
    this.starMat = mk('starMat', makeStarTexture(scene, 'star', '#fff27a', '#ff9a1f'));
    this.starHeavyMat = mk('starHeavyMat', makeStarTexture(scene, 'star', '#ffffff', '#ff3b30'));
    this.hexMat = mk('hexMat', makeStarTexture(scene, 'hex', '#7dd3fc', '#ffffff'));
  }

  private spawnBurst(opts: {
    pos: Vector3;
    count: number;
    c1: Color4;
    c2: Color4;
    minSize: number;
    maxSize: number;
    power: number;
    life: number;
    gravityY: number;
  }): void {
    const ps = new ParticleSystem(`vfx_${Date.now()}_${Math.random()}`, opts.count, this.scene);
    ps.particleTexture = this.tex;
    ps.emitter = opts.pos.clone();
    ps.minEmitBox = new Vector3(-0.08, -0.08, -0.08);
    ps.maxEmitBox = new Vector3(0.08, 0.08, 0.08);
    ps.color1 = opts.c1;
    ps.color2 = opts.c2;
    ps.colorDead = new Color4(0, 0, 0, 0);
    ps.minSize = opts.minSize;
    ps.maxSize = opts.maxSize;
    ps.minLifeTime = opts.life * 0.6;
    ps.maxLifeTime = opts.life;
    ps.emitRate = opts.count * 30;
    ps.manualEmitCount = opts.count;
    ps.direction1 = new Vector3(-1, -0.5, -0.8);
    ps.direction2 = new Vector3(1, 1.3, 0.8);
    ps.minEmitPower = opts.power * 0.6;
    ps.maxEmitPower = opts.power;
    ps.gravity = new Vector3(0, opts.gravityY, 0);
    ps.start();

    this.activeBursts.push({ ps, ttlSeconds: opts.life + 0.25 });
  }

  private popup(pos: Vector3, mat: StandardMaterial, size: number, life: number): void {
    const mesh = MeshBuilder.CreatePlane('popup', { size: 1 }, this.scene);
    mesh.material = mat;
    mesh.position.copyFrom(pos);
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.renderingGroupId = 1;
    mesh.isPickable = false;
    mesh.rotation.z = Math.random() * Math.PI;
    mesh.scaling.setAll(size * 0.3);
    this.popups.push({ mesh, ttl: life, max: life, base: size });
  }

  private comicWord(pos: Vector3, text: string, fill: string, stroke: string, size = 1.45, life = 0.55): void {
    const tex = new DynamicTexture(`cw_${text}_${Date.now()}`, { width: 256, height: 128 }, this.scene, true);
    const g = tex.getContext() as CanvasRenderingContext2D;
    g.clearRect(0, 0, 256, 128);
    g.save();
    g.translate(128, 66);
    g.rotate((Math.random() - 0.5) * 0.18);
    g.font = 'italic 900 58px "Chakra Petch", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 14;
    g.strokeStyle = stroke;
    g.strokeText(text, 0, 0);
    g.fillStyle = fill;
    g.fillText(text, 0, 0);
    g.restore();
    tex.hasAlpha = true;
    tex.update();

    const mat = new StandardMaterial(`cwMat_${text}`, this.scene);
    mat.diffuseTexture = tex;
    mat.emissiveTexture = tex;
    mat.opacityTexture = tex;
    mat.disableLighting = true;
    mat.backFaceCulling = false;

    const mesh = MeshBuilder.CreatePlane('comicWord', { width: 2.0, height: 1.0 }, this.scene);
    mesh.material = mat;
    mesh.position.copyFrom(pos).addInPlace(new Vector3(0, 0.35, -0.45));
    mesh.billboardMode = Mesh.BILLBOARDMODE_ALL;
    mesh.renderingGroupId = 2;
    mesh.isPickable = false;
    mesh.scaling.setAll(size * 0.45);
    this.popups.push({ mesh, ttl: life, max: life, base: size });
  }

  handleEvents(events: CombatEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'HIT') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), ev.heavy ? this.starHeavyMat : this.starMat, ev.heavy ? 1.5 : 0.95, 0.2);
        if (ev.heavy) this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'BAM!', '#fde047', '#08090d', 1.25, 0.4);
      } else if (ev.type === 'COUNTER_HIT') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.starHeavyMat, 1.9, 0.26);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'CRIT!', '#ff6b4a', '#08090d', 1.6, 0.55);
      } else if (ev.type === 'PARRY') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.hexMat, 1.85, 0.3);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'PARRY!', '#2fb3f7', '#08090d', 1.55, 0.58);
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 34,
          c1: new Color4(0.2, 0.85, 1.0, 1),
          c2: new Color4(1.0, 1.0, 1.0, 1),
          minSize: 0.12,
          maxSize: 0.28,
          power: 5.5,
          life: 0.32,
          gravityY: 0
        });
      } else if (ev.type === 'COMBO_BREAKER') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.hexMat, 2.3, 0.38);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'BREAK!', '#22d99c', '#08090d', 1.8, 0.65);
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 48,
          c1: new Color4(0.13, 0.85, 0.61, 1),
          c2: new Color4(0.18, 0.7, 0.97, 1),
          minSize: 0.14,
          maxSize: 0.34,
          power: 6.5,
          life: 0.45,
          gravityY: -1
        });
      } else if (ev.type === 'STAGE_BREAK') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.starHeavyMat, 2.8, 0.45);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'CRASH!', '#eca114', '#08090d', 2.0, 0.75);
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 68,
          c1: new Color4(0.18, 0.7, 0.97, 1),
          c2: new Color4(0.95, 0.65, 0.1, 1),
          minSize: 0.15,
          maxSize: 0.42,
          power: 7.2,
          life: 0.6,
          gravityY: -6
        });
      } else if (ev.type === 'FINISHER_IMPACT') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.starHeavyMat, 3.0, 0.45);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'K.O.!', '#ff3b30', '#08090d', 2.2, 0.85);
      } else if (ev.type === 'THROW_CONNECT') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.hexMat, 1.75, 0.28);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'GRAB!', '#eca114', '#08090d', 1.45, 0.48);
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 26,
          c1: new Color4(0.95, 0.65, 0.1, 1),
          c2: new Color4(1.0, 1.0, 1.0, 0.9),
          minSize: 0.1,
          maxSize: 0.24,
          power: 4.0,
          life: 0.28,
          gravityY: 0
        });
      } else if (ev.type === 'THROW_EXECUTE') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.starHeavyMat, 2.35, 0.38);
        this.comicWord(new Vector3(ev.x, ev.y, ev.z), 'THROW!', '#2fb3f7', '#08090d', 1.85, 0.65);
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 54,
          c1: new Color4(0.18, 0.7, 0.97, 1),
          c2: new Color4(0.95, 0.65, 0.1, 1),
          minSize: 0.14,
          maxSize: 0.38,
          power: 6.8,
          life: 0.45,
          gravityY: -2.5
        });
      } else if (ev.type === 'BLOCK' || ev.type === 'THROW_TECH') {
        this.popup(new Vector3(ev.x, ev.y, ev.z - 0.3), this.hexMat, 1.3, 0.24);
      }
      if (ev.type === 'HIT') {
        const scale = ev.heavy ? 1.45 : 1.0;
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: ev.heavy ? 36 : 20,
          c1: new Color4(1.0, 0.82, 0.2, 1),
          c2: new Color4(0.95, 0.18, 0.08, 1),
          minSize: 0.08 * scale,
          maxSize: 0.24 * scale,
          power: 4.5 * scale,
          life: 0.3,
          gravityY: -5.5
        });
      } else if (ev.type === 'BLOCK') {
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 22,
          c1: new Color4(0.55, 0.9, 1.0, 1),
          c2: new Color4(0.95, 0.98, 1.0, 0.95),
          minSize: 0.1,
          maxSize: 0.22,
          power: 3.2,
          life: 0.22,
          gravityY: 0
        });
      } else if (ev.type === 'COUNTER_HIT') {
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 42,
          c1: new Color4(1, 0.95, 0.4, 1),
          c2: new Color4(1, 0.3, 0.1, 1),
          minSize: 0.14,
          maxSize: 0.36,
          power: 6.2,
          life: 0.38,
          gravityY: -2
        });
      } else if (ev.type === 'WALL_SPLAT') {
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 34,
          c1: new Color4(0.9, 0.2, 0.2, 1),
          c2: new Color4(0.55, 0.55, 0.6, 0.9),
          minSize: 0.12,
          maxSize: 0.3,
          power: 4.0,
          life: 0.42,
          gravityY: -6
        });
      } else if (ev.type === 'KNOCKDOWN') {
        this.spawnBurst({
          pos: new Vector3(ev.x, 0.08, ev.z),
          count: 24,
          c1: new Color4(0.65, 0.65, 0.72, 0.8),
          c2: new Color4(0.35, 0.35, 0.4, 0.4),
          minSize: 0.12,
          maxSize: 0.28,
          power: 2.5,
          life: 0.35,
          gravityY: -2
        });
      } else if (ev.type === 'THROW_TECH') {
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 26,
          c1: new Color4(0.85, 0.95, 1.0, 1),
          c2: new Color4(0.4, 0.8, 1.0, 1),
          minSize: 0.12,
          maxSize: 0.26,
          power: 4.4,
          life: 0.28,
          gravityY: 0
        });
      } else if (ev.type === 'FINISHER_IMPACT') {
        this.spawnBurst({
          pos: new Vector3(ev.x, ev.y, ev.z),
          count: 70,
          c1: new Color4(1.0, 0.15, 0.1, 1),
          c2: new Color4(1.0, 0.7, 0.15, 1),
          minSize: 0.16,
          maxSize: 0.45,
          power: 7.5,
          life: 0.65,
          gravityY: -4.5
        });
      }
    }
  }

  update(dt: number, projectiles: ProjectileSnapshot[], frozenByHitstop: boolean): void {
    // Anime starbursts / hex shields: frozen during hitstop, pop-in then shrink out
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      if (!frozenByHitstop) p.ttl -= dt;
      const t = Math.max(0, p.ttl / p.max);
      const k = t > 0.6 ? 0.3 + (1 - t) / 0.4 * 0.7 * 0.9 + 0.3 * (1 - t) : t / 0.6;
      p.mesh.scaling.setAll(p.base * Math.max(0.05, k));
      if (p.ttl <= 0) {
        p.mesh.dispose();
        this.popups.splice(i, 1);
      }
    }

    // Freeze active particles during hitstop/superFreeze for exact frame lock!
    const speed = frozenByHitstop ? 0 : 0.016;
    for (let i = this.activeBursts.length - 1; i >= 0; i--) {
      const burst = this.activeBursts[i];
      burst.ps.updateSpeed = speed;
      if (!frozenByHitstop) {
        burst.ttlSeconds -= dt;
      }
      if (burst.ttlSeconds <= 0) {
        burst.ps.stop();
        burst.ps.dispose();
        this.activeBursts.splice(i, 1);
      }
    }

    // Sync 3D projectile meshes
    const activeIds = new Set(projectiles.map((p) => p.id));
    for (const [id, entry] of this.projectileMeshes.entries()) {
      if (!activeIds.has(id)) {
        entry.ps.stop();
        entry.ps.dispose();
        entry.mesh.dispose();
        this.projectileMeshes.delete(id);
      }
    }

    for (const proj of projectiles) {
      let entry = this.projectileMeshes.get(proj.id);
      if (!entry) {
        const mesh = MeshBuilder.CreateCylinder(
          `proj_${proj.id}`,
          { height: 0.65, diameterTop: 0.02, diameterBottom: 0.22, tessellation: 6 },
          this.scene
        );
        mesh.rotation.z = proj.vx >= 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        const mat = new StandardMaterial(`projMat_${proj.id}`, this.scene);
        mat.diffuseColor = Color3.FromHexString(proj.color);
        mat.emissiveColor = Color3.FromHexString(proj.color);
        mesh.material = mat;

        const ps = new ParticleSystem(`projTrail_${proj.id}`, 24, this.scene);
        ps.particleTexture = this.tex;
        ps.emitter = mesh;
        ps.color1 = new Color4(1, 0.75, 0.15, 1);
        ps.color2 = new Color4(1, 0.25, 0.05, 0.8);
        ps.colorDead = new Color4(0, 0, 0, 0);
        ps.minSize = 0.08;
        ps.maxSize = 0.18;
        ps.minLifeTime = 0.12;
        ps.maxLifeTime = 0.25;
        ps.emitRate = 45;
        ps.start();

        entry = { mesh, ps };
        this.projectileMeshes.set(proj.id, entry);
      }
      entry.mesh.position.set(proj.x, proj.y, proj.z);
      entry.mesh.rotation.x += frozenByHitstop ? 0 : dt * 16;
      entry.ps.updateSpeed = speed;
    }
  }
}
