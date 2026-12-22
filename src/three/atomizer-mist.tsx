import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  BufferAttribute,
  BufferGeometry,
  MathUtils,
  ShaderMaterial,
  Vector3,
  type Group,
  type Points,
} from 'three';
import { NOZZLE_DEPTH, NOZZLE_HEIGHT } from './perfume-bottle';
import { SPRAY_START } from '@/config';

const SPRAY_END = 1.96;
const CAP_HEIGHT = 2.922;
const smooth = (start: number, end: number, time: number) => MathUtils.smoothstep(time, start, end);

const PARTICLE_COUNT = 1180;

function makeMist() {
  const count = PARTICLE_COUNT;
  const particles = new Float32Array(count * 3);
  const scatter = new Float32Array(count * 4);
  let seed = 1931;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    const offset = i * 3;
    particles[offset] = Math.cos(angle) * radius;
    particles[offset + 1] = Math.sin(angle) * radius;
    particles[offset + 2] = 0.64 + random() * 1.26;
    const sample = i * 4;
    const jet = i < 245;
    scatter[sample] = random() * (jet ? 0.26 : 0.34);
    scatter[sample + 1] = random();
    scatter[sample + 2] = jet ? 0.21 + random() * 0.11 : 0.59 + random() * 0.68;
    scatter[sample + 3] = jet ? 1 : 0;
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(particles, 3));
  geometry.setAttribute('aScatter', new BufferAttribute(scatter, 4));
  const material = new ShaderMaterial({
    uniforms: {
      uOrigin: { value: new Vector3() },
      uForward: { value: new Vector3(1, 0, 0) },
      uAcross: { value: new Vector3(0, 0, 1) },
      uUp: { value: new Vector3(0, 1, 0) },
      uTime: { value: -1 },
      uWidth: { value: 1 },
      uPixelScale: { value: 1 },
    },
    vertexShader: `
      attribute vec4 aScatter;
      uniform vec3 uOrigin, uForward, uAcross, uUp;
      uniform float uTime, uWidth, uPixelScale;
      varying float vAlpha, vSoftness;
      varying vec2 vPhase;
      void main() {
        float age = uTime - aScatter.x;
        float t = clamp(age, 0.0, 1.24);
        float jet = aScatter.w;
        float flight = (1.0 - exp(-t * mix(3.2, 8.5, jet))) * position.z * uWidth * mix(1.36, 0.61, jet);
        float spread = flight * mix(0.10 + 0.27 * smoothstep(0.09, 0.59, t), 0.097, jet);
        float billow = sin(flight * 3.1 + 1.7 * position.y + 2.5 * aScatter.x) * t * 0.08 * (1.0 - jet);
        vec3 drop = uOrigin + uForward * flight
          + (uAcross * position.x + uUp * position.y) * spread
          + uAcross * (0.13 * t * t) + uUp * billow + vec3(0.0, -0.13 * t * t, 0.0);
        vec4 mv = viewMatrix * vec4(drop, 1.0);
        gl_Position = projectionMatrix * mv;
        float veil = (1.0 - jet) * step(0.81, aScatter.y);
        float size = mix(0.013 + 0.024 * aScatter.y, 0.10 + 0.24 * t, veil);
        size = mix(size, 0.014 + aScatter.y * 0.017, jet);
        gl_PointSize = clamp(size * uPixelScale / -mv.z, 1.2, 48.0);
        float appear = smoothstep(0.0, mix(0.060, 0.020, jet), age);
        float dissolve = 1.0 - smoothstep(aScatter.z * 0.22, aScatter.z, age);
        float opacity = mix(0.34, 0.122, veil);
        vAlpha = appear * dissolve * mix(opacity, 0.51, jet);
        vSoftness = veil;
        vPhase = position.xy * 5.0 + vec2(t * 0.54, -t * 0.37);
      }
    `,
    fragmentShader: `
      varying float vAlpha, vSoftness;
      varying vec2 vPhase;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float shape = exp(-r * r * mix(6.3, 3.9, vSoftness)) * (1.0 - smoothstep(0.66, 1.0, r));
        if (vSoftness > 0.5) {
          vec2 w = (gl_PointCoord - 0.5) * 6.0 + vPhase;
          float folds = sin(w.x + 1.8 * sin(w.y)) + 0.5 * sin(w.y * 2.1 - w.x);
          shape *= smoothstep(-1.35, 0.9, folds);
        }
        gl_FragColor = vec4(vec3(0.82, 0.76, 0.68), vAlpha * shape);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  return { geometry, material };
}

export function AtomizerMist({
  cap,
  pump,
  compact,
  request,
  onFinished,
}: {
  cap: RefObject<Group>;
  pump: RefObject<Group>;
  compact: boolean;
  request: number;
  onFinished: () => void;
}) {
  const { invalidate, gl, size, camera } = useThree();
  const mist = useMemo(makeMist, []);
  const points = useRef<Points>(null);
  const started = useRef(0);
  const seeded = useRef(false);

  useEffect(() => {
    mist.geometry.setDrawRange(0, compact ? 750 : PARTICLE_COUNT);
  }, [compact, mist]);

  useEffect(
    () => () => {
      mist.geometry.dispose();
      mist.material.dispose();
    },
    [mist],
  );

  useEffect(() => {
    if (!request) return;
    started.current = performance.now();
    seeded.current = false;
    invalidate();
  }, [request, invalidate]);

  useFrame(() => {
    if (!cap.current || !pump.current || !points.current || !started.current) return;
    const time = (performance.now() - started.current) / 1000;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const open = smooth(0.02, 0.29, time) * (1 - smooth(1.34, 1.82, time));
    const lift = smooth(0.0, 0.19, time) * (1 - smooth(1.59, 1.89, time));
    const press = smooth(0.27, SPRAY_START, time) * (1 - smooth(0.53, 0.68, time));
    const liftDistance = reduced ? 0.13 : compact ? 0.23 : 0.43;
    cap.current.position.set(-open * (compact ? 0.63 : 0.74), CAP_HEIGHT + lift * liftDistance, 0);
    cap.current.rotation.z = reduced ? 0 : open * (compact ? 0.24 : 0.37);
    pump.current.position.y = NOZZLE_HEIGHT - press * 0.058;
    const uniforms = mist.material.uniforms;
    const sprayAge = time - SPRAY_START;
    points.current.visible = sprayAge >= 0 && sprayAge < (reduced ? 0.61 : 1.57);

    if (points.current.visible) {
      if (!seeded.current) {
        pump.current.updateWorldMatrix(true, false);
        (uniforms.uOrigin.value as Vector3)
          .set(0, 0, NOZZLE_DEPTH + 0.002)
          .applyMatrix4(pump.current.matrixWorld);
        const forward = (uniforms.uForward.value as Vector3)
          .set(0, 0.115, 1)
          .transformDirection(pump.current.matrixWorld);
        const across = (uniforms.uAcross.value as Vector3)
          .set(1, 0, 0)
          .transformDirection(pump.current.matrixWorld);
        (uniforms.uUp.value as Vector3).crossVectors(forward, across).normalize();
        seeded.current = true;
      }
      uniforms.uTime.value = reduced ? sprayAge * 1.5 : sprayAge;
      uniforms.uWidth.value = compact ? 0.86 : 1.32;
      const fov = 'fov' in camera ? Number(camera.fov) : 32;
      uniforms.uPixelScale.value =
        (size.height * gl.getPixelRatio()) / (2 * Math.tan(MathUtils.degToRad(fov / 2)));
    }

    if (time < SPRAY_END) invalidate();
    else {
      started.current = 0;
      points.current.visible = false;
      onFinished();
    }
  });

  return (
    <points
      ref={points}
      geometry={mist.geometry}
      material={mist.material}
      frustumCulled={false}
      visible={false}
      renderOrder={3}
    />
  );
}
