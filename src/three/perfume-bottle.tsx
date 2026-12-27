import { useEffect, useMemo, type RefObject } from 'react';
import { useThree } from '@react-three/fiber';
import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  CatmullRomCurve3,
  DoubleSide,
  MeshPhysicalMaterial,
  RepeatWrapping,
  ShaderChunk,
  SRGBColorSpace,
  Vector2,
  Vector3,
} from 'three';
import type { Group } from 'three';
import { WaterEffects } from './water-effects';
import { BoxGeometry } from 'three';
import { useLiquidMotion } from './liquid-motion';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function textureCanvas() {
  // Three accepts both canvas types as texture sources.
  return typeof document === 'undefined'
    ? (new OffscreenCanvas(1, 1) as unknown as HTMLCanvasElement)
    : document.createElement('canvas');
}

const BODY_W = 1.76;
const BODY_H = 2.26;
const BODY_D = 0.86;
export const BOTTLE_CENTER = 1.65;
export const NOZZLE_HEIGHT = 2.67;
export const NOZZLE_ANGLE = 1.06;
export const NOZZLE_DEPTH = 0.137;
const FILL_BOTTOM = 0.26;
const FILL_HEIGHT = 1.55;

function drawLabel(canvas: HTMLCanvasElement, compact: boolean) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#29221e';
  ctx.fillRect(0, 0, 768, 864);
  // Short, irregular fibres in the dyed stock catch light in the macro shot.
  let seed = 937;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.lineWidth = 0.85;
  for (let layer = 0; layer < 2; layer++) {
    ctx.strokeStyle = layer ? 'rgba(209,187,154,0.12)' : 'rgba(10,6,4,0.26)';
    ctx.beginPath();
    for (let i = 0; i < 14500; i++) {
      const x = random() * canvas.width;
      const y = random() * canvas.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 1 + random() * 4, y + (random() - 0.5) * 4);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = '#bda074';
  ctx.lineWidth = 3;
  ctx.strokeRect(31, 31, 706, 802);
  ctx.strokeStyle = '#765331';
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, 684, 780);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#efd5a8';
  ctx.font = compact ? 'bold 37px Georgia, serif' : '32px Georgia, serif';
  ctx.fillText('E S S E N C E   N °  0 1', 384, 218);
  ctx.fillRect(341, 268, 86, 2);
  ctx.font = compact
    ? "600 134px 'Cormorant Garamond', Georgia, serif"
    : "500 116px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('VÉLORA', 384, 455);
  ctx.font = compact ? '500 40px Arial, sans-serif' : '33px Arial, sans-serif';
  ctx.fillText('P A R I S', 384, 520);
  ctx.fillRect(345, 581, 78, 2);
  ctx.font = compact ? 'italic 52px Georgia, serif' : "italic 42px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText('Eau de Parfum', 384, 671);
  ctx.font = compact ? 'bold 32px Georgia, serif' : '24px Georgia, serif';
  ctx.fillText('1 0 0   M L', 384, 748);
}

