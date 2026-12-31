import * as THREE from 'three';
import { createTwilightSkyDome, createSparkPortalMaterial, createStarConduitBeamMaterial } from './shaders.js';

let heroSurfaceMaps = null;

function enableAOUV(object) {
  object.traverse(node => {
    if (node.isMesh && node.geometry?.attributes?.uv && !node.geometry.attributes.uv2) {
      node.geometry.setAttribute('uv2', node.geometry.attributes.uv.clone());
    }
  });
}

function createBrushedArmorMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createLinearGradient(0, 0, 512, 0);
  gradient.addColorStop(0, '#818991'); gradient.addColorStop(0.5, '#d5d9de'); gradient.addColorStop(1, '#68717b');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    ctx.fillStyle = `rgba(255,255,255,${0.025 + Math.random() * 0.07})`;
    ctx.fillRect(0, y, 512, 1);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 3);
  return texture;
}

function capsule(radius, length, material, radialSegments = 32) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length, 8, radialSegments), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createMarblePBRTextures() {
  const size = 1024;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = diffCanvas.height = size;
  const dCtx = diffCanvas.getContext('2d');

  dCtx.fillStyle = '#090e1a';
  dCtx.fillRect(0, 0, size, size);

  const step = 128;
  dCtx.strokeStyle = 'rgba(245, 196, 81, 0.28)';
  dCtx.lineWidth = 2;
  for (let x = 0; x <= size; x += step) {
    dCtx.beginPath(); dCtx.moveTo(x, 0); dCtx.lineTo(x, size); dCtx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.lineTo(size, y); dCtx.stroke();
  }

  for (let i = 0; i < 65; i++) {
    dCtx.strokeStyle = i % 2 === 0 ? 'rgba(56, 217, 245, 0.08)' : 'rgba(255, 225, 150, 0.08)';
    dCtx.lineWidth = 1.2 + (i % 2);
    dCtx.beginPath();
    let vx = Math.random() * size;
    let vy = Math.random() * size;
    dCtx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += (Math.random() - 0.5) * 90;
      vy += (Math.random() - 0.5) * 90;
      dCtx.lineTo(vx, vy);
    }
    dCtx.stroke();
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#1c1c1c';
  rCtx.fillRect(0, 0, size, size);
  // Layered fine veining gives the polished stone readable micro relief without image assets.
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 105 + Math.floor(Math.random() * 115);
    rCtx.fillStyle = `rgba(${shade},${shade},${shade},${0.08 + Math.random() * 0.2})`;
    rCtx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }

  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d');
  aoCtx.fillStyle = '#eeeeee'; aoCtx.fillRect(0, 0, size, size);
  for (let i = 0; i <= size; i += 128) {
    aoCtx.strokeStyle = 'rgba(8,12,20,0.38)'; aoCtx.lineWidth = 4;
    aoCtx.beginPath(); aoCtx.moveTo(i, 0); aoCtx.lineTo(i, size); aoCtx.stroke();
    aoCtx.beginPath(); aoCtx.moveTo(0, i); aoCtx.lineTo(size, i); aoCtx.stroke();
    aoCtx.strokeStyle = 'rgba(255,255,255,0.24)'; aoCtx.lineWidth = 1;
    aoCtx.beginPath(); aoCtx.moveTo(i + 3, 0); aoCtx.lineTo(i + 3, size); aoCtx.stroke();
  }
  for (let i = 0; i < 1200; i++) {
    aoCtx.fillStyle = `rgba(18,22,32,${0.04 + Math.random() * 0.13})`;
    aoCtx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 1 + Math.random() * 8);
  }

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 85; i++) {
    bCtx.strokeStyle = `rgba(${Math.random() > 0.5 ? 235 : 25},${Math.random() > 0.5 ? 235 : 25},${Math.random() > 0.5 ? 235 : 25},0.2)`;
    bCtx.lineWidth = 1 + Math.random() * 2;
    bCtx.beginPath();
    let x = Math.random() * size, y = Math.random() * size;
    bCtx.moveTo(x, y);
    for (let s = 0; s < 7; s++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.5) * 70; bCtx.lineTo(x, y); }
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);
  const aoMap = new THREE.CanvasTexture(aoCanvas);
  aoMap.wrapS = aoMap.wrapT = THREE.RepeatWrapping;
  aoMap.repeat.set(16, 16);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);
  const normalData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const ripple = Math.sin(x * 0.16 + Math.sin(y * 0.025)) * 0.1;
    normalData[i] = Math.round(128 + ripple * 120);
    normalData[i + 1] = Math.round(128 + Math.cos(y * 0.11) * 9);
    normalData[i + 2] = 246; normalData[i + 3] = 255;
  }
  const normalMap = new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.set(8, 8); normalMap.needsUpdate = true;
  const armorCanvas = document.createElement('canvas');
  armorCanvas.width = armorCanvas.height = size;
  const aCtx = armorCanvas.getContext('2d');
  const grad = aCtx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0, '#7f8792'); grad.addColorStop(0.48, '#d2d6db'); grad.addColorStop(1, '#69727f');
  aCtx.fillStyle = grad; aCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 2) {
    aCtx.fillStyle = `rgba(255,255,255,${0.04 + Math.random() * 0.08})`;
    aCtx.fillRect(0, y, size, 1);
  }
  const armorMap = new THREE.CanvasTexture(armorCanvas);
  armorMap.colorSpace = THREE.SRGBColorSpace; armorMap.wrapS = armorMap.wrapT = THREE.RepeatWrapping;
  armorMap.repeat.set(2, 3);

  return { map, roughnessMap, bumpMap, normalMap, aoMap, armorMap };
}

