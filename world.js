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

function createWetAsphaltMaps() {
  const size = 1024;
  const albedoCanvas = document.createElement('canvas'); albedoCanvas.width = albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');
  ctx.fillStyle = '#161c27'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 18000; i++) {
    const v = 25 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 10},${0.08 + Math.random() * 0.2})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  for (let i = 0; i < 65; i++) {
    ctx.strokeStyle = `rgba(104,118,137,${0.025 + Math.random() * 0.035})`;
    ctx.lineWidth = 1 + Math.random() * 2; ctx.beginPath();
    let x = Math.random() * size, y = Math.random() * size; ctx.moveTo(x, y);
    for (let j = 0; j < 5; j++) { x += (Math.random() - 0.5) * 120; y += (Math.random() - 0.5) * 80; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const roughCanvas = document.createElement('canvas'); roughCanvas.width = roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d'); roughCtx.fillStyle = '#464646'; roughCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 9000; i++) {
    const v = 55 + Math.floor(Math.random() * 120); roughCtx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    roughCtx.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  const aoCanvas = document.createElement('canvas'); aoCanvas.width = aoCanvas.height = size;
  const aoCtx = aoCanvas.getContext('2d'); aoCtx.fillStyle = '#dfdfdf'; aoCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 150; i++) {
    aoCtx.fillStyle = `rgba(8,12,18,${0.08 + Math.random() * 0.22})`;
    aoCtx.fillRect(Math.random() * size, Math.random() * size, 4 + Math.random() * 35, 1 + Math.random() * 3);
  }
  const normalData = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    const grit = Math.sin(x * 0.21 + Math.sin(y * 0.09)) * 7;
    normalData[i] = 128 + grit; normalData[i + 1] = 128 + Math.cos(y * 0.17 + Math.sin(x * 0.04)) * 6;
    normalData[i + 2] = 250; normalData[i + 3] = 255;
  }
  const albedo = new THREE.CanvasTexture(albedoCanvas); albedo.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  const aoMap = new THREE.CanvasTexture(aoCanvas);
  const normalMap = new THREE.DataTexture(normalData, size, size, THREE.RGBAFormat);
  [albedo, roughnessMap, aoMap, normalMap].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(8, 18); t.needsUpdate = true; });
  return { albedo, roughnessMap, aoMap, normalMap };
}

function createCityFacadeMaterials() {
  const palettes = [[0x27f0df, 0xff664f], [0x37b9ff, 0xff4aa5], [0xff8b46, 0x4ce9d6], [0xb36cff, 0x50d6ff]];
  return palettes.map(([a, b], variant) => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = variant % 2 ? '#121a28' : '#17202d'; ctx.fillRect(0, 0, 512, 512);
    const glowCanvas = document.createElement('canvas'); glowCanvas.width = glowCanvas.height = 512;
    const glowCtx = glowCanvas.getContext('2d'); glowCtx.fillStyle = '#000'; glowCtx.fillRect(0, 0, 512, 512);
    const cols = 16, rows = 22, cw = 512 / cols, ch = 512 / rows;
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const x = col * cw + 5, y = row * ch + 4, w = cw - 11, h = ch - 9;
      ctx.fillStyle = '#0a111b'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
      if (Math.random() < 0.39) {
        const rgb = Math.random() < 0.72 ? a : b;
        const color = `#${rgb.toString(16).padStart(6, '0')}`;
        ctx.fillStyle = color; ctx.globalAlpha = 0.42 + Math.random() * 0.5; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
        glowCtx.fillStyle = color; glowCtx.globalAlpha = 0.65 + Math.random() * 0.35; glowCtx.fillRect(x, y, w, h); glowCtx.globalAlpha = 1;
      } else { ctx.fillStyle = '#27313c'; ctx.fillRect(x, y, w, h); }
    }
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    const emissiveMap = new THREE.CanvasTexture(glowCanvas); emissiveMap.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshPhysicalMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.78, color: 0x9aa8b5, metalness: 0.36, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  });
}

function createNeonSignMaterial(label, accent) {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#080d16'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = `#${accent.toString(16).padStart(6, '0')}`; ctx.lineWidth = 5; ctx.strokeRect(4, 4, 504, 120);
  ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 18; ctx.fillStyle = '#fff5ec';
  ctx.font = 'italic 900 62px "Segoe UI", "Yu Gothic", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 256, 67, 470);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, side: THREE.DoubleSide });
}

