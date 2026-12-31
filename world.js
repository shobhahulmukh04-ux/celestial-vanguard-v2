import * as THREE from 'three';
import { createTwilightSkyDome, createSparkPortalMaterial, createStarConduitBeamMaterial } from './shaders.js';

export function createMarblePBRTextures() {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = diffCanvas.height = size;
  const dCtx = diffCanvas.getContext('2d');

  const bgGrad = dCtx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, '#162038');
  bgGrad.addColorStop(0.5, '#1e2b4a');
  bgGrad.addColorStop(1, '#131c33');
  dCtx.fillStyle = bgGrad;
  dCtx.fillRect(0, 0, size, size);

  const step = 128;
  dCtx.strokeStyle = 'rgba(245, 196, 81, 0.42)';
  dCtx.lineWidth = 3;
  for (let x = 0; x <= size; x += step) {
    dCtx.beginPath(); dCtx.moveTo(x, 0); dCtx.lineTo(x, size); dCtx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.lineTo(size, y); dCtx.stroke();
  }

  for (let i = 0; i < 60; i++) {
    dCtx.strokeStyle = i % 2 === 0 ? 'rgba(56, 217, 245, 0.14)' : 'rgba(255, 230, 160, 0.12)';
    dCtx.lineWidth = 1.5 + (i % 3);
    dCtx.beginPath();
    let vx = Math.random() * size;
    let vy = Math.random() * size;
    dCtx.moveTo(vx, vy);
    for (let s = 0; s < 6; s++) {
      vx += (Math.random() - 0.5) * 95;
      vy += (Math.random() - 0.5) * 95;
      dCtx.lineTo(vx, vy);
    }
    dCtx.stroke();
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#262626';
  rCtx.fillRect(0, 0, size, size);

  const map = new THREE.CanvasTexture(diffCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.colorSpace = THREE.SRGBColorSpace;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);

  return { map, roughnessMap };
}

