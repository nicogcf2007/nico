'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { Project } from '../utils/projects';

if (typeof window !== 'undefined') gsap.registerPlugin(ScrollTrigger);

interface SolarSystemProps {
  projects: Project[];
  onSelect: (index: number) => void;
  hint: string;
}

// Un planeta por proyecto (en el mismo orden que getProjects)
const PLANETS = [
  { type: 0, a: '#5eead4', b: '#0e4a5c', c: '#cffafe', radius: 1.15, orbit: 6.2, speed: 0.12, ring: true, tag: 'Fintech' },
  { type: 1, a: '#c4b5fd', b: '#3b1f7a', c: '#ede9fe', radius: 0.85, orbit: 8.8, speed: 0.085, ring: false, tag: 'IA' },
  { type: 2, a: '#f9a8d4', b: '#5b1236', c: '#fce7f3', radius: 0.72, orbit: 11.2, speed: 0.066, ring: false, tag: 'Frontend' },
  { type: 2, a: '#4ade80', b: '#12306e', c: '#bfdbfe', radius: 1.0, orbit: 13.8, speed: 0.05, ring: false, tag: 'Tiempo real' },
];

const NOISE = /* glsl */ `
  float hash3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise3(vec3 x){
    vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p){ float v = 0.0; float a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise3(p); p *= 2.02; a *= 0.5; } return v; }
`;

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

const GLOW_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uPower; uniform float uStrength; varying vec3 vN; varying vec3 vV;
  void main(){
    float f = pow(abs(dot(normalize(vN), normalize(vV))), uPower);
    gl_FragColor = vec4(uColor, f * uStrength);
  }
`;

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
  uniform vec3 uA; uniform vec3 uB; uniform vec3 uC; uniform float uType; uniform float uTime; uniform float uSeed; uniform float uHover;
  varying vec3 vObj; varying vec3 vN; varying vec3 vW;
  ${NOISE}
  void main(){
    vec3 p = normalize(vObj);
    vec3 col;
    float spec = 0.0;
    if (uType < 0.5) {
      // Gigante gaseoso: bandas turbulentas
      float t = fbm(p * 3.0 + uSeed);
      float b = p.y * 9.0 + t * 2.4 + sin(p.x * 3.0 + uTime * 0.1) * 0.2;
      float bands = sin(b) * 0.5 + 0.5;
      col = mix(uB, uA, bands);
      col = mix(col, uC, smoothstep(0.62, 0.9, fbm(p * 6.0 + vec3(uTime * 0.04, 0.0, 0.0))) * 0.55);
      float storm = 1.0 - smoothstep(0.0, 0.18, length(p - normalize(vec3(0.6, -0.25, 0.75))));
      col = mix(col, uC, storm * 0.8);
    } else if (uType < 1.5) {
      // Mundo rocoso/helado con cráteres
      float h = fbm(p * 3.2 + uSeed);
      col = mix(uB, uA, smoothstep(0.3, 0.7, h));
      float cr = fbm(p * 11.0 + uSeed);
      col = mix(col, uB * 0.6, smoothstep(0.62, 0.7, cr) * 0.6);
      col = mix(col, uC, smoothstep(0.75, 0.95, abs(p.y)) * 0.85); // casquetes polares
    } else {
      // Mundo con océanos, continentes y nubes
      float h = fbm(p * 2.6 + uSeed);
      float land = smoothstep(0.49, 0.53, h);
      col = mix(uB, uA * (0.65 + 0.5 * fbm(p * 9.0)), land);
      spec = (1.0 - land) * 0.6;
      col = mix(col, vec3(1.0), smoothstep(0.82, 0.95, abs(p.y)));
      float clouds = smoothstep(0.52, 0.78, fbm(p * 4.5 + vec3(uTime * 0.03, 0.0, uSeed)));
      col = mix(col, vec3(1.0), clouds * 0.75);
      spec *= 1.0 - clouds;
    }
    vec3 N = normalize(vN);
    vec3 L = normalize(-vW);                       // el sol está en el origen
    vec3 V = normalize(cameraPosition - vW);
    float diff = max(dot(N, L), 0.0);
    float wrap = smoothstep(-0.2, 0.25, dot(N, L));
    float s = pow(max(dot(reflect(-L, N), V), 0.0), 24.0) * spec;
    vec3 lit = col * (0.07 + diff * 1.1) + vec3(1.0, 0.9, 0.7) * s;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    lit += uC * rim * (0.12 + wrap * 0.9);         // atmósfera
    lit += uC * rim * uHover * 0.8;
    gl_FragColor = vec4(lit, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uInner; uniform float uOuter; varying vec3 vObj; varying vec3 vW;
  ${NOISE}
  void main(){
    float r = (length(vObj.xy) - uInner) / (uOuter - uInner);
    float bands = 0.55 + 0.45 * sin(r * 60.0) * noise3(vec3(r * 20.0, 0.0, 0.0));
    float edge = smoothstep(0.0, 0.08, r) * smoothstep(1.0, 0.85, r);
    float gap = 1.0 - smoothstep(0.02, 0.0, abs(r - 0.62)) * 0.9;
    float light = 0.35 + 0.65 * max(dot(normalize(-vW), vec3(0.0, 1.0, 0.0)) * 0.5 + 0.5, 0.0);
    gl_FragColor = vec4(uColor * light, bands * edge * gap * 0.75);
  }
`;

