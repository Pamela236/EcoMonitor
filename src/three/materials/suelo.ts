import * as THREE from "three";
import { CAMINO, COLORES, GRAVA_FRENTE } from "../../config/maqueta";
import { GRAVA_TRASERA, PARCHES_SECOS } from "../util";

/**
 * Material del suelo: pasto y grava con las texturas reales recortadas de las fotos.
 * "Texture bombing" simple: dos muestras de la misma textura, una girada y escalada,
 * mezcladas con ruido de baja frecuencia para que no se note la repetición.
 * uMateriales mezcla de los colores planos (plano técnico) a las texturas reales.
 */
export function crearMaterialSuelo(texturas: { grava: THREE.Texture; pastoA: THREE.Texture; pastoB: THREE.Texture }) {
  const uniforms = {
    tGrava: { value: texturas.grava },
    tPastoA: { value: texturas.pastoA },
    tPastoB: { value: texturas.pastoB },
    uMateriales: { value: 0 },
    uCamino: { value: 0 },
    uNoche: { value: 0 },
    uColorPasto: { value: new THREE.Color(COLORES.pasto) },
    uColorGrava: { value: new THREE.Color(COLORES.grava) },
    uParches: { value: PARCHES_SECOS.map(([x, z, r]) => new THREE.Vector3(x, z, r)) },
  };

  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.96, metalness: 0 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vSuelo;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSuelo = vec2(position.x, -position.y);");

    const t = GRAVA_TRASERA[0];
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
varying vec2 vSuelo;
uniform sampler2D tGrava, tPastoA, tPastoB;
uniform float uMateriales, uCamino, uNoche;
uniform vec3 uColorPasto, uColorGrava;
uniform vec3 uParches[${PARCHES_SECOS.length}];

float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y);
}
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return mat2(c,-s,s,c)*p; }
vec3 bomb(sampler2D t, vec2 uv){
  vec3 a = texture2D(t, uv).rgb;
  vec3 b = texture2D(t, rot2(uv, 1.13) * 0.81 + vec2(0.37, 0.71)).rgb;
  vec3 c = texture2D(t, rot2(uv, -2.1) * 1.17 + vec2(0.61, 0.23)).rgb;
  float w1 = smoothstep(0.3, 0.7, vnoise(uv * 0.9));
  float w2 = smoothstep(0.4, 0.75, vnoise(uv * 0.7 + 13.1));
  return mix(mix(a, b, w1), c, w2 * 0.6);
}
float mascaraGrava(vec2 p){
  float borde = (vnoise(p * 1.4) - 0.5) * 0.5;
  float camino = step(${CAMINO.zAtras.toFixed(2)}, p.y) * step(p.y, ${CAMINO.zFrente.toFixed(2)});
  camino *= step(p.x, -30.0 + 60.0 * uCamino);
  float frente = smoothstep(${GRAVA_FRENTE.zAtras.toFixed(2)} - 0.2, ${GRAVA_FRENTE.zAtras.toFixed(2)} + 0.2, p.y + borde);
  frente *= step(p.x, -30.0 + 60.0 * uCamino);
  float tras = smoothstep(${t.x0.toFixed(2)} - 0.3, ${t.x0.toFixed(2)} + 0.3, p.x + borde) * smoothstep(${t.z1.toFixed(2)} + 0.2, ${t.z1.toFixed(2)} - 0.2, p.y + borde);
  return clamp(max(max(camino, frente), tras * step(0.5, uMateriales)), 0.0, 1.0);
}
float sequedad(vec2 p){
  float s = 0.0;
  for (int i = 0; i < ${PARCHES_SECOS.length}; i++){
    float d = length(p - uParches[i].xy) / uParches[i].z;
    s = max(s, exp(-d*d*1.6));
  }
  return clamp(s + (vnoise(p * 0.45) - 0.5) * 0.35, 0.0, 1.0);
}`,
      )
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
vec2 p = vSuelo;
float g = mascaraGrava(p);
vec3 grava = bomb(tGrava, p / 4.5) * vec3(1.18, 1.0, 0.78);
vec3 pa = bomb(tPastoA, p / 6.0);
vec3 pb = bomb(tPastoB, p / 8.0) * vec3(1.15, 1.05, 0.75);
float seco = smoothstep(0.35, 0.75, sequedad(p));
vec3 pasto = mix(pa, pb, seco);
pasto *= 0.85 + 0.3 * vnoise(p * 2.3);
vec3 tex = mix(pasto, grava, g);
vec3 plano = mix(uColorPasto, uColorGrava, g);
diffuseColor.rgb *= mix(plano, tex, uMateriales);
`,
      );
  };
  // Clave de caché distinta para que three no reutilice otro programa
  m.customProgramCacheKey = () => "suelo-ecomonitor";
  return { material: m, uniforms };
}
