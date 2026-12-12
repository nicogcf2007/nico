'use client';

import { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { isMobileDevice, isLowEndDevice } from '../utils/deviceDetection';
import { getTourState, onTour, TourBusDetail } from '../utils/tourBus';

// --- Configuración Optimizada ---
const getOptimizedConfig = () => {
    const isMobile = isMobileDevice();
    const isLowEnd = isLowEndDevice();
    return {
        isMobile,
        particleCount: isLowEnd ? 100 : isMobile ? 200 : 300,
        spread: isLowEnd ? 60 : isMobile ? 80 : 100,
        velocityMultiplier: isLowEnd ? 0.2 : isMobile ? 0.3 : 0.4,
        mouseMultiplier: isLowEnd ? 0.03 : isMobile ? 0.045 : 0.09,
        // Puntos difuminados de fondo: no necesitan resolución retina
        pixelRatio: Math.min(window.devicePixelRatio || 1, isMobile ? 1 : 1.25),
        maxFPS: isMobile ? 30 : 60,
        zRange: isLowEnd ? 120 : isMobile ? 150 : 180,
        twinkleCount: isLowEnd ? 16 : isMobile ? 28 : 50,
        enableMeteors: !isLowEnd,
        enableNebulaShader: !isLowEnd,
    };
};

// --- Types ---
interface ThreeJSProps {
    mousePosition: { x: number; y: number };
    scrollProgress: number;
}

interface ThreeJSParticlesProps {
    propsRef: React.RefObject<ThreeJSProps>;
}

// Tipos de punto dentro de la única geometría (1 draw call)
const TYPE_STAR = 0;
const TYPE_TWINKLE = 1;
const TYPE_METEOR = 2;

const CAMERA_Z = 4;
const SCROLL_Z_MIN = -6;
const SCROLL_Z_MAX = 45;
const FRAME_MS = 1000 / 60;
const METEOR_POINTS = 4;
const METEOR_DURATION = 1500;

/*
 * Todo el movimiento se calcula en la GPU a partir del tiempo:
 * - Estrellas: avanzan en z y se reciclan con mod(); cada ciclo recibe x/y nuevos por hash.
 *   aVel = velocidad por frame de 60 Hz.
 * - Parpadeos: alpha senoidal. aVel.x = desfase, aVel.y = velocidad.
 * - Meteoro: interpolación entre uMeteorFrom y uMeteorTo. aVel.x = índice de estela, aVel.y = alpha base.
 */
const vertexShader = `
    uniform float uFrames;
    uniform float uTimeMs;
    uniform float uSpread;
    uniform float uZRange;
    uniform float uZSpan;
    uniform vec3 uMeteorFrom;
    uniform vec3 uMeteorTo;
    uniform float uMeteorProgress;
    uniform float uMeteorFade;
    uniform float uWarp;
    uniform vec3 uTint;
    uniform float uTintAmt;

    attribute vec3 aVel;
    attribute vec3 aColor;
    attribute float aSize;
    attribute float aType;
    attribute float aSeed;

    varying vec3 vColor;
    varying float vAlpha;

    float hash(float n) { return fract(sin(n) * 43758.5453123); }

    void main() {
        vec3 pos = position;
        float alpha = 1.0;
        float scale = 90.0;
        vColor = aColor;

        if (aType < 0.5) {
            float travel = position.z + uZRange + aVel.z * uFrames;
            float cycle = floor(travel / uZSpan);
            float zInCycle = travel - cycle * uZSpan;
            vec2 xy = vec2(hash(aSeed + cycle * 12.9898), hash(aSeed * 1.7 + cycle * 78.233)) - 0.5;
            pos.xy = xy * uSpread + aVel.xy * (zInCycle / aVel.z);
            pos.z = zInCycle - uZRange;
            // Durante el warp las estrellas crecen y brillan un poco más
            scale *= 1.0 + uWarp * 0.12;
            vColor = mix(aColor, vec3(0.75, 0.82, 1.0), clamp(uWarp * 0.15, 0.0, 0.6));
            vColor = mix(vColor, uTint, uTintAmt * 0.35);
        } else if (aType < 1.5) {
            alpha = 0.5 + sin(uTimeMs * aVel.y + aVel.x) * 0.35;
            scale = 110.0;
        } else {
            float p = max(0.0, uMeteorProgress - aVel.x * 0.055);
            pos = mix(uMeteorFrom, uMeteorTo, p);
            alpha = aVel.y * uMeteorFade;
            scale = 95.0;
        }

        vAlpha = alpha;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = (mvPosition.z < 0.0 && alpha > 0.001) ? min(aSize * (scale / -mvPosition.z), 96.0) : 0.0;
        gl_Position = projectionMatrix * mvPosition;
    }
`;

const fragmentShader = `
    varying vec3 vColor;
    varying float vAlpha;
    void main() {
        float dist = distance(gl_PointCoord, vec2(0.5));
        if (dist > 0.5) discard;
        gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.0, 0.5, dist)));
    }
`;

// --- Componente Principal ---
const ThreeJSParticles: React.FC<ThreeJSParticlesProps> = ({ propsRef }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const config = useMemo(() => getOptimizedConfig(), []);

    useEffect(() => {
        if (!containerRef.current) return;

        let animationId = 0;
        const parentElement = containerRef.current;

        // --- Inicialización ---
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 200);
        camera.position.z = CAMERA_Z;

        const renderer = new THREE.WebGLRenderer({
            alpha: true, powerPreference: 'low-power', antialias: false,
            depth: false, stencil: false,
        });
        renderer.setPixelRatio(config.pixelRatio);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
        renderer.setClearColor(0x000000, 0);
        // El canvas se estira por CSS: los cambios de alto menores no reasignan el buffer
        renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
        parentElement.appendChild(renderer.domElement);

        // --- Geometría única: estrellas + parpadeos + meteoro ---
        const meteorCount = config.enableMeteors ? METEOR_POINTS : 0;
        const total = config.particleCount + config.twinkleCount + meteorCount;
        const positions = new Float32Array(total * 3);
        const velocities = new Float32Array(total * 3);
        const colors = new Float32Array(total * 3);
        const sizes = new Float32Array(total);
        const types = new Float32Array(total);
        const seeds = new Float32Array(total);

        const starPalette = [
            new THREE.Color(0xffffff),
            new THREE.Color(0x9fd4ff),
            new THREE.Color(0xffb45f),
        ];
        const twinkleColor = new THREE.Color(0.75, 0.86, 1.0);
        const white = starPalette[0];

        const setColor = (i: number, c: THREE.Color) => {
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        };

        let idx = 0;
        const baseVelocity = 0.002 * config.velocityMultiplier;
        for (let i = 0; i < config.particleCount; i++, idx++) {
            const i3 = idx * 3;
            positions[i3 + 2] = -Math.random() * config.zRange;
            velocities[i3] = (Math.random() - 0.5) * baseVelocity;
            velocities[i3 + 1] = (Math.random() - 0.5) * baseVelocity;
            velocities[i3 + 2] = (0.015 + Math.random() * 0.02) * config.velocityMultiplier;
            sizes[idx] = Math.random() * 2 + 0.5;
            const roll = Math.random();
            setColor(idx, roll < 0.8 ? starPalette[0] : roll < 0.92 ? starPalette[1] : starPalette[2]);
            types[idx] = TYPE_STAR;
            seeds[idx] = Math.random() * 100;
        }

        for (let i = 0; i < config.twinkleCount; i++, idx++) {
            const i3 = idx * 3;
            positions[i3] = (Math.random() - 0.5) * config.spread;
            positions[i3 + 1] = (Math.random() - 0.5) * config.spread;
            positions[i3 + 2] = -10 - Math.random() * config.zRange;
            velocities[i3] = Math.random() * Math.PI * 2;
            velocities[i3 + 1] = 0.0012 + Math.random() * 0.002;
            sizes[idx] = Math.random() * 1.4 + 0.4;
            setColor(idx, twinkleColor);
            types[idx] = TYPE_TWINKLE;
        }

        const meteorAlphas = [1, 0.55, 0.25, 0.08];
        const meteorSizes = [4, 3, 2, 1.2];
        for (let i = 0; i < meteorCount; i++, idx++) {
            velocities[idx * 3] = i;
            velocities[idx * 3 + 1] = meteorAlphas[i];
            sizes[idx] = meteorSizes[i];
            setColor(idx, white);
            types[idx] = TYPE_METEOR;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aVel', new THREE.BufferAttribute(velocities, 3));
        geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
        geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
        geometry.setAttribute('aType', new THREE.BufferAttribute(types, 1));
        geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

        const neutralTint = new THREE.Color(0xc7d2fe);
        const targetTint = new THREE.Color(0xc7d2fe);
        const currentTint = new THREE.Color(0xc7d2fe);
        let lastAccent: string | null = null;
        let tintAmt = 0;

        const uniforms = {
            uFrames: { value: 0 },
            uTimeMs: { value: 0 },
            uSpread: { value: config.spread },
            uZRange: { value: config.zRange },
            // Las estrellas se reciclan al pasar 10 unidades detrás de la cámara (sin scroll)
            uZSpan: { value: config.zRange + CAMERA_Z + 10 - SCROLL_Z_MIN },
            uMeteorFrom: { value: new THREE.Vector3() },
            uMeteorTo: { value: new THREE.Vector3() },
            uMeteorProgress: { value: 0 },
            uMeteorFade: { value: 0 },
            uWarp: { value: 0 },
            uTint: { value: currentTint },
            uTintAmt: { value: 0 },
        };

        const material = new THREE.ShaderMaterial({
            uniforms,
            vertexShader,
            fragmentShader,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });

        const points = new THREE.Points(geometry, material);
        points.frustumCulled = false;
        scene.add(points);

        // --- Nebulosa ---
        const nebulaUniforms = {
            uTime: { value: 0 },
            uScroll: { value: 0 },
            uTint: { value: currentTint },
            uTintAmt: { value: 0 },
        };
        let nebulaMesh: THREE.Mesh | null = null;
        if (config.enableNebulaShader) {
            // Plano más grande que la vista: sus bordes nunca quedan en pantalla
            const nebulaGeometry = new THREE.PlaneGeometry(260, 160, 1, 1);
            const nebulaMaterial = new THREE.ShaderMaterial({
                uniforms: nebulaUniforms,
                vertexShader: `
                    varying vec2 vUv;
                    void main() {
                        vUv = uv;
                        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                    }
                `,
                fragmentShader: `
                    uniform float uTime;
                    uniform float uScroll;
                    uniform vec3 uTint;
                    uniform float uTintAmt;
                    varying vec2 vUv;
                    float hash(vec2 p) {
                        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
                    }
                    float noise(vec2 p) {
                        vec2 i = floor(p);
                        vec2 f = fract(p);
                        vec2 u = f * f * (3.0 - 2.0 * f);
                        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
                    }
                    float fbm(vec2 p) {
                        float v = 0.0;
                        float a = 0.5;
                        for (int i = 0; i < 4; i++) {
                            v += a * noise(p);
                            p *= 2.03;
                            a *= 0.5;
                        }
                        return v;
                    }
                    void main() {
                        vec2 uv = vUv - 0.5;
                        // Desvanecimiento que llega a 0 antes del borde: sin cortes rectos
                        float edge = smoothstep(0.5, 0.2, abs(uv.x)) * smoothstep(0.5, 0.2, abs(uv.y));
                        vec2 p = vUv * vec2(4.0, 2.6);
                        float t = uTime * 0.025;
                        float n = fbm(p + vec2(t, -t * 0.6) + fbm(p * 1.7 - t));
                        // Dos nubes que derivan con el scroll
                        vec2 c1 = vec2(-0.12 + uScroll * 0.16, 0.06 - uScroll * 0.08);
                        vec2 c2 = vec2(0.14 - uScroll * 0.14, -0.08 + uScroll * 0.1);
                        float b1 = smoothstep(0.26, 0.0, length((uv - c1) * vec2(1.0, 1.5)));
                        float b2 = smoothstep(0.22, 0.0, length((uv - c2) * vec2(1.0, 1.6)));
                        // La paleta cambia a lo largo de la página: índigo → azul → magenta/ámbar
                        vec3 indigo = vec3(0.34, 0.22, 0.95);
                        vec3 teal = vec3(0.12, 0.5, 0.95);
                        vec3 magenta = vec3(0.85, 0.2, 0.68);
                        vec3 amber = vec3(1.0, 0.55, 0.28);
                        vec3 colA = mix(indigo, teal, smoothstep(0.25, 0.9, uScroll));
                        vec3 colB = mix(magenta, amber, smoothstep(0.55, 1.0, uScroll) * 0.7);
                        vec3 color = (colA * b1 + colB * b2 * 0.85) / max(b1 + b2 * 0.85, 0.001);
                        color = mix(color, uTint, uTintAmt * 0.15);
                        float density = (b1 + b2 * 0.85) * (0.3 + n * 0.95);
                        gl_FragColor = vec4(color, clamp(density, 0.0, 1.0) * 0.2 * edge);
                    }
                `,
                transparent: true,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            nebulaMesh = new THREE.Mesh(nebulaGeometry, nebulaMaterial);
            nebulaMesh.position.z = -70;
            scene.add(nebulaMesh);
        }

        // --- Meteoro (solo uniforms, sin asignaciones por frame) ---
        let elapsedMs = 0;
        let nextMeteorTime = 3500 + Math.random() * 4500;
        let meteorStartTime = -1;

        const spawnMeteor = () => {
            const side = Math.random() > 0.5 ? 1 : -1;
            const from = uniforms.uMeteorFrom.value;
            from.set(side * (20 + Math.random() * 10), 12 + Math.random() * 8, -18 - Math.random() * 18);
            uniforms.uMeteorTo.value.set(-side * (20 + Math.random() * 10), -10 - Math.random() * 8, from.z - 8);
            meteorStartTime = elapsedMs;
        };

        const updateMeteor = () => {
            if (meteorStartTime < 0) {
                if (elapsedMs > nextMeteorTime) spawnMeteor();
                else return;
            }
            const progress = Math.min((elapsedMs - meteorStartTime) / METEOR_DURATION, 1);
            uniforms.uMeteorProgress.value = progress;
            uniforms.uMeteorFade.value = progress > 0.72 ? Math.max(0, 1 - (progress - 0.72) / 0.28) : 1;
            if (progress >= 1) {
                uniforms.uMeteorFade.value = 0;
                meteorStartTime = -1;
                nextMeteorTime = elapsedMs + 8000 + Math.random() * 1800;
            }
        };

        let tourState: TourBusDetail = getTourState();
        const unsubscribeTour = onTour((detail) => {
            tourState = detail;
        });

        // --- Bucle de Animación ---
        const targetFrameTime = 1000 / config.maxFPS;
        let lastFrameTime = -1;
        // Con prefers-reduced-motion el fondo queda estático (solo parallax del mouse)
        const motionScale = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1;
        // Warp: las estrellas aceleran según la velocidad del scroll
        let travelFrames = 0;
        // Entrada: arranca en warp y frena (las estrellas "llegan" al cargar)
        let warp = motionScale ? 7 : 0;
        let prevScroll = propsRef.current?.scrollProgress ?? 0;

        const animate = (time: number) => {
            animationId = requestAnimationFrame(animate);
            if (!propsRef.current) return;

            if (lastFrameTime < 0) {
                lastFrameTime = time;
                return;
            }
            const deltaTime = time - lastFrameTime;
            // Tolerancia de 1 ms para no saltarse frames por jitter del rAF
            if (deltaTime < targetFrameTime - 1) return;
            lastFrameTime = deltaTime >= targetFrameTime ? time - (deltaTime % targetFrameTime) : time;

            // Delta acotado: al volver de una pestaña oculta no hay saltos
            const dt = Math.min(deltaTime, 100) * motionScale;
            elapsedMs += dt;

            const { mousePosition, scrollProgress } = propsRef.current;
            const scrollSpeed = Math.abs(scrollProgress - prevScroll) / Math.max(deltaTime, 1) * 1000;
            prevScroll = scrollProgress;
            const scrollWarpTarget = Math.min(scrollSpeed * 22, 8);
            const warpTarget = tourState.inTour && motionScale
                ? Math.max(scrollWarpTarget, tourState.travel * 3.2)
                : scrollWarpTarget;
            warp += (warpTarget - warp) * (warpTarget > warp ? 0.25 : 0.035);
            nebulaUniforms.uScroll.value = scrollProgress;
            travelFrames += (dt / FRAME_MS) * (1 + warp);

            const hasTint = tourState.inTour && tourState.accent !== null;
            if (hasTint) {
                if (tourState.accent !== lastAccent) {
                    targetTint.set(tourState.accent!);
                    lastAccent = tourState.accent;
                }
            } else if (lastAccent !== null) {
                targetTint.copy(neutralTint);
                lastAccent = null;
            }
            currentTint.lerp(targetTint, 0.04);
            tintAmt += ((hasTint ? 1 : 0) - tintAmt) * 0.04;

            uniforms.uFrames.value = travelFrames;
            uniforms.uTimeMs.value = elapsedMs;
            uniforms.uWarp.value = warp * motionScale;
            uniforms.uTintAmt.value = tintAmt;
            nebulaUniforms.uTime.value = elapsedMs * 0.001;
            nebulaUniforms.uTintAmt.value = tintAmt;

            if (config.enableMeteors && motionScale) updateMeteor();
            points.position.set(
                mousePosition.x * config.mouseMultiplier,
                -mousePosition.y * config.mouseMultiplier,
                SCROLL_Z_MIN + (SCROLL_Z_MAX - SCROLL_Z_MIN) * scrollProgress,
            );
            if (nebulaMesh) {
                nebulaMesh.position.x = mousePosition.x * config.mouseMultiplier * 4;
                nebulaMesh.position.y = -mousePosition.y * config.mouseMultiplier * 3;
            }

            renderer.render(scene, camera);
        };

        const handleVisibilityChange = () => {
            cancelAnimationFrame(animationId);
            if (!document.hidden) {
                lastFrameTime = -1;
                animationId = requestAnimationFrame(animate);
            }
        };
        document.addEventListener('visibilitychange', handleVisibilityChange);

        // --- Resize con debounce; en móvil se ignoran los cambios de alto de la barra de URL ---
        let resizeTimer: ReturnType<typeof setTimeout> | undefined;
        let lastWidth = window.innerWidth;
        let lastHeight = window.innerHeight;
        const applyResize = () => {
            const width = window.innerWidth;
            const height = window.innerHeight;
            if (config.isMobile && width === lastWidth && Math.abs(height - lastHeight) < 150) return;
            lastWidth = width;
            lastHeight = height;
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            renderer.setSize(width, height, false);
        };
        const handleResize = () => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(applyResize, 150);
        };
        window.addEventListener('resize', handleResize, { passive: true });

        animationId = requestAnimationFrame(animate);

        // --- Limpieza ---
        return () => {
            unsubscribeTour();
            cancelAnimationFrame(animationId);
            clearTimeout(resizeTimer);
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('resize', handleResize);

            scene.traverse(object => {
                if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
                    object.geometry?.dispose();
                    const mat = object.material;
                    if (Array.isArray(mat)) mat.forEach(m => m.dispose());
                    else mat?.dispose();
                }
            });
            scene.clear();

            renderer.dispose();
            renderer.forceContextLoss();

            if (parentElement.contains(renderer.domElement)) {
                parentElement.removeChild(renderer.domElement);
            }
        };
    }, [config, propsRef]);

    return <div ref={containerRef} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} />;
};

export default ThreeJSParticles;