function createStreetTree(x, z, variant, leafMaterials, barkMaterial) {
  const root = new THREE.Group(); root.position.set(x, 0, z);
  const trunkProfile = [new THREE.Vector2(0, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0.18, 1.2), new THREE.Vector2(0.14, 3.3), new THREE.Vector2(0.085, 5.7), new THREE.Vector2(0, 5.9)];
  const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkProfile, 20), barkMaterial); trunk.castShadow = true; root.add(trunk);
  for (const side of [-1, 1]) {
    const branchCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 3.5, 0), new THREE.Vector3(side * 0.6, 4.4, 0), new THREE.Vector3(side * 1.45, 5.0, 0.1), new THREE.Vector3(side * 2.1, 5.15, 0.1)]);
    const branch = new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 18, 0.11, 8, false), barkMaterial); branch.castShadow = true; root.add(branch);
  }
  const canopy = new THREE.Group(); canopy.position.y = 5.7; root.add(canopy);
  const puffGeo = new THREE.SphereGeometry(1, 24, 18);
  const clusters = [[0, 0.65, 0, 2.25, 1.65, 1.8], [-1.45, 0.05, 0.2, 1.55, 1.35, 1.55], [1.45, 0.12, -0.1, 1.55, 1.4, 1.55], [0.15, 1.25, 1.0, 1.55, 1.3, 1.3], [-0.35, 0.9, -1.05, 1.45, 1.25, 1.4], [-2.2, 0.7, -0.1, 1.05, 1.0, 1.1], [2.15, 0.8, 0.2, 1.1, 1.05, 1.1]];
  clusters.forEach((cluster, i) => {
    const puff = new THREE.Mesh(puffGeo, leafMaterials[(variant + (i === 0 ? 0 : i % 2)) % leafMaterials.length]);
    puff.position.set(cluster[0], cluster[1], cluster[2]); puff.scale.set(cluster[3], cluster[4], cluster[5]); puff.castShadow = true; puff.receiveShadow = true; canopy.add(puff);
  });
  return { group: root, canopy, phase: variant * 1.37 + z * 0.08 };
}

function createTrafficCar(paint, trim) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.72, roughness: 0.19, clearcoat: 1, clearcoatRoughness: 0.06 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x0b1c27, metalness: 0.38, roughness: 0.1, transmission: 0.15, clearcoat: 1 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x080b10, roughness: 0.82 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.48, 4.25), bodyMat); body.position.y = 0.55; body.castShadow = true; body.receiveShadow = true; group.add(body);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.22, 1.5), bodyMat); hood.position.set(0, 0.86, -1.25); group.add(hood);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 1.75), glassMat); cabin.position.set(0, 0.98, 0.12); cabin.castShadow = true; group.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.13, 1.05), bodyMat); roof.position.set(0, 1.27, 0.18); group.add(roof);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.09, 0.18), bodyMat); spoiler.position.set(0, 1.02, 1.92); group.add(spoiler);
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xff214a, toneMapped: false });
  const headMat = new THREE.MeshBasicMaterial({ color: trim, toneMapped: false });
  for (const side of [-1, 1]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 24), rubberMat); wheel.rotation.z = Math.PI / 2; wheel.position.set(side * 1.06, 0.4, -1.25); group.add(wheel);
    const rearWheel = wheel.clone(); rearWheel.position.z = 1.25; group.add(rearWheel);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.06), tailMat); tail.position.set(side * 0.64, 0.72, 2.14); group.add(tail);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.1, 0.06), headMat); head.position.set(side * 0.64, 0.71, -2.15); group.add(head);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.13, 0.35), bodyMat); mirror.position.set(side * 1.16, 0.91, -0.55); group.add(mirror);
  }
  const underGlow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 2.5), new THREE.MeshBasicMaterial({ color: trim, transparent: true, opacity: 0.48, toneMapped: false })); underGlow.position.y = 0.19; group.add(underGlow);
  return group;
}

