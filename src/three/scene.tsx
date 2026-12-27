import { useLayoutEffect, useRef } from 'react';
import type { Group, MeshPhysicalMaterial as Liquid } from 'three';
import { useFrame, useThree } from '@react-three/fiber';

import { drive, type View } from './bridge';
import { PerfumeBottle } from './perfume-bottle';
import { AtomizerMist } from './atomizer-mist';

import { LightRig } from './light-rig';
import { useScrollDrive, type DriveRefs } from './scroll-drive';

function ScrollController(props: DriveRefs) {
  useScrollDrive(props);
  return null;
}

const onReady = () => drive.emit({ ready: true });
const onFinished = () => drive.emit({ finished: true });

export function Scene({ request, compact }: Pick<View, 'request' | 'compact'>) {
  const bottle = useRef<Group>(null);
  const liquid = useRef<Liquid>(null);

  const compiled = useRef(false);
  const warmth = useRef(0);
  const cap = useRef<Group>(null);
  const pump = useRef<Group>(null);

  return (
    <>
      <Ready onReady={onReady} compiled={compiled} />
      <ScrollController compiled={compiled} bottle={bottle} liquid={liquid} warmth={warmth} />
      <LightRig compact={compact} warmth={warmth} />
      <PerfumeBottle compact={compact} bottle={bottle} liquid={liquid} cap={cap} pump={pump} />
      <AtomizerMist cap={cap} pump={pump} compact={compact} request={request} onFinished={onFinished} />
    </>
  );
}

function Ready({
  onReady,
  compiled,
}: {
  compiled: React.MutableRefObject<boolean>;
  onReady: (ready: boolean) => void;
}) {
  const { gl, scene, camera, invalidate } = useThree();
  const revealed = useRef(false);

  useLayoutEffect(() => {
    let active = true;
    const warmUp = async () => {
      if (!gl.extensions.has('KHR_parallel_shader_compile')) return;
      // The water reflection uses different shader variants than the screen.
      const surface = scene.getObjectByName('velora-water') as
        import('three/addons/objects/Reflector.js').Reflector | undefined;
      if (surface) {
        const previous = gl.getRenderTarget();
        try {
          gl.setRenderTarget(surface.getRenderTarget());
          gl.compile(scene, camera);
        } finally {
          gl.setRenderTarget(previous);
        }
      }
      await gl.compileAsync(scene, camera);
    };
    void warmUp()
      .catch(() => {
        // The normal render path also compiles materials on demand.
      })
      .then(() => {
        if (!active) return;
        compiled.current = true;
        invalidate();
      });
    return () => {
      active = false;
    };
  }, [gl, scene, camera, invalidate, compiled]);

  // A positive priority prevents an automatic synchronous draw during warm-up.
  useFrame(() => {
    if (!compiled.current) return;
    gl.render(scene, camera);
    if (!revealed.current) {
      revealed.current = true;
      onReady(true);
    }
  }, 1);
  return null;
}
