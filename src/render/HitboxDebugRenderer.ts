import { Color3, MeshBuilder, StandardMaterial } from '@babylonjs/core';
import type { Mesh, Scene } from '@babylonjs/core';
import type { Box3D, MatchSnapshot } from '../engine/types.ts';

export class HitboxDebugRenderer {
  private p1Push: Mesh;
  private p2Push: Mesh;
  private p1Hurt: Mesh;
  private p2Hurt: Mesh;
  private p1Hit: Mesh;
  private p2Hit: Mesh;
  private projBoxes: Mesh[] = [];
  private projMat: StandardMaterial;
  private scene: Scene;

  constructor(scene: Scene) {
    this.scene = scene;
    const pushMat = this.makeDebugMat('debugPushMat', '#facc15', 0.22);
    const hurtMat = this.makeDebugMat('debugHurtMat', '#38bdf8', 0.25);
    const hitMat = this.makeDebugMat('debugHitMat', '#ef4444', 0.42);
    this.projMat = this.makeDebugMat('debugProjMat', '#f97316', 0.42);

    this.p1Push = this.createUnitBox('p1PushDebug', pushMat);
    this.p2Push = this.createUnitBox('p2PushDebug', pushMat);
    this.p1Hurt = this.createUnitBox('p1HurtDebug', hurtMat);
    this.p2Hurt = this.createUnitBox('p2HurtDebug', hurtMat);
    this.p1Hit = this.createUnitBox('p1HitDebug', hitMat);
    this.p2Hit = this.createUnitBox('p2HitDebug', hitMat);
  }

  private makeDebugMat(name: string, hex: string, alpha: number): StandardMaterial {
    const mat = new StandardMaterial(name, this.scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    mat.emissiveColor = Color3.FromHexString(hex);
    mat.alpha = alpha;
    mat.backFaceCulling = false;
    return mat;
  }

  private createUnitBox(name: string, mat: StandardMaterial): Mesh {
    const mesh = MeshBuilder.CreateBox(name, { size: 1 }, this.scene);
    mesh.material = mat;
    mesh.isVisible = false;
    return mesh;
  }

  private syncBox(mesh: Mesh, box: Box3D | null, visible: boolean): void {
    if (!visible || !box) {
      mesh.isVisible = false;
      return;
    }
    mesh.isVisible = true;
    const w = Math.max(0.02, box.maxX - box.minX);
    const h = Math.max(0.02, box.maxY - box.minY);
    const d = Math.max(0.02, box.maxZ - box.minZ);
    mesh.scaling.set(w, h, d);
    mesh.position.set(
      (box.minX + box.maxX) * 0.5,
      (box.minY + box.maxY) * 0.5,
      (box.minZ + box.maxZ) * 0.5
    );
  }

  update(snapshot: MatchSnapshot): void {
    const visible = snapshot.training.enabled && snapshot.training.showHitboxes;

    this.syncBox(this.p1Push, snapshot.p1.pushbox, visible);
    this.syncBox(this.p2Push, snapshot.p2.pushbox, visible);
    this.syncBox(this.p1Hurt, snapshot.p1.hurtbox, visible);
    this.syncBox(this.p2Hurt, snapshot.p2.hurtbox, visible);
    this.syncBox(this.p1Hit, snapshot.p1.activeHitbox, visible);
    this.syncBox(this.p2Hit, snapshot.p2.activeHitbox, visible);

    if (!visible) {
      for (const m of this.projBoxes) m.isVisible = false;
      return;
    }

    while (this.projBoxes.length < snapshot.projectiles.length) {
      this.projBoxes.push(this.createUnitBox(`projDebug_${this.projBoxes.length}`, this.projMat));
    }
    for (let i = 0; i < this.projBoxes.length; i++) {
      const proj = snapshot.projectiles[i];
      this.syncBox(this.projBoxes[i], proj ? proj.box : null, Boolean(proj));
    }
  }
}
