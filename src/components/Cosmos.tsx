'use client';

/**
 * Cosmos: un único canvas WebGL fijo detrás de toda la página.
 * La página es un viaje: empieza fuera de la galaxia ("el universo de Nicolás"), se zambulle hasta
 * el sistema solar y lo recorre. Cada elemento con `data-cam="<pose>"` es una parada de cámara y el
 * scroll interpola entre las paradas (ver poseFor). Poses:
 *   galaxy · approach · overview · planet-<i> · overview-end · sun · belt · trajectory · academy · edge · deep
 * En los vuelos largos aparecen estelas de hiperespacio según la velocidad de la cámara.
 * Todo el contenido vive en la escena: proyectos = planetas, lo que hago = cúmulos de asteroides
 * con nombre en el cinturón, y el planeta propio ("Nicolás"): sus satélites son los empleos y sus
 * lunas los estudios. Contacto = ondas de señal desde el sistema.
 * Un solo renderer para todo (antes había dos), resolución adaptativa según los FPS,
 * pausa con la pestaña oculta y shaders más baratos en móvil.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { getProjects } from '../utils/projects';
import { useLanguage } from '../hooks/useLanguage';
import { PLANETS, HOME_PLANET, TRAJECTORY_ACCENT, ASTEROID_BELT, planetSide, type PlanetConfig } from '../utils/planets';
import { CAPABILITY_COLORS, CAPABILITY_EVENT, SIGNAL_EVENT, shortName, firstYear } from '../utils/stack';
import { scrollToCentered, measureStops, journeyState, type CamStop } from '../utils/journey';

/** Lunas decorativas de cada planeta de proyecto (pocas: el foco es el planeta) */
const PROJECT_MOONS = [2, 1, 3, 1];
const OUTER_ORBIT = Math.max(...PLANETS.map((p) => p.orbit));
const FIT_BASE = 12.4;                                   // radio de referencia (deja aire para el HUD lateral)
const LANDSCAPE_SCALE = (OUTER_ORBIT + 0.8) / FIT_BASE;  // margen de 0.8 sobre la órbita exterior
const LANDSCAPE_Y = 9.5 * LANDSCAPE_SCALE;
const LANDSCAPE_Z = 27 * LANDSCAPE_SCALE;
const PORTRAIT_FIT = OUTER_ORBIT + 2.2;
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const ORIGIN = new THREE.Vector3();
const SAFE_R = 13;   // radio mínimo (respecto al sol) de la cámara a mitad de un vuelo
/** Luz dominante de cada parada: tiñe la nebulosa y, vía --scene-accent, el vidrio de la interfaz. */
const STOP_COLORS: Record<string, string> = {
  galaxy: '#c4b5fd',
  approach: '#a5b4fc',
  overview: '#a5b4fc',
  'overview-end': '#a5b4fc',
  sun: '#fbbf24',
  belt: '#c4b5fd',
  trajectory: TRAJECTORY_ACCENT,
  academy: HOME_PLANET.accent,
  edge: '#7dd3fc',
  deep: '#818cf8',
};
const colorForStop = (key: string, out: THREE.Color): THREE.Color => {
  const m = /^planet-(\d+)$/.exec(key);
  const planet = m ? PLANETS[Number(m[1])] : undefined;
  return out.set(planet ? planet.accent : STOP_COLORS[key] ?? STOP_COLORS.overview);
};
const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"], [data-interactive="true"]';

