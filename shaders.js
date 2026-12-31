import * as THREE from 'three';

export function createTwilightSkyDome() {
  const geo = new THREE.SphereGeometry(480, 64, 40);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uZenith: { value: new THREE.Color(0x030612) },
      uMidSky: { value: new THREE.Color(0x0d1b3e) },
      uHorizon: { value: new THREE.Color(0x1e2952) },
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

        vec3 sunDir = normalize(vec3(0.38, 0.16, -0.91));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        sky += uSunGlow * pow(sunAmt, 14.0) * 0.85;
        sky += vec3(1.0, 0.95, 0.8) * smoothstep(0.9975, 0.9997, sunAmt) * 1.4;

        float aurora = noise(dir.xz * 3.5 + vec2(uTime * 0.02, -uTime * 0.015));
        sky += vec3(0.08, 0.32, 0.58) * aurora * smoothstep(0.15, 0.75, h) * 0.42;

        vec2 starCell = floor(dir.xz * 280.0 + dir.y * 160.0);
        float starSeed = hash(starCell);
        float star = smoothstep(0.994, 0.9995, starSeed);
        float twinkle = 0.58 + 0.42 * sin(uTime * (1.2 + starSeed * 3.4) + starSeed * 31.0);
        sky += vec3(0.95, 0.97, 1.0) * star * twinkle * smoothstep(0.18, 0.85, h);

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