export function buildSculptedCitadel(scene, renderer) {
  const skyDome = createTwilightSkyDome();
  scene.add(skyDome);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x283b66);
    const keyOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffe4a0 }));
    keyOrb.position.set(25, 30, -25);
    const rimOrb = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 16), new THREE.MeshBasicMaterial({ color: 0x38d9f5 }));
    rimOrb.position.set(-25, 18, 25);
    envScene.add(keyOrb, rimOrb);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  } catch {}

  const ambient = new THREE.HemisphereLight(0x93c5fd, 0x312e81, 1.45);
  scene.add(ambient);

  const sunLight = new THREE.DirectionalLight(0xffe6b3, 3.2);
  sunLight.position.set(42, 48, -48);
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

  const rimLight = new THREE.DirectionalLight(0x38d9f5, 1.8);
  rimLight.position.set(-40, 26, 42);
  scene.add(rimLight);

  const { map, roughnessMap } = createMarblePBRTextures();
  const floorMat = new THREE.MeshPhysicalMaterial({
    map,
    roughnessMap,
    roughness: 0.16,
    metalness: 0.55,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(86, 88, 2.4, 72), floorMat);
  floor.position.y = -1.2;
  floor.receiveShadow = true;
  scene.add(floor);

  [12, 26, 44, 62].forEach((r, idx) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.25, r + 0.25, 64),
      new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0xf5c451 : 0x38d9f5, side: THREE.DoubleSide, transparent: true, opacity: 0.55 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    scene.add(ring);
  });

  const colPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.9, 0.0),
    new THREE.Vector2(1.65, 1.1),
    new THREE.Vector2(1.15, 2.0),
    new THREE.Vector2(1.05, 13.0),
    new THREE.Vector2(1.55, 14.2),
    new THREE.Vector2(1.95, 15.2),
    new THREE.Vector2(0.0, 15.2)
  ];
  const colGeo = new THREE.LatheGeometry(colPoints, 28);
  const colMat = new THREE.MeshPhysicalMaterial({ color: 0x263450, metalness: 0.72, roughness: 0.22, clearcoat: 0.8 });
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

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.08, 10, 32), runeRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 7.5, cz);
    scene.add(ring);

    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    flame.position.set(cx, 16.2, cz);
    scene.add(flame);

    obstacles.push({ x: cx, z: cz, r: 1.8 });
  }

  const islandMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.5 });
  const crystalMat = new THREE.MeshBasicMaterial({ color: 0x38d9f5 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.3;
    const dist = 105 + (k % 3) * 18;
    const island = new THREE.Group();
    const rock = new THREE.Mesh(new THREE.ConeGeometry(11 + (k % 4) * 3, 22, 7), islandMat);
    rock.rotation.x = Math.PI;
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(11 + (k % 4) * 3, 10, 2, 7), floorMat);
    topCap.position.y = 11;
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0), crystalMat);
    spire.position.y = 16;
    island.add(rock, topCap, spire);
    island.position.set(Math.cos(a) * dist, 14 + (k % 3) * 9, Math.sin(a) * dist);
    scene.add(island);
  }

  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffe099,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  for (let s = 0; s < 5; s++) {
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(14, 68, 24, 1, true), shaftMat);
    shaft.position.set(-24 + s * 12, 30, -22 + (s % 2) * 16);
    shaft.rotation.z = -0.28;
    scene.add(shaft);
  }

  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -56);
  const archTorus = new THREE.Mesh(
    new THREE.TorusGeometry(5.6, 0.48, 16, 48, Math.PI),
    new THREE.MeshPhysicalMaterial({ color: 0x475569, metalness: 0.92, roughness: 0.16 })
  );
  archTorus.position.y = 0.2;
  portalGroup.add(archTorus);

  const exitPortalMat = createSparkPortalMaterial(0x38d9f5);
  const exitPortalDisc = new THREE.Mesh(new THREE.CircleGeometry(5.2, 40), exitPortalMat);
  exitPortalDisc.position.y = 2.8;
  portalGroup.add(exitPortalDisc);
  scene.add(portalGroup);

  const starBeamMat = createStarConduitBeamMaterial();
  const starBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.6, 130, 32, 1, true), starBeamMat);
  starBeam.position.y = 65;
  scene.add(starBeam);

  const pCount = 900;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 120;
    pPos[i * 3 + 1] = Math.random() * 48;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 120;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xfde047, size: 0.34, transparent: true, opacity: 0.85 });
  const weatherPoints = new THREE.Points(pGeo, pMat);
  scene.add(weatherPoints);

  const portalLegionGroup = new THREE.Group();
  portalLegionGroup.visible = false;
  const legionPortalMat = createSparkPortalMaterial(0xf59e0b);
  for (let i = 0; i < 30; i++) {
    const pMesh = new THREE.Mesh(new THREE.CircleGeometry(3.6, 28), legionPortalMat);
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

export function buildSculptedHeroRig(heroDef) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.primary,
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1
  });
  const darkUnderMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.35 });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.accent,
    metalness: 0.95,
    roughness: 0.12,
    emissive: heroDef.accent,
    emissiveIntensity: 0.55
  });

  const abdomen = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.55, 12), darkUnderMat);
  abdomen.position.y = 1.25;
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.62, 0.54), armorMat);
  chestPlate.position.y = 1.66;
  chestPlate.castShadow = true;
  root.add(abdomen, chestPlate);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.19, 1), trimMat);
  core.position.set(0, 1.68, 0.29);
  root.add(core);

  const pauldronGeo = new THREE.ConeGeometry(0.34, 0.42, 6);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  leftPauldron.position.set(-0.62, 1.94, 0);
  leftPauldron.rotation.z = 0.55;
  const rightPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  rightPauldron.position.set(0.62, 1.94, 0);
  rightPauldron.rotation.z = -0.55;
  root.add(leftPauldron, rightPauldron);

  const wingMat = new THREE.MeshBasicMaterial({ color: heroDef.accent, transparent: true, opacity: 0.48, side: THREE.DoubleSide });
  const leftWing = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.45), wingMat);
  leftWing.position.set(-0.48, 1.65, -0.34);
  leftWing.rotation.y = 0.45;
  leftWing.rotation.z = 0.25;
  const rightWing = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.45), wingMat);
  rightWing.position.set(0.48, 1.65, -0.34);
  rightWing.rotation.y = -0.45;
  rightWing.rotation.z = -0.25;
  root.add(leftWing, rightWing);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 1), armorMat);
  head.position.y = 2.26;
  head.castShadow = true;
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.44), trimMat);
  crest.position.set(0, 2.48, -0.02);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.28), trimMat);
  visor.position.set(0, 2.26, 0.16);
  root.add(head, crest, visor);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.62, 1.84, 0);
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.72, 10), armorMat);
  leftArm.position.y = -0.36;
  leftArmPivot.add(leftArm);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.62, 1.84, 0);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.12, 0.72, 10), armorMat);
  rightArm.position.y = -0.36;
  rightArmPivot.add(rightArm);
  root.add(rightArmPivot);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.72, 0.2);

  if (heroDef.id === 'IGNIS') {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20), trimMat);
    rail.rotation.x = Math.PI / 2;
    weaponGroup.add(rail);
  } else if (heroDef.id === 'THUNDRAX') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 2.1, 12), trimMat);
    shaft.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 20, Math.PI * 1.2), trimMat);
    blade.position.z = 0.88;
    weaponGroup.add(shaft, blade);
  } else if (heroDef.id === 'BASTION') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 6), trimMat);
    disc.rotation.x = Math.PI / 2;
    weaponGroup.add(disc);
  } else if (heroDef.id === 'KRONO') {
    const clamp = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3, 1), trimMat);
    weaponGroup.add(clamp);
  } else if (heroDef.id === 'NYX') {
    const tonfa = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 18, Math.PI), trimMat);
    weaponGroup.add(tonfa);
  } else if (heroDef.id === 'KESTREL') {
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 24, Math.PI * 0.92), trimMat);
    bowArc.rotation.z = -Math.PI * 0.46;
    leftArmPivot.add(bowArc);
    bowArc.position.set(0, -0.68, 0.26);

    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.82, 12), armorMat);
    quiver.position.set(0.28, 1.68, -0.38);
    quiver.rotation.z = -0.35;
    root.add(quiver);

    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 8), trimMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, -0.65, 0.38);
    weaponGroup.add(arrow);
  }
  rightArmPivot.add(weaponGroup);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.24, 0.98, 0);
  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.92, 10), armorMat);
  leftLeg.position.y = -0.46;
  leftLegPivot.add(leftLeg);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.24, 0.98, 0);
  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.92, 10), armorMat);
  rightLeg.position.y = -0.46;
  rightLegPivot.add(rightLeg);
  root.add(rightLegPivot);

  const runeHalo = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.045, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  runeHalo.rotation.x = Math.PI / 2;
  runeHalo.position.y = 0.08;
  runeHalo.visible = false;
  root.add(runeHalo);

  return {
    root,
    torso: chestPlate,
    head,
    core,
    armorMat,
    trimMat,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    runeHalo
  };
}
