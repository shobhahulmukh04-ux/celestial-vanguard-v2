import * as THREE from 'three';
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

export function buildSculptedHeroRig(heroDef) {
  const root = new THREE.Group();

  const armorMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.primary,
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08
  });
  const underSuitMat = new THREE.MeshStandardMaterial({ color: 0x0b101d, metalness: 0.75, roughness: 0.3 });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: heroDef.accent,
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
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 28), armorMat);
  torso.scale.set(1.18, 1.0, 0.74);
  torso.castShadow = true;
  root.add(torso);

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
  const pauldronGeo = new THREE.SphereGeometry(0.26, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const leftPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  leftPauldron.position.set(-0.54, 1.84, 0);
  leftPauldron.rotation.z = 0.42;
  const rightPauldron = new THREE.Mesh(pauldronGeo, armorMat);
  rightPauldron.position.set(0.54, 1.84, 0);
  rightPauldron.rotation.z = -0.42;
  root.add(leftPauldron, rightPauldron);

  // Sculpted Helmet + Glowing Visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 24), armorMat);
  head.scale.set(0.92, 1.12, 1.04);
  head.position.y = 2.24;
  head.castShadow = true;
  const visor = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.038, 10, 24, Math.PI * 0.8), trimMat);
  visor.position.set(0, 2.24, 0.13);
  visor.rotation.z = Math.PI * 0.1;
  root.add(head, visor);

  // Articulated Arms + Gauntlets
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.56, 1.8, 0);
  const leftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.36, 14), underSuitMat);
  leftUpper.position.y = -0.18;
  const leftGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.4, 14), armorMat);
  leftGauntlet.position.y = -0.54;
  leftArmPivot.add(leftUpper, leftGauntlet);
  root.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.56, 1.8, 0);
  const rightUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.36, 14), underSuitMat);
  rightUpper.position.y = -0.18;
  const rightGauntlet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.4, 14), armorMat);
  rightGauntlet.position.y = -0.54;
  rightArmPivot.add(rightUpper, rightGauntlet);
  root.add(rightArmPivot);

  // Hero Signature Weapons
  const weaponGroup = new THREE.Group();
  weaponGroup.position.set(0, -0.74, 0.2);
  if (heroDef.id === 'IGNIS') {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.038, 10, 24), trimMat);
    rail.rotation.x = Math.PI / 2;
    weaponGroup.add(rail);
  } else if (heroDef.id === 'THUNDRAX') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.042, 2.2, 14), trimMat);
    shaft.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 12, 24, Math.PI * 1.2), trimMat);
    blade.position.z = 0.92;
    weaponGroup.add(shaft, blade);
  } else if (heroDef.id === 'BASTION') {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.07, 32), trimMat);
    disc.rotation.x = Math.PI / 2;
    weaponGroup.add(disc);
  } else if (heroDef.id === 'KRONO') {
    const clamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 2), trimMat);
    weaponGroup.add(clamp);
  } else if (heroDef.id === 'NYX') {
    const tonfa = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.04, 10, 22, Math.PI), trimMat);
    weaponGroup.add(tonfa);
  } else if (heroDef.id === 'KESTREL') {
    const bowArc = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.034, 10, 28, Math.PI * 0.92), trimMat);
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
  const leftThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.46, 14), underSuitMat);
  leftThigh.position.y = -0.23;
  const leftGreave = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.5, 14), armorMat);
  leftGreave.position.y = -0.7;
  leftLegPivot.add(leftThigh, leftGreave);
  root.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.22, 0.96, 0);
  const rightThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.46, 14), underSuitMat);
  rightThigh.position.y = -0.23;
  const rightGreave = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.5, 14), armorMat);
  rightGreave.position.y = -0.7;
  rightLegPivot.add(rightThigh, rightGreave);
  root.add(rightLegPivot);

  const runeHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.035, 10, 36),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  runeHalo.rotation.x = Math.PI / 2;
  runeHalo.position.y = 0.06;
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