const hash01 = (x: number): number => {
  const s = Math.sin(x * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const hashXYZ = (x: number, y: number, z: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

const smootherstep = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

type Pose = { pos: THREE.Vector3; look: THREE.Vector3; fov: number };
const makePose = (): Pose => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 38 });
const copyPose = (src: Pose, dst: Pose) => {
  dst.pos.copy(src.pos);
  dst.look.copy(src.look);
  dst.fov = src.fov;
};

interface MoonRig {
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  orbitMat: THREE.LineBasicMaterial;
  /** radio de la luna */
  size: number;
  radius: number;
  speed: number;
  angle: number;
}

interface PlanetRig {
  cfg: PlanetConfig;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  rot: THREE.Matrix3;
  atmoMat: THREE.ShaderMaterial;
  cloud: THREE.Mesh | null;
  cloudMat: THREE.ShaderMaterial | null;
  ringMat: THREE.ShaderMaterial | null;
  orbitMat: THREE.LineBasicMaterial;
  accent: THREE.Color;
  moons: MoonRig[];
  angle: number;
  hover: number;
  focus: number;
  pop: { v: number };
}

const NOISE = /* glsl */ `
  float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1.0,0.0,0.0)), f.x), mix(hash3(i + vec3(0.0,1.0,0.0)), hash3(i + vec3(1.0,1.0,0.0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0.0,0.0,1.0)), hash3(i + vec3(1.0,0.0,1.0)), f.x), mix(hash3(i + vec3(0.0,1.0,1.0)), hash3(i + vec3(1.0,1.0,1.0)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < OCT; i++) { v += a * noise3(p); p *= 2.02; a *= 0.5; } return v; }
`;

// ---------- Sol ----------
const SUN_VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vN; varying vec3 vV;
  void main(){
    vObj = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SUN_FRAG = /* glsl */ `
  uniform float uTime; varying vec3 vObj; varying vec3 vN; varying vec3 vV;
  ${NOISE}
  void main(){
    vec3 p = normalize(vObj);
    // Convección: dos escalas de ruido que fluyen en sentidos distintos
    float warp = fbm(p * 2.2 + vec3(0.0, uTime * 0.05, uTime * 0.03));
    float gran = fbm(p * 7.0 + warp * 1.8 - vec3(uTime * 0.09));
    float spots = smoothstep(0.72, 0.8, fbm(p * 3.0 + 11.0 + uTime * 0.01));
    vec3 deep = vec3(0.95, 0.38, 0.04);
    vec3 mid = vec3(1.0, 0.68, 0.18);
    vec3 hot = vec3(1.0, 0.96, 0.78);
    float g = gran * 0.75 + warp * 0.35;
    vec3 col = mix(deep, mid, smoothstep(0.3, 0.62, g));
    col = mix(col, hot, smoothstep(0.55, 0.9, g));
    float fine = noise3(p * 38.0 + uTime * 0.2);
    col *= 0.9 + fine * 0.2;
    col = mix(col, vec3(0.55, 0.12, 0.02), spots * 0.6);
    float mu = max(dot(normalize(vN), normalize(vV)), 0.0);
    col *= 0.55 + 0.6 * pow(mu, 0.5);         // oscurecimiento del limbo
    col += vec3(1.0, 0.55, 0.15) * pow(1.0 - mu, 3.0) * 0.5;
    gl_FragColor = vec4(col * 1.15, 1.0);
  }
`;

// Llamaradas animadas que salen del limbo solar
const FLARE_FRAG = /* glsl */ `
  uniform float uTime; varying vec3 vObj; varying vec3 vN; varying vec3 vV;
  ${NOISE}
  void main(){
    vec3 p = normalize(vObj);
    float cosT = abs(dot(normalize(vN), normalize(vV)));
    float fl = fbm(p * 2.2 + vec3(0.0, uTime * 0.1, uTime * 0.07));
    float tongue = smoothstep(0.45, 0.8, fl + fbm(p * 6.0 - vec3(uTime * 0.25)) * 0.4);
    float a = pow(cosT, 1.8) * (0.15 + tongue * 0.9);
    vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.82, 0.48), tongue);
    gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * 0.8);
  }
`;

const GLOW_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uPower; uniform float uStrength; varying vec3 vN; varying vec3 vV;
  void main(){
    float f = pow(abs(dot(normalize(vN), normalize(vV))), uPower);
    gl_FragColor = vec4(uColor, f * uStrength);
  }
`;

// ---------- Planetas ----------
const PLANET_VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  void main(){
    vObj = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PLANET_FRAG = /* glsl */ `
  uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
  uniform float uType; uniform float uTime; uniform float uSeed; uniform float uHover; uniform float uFocus;
  uniform mat3 uRot;
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  ${NOISE}

  // Altura de la superficie para el bump (solo tipos rocosos, océano y volcánico)
  float surfaceHeight(vec3 p){
    float r = 0.0;   // un solo return: evita el aviso de variable sin inicializar en ANGLE/HLSL
    if (uType < 0.5) {
      r = fbm(p * 3.0 + uSeed);
    } else if (uType < 1.5) {
      r = fbm(p * 3.2 + uSeed) - smoothstep(0.64, 0.72, fbm(p * 11.0 + uSeed * 1.3)) * 0.35;
    } else if (uType < 2.5) {
      r = smoothstep(0.49, 0.53, fbm(p * 2.6 + uSeed)) * 0.5 + fbm(p * 9.0) * 0.2;
    } else {
      r = 1.0 - abs(fbm(p * 4.0 + uSeed) * 2.0 - 1.0);
    }
    return r;
  }

  void main(){
    vec3 n = normalize(vObj);

    // Bump: gradiente por diferencias finitas sobre la esfera
    float bumpK = BUMP < 0.5 ? 0.0 : uType < 0.5 ? 0.0 : (uType < 1.5 ? 0.22 : (uType < 2.5 ? 0.08 : 0.35));
    vec3 nb = n;
    if (bumpK > 0.0) {
      vec3 ref = abs(n.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 t1 = normalize(cross(n, ref));
      vec3 t2 = cross(n, t1);
      float e = 0.012;
      float h0 = surfaceHeight(n);
      float gx = (surfaceHeight(normalize(n + t1 * e)) - h0) / e;
      float gy = (surfaceHeight(normalize(n + t2 * e)) - h0) / e;
      nb = normalize(n - (t1 * gx + t2 * gy) * bumpK);
    }
    vec3 N = normalize(uRot * nb);
    vec3 L = normalize(-vW);                 // el sol está en el origen
    vec3 V = normalize(cameraPosition - vW);

    vec3 col = uB;
    float spec = 0.0;
    float land = 0.0;
    vec3 glow = vec3(0.0);

    if (uType < 0.5) {
      // Gigante gaseoso: bandas turbulentas animadas y gran tormenta
      float t = fbm(n * 3.0 + uSeed);
      float flow = fbm(n * 4.0 + vec3(uTime * 0.02, 0.0, 0.0));
      float b = n.y * 10.0 + t * 2.6 + flow * 1.4 + sin(n.x * 3.0 + uTime * 0.12) * 0.25;
      float bands = 0.5 + 0.5 * sin(b);
      col = mix(uB, uA, bands);
      float streak = smoothstep(0.55, 0.9, fbm(n * 7.0 + vec3(uTime * 0.04, 0.0, 0.0)));
      col = mix(col, uC, streak * 0.45);
      vec3 sc = normalize(vec3(0.6, -0.25, 0.75));
      float storm = 1.0 - smoothstep(0.0, 0.2, length(n - sc));
      float swirl = fbm(n * 14.0 + vec3(uTime * 0.12));
      col = mix(col, uC, storm * (0.55 + 0.45 * swirl));
    } else if (uType < 1.5) {
      // Mundo helado con cráteres, casquetes polares y brillo tenue
      float h = fbm(n * 2.4 + uSeed);
      col = mix(uB, uA, smoothstep(0.3, 0.7, h));
      float cr = fbm(n * 9.0 + uSeed * 1.3);
      float rimC = smoothstep(0.62, 0.68, cr) * (1.0 - smoothstep(0.68, 0.76, cr));
      col = mix(col, uB * 0.55, smoothstep(0.64, 0.72, cr) * 0.55);
      col += uC * rimC * 0.16;
      col = mix(col, uC, smoothstep(0.78, 0.95, abs(n.y)) * 0.9);
      spec = 0.22 * (1.0 - smoothstep(0.7, 0.95, abs(n.y)));
    } else if (uType < 2.5) {
      // Mundo oceánico: océanos con brillo solar, continentes y casquetes
      float h = fbm(n * 2.6 + uSeed);
      land = smoothstep(0.5, 0.53, h);
      float sh = fbm(n * 5.0 + uSeed);
      vec3 sea = mix(uB * 0.75, uB * 1.3 + vec3(0.0, 0.03, 0.06), sh);
      vec3 terr = mix(uA * 0.5, mix(uA, vec3(0.78, 0.68, 0.48), 0.35), smoothstep(0.4, 0.8, fbm(n * 9.0 + uSeed * 2.0)));
      col = mix(sea, terr, land);
      spec = (1.0 - land) * 0.9;
      float ice = smoothstep(0.92, 0.985, abs(n.y));
      col = mix(col, vec3(0.93, 0.97, 1.0), ice);
      spec *= 1.0 - ice;
    } else {
      // Mundo volcánico/cristalino: corteza oscura con grietas incandescentes
      float h = fbm(n * 3.0 + uSeed);
      col = mix(uB * 0.45, uB * 0.9, smoothstep(0.3, 0.7, h));
      float c = fbm(n * 5.0 + uSeed * 0.7 + vec3(0.0, uTime * 0.01, 0.0));
      float crack = 1.0 - smoothstep(0.0, 0.035, abs(c - 0.5));
      float pulse = 0.7 + 0.3 * sin(uTime * 1.3 + h * 6.2831);
      glow = uA * crack * pulse * 1.5;
    }

    float ndl = dot(N, L);
    float diff = max(ndl, 0.0);
    float wrap = smoothstep(-0.3, 0.35, ndl);
    float sp = pow(max(dot(reflect(-L, N), V), 0.0), 36.0) * spec * step(0.0, ndl);

    float fill = max(dot(N, V), 0.0);              // luz de relleno desde la cámara
    vec3 lit = col * (0.16 + diff * 1.05 + wrap * 0.08 + fill * 0.22);   // nunca un disco negro
    lit += uC * 0.04;
    lit += vec3(1.0, 0.94, 0.82) * sp * 0.9;
    float rimF = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    lit += uC * rimF * (0.1 + 0.25 * uHover + 0.15 * uFocus) * (0.35 + 0.65 * wrap);

    if (uType > 1.5 && uType < 2.5) {
      // Luces de ciudad en el lado nocturno
      float night = 1.0 - smoothstep(-0.25, 0.05, ndl);
      float cities = smoothstep(0.66, 0.8, noise3(n * 46.0 + uSeed)) * land;
      lit += vec3(1.0, 0.72, 0.38) * cities * night * 0.95;
    }
    lit += glow;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

// Capa de nubes separada (radio * 1.02)
const CLOUD_FRAG = /* glsl */ `
  uniform float uTime; uniform float uSeed; varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  ${NOISE}
  void main(){
    vec3 n = normalize(vObj);
    float c = fbm(n * 4.2 + vec3(uSeed, uTime * 0.015, uTime * 0.01));
    float cover = smoothstep(0.5, 0.74, c);
    vec3 N = normalize(vN);
    vec3 L = normalize(-vW);
    float ndl = dot(N, L);
    float lit = 0.14 + max(ndl, 0.0) * 0.95 + smoothstep(-0.3, 0.35, ndl) * 0.05 + max(dot(N, normalize(cameraPosition - vW)), 0.0) * 0.12;
    gl_FragColor = vec4(vec3(0.96, 0.98, 1.0) * lit, cover * 0.85);
  }
`;

// Atmósfera: cáscara BackSide aditiva; más intensa junto al limbo y en el lado iluminado
const ATMO_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uBoost; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    vec3 L = normalize(-vW);
    float cosT = abs(dot(N, V));
    float lit = 0.3 + 0.7 * smoothstep(-0.4, 0.6, dot(N, L));
    float a = pow(cosT, 1.1) * lit * (1.1 + uBoost * 0.6);
    gl_FragColor = vec4(uColor, clamp(a, 0.0, 1.0) * 0.9);
  }
`;

// ---------- Anillos ----------
const RING_VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  void main(){
    vObj = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RING_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uInner; uniform float uOuter;
  uniform vec3 uPC; uniform float uPR;
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  ${NOISE}
  void main(){
    float r = clamp((length(vObj.xy) - uInner) / (uOuter - uInner), 0.0, 1.0);
    float fine = 0.5 + 0.5 * sin(r * 170.0);
    float coarse = noise3(vec3(r * 26.0, 0.0, 0.0));
    float bands = clamp(0.45 + 0.4 * fine * (0.6 + 0.8 * coarse) + 0.15 * coarse, 0.0, 1.0);
    float edge = smoothstep(0.0, 0.07, r) * (1.0 - smoothstep(0.9, 1.0, r));
    float gap = 1.0 - (1.0 - smoothstep(0.0, 0.025, abs(r - 0.62))) * 0.92;   // división tipo Cassini

    vec3 N = normalize(vN);
    vec3 L = normalize(-vW);
    vec3 V = normalize(cameraPosition - vW);
    float lit = 0.55 + 0.65 * abs(dot(N, L));
    float fwd = pow(clamp(-dot(V, L), 0.0, 1.0), 3.0);   // dispersión hacia adelante

    // Sombra del planeta sobre el anillo (rayo hacia el sol)
    vec3 oc = vW - uPC;
    float b = dot(oc, L);
    float dRay = length(oc - b * L);
    float shadow = step(b, 0.0) * (1.0 - smoothstep(uPR * 0.92, uPR * 1.03, dRay));

    float alpha = edge * gap * bands * (0.55 + 0.4 * fwd) * (1.0 - shadow * 0.9);
    vec3 col = uColor * lit * (0.6 + 0.6 * bands) * (0.7 + 0.8 * fwd) * (1.0 - shadow * 0.85);
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
  }
`;

// ---------- Lunas (tecnologías) ----------
const MOON_FRAG = /* glsl */ `
  uniform vec3 uTint; uniform float uSeed; varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  ${NOISE}
  void main(){
    vec3 n = normalize(vObj);
    float h = fbm(n * 3.5 + uSeed);
    float cr = fbm(n * 12.0 + uSeed * 1.7);
    float crater = smoothstep(0.6, 0.72, cr);
    vec3 col = mix(uTint * 0.55, uTint, smoothstep(0.3, 0.7, h));
    col *= 1.0 - crater * 0.45;
    vec3 N = normalize(vN);
    vec3 L = normalize(-vW);
    vec3 V = normalize(cameraPosition - vW);
    vec3 lit = col * (0.24 + max(dot(N, L), 0.0) * 1.0 + max(dot(N, V), 0.0) * 0.25);
    lit += uTint * pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.35;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

// ---------- Cinturón de asteroides ----------
const BELT_VERT = /* glsl */ `
  uniform float uNear; uniform float uScale;
  varying vec3 vN; varying vec3 vW; varying vec3 vC;
  void main(){
#ifdef USE_INSTANCING_COLOR
    vC = instanceColor;
#else
    vC = vec3(1.0);
#endif
#ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
#else
    mat4 im = mat4(1.0);
#endif
    vec4 center = modelMatrix * im * vec4(0.0, 0.0, 0.0, 1.0);
    float near = smoothstep(uNear * 0.22, uNear, distance(cameraPosition, center.xyz));   // rocas junto a la cámara se encogen
    vec4 wp = modelMatrix * im * vec4(position * near * uScale, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BELT_FRAG = /* glsl */ `
  uniform vec3 uTint; uniform float uEmit; varying vec3 vN; varying vec3 vW; varying vec3 vC;
  void main(){
    vec3 N = normalize(vN);
    vec3 L = normalize(-vW);
    float ndl = dot(N, L);
    vec3 V = normalize(cameraPosition - vW);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
    vec3 col = uTint * vC * (0.3 + max(ndl, 0.0) * 1.0 + max(dot(N, V), 0.0) * 0.18) + vec3(1.0, 0.75, 0.5) * rim * max(ndl + 0.3, 0.0) * 0.35;
    col += vC * (uEmit + rim * uEmit * 2.0);
    gl_FragColor = vec4(col, 1.0);
  }
`;

// ---------- Señal de contacto: onda con frente nítido y estela suave ----------
const SIGNAL_VERT = /* glsl */ `
  varying vec2 vP;
  void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;

const SIGNAL_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uOpacity; varying vec2 vP;
  void main(){
    float r = length(vP);
    float t = clamp((r - 0.82) / 0.18, 0.0, 1.0);
    float a = t * t * t * (1.0 - smoothstep(0.985, 1.0, r)) * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`;

// ---------- Polvo / estrellas locales ----------
const STAR_VERT = /* glsl */ `
  attribute vec3 aColor; attribute float aSize; attribute float aSeed;
  uniform float uTime; uniform float uPR;
  varying vec3 vColor; varying float vTw;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float tw = 0.65 + 0.35 * sin(uTime * (0.8 + aSeed * 1.7) + aSeed * 40.0);
    vTw = tw;
    vColor = aColor;
    gl_PointSize = aSize * uPR * tw;
    gl_Position = projectionMatrix * mv;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vTw;
  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    float a = 1.0 - smoothstep(0.0, 0.5, d);
    gl_FragColor = vec4(vColor * vTw, a * vTw);
  }
`;

// ---------- Galaxia (puntos con tamaño según la distancia) ----------
const GALAXY_VERT = /* glsl */ `
  attribute vec3 aColor; attribute float aSize; attribute float aSeed;
  uniform float uTime; uniform float uPR; uniform float uOpacity; uniform float uK;
  varying vec3 vColor; varying float vA;
  void main(){
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mv.z, 0.001);
    float tw = 0.78 + 0.22 * sin(uTime * (0.5 + aSeed * 1.6) + aSeed * 60.0);
    float s = aSize * uPR * uK / dist;
    // Por debajo de 1 px se atenúa en vez de encoger (sin parpadeo); de cerca, tope y desvanecido
    vA = tw * uOpacity * clamp(s, 0.0, 1.0) * smoothstep(30.0, 150.0, dist);
    gl_PointSize = clamp(s, 1.0, 3.5 * uPR);
    vColor = aColor;
    gl_Position = projectionMatrix * mv;
  }
`;

const GALAXY_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vA;
  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    float a = 1.0 - smoothstep(0.1, 0.5, d);
    gl_FragColor = vec4(vColor, a * vA);
  }
`;

// ---------- Estelas de hiperespacio (en el espacio de la cámara) ----------
const WARP_VERT = /* glsl */ `
  attribute float aEnd; attribute float aSeed;
  uniform float uTravel; uniform float uWarp;
  varying float vA;
  void main(){
    float range = 120.0;
    float z = mod(position.z + range + uTravel * (0.7 + aSeed * 0.6), range) - range;
    float len = uWarp * (5.0 + aSeed * 20.0);
    vec3 p = vec3(position.xy, z - aEnd * len);
    vA = uWarp * (1.0 - aEnd) * smoothstep(-range, -range * 0.5, z) * (1.0 - smoothstep(-8.0, -1.5, z));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const WARP_FRAG = /* glsl */ `
  varying float vA;
  void main(){ gl_FragColor = vec4(0.82, 0.86, 1.0, vA * 0.85); }
`;

/** Brillo del disco galáctico: brazos espirales difusos pintados una sola vez. */
const makeGalaxyDisk = (rand: () => number, arms: number, pitch: number, a0: number): THREE.CanvasTexture => {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const C = S / 2;
  const base = g.createRadialGradient(C, C, 0, C, C, C);
  base.addColorStop(0, 'rgba(255,226,190,0.7)');
  base.addColorStop(0.08, 'rgba(255,200,150,0.32)');
  base.addColorStop(0.3, 'rgba(140,150,230,0.12)');
  base.addColorStop(0.75, 'rgba(90,100,200,0.04)');
  base.addColorStop(1, 'rgba(60,70,160,0)');
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'lighter';
  for (let arm = 0; arm < arms; arm++) {
    const off = (arm / arms) * Math.PI * 2;
    const k = arm % 2 ? 0.55 : 1.25;   // brazos menores más tenues
    for (let th = 0; th < 9.5; th += 0.045) {
      const r = a0 * Math.exp(th * pitch);   // fracción del radio
      if (r > 1) break;
      const x = C + Math.cos(th + off) * r * C;
      const y = C + Math.sin(th + off) * r * C;
      const rad = (0.05 + r * 0.1) * C * (0.7 + rand() * 0.6);
      const pink = rand() < 0.12;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, pink ? `rgba(240,150,230,${0.07 * k})` : `rgba(${r < 0.3 ? '220,200,255' : '130,160,255'},${0.05 * k})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

const makeHalo = (): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,220,150,0.9)');
  grad.addColorStop(0.18, 'rgba(255,170,60,0.55)');
  grad.addColorStop(0.45, 'rgba(255,110,30,0.16)');
  grad.addColorStop(1, 'rgba(255,80,20,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
};

// ---------- Cometa (cola de partículas orientada lejos del sol) ----------
const TAIL_VERT = /* glsl */ `
  attribute float aT; attribute vec3 aOff; attribute float aKind;
  uniform vec3 uHead; uniform vec3 uDir; uniform vec3 uVel; uniform float uLen; uniform float uPR; uniform float uTime;
  varying float vA; varying float vKind;
  void main(){
    float t = aT;
    // Cola de iones recta (azul) y de polvo curvada hacia atrás en la órbita (cálida)
    vec3 p = uHead + uDir * t * uLen * (aKind > 0.5 ? 0.8 : 1.0);
    p -= uVel * t * t * uLen * 0.45 * aKind;
    p += aOff * t * uLen * (0.05 + 0.1 * aKind) * (0.8 + 0.2 * sin(uTime * 2.0 + aT * 30.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vA = pow(1.0 - t, 1.6) * (aKind > 0.5 ? 0.55 : 0.8);
    vKind = aKind;
    gl_PointSize = clamp((1.0 - t * 0.6) * (aKind > 0.5 ? 9.0 : 6.0) * uPR * 18.0 / -mv.z, 0.0, 28.0 * uPR);
    gl_Position = projectionMatrix * mv;
  }
`;

const TAIL_FRAG = /* glsl */ `
  varying float vA; varying float vKind;
  void main(){
    float d = length(gl_PointCoord - vec2(0.5));
    float a = (1.0 - smoothstep(0.0, 0.5, d)) * vA;
    vec3 col = mix(vec3(0.55, 0.8, 1.0), vec3(1.0, 0.85, 0.62), vKind);
    gl_FragColor = vec4(col, a);
  }
`;

const makeGlowTexture = (stops: [number, string][]): THREE.CanvasTexture => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => grad.addColorStop(o, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};

/** Nebulosa pintada una sola vez en un lienzo 2D (equirectangular): coste por frame casi nulo. */
const makeNebula = (rand: () => number): THREE.CanvasTexture => {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  // Banda galáctica tenue a lo largo del ecuador
  const band = g.createLinearGradient(0, H * 0.3, 0, H * 0.7);
  band.addColorStop(0, 'rgba(40,50,120,0)');
  band.addColorStop(0.5, 'rgba(70,80,160,0.1)');
  band.addColorStop(1, 'rgba(40,50,120,0)');
  g.fillStyle = band;
  g.fillRect(0, 0, W, H);
  const blobs: [number, number, number, string][] = [
    [0.62, 0.42, 0.22, '70,80,190'],
    [0.22, 0.55, 0.2, '40,90,170'],
    [0.84, 0.6, 0.14, '110,70,190'],
    [0.4, 0.36, 0.12, '30,120,150'],
    [0.08, 0.45, 0.1, '60,60,150'],
  ];
  blobs.forEach(([x, y, r, rgb]) => {
    for (let k = 0; k < 7; k++) {
      const cx = (x + (rand() - 0.5) * r * 0.8) * W;
      const cy = (y + (rand() - 0.5) * r * 0.6) * H;
      const rr = r * W * (0.35 + rand() * 0.5);
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grad.addColorStop(0, `rgba(${rgb},${0.06 + rand() * 0.06})`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

/** Peso de la parada k para el valor del viaje (1 = detenida ahí, 0 = lejos). */
const stopWeight = (k: number, value: number): number => {
  const d = Math.abs(value - k);
  return d >= 1 ? 0 : 1 - smootherstep(Math.min(1, d * 1.6));
};

const Cosmos = () => {
  const { language, t: tr } = useLanguage();
  const projects = useMemo(() => getProjects(language), [language]);
  const jobs = tr.about.experienceDetails;
  const studies = tr.education.items;
  const jobCount = jobs.length;
  const studyCount = studies.length;
  const capabilities = tr.ui.capabilities;
  const capCount = capabilities.length;
  const capLabelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const homeLabelRef = useRef<HTMLSpanElement>(null);
  const jobLabelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const studyLabelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const destRef = useRef<HTMLSpanElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const hoverRef = useRef(-1);
  const hudRef = useRef<SVGSVGElement>(null);
  const [hovered, setHovered] = useState(-1);
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  const planetCount = Math.min(projects.length, PLANETS.length);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const N = Math.min(projectsRef.current.length, PLANETS.length);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.matchMedia('(max-width: 767px), (pointer: coarse)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const lowEnd = isMobile && (navigator.hardwareConcurrency || 8) <= 4;
    const seg = isMobile ? 40 : 64;
    const moonSeg = isMobile ? 12 : 20;
    const DEF = { OCT: isMobile ? '3' : '5' };
    const PLANET_DEF = { ...DEF, BUMP: isMobile ? '0.0' : '1.0' };

    const owned: { dispose: () => void }[] = [];
    const track = <T extends { dispose: () => void }>(x: T): T => {
      owned.push(x);
      return x;
    };

    // Generador determinista (mismo sistema en cada montaje)
    let seedRng = 1337;
    const rand = (): number => {
      seedRng = (seedRng * 16807) % 2147483647;
      return seedRng / 2147483647;
    };

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: 'high-performance' });
    } catch {
      return; // sin WebGL: queda el degradado CSS de fondo
    }
    // Resolución adaptativa: empieza alta y baja si los FPS caen
    const maxDpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5);
    const minDpr = Math.min(maxDpr, isMobile ? 0.7 : 0.85);
    let dpr = lowEnd ? Math.min(maxDpr, 1) : maxDpr;
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 2600);
    scene.add(camera);   // las estelas de hiperespacio viajan con la cámara
    const system = new THREE.Group();
    scene.add(system);

    // Vectores temporales
    const v = new THREE.Vector3();
    const vT = new THREE.Vector3();
    const vP = new THREE.Vector3();
    const vDir = new THREE.Vector3();
    const vF = new THREE.Vector3();
    const vR = new THREE.Vector3();
    const vU = new THREE.Vector3();
    const vCam = new THREE.Vector3();
    const vAB = new THREE.Vector3();
    const vTmp = new THREE.Vector3();
    const vClose = new THREE.Vector3();
    const vHud = new THREE.Vector3();

    // --- Intro al cargar (GSAP) ---
    const intro = {
      dolly: reduced ? 0 : 1,
      sun: reduced ? 1 : 0.001,
      halo: reduced ? 1 : 0,
      orbit: reduced ? 1 : 0,
      labels: reduced ? 1 : 0,
    };
    const pops: { v: number }[] = [];

    // --- Fondo: nebulosa estática y estrellas ---
    const nebTex = track(makeNebula(rand));
    const nebMat = track(new THREE.MeshBasicMaterial({ map: nebTex, side: THREE.BackSide, transparent: true, depthWrite: false, opacity: 0.9 }));
    const nebula = new THREE.Mesh(track(new THREE.SphereGeometry(420, 32, 16)), nebMat);
    nebula.rotation.set(0.35, 0.8, 0.15);
    scene.add(nebula);

    const starCount = isMobile ? 900 : 2200;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starSeed = new Float32Array(starCount);
    const palette = [new THREE.Color('#c7d2fe'), new THREE.Color('#e9d5ff'), new THREE.Color('#fbcfe8'), new THREE.Color('#a5b4fc'), new THREE.Color('#ffffff')];
    for (let k = 0; k < starCount; k++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const R = 170 + rand() * 200;
      starPos[k * 3] = sr * Math.cos(th) * R;
      starPos[k * 3 + 1] = u * R;
      starPos[k * 3 + 2] = sr * Math.sin(th) * R;
      const c = palette[Math.floor(rand() * palette.length)];
      starCol[k * 3] = c.r;
      starCol[k * 3 + 1] = c.g;
      starCol[k * 3 + 2] = c.b;
      starSize[k] = 0.7 + Math.pow(rand(), 3) * 2.4;
      starSeed[k] = rand();
    }
    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
    const starMat = track(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPR: { value: dpr } },
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const stars = new THREE.Points(starGeo, starMat);
    stars.frustumCulled = false;
    scene.add(stars);

    // --- Galaxia: el sistema solar es una estrella de uno de sus brazos ---
    // Espiral logarítmica r = a0·e^(pitch·θ) (en fracciones del radio). El sol queda en el brazo 0.
    const GAL_R = 300;
    const GAL_ARMS = 4;        // 2 brazos mayores (pares) y 2 menores (impares)
    const GAL_PITCH = 0.3;
    const GAL_A0 = 0.08;
    const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;   // aprox. normal en [-1, 1]
    const sunTh = Math.log(0.58 / GAL_A0) / GAL_PITCH + 0.12;   // en el borde interior del brazo
    const sunLocal = new THREE.Vector3(Math.cos(sunTh) * 0.58 * GAL_R, 0, Math.sin(sunTh) * 0.58 * GAL_R);
    const galaxy = new THREE.Group();
    galaxy.rotation.set(0.16, 0, -0.08);
    galaxy.updateMatrix();
    // Posición: el punto del sol cae justo en el origen del sistema
    galaxy.position.copy(sunLocal).applyEuler(galaxy.rotation).multiplyScalar(-1);
    scene.add(galaxy);
    const galCount = lowEnd ? 4500 : isMobile ? 7500 : 16000;
    const gPos = new Float32Array(galCount * 3);
    const gCol = new Float32Array(galCount * 3);
    const gSize = new Float32Array(galCount);
    const gSeed = new Float32Array(galCount);
    const cCore = new THREE.Color('#ffe2b8');
    const cInner = new THREE.Color('#fff1e0');
    const cArm = new THREE.Color('#a5b4fc');
    const cArmOut = new THREE.Color('#7dd3fc');
    const cPink = new THREE.Color('#f0abfc');
    const cDim = new THREE.Color('#8b8fb8');
    const gc = new THREE.Color();
    const gp = new THREE.Vector3();
    for (let k = 0; k < galCount; k++) {
      let size = 0.9 + Math.pow(rand(), 3) * 1.6;
      for (let tries = 0; tries < 8; tries++) {
        const kind = rand();
        if (kind < 0.14) {
          // Bulbo central
          const r = Math.abs(gauss()) * 0.17 * GAL_R;
          const th = rand() * Math.PI * 2;
          const ph = Math.acos(rand() * 2 - 1);
          gp.set(Math.sin(ph) * Math.cos(th) * r, Math.cos(ph) * r * 0.55, Math.sin(ph) * Math.sin(th) * r);
          gc.copy(cCore).lerp(cInner, rand() * 0.6);
        } else if (kind < 0.86) {
          // Brazos
          const major = rand() < 0.74;
          const arm = (major ? 0 : 1) + 2 * Math.floor(rand() * 2);
          const f = 0.1 + Math.pow(rand(), 0.85) * 0.9;
          const th = Math.log(f / GAL_A0) / GAL_PITCH + (arm / GAL_ARMS) * Math.PI * 2 + gauss() * (major ? 0.34 - f * 0.16 : 0.5 - f * 0.2);
          const r = f * GAL_R * (1 + gauss() * 0.05);
          gp.set(Math.cos(th) * r, gauss() * GAL_R * (0.022 - f * 0.012), Math.sin(th) * r);
          gc.copy(cInner).lerp(cArm, Math.min(1, f * 1.8)).lerp(cArmOut, Math.max(0, f - 0.6));
          if (!major) gc.multiplyScalar(0.72);
          if (rand() < 0.08) {
            gc.copy(cPink);
            size *= 1.6;
          }
        } else {
          // Estrellas de campo entre los brazos
          const f = 0.1 + rand() * 0.9;
          const th = rand() * Math.PI * 2;
          gp.set(Math.cos(th) * f * GAL_R, gauss() * GAL_R * 0.03, Math.sin(th) * f * GAL_R);
          gc.copy(cDim).multiplyScalar(0.8);
        }
        if (gp.distanceTo(sunLocal) > 55) break;   // la burbuja local queda despejada
      }
      gPos[k * 3] = gp.x;
      gPos[k * 3 + 1] = gp.y;
      gPos[k * 3 + 2] = gp.z;
      gCol[k * 3] = gc.r;
      gCol[k * 3 + 1] = gc.g;
      gCol[k * 3 + 2] = gc.b;
      gSize[k] = size;
      gSeed[k] = rand();
    }
    const galGeo = track(new THREE.BufferGeometry());
    galGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    galGeo.setAttribute('aColor', new THREE.BufferAttribute(gCol, 3));
    galGeo.setAttribute('aSize', new THREE.BufferAttribute(gSize, 1));
    galGeo.setAttribute('aSeed', new THREE.BufferAttribute(gSeed, 1));
    const galMat = track(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPR: { value: dpr }, uOpacity: { value: 1 }, uK: { value: 640 } },
      vertexShader: GALAXY_VERT, fragmentShader: GALAXY_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const galPoints = new THREE.Points(galGeo, galMat);
    galPoints.frustumCulled = false;
    galaxy.add(galPoints);
    const diskTex = track(makeGalaxyDisk(rand, GAL_ARMS, GAL_PITCH, GAL_A0));
    const diskMat = track(new THREE.MeshBasicMaterial({
      map: diskTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0.9,
    }));
    const disk = new THREE.Mesh(track(new THREE.PlaneGeometry(GAL_R * 2.1, GAL_R * 2.1)), diskMat);
    disk.rotation.x = -Math.PI / 2;
    galaxy.add(disk);
    const bulgeMat = track(new THREE.SpriteMaterial({
      map: track(makeGlowTexture([[0, 'rgba(255,240,220,0.95)'], [0.2, 'rgba(255,205,150,0.5)'], [0.55, 'rgba(240,160,120,0.1)'], [1, 'rgba(200,120,100,0)']])),
      blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
    }));
    const bulge = new THREE.Sprite(bulgeMat);
    bulge.scale.set(GAL_R * 0.55, GAL_R * 0.55, 1);
    galaxy.add(bulge);
    const galCentre = galaxy.position.clone();
    const galNormal = new THREE.Vector3(0, 1, 0).applyEuler(galaxy.rotation);
    // Azimut (local) del sol: la cámara mira desde un lado para que el sol quede abajo a la derecha del núcleo
    const sunAz = Math.atan2(sunLocal.x, sunLocal.z);

    // --- Estelas de hiperespacio: segmentos en el espacio de la cámara, largos según la velocidad ---
    const warpCount = isMobile ? 140 : 260;
    const wPos = new Float32Array(warpCount * 6);
    const wEnd = new Float32Array(warpCount * 2);
    const wSeed = new Float32Array(warpCount * 2);
    for (let k = 0; k < warpCount; k++) {
      const an = rand() * Math.PI * 2;
      const rr = 2.2 + Math.pow(rand(), 0.7) * 16;
      const z0 = -rand() * 120;
      const sd = rand();
      for (let e = 0; e < 2; e++) {
        const o = (k * 2 + e) * 3;
        wPos[o] = Math.cos(an) * rr;
        wPos[o + 1] = Math.sin(an) * rr;
        wPos[o + 2] = z0;
        wEnd[k * 2 + e] = e;
        wSeed[k * 2 + e] = sd;
      }
    }
    const warpGeo = track(new THREE.BufferGeometry());
    warpGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    warpGeo.setAttribute('aEnd', new THREE.BufferAttribute(wEnd, 1));
    warpGeo.setAttribute('aSeed', new THREE.BufferAttribute(wSeed, 1));
    const warpMat = track(new THREE.ShaderMaterial({
      uniforms: { uTravel: { value: 0 }, uWarp: { value: 0 } },
      vertexShader: WARP_VERT, fragmentShader: WARP_FRAG,
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    }));
    const warpLines = new THREE.LineSegments(warpGeo, warpMat);
    warpLines.frustumCulled = false;
    warpLines.visible = false;
    camera.add(warpLines);
    let warp = 0;
    const camPrev = new THREE.Vector3();
    let camPrevSet = false;

    // --- Luces: solo las usan los satélites (el resto son shaders propios) ---
    scene.add(new THREE.PointLight('#fff1dc', 3.4, 0, 0));
    scene.add(new THREE.AmbientLight('#9aa0d0', 1.1));

    // --- Sol ---
    const sunGroup = new THREE.Group();
    system.add(sunGroup);
    const sunUniforms = { uTime: { value: 0 } };
    const flareUniforms = { uTime: { value: 0 } };
    const sun = new THREE.Mesh(
      track(new THREE.SphereGeometry(2.6, seg, seg)),
      track(new THREE.ShaderMaterial({ defines: DEF, uniforms: sunUniforms, vertexShader: SUN_VERT, fragmentShader: SUN_FRAG }))
    );
    sunGroup.add(sun);
    const flare = new THREE.Mesh(
      track(new THREE.SphereGeometry(3.5, seg, seg)),
      track(new THREE.ShaderMaterial({
        defines: DEF, uniforms: flareUniforms, vertexShader: SUN_VERT, fragmentShader: FLARE_FRAG,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
      }))
    );
    sunGroup.add(flare);
    const corona = new THREE.Mesh(
      track(new THREE.SphereGeometry(3.9, seg, seg)),
      track(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color('#ff9a3c') }, uPower: { value: 3.0 }, uStrength: { value: 0.9 } },
        vertexShader: SUN_VERT, fragmentShader: GLOW_FRAG,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
      }))
    );
    sunGroup.add(corona);
    const haloTex = track(makeHalo());
    const haloMat = track(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    const halo = new THREE.Sprite(haloMat);
    halo.scale.set(17, 17, 1);
    sunGroup.add(halo);
    const bloomMat = track(new THREE.SpriteMaterial({
      map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.16,
    }));
    const bloom = new THREE.Sprite(bloomMat);
    bloom.scale.set(46, 46, 1);
    sunGroup.add(bloom);

    // --- Planetas, anillos, nubes, atmósfera, lunas ---
    // study = lunas de estudios: más grandes, órbitas amplias y lentas, casi en el ecuador
    const buildRig = (cfg: PlanetConfig, seedBase: number, moonCount: number, angle: number, study: boolean): PlanetRig => {
      const pivot = new THREE.Group();
      const tiltG = new THREE.Group();
      tiltG.rotation.z = cfg.tilt;             // inclinación axial
      pivot.add(tiltG);
      system.add(pivot);

      const rot = new THREE.Matrix3();
      const mat = track(new THREE.ShaderMaterial({
        defines: PLANET_DEF,
        uniforms: {
          uA: { value: new THREE.Color(cfg.a) },
          uB: { value: new THREE.Color(cfg.b) },
          uC: { value: new THREE.Color(cfg.c) },
          uType: { value: cfg.type },
          uTime: { value: 0 },
          uSeed: { value: seedBase },
          uHover: { value: 0 },
          uFocus: { value: 0 },
          uRot: { value: rot },
        },
        vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG,
      }));
      const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(cfg.radius, seg, seg)), mat);
      tiltG.add(mesh);

      const atmoMat = track(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(cfg.c) }, uBoost: { value: 0 } },
        vertexShader: PLANET_VERT, fragmentShader: ATMO_FRAG,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
      }));
      mesh.add(new THREE.Mesh(track(new THREE.SphereGeometry(cfg.radius * 1.12, seg, seg)), atmoMat));

      let cloud: THREE.Mesh | null = null;
      let cloudMat: THREE.ShaderMaterial | null = null;
      if (cfg.type === 2) {
        cloudMat = track(new THREE.ShaderMaterial({
          defines: DEF,
          uniforms: { uTime: { value: 0 }, uSeed: { value: seedBase } },
          vertexShader: PLANET_VERT, fragmentShader: CLOUD_FRAG,
          transparent: true, depthWrite: false,
        }));
        cloud = new THREE.Mesh(track(new THREE.SphereGeometry(cfg.radius * 1.02, seg, seg)), cloudMat);
        mesh.add(cloud);
      }

      let ringMat: THREE.ShaderMaterial | null = null;
      if (cfg.ring) {
        const inner = cfg.radius * 1.45;
        const outer = cfg.radius * 2.5;
        ringMat = track(new THREE.ShaderMaterial({
          defines: DEF,
          uniforms: {
            uColor: { value: new THREE.Color(cfg.c) },
            uInner: { value: inner },
            uOuter: { value: outer },
            uPC: { value: new THREE.Vector3() },
            uPR: { value: cfg.radius },
          },
          vertexShader: RING_VERT, fragmentShader: RING_FRAG,
          transparent: true, side: THREE.DoubleSide, depthWrite: false,
        }));
        const ring = new THREE.Mesh(track(new THREE.RingGeometry(inner, outer, isMobile ? 96 : 160, 1)), ringMat);
        ring.rotation.x = -Math.PI / 2;        // plano horizontal dentro del eje inclinado
        tiltG.add(ring);
      }

      const accent = new THREE.Color(cfg.accent);
      const orbitPts: THREE.Vector3[] = [];
      for (let k = 0; k <= 160; k++) {
        const t = (k / 160) * Math.PI * 2;
        orbitPts.push(new THREE.Vector3(Math.cos(t) * cfg.orbit, 0, Math.sin(t) * cfg.orbit));
      }
      const orbitMat = track(new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0, depthWrite: false }));
      system.add(new THREE.LineLoop(track(new THREE.BufferGeometry().setFromPoints(orbitPts)), orbitMat));

      // Lunas: decorativas en los proyectos; en el planeta propio, los estudios
      const moons: MoonRig[] = [];
      for (let m = 0; m < moonCount; m++) {
        const sd = seedBase + m * 13.7 + 3.1;
        const frac = moonCount > 1 ? m / (moonCount - 1) : 0.3;
        // Siempre por fuera del anillo (si lo hay) y cerca del planeta: nunca invaden otra órbita
        const base = cfg.ring ? 2.8 : 1.8;
        const orbitR = study
          ? cfg.radius * (2.9 + frac * 0.9)
          : cfg.radius * (base + frac * 0.8 + (hash01(sd) - 0.5) * 0.1);
        const moonR = study ? cfg.radius * (0.17 + 0.04 * m) : cfg.radius * (0.1 + hash01(sd + 1) * 0.08);
        const incl = (hash01(sd + 2) - 0.5) * (study ? 0.3 : 0.8);
        const speed = study ? 0.34 - m * 0.08 : (0.5 + hash01(sd + 3) * 0.6) * (hash01(sd + 4) > 0.5 ? 1 : -1);
        const mAngle = study ? m * Math.PI + 0.9 : hash01(sd + 5) * Math.PI * 2;

        const mp = new THREE.Group();
        mp.rotation.x = incl;
        tiltG.add(mp);
        const moonMat = track(new THREE.ShaderMaterial({
          defines: DEF,
          uniforms: {
            uTint: { value: new THREE.Color('#9b97a8').lerp(new THREE.Color(cfg.c), study ? 0.6 : 0.35) },
            uSeed: { value: sd },
          },
          vertexShader: PLANET_VERT, fragmentShader: MOON_FRAG,
        }));
        const moonMesh = new THREE.Mesh(track(new THREE.SphereGeometry(moonR, moonSeg, moonSeg)), moonMat);
        mp.add(moonMesh);

        const mPts: THREE.Vector3[] = [];
        for (let k = 0; k <= 96; k++) {
          const t = (k / 96) * Math.PI * 2;
          mPts.push(new THREE.Vector3(Math.cos(t) * orbitR, 0, Math.sin(t) * orbitR));
        }
        const mOrbitMat = track(new THREE.LineBasicMaterial({ color: study ? cfg.accent : cfg.c, transparent: true, opacity: 0.05, depthWrite: false }));
        mp.add(new THREE.LineLoop(track(new THREE.BufferGeometry().setFromPoints(mPts)), mOrbitMat));

        moons.push({ pivot: mp, mesh: moonMesh, orbitMat: mOrbitMat, size: moonR, radius: orbitR, speed, angle: mAngle });
      }

      const pop = { v: reduced ? 1 : 0.001 };
      pops.push(pop);
      return {
        cfg, pivot, mesh, mat, rot, atmoMat, cloud, cloudMat, ringMat,
        orbitMat, accent, moons, angle, hover: 0, focus: 0, pop,
      };
    };
    const rigs: PlanetRig[] = [];
    for (let i = 0; i < N; i++) {
      rigs.push(buildRig(PLANETS[i], i * 7.31 + 1.7, PROJECT_MOONS[i % PROJECT_MOONS.length], i * 1.9 + 0.6, false));
    }
    // Planeta propio: sus lunas son los estudios (los satélites, los empleos, más abajo)
    const home = buildRig(HOME_PLANET, 41.3, studyCount, 4.4, true);
    const allRigs = [...rigs, home];
    const meshes = rigs.map((r) => r.mesh);

    // --- Cinturón de asteroides (InstancedMesh con roca irregular) ---
    const beltCount = lowEnd ? 350 : isMobile ? 600 : 1600;
    const rockGeo = track(new THREE.IcosahedronGeometry(1, 1));
    {
      const pa = rockGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < pa.count; vi++) {
        const x = pa.getX(vi);
        const y = pa.getY(vi);
        const z = pa.getZ(vi);
        const k = 0.75 + 0.5 * hashXYZ(x, y, z);   // mismo factor para vértices coincidentes
        pa.setXYZ(vi, x * k, y * k * 0.8, z * k);
      }
      rockGeo.computeVertexNormals();
    }
    const beltMat = track(new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Color('#a49cc9') }, uNear: { value: 4.5 }, uScale: { value: 1 }, uEmit: { value: 0 } },
      vertexShader: BELT_VERT, fragmentShader: BELT_FRAG,
    }));
    const belt = new THREE.InstancedMesh(rockGeo, beltMat, beltCount);
    const dummy = new THREE.Object3D();
    for (let k = 0; k < beltCount; k++) {
      // Más densidad en el centro del cinturón
      const tr = (rand() + rand()) / 2;
      const r = ASTEROID_BELT.inner + tr * (ASTEROID_BELT.outer - ASTEROID_BELT.inner);
      const a = rand() * Math.PI * 2;
      dummy.position.set(Math.cos(a) * r, (rand() - 0.5) * 0.55, Math.sin(a) * r);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(0.025 + Math.pow(rand(), 2.4) * 0.2);
      dummy.updateMatrix();
      belt.setMatrixAt(k, dummy.matrix);
    }
    belt.instanceMatrix.needsUpdate = true;
    belt.frustumCulled = false;
    const beltGroup = new THREE.Group();   // gira entero: cinturón + tecnologías
    beltGroup.add(belt);
    system.add(beltGroup);

    // --- Lo que hago: cada capacidad es un cúmulo de asteroides a lo largo del cinturón ---
    const TECH_A0 = 4.25;      // ángulo (local del cinturón) del primer cúmulo
    const TECH_STEP = 0.3;     // separación entre cúmulos
    const ROCKS_PER_CAP = lowEnd ? 5 : 8;
    const techCount = capCount * ROCKS_PER_CAP;
    const techMat = track(new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Color('#ffffff') }, uNear: { value: 3.0 }, uScale: { value: 1 }, uEmit: { value: 0.16 } },
      vertexShader: BELT_VERT, fragmentShader: BELT_FRAG,
    }));
    const techRocks = new THREE.InstancedMesh(rockGeo, techMat, techCount);
    techRocks.frustumCulled = false;
    const rbMid = (ASTEROID_BELT.inner + ASTEROID_BELT.outer) / 2;
    const capCentres = Array.from({ length: capCount }, (_, g) => {
      const a = TECH_A0 + g * TECH_STEP;
      return new THREE.Vector3(Math.cos(a) * rbMid, 0.15, Math.sin(a) * rbMid);
    });
    const techBase = Array.from({ length: techCount }, (_, idx) => {
      const group = Math.floor(idx / ROCKS_PER_CAP);
      const j = idx % ROCKS_PER_CAP;
      const sd = idx * 3.17 + 9.1;
      // Una roca grande en el centro y el resto alrededor, en una nube algo aplastada
      const core = j === 0;
      const a = TECH_A0 + group * TECH_STEP + (core ? 0 : (hash01(sd) - 0.5) * 0.11);
      const r = rbMid + (core ? 0 : (hash01(sd + 7) - 0.5) * 1.1);
      return {
        group,
        pos: new THREE.Vector3(Math.cos(a) * r, 0.15 + (core ? 0 : (hash01(sd + 1) - 0.5) * 0.7), Math.sin(a) * r),
        rx: hash01(sd + 2) * Math.PI,
        ry: hash01(sd + 3) * Math.PI,
        spin: (0.25 + hash01(sd + 4) * 0.4) * (hash01(sd + 5) > 0.5 ? 1 : -1),
        size: core ? 0.24 : 0.07 + hash01(sd + 6) * 0.08,
        color: new THREE.Color(CAPABILITY_COLORS[group % CAPABILITY_COLORS.length]),
        glow: 0,
      };
    });
    const capGlow = Array.from({ length: capCount }, () => 0);
    const techCol = new THREE.Color();
    const BELT_TINT_REL = new THREE.Color('#a49cc9');
    techBase.forEach((tb, idx) => {
      dummy.position.copy(tb.pos);
      dummy.rotation.set(tb.rx, tb.ry, 0);
      dummy.scale.setScalar(tb.size);
      dummy.updateMatrix();
      techRocks.setMatrixAt(idx, dummy.matrix);
      techRocks.setColorAt(idx, techCol.copy(tb.color).multiplyScalar(0.5));
    });
    beltGroup.add(techRocks);
    let groupHover = -1;
    const onCapability = (e: Event) => {
      const g = (e as CustomEvent<number | null>).detail;
      groupHover = typeof g === 'number' ? g : -1;
    };
    window.addEventListener(CAPABILITY_EVENT, onCapability);

    // --- Cometa ---
    const comet = new THREE.Group();
    comet.rotation.set(0.42, 2.3, -0.18);       // plano orbital inclinado
    system.add(comet);
    const cometOrbit = { a: 34, e: 0.83, period: 95 };
    const cometB = cometOrbit.a * Math.sqrt(1 - cometOrbit.e * cometOrbit.e);
    const cometHeadTex = track(makeGlowTexture([[0, 'rgba(235,248,255,1)'], [0.15, 'rgba(160,215,255,0.7)'], [0.5, 'rgba(90,150,255,0.15)'], [1, 'rgba(60,120,255,0)']]));
    const cometHead = new THREE.Sprite(track(new THREE.SpriteMaterial({ map: cometHeadTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })));
    cometHead.scale.set(2.2, 2.2, 1);
    comet.add(cometHead);
    const tailCount = isMobile ? 160 : 320;
    const tailT = new Float32Array(tailCount);
    const tailOff = new Float32Array(tailCount * 3);
    const tailKind = new Float32Array(tailCount);
    for (let k = 0; k < tailCount; k++) {
      tailT[k] = Math.pow(rand(), 0.8);
      tailOff[k * 3] = rand() * 2 - 1;
      tailOff[k * 3 + 1] = rand() * 2 - 1;
      tailOff[k * 3 + 2] = rand() * 2 - 1;
      tailKind[k] = k % 2;
    }
    const tailGeo = track(new THREE.BufferGeometry());
    tailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tailCount * 3), 3));
    tailGeo.setAttribute('aT', new THREE.BufferAttribute(tailT, 1));
    tailGeo.setAttribute('aOff', new THREE.BufferAttribute(tailOff, 3));
    tailGeo.setAttribute('aKind', new THREE.BufferAttribute(tailKind, 1));
    const tailMat = track(new THREE.ShaderMaterial({
      uniforms: {
        uHead: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3(1, 0, 0) }, uVel: { value: new THREE.Vector3(0, 0, 1) },
        uLen: { value: 6 }, uPR: { value: dpr }, uTime: { value: 0 },
      },
      vertexShader: TAIL_VERT, fragmentShader: TAIL_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const tail = new THREE.Points(tailGeo, tailMat);
    tail.frustumCulled = false;
    comet.add(tail);
    const cometLocal = new THREE.Vector3();
    const cometPrev = new THREE.Vector3();
    let cometM = 2.6;   // anomalía media inicial: entrando hacia el sol
    const cometWorld = new THREE.Vector3();
    const cometVel = new THREE.Vector3(0, 0, 1);
    const ellipseAt = (E: number, out: THREE.Vector3): THREE.Vector3 =>
      out.set(cometOrbit.a * (Math.cos(E) - cometOrbit.e), 0, cometB * Math.sin(E));

    // Órbita del cometa: una línea muy tenue (decorativa)
    const orbitLinePts: THREE.Vector3[] = [];
    for (let k = 0; k <= 256; k++) orbitLinePts.push(ellipseAt((k / 256) * Math.PI * 2, new THREE.Vector3()));
    const cometOrbitMat = track(new THREE.LineBasicMaterial({ color: new THREE.Color('#a5b4fc'), transparent: true, opacity: 0, depthWrite: false }));
    comet.add(new THREE.LineLoop(track(new THREE.BufferGeometry().setFromPoints(orbitLinePts)), cometOrbitMat));

    // --- Experiencia: satélites artificiales en órbita alrededor del planeta propio ---
    // Del más reciente (órbita interior) al más antiguo; cada uno con su plano inclinado.
    const panelTex = track((() => {
      const c = document.createElement('canvas');
      c.width = 64;
      c.height = 32;
      const g = c.getContext('2d')!;
      g.fillStyle = '#0d1d4d';
      g.fillRect(0, 0, 64, 32);
      for (let x = 0; x < 8; x++) {
        for (let y = 0; y < 4; y++) {
          const l = 32 + ((x * 7 + y * 13) % 5) * 6;
          g.fillStyle = `rgb(${l * 0.45},${l * 0.85},${l * 2.6})`;
          g.fillRect(x * 8 + 1, y * 8 + 1, 6, 6);
        }
      }
      const tx = new THREE.CanvasTexture(c);
      tx.colorSpace = THREE.SRGBColorSpace;
      return tx;
    })());
    const satBodyMat = track(new THREE.MeshPhongMaterial({ color: '#d6b97a', specular: '#fff4d6', shininess: 70, emissive: '#2a1d08' }));
    const satPanelMat = track(new THREE.MeshPhongMaterial({ map: panelTex, color: '#ffffff', specular: '#9ec5ff', shininess: 110, emissive: '#060c22' }));
    const satMetalMat = track(new THREE.MeshPhongMaterial({ color: '#e7e9f2', specular: '#ffffff', shininess: 50, side: THREE.DoubleSide }));
    const satBodyGeo = track(new THREE.BoxGeometry(0.2, 0.2, 0.28));
    const satPanelGeo = track(new THREE.BoxGeometry(0.22, 0.012, 0.62));
    const satStrutGeo = track(new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6));
    const satDishGeo = track(new THREE.SphereGeometry(0.13, 18, 6, 0, Math.PI * 2, 0, Math.PI * 0.3));
    const satAntGeo = track(new THREE.CylinderGeometry(0.006, 0.006, 0.26, 5));
    const beaconTex = track(makeGlowTexture([[0, 'rgba(255,247,237,1)'], [0.18, 'rgba(253,186,116,0.85)'], [0.5, 'rgba(251,146,60,0.18)'], [1, 'rgba(251,146,60,0)']]));
    const trajColor = new THREE.Color(TRAJECTORY_ACCENT);
    const satellites = Array.from({ length: jobCount }, (_, k) => {
      const orbitG = new THREE.Group();
      const inc = [0.62, -0.42, 1.05, -0.8][k % 4];
      orbitG.rotation.set(inc, k * 1.3 + 0.4, 0);
      home.pivot.add(orbitG);
      const radius = HOME_PLANET.radius * (3.4 + k * 0.55);
      // Línea de la órbita (se enciende con el empleo que se lee)
      const pts: THREE.Vector3[] = [];
      for (let q = 0; q <= 96; q++) {
        const tq = (q / 96) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(tq) * radius, 0, Math.sin(tq) * radius));
      }
      const lineMat = track(new THREE.LineBasicMaterial({ color: trajColor, transparent: true, opacity: 0, depthWrite: false }));
      orbitG.add(new THREE.LineLoop(track(new THREE.BufferGeometry().setFromPoints(pts)), lineMat));
      // Satélite: cuerpo, dos paneles solares, antena parabólica hacia el planeta y baliza
      const sat = new THREE.Group();
      sat.add(new THREE.Mesh(satBodyGeo, satBodyMat));
      [-1, 1].forEach((side) => {
        const panel = new THREE.Mesh(satPanelGeo, satPanelMat);
        panel.position.z = side * 0.5;
        sat.add(panel);
        const strut = new THREE.Mesh(satStrutGeo, satMetalMat);
        strut.rotation.x = Math.PI / 2;
        strut.position.z = side * 0.16;
        sat.add(strut);
      });
      const dish = new THREE.Mesh(satDishGeo, satMetalMat);
      dish.rotation.z = Math.PI / 2;        // la concavidad mira hacia -X (el planeta)
      dish.position.x = -0.2;
      sat.add(dish);
      const ant = new THREE.Mesh(satAntGeo, satMetalMat);
      ant.position.set(0.05, 0.22, 0);
      sat.add(ant);
      const beaconMat = track(new THREE.SpriteMaterial({ map: beaconTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      const beacon = new THREE.Sprite(beaconMat);
      beacon.position.set(0.05, 0.36, 0);
      beacon.scale.setScalar(0.4);
      sat.add(beacon);
      orbitG.add(sat);
      return {
        orbitG, sat, lineMat, beaconMat, beacon, radius,
        angle: k * 2.1 + 0.6,
        speed: 0.16 - k * 0.025,
        glow: 0,
      };
    });
    const satLocal = new THREE.Vector3();

    // --- Señal (contacto): ondas que se expanden por el plano del sistema ---
    const signalGeo = track(new THREE.RingGeometry(0.82, 1, isMobile ? 96 : 160, 1));
    const pulses = Array.from({ length: 3 }, () => {
      const mat = track(new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color('#7dd3fc') }, uOpacity: { value: 0 } },
        vertexShader: SIGNAL_VERT, fragmentShader: SIGNAL_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      }));
      const mesh = new THREE.Mesh(signalGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      system.add(mesh);
      return { mesh, mat, age: -1 };
    });
    let pulseIdx = 0;
    let lastPulse = -10;
    let clock = 0;   // reloj de la escena (también para las ondas lanzadas desde la interfaz)
    const firePulse = () => {
      if (reduced || clock - lastPulse < 0.4) return;
      lastPulse = clock;
      const p = pulses[pulseIdx];
      pulseIdx = (pulseIdx + 1) % pulses.length;
      p.age = 0;
      p.mesh.visible = true;
    };
    window.addEventListener(SIGNAL_EVENT, firePulse);

    const placeComet = () => {
      // Kepler: E - e·sinE = M (Newton, 4 iteraciones)
      let E = cometM;
      for (let it = 0; it < 4; it++) E -= (E - cometOrbit.e * Math.sin(E) - cometM) / (1 - cometOrbit.e * Math.cos(E));
      cometLocal.set(cometOrbit.a * (Math.cos(E) - cometOrbit.e), 0, cometB * Math.sin(E));
    };

    // --- Poses de cámara ---
    const overA = makePose();
    const overB = makePose();
    const computeOverview = (aspect: number) => {
      if (aspect < 1) {
        // Retrato: vista más cenital y lente más abierta
        const fov = 56;
        const d = PORTRAIT_FIT / (Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
        const el = THREE.MathUtils.degToRad(60);
        overA.pos.set(0, d * Math.sin(el), d * Math.cos(el));
        overA.fov = fov;
      } else {
        const fit = aspect < 1.4 ? Math.pow(1.4 / aspect, 1.15) : 1;
        overA.pos.set(0, LANDSCAPE_Y * fit, LANDSCAPE_Z * fit);
        overA.fov = 38;
      }
      overA.look.set(0, 0, 0);
      overB.pos.copy(overA.pos).applyAxisAngle(WORLD_UP, THREE.MathUtils.degToRad(35));
      overB.look.set(0, 0, 0);
      overB.fov = overA.fov;
    };

    /** Mira a `target` de modo que aparezca en (sx, sy) de la pantalla (-1..1, aprox.). */
    const aim = (out: Pose, target: THREE.Vector3, sx: number, sy: number) => {
      vF.subVectors(target, out.pos).normalize();
      vR.crossVectors(vF, WORLD_UP).normalize();
      vU.crossVectors(vR, vF).normalize();
      const halfH = out.pos.distanceTo(target) * Math.tan(THREE.MathUtils.degToRad(out.fov / 2));
      out.look.copy(target).addScaledVector(vR, -sx * halfH * camera.aspect).addScaledVector(vU, -sy * halfH);
    };

    /** Cámara en coordenadas esféricas alrededor del origen. */
    const orbitCam = (out: Pose, dist: number, az: number, el: number) => {
      out.pos.set(dist * Math.cos(el) * Math.sin(az), dist * Math.sin(el), dist * Math.cos(el) * Math.cos(az));
    };

    // Índices continuos (0..n-1) del bloque que se está leyendo: grupo del stack, empleo, estudio
    let techA = 0;
    let jobS = 0;
    let studyS = 0;

    const computeFocusRig = (rig: PlanetRig, side: 'left' | 'right', distK: number, out: Pose, spin = 0, portraitSy = 0.36) => {
      const portrait = camera.aspect < 1;
      rig.pivot.getWorldPosition(vT);
      const dist = rig.cfg.radius * (portrait ? distK * 1.21 : distK) + (rig.cfg.ring ? rig.cfg.radius * 1.5 : 0);
      // Desde el lado del sol, girado ~62° alrededor de Y: iluminación 3/4 con terminador visible
      vDir.set(-vT.x, 0, -vT.z);
      if (vDir.lengthSq() < 1e-6) vDir.set(0, 0, 1);
      else vDir.normalize();
      vDir.applyAxisAngle(WORLD_UP, (side === 'left' ? 1.08 : -1.08) + spin);
      const el = 0.32;
      out.pos.copy(vT).addScaledVector(vDir, dist * Math.cos(el));
      out.pos.y += dist * Math.sin(el);
      out.fov = portrait ? 56 : 38;
      // Retrato: planeta arriba (~32 % desde arriba); apaisado: planeta en su mitad (~28 % del borde)
      aim(out, vT, portrait ? 0 : side === 'left' ? -0.42 : 0.42, portrait ? portraitSy : 0);
    };
    const computeFocus = (i: number, out: Pose) => computeFocusRig(rigs[i], planetSide(i), 9.5, out);

    // drift: desplazamiento crudo respecto a la parada (-1..1): movimiento lento mientras se lee
    const poseFor = (key: string, drift: number, out: Pose) => {
      const portrait = camera.aspect < 1;
      const d = drift;
      switch (key) {
        case 'galaxy': {
          // Fuera de la galaxia, inclinados sobre su disco; el deslizamiento empuja poco a poco hacia dentro
          out.fov = portrait ? 56 : 38;
          // Retrato: más cenital (el disco se ve más redondo y llena el alto de la pantalla)
          const D = (portrait ? 640 : 600) * (1 - Math.max(0, d) * 0.12);
          const el = portrait ? 1.22 : 0.95;
          const az = sunAz - (portrait ? 0.05 : 0.62);   // retrato: el sol queda abajo, bajo el botón
          vP.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyEuler(galaxy.rotation);
          out.pos.copy(galCentre).addScaledVector(vP, D);
          aim(out, galCentre, 0, portrait ? 0.14 : 0.04);
          return;
        }
        case 'approach': {
          // Llegada: el sistema entero a lo lejos (a la derecha en escritorio, abajo en móvil)
          out.fov = portrait ? 56 : 38;
          orbitCam(out, (portrait ? 120 : 66) * (1 - Math.max(0, d) * 0.25), -0.62 + d * 0.25, portrait ? 0.55 : 0.4);
          aim(out, ORIGIN, portrait ? 0.1 : 0.44, portrait ? -0.62 : -0.02);
          return;
        }
        case 'overview':
          copyPose(overA, out);
          return;
        case 'overview-end':
          copyPose(overB, out);
          return;
        case 'sun': {
          // Núcleo: el sol en primer plano (derecha en escritorio, arriba en móvil)
          out.fov = portrait ? 56 : 38;
          const away = Math.max(0, d);
          orbitCam(out, (portrait ? 21 : 13.5) * (1 + away * 1.4), 2.3 + d * 0.6, 0.5 + d * 0.08);   // elevada: el cinturón rodea al sol en vez de cruzar el texto
          aim(out, ORIGIN, (portrait ? 0.95 : 0.68) + away * 0.9, (portrait ? 0.78 : 0.1) + away * 0.25);
          return;
        }
        case 'belt': {
          // Vuelo rasante por fuera del cinturón: recorre los grupos de tecnologías al ritmo de la lista
          // (el ángulo compensa el giro del cinturón para seguir a sus rocas)
          out.fov = portrait ? 60 : 44;
          const phi = TECH_A0 - 0.5 + techA * TECH_STEP + d * 0.05 - beltGroup.rotation.y;
          const rc = ASTEROID_BELT.outer + (portrait ? 1.6 : 1.1);
          out.pos.set(Math.cos(phi) * rc, portrait ? 1.3 : 0.75, Math.sin(phi) * rc);
          const ahead = phi + 0.55;
          const rb = (ASTEROID_BELT.inner + ASTEROID_BELT.outer) / 2;
          vP.set(Math.cos(ahead) * rb, 0, Math.sin(ahead) * rb);
          aim(out, vP, portrait ? 0 : 0.3, portrait ? 0.42 : 0.05);
          return;
        }
        case 'trajectory':
          // El planeta propio y sus satélites; la cámara gira un poco con cada empleo
          computeFocusRig(home, 'right', 15, out, -0.45 + jobS * 0.2 + d * 0.06, 0.6);   // retrato: más arriba, lejos del texto
          return;
        case 'academy':
          computeFocusRig(home, 'right', 12.5, out, 0.75 + d * 0.3);   // otro lado: las lunas (estudios)
          return;
        case 'edge': {
          // Confín: el sistema casi de canto, pequeño y bajo, con el cometa cruzando
          out.fov = portrait ? 56 : 38;
          orbitCam(out, portrait ? 90 : 58, 0.95 + d * 0.3, 0.16);   // algo elevada: las ondas de señal se ven como elipses
          aim(out, ORIGIN, 0, portrait ? -0.86 : -0.88);
          return;
        }
        case 'deep': {
          out.fov = portrait ? 56 : 38;
          orbitCam(out, portrait ? 150 : 115, 1.3 + d * 0.2, 0.2);
          aim(out, ORIGIN, 0, portrait ? -0.86 : -0.82);
          return;
        }
        default: {
          const m = /^planet-(\d+)$/.exec(key);
          const i = m ? Number(m[1]) : -1;
          if (i >= 0 && i < N) computeFocus(i, out);
          else copyPose(overA, out);
        }
      }
    };

    const PA = makePose();
    const PB = makePose();
    const cur = makePose();
    const size = { w: 1, h: 1 };

    const resize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w < 2 || h < 2) return;
      size.w = w;
      size.h = h;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      computeOverview(camera.aspect);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // --- Paradas del viaje (medidas desde el DOM) ---
    let stops: CamStop[] = [];
    let anchors: (HTMLElement | null)[] = [];
    let techRows: number[] = [];
    let jobRows: number[] = [];
    let studyRows: number[] = [];
    let jobAnchors: HTMLElement[] = [];
    let studyAnchors: HTMLElement[] = [];
    // tops: en retrato se usa el inicio de cada bloque (la escena se ve en el hueco previo)
    const rowCentres = (sel: string, tops = false): number[] =>
      Array.from(document.querySelectorAll<HTMLElement>(sel)).map((el) => {
        const r = el.getBoundingClientRect();
        return r.top + window.scrollY + (tops ? 0 : r.height / 2);
      });
    let measureQueued = false;
    const measure = () => {
      measureQueued = false;
      stops = measureStops();
      anchors = rigs.map((_, i) => document.querySelector<HTMLElement>(`[data-cam="planet-${i}"] [data-anchor]`));
      techRows = rowCentres('[data-cam="belt"] [data-track]');
      const portraitRows = camera.aspect < 1;
      jobRows = rowCentres('[data-cam="trajectory"] [data-track]', portraitRows);
      studyRows = rowCentres('[data-cam="academy"] [data-track]', portraitRows);
      jobAnchors = Array.from(document.querySelectorAll<HTMLElement>('[data-cam="trajectory"] [data-anchor]'));
      studyAnchors = Array.from(document.querySelectorAll<HTMLElement>('[data-cam="academy"] [data-anchor]'));
    };
    /** Posición continua del centro de la ventana entre los centros de las filas (0..n-1). */
    const trackIndex = (centres: number[], vc: number): number => {
      const n = centres.length;
      if (n < 2 || vc <= centres[0]) return 0;
      if (vc >= centres[n - 1]) return n - 1;
      let j = 0;
      while (j < n - 2 && vc >= centres[j + 1]) j++;
      return j + (vc - centres[j]) / Math.max(1, centres[j + 1] - centres[j]);
    };
    const queueMeasure = () => {
      if (measureQueued) return;
      measureQueued = true;
      requestAnimationFrame(measure);
    };
    measure();
    const bodyRo = new ResizeObserver(queueMeasure);
    bodyRo.observe(document.body);
    window.addEventListener('resize', queueMeasure);
    const lateMeasures = [600, 2000, 5000].map((ms) => window.setTimeout(queueMeasure, ms));

    // --- HUD: retículas sobre los cuerpos enfocados y líneas guía hasta su texto ([data-anchor]) ---
    interface HudSlot {
      g: SVGGElement;
      ring: SVGCircleElement;
      ticks: SVGCircleElement;
      lead: SVGPolylineElement;
      dot: SVGCircleElement;
      shown: boolean;
      color: string;
      leadOp: string;
    }
    const hudSlots: HudSlot[] = [];
    hudRef.current?.querySelectorAll<SVGGElement>('[data-slot]').forEach((g) => {
      const ring = g.querySelector<SVGCircleElement>('[data-hud="ring"]');
      const ticks = g.querySelector<SVGCircleElement>('[data-hud="ticks"]');
      const lead = g.querySelector<SVGPolylineElement>('[data-hud="lead"]');
      const dot = g.querySelector<SVGCircleElement>('[data-hud="dot"]');
      if (ring && ticks && lead && dot) hudSlots.push({ g, ring, ticks, lead, dot, shown: false, color: '', leadOp: '' });
    });
    interface HudReq { pos: THREE.Vector3; radius: number; anchor: HTMLElement | null; w: number; color: string }
    const hudReqs: HudReq[] = hudSlots.map(() => ({ pos: new THREE.Vector3(), radius: 1, anchor: null, w: 0, color: '#ffffff' }));
    const hudRects: (DOMRect | null)[] = hudSlots.map(() => null);
    let hudUsed = 0;
    const requestHud = (pos: THREE.Vector3, radius: number, anchor: HTMLElement | null, w: number, color: string) => {
      if (hudUsed >= hudReqs.length || w < 0.01) return;
      const r = hudReqs[hudUsed++];
      r.pos.copy(pos);
      r.radius = radius;
      r.anchor = anchor;
      r.w = w;
      r.color = color;
    };
    const hideSlot = (slot: HudSlot) => {
      if (!slot.shown) return;
      slot.g.style.opacity = '0';
      slot.shown = false;
    };
    const flushHud = (time: number) => {
      // Primero todas las lecturas de layout y después las escrituras (sin reflujos forzados)
      for (let n = 0; n < hudUsed; n++) hudRects[n] = hudReqs[n].anchor ? hudReqs[n].anchor!.getBoundingClientRect() : null;
      for (let n = 0; n < hudSlots.length; n++) {
        const slot = hudSlots[n];
        const req = hudReqs[n];
        if (n >= hudUsed || !inFront(req.pos)) {
          hideSlot(slot);
          continue;
        }
        vCam.setFromMatrixColumn(camera.matrixWorld, 0);
        v.copy(req.pos).project(camera);
        vTmp.copy(req.pos).addScaledVector(vCam, req.radius).project(camera);
        const cx = (v.x * 0.5 + 0.5) * size.w;
        const cy = (-v.y * 0.5 + 0.5) * size.h;
        const rpx = Math.hypot((vTmp.x - v.x) * 0.5 * size.w, (vTmp.y - v.y) * 0.5 * size.h);
        const ringR = rpx * 1.18 + 10;
        const tickR = ringR + 12;
        const k = smootherstep(Math.min(1, req.w));
        const ringC = Math.PI * 2 * ringR;
        slot.ring.setAttribute('cx', cx.toFixed(1));
        slot.ring.setAttribute('cy', cy.toFixed(1));
        slot.ring.setAttribute('r', ringR.toFixed(1));
        slot.ring.style.strokeDasharray = `${ringC}`;
        slot.ring.style.strokeDashoffset = `${ringC * (1 - k)}`;
        const tickC = Math.PI * 2 * tickR;
        slot.ticks.setAttribute('cx', cx.toFixed(1));
        slot.ticks.setAttribute('cy', cy.toFixed(1));
        slot.ticks.setAttribute('r', tickR.toFixed(1));
        slot.ticks.style.strokeDasharray = `5 ${(tickC / 8 - 5).toFixed(2)}`;
        slot.ticks.setAttribute('transform', `rotate(${(((time * 9) + n * 40) % 360).toFixed(2)} ${cx.toFixed(1)} ${cy.toFixed(1)})`);

        // Línea guía: solo hacia anclas visibles (se desvanece junto a los bordes de la ventana)
        const ar = hudRects[n];
        let leadVis = 0;
        if (ar && (ar.width > 0 || ar.height > 0)) {
          const ax = ar.left + ar.width / 2;
          const ay = ar.top + ar.height / 2;
          leadVis = THREE.MathUtils.clamp(Math.min(ay - 64, size.h - 24 - ay) / 90, 0, 1);
          if (leadVis > 0) {
            const dx = ax - cx;
            const dy = ay - cy;
            const d = Math.max(1, Math.hypot(dx, dy));
            const sx = cx + (dx / d) * (tickR + 6);
            const sy = cy + (dy / d) * (tickR + 6);
            // Tramo final recto hacia el texto (horizontal en escritorio, vertical en móvil)
            const horiz = Math.abs(dx) > Math.abs(dy);
            const ex = horiz ? ax - Math.sign(dx) * 40 : ax;
            const ey = horiz ? ay : ay - Math.sign(dy) * 40;
            const tx = horiz ? ax - Math.sign(dx) * 9 : ax;
            const ty = horiz ? ay : ay - Math.sign(dy) * 9;
            const leadLen = Math.hypot(ex - sx, ey - sy) + Math.hypot(tx - ex, ty - ey);
            slot.lead.setAttribute('points', `${sx.toFixed(1)},${sy.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`);
            slot.lead.style.strokeDasharray = `${leadLen}`;
            slot.lead.style.strokeDashoffset = `${leadLen * (1 - k)}`;
            slot.dot.setAttribute('cx', sx.toFixed(1));
            slot.dot.setAttribute('cy', sy.toFixed(1));
          }
        }
        const leadOp = leadVis.toFixed(2);
        if (slot.leadOp !== leadOp) {
          slot.leadOp = leadOp;
          slot.lead.style.opacity = leadOp;
          slot.dot.style.opacity = leadOp;
        }
        if (slot.color !== req.color) {
          slot.color = req.color;
          slot.g.style.color = req.color;
        }
        slot.g.style.opacity = String(Math.min(1, req.w * 1.4));
        slot.shown = true;
      }
      hudUsed = 0;
    };

    // --- Luz de la escena ---
    const colA = new THREE.Color();
    const colB = new THREE.Color();
    const sceneCol = new THREE.Color();
    const rootStyle = document.documentElement.style;
    let lastLight = '';
    const applySceneLight = (keyA: string, keyB: string, e: number) => {
      colorForStop(keyA, colA);
      colorForStop(keyB, colB);
      sceneCol.copy(colA).lerp(colB, e);
      nebMat.color.copy(WHITE).lerp(sceneCol, 0.55);
      // La interfaz solo cambia de luz al cambiar de parada (una escritura, el CSS la anima):
      // escribir una variable de :root cada frame recalcularía los estilos de toda la página
      const light = `#${colorForStop(e < 0.5 ? keyA : keyB, colA).getHexString()}`;
      if (light === lastLight) return;
      lastLight = light;
      rootStyle.setProperty('--scene-light', light);
    };

    // --- Interacción (eventos globales: el contenido está por encima del canvas) ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const mouse = { x: 0, y: 0, cx: -1, cy: -1, moved: false };
    let overLive = 0;   // peso de la vista general (planetas seleccionables)

    const setHover = (i: number) => {
      if (hoverRef.current === i) return;
      hoverRef.current = i;
      setHovered(i);
      document.documentElement.style.cursor = i >= 0 ? 'pointer' : '';
    };
    const labelAt = (cx: number, cy: number): number => {
      for (let i = 0; i < labelRefs.current.length; i++) {
        const el = labelRefs.current[i];
        if (!el || Number(el.style.opacity) < 0.2) continue;
        const r = el.getBoundingClientRect();
        if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return i;
      }
      return -1;
    };
    const pick = (cx: number, cy: number): number => {
      if (overLive <= 0.5) return -1;
      const li = labelAt(cx, cy);
      if (li >= 0) return li;
      pointer.set((cx / size.w) * 2 - 1, -(cy / size.h) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(meshes, false)[0];
      return hit ? rigs.findIndex((rg) => rg.mesh === hit.object) : -1;
    };
    const onMove = (e: PointerEvent) => {
      mouse.x = (e.clientX / size.w) * 2 - 1;
      mouse.y = -(e.clientY / size.h) * 2 + 1;
      mouse.cx = e.clientX;
      mouse.cy = e.clientY;
      mouse.moved = true;
    };
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      if (target && target.closest(INTERACTIVE)) return;
      const i = pick(e.clientX, e.clientY);
      if (i < 0) return;
      const el = document.getElementById(`project-${projectsRef.current[i]?.id}`);
      if (el) scrollToCentered(el);
    };
    if (finePointer) window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('click', onClick);

    // --- Intro al cargar ---
    const ctx = gsap.context(() => {
      if (reduced) return;
      gsap.timeline({ delay: 0.15 })
        .to(intro, { dolly: 0, duration: 3.2, ease: 'expo.out' }, 0)
        .to(intro, { sun: 1, duration: 1.8, ease: 'elastic.out(1, 0.6)' }, 0.2)
        .to(intro, { halo: 1, duration: 1.6 }, 0.3)
        .to(intro, { orbit: 1, duration: 1.4 }, 0.7)
        .to(pops, { v: 1, duration: 1.1, ease: 'back.out(2)', stagger: 0.15 }, 0.9)
        .to(intro, { labels: 1, duration: 1.0 }, 1.3);
    });

    // --- Bucle ---
    const mouseMotionScale = reduced ? 0 : 1;
    const j0 = journeyState(stops, window.scrollY, window.innerHeight);
    let s = j0.value;
    let sRaw = j0.raw;
    const fw: number[] = Array.from({ length: N }, () => 0);
    let time = 0;
    let running = false;
    let raf = 0;
    let last = 0;
    // Medición de rendimiento para la resolución adaptativa
    let perfAcc = 0;
    let perfFrames = 0;
    let fastWindows = 0;
    const minFrame = lowEnd ? 1 / 32 : 0;   // gama baja: ~30 fps
    let skipAcc = 0;

    const inFront = (p: THREE.Vector3): boolean => {
      vCam.copy(p).applyMatrix4(camera.matrixWorldInverse);
      return vCam.z < -0.05;
    };
    // ¿El planeta (centro c, radio r) tapa al punto b visto desde a?
    const occludedBy = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, r: number): boolean => {
      if (a.distanceTo(c) >= a.distanceTo(b)) return false;
      vAB.subVectors(b, a);
      const len2 = vAB.lengthSq();
      if (len2 < 1e-8) return false;
      const tt = THREE.MathUtils.clamp(vTmp.subVectors(c, a).dot(vAB) / len2, 0, 1);
      vClose.copy(a).addScaledVector(vAB, tt);
      return vClose.distanceTo(c) < r;
    };

    /** Interpola en coordenadas cilíndricas (radio, ángulo por el camino corto, altura). */
    const lerpAround = (a: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) => {
      const ra = Math.hypot(a.x, a.z);
      const rb = Math.hypot(b.x, b.z);
      if (ra < 0.5 || rb < 0.5) {
        out.lerpVectors(a, b, t);
        return;
      }
      const ta = Math.atan2(a.z, a.x);
      let dTh = Math.atan2(b.z, b.x) - ta;
      if (dTh > Math.PI) dTh -= Math.PI * 2;
      else if (dTh < -Math.PI) dTh += Math.PI * 2;
      const r = ra + (rb - ra) * t;
      const th = ta + dTh * t;
      out.set(Math.cos(th) * r, a.y + (b.y - a.y) * t, Math.sin(th) * r);
    };

    const adaptQuality = (dt: number) => {
      perfAcc += dt;
      perfFrames++;
      if (perfFrames < 45) return;
      const avg = perfAcc / perfFrames;
      perfAcc = 0;
      perfFrames = 0;
      if (avg > 1 / 42 && dpr > minDpr) {
        dpr = Math.max(minDpr, dpr - 0.15);
        fastWindows = 0;
      } else if (avg < 1 / 57 && dpr < maxDpr) {
        if (++fastWindows < 4) return;   // histéresis: sube despacio
        dpr = Math.min(maxDpr, dpr + 0.1);
        fastWindows = 0;
      } else return;
      renderer.setPixelRatio(dpr);
      renderer.setSize(size.w, size.h, false);
      starMat.uniforms.uPR.value = dpr;
      tailMat.uniforms.uPR.value = dpr;
      galMat.uniforms.uPR.value = dpr;
    };

    const frame = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const rawDt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      if (minFrame > 0) {
        skipAcc += rawDt;
        if (skipAcc < minFrame) return;
      }
      const dt = minFrame > 0 ? Math.min(skipAcc, 0.1) : rawDt;
      skipAcc = 0;
      time += dt;
      if (!reduced) adaptQuality(dt);
      const t = time * (reduced ? 0 : 1);
      const motion = reduced ? 0 : 1;

      // Viaje: valor continuo suavizado
      const jt = journeyState(stops, window.scrollY, window.innerHeight);
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 5);
      s += (jt.value - s) * ease;
      sRaw += (jt.raw - sRaw) * ease;
      const k = Math.max(0, Math.min(Math.floor(s), Math.max(0, stops.length - 1)));
      const f = s - k;
      const keyA = stops[k]?.pose ?? 'approach';
      const keyB = stops[k + 1]?.pose ?? keyA;

      // Pesos por tipo de parada
      let maxFocus = 0;
      for (let i = 0; i < N; i++) fw[i] = 0;
      let overW = 0;
      let beltW = 0;
      let sunW = 0;
      let trajW = 0;
      let acadW = 0;
      let edgeW = 0;
      let galW = 0;
      const weigh = (key: string, w: number) => {
        if (key === 'galaxy') galW = Math.max(galW, w);
        if (key === 'overview' || key === 'overview-end') overW = Math.max(overW, w);
        if (key === 'belt') beltW = Math.max(beltW, w);
        if (key === 'sun') sunW = Math.max(sunW, w);
        if (key === 'trajectory') trajW = Math.max(trajW, w);
        if (key === 'academy') acadW = Math.max(acadW, w);
        if (key === 'edge') edgeW = Math.max(edgeW, w);
        const m = /^planet-(\d+)$/.exec(key);
        if (m && Number(m[1]) < N) fw[Number(m[1])] = Math.max(fw[Number(m[1])], w);
      };
      weigh(keyA, stopWeight(k, s));
      if (stops[k + 1]) weigh(keyB, stopWeight(k + 1, s));
      for (let i = 0; i < N; i++) {
        fw[i] = Math.max(0, fw[i] * 2 - 1);   // foco solo cerca de la parada
        maxFocus = Math.max(maxFocus, fw[i]);
      }
      const acadF = Math.max(0, acadW * 2 - 1);
      const trajF = Math.max(0, trajW * 2 - 1);
      const homeF = Math.max(acadF, trajF);
      maxFocus = Math.max(maxFocus, homeF);
      overLive = overW;
      const labelW = Math.max(0, overW * 2 - 1);
      const portrait = camera.aspect < 1;

      // Bloque que se está leyendo en cada parada (guía la cámara de forma continua)
      const vcDoc = window.scrollY + window.innerHeight / 2;
      const follow = reduced ? 1 : 1 - Math.exp(-dt * 3.2);
      const techTarget = groupHover >= 0 && beltW > 0.5 ? groupHover : trackIndex(techRows, vcDoc);
      techA += (techTarget - techA) * follow;
      jobS += (trackIndex(jobRows, vcDoc) - jobS) * follow;
      studyS = trackIndex(studyRows, vcDoc);

      // Sol y entorno
      sunUniforms.uTime.value = t;
      flareUniforms.uTime.value = t;
      starMat.uniforms.uTime.value = t;
      sun.rotation.y += dt * 0.05 * motion;
      sunGroup.scale.setScalar(Math.max(0.001, intro.sun));
      haloMat.opacity = intro.halo;
      bloomMat.opacity = 0.16 * intro.halo;
      beltGroup.rotation.y += dt * 0.02 * motion;
      // Rocas cercanas encogidas salvo cuando el cinturón es la parada (ahí se ven de cerca)
      // En la parada del sol las rocas se reducen para no competir con el texto
      beltMat.uniforms.uNear.value = THREE.MathUtils.lerp(6, 2.4, beltW);
      beltMat.uniforms.uScale.value = 1 - 0.65 * Math.max(sunW, maxFocus * 0.85);
      techMat.uniforms.uScale.value = beltMat.uniforms.uScale.value;

      // Lo que hago: el cúmulo que se lee (o se señala) se enciende y crece un poco
      const techLight = 0.3 + 0.7 * beltW;
      const kGlow = 1 - Math.exp(-dt * 6);
      for (let g = 0; g < capCount; g++) {
        const prox = Math.max(0, 1 - Math.abs(techA - g) * 1.5);
        const target = Math.max(prox, groupHover === g ? 1 : 0);
        capGlow[g] += (target - capGlow[g]) * kGlow;
      }
      for (let idx = 0; idx < techCount; idx++) {
        const tb = techBase[idx];
        const glow = capGlow[tb.group];
        dummy.position.copy(tb.pos);
        dummy.rotation.set(tb.rx + t * tb.spin * 0.4, tb.ry + t * tb.spin, 0);
        dummy.scale.setScalar(tb.size * (1 + glow * 0.35));
        dummy.updateMatrix();
        techRocks.setMatrixAt(idx, dummy.matrix);
        // Apagadas se parecen a las rocas del cinturón; encendidas toman el color de su capacidad
        techCol.copy(BELT_TINT_REL).lerp(tb.color, 0.3 + 0.7 * glow);
        techRocks.setColorAt(idx, techCol.multiplyScalar(techLight * (0.55 + glow * 0.8)));
      }
      techRocks.instanceMatrix.needsUpdate = true;
      if (techRocks.instanceColor) techRocks.instanceColor.needsUpdate = true;

      cometOrbitMat.opacity = 0.03 * intro.orbit;

      // Señal: ondas automáticas en el confín del sistema (y al tocar los botones de contacto)
      clock = time;
      if (edgeW > 0.45 && time - lastPulse > 3.6) firePulse();
      pulses.forEach((p) => {
        if (p.age < 0) return;
        p.age += dt;
        const life = p.age / 3.4;
        if (life >= 1) {
          p.age = -1;
          p.mesh.visible = false;
          return;
        }
        p.mesh.scale.setScalar(3 + (1 - (1 - life) * (1 - life)) * 64);
        p.mat.uniforms.uOpacity.value = Math.pow(1 - life, 1.5) * 0.8;
      });
      nebula.rotation.y += dt * 0.004 * motion;
      stars.rotation.y += dt * 0.003 * motion;

      // Cometa
      cometM += (dt * motion * Math.PI * 2) / cometOrbit.period;
      if (cometM > Math.PI) cometM -= Math.PI * 2;
      cometPrev.copy(cometLocal);
      placeComet();
      cometHead.position.copy(cometLocal);
      comet.updateMatrixWorld();
      cometWorld.copy(cometLocal).applyMatrix4(comet.matrixWorld);
      const rSun = Math.max(1, cometWorld.length());
      (tailMat.uniforms.uHead.value as THREE.Vector3).copy(cometLocal);
      // Dirección anti-solar en coordenadas locales del plano orbital
      (tailMat.uniforms.uDir.value as THREE.Vector3).copy(cometLocal).normalize();
      if (cometPrev.distanceToSquared(cometLocal) > 1e-10) cometVel.subVectors(cometLocal, cometPrev).normalize();
      (tailMat.uniforms.uVel.value as THREE.Vector3).copy(cometVel);
      tailMat.uniforms.uLen.value = THREE.MathUtils.clamp(140 / rSun, 2.5, 15);
      tailMat.uniforms.uTime.value = t;
      cometHead.scale.setScalar(THREE.MathUtils.clamp(26 / rSun, 0.9, 3.2));

      // Planetas y lunas
      const updateRig = (rig: PlanetRig, focus: number, hoverTarget: number) => {
        const cfg = rig.cfg;
        rig.hover += (hoverTarget - rig.hover) * (1 - Math.exp(-dt * 10));
        rig.focus = focus;
        const slow = 1 - 0.92 * focus;   // 8 % de velocidad mientras está enfocado
        rig.angle += dt * cfg.speed * slow * motion;
        rig.pivot.position.set(Math.cos(rig.angle) * cfg.orbit, 0, Math.sin(rig.angle) * cfg.orbit);
        // Un planeta que pasa rozando la cámara (p. ej. en el cinturón) se encoge en vez de llenar la pantalla
        const near = THREE.MathUtils.smoothstep(rig.pivot.position.distanceTo(camera.position), cfg.radius * 2.5, cfg.radius * 6);
        const pop = Math.max(0.001, rig.pop.v * near);
        rig.pivot.scale.setScalar(pop);
        const hs = 1 + rig.hover * 0.22;
        rig.mesh.scale.setScalar(hs);
        rig.mesh.rotation.y += dt * 0.25 * motion;
        if (rig.cloud) rig.cloud.rotation.y += dt * 0.06 * motion;

        rig.mat.uniforms.uTime.value = t;
        rig.mat.uniforms.uHover.value = rig.hover;
        rig.mat.uniforms.uFocus.value = focus;
        rig.atmoMat.uniforms.uBoost.value = rig.hover * 0.7 + focus * 0.6;
        if (rig.cloudMat) rig.cloudMat.uniforms.uTime.value = t;
        if (rig.ringMat) rig.ringMat.uniforms.uPR.value = cfg.radius * hs * pop;

        const act = Math.max(rig.hover, focus);
        rig.orbitMat.opacity = (0.13 + rig.hover * 0.4) * (1 - maxFocus * 0.8) * intro.orbit;
        rig.orbitMat.color.copy(rig.accent).lerp(WHITE, 0.2 + act * 0.5);

        rig.moons.forEach((m) => {
          m.angle += dt * m.speed * slow * motion;
          m.mesh.position.set(Math.cos(m.angle) * m.radius, 0, Math.sin(m.angle) * m.radius);
          m.orbitMat.opacity = (0.03 + focus * 0.13) * intro.orbit;
        });
      };
      rigs.forEach((rig, i) => updateRig(rig, fw[i], overLive > 0.5 && hoverRef.current === i ? 1 : 0));
      updateRig(home, homeF, 0);

      // Satélites: orbitan el planeta propio; en la parada de experiencia se reúnen del lado de la cámara
      // (repartidos y sin quedar tapados por el planeta) y el que se lee se enciende
      home.pivot.updateMatrixWorld(true);
      satellites.forEach((st, k) => {
        st.glow += ((trajF > 0.01 && Math.abs(jobS - k) < 0.5 ? 1 : 0) - st.glow) * kGlow;
        st.angle += dt * st.speed * (1 - 0.95 * homeF) * motion;
        if (trajF > 0.01) {
          satLocal.copy(camera.position);
          st.orbitG.worldToLocal(satLocal);
          const target = Math.atan2(satLocal.z, satLocal.x) + (k - (jobCount - 1) / 2) * 0.95;
          let diff = target - st.angle;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          st.angle += diff * trajF * (reduced ? 1 : 1 - Math.exp(-dt * 2.2));
        }
        st.sat.position.set(Math.cos(st.angle) * st.radius, 0, Math.sin(st.angle) * st.radius);
        st.sat.rotation.set(0, -st.angle, 0);
        st.sat.scale.setScalar(1.5 * (1 + st.glow * 0.3));
        st.lineMat.opacity = (0.05 + trajW * (0.08 + st.glow * 0.3)) * intro.orbit;
        st.beaconMat.opacity = (0.35 + 0.65 * st.glow) * (0.6 + 0.4 * Math.sin(t * 3 + k * 2)) * intro.orbit;
        st.beacon.scale.setScalar(0.35 + st.glow * 0.45);
      });

      system.updateMatrixWorld(true);
      allRigs.forEach((rig) => {
        rig.rot.setFromMatrix4(rig.mesh.matrixWorld);
        // Centro del planeta en mundo para la sombra sobre el anillo
        if (rig.ringMat) rig.mesh.getWorldPosition(rig.ringMat.uniforms.uPC.value as THREE.Vector3);
      });

      // Cámara: interpolación entre la parada k y la k + 1, con reposo en cada parada
      const e = smootherstep(THREE.MathUtils.clamp(f, 0, 1));
      const drift = THREE.MathUtils.clamp(sRaw - k, -1, 1);
      poseFor(keyA, drift, PA);
      if (e > 1e-4) {
        poseFor(keyB, drift - 1, PB);
        // Interpolación cilíndrica alrededor del sol: la cámara lo rodea en vez de atravesarlo
        lerpAround(PA.pos, PB.pos, e, cur.pos);
        if (keyB !== keyA) {
          const hop = Math.sin(Math.PI * e);
          const rr = Math.hypot(cur.pos.x, cur.pos.z);
          if (rr > 0.5 && rr < SAFE_R) {
            const k2 = 1 + ((SAFE_R - rr) * hop) / rr;
            cur.pos.x *= k2;
            cur.pos.z *= k2;
          }
          cur.pos.y += hop * Math.min(8, 2 + PA.pos.distanceTo(PB.pos) * 0.25);   // arco de vuelo
        }
        lerpAround(PA.look, PB.look, e, cur.look);
        cur.fov = PA.fov + (PB.fov - PA.fov) * e;
      } else {
        copyPose(PA, cur);
      }
      applySceneLight(keyA, keyB, e);
      // Intro: la cámara llega desde más lejos por la misma línea de visión
      camera.position.copy(cur.pos).sub(cur.look).multiplyScalar(1 + intro.dolly * 0.9).add(cur.look);
      const par = cur.pos.distanceTo(cur.look) * 0.025 * mouseMotionScale;
      camera.position.x += mouse.x * par * 1.2;
      camera.position.y += mouse.y * par * 0.8;
      camera.lookAt(cur.look);

      // Hiperespacio: estelas y apertura de lente según la velocidad real de la cámara
      if (!camPrevSet) {
        camPrev.copy(camera.position);
        camPrevSet = true;
      }
      const camSpeed = dt > 0 ? camera.position.distanceTo(camPrev) / dt : 0;
      camPrev.copy(camera.position);
      const warpTarget = reduced ? 0 : THREE.MathUtils.smoothstep(camSpeed, 10, 80);
      warp += (warpTarget - warp) * (1 - Math.exp(-dt * (warpTarget > warp ? 5 : 2.5)));
      warpLines.visible = warp > 0.01;
      warpMat.uniforms.uWarp.value = warp;
      warpMat.uniforms.uTravel.value += dt * (30 + Math.min(camSpeed, 400) * 0.9);
      const lens = cur.fov + warp * 9;
      if (Math.abs(camera.fov - lens) > 1e-3) {
        camera.fov = lens;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();

      // El cielo lejano (nebulosa y estrellas) acompaña a la cámara: también fuera de la galaxia
      nebula.position.copy(camera.position);
      stars.position.copy(camera.position);
      // Galaxia: plena desde fuera; desde dentro del sistema queda como una banda tenue
      const camR = camera.position.length();
      const galOut = THREE.MathUtils.smoothstep(camR, 70, 320);
      galMat.uniforms.uTime.value = t;
      galMat.uniforms.uOpacity.value = 0.22 + 0.78 * galOut;
      diskMat.opacity = 0.9 * galOut;
      bulgeMat.opacity = 0.35 + 0.65 * galOut;
      disk.visible = galOut > 0.01;

      // Hover (solo en la vista general y con puntero fino)
      if (mouse.moved) {
        mouse.moved = false;
        setHover(overLive > 0.5 ? pick(mouse.cx, mouse.cy) : -1);
      } else if (overLive <= 0.5 && hoverRef.current >= 0) setHover(-1);

      // Retícula y línea guía del planeta enfocado
      let fi = -1;
      let fMax = 0;
      for (let i = 0; i < N; i++) {
        if (fw[i] > fMax) {
          fMax = fw[i];
          fi = i;
        }
      }
      if (fi >= 0) {
        const rig = rigs[fi];
        rig.mesh.getWorldPosition(vHud);
        requestHud(vHud, rig.cfg.radius * 1.12 * (1 + rig.hover * 0.22), anchors[fi], fMax * intro.labels, rig.cfg.accent);
      }
      // Formación: una retícula por luna (en retrato, solo la del estudio que se lee)
      if (acadF > 0.01) {
        home.pivot.getWorldPosition(vP);
        home.moons.forEach((m, mi) => {
          if (portrait && Math.round(studyS) !== mi) return;
          m.mesh.getWorldPosition(vHud);
          if (occludedBy(camera.position, vHud, vP, HOME_PLANET.radius)) return;
          requestHud(vHud, m.size, studyAnchors[mi] ?? null, acadF * intro.labels, HOME_PLANET.accent);
        });
      }
      // Galaxia: retícula sobre el sol, el destino del viaje
      const galF = Math.max(0, galW * 2 - 1);
      if (galF > 0.01) requestHud(ORIGIN, 2.6, null, galF * intro.labels, '#c4b5fd');
      // Experiencia: el satélite del empleo que se lee
      if (trajF > 0.01) {
        const kk = THREE.MathUtils.clamp(Math.round(jobS), 0, jobCount - 1);
        const st = satellites[kk];
        if (st) {
          st.sat.getWorldPosition(vHud);
          home.pivot.getWorldPosition(vP);
          if (!occludedBy(camera.position, vHud, vP, HOME_PLANET.radius)) {
            requestHud(vHud, 0.55, jobAnchors[kk] ?? null, trajF * intro.labels, TRAJECTORY_ACCENT);
          }
        }
      }
      flushHud(t);

      // Etiquetas de planetas (solo en la vista general)
      rigs.forEach((rig, i) => {
        const lab = labelRefs.current[i];
        if (!lab) return;
        const op = intro.labels * labelW;
        if (op < 0.01) {
          if (lab.style.opacity !== '0') lab.style.opacity = '0';
          return;
        }
        const pop = Math.max(0.001, rig.pop.v);
        const hs = 1 + rig.hover * 0.22;
        rig.pivot.getWorldPosition(v);
        const front = inFront(v);
        v.y += rig.cfg.radius * hs * pop + 0.5;
        v.project(camera);
        const half = lab.offsetWidth / 2 + 8;
        const x = THREE.MathUtils.clamp((v.x * 0.5 + 0.5) * size.w, half, size.w - half);
        const y = (-v.y * 0.5 + 0.5) * size.h;
        lab.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
        lab.style.opacity = String(front ? op : 0);
      });

      // Etiquetas de capacidades: una por cúmulo, solo la que se lee (o se señala)
      const capVis = beltW * intro.labels;
      for (let g = 0; g < capCount; g++) {
        const el = capLabelRefs.current[g];
        if (!el) continue;
        const op = capVis * capGlow[g];
        if (op < 0.03) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }
        v.copy(capCentres[g]);
        v.y += 0.75;
        v.applyMatrix4(beltGroup.matrixWorld);
        if (!inFront(v) || v.distanceTo(camera.position) > 16) {
          el.style.opacity = '0';
          continue;
        }
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * size.w;
        const y = (-v.y * 0.5 + 0.5) * size.h;
        el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        el.style.opacity = Math.min(1, op).toFixed(3);
      }

      // Etiquetas de empleos junto a cada satélite (fuera del planeta y del lado de la cámara)
      home.pivot.getWorldPosition(vP);
      for (let k = 0; k < jobCount; k++) {
        const el = jobLabelRefs.current[k];
        if (!el) continue;
        const op = trajF * intro.labels;
        if (op < 0.03) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          continue;
        }
        satellites[k].sat.getWorldPosition(v);
        if (!inFront(v) || occludedBy(camera.position, v, vP, HOME_PLANET.radius)) {
          el.style.opacity = '0';
          continue;
        }
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * size.w;
        const y = (-v.y * 0.5 + 0.5) * size.h;
        el.style.transform = `translate(-50%, 0) translate(${x.toFixed(1)}px, ${(y + 30).toFixed(1)}px)`;
        el.style.opacity = (op * (0.45 + 0.55 * satellites[k].glow)).toFixed(3);
      }

      // Etiquetas de las lunas del planeta propio (estudios)
      home.pivot.getWorldPosition(vP);
      home.moons.forEach((m, mi) => {
        const el = studyLabelRefs.current[mi];
        if (!el) return;
        if (acadW < 0.02) {
          if (el.style.opacity !== '0') el.style.opacity = '0';
          return;
        }
        m.mesh.getWorldPosition(v);
        const vis = inFront(v) && !occludedBy(camera.position, v, vP, HOME_PLANET.radius) ? 1 : 0;
        const op = acadF * intro.labels * vis;
        if (op < 0.02) {
          el.style.opacity = '0';
          return;
        }
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * size.w;
        const y = (-v.y * 0.5 + 0.5) * size.h;
        el.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${(y - 34).toFixed(1)}px)`;
        el.style.opacity = op.toFixed(3);
      });

      // Nombre del planeta propio (llegada desde la aproximación hasta la formación)
      const homeLab = homeLabelRef.current;
      if (homeLab) {
        const op = Math.max(homeF, trajW * 0.8, acadW * 0.8) * intro.labels;
        if (op < 0.02) {
          if (homeLab.style.opacity !== '0') homeLab.style.opacity = '0';
        } else {
          home.pivot.getWorldPosition(v);
          const front = inFront(v);
          v.y += HOME_PLANET.radius * 1.9;
          v.project(camera);
          const x = (v.x * 0.5 + 0.5) * size.w;
          const y = (-v.y * 0.5 + 0.5) * size.h;
          homeLab.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
          homeLab.style.opacity = front ? Math.min(1, op).toFixed(3) : '0';
        }
      }

      // Etiqueta del destino junto a la retícula
      const dest = destRef.current;
      if (dest) {
        const op = galF * intro.labels;
        if (op < 0.02) {
          if (dest.style.opacity !== '0') dest.style.opacity = '0';
        } else {
          v.set(0, 0, 0).project(camera);
          const x = (v.x * 0.5 + 0.5) * size.w;
          const y = (-v.y * 0.5 + 0.5) * size.h;
          // A la derecha de la retícula; si no cabe, debajo y centrada
          const dw = dest.offsetWidth;
          const right = x + 30 + dw < size.w - 12;
          const lx = right ? x + 30 : THREE.MathUtils.clamp(x - dw / 2, 12, size.w - dw - 12);
          const ly = right ? y - 9 : y + 30;
          dest.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`;
          dest.style.opacity = op.toFixed(3);
        }
      }

      renderer.render(scene, camera);
    };

    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) start();

    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
      ro.disconnect();
      bodyRo.disconnect();
      lateMeasures.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('resize', queueMeasure);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('click', onClick);
      window.removeEventListener(CAPABILITY_EVENT, onCapability);
      window.removeEventListener(SIGNAL_EVENT, firePulse);
      document.documentElement.style.cursor = '';
      rootStyle.removeProperty('--scene-light');
      ctx.revert();
      owned.forEach((o) => o.dispose());
      belt.dispose();
      techRocks.dispose();
      renderer.dispose();
    };
  }, [projects.length, jobCount, studyCount, capCount]);

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none fixed inset-x-0 top-0 z-0 overflow-hidden"
      style={{ height: '100lvh' }}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" />
      {/* Viñeta suave para dar profundidad y legibilidad */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(140% 100% at 50% 40%, transparent 55%, rgba(4,3,10,0.7) 100%)' }} />

      {/* HUD (lo actualiza el bucle): una ranura por cuerpo enfocado, con el color de su parada */}
      <svg ref={hudRef} className="absolute inset-0 h-full w-full" fill="none">
        {[0, 1, 2].map((n) => (
          <g key={n} data-slot style={{ opacity: 0 }}>
            <circle data-hud="ring" stroke="currentColor" strokeOpacity={0.55} strokeWidth={1} />
            <circle data-hud="ticks" stroke="currentColor" strokeOpacity={0.8} strokeWidth={2} />
            <polyline data-hud="lead" stroke="currentColor" strokeOpacity={0.6} strokeWidth={1} />
            <circle data-hud="dot" r={2.5} fill="currentColor" />
          </g>
        ))}
      </svg>

      {/* Galaxia: el destino del viaje */}
      <span
        ref={destRef}
        className="absolute left-0 top-0 whitespace-nowrap font-mono text-[10px] uppercase tracking-[0.2em] text-violet-200/90 opacity-0"
        style={{ textShadow: '0 1px 8px rgba(4,5,11,0.95)' }}
      >
        {tr.ui.destination}
      </span>

      {/* Lo que hago: nombre de cada cúmulo del cinturón */}
      {capabilities.map((name, g) => {
        const color = CAPABILITY_COLORS[g % CAPABILITY_COLORS.length];
        return (
          <span
            key={name}
            ref={(el) => { capLabelRefs.current[g] = el; }}
            className="glass absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/90 opacity-0 md:text-[11px]"
            style={{ borderColor: `${color}66` }}
          >
            <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
            {name}
          </span>
        );
      })}

      {/* Planeta propio */}
      <span
        ref={homeLabelRef}
        className="absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap opacity-0"
        style={{ textShadow: '0 1px 10px rgba(4,5,11,0.95)' }}
      >
        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: HOME_PLANET.accent, boxShadow: `0 0 10px ${HOME_PLANET.accent}` }} />
        <span className="font-serif text-lg italic leading-none text-white md:text-xl">{tr.ui.homePlanet}</span>
      </span>

      {/* Experiencia: año y empresa bajo cada satélite */}
      {jobs.map((job, k) => (
        <span
          key={`${job.company}-${k}`}
          ref={(el) => { jobLabelRefs.current[k] = el; }}
          className="absolute left-0 top-0 hidden flex-col items-center whitespace-nowrap text-center opacity-0 md:flex"
          style={{ textShadow: '0 1px 8px rgba(4,5,11,0.95)' }}
        >
          <span className="font-mono text-[10px] tracking-[0.18em]" style={{ color: TRAJECTORY_ACCENT }}>
            {firstYear(job.date)}
          </span>
          <span className="mt-0.5 text-xs font-medium text-white/90">{shortName(job.company)}</span>
        </span>
      ))}

      {/* Estudios: lunas del planeta propio */}
      {studies.map((st, k) => (
        <span
          key={`${st.institution}-${k}`}
          ref={(el) => { studyLabelRefs.current[k] = el; }}
          className="glass absolute left-0 top-0 flex items-center gap-2 whitespace-nowrap rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-white/90 opacity-0"
        >
          <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: HOME_PLANET.accent, boxShadow: `0 0 8px ${HOME_PLANET.accent}` }} />
          {shortName(st.institution)}
        </span>
      ))}

      {projects.slice(0, planetCount).map((project, i) => {
        const cfg = PLANETS[i];
        const isHovered = hovered === i;
        return (
          <span
            key={project.id}
            ref={(el) => { labelRefs.current[i] = el; }}
            className={`glass absolute left-0 top-0 flex items-center gap-2.5 whitespace-nowrap rounded-full px-3 py-1 text-left opacity-0 transition-[background-color,border-color] duration-300 sm:px-3.5 sm:py-1.5 ${isHovered ? 'bg-white/10' : ''}`}
            style={{ borderColor: `${cfg.accent}${isHovered ? 'cc' : '55'}` }}
          >
            <span
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: cfg.accent, boxShadow: `0 0 10px ${cfg.accent}` }}
            />
            <span className="flex flex-col">
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary sm:block">
                {cfg.tag[language]}
              </span>
              <span className="block text-xs font-medium text-white sm:text-sm">{project.title}</span>
            </span>
          </span>
        );
      })}

    </div>
  );
};

export default Cosmos;
