import { useLayoutEffect, useMemo, type RefObject, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  MathUtils,
  Vector3,
  type Group,
  type Mesh,
  type MeshPhysicalMaterial,
  type PerspectiveCamera,
} from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FINAL_WATER_DURATION, INTRO_RUNOFF_DURATION, SCENES } from '@/config';

gsap.registerPlugin(ScrollTrigger);
const { lerp, clamp } = MathUtils;

export interface DriveRefs {
  bottle: RefObject<Group>;
  liquid: RefObject<MeshPhysicalMaterial>;
  warmth: MutableRefObject<number>;
  lens: RefObject<HTMLDivElement>;
}

function fitHero(group: Group, camera: PerspectiveCamera, compact: boolean) {
  const corners: Vector3[] = [];
  group.position.set(0, 0, 0);
  const hero = SCENES[0];
  group.rotation.set(hero.pitch, hero.yaw, hero.roll);
  group.updateMatrixWorld(true);
  group.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || mesh.userData.waterEffect) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    for (const x of [box.min.x, box.max.x]) {
      for (const y of [box.min.y, box.max.y]) {
        for (const z of [box.min.z, box.max.z]) {
          corners.push(new Vector3(x, y, z).applyMatrix4(mesh.matrixWorld));
        }
      }
    }
  });

  // Fit the projected silhouette, with a second constraint for narrow portrait screens.
  const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
  let near = 2;
  let far = 22;
  for (let iteration = 0; iteration < 16; iteration++) {
    const distance = (near + far) / 2;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxX = 0;
    for (const point of corners) {
      const projection = (distance - point.z) * tan;
      const y = point.y / projection;
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      maxX = Math.max(maxX, Math.abs(point.x / (projection * camera.aspect)));
    }
    if ((maxY - minY) / 2 > (compact ? 0.665 : 0.68) || maxX > 0.9) {
      near = distance;
    } else {
      far = distance;
    }
  }
  return far;
}

