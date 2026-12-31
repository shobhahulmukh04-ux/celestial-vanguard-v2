import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createTwilightSkyDome, createSparkPortalMaterial, createStarConduitBeamMaterial } from './shaders.js';

export function createMarblePBRTextures() {
  const size = 512;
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

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);

  return { map, roughnessMap };
}

export function buildSculptedCitadel(scene, renderer) {
  scene.fog = new THREE.FogExp2(0x070b19, 0.0042);
  const skyDome = createTwilightSkyDome();
  scene.add(skyDome);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x162447);
    const keyOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffdf9e }));
    keyOrb.position.set(25, 30, -25);
    const rimOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ color: 0x38d9f5 }));
    rimOrb.position.set(-25, 18, 25);
    envScene.add(keyOrb, rimOrb);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  } catch {}

  const ambient = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.25);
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

  const { map, roughnessMap } = createMarblePBRTextures();
  const floorMat = new THREE.MeshPhysicalMaterial({
    map,
    roughnessMap,
    roughness: 0.14,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(86, 88, 2.4, 72), floorMat);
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
  const colGeo = new THREE.LatheGeometry(colPoints, 32);
  const colMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.82, roughness: 0.18, clearcoat: 0.9 });
  const runeRingMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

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

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.06, 12, 36), runeRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 7.2, cz);
    scene.add(ring);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 2), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    flame.position.set(cx, 15.8, cz);
    scene.add(flame);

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
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 1] = Math.random() * 44;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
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
    sunLight,
    ambient,
    obstacles,
    exitPortalMat,
    starBeam,
    starBeamMat,
    weatherPoints,
    portalLegionGroup,
    legionPortalMat
  };
}

const gltfLoader = new GLTFLoader();
const modelUrl = ['https:/', 'cdn.jsdelivr.net', 'npm', 'three@0.170.0', 'examples', 'models', 'gltf', 'Xbot.glb'].join('/');

export function buildSculptedHeroRig(heroDef) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.primary,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.accent,
    metalness: 0.95,
    roughness: 0.1,
    emissive: heroDef.accent,
    emissiveIntensity: 0.65
  });

  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();

  const rigObj = {
    root,
    armorMat,
    trimMat,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    mixer: null,
    idleAction: null,
    runAction: null,
    runeHalo: null
  };

  gltfLoader.load(modelUrl, (gltf) => {
    const model = gltf.scene;
    model.scale.set(1.45, 1.45, 1.45);
    model.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (/surface/i.test(child.name)) child.material = armorMat;
        else child.material = trimMat;
      }
    });
    root.add(model);

    if (gltf.animations && gltf.animations.length) {
      const mixer = new THREE.AnimationMixer(model);
      const idleClip = gltf.animations.find(c => /idle/i.test(c.name)) || gltf.animations[0];
      const runClip = gltf.animations.find(c => /run/i.test(c.name)) || gltf.animations[1] || idleClip;
      rigObj.mixer = mixer;
      rigObj.idleAction = mixer.clipAction(idleClip);
      rigObj.runAction = mixer.clipAction(runClip);
      rigObj.idleAction.play();
    }
  });

  const runeHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.035, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  runeHalo.rotation.x = Math.PI / 2;
  runeHalo.position.y = 0.06;
  runeHalo.visible = false;
  root.add(runeHalo);
  rigObj.runeHalo = runeHalo;

  return rigObj;
}