const RING_VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vW;
  void main(){ vObj = position; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }
`;

const makeHalo = () => {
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

const SolarSystem: React.FC<SolarSystemProps> = ({ projects, onSelect, hint }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hoverRef = useRef(-1);
  const [hovered, setHovered] = useState(-1);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.matchMedia('(max-width: 767px)').matches;
    const seg = isMobile ? 48 : 96;

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !isMobile, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.25 : 1.6));
    renderer.setClearColor(0x000000, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
    const system = new THREE.Group();
    scene.add(system);

    // --- Sol ---
    const sunUniforms = { uTime: { value: 0 } };
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, seg, seg),
      new THREE.ShaderMaterial({ uniforms: sunUniforms, vertexShader: SUN_VERT, fragmentShader: SUN_FRAG })
    );
    system.add(sun);
    const corona = new THREE.Mesh(
      new THREE.SphereGeometry(3.9, seg, seg),
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color('#ff9a3c') }, uPower: { value: 3.0 }, uStrength: { value: 0.9 } },
        vertexShader: SUN_VERT, fragmentShader: GLOW_FRAG,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide,
      })
    );
    system.add(corona);
    const haloTex = makeHalo();
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    halo.scale.set(17, 17, 1);
    system.add(halo);

    // --- Planetas ---
    type P = { pivot: THREE.Group; mesh: THREE.Mesh; mat: THREE.ShaderMaterial; orbit: THREE.LineLoop; angle: number; speed: number; hover: number; radius: number };
    const planets: P[] = [];
    const disposables: { dispose: () => void }[] = [haloTex];

    PLANETS.slice(0, projects.length).forEach((cfg, i) => {
      const pivot = new THREE.Group();
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uA: { value: new THREE.Color(cfg.a) }, uB: { value: new THREE.Color(cfg.b) }, uC: { value: new THREE.Color(cfg.c) },
          uType: { value: cfg.type }, uTime: { value: 0 }, uSeed: { value: i * 7.31 + 1.7 }, uHover: { value: 0 },
        },
        vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG,
      });
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(cfg.radius, seg, seg), mat);
      mesh.rotation.z = 0.2 + i * 0.15;
      mesh.userData.index = i;
      pivot.add(mesh);

      if (cfg.ring) {
        const inner = cfg.radius * 1.45;
        const outer = cfg.radius * 2.4;
        const ringMat = new THREE.ShaderMaterial({
          uniforms: { uColor: { value: new THREE.Color(cfg.c) }, uInner: { value: inner }, uOuter: { value: outer } },
          vertexShader: RING_VERT, fragmentShader: RING_FRAG,
          transparent: true, side: THREE.DoubleSide, depthWrite: false,
        });
        const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 128, 1), ringMat);
        ring.rotation.x = -Math.PI / 2 + 0.45;
        ring.rotation.y = 0.2;
        pivot.add(ring);
        disposables.push(ring.geometry, ringMat);
      }

      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 160; k++) {
        const t = (k / 160) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(t) * cfg.orbit, 0, Math.sin(t) * cfg.orbit));
      }
      const orbitMat = new THREE.LineBasicMaterial({ color: 0xc7d2fe, transparent: true, opacity: 0 });
      const orbit = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), orbitMat);
      system.add(orbit);
      system.add(pivot);
      disposables.push(mesh.geometry, mat, orbit.geometry, orbitMat);
      planets.push({ pivot, mesh, mat, orbit, angle: i * 1.9 + 0.6, speed: cfg.speed, hover: 0, radius: cfg.orbit });
    });
    disposables.push(sun.geometry, sun.material as THREE.Material, corona.geometry, corona.material as THREE.Material, halo.material);

    // --- Cámara y tamaño ---
    const camBase = new THREE.Vector3(0, 9.5, 27);
    const camState = { x: 0, y: camBase.y, z: camBase.z };
    const resize = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (camera.aspect < 1) {
        // Retrato: vista más cenital y lente más abierta para que el sistema llene la pantalla
        camera.fov = 56;
        const d = 15.4 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
        const el = THREE.MathUtils.degToRad(58);
        camBase.set(0, d * Math.sin(el), d * Math.cos(el));
      } else {
        camera.fov = 38;
        const fit = camera.aspect < 1.4 ? Math.pow(1.4 / camera.aspect, 1.15) : 1;
        camBase.set(0, 9.5 * fit, 27 * fit);
      }
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    // --- Interacción ---
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(10, 10);
    const mouse = { x: 0, y: 0 };
    const setHover = (i: number) => {
      if (hoverRef.current === i) return;
      hoverRef.current = i;
      setHovered(i);
      canvas.style.cursor = i >= 0 ? 'pointer' : '';
    };
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      mouse.x = pointer.x;
      mouse.y = pointer.y;
      raycaster.setFromCamera(pointer, camera);
      const hit = raycaster.intersectObjects(planets.map((p) => p.mesh))[0];
      setHover(hit ? (hit.object.userData.index as number) : -1);
    };
    const onLeave = () => { setHover(-1); mouse.x = 0; mouse.y = 0; };
    const onClick = () => { if (hoverRef.current >= 0) onSelectRef.current(hoverRef.current); };
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);

    // --- Entrada con GSAP al llegar a la sección ---
    const intro = { p: reduced ? 1 : 0 };
    sun.scale.setScalar(reduced ? 1 : 0.001);
    halo.material.opacity = reduced ? 1 : 0;
    planets.forEach((p) => p.pivot.scale.setScalar(reduced ? 1 : 0.001));
    const ctx = gsap.context(() => {
      if (reduced) {
        planets.forEach((p) => ((p.orbit.material as THREE.LineBasicMaterial).opacity = 0.14));
        return;
      }
      const tl = gsap.timeline({ paused: true });
      tl.fromTo(camState, { y: 46, z: 6 }, { y: camBase.y, z: camBase.z, duration: 2.6, ease: 'expo.out' }, 0)
        .to(sun.scale, { x: 1, y: 1, z: 1, duration: 1.6, ease: 'elastic.out(1, 0.6)' }, 0.1)
        .to(halo.material, { opacity: 1, duration: 1.4 }, 0.2)
        .to(planets.map((p) => p.orbit.material), { opacity: 0.14, duration: 1.2, stagger: 0.12 }, 0.5)
        .to(planets.map((p) => p.pivot.scale), { x: 1, y: 1, z: 1, duration: 1.1, ease: 'back.out(2)', stagger: 0.15 }, 0.7)
        .to(intro, { p: 1, duration: 2.6 }, 0);
      ScrollTrigger.create({ trigger: wrap, start: 'top 75%', once: true, onEnter: () => tl.play() });
      // Al hacer scroll el sistema gira y se inclina levemente
      ScrollTrigger.create({
        trigger: wrap, start: 'top bottom', end: 'bottom top', scrub: 1,
        onUpdate: (self) => { system.rotation.y = (self.progress - 0.5) * 0.6; },
      });
    }, wrap);

    // --- Bucle (solo cuando la sección es visible) ---
    let visible = false;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { rootMargin: '100px' });
    io.observe(wrap);
    const clock = new THREE.Clock();
    const v = new THREE.Vector3();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(clock.getDelta(), 0.1);
      if (!visible) return;
      const t = clock.elapsedTime;
      const motion = reduced ? 0 : 1;
      sunUniforms.uTime.value = t * motion;
      sun.rotation.y += dt * 0.05 * motion;

      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      planets.forEach((p, i) => {
        const isHover = hoverRef.current === i;
        p.hover += ((isHover ? 1 : 0) - p.hover) * 0.12;
        p.angle += dt * p.speed * (1 - p.hover * 0.9) * motion;
        p.pivot.position.set(Math.cos(p.angle) * p.radius, 0, Math.sin(p.angle) * p.radius);
        p.mesh.rotation.y += dt * 0.25 * motion;
        const s = 1 + p.hover * 0.25;
        p.mesh.scale.setScalar(s);
        p.mat.uniforms.uTime.value = t * motion;
        p.mat.uniforms.uHover.value = p.hover;
        (p.orbit.material as THREE.LineBasicMaterial).color.setRGB(0.78 + p.hover * 0.2, 0.82, 1);

        // Etiqueta HTML siguiendo al planeta
        const label = labelRefs.current[i];
        if (label) {
          p.mesh.getWorldPosition(v);
          v.y += PLANETS[i].radius * s + 0.5;
          v.project(camera);
          const half = label.offsetWidth / 2 + 8;
          const x = Math.min(Math.max((v.x * 0.5 + 0.5) * w, half), w - half);
          const y = (-v.y * 0.5 + 0.5) * h;
          label.style.transform = `translate(-50%, -100%) translate(${x}px, ${y}px)`;
          label.style.opacity = String(Math.min(1, intro.p * 1.5 - 0.4) * (v.z < 1 ? 1 : 0));
        }
      });

      // Paralaje suave con el ratón
      camera.position.set(
        camState.x + mouse.x * 1.6 * motion,
        (intro.p < 1 ? camState.y : camBase.y) + mouse.y * 1.0 * motion,
        intro.p < 1 ? camState.z : camBase.z
      );
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ctx.revert();
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [projects.length]);

  return (
    <div ref={wrapRef} className="relative h-[460px] w-full overflow-hidden md:h-[720px]">
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />
      {projects.map((project, i) => (
        <button
          key={project.id}
          ref={(el) => { labelRefs.current[i] = el; }}
          type="button"
          onClick={() => onSelect(i)}
          onMouseEnter={() => { hoverRef.current = i; setHovered(i); }}
          onMouseLeave={() => { hoverRef.current = -1; setHovered(-1); }}
          className={`glass absolute left-0 top-0 whitespace-nowrap rounded-full px-3 py-1 text-left sm:px-3.5 sm:py-1.5 opacity-0 transition-[background-color,border-color] duration-300 ${hovered === i ? 'border-white/30 bg-white/10' : ''}`}
        >
          <span className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-text-secondary sm:block">
            0{i + 1} · {PLANETS[i]?.tag}
          </span>
          <span className="block text-xs font-medium text-white sm:text-sm">{project.title}</span>
        </button>
      ))}
      <p className="eyebrow pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap">{hint}</p>
    </div>
  );
};

export default SolarSystem;
