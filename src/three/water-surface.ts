import { PlaneGeometry, ShaderMaterial } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

const vertexShader = `
  uniform mat4 textureMatrix;
  varying vec4 mirror;
  varying vec2 p;
  varying vec3 eye;
  void main() {
    p = position.xy;
    mirror = textureMatrix * vec4(position, 1.);
    vec4 world = modelMatrix * vec4(position, 1.);
    eye = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = `
  uniform sampler2D tDiffuse;
  uniform float flatImpact;
  uniform float age, swell, visibility, overhead, flow, flowPhase, calmIntro;
  varying vec4 mirror;
  varying vec2 p;
  varying vec3 eye;
  void main() {
    float t = max(age, 0.);
    float drift = sin(2.7*p.x + 0.9*p.y) * cos(3.2*p.y - t * swell);
    float h = 0.0016 * drift + 0.0008 * sin(8.*p.y + drift + sin(p.x*4.));
    if (swell > 0.) {
      // Distance from the glass contact edge in the water plane.
      vec2 q = abs(p + vec2(0., 0.52 * flatImpact))
        - vec2(0.735, mix(0.285, 0.985, flatImpact));
      float edge = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 0.145;
      if (flatImpact > 0.5) {
        vec2 cap = abs(p - vec2(0., 1.13)) - vec2(0.25, 0.43);
        float lid = length(max(cap, 0.)) + min(max(cap.x, cap.y), 0.) - 0.10;
        float blend = max(0., 0.32 - abs(edge - lid));
        edge = min(edge, lid) - blend * blend / 1.28;
      }
      float r = max(edge, 0.);
      float front = r - 1.45*t + 0.033*drift;
      h += swell * (0.023*sin(14.*front)*exp(-2.6*front*front)
        + 0.018*sin(12.*r - 6.*t + 0.26*drift)*exp(-0.58*r));
    }
    if (flow > 0.) {
      h += flow * (0.005 * sin(5.5*p.y + 1.3*p.x - flowPhase)
        + 0.003 * sin(4.0*p.x - 3.8*p.y + 2.0*flowPhase + 0.6*drift));
    }
    vec3 pos = vec3(p, h);
    vec3 n = normalize(cross(dFdx(pos), dFdy(pos)));
    if (n.z < 0.) n = -n;
    vec3 normal = vec3(n.x, n.z, -n.y);
    vec3 view = normalize(eye);
    float fresnel = 0.02 + 0.98 * pow(1. - clamp(dot(normal, view), 0., 1.), 5.);
    vec2 uv = mirror.xy / mirror.w + n.xy * vec2(0.042,0.083);
    uv = clamp(uv, 0.006, 0.994);
    vec4 reflected = texture2D(tDiffuse, uv);
    if (calmIntro > 0.) {
      vec2 blur = vec2(0.0045, 0.003);
      vec4 softened = (texture2D(tDiffuse, uv + blur) + texture2D(tDiffuse, uv - blur)
        + texture2D(tDiffuse, uv + vec2(blur.x, -blur.y))
        + texture2D(tDiffuse, uv + vec2(-blur.x, blur.y))) * 0.25;
      reflected = mix(reflected, softened, 0.85 * calmIntro);
    }
    float highlights = 0.;
    if (flatImpact < 0.5) {
      vec3 ray = reflect(-view, normal);
      float strip = exp(-95.*pow(abs(ray.x + 0.31), 2.)) + 0.65*exp(-160.*pow(abs(ray.x - 0.38), 2.));
      float crest = pow(max(0., 1. - abs(n.y - 0.115)), 46.) * swell;
      highlights = mix(0.25, 0.095, calmIntro)*strip*(0.19 + fresnel) + 0.38*crest*(1.-0.68*overhead);
    }
    float reflectionWeight = (0.19 + 0.69*fresnel) * mix(1., 0.69, calmIntro);
    float image = reflected.a * reflectionWeight;
    float base = 0.08 + 0.21*fresnel;
    float rippleShadow = flatImpact * swell * 0.23 * smoothstep(0.025, 0.26, length(n.xy));
    float alpha = base + image + highlights + rippleShadow;
    vec3 radiance = vec3(0.038,0.031,0.026)*base
      + reflected.rgb * reflectionWeight + vec3(1.,0.96,0.91)*highlights;
    float fade = (1.-smoothstep(3.,7.5,p.y)) * (1.-smoothstep(3.,6.,-p.y));
    gl_FragColor = vec4(radiance/max(alpha,0.001), min(alpha,0.9)*visibility*fade);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function makeWater(compact: boolean) {
  const surface = new Reflector(new PlaneGeometry(38, 16), {
    textureWidth: compact ? 384 : 768,
    textureHeight: compact ? 640 : 512,
    multisample: 0,
    clipBias: 0.001,
    shader: {
      vertexShader,
      fragmentShader,
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        flatImpact: { value: 0 },
        age: { value: 0 },
        visibility: { value: 0 },
        overhead: { value: 0 },
        swell: { value: 0 },
        flow: { value: 0 },
        flowPhase: { value: 0 },
        calmIntro: { value: 0 },
      },
    },
  });
  const material = surface.material as ShaderMaterial;
  material.transparent = true;
  material.depthWrite = false;
  surface.name = 'velora-water';
  surface.renderOrder = -2;
  surface.userData.waterEffect = true;
  return surface;
}
