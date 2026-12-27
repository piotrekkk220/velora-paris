import { drive } from './bridge';
import { FINAL_WATER_DURATION, INTRO_RUNOFF_DURATION } from '@/config';
import { makeWater } from './water-surface';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  DoubleSide,
  DynamicDrawUsage,
  MathUtils,
  Object3D,
  PlaneGeometry,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshStandardMaterial,
  type ShaderMaterial,
} from 'three';

const effect = { waterEffect: true };
const tau = 2 * Math.PI;

function seeds(count: number) {
  let seed = 718;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  return Array.from({ length: count }, () => {
    const angle = random() * tau;
    return {
      angle,
      speed: random(),
      size: random(),
      delay: random(),
      offset: random(),
      x: Math.cos(angle),
      z: Math.sin(angle),
      baseRadius: contactRadius(angle, false),
      backRadius: contactRadius(angle, true),
    };
  });
}

function makeSplashSheet(compact: boolean) {
  const segments = compact ? 80 : 176;
  const bands = compact ? 10 : 14;
  const columns = segments + 1;
  const geometry = new PlaneGeometry(1, 1, segments, bands);
  const { position, uv, normal } = geometry.attributes;
  if (position instanceof BufferAttribute) position.setUsage(DynamicDrawUsage);
  if (normal instanceof BufferAttribute) normal.setUsage(DynamicDrawUsage);

  const angles = Array.from({ length: columns }, (_, column) => {
    const angle = uv.getX(column) * tau;
    return {
      x: Math.cos(angle),
      z: Math.sin(angle),
      radius: contactRadius(angle, false),
      lobePhase: 5 * angle + 0.72 * Math.sin(3 * angle),
      swell: 0.24 + 0.62 * Math.cos(angle - 0.13) ** 2,
    };
  });
  const colors = new BufferAttribute(new Float32Array(position.count * 4), 4);
  const heights = Array.from({ length: bands + 1 }, (_, row) => {
    const v = uv.getY(row * columns);
    const opacity = 0.83 * (1 - MathUtils.smoothstep(v, 0.78, 1));
    for (let column = 0; column < columns; column++) {
      colors.setXYZW(row * columns + column, 1, 1, 1, opacity);
    }
    return { v, rise: Math.sin(v * Math.PI * 0.53) ** 2 };
  });
  geometry.setAttribute('color', colors);

  return {
    geometry,
    update(time: number, impulse: number) {
      for (let column = 0; column < columns; column++) {
        const { x, z, radius, lobePhase, swell } = angles[column];
        const lobes = 0.5 + 0.5 * Math.cos(lobePhase - time);
        for (let row = 0; row <= bands; row++) {
          const { v, rise } = heights[row];
          const distance = radius + 0.38 * time + impulse * (0.28 * v + 0.49 * v * v + 0.04 * lobes * v);
          const height = impulse * (swell + 0.15 * lobes) * rise;
          position.setXYZ(row * columns + column, x * distance, height, z * distance);
        }
      }
      position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
  };
}

export function WaterEffects({ bottle, compact }: { bottle: RefObject<Group>; compact: boolean }) {
  const water = useRef<Group>(null);
  const sheet = useRef<Mesh>(null);
  const surface = useMemo(() => makeWater(compact), [compact]);
  const splash = useMemo(() => makeSplashSheet(compact), [compact]);
  useEffect(() => () => splash.geometry.dispose(), [splash]);
  useEffect(
    () => () => {
      surface.geometry.dispose();
      surface.dispose();
    },
    [surface],
  );
  const spray = useRef<InstancedMesh>(null);
  const beads = useRef<InstancedMesh>(null);
  const drops = useMemo(() => seeds(compact ? 72 : 148), [compact]);
  const dummy = useMemo(() => new Object3D(), []);

  useFrame(({ clock, invalidate }) => {
    const body = bottle.current;
    if (!body || !water.current || !sheet.current || !spray.current || !beads.current) return;
    if (body.userData.impactAge === undefined) return;
    const age = body.userData.impactAge as number;
    const beadAge = body.userData.beadAge as number;
    const previousBeadAge = Number(body.userData.previousBeadAge ?? -1);
    const reduced = drive.reduced;
    const put = (
      mesh: InstancedMesh,
      x: number,
      y: number,
      z: number,
      rx: number,
      ry: number,
      rz: number,
    ) => {
      dummy.position.set(x, y, z);
      dummy.scale.set(rx, ry, rz);
      dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count++, dummy.matrix);
    };
    const wet = beads.current;
    const outside = spray.current;
    wet.count = outside.count = 0;
    const t = Math.max(0, age);
    const pool = water.current;
    const finale = body.userData.finalSplash as boolean;
    const pitch = body.userData.poolPitch as number;
    const sceneOpacity = finale ? 1 : Number(body.userData.introWaterOpacity ?? 1);
    const beadOpacity = finale ? 1 : Number(body.userData.introBeadOpacity ?? 1);
    pool.visible = sceneOpacity > 0 && !reduced;
    (wet.material as MeshStandardMaterial).opacity = 0.62 * beadOpacity;
    (outside.material as MeshStandardMaterial).opacity = 0.86 * sceneOpacity;
    (sheet.current.material as MeshStandardMaterial).opacity = 0.6 * sceneOpacity;
    if (pool.visible) {
      // Cancel the bottle pose so the waterline stays level during the rebound.
      pool.quaternion.copy(body.quaternion).invert();

      pool.position.set(0, -body.userData.waterDepth, 0).applyQuaternion(pool.quaternion);
      pool.position.y += 1.65;
      const uniforms = (surface.material as ShaderMaterial).uniforms;
      uniforms.age.value = age;
      uniforms.swell.value = MathUtils.smoothstep(t, 0, 0.16) * (1 - MathUtils.smoothstep(t, 0.72, 3.8));
      uniforms.flatImpact.value = finale ? 1 : 0;
      const recovered =
        Number(body.userData.introHome ?? 0) * MathUtils.smoothstep(t, 3.8, INTRO_RUNOFF_DURATION);
      const calmIntro = finale ? 0 : 1 - MathUtils.smoothstep(t, 0, 0.28) + recovered;
      const flow = finale ? 0 : MathUtils.lerp(MathUtils.smoothstep(t, 0.3, 3.8), 0.56, calmIntro);
      uniforms.calmIntro.value = calmIntro;
      uniforms.flow.value = flow;
      // On phones, let scroll and impact drive the water without an idle render loop.
      uniforms.flowPhase.value = ((compact ? t : clock.elapsedTime) * 0.9) % tau;
      if (!compact && flow > 0) invalidate();
      uniforms.overhead.value = pitch / (Math.PI / 2);
      uniforms.visibility.value = finale
        ? MathUtils.smoothstep(age, -2.9, -0.48) * 0.95
        : sceneOpacity * (0.88 - 0.38 * flow);
      surface.visible = uniforms.visibility.value > 0.001;
      const rise = MathUtils.smoothstep(t, 0, 0.36);
      const collapse = MathUtils.smoothstep(t, 0.52, 1.62);
      const impulse = rise * (1 - collapse);
      sheet.current.visible = !finale && impulse > 0.01;
      if (sheet.current.visible) splash.update(t, impulse);
    }
    const flying = pool.visible && age > 0 && age < (finale ? 1 : 1 / 0.78) * (5.9 / 5.7) + 0.19;
    const hasBeads = !reduced && beadOpacity > 0 && (beadAge >= 0 || previousBeadAge >= 0);
    if (!flying && !hasBeads) return;
    drops.forEach(({ angle, size, speed, delay, offset, x, z, baseRadius, backRadius }, i) => {
      const flight = (age - delay * 0.19) * (finale ? 1 : 0.78);
      const h = flight * (2.2 + speed * 3.7 - 5.7 * flight);
      if (flying && flight > 0 && h > 0) {
        const distance = (finale ? backRadius : baseRadius) + flight * (0.76 + offset * 1.55);
        const r = 0.008 + size ** 3 * 0.036;
        put(outside, x * distance, h, z * distance, r, r * 1.26, r);
      }
      if (!hasBeads) return;
      const drawBead = (beadAge: number) => {
        if (beadAge < delay * 0.48) return;
        const side = i % 4 === 0;
        const start = 0.28 + 1.79 * offset;
        const run =
          Math.max(0, (beadAge - delay * 0.85) * (finale ? 0.82 : 0.42)) * (0.025 + size ** 4 * 0.36);
        const y = start - run - Math.min(1, beadAge) * speed * 0.085;
        if (y < 0.16) return;
        const x = (speed - 0.5) * 1.39 + Math.sin(run * 9 + angle) * 0.018;
        if (!side && Math.abs(x) < 0.525 && y < 1.62 && y > 0.42) return;
        const runoff = finale
          ? 1 - MathUtils.smoothstep(beadAge, 3.2 + delay * 1.4, FINAL_WATER_DURATION)
          : 1 - MathUtils.smoothstep(beadAge, 3.4 + delay * 1.15, INTRO_RUNOFF_DURATION);
        const r =
          (0.005 + 0.021 * size ** 3) * MathUtils.smoothstep(beadAge - delay * 0.48, 0, 0.24) * runoff;
        if (r < 0.001) return;
        if (side) put(wet, i % 8 ? 0.88 : -0.88, y, x * 0.38, r * 0.65, r * 1.32, r);
        else put(wet, x, y, 0.43, r, r * (1.08 + size ** 3 * 0.63), r * 0.64);
      };
      drawBead(beadAge);
      if (previousBeadAge >= 0) drawBead(previousBeadAge);
    });
    for (const mesh of [wet, outside]) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, mesh.count * 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={water}>
        <mesh ref={sheet} userData={effect} frustumCulled={false} renderOrder={4}>
          <primitive object={splash.geometry} attach="geometry" />
          <meshStandardMaterial
            vertexColors
            color="#fffaf4"
            metalness={0.32}
            roughness={0.19}
            side={DoubleSide}
            transparent
            opacity={0.6}
            depthWrite={false}
          />
        </mesh>
        <instancedMesh
          ref={spray}
          userData={effect}
          args={[undefined, undefined, drops.length]}
          frustumCulled={false}
          renderOrder={4}
        >
          <sphereGeometry args={[1, 8, 6]} />
          <meshStandardMaterial color="#fffdf9" roughness={0.09} metalness={0.7} transparent opacity={0.86} />
        </instancedMesh>
        <primitive object={surface} rotation-x={-Math.PI / 2} position-y={-0.016} />
      </group>
      <instancedMesh
        ref={beads}
        userData={effect}
        args={[undefined, undefined, drops.length * 2]}
        frustumCulled={false}
        renderOrder={2}
      >
        <sphereGeometry args={[1, 10, 7]} />
        <meshStandardMaterial
          color="#eee9df"
          roughness={0.065}
          metalness={0.86}
          envMapIntensity={1.65}
          transparent
          opacity={0.62}
          depthWrite={false}
        />
      </instancedMesh>
    </>
  );
}

// Sample the rounded footprint once for both the splash sheet and droplets.
function footprint(flat: boolean) {
  return Array.from({ length: 512 }, (_, index) => {
    const angle = (index * Math.PI) / 256;
    const x = Math.abs(Math.cos(angle));
    const z = Math.sin(angle);
    let low = 0,
      high = 2;
    for (let step = 0; step < 14; step++) {
      const radius = (low + high) / 2;
      const side = x * radius;
      const along = z * radius;
      const glass =
        Math.hypot(
          Math.max(0, side - 0.735),
          Math.max(0, Math.abs(along - (flat ? 0.52 : 0)) - (flat ? 0.985 : 0.285)),
        ) - 0.145;
      const lid = Math.hypot(Math.max(0, side - 0.25), Math.max(0, Math.abs(along + 1.13) - 0.43)) - 0.1;
      const blend = Math.max(0, 0.32 - Math.abs(glass - lid));
      const edge = flat ? Math.min(glass, lid) - (blend * blend) / 1.28 : glass;
      if (edge < 0) low = radius;
      else high = radius;
    }
    return high;
  });
}
const baseEdge = footprint(false);
const backEdge = footprint(true);
function contactRadius(angle: number, flat: boolean) {
  const samples = flat ? backEdge : baseEdge;
  const index = (angle * 256) / Math.PI;
  const start = Math.floor(index);
  return MathUtils.lerp(samples[start % 512], samples[(start + 1) % 512], index - start);
}
