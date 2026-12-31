import * as THREE from 'three';

export function createTwilightSkyDome() {
  const geo = new THREE.SphereGeometry(420, 48, 32);
  try {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uZenith: { value: new THREE.Color(0x070b1e) },
        uHorizon: { value: new THREE.Color(0x2d1b4e) },
        uSunGlow: { value: new THREE.Color(0xf59e0b) },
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
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 sky = mix(uHorizon, uZenith, pow(h, 0.65));

          vec3 sunDir = normalize(vec3(0.45, 0.22, -0.86));
          float sunAmt = max(dot(dir, sunDir), 0.0);
          sky += uSunGlow * pow(sunAmt, 10.0) * (0.75 - uStormMix * 0.45);
          sky += vec3(1.0, 0.92, 0.72) * smoothstep(0.996, 0.9995, sunAmt) * (1.0 - uStormMix * 0.7);

          float neb = noise(dir.xz * 4.5 + vec2(uTime * 0.015, -uTime * 0.01));
          float neb2 = noise(dir.xy * 8.0 - vec2(uTime * 0.02));
          sky += vec3(0.18, 0.35, 0.65) * neb * smoothstep(0.25, 0.85, h) * 0.35;
          sky = mix(sky, vec3(0.18, 0.04, 0.12) + vec3(0.35, 0.05, 0.15) * neb2, uStormMix * 0.65);

          float star = smoothstep(0.992, 0.999, hash(floor(dir.xz * 240.0 + dir.y * 120.0)));
          sky += vec3(0.9, 0.95, 1.0) * star * smoothstep(0.35, 0.85, h) * (1.0 - uStormMix);

          gl_FragColor = vec4(sky, 1.0);
        }
      `
    });
    return new THREE.Mesh(geo, mat);
  } catch {
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0b1229, side: THREE.BackSide }));
  }
}

export function createSparkPortalMaterial(colorHex = 0xf59e0b) {
  try {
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
          float ring = smoothstep(0.55, 0.78, r) * (1.0 - smoothstep(0.82, 1.0, r));
          float sparks = sin(a * 14.0 - uTime * 9.0 + r * 12.0) * 0.5 + 0.5;
          float core = (1.0 - smoothstep(0.0, 0.72, r)) * 0.45;
          float alpha = clamp(ring * (0.65 + sparks * 0.65) + core, 0.0, 1.0);
          vec3 col = mix(uColor, vec3(1.0, 0.96, 0.8), sparks * ring);
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
  } catch {
    return new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.75, side: THREE.DoubleSide });
  }
}

export function createStarConduitBeamMaterial() {
  try {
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
  } catch {
    return new THREE.MeshBasicMaterial({ color: 0x38d9f5, transparent: true, opacity: 0.0 });
  }
}
