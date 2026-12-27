import { Scene } from './scene';
import {
  ACESFilmicToneMapping,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
} from 'three';
import { createRoot, extend } from '@react-three/fiber';
import { prepareStudio } from './studio-reflection';
import { drive, type View, type Frame } from './bridge';
extend({
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Points,
  RingGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
});

export async function createScene(canvas: HTMLCanvasElement | OffscreenCanvas, emit: (frame: Frame) => void) {
  await prepareStudio();
  drive.emit = emit;
  const root = createRoot(canvas);
  let prev: View | undefined;
  function update(view: View) {
    const { width, height, dpr, compact, request, progress, reduced } = view;
    drive.reduced = reduced;
    drive.progress = progress;
    if (
      !prev ||
      prev.width !== width ||
      prev.height !== height ||
      prev.dpr !== dpr ||
      prev.compact !== compact
    ) {
      root.configure({
        size: { width, height, left: 0, top: 0, updateStyle: false },
        dpr: Math.min(dpr, compact ? 1.25 : 1.5),
        frameloop: 'demand',
        camera: { position: [0, 0, 9], fov: 32, near: 0.1, far: 40 },
        gl: {
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 0.9,
        },
      });
    }
    if (!prev || prev.compact !== compact || prev.request !== request) {
      root.render(<Scene compact={compact} request={request} />);
    }
    drive.refresh();
    prev = view;
  }
  return { update, dispose: () => root.unmount() };
}
