import * as THREE from 'three';
import { createTwilightSkyDome, createSparkPortalMaterial, createStarConduitBeamMaterial } from './shaders.js';

export function createMarblePBRTextures() {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = diffCanvas.height = size;
  const dCtx = diffCanvas.getContext('2d');

  dCtx.fillStyle = '#0c1220';
  dCtx.fillRect(0, 0, size, size);

  const step = 128;
  dCtx.strokeStyle = 'rgba(245, 196, 81, 0.24)';
  dCtx.lineWidth = 2;
  for (let x = 0; x <= size; x += step) {
    dCtx.beginPath(); dCtx.moveTo(x, 0); dCtx.lineTo(x, size); dCtx.stroke();
  }
  for (let y = 0; y <= size; y += step) {
    dCtx.beginPath(); dCtx.moveTo(0, y); dCtx.lineTo(size, y); dCtx.stroke();
  }

  for (let i = 0; i < 45; i++) {
    dCtx.strokeStyle = i % 2 === 0 ? 'rgba(56, 217, 245, 0.06)' : 'rgba(255, 255, 255, 0.05)';
    dCtx.lineWidth = 1 + (i % 3);
    dCtx.beginPath();
    let vx = Math.random() * size;
    let vy = Math.random() * size;
    dCtx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (Math.random() - 0.5) * 90;
      vy += (Math.random() - 0.5) * 90;
      dCtx.lineTo(vx, vy);
    }
    dCtx.stroke();
  }

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');
  rCtx.fillStyle = '#383838';
  rCtx.fillRect(0, 0, size, size);
  for (let p = 0; p < 18; p++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const gr = 35 + Math.random() * 75;
    const grad = rCtx.createRadialGradient(gx, gy, 4, gx, gy, gr);
    grad.addColorStop(0, '#080808');
    grad.addColorStop(1, '#383838');
    rCtx.fillStyle = grad;
    rCtx.beginPath(); rCtx.arc(gx, gy, gr, 0, Math.PI * 2); rCtx.fill();
  }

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
  const skyDome = createTwilightSkyDome();
  scene.add(skyDome);

  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x16223b);
    const keyOrb = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 16), new THREE.MeshBasicMaterial({ color: 0xffd27d }));
    keyOrb.position.set(25, 30, -25);
    const rimOrb = new THREE.Mesh(new THREE.SphereGeometry(8, 16, 16), new THREE.MeshBasicMaterial({ color: 0x38d9f5 }));
    rimOrb.position.set(-25, 18, 25);
    envScene.add(keyOrb, rimOrb);
    scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    pmrem.dispose();
  } catch {}

  const ambient = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 0.85);
  scene.add(ambient);

  const sunLight = new THREE.DirectionalLight(0xffe1a8, 2.4);
  sunLight.position.set(38, 56, -34);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 5;
  sunLight.shadow.camera.far = 160;
  const d = 58;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x38d9f5, 1.1);
  rimLight.position.set(-35, 24, 40);
  scene.add(rimLight);

  const { map, roughnessMap } = createMarblePBRTextures();
  const floorMat = new THREE.MeshPhysicalMaterial({
    map,
    roughnessMap,
    roughness: 0.22,
    metalness: 0.45,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14
  });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(86, 88, 2, 64), floorMat);
  floor.position.y = -1;
  floor.receiveShadow = true;
  scene.add(floor);

  const colPoints = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(1.5, 0.0),
    new THREE.Vector2(1.35, 0.7),
    new THREE.Vector2(0.95, 1.4),
    new THREE.Vector2(0.88, 9.5),
    new THREE.Vector2(1.25, 10.4),
    new THREE.Vector2(1.55, 11.0),
    new THREE.Vector2(0.0, 11.0)
  ];
  const colGeo = new THREE.LatheGeometry(colPoints, 24);
  const colMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.25, clearcoat: 0.6 });
  const runeRingMat = new THREE.MeshBasicMaterial({ color: 0xf5c451 });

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

    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.06, 10, 32), runeRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(cx, 5.2, cz);
    scene.add(ring);

    obstacles.push({ x: cx, z: cz, r: 1.55 });
  }

  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffd27d,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  for (let s = 0; s < 4; s++) {
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(12, 58, 24, 1, true), shaftMat);
    shaft.position.set(-18 + s * 12, 26, -15 + (s % 2) * 14);
    shaft.rotation.z = -0.25;
    scene.add(shaft);
  }

  const portalGroup = new THREE.Group();
  portalGroup.position.set(0, 0, -56);
  const archTorus = new THREE.Mesh(
    new THREE.TorusGeometry(4.4, 0.36, 16, 48, Math.PI),
    new THREE.MeshPhysicalMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.18 })
  );
  archTorus.position.y = 0.2;
  portalGroup.add(archTorus);

  const exitPortalMat = createSparkPortalMaterial(0x38d9f5);
  const exitPortalDisc = new THREE.Mesh(new THREE.CircleGeometry(4.1, 40), exitPortalMat);
  exitPortalDisc.position.y = 2.2;
  portalGroup.add(exitPortalDisc);
  scene.add(portalGroup);

  const starBeamMat = createStarConduitBeamMaterial();
  const starBeam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.2, 120, 32, 1, true), starBeamMat);
  starBeam.position.y = 60;
  scene.add(starBeam);

  const pCount = 750;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 110;
    pPos[i * 3 + 1] = Math.random() * 42;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0xf5c451, size: 0.28, transparent: true, opacity: 0.78 });
  const weatherPoints = new THREE.Points(pGeo, pMat);
  scene.add(weatherPoints);

  const portalLegionGroup = new THREE.Group();
  portalLegionGroup.visible = false;
  const legionPortalMat = createSparkPortalMaterial(0xf59e0b);
  for (let i = 0; i < 24; i++) {
    const pMesh = new THREE.Mesh(new THREE.CircleGeometry(3.2, 28), legionPortalMat);
    const angle = -Math.PI * 0.85 + (i / 23) * Math.PI * 0.7;
    pMesh.position.set(Math.sin(angle) * 36, 3.4 + (i % 3) * 2.4, -Math.cos(angle) * 30 + 18);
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
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.accent,
    metalness: 0.92,
    roughness: 0.14,
    emissive: heroDef.accent,
    emissiveIntensity: 0.28
  });

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.78, 12, 20), armorMat);
  torso.position.y = 1.45;
  torso.castShadow = true;
  root.add(torso);

  const pauldronGeo = new THREE.SphereGeometry(0.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const leftPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  leftPauldron.position.set(-0.56, 1.88, 0);
  leftPauldron.rotation.z = 0.45;
  const rightPauldron = new THREE.Mesh(pauldronGeo, trimMat);
  rightPauldron.position.set(0.56, 1.88, 0);
  rightPauldron.rotation.z = -0.45;
  root.add(leftPauldron, rightPauldron);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 1), trimMat);
  core.position.set(0, 1.56, 0.42);
  root.add(core);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), armorMat);
  head.position.y = 2.22;
  head.castShadow = true;
  root.add(head);

  const visor = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 20, Math.PI * 0.75), trimMat);
  visor.position.set(0, 2.23, 0.14);
  visor.rotation.z = Math.PI * 0.125;
  root.add(visor);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.58, 1.82, 0);
  const leftArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.62, 8, 14), armorMat);
  leftArm.position.y = -0.34;
  leftArmPivot.add(leftArm);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.58, 1.82, 0);
  const rightArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.62, 8, 14), armorMat);
  rightArm.position.y = -0.34;
  rightArmPivot.add(rightArm);
  root.add(rightArmPivot);

  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.68, 0.18);

  if (heroDef.id === 'IGNIS') {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 20), trimMat);
    rail.rotation.x = Math.PI / 2;
    weaponGroup.add(rail);
  } else if (heroDef.id === 'THUNDRAX') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.85, 12), trimMat);
    shaft.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.07, 10, 20, Math.PI * 1.15), trimMat);
    blade.position.z = 0.78;
    weaponGroup.add(shaft, blade);
  } else if (heroDef.id === 'BASTION') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.07, 6), trimMat);
    disc.rotation.x = Math.PI / 2;
    weaponGroup.add(disc);
  } else if (heroDef.id === 'KRONO') {
    const clamp = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), trimMat);
    weaponGroup.add(clamp);
  } else if (heroDef.id === 'NYX') {
    const tonfa = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 18, Math.PI), trimMat);
    weaponGroup.add(tonfa);
  } else if (heroDef.id === 'KESTREL') {
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.035, 8, 24, Math.PI * 0.92), trimMat);
    bowArc.rotation.z = -Math.PI * 0.46;
    leftArmPivot.add(bowArc);
    bowArc.position.set(0, -0.65, 0.25);

    const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.75, 12), armorMat);
    quiver.position.set(0.26, 1.65, -0.36);
    quiver.rotation.z = -0.35;
    root.add(quiver);

    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.85, 8), trimMat);
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, -0.62, 0.35);
    weaponGroup.add(arrow);
  }
  rightArmPivot.add(weaponGroup);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.24, 0.98, 0);
  const leftLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.68, 8, 14), armorMat);
  leftLeg.position.y = -0.44;
  leftLegPivot.add(leftLeg);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.24, 0.98, 0);
  const rightLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.68, 8, 14), armorMat);
  rightLeg.position.y = -0.44;
  rightLegPivot.add(rightLeg);
  root.add(rightLegPivot);

  const runeHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.035, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  runeHalo.rotation.x = Math.PI / 2;
  runeHalo.position.y = 0.08;
  runeHalo.visible = false;
  root.add(runeHalo);

  return {
    root,
    torso,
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
