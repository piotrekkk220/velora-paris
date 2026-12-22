import { useEffect, useRef, useState } from 'react';
import { ACESFilmicToneMapping, Group, type MeshPhysicalMaterial } from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerfumeBottle } from './perfume-bottle';
import { AtomizerMist } from './atomizer-mist';
import { LightRig } from './light-rig';
import { useScrollDrive, type DriveRefs } from './scroll-drive';

function ScrollController(props: DriveRefs) {
  useScrollDrive(props);
  return null;
}

export default function ExperienceCanvas({
  request,
  onReady,
  onFinished,
}: {
  request: number;
  onReady: (ready: boolean) => void;
  onFinished: () => void;
}) {
  const [compact, setCompact] = useState(
    () => window.matchMedia('(max-width: 759px), (pointer: coarse)').matches,
  );
  useEffect(() => {
    const media = window.matchMedia('(max-width: 759px), (pointer: coarse)');
    const update = () => setCompact(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const bottle = useRef<Group>(null);
  const liquid = useRef<MeshPhysicalMaterial>(null);
  const lens = useRef<HTMLDivElement>(null);
  const warmth = useRef(0);
  const cap = useRef<Group>(null);
  const pump = useRef<Group>(null);
  useEffect(() => () => onReady(false), [onReady]);

  return (
    <>
      <div className="canvas-fixed" aria-hidden="true">
        <Canvas
          frameloop="demand"
          dpr={[1, compact ? 1.25 : 1.5]}
          camera={{ position: [0, 0, 9], fov: 32, near: 0.1, far: 40 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance',
            toneMapping: ACESFilmicToneMapping,
            toneMappingExposure: 0.9,
          }}
        >
          <Ready onReady={onReady} />
          <ScrollController lens={lens} bottle={bottle} liquid={liquid} warmth={warmth} />
          <LightRig compact={compact} warmth={warmth} />
          <PerfumeBottle compact={compact} bottle={bottle} liquid={liquid} cap={cap} pump={pump} />
          <AtomizerMist cap={cap} pump={pump} compact={compact} request={request} onFinished={onFinished} />
        </Canvas>
      </div>
      <div
        className={compact ? 'water-lens water-lens-compact' : 'water-lens'}
        ref={lens}
        aria-hidden="true"
        hidden
      >
        {[
          [8, 66, 8],
          [16, 49, 15],
          [25, 75, 10],
          [35, 56, 24],
          [43, 27, 9],
          [48, 70, 6],
          [58, 42, 12],
          [66, 62, 18],
          [76, 34, 10],
          [87, 53, 24],
          [93, 70, 13],
          [71, 80, 8],
          [5, 83, 19],
          [97, 38, 7],
          [29, 33, 6],
          [84, 81, 8],
        ]
          .slice(0, compact ? 8 : 16)
          .map(([x, y, size], index) => (
            <span
              key={index}
              style={{ left: x + '%', top: y + '%', width: size, height: size * (0.85 + (index % 4) * 0.14) }}
            />
          ))}
      </div>
    </>
  );
}

function Ready({ onReady }: { onReady: (ready: boolean) => void }) {
  const firstFrame = useRef(false);
  const reveal = useRef(0);

  useFrame(() => {
    if (firstFrame.current) return;
    firstFrame.current = true;
    // The render loop draws the canvas after this callback.
    reveal.current = requestAnimationFrame(() => onReady(true));
  });
  useEffect(
    () => () => {
      cancelAnimationFrame(reveal.current);
      firstFrame.current = false;
    },
    [],
  );

  return null;
}
