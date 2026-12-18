import '@babylonjs/core/Rendering/outlineRenderer';
import {
  Color3,
  Constants,
  Effect,
  MaterialPluginBase,
  PBRMaterial,
  RawTexture,
  ShaderMaterial,
  StandardMaterial,
  Texture,
  Vector3
} from '@babylonjs/core';
import type { AbstractMesh, BaseTexture, MaterialDefines, Scene } from '@babylonjs/core';

/**
 * Cel-shading (anime) ShaderMaterial for arena/static props + MaterialPluginBase
 * ToonCelPlugin for rigged StandardMaterials (supports full hardware skinning + outlines).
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

/**
 * StandardMaterial plugin that applies 3-band Dragon Ball / FighterZ cel-shading
 * + dark-ink-preserving Fresnel rim light while preserving bone skinning & OutlineRenderer.
 */
export class ToonCelPlugin extends MaterialPluginBase {
  private _enabled = true;

  constructor(material: StandardMaterial) {
    super(material, 'ToonCel', 200, { TOON_CEL: false });
    this._enable(true);
  }

  getClassName(): string {
    return 'ToonCelPlugin';
  }

  prepareDefines(defines: MaterialDefines): void {
    defines['TOON_CEL'] = this._enabled;
  }

  getCustomCode(shaderType: string) {
    if (shaderType !== 'fragment') return null;
    return {
      CUSTOM_FRAGMENT_BEFORE_FOG: `#ifdef TOON_CEL
        vec3 ikBaseCol = baseColor.rgb * diffuseColor;
        float ikDot = dot(normalize(normalW), normalize(vec3(0.32, 0.86, -0.48)));
        float ikBand = ikDot > 0.34 ? 1.06 : (ikDot > -0.06 ? 0.72 : 0.42);
        vec3 ikShadowTint = mix(vec3(0.70, 0.66, 0.90), vec3(1.02, 1.0, 0.98), smoothstep(0.45, 1.0, ikBand));
        float ikInkMask = smoothstep(0.11, 0.24, max(ikBaseCol.r, max(ikBaseCol.g, ikBaseCol.b)));
        float ikRim = smoothstep(0.58, 0.63, 1.0 - max(dot(normalize(normalW), viewDirectionW), 0.0)) * clamp(ikDot + 0.65, 0.0, 1.0);
        float ikSpec = smoothstep(0.86, 0.89, max(dot(normalize(normalW), normalize(vec3(0.32, 0.86, -0.48) + viewDirectionW)), 0.0));
        color.rgb = ikBaseCol * ikBand * ikShadowTint + vec3(1.0, 0.92, 0.78) * (ikRim * 0.52 + ikSpec * 0.18) * ikInkMask;
      #endif`
    };
  }
}

export interface ConvertedToonResult {
  faceMat: StandardMaterial | null;
  materials: StandardMaterial[];
}

/** Converts imported glTF PBRMaterials into cel-shaded StandardMaterials + ink outlines. */
export function convertGlbMaterialsToToon(
  meshes: AbstractMesh[],
  scene: Scene,
  outlineWidth = 0.010
): ConvertedToonResult {
  const matCache = new Map<string, StandardMaterial>();
  let faceMat: StandardMaterial | null = null;
  const materials: StandardMaterial[] = [];

  for (const mesh of meshes) {
    if (!mesh.material || mesh.getTotalVertices() === 0) continue;
    const orig = mesh.material;
    const origNameLower = orig.name.toLowerCase();
    const isFacialOverlay =
      origNameLower.includes('eyeline') ||
      origNameLower.includes('eyelash') ||
      origNameLower.includes('eyebrow') ||
      origNameLower.includes('facebrow') ||
      origNameLower.includes('eyehighlight') ||
      origNameLower.includes('eyeiris') ||
      origNameLower.includes('eyewhite') ||
      origNameLower.includes('eyeextra') ||
      origNameLower.includes('facemouth');
    const isHair = origNameLower.includes('hair');

    let std = matCache.get(orig.uniqueId.toString());
    if (!std) {
      if (orig instanceof StandardMaterial) {
        std = orig;
        if (!std.pluginManager?.getPlugin('ToonCel')) {
          new ToonCelPlugin(std).markAllDefinesAsDirty();
        }
      } else {
        std = new StandardMaterial(`${orig.name}_toon`, scene);
        if (orig instanceof PBRMaterial) {
          std.diffuseTexture = orig.albedoTexture;
          std.diffuseColor = orig.albedoColor ? orig.albedoColor.clone() : Color3.White();
          if (orig.opacityTexture) std.opacityTexture = orig.opacityTexture;
          if (orig.alphaCutOff > 0 && std.diffuseTexture) {
            std.diffuseTexture.hasAlpha = true;
            std.useAlphaFromDiffuseTexture = true;
            std.alphaCutOff = orig.alphaCutOff;
          } else if (
            isFacialOverlay ||
            orig.transparencyMode === PBRMaterial.PBRMATERIAL_ALPHABLEND ||
            orig.transparencyMode === PBRMaterial.PBRMATERIAL_ALPHATEST
          ) {
            if (std.diffuseTexture) {
              std.diffuseTexture.hasAlpha = true;
              std.useAlphaFromDiffuseTexture = true;
            }
            if (orig.transparencyMode === PBRMaterial.PBRMATERIAL_ALPHATEST) {
              std.alphaCutOff = orig.alphaCutOff || 0.35;
            }
          }
          if (orig.backFaceCulling === false || isHair || isFacialOverlay) {
            std.backFaceCulling = false;
          } else {
            std.backFaceCulling = true;
          }
        } else {
          std.diffuseColor = Color3.White();
          std.backFaceCulling = true;
        }
        std.specularColor = Color3.Black();
        std.ambientColor = Color3.Black();
        // Keep eyes/lashes crisp and bright without dark cel bands cutting across pupils
        if (!isFacialOverlay) {
          new ToonCelPlugin(std).markAllDefinesAsDirty();
        } else {
          std.emissiveColor = new Color3(0.35, 0.35, 0.35);
          std.disableLighting = true;
        }
        orig.dispose(false, false);
      }
      matCache.set(orig.uniqueId.toString(), std);
      materials.push(std);
      if (
        orig.name.includes('Mat_Face') ||
        (origNameLower.includes('face') && !isFacialOverlay && origNameLower.includes('skin'))
      ) {
        faceMat = std;
      } else if (!faceMat && origNameLower.includes('face') && !isFacialOverlay) {
        faceMat = std;
      }
    }

    mesh.material = std;
    const isThin = mesh.name.includes('Acc_Glasses');
    if (isFacialOverlay) {
      mesh.renderOutline = false;
    } else if (isThin) {
      applyInkOutline(mesh, 0.004, '#05060a');
    } else if (isHair) {
      applyInkOutline(mesh, outlineWidth * 0.55, '#05060a');
    } else {
      applyInkOutline(mesh, outlineWidth, '#05060a');
    }
  }

  return { faceMat, materials };
}