export function buildSculptedCitadel(scene, renderer) {
  scene.fog = new THREE.FogExp2(0x070b19, 0.0038);
  const skyDome = createTwilightSkyDome();
  scene.add(skyDome);

  let environmentTarget = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x162447);
    const keyOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffdf9e }));
    keyOrb.position.set(25, 30, -25);
    const rimOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ color: 0x38d9f5 }));
    rimOrb.position.set(-25, 18, 25);
    envScene.add(keyOrb, rimOrb);
    environmentTarget = pmrem.fromScene(envScene, 0.04);
    scene.environment = environmentTarget.texture;
    pmrem.dispose();
  } catch {}

  const ambient = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.3);
  scene.add(ambient);

  const sunLight = new THREE.DirectionalLight(0xffe4ad, 3.1);
  sunLight.position.set(36, 46, -48);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 180;
  const d = 64;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38d9f5, 2.0);
  rimLight.position.set(-38, 24, 38);
  scene.add(rimLight);

  const { map, roughnessMap, bumpMap, normalMap, aoMap, armorMap } = createMarblePBRTextures();
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 12);
  [map, roughnessMap, bumpMap, normalMap, aoMap, armorMap].forEach(texture => { texture.anisotropy = anisotropy; texture.needsUpdate = true; });
  heroSurfaceMaps = { bumpMap, normalMap, roughnessMap, aoMap, armorMap };
  const floorMat = new THREE.MeshPhysicalMaterial({
    map,
    bumpMap,
    bumpScale: 0.04,
    normalMap,
    normalScale: new THREE.Vector2(0.42, 0.42),
    roughnessMap,
    aoMap,
    aoMapIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(86, 88, 2.4, 96), floorMat);
  enableAOUV(floor);
  floor.position.y = -1.2;
  floor.receiveShadow = true;
  scene.add(floor);

  [12, 26, 44, 62].forEach((r, idx) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.18, r + 0.18, 72),
      new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0xf5c451 : 0x38d9f5, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    scene.add(ring);
  });

  const colPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.8, 0.0),
    new THREE.Vector2(1.55, 1.0),
    new THREE.Vector2(1.1, 1.9),
    new THREE.Vector2(1.0, 12.5),
    new THREE.Vector2(1.45, 13.8),
    new THREE.Vector2(1.85, 14.8),
    new THREE.Vector2(0.0, 14.8)
  ];
  const colGeo = new THREE.LatheGeometry(colPoints, 64);
  colGeo.setAttribute('uv2', colGeo.attributes.uv.clone());
  const colMat = new THREE.MeshPhysicalMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.3, 0.3), roughnessMap, aoMap, aoMapIntensity: 1.2, color: 0x6b7e9b, metalness: 0.32, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12 });
  const runeRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  const goldMat = new THREE.MeshPhysicalMaterial({ color: 0xe7b84b, metalness: 0.92, roughness: 0.18, clearcoat: 1 });
  const islandMat = new THREE.MeshPhysicalMaterial({ map, bumpMap, bumpScale: 0.08, normalMap, roughnessMap, aoMap, color: 0x687c9d, metalness: 0.22, roughness: 0.72, clearcoat: 0.45 });
  const waterMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, transparent: true, side: THREE.DoubleSide,
    depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime; varying vec2 vUv;
      void main(){
        float flow=0.5+0.5*sin(vUv.y*58.0-uTime*4.2+sin(vUv.x*22.0+uTime));
        float edge=smoothstep(0.0,0.18,vUv.x)*(1.0-smoothstep(0.82,1.0,vUv.x));
        float alpha=edge*(0.14+flow*0.58);
        vec3 water=mix(vec3(0.04,0.43,0.66),vec3(0.76,0.97,1.0),pow(flow,5.0));
        gl_FragColor=vec4(water,alpha);
      }
    `
  });
  const islands = [];
  const godRays = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.2;
    const ray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 2.8, 42, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0x38d9f5 : 0xffd477, transparent: true, opacity: 0.045, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
    );
    ray.position.set(Math.cos(a) * 31, 29, Math.sin(a) * 31);
    ray.rotation.z = 0.18 * Math.cos(a);
    scene.add(ray); godRays.push(ray);
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const island = new THREE.Group();
    const radius = 108 + (i % 2) * 12;
    island.position.set(Math.cos(a) * radius, 31 + (i % 3) * 7, Math.sin(a) * radius);
    island.rotation.y = -a;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 2.2, 6.5, 9, 3), islandMat);
    body.position.y = -3.3; body.rotation.y = 0.18; body.castShadow = true; body.receiveShadow = true; island.add(body);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 4.8, 1.1, 32), floorMat);
    enableAOUV(crown);
    crown.position.y = 0.2; crown.castShadow = true; island.add(crown);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.05, 5.5, 6), new THREE.MeshPhysicalMaterial({ color: 0x4dbde1, emissive: 0x168aa8, emissiveIntensity: 1.6, metalness: 0.68, roughness: 0.16, transmission: 0.12 }));
    spire.position.set(0, 3.1, 0); spire.castShadow = true; island.add(spire);
    const falls = [];
    for (let f = 0; f < 3; f++) {
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.32 + f * 0.06, 12 + (f % 2) * 4, 8, 1, true), waterMat.clone());
      strand.position.set(-2.2 + f * 2.1, -8.3, 0.25 * (f - 1)); strand.material.opacity = 0.36 + f * 0.08;
      island.add(strand); falls.push(strand);
    }
    scene.add(island); islands.push({ group: island, falls, phase: i * 0.8, baseY: island.position.y });
  }

  const obstacles = [];
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const rad = 46;
    const cx = Math.cos(ang) * rad;
    const cz = Math.sin(ang) * rad;
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.set(cx, 0, cz);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);

    const flutes = new THREE.Group();
    const fluteMat = new THREE.MeshPhysicalMaterial({ color: 0xd6b35c, metalness: 0.88, roughness: 0.22, clearcoat: 0.8 });
    for (let f = 0; f < 8; f++) {
      const theta = (f / 8) * Math.PI * 2;
      const points = [
        new THREE.Vector3(cx + Math.cos(theta) * 1.03, 1.95, cz + Math.sin(theta) * 1.03),
        new THREE.Vector3(cx + Math.cos(theta) * 0.98, 6.8, cz + Math.sin(theta) * 0.98),
        new THREE.Vector3(cx + Math.cos(theta) * 1.02, 12.3, cz + Math.sin(theta) * 1.02)
      ];
      const flute = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, 0.035, 6, false), fluteMat);
      flute.castShadow = true; flutes.add(flute);
    }
    scene.add(flutes);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.06, 12, 48), goldMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 7.2, cz);
    scene.add(ring);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 2), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    flame.position.set(cx, 15.8, cz);
    scene.add(flame);
    const brazierLight = new THREE.PointLight(0xffa72c, 2.1, 25, 2);
    brazierLight.position.set(cx, 15.4, cz); scene.add(brazierLight);
    flame.userData.brazierLight = brazierLight;
    flame.userData.phase = i * 0.61;

    obstacles.push({ x: cx, z: cz, r: 1.7 });
  }

  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -56);
  const archTorus = new THREE.Mesh(
    new THREE.TorusGeometry(5.6, 0.42, 20, 56, Math.PI),
    new THREE.MeshPhysicalMaterial({ color: 0x334155, metalness: 0.92, roughness: 0.15 })
  );
  archTorus.position.y = 0.2;
  portalGroup.add(archTorus);

  const exitPortalMat = createSparkPortalMaterial(0x38d9f5);
  const exitPortalDisc = new THREE.Mesh(new THREE.CircleGeometry(5.2, 48), exitPortalMat);
  exitPortalDisc.position.y = 2.8;
  portalGroup.add(exitPortalDisc);
  scene.add(portalGroup);

  const starBeamMat = createStarConduitBeamMaterial();
  const starBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 130, 32, 1, true), starBeamMat);
  starBeam.position.y = 65;
  scene.add(starBeam);

  const pCount = 800;
  const pPos = new Float32Array(pCount * 3);
  const pVel = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 1] = Math.random() * 44;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
    pVel[i] = 0.35 + Math.random() * 1.05;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xfde047, size: 0.26, transparent: true, opacity: 0.8 });
  const weatherPoints = new THREE.Points(pGeo, pMat);
  scene.add(weatherPoints);

  const portalLegionGroup = new THREE.Group();
  portalLegionGroup.visible = false;
  const legionPortalMat = createSparkPortalMaterial(0xf59e0b);
  for (let i = 0; i < 30; i++) {
    const pMesh = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), legionPortalMat);
    const angle = -Math.PI * 0.9 + (i / 29) * Math.PI * 0.8;
    pMesh.position.set(Math.sin(angle) * 42, 4.0 + (i % 3) * 3.2, -Math.cos(angle) * 36 + 18);
    pMesh.lookAt(0, 3, 0);
    portalLegionGroup.add(pMesh);
  }
  scene.add(portalLegionGroup);

  return {
    skyDome,
    environmentTarget,
    sunLight,
    ambient,
    obstacles,
    exitPortalMat,
    starBeam,
    starBeamMat,
    weatherPoints,
    emberVelocity: pVel,
    islands,
    godRays,
    armorMap,
    bumpMap,
    normalMap,
    roughnessMap,
    portalLegionGroup,
    legionPortalMat
  };
}

export function buildSculptedHeroRig(heroDef) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.primary,
    map: heroSurfaceMaps?.armorMap || createBrushedArmorMap(),
    bumpMap: heroSurfaceMaps?.bumpMap,
    bumpScale: 0.025,
    normalMap: heroSurfaceMaps?.normalMap,
    normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: heroSurfaceMaps?.roughnessMap,
    aoMap: heroSurfaceMaps?.aoMap,
    aoMapIntensity: 1.08,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const underSuitMat = new THREE.MeshStandardMaterial({ color: 0x0b101d, metalness: 0.75, roughness: 0.3, aoMap: heroSurfaceMaps?.aoMap });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.accent,
    map: heroSurfaceMaps?.armorMap,
    roughnessMap: heroSurfaceMaps?.roughnessMap,
    aoMap: heroSurfaceMaps?.aoMap,
    bumpMap: heroSurfaceMaps?.bumpMap,
    bumpScale: 0.012,
    metalness: 0.95,
    roughness: 0.1,
    emissive: heroDef.accent,
    emissiveIntensity: 0.75
  });

  // Sculpted Lathe Torso (Anatomical Chest + Tapered Waist)
  const torsoProfile = [
    new THREE.Vector2(0.0, 0.95),
    new THREE.Vector2(0.28, 0.98),
    new THREE.Vector2(0.25, 1.25),
    new THREE.Vector2(0.42, 1.58),
    new THREE.Vector2(0.45, 1.84),
    new THREE.Vector2(0.24, 1.95),
    new THREE.Vector2(0.0, 1.96)
  ];
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 64), armorMat);
  torso.scale.set(1.15, 1.02, 0.78);
  torso.castShadow = true;
  root.add(torso);

  const breastShape = new THREE.Shape();
  breastShape.moveTo(-0.3, 0.18); breastShape.quadraticCurveTo(-0.22, 0.34, 0, 0.38);
  breastShape.quadraticCurveTo(0.22, 0.34, 0.3, 0.18); breastShape.lineTo(0.22, -0.03);
  breastShape.lineTo(0, -0.13); breastShape.lineTo(-0.22, -0.03); breastShape.closePath();
  const breastPlate = new THREE.Mesh(new THREE.ExtrudeGeometry(breastShape, { depth: 0.09, bevelEnabled: true, bevelSegments: 3, steps: 1, bevelSize: 0.035, bevelThickness: 0.025 }), armorMat);
  breastPlate.position.set(0, 1.38, 0.34); breastPlate.castShadow = true; root.add(breastPlate);

  const abMat = new THREE.MeshPhysicalMaterial({ color: heroDef.primary, metalness: 0.82, roughness: 0.24, clearcoat: 0.9, bumpMap: heroSurfaceMaps?.bumpMap, bumpScale: 0.018 });
  for (let row = 0; row < 3; row++) for (let side = -1; side <= 1; side += 2) {
    const ab = new THREE.Mesh(new THREE.SphereGeometry(0.105, 16, 12), abMat);
    ab.scale.set(1.25, 0.72, 0.36); ab.position.set(side * 0.105, 1.18 - row * 0.13, 0.27); root.add(ab);
  }

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.6); wingShape.bezierCurveTo(0.48, 0.86, 1.18, 0.58, 1.52, 0.08);
  wingShape.bezierCurveTo(1.15, 0.18, 0.88, -0.28, 0.42, -1.05);
  wingShape.bezierCurveTo(0.34, -0.42, 0.18, 0.1, 0, 0.6);
  const wingMat = new THREE.MeshPhysicalMaterial({ color: heroDef.accent, emissive: heroDef.accent, emissiveIntensity: 0.8, metalness: 0.32, roughness: 0.25, transmission: 0.08, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.035, bevelThickness: 0.025 }), wingMat);
    wing.position.set(side * 0.34, 1.13, -0.34); wing.rotation.y = side * 0.08; wing.scale.x = side;
    root.add(wing); wings.push(wing);
  }

  // Glowing Reactor Core + Trim Collar + Spine Thruster
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 2), trimMat);
  core.position.set(0, 1.66, 0.33);
  const spineCore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.65, 12), trimMat);
  spineCore.position.set(0, 1.55, -0.32);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.038, 10, 24), trimMat);
  collar.rotation.x = Math.PI / 2.2;
  collar.position.set(0, 1.9, 0.02);
  root.add(core, spineCore, collar);

  // Curved Dome Shoulder Pauldrons
  const pauldronGeo = new THREE.SphereGeometry(0.3, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  leftPauldron.position.set(-0.54, 1.84, 0);
  leftPauldron.rotation.z = 0.42;
  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  rightPauldron.position.set(0.54, 1.84, 0);
  rightPauldron.rotation.z = -0.42;
  root.add(leftPauldron, rightPauldron);

  // Sculpted Helmet + Glowing Visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 40, 32), armorMat);
  head.scale.set(0.9, 1.12, 1.03);
  head.position.y = 2.24;
  head.castShadow = true;
  const visor = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.038, 10, 24, Math.PI * 0.8), trimMat);
  visor.position.set(0, 2.24, 0.13);
  visor.rotation.z = Math.PI * 0.1;
  root.add(head, visor);

  // Articulated Arms + Gauntlets
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.56, 1.8, 0);
  const leftUpper = capsule(0.12, 0.29, underSuitMat);
  leftUpper.position.y = -0.2;
  const leftGauntlet = capsule(0.145, 0.34, armorMat);
  leftGauntlet.position.set(0, -0.56, 0.015);
  const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.026, 16, 40), trimMat);
  leftCuff.position.y = -0.38;
  leftArmPivot.add(leftUpper, leftGauntlet, leftCuff);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.56, 1.8, 0);
  const rightUpper = capsule(0.12, 0.29, underSuitMat);
  rightUpper.position.y = -0.2;
  const rightGauntlet = capsule(0.145, 0.34, armorMat);
  rightGauntlet.position.set(0, -0.56, 0.015);
  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.026, 16, 40), trimMat);
  rightCuff.position.y = -0.38;
  rightArmPivot.add(rightUpper, rightGauntlet, rightCuff);
  root.add(rightArmPivot);

  // Hero Signature Weapons
  const weaponGroup = new THREE.Group();
  let bowArc = null;
  weaponGroup.position.set(0, -0.74, 0.2);
  if (heroDef.id === 'IGNIS') {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.038, 10, 24), trimMat);
    rail.rotation.x = Math.PI / 2;
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 0.4, 20), trimMat);
    emitter.rotation.x = Math.PI / 2; emitter.position.z = 0.22;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc857 }));
    core.position.z = 0.37; weaponGroup.add(rail, emitter, core);
  } else if (heroDef.id === 'THUNDRAX') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.2, 14), trimMat);
    shaft.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 12, 24, Math.PI * 1.2), trimMat);
    blade.position.z = 0.92;
    const secondBlade = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 12, 32, Math.PI * 1.05), trimMat);
    secondBlade.position.set(0, 0.05, 0.96); secondBlade.rotation.z = Math.PI;
    weaponGroup.add(shaft, blade, secondBlade);
  } else if (heroDef.id === 'BASTION') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.07, 32), trimMat);
    disc.rotation.x = Math.PI / 2;
    const shieldCore = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.085, 48), armorMat);
    const shieldRune = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 10, 48), new THREE.MeshBasicMaterial({ color: 0xc5f6ff }));
    shieldRune.position.y = 0.055; weaponGroup.add(disc, shieldCore, shieldRune);
  } else if (heroDef.id === 'KRONO') {
    const clamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 2), trimMat);
    const knuckle = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), armorMat);
    knuckle.position.set(0, -0.1, 0.14); weaponGroup.add(clamp, knuckle);
  } else if (heroDef.id === 'NYX') {
    const tonfa = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 10, 22, Math.PI), trimMat);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.035, 10, 26, Math.PI * 0.72), trimMat);
    crescent.position.set(0.12, 0.08, 0.12); crescent.rotation.z = Math.PI;
    weaponGroup.add(tonfa, crescent);
  } else if (heroDef.id === 'KESTREL') {
    bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.034, 10, 28, Math.PI * 0.92), trimMat);
    bowArc.rotation.z = -Math.PI * 0.46;
    leftArmPivot.add(bowArc);
    bowArc.position.set(0, -0.68, 0.24);

    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.8, 14), armorMat);
    quiver.position.set(0.24, 1.65, -0.34);
    quiver.rotation.z = -0.35;
    root.add(quiver);

    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.94, 10), trimMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, -0.65, 0.35);
    weaponGroup.add(arrow);
  }
  rightArmPivot.add(weaponGroup);

  // Sculpted Thighs + Armored Greaves/Boots
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.22, 0.96, 0);
  const leftThigh = capsule(0.155, 0.32, underSuitMat, 36);
  leftThigh.position.y = -0.22;
  const leftKneePivot = new THREE.Group(); leftKneePivot.position.set(0, -0.43, 0);
  const leftKnee = new THREE.Mesh(new THREE.SphereGeometry(0.155, 36, 28), armorMat);
  leftKnee.scale.set(0.92, 0.78, 0.84); leftKnee.position.set(0, 0.02, 0.105);
  const leftGreave = capsule(0.145, 0.34, armorMat, 36);
  leftGreave.position.set(0, -0.27, 0.015);
  const leftBoot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 32, 24), armorMat);
  leftBoot.scale.set(0.92, 0.62, 1.5); leftBoot.position.set(0, -0.39, 0.095);
  leftKneePivot.add(leftKnee, leftGreave, leftBoot);
  leftLegPivot.add(leftThigh, leftKneePivot);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.22, 0.96, 0);
  const rightThigh = capsule(0.155, 0.32, underSuitMat, 36);
  rightThigh.position.y = -0.22;
  const rightKneePivot = new THREE.Group(); rightKneePivot.position.set(0, -0.43, 0);
  const rightKnee = new THREE.Mesh(new THREE.SphereGeometry(0.155, 36, 28), armorMat);
  rightKnee.scale.set(0.92, 0.78, 0.84); rightKnee.position.set(0, 0.02, 0.105);
  const rightGreave = capsule(0.145, 0.34, armorMat, 36);
  rightGreave.position.set(0, -0.27, 0.015);
  const rightBoot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 32, 24), armorMat);
  rightBoot.scale.set(0.92, 0.62, 1.5); rightBoot.position.set(0, -0.39, 0.095);
  rightKneePivot.add(rightKnee, rightGreave, rightBoot);
  rightLegPivot.add(rightThigh, rightKneePivot);
  root.add(rightLegPivot);

  const runeHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.035, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  runeHalo.rotation.x = Math.PI / 2;
  runeHalo.position.y = 0.06;
  runeHalo.visible = false;
  root.add(runeHalo);
  enableAOUV(root);

  return {
    root,
    torso,
    head,
    core,
    armorMat,
    trimMat,
    leftArmPivot,
    rightArmPivot,
    weaponGroup,
    bowArc,
    wings,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    runeHalo
  };
}


