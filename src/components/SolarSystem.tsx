'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Project } from '../utils/projects';
import { PLANETS, ASTEROID_BELT, planetSide, type PlanetConfig, type TourState } from '../utils/planets';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface SolarSystemProps {
  projects: Project[];
  tour: React.MutableRefObject<TourState>;
  language: 'es' | 'en';
  onSelect: (index: number) => void;   // click on a planet or its label
}

const MAX_MOONS = 6;
const OUTER_ORBIT = Math.max(...PLANETS.map((p) => p.orbit));
const FIT_BASE = 12.4;                                   // radio de referencia (deja aire para el HUD lateral)
const LANDSCAPE_SCALE = (OUTER_ORBIT + 0.8) / FIT_BASE;  // margen de 0.8 sobre la órbita exterior
const LANDSCAPE_Y = 9.5 * LANDSCAPE_SCALE;
const LANDSCAPE_Z = 27 * LANDSCAPE_SCALE;
const PORTRAIT_FIT = OUTER_ORBIT + 2.2;
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);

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
  float fbm(vec3 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise3(p); p *= 2.02; a *= 0.5; } return v; }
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
    float bumpK = uType < 0.5 ? 0.0 : (uType < 1.5 ? 0.22 : (uType < 2.5 ? 0.08 : 0.35));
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
  varying vec3 vN; varying vec3 vW;
  void main(){
#ifdef USE_INSTANCING
    mat4 im = instanceMatrix;
#else
    mat4 im = mat4(1.0);
#endif
    vec4 center = modelMatrix * im * vec4(0.0, 0.0, 0.0, 1.0);
    float near = smoothstep(1.2, 4.5, distance(cameraPosition, center.xyz));   // rocas junto a la cámara se encogen
    vec4 wp = modelMatrix * im * vec4(position * near, 1.0);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * mat3(im) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BELT_FRAG = /* glsl */ `
  uniform vec3 uTint; varying vec3 vN; varying vec3 vW;
  void main(){
    vec3 N = normalize(vN);
    vec3 L = normalize(-vW);
    float ndl = dot(N, L);
    vec3 V = normalize(cameraPosition - vW);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
    vec3 col = uTint * (0.3 + max(ndl, 0.0) * 1.0 + max(dot(N, V), 0.0) * 0.18) + vec3(1.0, 0.75, 0.5) * rim * max(ndl + 0.3, 0.0) * 0.35;
    gl_FragColor = vec4(col, 1.0);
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

const SolarSystem = ({ projects, tour, language, onSelect }: SolarSystemProps) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const moonLabelRefs = useRef<(HTMLSpanElement | null)[][]>([]);
  const hoverRef = useRef(-1);
  const [hovered, setHovered] = useState(-1);

  // Props leídas por el bucle sin re-ejecutar el efecto
  const latest = useRef({ tour, onSelect });
  latest.current = { tour, onSelect };

  const planetCount = Math.min(projects.length, PLANETS.length);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const N = Math.min(projects.length, PLANETS.length);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const seg = isMobile ? 48 : 96;
    const moonSeg = isMobile ? 16 : 24;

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

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.25 : 1.6));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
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

    // --- Intro (GSAP) ---
    const intro = {
      dolly: reduced ? 0 : 1,
      sun: reduced ? 1 : 0.001,
      halo: reduced ? 1 : 0,
      orbit: reduced ? 1 : 0,
      labels: reduced ? 1 : 0,
    };
    const pops: { v: number }[] = [];

    // --- Sol ---
    const sunGroup = new THREE.Group();
    system.add(sunGroup);
    const sunUniforms = { uTime: { value: 0 } };
    const flareUniforms = { uTime: { value: 0 } };
    const sun = new THREE.Mesh(
      track(new THREE.SphereGeometry(2.6, seg, seg)),
      track(new THREE.ShaderMaterial({ uniforms: sunUniforms, vertexShader: SUN_VERT, fragmentShader: SUN_FRAG }))
    );
    sunGroup.add(sun);
    const flare = new THREE.Mesh(
      track(new THREE.SphereGeometry(3.5, seg, seg)),
      track(new THREE.ShaderMaterial({
        uniforms: flareUniforms, vertexShader: SUN_VERT, fragmentShader: FLARE_FRAG,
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
      map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35,
    }));
    const bloom = new THREE.Sprite(bloomMat);
    bloom.scale.set(46, 46, 1);
    sunGroup.add(bloom);

    // --- Planetas, anillos, nubes, atmósfera, lunas ---
    const rigs: PlanetRig[] = [];
    for (let i = 0; i < N; i++) {
      const cfg = PLANETS[i];
      const seedBase = i * 7.31 + 1.7;
      const pivot = new THREE.Group();
      const tiltG = new THREE.Group();
      tiltG.rotation.z = cfg.tilt;             // inclinación axial
      pivot.add(tiltG);
      system.add(pivot);

      const rot = new THREE.Matrix3();
      const mat = track(new THREE.ShaderMaterial({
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
        const ring = new THREE.Mesh(track(new THREE.RingGeometry(inner, outer, 160, 1)), ringMat);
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

      // Lunas = tecnologías del proyecto
      const moons: MoonRig[] = [];
      const techs = projects[i].technologies.slice(0, MAX_MOONS);
      techs.forEach((_, m) => {
        const sd = seedBase + m * 13.7 + 3.1;
        const frac = techs.length > 1 ? m / (techs.length - 1) : 0.3;
        const orbitR = cfg.radius * (1.9 + frac * 1.5 + (hash01(sd) - 0.5) * 0.12);
        const moonR = cfg.radius * (0.09 + hash01(sd + 1) * 0.09);
        const incl = (hash01(sd + 2) - 0.5) * 1.0;
        const speed = (0.5 + hash01(sd + 3) * 0.6) * (hash01(sd + 4) > 0.5 ? 1 : -1);
        const angle = hash01(sd + 5) * Math.PI * 2;

        const mp = new THREE.Group();
        mp.rotation.x = incl;
        tiltG.add(mp);
        const moonMat = track(new THREE.ShaderMaterial({
          uniforms: {
            uTint: { value: new THREE.Color('#9b97a8').lerp(new THREE.Color(cfg.c), 0.35) },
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
        const mOrbitMat = track(new THREE.LineBasicMaterial({ color: cfg.c, transparent: true, opacity: 0.05, depthWrite: false }));
        mp.add(new THREE.LineLoop(track(new THREE.BufferGeometry().setFromPoints(mPts)), mOrbitMat));

        moons.push({ pivot: mp, mesh: moonMesh, orbitMat: mOrbitMat, radius: orbitR, speed, angle });
      });

      const pop = { v: reduced ? 1 : 0.001 };
      pops.push(pop);
      rigs.push({
        cfg, pivot, mesh, mat, rot, atmoMat, cloud, cloudMat, ringMat,
        orbitMat, accent, moons, angle: i * 1.9 + 0.6, hover: 0, focus: 0, pop,
      });
    }
    const meshes = rigs.map((r) => r.mesh);

    // --- Cinturón de asteroides (InstancedMesh con roca irregular) ---
    const beltCount = isMobile ? 220 : 700;
    const rockGeo = track(new THREE.IcosahedronGeometry(1, 1));
    {
      const pa = rockGeo.attributes.position as THREE.BufferAttribute;
      for (let vi = 0; vi < pa.count; vi++) {
        const x = pa.getX(vi);
        const y = pa.getY(vi);
        const z = pa.getZ(vi);
        const k = 0.8 + 0.4 * hashXYZ(x, y, z);   // mismo factor para vértices coincidentes
        pa.setXYZ(vi, x * k, y * k, z * k);
      }
      rockGeo.computeVertexNormals();
    }
    const beltMat = track(new THREE.ShaderMaterial({
      uniforms: { uTint: { value: new THREE.Color('#a49cc9') } },
      vertexShader: BELT_VERT, fragmentShader: BELT_FRAG,
    }));
    const belt = new THREE.InstancedMesh(rockGeo, beltMat, beltCount);
    const dummy = new THREE.Object3D();
    for (let k = 0; k < beltCount; k++) {
      const r = ASTEROID_BELT.inner + rand() * (ASTEROID_BELT.outer - ASTEROID_BELT.inner);
      const a = rand() * Math.PI * 2;
      dummy.position.set(Math.cos(a) * r, (rand() - 0.5) * 0.5, Math.sin(a) * r);
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      dummy.scale.setScalar(0.03 + Math.pow(rand(), 1.6) * 0.08);
      dummy.updateMatrix();
      belt.setMatrixAt(k, dummy.matrix);
    }
    belt.instanceMatrix.needsUpdate = true;
    system.add(belt);

    // --- Polvo / estrellas locales (cáscara lejana) ---
    const starCount = isMobile ? 500 : 1500;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starSeed = new Float32Array(starCount);
    const palette = [new THREE.Color('#c7d2fe'), new THREE.Color('#e9d5ff'), new THREE.Color('#fbcfe8'), new THREE.Color('#a5b4fc')];
    for (let k = 0; k < starCount; k++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const sr = Math.sqrt(1 - u * u);
      const R = 60 + rand() * 60;
      starPos[k * 3] = sr * Math.cos(th) * R;
      starPos[k * 3 + 1] = u * R;
      starPos[k * 3 + 2] = sr * Math.sin(th) * R;
      const c = palette[Math.floor(rand() * palette.length)];
      starCol[k * 3] = c.r;
      starCol[k * 3 + 1] = c.g;
      starCol[k * 3 + 2] = c.b;
      starSize[k] = 0.8 + rand() * 1.6;
      starSeed[k] = rand();
    }
    const starGeo = track(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
    const starMat = track(new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() } },
      vertexShader: STAR_VERT, fragmentShader: STAR_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    scene.add(new THREE.Points(starGeo, starMat));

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

    const computeFocus = (i: number, out: Pose) => {
      const rig = rigs[i];
      const portrait = camera.aspect < 1;
      rig.pivot.getWorldPosition(vT);
      const dist = rig.cfg.radius * (portrait ? 11.5 : 9.5) + (rig.cfg.ring ? rig.cfg.radius * 1.5 : 0);
      // Desde el lado del sol, girado ~62° alrededor de Y: iluminación 3/4 con terminador visible
      vDir.set(-vT.x, 0, -vT.z);
      if (vDir.lengthSq() < 1e-6) vDir.set(0, 0, 1);
      else vDir.normalize();
      vDir.applyAxisAngle(WORLD_UP, planetSide(i) === 'left' ? -1.08 : 1.08);
      const el = 0.32;
      out.pos.copy(vT).addScaledVector(vDir, dist * Math.cos(el));
      out.pos.y += dist * Math.sin(el);
      out.fov = portrait ? 56 : 38;

      vF.subVectors(vT, out.pos).normalize();
      vR.crossVectors(vF, WORLD_UP).normalize();
      vU.crossVectors(vR, vF).normalize();
      const halfH = dist * Math.tan(THREE.MathUtils.degToRad(out.fov / 2));
      out.look.copy(vT);
      if (portrait) {
        // Planeta en la parte superior (~32 % desde arriba)
        out.look.addScaledVector(vU, -halfH * 0.36);
      } else {
        // Planeta en su mitad (~28 % desde el borde)
        const sign = planetSide(i) === 'left' ? 1 : -1;
        out.look.addScaledVector(vR, sign * halfH * camera.aspect * 0.42);
      }
    };

    const poseFor = (idx: number, out: Pose) => {
      if (idx <= 0) copyPose(overA, out);
      else if (idx > N) copyPose(overB, out);
      else computeFocus(idx - 1, out);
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
      camera.fov = overA.fov;
      camera.updateProjectionMatrix();
      starMat.uniforms.uPR.value = renderer.getPixelRatio();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // --- Interacción ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const mouse = { x: 0, y: 0 };
    let ovLive = 1;   // peso de la vista general (1 = overview)

    const setHover = (i: number) => {
      if (hoverRef.current === i) return;
      hoverRef.current = i;
      setHovered(i);
      canvas.style.cursor = i >= 0 ? 'pointer' : '';
    };
    const pick = (cx: number, cy: number): number => {
      if (ovLive <= 0.5) return -1;
      const r = canvas.getBoundingClientRect();
      pointer.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(meshes, false)[0];
      return hit ? rigs.findIndex((rg) => rg.mesh === hit.object) : -1;
    };
    const onMove = (e: PointerEvent) => {
      const r = wrap.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      setHover(pick(e.clientX, e.clientY));
    };
    const onLeave = () => {
      mouse.x = 0;
      mouse.y = 0;
      setHover(-1);
    };
    const onClick = (e: MouseEvent) => {
      const i = pick(e.clientX, e.clientY);
      if (i >= 0) latest.current.onSelect(i);
    };
    wrap.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);

    // --- Intro al entrar en la sección ---
    const ctx = gsap.context(() => {
      if (reduced) return;
      const tl = gsap.timeline({ paused: true });
      tl.to(intro, { dolly: 0, duration: 2.6, ease: 'expo.out' }, 0)
        .to(intro, { sun: 1, duration: 1.6, ease: 'elastic.out(1, 0.6)' }, 0.1)
        .to(intro, { halo: 1, duration: 1.4 }, 0.2)
        .to(intro, { orbit: 1, duration: 1.2 }, 0.5)
        .to(pops, { v: 1, duration: 1.1, ease: 'back.out(2)', stagger: 0.15 }, 0.7)
        .to(intro, { labels: 1, duration: 1.0 }, 1.1);
      ScrollTrigger.create({ trigger: wrap, start: 'top 75%', once: true, onEnter: () => tl.play() });
    }, wrap);

    // --- Bucle (solo mientras la sección es visible) ---
    const mouseMotionScale = reduced ? 0 : 1;
    let s = THREE.MathUtils.clamp(latest.current.tour.current.stop, 0, N + 1);
    const fw: number[] = Array.from({ length: N }, () => 0);
    let time = 0;
    let running = false;
    let raf = 0;
    let last = 0;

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

    const frame = (now: number) => {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
      last = now;
      time += dt;
      const t = time * (reduced ? 0 : 1);
      const motion = reduced ? 0 : 1;

      // Suavizado del recorrido
      const target = THREE.MathUtils.clamp(latest.current.tour.current.stop, 0, N + 1);
      s += (target - s) * (1 - Math.exp(-dt * 6));
      const r = Math.round(s);
      let maxFocus = 0;
      for (let i = 0; i < N; i++) {
        fw[i] = r === i + 1 ? 1 - Math.min(1, Math.abs(s - r) * 2) : 0;
        maxFocus = Math.max(maxFocus, fw[i]);
      }
      ovLive = r === 0 || r === N + 1 ? 1 - Math.min(1, Math.abs(s - r) * 2) : 0;
      // Peso continuo de la vista general: se apaga en cuanto la cámara despega hacia un planeta
      const overW = THREE.MathUtils.clamp(1 - Math.min(s, N + 1 - s) * 2.2, 0, 1);

      // Sol y entorno
      sunUniforms.uTime.value = t;
      flareUniforms.uTime.value = t;
      starMat.uniforms.uTime.value = t;
      sun.rotation.y += dt * 0.05 * motion;
      sunGroup.scale.setScalar(Math.max(0.001, intro.sun));
      haloMat.opacity = intro.halo;
      bloomMat.opacity = 0.35 * intro.halo;
      belt.rotation.y += dt * 0.02 * motion;

      // Planetas y lunas
      rigs.forEach((rig, i) => {
        const cfg = rig.cfg;
        const focus = fw[i];
        const hoverTarget = ovLive > 0.5 && hoverRef.current === i ? 1 : 0;
        rig.hover += (hoverTarget - rig.hover) * (1 - Math.exp(-dt * 10));
        rig.focus = focus;
        const slow = 1 - 0.92 * focus;   // 8 % de velocidad mientras está enfocado
        rig.angle += dt * cfg.speed * slow * motion;
        rig.pivot.position.set(Math.cos(rig.angle) * cfg.orbit, 0, Math.sin(rig.angle) * cfg.orbit);
        const pop = Math.max(0.001, rig.pop.v);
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
      });

      system.updateMatrixWorld(true);
      rigs.forEach((rig) => {
        rig.rot.setFromMatrix4(rig.mesh.matrixWorld);
        // Centro del planeta en mundo para la sombra sobre el anillo
        if (rig.ringMat) rig.mesh.getWorldPosition(rig.ringMat.uniforms.uPC.value as THREE.Vector3);
      });

      // Cámara: interpolación entre poses (stop entero = pose, fraccionario = transición)
      const idxA = Math.min(Math.floor(s), N + 1);
      const f = s - idxA;
      poseFor(idxA, PA);
      if (f > 1e-4) {
        poseFor(idxA + 1, PB);
        const e = smootherstep(f);
        cur.pos.lerpVectors(PA.pos, PB.pos, e);
        cur.pos.y += Math.sin(Math.PI * e) * 4;   // arco de vuelo
        cur.look.lerpVectors(PA.look, PB.look, e);
        cur.fov = PA.fov + (PB.fov - PA.fov) * e;
      } else {
        copyPose(PA, cur);
      }
      if (Math.abs(camera.fov - cur.fov) > 1e-3) {
        camera.fov = cur.fov;
        camera.updateProjectionMatrix();
      }
      camera.position.copy(cur.pos);
      camera.position.y += intro.dolly * 26;
      camera.position.z += intro.dolly * 8;
      camera.position.x += mouse.x * 1.2 * mouseMotionScale;
      camera.position.y += mouse.y * 0.8 * mouseMotionScale;
      camera.lookAt(cur.look);
      camera.updateMatrixWorld();

      // Etiquetas de planetas
      rigs.forEach((rig, i) => {
        const lab = labelRefs.current[i];
        if (!lab) return;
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
        const op = intro.labels * overW * (front ? 1 : 0);
        lab.style.opacity = String(op);
        lab.style.pointerEvents = op >= 0.2 && ovLive > 0.5 ? 'auto' : 'none';
      });

      // Etiquetas de lunas (visibles con el foco del planeta)
      rigs.forEach((rig, i) => {
        const pop = Math.max(0.001, rig.pop.v);
        const hs = 1 + rig.hover * 0.22;
        rig.pivot.getWorldPosition(vP);
        const planetR = rig.cfg.radius * hs * pop;
        rig.moons.forEach((m, mi) => {
          const el = moonLabelRefs.current[i]?.[mi];
          if (!el) return;
          m.mesh.getWorldPosition(v);
          const op = fw[i] * intro.labels * (inFront(v) && !occludedBy(camera.position, v, vP, planetR) ? 1 : 0);
          if (op < 0.01) {
            el.style.opacity = '0';
            return;
          }
          v.project(camera);
          const x = (v.x * 0.5 + 0.5) * size.w;
          const y = (-v.y * 0.5 + 0.5) * size.h;
          el.style.transform = `translate(-50%, -150%) translate(${x}px, ${y}px)`;
          el.style.opacity = String(op);
        });
      });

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
    const io = new IntersectionObserver(
      (entries) => {
        const e = entries[0];
        if (e && e.isIntersecting) start();
        else stop();
      },
      { rootMargin: '100px' }
    );
    io.observe(wrap);

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      ctx.revert();
      wrap.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      owned.forEach((o) => o.dispose());
      renderer.dispose();
    };
  }, [projects.length]);

  return (
    <div ref={wrapRef} className="absolute inset-0 overflow-hidden">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />

      {projects.slice(0, planetCount).map((project, i) => {
        const cfg = PLANETS[i];
        const isHovered = hovered === i;
        return (
          <button
            key={project.id}
            ref={(el) => { labelRefs.current[i] = el; }}
            type="button"
            onClick={() => onSelect(i)}
            onMouseEnter={() => { hoverRef.current = i; setHovered(i); }}
            onMouseLeave={() => { hoverRef.current = -1; setHovered(-1); }}
            className={`glass absolute left-0 top-0 flex items-center gap-2.5 whitespace-nowrap rounded-full px-3 py-1 text-left opacity-0 transition-[background-color,border-color] duration-300 sm:px-3.5 sm:py-1.5 ${isHovered ? 'bg-white/10' : ''}`}
            style={{ borderColor: `${cfg.accent}${isHovered ? 'cc' : '55'}` }}
          >
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ background: cfg.accent, boxShadow: `0 0 10px ${cfg.accent}` }}
            />
            <span className="flex flex-col">
              <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary sm:block">
                0{i + 1} · {cfg.tag[language]}
              </span>
              <span className="block text-xs font-medium text-white sm:text-sm">{project.title}</span>
            </span>
          </button>
        );
      })}

      {projects.slice(0, planetCount).map((project, i) =>
        project.technologies.slice(0, MAX_MOONS).map((tech, m) => (
          <span
            key={`${project.id}-${m}`}
            ref={(el) => {
              if (!moonLabelRefs.current[i]) moonLabelRefs.current[i] = [];
              moonLabelRefs.current[i][m] = el;
            }}
            className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/10 bg-ink/60 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/80 backdrop-blur-sm opacity-0"
          >
            <span
              aria-hidden="true"
              className="mr-1.5 inline-block h-1 w-1 rounded-full align-middle"
              style={{ background: PLANETS[i].accent }}
            />
            {tech}
          </span>
        ))
      )}
    </div>
  );
};

export default SolarSystem;