export function PerfumeBottle({
  bottle,
  liquid,
  cap,
  pump,
  compact,
}: {
  compact: boolean;
  bottle: RefObject<Group>;
  liquid: RefObject<MeshPhysicalMaterial>;
  cap: RefObject<Group>;
  pump: RefObject<Group>;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const { slope, ripple, phase, recline } = useLiquidMotion(bottle);
  const assets = useMemo(() => {
    const canvas = textureCanvas();
    canvas.width = 768;
    canvas.height = 864;
    drawLabel(canvas, compact);
    const label = new CanvasTexture(canvas);
    label.anisotropy = 4;
    label.colorSpace = SRGBColorSpace;

    const paper = makePaperFinish(canvas);
    const metalFinish = makeBrushedMetal();
    const capMark = makeCapMark();
    const polish = glassPolish();
    const glass = new MeshPhysicalMaterial({
      normalMap: polish,
      normalScale: new Vector2(0.042, 0.042),
      color: '#fffaf2',
      roughness: 0.094,
      transmission: compact ? 0 : 1,
      transparent: compact,
      depthWrite: !compact,
      thickness: 0.17,
      ior: 1.49,
      specularIntensity: 0.82,
      attenuationColor: '#ecd0a4',
      attenuationDistance: 2.25,
      envMapIntensity: 0.97,
    });
    glass.onBeforeCompile = (shader) => {
      if (compact) {
        // Composite the studio reflections over the liquid without a transmission framebuffer.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `float edge = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          float coverage = 0.06 + 0.65 * edge * edge;
          outgoingLight = vec3(0.060, 0.038, 0.020) + (reflectedLight.indirectSpecular + reflectedLight.directSpecular) / coverage;
          diffuseColor.a = coverage;
          #include <opaque_fragment>`,
        );
        return;
      }
      // Three r170 clears its transmission buffer to premultiplied white at alpha .5.
      // Recover coverage before absorption so uncovered rays can show the HTML studio.
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlassLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlassLocal = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGlassLocal;')
        .replace(
          '#include <transmission_fragment>',
          ShaderChunk.transmission_fragment.replace(
            'material.thickness = thickness;',
            `float heel = 1.0 - smoothstep(-1.04, -0.78, vGlassLocal.y);
           material.thickness = thickness * (1.0 + 1.4 * heel);`,
          ),
        )
        .replace(
          '#include <transmission_pars_fragment>',
          transmissionChunk.replace(
            'vec3 attenuatedColor = transmittance * transmittedLight.rgb;',
            `float coverage = clamp(2.0 * transmittedLight.a - 1.0, 0.0, 1.0);
           transmittedLight.rgb = max(transmittedLight.rgb - vec3(0.5 * (1.0 - coverage)), vec3(0.0));
           float grazing = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
           transmittedLight.a = mix(0.19 + grazing * 0.51, 0.78 + grazing * 0.21, coverage);
           vec3 attenuatedColor = transmittance * (transmittedLight.rgb +
             (1.0 - coverage) * vec3(0.030, 0.016, 0.008));`,
          ),
        );
    };

    const amber = new MeshPhysicalMaterial({
      color: '#a8752e',
      emissive: '#9b6929',
      emissiveIntensity: 0.16,
      roughness: 0.29,
      ior: 1.34,
      envMapIntensity: 0.35,
    });
    amber.onBeforeCompile = (shader) => {
      shader.uniforms.uLiquidSlope = slope;
      shader.uniforms.uLiquidRipple = ripple;
      shader.uniforms.uWavePhase = phase;
      shader.uniforms.uLiquidRecline = recline;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec2 uLiquidSlope;
          uniform float uLiquidRipple, uWavePhase, uLiquidRecline;
          varying vec3 vAmberPosition;
          varying vec3 vAmberCamera;
          varying float vAmberRestHeight;
          varying float vAmberRestDepth;
          const float fillHeight = ${FILL_HEIGHT.toFixed(2)};`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
          float level = clamp(position.y / fillHeight + 0.5, 0.0, 1.0);
          float across = position.x / 0.745;
          float wave = position.x * 7.0 + position.z * 3.0 - uWavePhase;
          float crossWave = position.z * 11.0 - position.x * 2.0 + uWavePhase;
          float shift = uLiquidRipple * (1.3 * sin(wave) + 0.58 * sin(crossWave)) + dot(uLiquidSlope, position.xz) + uLiquidRipple * (across * across - 0.33333);
          float dx = level * (uLiquidRipple * (9.1 * cos(wave) - 1.16 * cos(crossWave)) + uLiquidSlope.x + uLiquidRipple * 2.0 * across / 0.745);
          float dz = level * (uLiquidSlope.y + uLiquidRipple * (3.9 * cos(wave) + 6.38 * cos(crossWave)));
          shift *= 1.0 - uLiquidRecline;
          dx *= 1.0 - uLiquidRecline;
          dz *= 1.0 - uLiquidRecline;
          float ny = objectNormal.y / (1.0 + shift / fillHeight);
          // As the bottle reclines, spread the fill along its back while preserving volume.
          float stretch = mix(1.0, 1.26, uLiquidRecline);
          float depthLevel = clamp(position.z / 0.626 + 0.5, 0.0, 1.0);
          float backWavePhase = position.x * 5.0 + position.y * 6.0 - uWavePhase;
          float backWave = uLiquidRecline * uLiquidRipple * 0.46;
          float surfaceShift = backWave * sin(backWavePhase);
          float surfaceSlope = depthLevel * backWave * cos(backWavePhase);
          float nz = (objectNormal.z - dz * ny) / (1.0 / stretch + surfaceShift / 0.626);
          objectNormal = normalize(vec3(objectNormal.x - dx * ny - 5.0 * surfaceSlope * nz,
            (ny - 6.0 * surfaceSlope * nz) / stretch, nz));`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed.y = (transformed.y + level * shift) * stretch + 0.085 * uLiquidRecline;
          transformed.z = transformed.z / stretch - 0.12 * uLiquidRecline + depthLevel * surfaceShift;
          vAmberPosition = transformed;
          vAmberRestHeight = position.y;
          vAmberRestDepth = position.z;
          vAmberCamera = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vAmberPosition;\nvarying vec3 vAmberCamera;\nvarying float vAmberRestHeight, vAmberRestDepth;\nuniform vec2 uLiquidSlope;\nuniform float uLiquidRecline;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 ray = normalize(vAmberPosition - vAmberCamera);
          float stretch = mix(1.0, 1.26, uLiquidRecline);
          vec3 exitFace = sign(ray) * vec3(0.746, ${(FILL_HEIGHT / 2).toFixed(3)} * stretch, 0.313 / stretch)
            + vec3(0.0, 0.085 * uLiquidRecline, -0.12 * uLiquidRecline);
          if (ray.y > 0.0) exitFace.y += (1.0 - uLiquidRecline) * dot(uLiquidSlope, vAmberPosition.xz);
          vec3 distanceToExit = abs(exitFace - vAmberPosition) / max(abs(ray), vec3(0.0001));
          float pathLength = min(min(distanceToExit.x, distanceToExit.y), distanceToExit.z);
          vec3 transmitted = exp(-vec3(0.86, 1.48, 3.04) * pathLength);
          float surface = smoothstep(0.23, ${(FILL_HEIGHT / 2).toFixed(3)}, vAmberRestHeight);
          float meniscus = exp(-abs(vAmberRestHeight - ${(FILL_HEIGHT / 2 - 0.038).toFixed(3)}) * 60.0);
          surface = mix(surface, smoothstep(0.08, 0.313, vAmberRestDepth), uLiquidRecline);
          meniscus *= 1.0 - uLiquidRecline;
          float backlight = smoothstep(-0.74, 0.70, vAmberPosition.x + 0.2 * vAmberPosition.z);
          float foot = smoothstep(-0.84, -0.17, vAmberPosition.y);
          foot = mix(foot, smoothstep(-0.32, 0.04, vAmberRestDepth), uLiquidRecline);
          diffuseColor.rgb *= transmitted * mix(0.15, 1.05, foot) * mix(0.76, 1.15, backlight);
          diffuseColor.rgb += meniscus * vec3(0.096, 0.057, 0.021);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          totalEmissiveRadiance *= transmitted * mix(0.20, 1.07, foot) * mix(0.68, 1.40, surface);`,
        );
    };

    const fill = new BoxGeometry(1.49, FILL_HEIGHT, 0.626, compact ? 28 : 44, 18, compact ? 12 : 20);
    const positions = fill.getAttribute('position');
    const surfaceStart = FILL_HEIGHT / 2 - 0.125;
    for (let i = 0; i < positions.count; i++) {
      const y = positions.getY(i);
      const x = positions.getX(i),
        z = positions.getZ(i);
      const coreX = Math.max(-0.7, Math.min(0.7, x));
      const coreY = Math.max(-0.73, Math.min(0.73, y));
      const coreZ = Math.max(-0.268, Math.min(0.268, z));
      const d = Math.hypot(x - coreX, y - coreY, z - coreZ) || 1;
      positions.setXYZ(
        i,
        coreX + (0.045 * (x - coreX)) / d,
        coreY + (0.045 * (y - coreY)) / d,
        coreZ + (0.045 * (z - coreZ)) / d,
      );
      fill.attributes.normal.setXYZ(i, (x - coreX) / d, (y - coreY) / d, (z - coreZ) / d);
      if (y < surfaceStart) continue;
      const wall = Math.max(Math.abs(positions.getX(i)) / 0.745, Math.abs(positions.getZ(i)) / 0.313);
      positions.setY(i, positions.getY(i) - 0.016 * (1 - wall ** 5) * ((y - surfaceStart) / 0.125));
    }

    return {
      amber,
      glass,
      polish,
      label,
      paper,
      metalFinish,
      capMark,
      fill,
      shell: new RoundedBoxGeometry(BODY_W, BODY_H, BODY_D, 5, 0.145),
    };
  }, [slope, ripple, phase, recline, compact]);

  useEffect(() => {
    let active = true;
    const font = compact ? "600 134px 'Cormorant Garamond'" : "500 116px 'Cormorant Garamond'";
    if (typeof document !== 'undefined' && !document.fonts.check(font))
      void document.fonts
        .load(font)
        .then(() => {
          if (!active) return;
          drawLabel(assets.label.image, compact);
          updatePaperFinish(assets.paper, assets.label.image);
          assets.label.needsUpdate = true;
          invalidate();
        })
        .catch(() => {
          /* Keep the fallback label typeface if the font cannot load. */
        });
    return () => {
      active = false;
      Object.values(assets).forEach((asset) => asset.dispose());
    };
  }, [assets, invalidate, compact]);

  return (
    <group ref={bottle}>
      <group position-y={-BOTTLE_CENTER}>
        <WaterEffects bottle={bottle} compact={compact} />
        <mesh geometry={assets.shell} material={assets.glass} position-y={BODY_H / 2} />
        <mesh geometry={assets.fill} position-y={FILL_BOTTOM + FILL_HEIGHT / 2}>
          <primitive object={assets.amber} attach="material" ref={liquid} />
        </mesh>

        <mesh material={assets.glass} position-y={2.349}>
          <cylinderGeometry args={[0.237, 0.332, 0.218, 48]} />
        </mesh>
        <mesh>
          <tubeGeometry args={[dipTube, 32, 0.018, 10, false]} />
          <meshStandardMaterial color="#b9a58b" roughness={0.34} />
        </mesh>
        <mesh position-y={2.492}>
          <latheGeometry args={[collarProfile, 72]} />
          <meshPhysicalMaterial color="#ad834d" metalness={1} roughness={0.26} envMapIntensity={0.9} />
        </mesh>
        <mesh position-y={2.56}>
          <cylinderGeometry args={[0.178, 0.182, 0.024, 48]} />
          <meshStandardMaterial color="#302519" metalness={0.68} roughness={0.45} />
        </mesh>
        <group ref={pump} position-y={NOZZLE_HEIGHT} rotation-y={NOZZLE_ANGLE}>
          <mesh>
            <latheGeometry args={[pumpProfile, 64]} />
            <meshPhysicalMaterial
              color="#c6a575"
              metalness={1}
              roughness={0.28}
              roughnessMap={assets.metalFinish}
            />
          </mesh>
          <mesh position-z={NOZZLE_DEPTH - 0.007}>
            <circleGeometry args={[0.034, 36]} />
            <meshStandardMaterial color="#c2aa86" roughness={0.39} metalness={0.71} side={DoubleSide} />
          </mesh>
          <mesh position-z={NOZZLE_DEPTH}>
            <circleGeometry args={[0.023, 32]} />
            <meshBasicMaterial color="#181410" side={DoubleSide} />
          </mesh>
          <mesh position-z={NOZZLE_DEPTH + 0.001}>
            <torusGeometry args={[0.012, 0.0035, 6, 32]} />
            <meshStandardMaterial color="#aa8960" roughness={0.44} />
          </mesh>
        </group>
        <group ref={cap} position-y={2.922}>
          <mesh>
            <latheGeometry args={[capProfile, 88]} />
            <meshPhysicalMaterial
              color="#bc915a"
              metalness={1}
              roughness={0.4}
              roughnessMap={assets.metalFinish}
              anisotropy={0.28}
              envMapIntensity={1.04}
            />
          </mesh>
          <mesh position-y={-0.321} rotation-x={Math.PI / 2}>
            <ringGeometry args={[0.168, 0.324, 64]} />
            <meshPhysicalMaterial color="#a57c4d" roughness={0.36} metalness={0.92} envMapIntensity={1.2} />
          </mesh>
          <mesh position-y={-0.286}>
            <latheGeometry args={[capSocketProfile, 48]} />
            <meshStandardMaterial color="#372a1f" roughness={0.49} metalness={0.52} />
          </mesh>
          <mesh position-y={0.283} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[0.347, 80]} />
            <meshStandardMaterial
              map={assets.capMark}
              bumpMap={assets.capMark}
              bumpScale={0.004}
              metalness={0.84}
              roughness={0.39}
            />
          </mesh>
        </group>
        {/* Draw the opaque paper after glass so the transmission pass cannot sample its print. */}
        <mesh position={[0, 1.02, BODY_D / 2 + 0.0003]} renderOrder={1}>
          <planeGeometry args={[0.99, 1.114]} />
          <meshStandardMaterial
            map={assets.label}
            roughnessMap={assets.paper}
            metalnessMap={assets.paper}
            bumpMap={assets.paper}
            bumpScale={0.00055}
            roughness={0.96}
            metalness={0.55}
            envMapIntensity={0.9}
            transparent
            opacity={1}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      </group>
    </group>
  );
}

const capProfile = [
  [0, 0.224],
  [0.284, 0.224],
  [0.312, 0.204],
  [0.318, -0.328],
  [0.336, -0.346],
  [0.364, -0.346],
  [0.385, -0.33],
  [0.393, -0.264],
  [0.395, -0.238],
  [0.388, -0.23],
  [0.394, -0.221],
  [0.394, -0.193],
  [0.387, -0.187],
  [0.387, -0.181],
  [0.394, -0.176],
  [0.39, 0.176],
  [0.384, 0.182],
  [0.384, 0.19],
  [0.39, 0.197],
  [0.389, 0.231],
  [0.385, 0.253],
  [0.373, 0.271],
  [0.35, 0.282],
  [0, 0.282],
].map(([radius, height]) => new Vector2(radius, height));

const capSocketProfile = [
  [0.182, -0.035],
  [0.168, -0.024],
  [0.168, 0.179],
  [0.181, 0.195],
]
  .map(([radius, height]) => new Vector2(radius, height))
  .reverse();

const dipTube = new CatmullRomCurve3([
  new Vector3(0, 2.435, -0.016),
  new Vector3(0.035, 2.025, -0.068),
  new Vector3(0.145, 1.32, -0.121),
  new Vector3(0.4, 0.55, -0.16),
  new Vector3(0.53, 0.29, -0.16),
]);

const collarProfile = [
  [0, -0.078],
  [0.216, -0.078],
  [0.238, -0.063],
  [0.239, -0.05],
  [0.223, -0.043],
  [0.223, -0.031],
  [0.242, -0.025],
  [0.242, 0.043],
  [0.229, 0.062],
  [0.188, 0.062],
  [0, 0.062],
].map(([radius, height]) => new Vector2(radius, height));

const pumpProfile = [
  [0, -0.096],
  [0.119, -0.096],
  [0.128, -0.085],
  [0.128, 0.066],
  [0.12, 0.083],
  [0, 0.086],
].map(([radius, height]) => new Vector2(radius, height));

function glassPolish() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const i = (y * size + x) * 4;
      pixels[i] = 128 + 13 * Math.cos(2 * u + Math.sin(v)) + 6 * Math.cos(5 * u - 2 * v);
      pixels[i + 1] = 128 + 9 * Math.sin(2 * v - u) + 5 * Math.cos(3 * v + u);
      pixels[i + 2] = pixels[i + 3] = 255;
    }
  }
  const texture = new DataTexture(pixels, size, size);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function makePaperFinish(label: HTMLCanvasElement) {
  const canvas = textureCanvas();
  canvas.width = 512;
  canvas.height = 576;
  const texture = new CanvasTexture(canvas);
  updatePaperFinish(texture, label);
  return texture;
}

function updatePaperFinish(texture: CanvasTexture, label: HTMLCanvasElement) {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(label, 0, 0, canvas.width, canvas.height);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let seed = 267;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const grain = seed / 4294967296;
    const foil = Math.min(1, Math.max(0, (image.data[i] - 62) / 144));
    image.data[i] = image.data[i] * 0.6 + 68 + grain * 18 + foil * 22;
    image.data[i + 1] = 204 + grain * 25 - foil * 102;
    image.data[i + 2] = foil * 246;
  }
  ctx.putImageData(image, 0, 0);
  texture.needsUpdate = true;
}

function makeBrushedMetal() {
  const canvas = textureCanvas();
  canvas.width = 512;
  canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < canvas.width; x++) {
    const tone = 194 + Math.round(8 * Math.sin(x * 23.41) + 5 * Math.sin(x * 1.21));
    ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
    ctx.fillRect(x, 0, 1, canvas.height);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function makeCapMark() {
  const canvas = textureCanvas();
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b98e56';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#806039';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(128, 128, 94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '120px Georgia, serif';
  ctx.fillStyle = '#604525';
  ctx.fillText('V', 128, 168);
  ctx.fillStyle = '#d1a96e';
  ctx.fillText('V', 127, 166);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const transmissionChunk = ShaderChunk.transmission_pars_fragment;