export function buildSculptedCitadel(scene, renderer) {
  scene.background = new THREE.Color(0x76707a);
  scene.fog = new THREE.FogExp2(0x5c5965, 0.006);
  const skyDome = createTwilightSkyDome(); scene.add(skyDome);

  let environmentTarget = null;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene(); envScene.background = new THREE.Color(0x777485);
    const orbMat = color => new THREE.MeshBasicMaterial({ color, toneMapped: false });
    const sunOrb = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), orbMat(0xff855d)); sunOrb.position.set(35, 12, -58);
    const cyanOrb = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), orbMat(0x24f0dd)); cyanOrb.position.set(-45, 14, -28);
    const pinkOrb = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 12), orbMat(0xff3c9f)); pinkOrb.position.set(28, 20, 24);
    envScene.add(sunOrb, cyanOrb, pinkOrb); environmentTarget = pmrem.fromScene(envScene, 0.05);
    scene.environment = environmentTarget.texture; pmrem.dispose();
  } catch {}

  const ambient = new THREE.HemisphereLight(0xb7c7de, 0x171b28, 1.62); scene.add(ambient);
  const sunLight = new THREE.DirectionalLight(0xffc19b, 2.45);
  sunLight.position.set(26, 42, -34); sunLight.castShadow = true; sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2; sunLight.shadow.camera.far = 190;
  sunLight.shadow.camera.left = -78; sunLight.shadow.camera.right = 78; sunLight.shadow.camera.top = 78; sunLight.shadow.camera.bottom = -78;
  sunLight.shadow.bias = -0.00035; scene.add(sunLight);
  const rimLight = new THREE.DirectionalLight(0x28eadc, 2.15); rimLight.position.set(-38, 26, 32); scene.add(rimLight);
  const magentaFill = new THREE.DirectionalLight(0x6d4d83, 0.65); magentaFill.position.set(30, 18, 45); scene.add(magentaFill);

  const { bumpMap, normalMap, roughnessMap, aoMap, armorMap, map } = createMarblePBRTextures();
  const asphalt = createWetAsphaltMaps();
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 12);
  [map, roughnessMap, bumpMap, normalMap, aoMap, armorMap, asphalt.albedo, asphalt.roughnessMap, asphalt.aoMap, asphalt.normalMap].forEach(texture => { texture.anisotropy = anisotropy; texture.needsUpdate = true; });
  heroSurfaceMaps = { bumpMap, normalMap, roughnessMap, aoMap, armorMap };
  const floorMat = new THREE.MeshPhysicalMaterial({ map: asphalt.albedo, roughnessMap: asphalt.roughnessMap, normalMap: asphalt.normalMap, normalScale: new THREE.Vector2(0.36, 0.36), aoMap: asphalt.aoMap, aoMapIntensity: 1.1, roughness: 0.24, metalness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, color: 0x8998aa });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), floorMat); enableAOUV(floor); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.18; floor.receiveShadow = true; scene.add(floor);

  const roadMat = new THREE.MeshPhysicalMaterial({ color: 0x252b35, roughness: 0.18, metalness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06, normalMap: asphalt.normalMap, normalScale: new THREE.Vector2(0.22, 0.22) });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(31, 184), roadMat); road.rotation.x = -Math.PI / 2; road.position.y = -0.04; road.receiveShadow = true; scene.add(road);
  const sidewalkMat = new THREE.MeshPhysicalMaterial({ color: 0x303541, roughness: 0.34, metalness: 0.16, clearcoat: 0.8 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x24dccc, emissive: 0x0a6768, emissiveIntensity: 0.72, roughness: 0.28 });
  for (const side of [-1, 1]) {
    const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.3, 184), sidewalkMat); sidewalk.position.set(side * 18.1, 0.02, 0); sidewalk.receiveShadow = true; sidewalk.castShadow = true; scene.add(sidewalk);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 184), curbMat); curb.position.set(side * 15.95, 0.21, 0); scene.add(curb);
  }
  const marking = new THREE.MeshStandardMaterial({ color: 0xffc66d, emissive: 0xff6c26, emissiveIntensity: 0.24, roughness: 0.3 });
  const laneWhite = new THREE.MeshStandardMaterial({ color: 0xdce5ee, emissive: 0x71809a, emissiveIntensity: 0.14, roughness: 0.3 });
  for (const x of [1.05, 1.32]) { const line = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.018, 184), marking); line.position.set(x, 0.015, 0); scene.add(line); }
  for (const x of [-10.1, -5.05, 5.05, 10.1]) for (let z = -86; z <= 86; z += 13) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(x === -10.1 || x === 10.1 ? 0.12 : 0.14, 0.018, 4.5), laneWhite);
    dash.position.set(x, 0.018, z); scene.add(dash);
  }

  const reflectionColors = [0x20e9dc, 0xff4b96, 0xff793a];
  const reflectionMats = reflectionColors.map(color => {
    const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 512;
    const ctx = canvas.getContext('2d'); const c = new THREE.Color(color);
    const grad = ctx.createRadialGradient(64, 256, 5, 64, 256, 230);
    grad.addColorStop(0, `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},0.35)`); grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 512);
    const texture = new THREE.CanvasTexture(canvas);
    return new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  });
  for (let z = -78; z <= 76; z += 19) for (let i = 0; i < 3; i++) {
    const puddle = new THREE.Mesh(new THREE.PlaneGeometry(2.4 + (i % 2) * 1.7, 10 + i * 2), reflectionMats[(i + Math.floor((z + 78) / 19)) % reflectionMats.length]);
    puddle.rotation.x = -Math.PI / 2; puddle.position.set((i - 1) * 5.8 + Math.sin(z) * 1.4, 0.009, z); scene.add(puddle);
  }

  const facades = createCityFacadeMaterials();
  const signDefs = [['EDENFALL', 0x28f1df], ['電気街', 0xff477e], ['夜市 09', 0xffa149], ['SHUTO / 07', 0x38c9ff], ['火車', 0xb779ff]];
  const signMaterials = signDefs.map(([label, color]) => createNeonSignMaterial(label, color));
  const towerMat = new THREE.MeshPhysicalMaterial({ color: 0x242c3b, metalness: 0.65, roughness: 0.34, clearcoat: 0.8 });
  const obstacles = [];
  for (const side of [-1, 1]) for (let row = 0; row < 9; row++) {
    const z = -88 + row * 22 + (Math.random() - 0.5) * 7;
    const center = 28 + (row % 3) * 12 + Math.random() * 11;
    const width = 9 + Math.random() * 8, depth = 13 + Math.random() * 8, height = 24 + Math.random() * 42;
    const block = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), facades[(row + (side > 0 ? 1 : 0)) % facades.length]);
    block.position.set(side * center, height / 2 - 0.18, z); block.castShadow = true; block.receiveShadow = true; scene.add(block);
    const crownH = 3 + (row % 3) * 2;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(width * 0.66, crownH, depth * 0.58), towerMat);
    crown.position.set(side * center, height + crownH / 2 - 0.18, z); crown.castShadow = true; scene.add(crown);
    if (row % 2 === 0) {
      const aerial = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 4 + row % 3, 8), towerMat);
      aerial.position.set(side * center, height + crownH + 2, z); scene.add(aerial);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: row % 4 ? 0x30f1df : 0xff586e, toneMapped: false }));
      beacon.position.copy(aerial.position).add(new THREE.Vector3(0, 2.1, 0)); scene.add(beacon);
    }
    const signIdx = (row + (side > 0 ? 2 : 0)) % signMaterials.length;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(8.3, width * 0.8), 2.05), signMaterials[signIdx]);
    sign.rotation.y = -side * Math.PI / 2; sign.position.set(side * (center - width * 0.5 - 0.04), Math.min(7.8, height * 0.3), z + depth * 0.2); scene.add(sign);
    obstacles.push({ x: side * (center - width * 0.5), z, r: 2.4 });
  }

  const streetPosts = [];
  const postMat = new THREE.MeshStandardMaterial({ color: 0x394653, metalness: 0.82, roughness: 0.23 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0x63fff0, toneMapped: false });
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = side * 14.6, z = -78 + i * 30;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.17, 8.5, 16), postMat); post.position.set(x, 4.1, z); post.castShadow = true; scene.add(post);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.5, 12), postMat); arm.rotation.z = side * Math.PI / 2.4; arm.position.set(x - side * 0.9, 8.1, z); scene.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.14, 0.32), lampMat); lamp.position.set(x - side * 1.75, 7.55, z); scene.add(lamp);
    const light = new THREE.PointLight(0x37f5df, 2.6, 18, 2); light.position.set(x - side * 1.7, 7.0, z); scene.add(light);
    streetPosts.push({ light, phase: i * 0.65 + (side > 0 ? 1.2 : 0) });
    obstacles.push({ x, z, r: 0.8 });
  }

  for (let side of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = -72 + i * 22;
    const shop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 5.8, 11.2), facades[(i + 2) % facades.length]);
    shop.position.set(side * 21.5, 2.7, z); shop.castShadow = true; shop.receiveShadow = true; scene.add(shop);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.7), signMaterials[(i + (side > 0 ? 1 : 0)) % signMaterials.length]);
    sign.rotation.y = -side * Math.PI / 2; sign.position.set(side * 17.64, 4.7, z); scene.add(sign);
    const accent = new THREE.PointLight(i % 2 ? 0xff4c91 : 0x38efdf, 2.2, 12, 2); accent.position.set(side * 17.3, 4.5, z); scene.add(accent);
    obstacles.push({ x: side * 21.5, z, r: 4 });
  }

  const treeBark = new THREE.MeshPhysicalMaterial({ color: 0x332a2d, metalness: 0.12, roughness: 0.82 });
  const leafMaterials = [
    new THREE.MeshPhysicalMaterial({ color: 0xc84770, roughness: 0.88, emissive: 0x35101c, emissiveIntensity: 0.22 }),
    new THREE.MeshPhysicalMaterial({ color: 0xe07891, roughness: 0.84, emissive: 0x4b1727, emissiveIntensity: 0.2 }),
    new THREE.MeshPhysicalMaterial({ color: 0x267d72, roughness: 0.9, emissive: 0x0b2724, emissiveIntensity: 0.14 })
  ];
  const trees = [];
  for (const side of [-1, 1]) for (let i = 0; i < 6; i++) {
    const tree = createStreetTree(side * (18.6 + (i % 2) * 0.6), -83 + i * 30.8, (i + (side > 0 ? 1 : 0)) % 4 === 0 ? 2 : (i + (side > 0 ? 1 : 0)) % 3, leafMaterials, treeBark);
    scene.add(tree.group); trees.push(tree);
  }

  const crosswalkMat = new THREE.MeshStandardMaterial({ color: 0xd7e6eb, emissive: 0x465d67, emissiveIntensity: 0.18, roughness: 0.38 });
  for (const z of [-48, 30]) for (let x = -14; x <= 14; x += 2.1) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.02, 0.72), crosswalkMat); stripe.position.set(x, 0.02, z); scene.add(stripe);
  }

  const trafficCars = [];
  const trafficSpecs = [
    { paint: 0x9e2730, trim: 0xff363b, x: -9.2, z: -21, velocity: -2.25 },
    { paint: 0x72818d, trim: 0x72ebee, x: 9.0, z: -43, velocity: 3.2 },
    { paint: 0x273b56, trim: 0x39dced, x: 9.1, z: -72, velocity: 2.7 },
    { paint: 0xc04c2e, trim: 0xff764c, x: -9.0, z: -59, velocity: -2.8 }
  ];
  trafficSpecs.forEach(spec => {
    const car = createTrafficCar(spec.paint, spec.trim); car.position.set(spec.x, 0, spec.z); scene.add(car);
    trafficCars.push({ group: car, velocity: spec.velocity, baseX: spec.x });
  });

  const godRays = [];
  for (let i = 0; i < 5; i++) {
    const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.72, 34, 8, 1, true), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x41ded7 : 0xff9675, transparent: true, opacity: 0.034, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false }));
    ray.position.set(-24 + i * 12, 21 + (i % 2) * 2, -63 - i * 4); ray.rotation.z = (i - 2) * 0.11; scene.add(ray); godRays.push(ray);
  }

  const hovercraft = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: 0x202936, metalness: 0.78, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x52c8d6, emissive: 0x0c626b, emissiveIntensity: 0.9, metalness: 0.36, roughness: 0.12, transmission: 0.3, clearcoat: 1 });
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 24), bodyMat); hull.scale.set(3.3, 0.45, 1.2); hull.castShadow = true; hovercraft.add(hull);
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), glassMat); canopy.scale.set(1.45, 0.62, 0.74); canopy.position.set(0, 0.34, -0.2); hovercraft.add(canopy);
  const wing = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.16, 0.78), bodyMat); wing.position.y = -0.04; hovercraft.add(wing);
  const orangeEdge = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.04, 0.08), new THREE.MeshBasicMaterial({ color: 0xff633d, toneMapped: false })); orangeEdge.position.set(0, 0.06, 0.2); hovercraft.add(orangeEdge);
  const cyanEdge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.05, 0.08), lampMat); cyanEdge.position.set(0, -0.18, 1.05); hovercraft.add(cyanEdge);
  hull.scale.x = 4.65; canopy.scale.x = 2.05;
  const wingGlowMat = new THREE.MeshBasicMaterial({ color: 0xff633d, toneMapped: false });
  for (const side of [-1, 1]) {
    const wingShape = new THREE.Shape();
    wingShape.moveTo(side * 0.7, -2.8); wingShape.lineTo(side * 7.8, -1.4); wingShape.lineTo(side * 11.4, 1.4);
    wingShape.lineTo(side * 9.6, 2.5); wingShape.lineTo(side * 4.6, 1.35); wingShape.lineTo(side * 1.2, 1.1); wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.16, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.13, bevelThickness: 0.08 }); wingGeo.rotateX(-Math.PI / 2);
    const outerWing = new THREE.Mesh(wingGeo, bodyMat); outerWing.position.y = -0.1; outerWing.castShadow = true; hovercraft.add(outerWing);
    const traceCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(side * 1.1, -0.015, 2.5), new THREE.Vector3(side * 4.2, 0.025, 1.5), new THREE.Vector3(side * 8.8, 0.015, 0.8), new THREE.Vector3(side * 10.5, -0.01, -0.7)]);
    const trace = new THREE.Mesh(new THREE.TubeGeometry(traceCurve, 38, 0.055, 8, false), wingGlowMat); hovercraft.add(trace);
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.25, 5), bodyMat); fin.rotation.x = -Math.PI / 2; fin.rotation.z = side * 0.25; fin.position.set(side * 3.2, 0.6, -2.7); hovercraft.add(fin);
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 1.25, 24), bodyMat); engine.rotation.x = Math.PI / 2; engine.position.set(side * 3.05, -0.16, 0.5); hovercraft.add(engine);
    const jet = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: 0x29eee3, toneMapped: false })); jet.position.set(side * 3.05, -0.16, 1.14); hovercraft.add(jet);
  }
  const tailSpine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 4.8), new THREE.MeshStandardMaterial({ color: 0x536272, metalness: 0.88, roughness: 0.16 })); tailSpine.position.set(0, 0.06, -1.2); hovercraft.add(tailSpine);
  hovercraft.position.set(0, 18.5, -37); hovercraft.rotation.y = Math.PI; scene.add(hovercraft);

  const portalGroup = new THREE.Group(); portalGroup.position.set(0, 0, -56);
  const archMat = new THREE.MeshPhysicalMaterial({ color: 0x263543, metalness: 0.92, roughness: 0.14, clearcoat: 1 });
  const archTorus = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.42, 20, 56, Math.PI), archMat); archTorus.position.y = 0.2; portalGroup.add(archTorus);
  const exitPortalMat = createSparkPortalMaterial(0x24f1df);
  const exitPortalDisc = new THREE.Mesh(new THREE.CircleGeometry(5.2, 48), exitPortalMat); exitPortalDisc.position.y = 2.8; portalGroup.add(exitPortalDisc); scene.add(portalGroup);
  const starBeamMat = createStarConduitBeamMaterial();
  const starBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.4, 130, 32, 1, true), starBeamMat); starBeam.position.y = 65; scene.add(starBeam);

  const rainCount = 1450;
  const rainPositions = new Float32Array(rainCount * 6), rainVelocity = new Float32Array(rainCount);
  for (let i = 0; i < rainCount; i++) {
    const x = (Math.random() - 0.5) * 105, y = Math.random() * 39 + 1, z = (Math.random() - 0.5) * 110;
    const k = i * 6; rainPositions[k] = x; rainPositions[k + 1] = y; rainPositions[k + 2] = z;
    rainPositions[k + 3] = x - 0.13; rainPositions[k + 4] = y - 0.75; rainPositions[k + 5] = z + 0.18;
    rainVelocity[i] = 13 + Math.random() * 11;
  }
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3)); rainGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 17, 0), 130);
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xa9d8e5, transparent: true, opacity: 0.38, depthWrite: false })); scene.add(rain);

  const portalLegionGroup = new THREE.Group(); portalLegionGroup.visible = false;
  const legionPortalMat = createSparkPortalMaterial(0xff783e);
  for (let i = 0; i < 30; i++) { const pMesh = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), legionPortalMat); const angle = -Math.PI * 0.9 + (i / 29) * Math.PI * 0.8; pMesh.position.set(Math.sin(angle) * 42, 4 + (i % 3) * 3.2, -Math.cos(angle) * 36 + 18); pMesh.lookAt(0, 3, 0); portalLegionGroup.add(pMesh); }
  scene.add(portalLegionGroup);
  return { skyDome, environmentTarget, sunLight, ambient, obstacles, exitPortalMat, starBeam, starBeamMat, weatherPoints: rain, emberVelocity: rainVelocity, weatherType: 'rain', islands: [], godRays, armorMap, bumpMap, normalMap, roughnessMap, portalLegionGroup, legionPortalMat, streetPosts, trees, trafficCars, hovercraft, hovercraftBaseY: hovercraft.position.y };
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


