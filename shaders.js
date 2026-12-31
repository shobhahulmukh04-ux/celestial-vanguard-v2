import * as THREE from 'three';

export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;
    float grainHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 centered = vUv - 0.5;
      float edge = dot(centered, centered);
      vec2 fringe = centered * edge * (1.0 / min(uResolution.x, uResolution.y)) * 3.0;
      vec3 color;
      color.r = texture2D(tDiffuse, vUv + fringe).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv - fringe).b;
      float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
      color = mix(color, color * vec3(0.82, 0.93, 1.12), (1.0 - smoothstep(0.18, 0.72, luma)) * 0.24);
      color += vec3(1.0, 0.68, 0.32) * smoothstep(0.55, 1.0, luma) * 0.035;
      float vignette = 1.0 - smoothstep(0.22, 0.92, edge * 1.55);
      color *= 0.78 + vignette * 0.22;
      float grain = grainHash(gl_FragCoord.xy + uTime * 60.0) - 0.5;
      color += grain * 0.012;
      gl_FragColor = vec4(color, 1.0);
    }
  `
};

export function createTwilightSkyDome() {
  const geo = new THREE.SphereGeometry(480, 64, 40);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x34394b) },
      uMidSky: { value: new THREE.Color(0x737687) },
      uHorizon: { value: new THREE.Color(0xb18a91) },
      uSunGlow: { value: new THREE.Color(0xff956e) },
      uStormMix: { value: 0.0 }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform float uStormMix;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 sky = mix(uHorizon, uMidSky, smoothstep(0.0, 0.35, h));
        sky = mix(sky, uZenith, smoothstep(0.3, 0.9, h));

        vec2 cloudUv = dir.xz / max(h + 0.12, 0.12);
        float cloudA = noise(cloudUv * 3.4 + vec2(uTime * 0.004, 0.0));
        float cloudB = noise(cloudUv * 7.0 + vec2(-uTime * 0.007, uTime * 0.003));
        float cloud = smoothstep(0.38, 0.76, cloudA * 0.68 + cloudB * 0.32);
        float horizonCloud = (1.0 - smoothstep(0.13, 0.56, h)) * cloud;
        sky = mix(sky, vec3(0.25, 0.27, 0.34), horizonCloud * (0.45 + uStormMix * 0.34));

        vec3 sunDir = normalize(vec3(0.38, 0.12, -0.91));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        sky += uSunGlow * pow(sunAmt, 11.0) * 0.62;
        sky += vec3(1.0, 0.78, 0.62) * smoothstep(0.997, 0.9995, sunAmt) * 0.82;
        sky += vec3(0.12, 0.27, 0.29) * smoothstep(0.1, 0.65, h) * 0.12;

        vec2 starCell = floor(dir.xz * 280.0 + dir.y * 160.0);
        float starSeed = hash(starCell);
        float star = smoothstep(0.999, 0.9998, starSeed);
        float twinkle = 0.58 + 0.42 * sin(uTime * (1.2 + starSeed * 3.4) + starSeed * 31.0);
        sky += vec3(0.88, 0.93, 1.0) * star * twinkle * smoothstep(0.34, 0.85, h) * (1.0 - uStormMix);

        gl_FragColor = vec4(sky, 1.0);
      }
    `
  });
  return new THREE.Mesh(geo, mat);
}

export function createSparkPortalMaterial(colorHex = 0xf59e0b) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float r = length(vUv);
        float a = atan(vUv.y, vUv.x);
        float ring = smoothstep(0.58, 0.78, r) * (1.0 - smoothstep(0.84, 1.0, r));
        float sparks = sin(a * 16.0 - uTime * 10.0 + r * 14.0) * 0.5 + 0.5;
        float core = (1.0 - smoothstep(0.0, 0.72, r)) * 0.4;
        float alpha = clamp(ring * (0.7 + sparks * 0.6) + core, 0.0, 1.0);
        vec3 col = mix(uColor, vec3(1.0, 0.98, 0.85), sparks * ring);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

export function createStarConduitBeamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float edge = sin(vUv.x * 3.14159265);
        float runes = sin(vUv.y * 42.0 - uTime * 14.0) * 0.5 + 0.5;
        float prism = sin(vUv.x * 18.0 + uTime * 6.0) * 0.5 + 0.5;
        vec3 c1 = vec3(0.22, 0.85, 0.98);
        vec3 c2 = vec3(0.98, 0.78, 0.25);
        vec3 col = mix(c1, c2, prism) * (0.8 + runes * 0.5);
        float alpha = pow(edge, 1.4) * uOpacity * (0.7 + runes * 0.3);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}


