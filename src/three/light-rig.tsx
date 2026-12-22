import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { studioReflectionMap } from './studio-reflection';

import { Color, DirectionalLight } from 'three';

export function LightRig({ warmth, compact }: { compact: boolean; warmth: React.MutableRefObject<number> }) {
  const key = useRef<DirectionalLight>(null);
  const rim = useRef<DirectionalLight>(null);
  const environment = useMemo(studioReflectionMap, []);
  useEffect(() => () => environment.dispose(), [environment]);
  const palette = useMemo(
    () => ({
      key: new Color('#ffefdf'),
      warmKey: new Color('#ffcea1'),
      rim: new Color('#e8bf86'),
      warmRim: new Color('#ff9133'),
    }),
    [],
  );

  useFrame(() => {
    const t = warmth.current;
    key.current?.color.lerpColors(palette.key, palette.warmKey, t);
    if (rim.current) {
      rim.current.color.lerpColors(palette.rim, palette.warmRim, t);
      rim.current.intensity = 0.63 + t * 0.78;
    }
  });

  return (
    <>
      <hemisphereLight args={['#fff5e8', '#3b281f', 0.38]} />
      <directionalLight ref={key} position={[-4, 5, 6]} intensity={1.08} />
      {!compact && <directionalLight ref={rim} position={[3, 2, -4]} intensity={0.63} />}
      <primitive attach="environment" object={environment} />
    </>
  );
}
