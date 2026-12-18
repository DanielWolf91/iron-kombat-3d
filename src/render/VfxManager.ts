import {
  Color3,
  Color4,
  MeshBuilder,
  ParticleSystem,
  StandardMaterial,
  Vector3
} from '@babylonjs/core';
import type { DynamicTexture, Mesh, Scene } from '@babylonjs/core';
import type { CombatEvent, ProjectileSnapshot } from '../engine/types.ts';
import { createRadialParticleTexture } from './ArenaBuilder.ts';

interface TimedBurst {
  ps: ParticleSystem;
  ttlSeconds: number;
}

export class VfxManager {
  private scene: Scene;
  private tex: DynamicTexture;
  private activeBursts: TimedBurst[] = [];
  private projectileMeshes = new Map<number, { mesh: Mesh; ps: ParticleSystem }>();

  constructor(scene: Scene) {
    this.scene = scene;
    this.tex = createRadialParticleTexture(scene, 'vfxSparkTex');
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

  handleEvents(events: CombatEvent[]): void {
    for (const ev of events) {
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
