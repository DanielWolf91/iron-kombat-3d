import '@babylonjs/core/Rendering/outlineRenderer';
import {
  Color3,
  Constants,
  Effect,
  RawTexture,
  ShaderMaterial,
  Texture,
  Vector3
} from '@babylonjs/core';
import type { AbstractMesh, BaseTexture, Scene } from '@babylonjs/core';

/**
 * Cel-shading (anime) material: 3 diffuse bands + stepped rim light,
 * optionally textured (used for toon face plates). Outlines use Babylon's
 * OutlineRenderer (inverted-hull) via applyInkOutline().
 */
const VERT = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 world;
uniform mat4 worldViewProjection;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec2 vUV;
void main(void) {
  vec4 wp = world * vec4(position, 1.0);
  vPosW = wp.xyz;
  vNormalW = normalize(mat3(world) * normal);
  vUV = uv;
  gl_Position = worldViewProjection * vec4(position, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec3 vNormalW;
varying vec3 vPosW;
varying vec2 vUV;
uniform vec3 baseColor;
uniform vec3 shadowColor;
uniform vec3 rimColor;
uniform vec3 lightDir;
uniform vec3 cameraPosition;
uniform float emissive;
uniform float useTex;
uniform sampler2D diffuseSampler;
void main(void) {
  vec3 n = normalize(vNormalW);
  float ndl = dot(n, normalize(lightDir));
  float band = ndl > 0.35 ? 1.0 : (ndl > -0.15 ? 0.62 : 0.30);
  vec3 col = baseColor;
  if (useTex > 0.5) { col = texture2D(diffuseSampler, vUV).rgb; }
  vec3 lit = mix(shadowColor * col, col, smoothstep(0.25, 1.0, band));
  vec3 v = normalize(cameraPosition - vPosW);
  float rim = 1.0 - max(dot(n, v), 0.0);
  float rimStep = smoothstep(0.62, 0.66, rim) * clamp(ndl + 0.6, 0.0, 1.0);
  lit += rimColor * rimStep * 0.55;
  lit += col * emissive;
  gl_FragColor = vec4(lit, 1.0);
}`;

let registered = false;
function registerShaders(): void {
  if (registered) return;
  registered = true;
  Effect.ShadersStore['ikToonVertexShader'] = VERT;
  Effect.ShadersStore['ikToonFragmentShader'] = FRAG;
}

const whiteTexCache = new WeakMap<Scene, RawTexture>();
function whiteTexture(scene: Scene): RawTexture {
  let t = whiteTexCache.get(scene);
  if (!t) {
    t = new RawTexture(
      new Uint8Array([255, 255, 255, 255]),
      1,
      1,
      Constants.TEXTUREFORMAT_RGBA,
      scene,
      false,
      false
    );
    whiteTexCache.set(scene, t);
  }
  return t;
}

/** Global key-light direction (towards the light) used by all toon materials. */
export const TOON_LIGHT_DIR = new Vector3(0.35, 1.0, -0.52).normalize();

export interface ToonOptions {
  color: string;
  shadow?: string;
  rim?: string;
  emissive?: number;
  texture?: BaseTexture | null;
}

const toonMats = new Set<ShaderMaterial>();

export function createToonMaterial(name: string, scene: Scene, opts: ToonOptions): ShaderMaterial {
  registerShaders();
  const mat = new ShaderMaterial(
    name,
    scene,
    { vertex: 'ikToon', fragment: 'ikToon' },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: [
        'world', 'worldViewProjection', 'baseColor', 'shadowColor', 'rimColor',
        'lightDir', 'cameraPosition', 'emissive', 'useTex'
      ],
      samplers: ['diffuseSampler']
    }
  );
  const base = Color3.FromHexString(opts.color);
  mat.setColor3('baseColor', base);
  mat.setColor3('shadowColor', opts.shadow ? Color3.FromHexString(opts.shadow) : new Color3(0.55, 0.5, 0.7));
  mat.setColor3('rimColor', opts.rim ? Color3.FromHexString(opts.rim) : new Color3(1, 0.9, 0.75));
  mat.setVector3('lightDir', TOON_LIGHT_DIR);
  mat.setVector3('cameraPosition', scene.activeCamera ? scene.activeCamera.globalPosition : new Vector3(0, 2, -6));
  mat.setFloat('emissive', opts.emissive ?? 0);
  mat.setFloat('useTex', opts.texture ? 1 : 0);
  mat.setTexture('diffuseSampler', (opts.texture as Texture) ?? whiteTexture(scene));
  mat.backFaceCulling = true;
  toonMats.add(mat);
  mat.onDisposeObservable.add(() => toonMats.delete(mat));
  return mat;
}

export function setToonTexture(mat: ShaderMaterial, tex: BaseTexture | null, scene: Scene): void {
  mat.setFloat('useTex', tex ? 1 : 0);
  mat.setTexture('diffuseSampler', (tex as Texture) ?? whiteTexture(scene));
}

/** Keep `cameraPosition` uniform of every toon material up-to-date. */
export function bindToonCamera(scene: Scene): void {
  scene.onBeforeRenderObservable.add(() => {
    const cam = scene.activeCamera;
    if (!cam) return;
    const p = cam.globalPosition;
    for (const m of toonMats) m.setVector3('cameraPosition', p);
  });
}

export function applyInkOutline(mesh: AbstractMesh, width = 0.022, color = '#08090d'): void {
  mesh.renderOutline = true;
  mesh.outlineWidth = width;
  mesh.outlineColor = Color3.FromHexString(color);
}
