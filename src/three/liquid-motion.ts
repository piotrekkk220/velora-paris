import { useMemo, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, Quaternion, Vector2, Vector3, type Group } from 'three';

export function useLiquidMotion(bottle: RefObject<Group>) {
  const invalidate = useThree((state) => state.invalidate);
  const state = useMemo(
    () => ({
      slope: { value: new Vector2() },
      ripple: { value: 0 },
      phase: { value: 0 },
      recline: { value: 0 },
      tiltSpeed: new Vector2(),
      target: new Vector2(),
      lastPosition: new Vector3(),
      speed: new Vector3(),
      positionSpeed: new Vector3(),
      acceleration: new Vector3(),
      up: new Vector3(),
      inverseRotation: new Quaternion(),
      initialized: false,
    }),
    [],
  );

  useFrame((_, delta) => {
    const group = bottle.current;
    if (!group) return;
    state.recline.value = Number(group.userData.liquidRecline ?? 0);

    const dt = MathUtils.clamp(delta, 0.004, 0.048);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!state.initialized || reduced || delta > 0.16) {
      state.lastPosition.copy(group.position);
      state.positionSpeed.set(0, 0, 0);
      state.acceleration.set(0, 0, 0);
      state.initialized = true;
    }

    state.speed
      .copy(group.position)
      .sub(state.lastPosition)
      .multiplyScalar(1 / dt);
    state.acceleration.lerp(
      state.up
        .copy(state.speed)
        .sub(state.positionSpeed)
        .multiplyScalar(1 / dt)
        .clampLength(0, 16),
      1 - Math.exp(-13 * dt),
    );
    state.positionSpeed.copy(state.speed);
    state.lastPosition.copy(group.position);

    // In the moving bottle, apparent gravity includes its lateral acceleration.
    // Transform that normal into bottle space to get the free-surface gradient.
    state.inverseRotation.copy(group.quaternion).invert();
    state.up
      .set(state.acceleration.x * 0.1, 1 + state.acceleration.y * 0.024, state.acceleration.z * 0.1)
      .applyQuaternion(state.inverseRotation);
    const denominator = Math.max(state.up.y, 0.4);
    state.target.set(-state.up.x / denominator, -state.up.z / denominator).clampLength(0, 0.47);

    const slope = state.slope.value;
    if (reduced) {
      slope.copy(state.target);
      state.tiltSpeed.set(0, 0);
      state.ripple.value = 0;
      return;
    }

    // A damped spring lets the liquid overshoot and settle as the flacon comes to rest.
    const steps = Math.ceil(dt / 0.012);
    const step = dt / steps;
    for (let i = 0; i < steps; i++) {
      state.tiltSpeed.x += (106 * (state.target.x - slope.x) - 7.8 * state.tiltSpeed.x) * step;
      state.tiltSpeed.y += (106 * (state.target.y - slope.y) - 7.8 * state.tiltSpeed.y) * step;
      slope.addScaledVector(state.tiltSpeed, step).clampLength(0, 0.49);
    }

    state.phase.value = (state.phase.value + dt * 8) % (2 * Math.PI);
    const age = Number(group.userData.impactAge ?? -1);
    const impact = age >= 0 && age < 1.5 ? Math.sin(age * 10) * Math.exp(-age * 2.8) * 0.115 : 0;
    state.ripple.value =
      impact + MathUtils.clamp(state.tiltSpeed.x * 0.024 + state.tiltSpeed.y * 0.016, -0.057, 0.057);
    if (
      state.acceleration.lengthSq() > 0.011 ||
      state.tiltSpeed.lengthSq() > 0.00006 ||
      slope.distanceToSquared(state.target) > 0.000012
    ) {
      invalidate();
    } else {
      slope.copy(state.target);
      state.tiltSpeed.set(0, 0);
      state.ripple.value = impact;
    }
  });

  return state;
}