export function useScrollDrive({ bottle, liquid, warmth, lens }: DriveRefs) {
  const { invalidate, camera, size } = useThree();
  const scratch = useMemo(
    () => ({
      introImpactAge: -1,
      previousBeadAge: -1,
      introImpactArmed: false,
      impactStart: -1,
      target: 0,
      current: 0,
      reduced: false,
      initialized: false,
      distance: 0,
      width: 0,
      height: 0,
      previousWarmth: -1,
    }),
    [],
  );

  useLayoutEffect(() => {
    const sections = SCENES.map(({ id }) => document.getElementById(id));
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stops: number[] = [];
    const update = () => {
      const scroll = Math.max(window.scrollY, 0);
      const next = stops.findIndex((stop) => stop > scroll);
      const i = next < 0 ? stops.length - 1 : Math.max(0, next - 1);
      const span = stops[i + 1] - stops[i];
      scratch.reduced = motion.matches;
      scratch.target = span > 0 ? i + clamp((scroll - stops[i]) / span, 0, 1) : Math.max(0, i);
      invalidate();
    };
    const refresh = () => {
      stops = sections.map((section) => (section?.getBoundingClientRect().top ?? 0) + window.scrollY);
      update();
    };
    const trigger = ScrollTrigger.create({ start: 0, end: 'max', onUpdate: update, onRefresh: refresh });
    refresh();
    motion.addEventListener('change', update);
    return () => {
      trigger.kill();
      motion.removeEventListener('change', update);
    };
  }, [invalidate, scratch]);

  useFrame(({ clock }, delta) => {
    const group = bottle.current;
    if (!group) return;
    const cam = camera as PerspectiveCamera;
    const compact = size.width < 760;
    if (scratch.width !== size.width || scratch.height !== size.height) {
      scratch.distance = fitHero(group, cam, compact);
      scratch.width = size.width;
      scratch.height = size.height;
    }

    const remaining = Math.abs(scratch.target - scratch.current);
    const settled = remaining < 0.001;
    if (scratch.reduced || settled || !scratch.initialized) {
      scratch.current = scratch.target;
      scratch.initialized = true;
    } else {
      scratch.current = MathUtils.damp(scratch.current, scratch.target, 9.5, Math.min(delta, 0.08));
      invalidate();
    }

    const scroll = scratch.current;
    const contact = 0.29;
    const leaving = clamp((scroll - 0.44) / 0.56, 0, 1);
    const position = scratch.reduced ? Math.round(scroll) : scroll < 1 ? 1 - (1 - leaving) ** 1.35 : scroll;
    const i = Math.min(Math.floor(position), SCENES.length - 2);
    const t = MathUtils.smoothstep(position - i, 0, 1);
    const a = SCENES[i];
    const b = SCENES[i + 1];
    const distance =
      scratch.distance / lerp(compact ? a.mobileZoom : a.zoom, compact ? b.mobileZoom : b.zoom, t);
    const visibleHeight = 2 * distance * Math.tan(MathUtils.degToRad(cam.fov / 2));
    const x = compact ? 0 : lerp(a.x, b.x, t);
    const y = lerp(compact ? a.mobileY : a.y, compact ? b.mobileY : b.y, t);
    const focus = lerp(a.focus, b.focus, t);

    cam.position.set(0, 0, distance);
    group.position.set(x * visibleHeight * cam.aspect, (0.5 - y) * visibleHeight - focus, 0);
    group.rotation.set(lerp(a.pitch, b.pitch, t), lerp(a.yaw, b.yaw, t), lerp(a.roll, b.roll, t));
    const finale = !scratch.reduced && scroll > 3.31;
    const descent = clamp((scroll - 0.025) / (contact - 0.025), 0, 1);
    // Give the splash time to play while the hero is still in view.
    const introWaterOpacity = 1 - MathUtils.smoothstep(Math.max(scroll, scratch.target), 1.53, 1.98);
    if (scratch.reduced || finale) {
      scratch.introImpactAge = -1;
      scratch.previousBeadAge = -1;
      scratch.introImpactArmed = false;
    } else if (Math.min(scroll, scratch.target) < contact - 0.045) {
      // Rearm above the waterline while the last splash continues drying.
      scratch.introImpactArmed = true;
    } else if (scroll >= contact && scratch.introImpactArmed) {
      scratch.introImpactArmed = false;
      if (introWaterOpacity > 0) {
        if (scratch.introImpactAge >= 0 && scratch.introImpactAge < INTRO_RUNOFF_DURATION) {
          scratch.previousBeadAge = Math.max(scratch.previousBeadAge, scratch.introImpactAge);
        }
        scratch.introImpactAge = 0;
      }
    }
    let age = scroll - contact;
    if (scratch.introImpactAge >= 0) {
      age = scratch.introImpactAge;
      scratch.introImpactAge = Math.min(INTRO_RUNOFF_DURATION, age + Math.min(delta, 0.075) * 0.8);
      if (age < INTRO_RUNOFF_DURATION) invalidate();
    } else if (scroll >= contact) {
      age = 2.86;
    }
    if (scratch.reduced) age = -1;

    const previousBeadAge = scratch.previousBeadAge;
    if (previousBeadAge >= 0) {
      scratch.previousBeadAge =
        previousBeadAge < INTRO_RUNOFF_DURATION
          ? Math.min(INTRO_RUNOFF_DURATION, previousBeadAge + Math.min(delta, 0.075) * 0.8)
          : -1;
      if (scratch.previousBeadAge >= 0) invalidate();
    }
    const introBeadAge = scratch.introImpactAge >= 0 ? age : -1;

    // Once the back reaches the surface, let the waves run independently of scrolling.
    if (finale && scroll >= 3.79) {
      if (scratch.impactStart < 0) scratch.impactStart = clock.elapsedTime;
      age = Math.min(FINAL_WATER_DURATION, clock.elapsedTime - scratch.impactStart);
      if (age < FINAL_WATER_DURATION) invalidate();
    } else {
      scratch.impactStart = -1;
      if (finale) age = (scroll - 3.79) * 6.6;
    }
    const fall = MathUtils.smoothstep(scroll, 3.34, 3.79);
    const view = finale ? MathUtils.smoothstep(scroll, 3.34, 3.94) : 0;
    const pitch = (view * Math.PI) / 2;
    const rebound = age > 0 ? -0.15 * Math.sin(age * 11) * Math.exp(-age * 5) : 0;
    const lift =
      scratch.reduced || finale
        ? 0
        : 0.43 * (1 - descent) ** 2 + rebound * MathUtils.smoothstep(scroll, contact - 0.06, contact);
    if (finale) {
      group.rotation.x = group.rotation.x * (1 - fall) - (fall * Math.PI) / 2;
      group.rotation.y *= 1 - fall;
      group.rotation.z *= 1 - fall;
      group.position.y -= 0.34 * fall * (1 - view);
    }
    group.position.y += lift;
    cam.rotation.x = -pitch;
    cam.position.applyQuaternion(cam.quaternion);
    group.position.applyQuaternion(cam.quaternion);
    group.userData.impactAge = age;
    group.userData.beadAge = finale ? age : introBeadAge;
    group.userData.previousBeadAge = finale ? -1 : previousBeadAge;
    group.userData.introHome = 1 - MathUtils.smoothstep(scroll, 0.045, 0.22);
    group.userData.introWaterOpacity = introWaterOpacity;
    group.userData.introBeadOpacity = 1 - MathUtils.smoothstep(scroll, 1.16, 1.82);
    group.userData.finalSplash = finale;
    group.userData.liquidRecline = finale ? MathUtils.smoothstep(fall, 0.24, 1) : 0;
    group.userData.poolPitch = pitch;
    group.userData.waterDepth = finale ? 0.39 + 1.27 * Math.cos((fall * Math.PI) / 2) : 1.55 + lift;

    if (lens.current) {
      const visible = !finale && introWaterOpacity > 0 && age >= 0.06 && age < 2.85;
      lens.current.hidden = !visible;
      if (visible)
        Array.from(lens.current.children).forEach((drop, index) => {
          const node = drop as HTMLElement;
          const t = age - 0.06 - (index % 5) * 0.035;
          const slide = Math.max(0, t - 0.24);
          const speed = 0.52 + (index % 4) * 0.18;
          const opacity = MathUtils.smoothstep(t, 0, 0.14) * (1 - MathUtils.smoothstep(t, 1.18, 2.61));
          node.style.opacity = String(opacity * 0.84 * introWaterOpacity);
          node.style.transform =
            'translate3d(' +
            Math.sin(slide * 2 + index) * 6 * slide +
            'px,' +
            slide * slide * speed * 13 +
            'vh,0) scaleY(' +
            (1 + slide * 0.39) +
            ')';
        });
    }
    warmth.current = lerp(a.warmth, b.warmth, t);
    const glow = lerp(a.glow, b.glow, t);
    if (liquid.current) liquid.current.emissiveIntensity = glow;
    if (scratch.previousWarmth !== warmth.current) {
      document
        .querySelector<HTMLElement>('.studio-warmth')
        ?.style.setProperty('opacity', String(warmth.current));
      scratch.previousWarmth = warmth.current;
    }
  }, -1);
}
