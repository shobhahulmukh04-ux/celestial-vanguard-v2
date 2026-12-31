import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { sfx } from './audio.js';
import { buildSculptedCitadel, buildSculptedHeroRig } from './world.js';
import { CinematicGradeShader } from './shaders.js';

const HEROES = [
  { id: 'IGNIS', name: 'IGNIS-MK7', supName: 'IGNIS-OMEGA', primary: 0xb91c1c, accent: 0xf59e0b, speed: 15, canFly: true },
  { id: 'THUNDRAX', name: 'THUNDRAX', supName: 'RUNE-KING THUNDRAX', primary: 0x1e3a8a, accent: 0x38d9f5, speed: 14, canFly: true },
  { id: 'BASTION', name: 'BASTION-ZERO', supName: 'AEGIS-PRIME', primary: 0x1d4ed8, accent: 0x60a5fa, speed: 13.5, canFly: false },
  { id: 'KRONO', name: 'KRONO-TITAN', supName: 'WORLDBREAKER KRONO', primary: 0x15803d, accent: 0x4ade80, speed: 12.5, canFly: false },
  { id: 'NYX', name: 'NYX-SHADOW', supName: 'ECLIPSE NYX', primary: 0x3b0764, accent: 0xc084fc, speed: 16.5, canFly: false },
  { id: 'KESTREL', name: 'KESTREL-9', supName: 'STARFALL KESTREL-9', primary: 0x312e81, accent: 0x818cf8, speed: 15, canFly: false }
];

const CHAPTERS = [
  {
    num: 1,
    title: 'CH.1 · THE CITADEL CONVERGENCE',
    relicName: 'SOLAR PRISM CORE',
    puzzleGoal: 'Align 3 Sun-Mirrors [F], then seize the SOLAR PRISM CORE',
    introScene: {
      tag: '// CHAPTER 1 · AEGIS CITADEL',
      speaker: 'IGNIS-MK7',
      pitch: 1.0,
      line: 'All six Vanguard heroes have united at Aegis Citadel—repel Warlord Gorath! Wait... Sylvan-Vex just vanished in a dark rift!'
    }
  },
  {
    num: 2,
    title: 'CH.2 · THE WHISPERING ASTRAL POOL',
    relicName: 'STORM MAGNET COIL',
    puzzleGoal: 'Shatter 3 Storm Pylons, then claim the STORM MAGNET COIL',
    introScene: {
      tag: '// CHAPTER 2 · THE WHISPERING ASTRAL POOL',
      speaker: 'THUNDRAX',
      pitch: 0.85,
      line: 'The silver waters of The Whispering Astral Pool show the truth... Warlord Gorath slew my brother Sylvan-Vex in the shadows. I swear vengeance!'
    }
  },
  {
    num: 3,
    title: 'CH.3 · THE UNBREAKABLE BASTION',
    relicName: 'AEGIS REFLECTOR LENS',
    puzzleGoal: 'Activate 3 Shield Switches, then claim the AEGIS REFLECTOR LENS',
    introScene: {
      tag: '// CHAPTER 3 · CITADEL BRIDGE',
      speaker: 'BASTION-ZERO',
      pitch: 0.95,
      line: 'Gorath’s siege walkers are breaching the bridge—hold the line and charge the Aegis Reflector Lens!'
    }
  },
  {
    num: 4,
    title: 'CH.4 · THE GAMMA LABYRINTH',
    relicName: 'GAMMA CORE KEY',
    puzzleGoal: 'Break 3 Obsidian Monoliths, then claim the GAMMA CORE KEY',
    introScene: {
      tag: '// CHAPTER 4 · SUBTERRANEAN VAULT',
      speaker: 'KRONO-TITAN',
      pitch: 0.72,
      line: 'Focus the gamma surge! Shatter the obsidian seals and unlock the Gamma Core Key!'
    }
  },
  {
    num: 5,
    title: 'CH.5 · SHADOWS OF THE RIFT',
    relicName: 'ASTRAL GAUNTLET SHARD',
    puzzleGoal: 'Disable 3 Rift Nodes, defeat Gorath, and take the ASTRAL GAUNTLET SHARD',
    introScene: {
      tag: '// CHAPTER 5 · GORATH FLAGSHIP',
      speaker: 'NYX-SHADOW',
      pitch: 1.15,
      line: 'Kestrel and I have breached the flagship! Disable the temporal nodes before Past-Malvex tears open the rift!'
    }
  },
  {
    num: 6,
    title: 'CH.6 · THE ECLIPSE THRONE',
    relicName: 'OMEGA CROWN CORE',
    puzzleGoal: 'Complete Thundrax’s 3-Trial Rune Ascension -> Empower Legion -> Defeat Past-Malvex & Lord Vectra!',
    introScene: {
      tag: '// CHAPTER 6 · DESPERATE LAST STAND',
      speaker: 'ASTRAL-WARDEN ZED',
      pitch: 0.92,
      line: 'Past-Malvex’s dreadnought horde is overwhelming us while Thundrax seeks the Codex of Elder Runes! Opening thirty golden portals—hold until he arrives!'
    }
  }
];

const Security = {
  xorKey: (Math.random() * 65535) | 1,
  _shardsEnc: 0,
  tampered: false,
  getShards() { return (this._shardsEnc ^ this.xorKey) >>> 0; },
  setShards(v) {
    if (!Number.isFinite(v) || v < 0 || v > 999999) { this.triggerTamper(); return; }
    this._shardsEnc = ((v | 0) ^ this.xorKey) >>> 0;
  },
  triggerTamper() {
    this.tampered = true;
    document.getElementById('tamper-screen')?.classList.remove('hidden');
  },
  async hash(str) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('CV_SALT_2026_' + str));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  }
};
Object.defineProperty(window, 'coins', { get() { Security.triggerTamper(); return 0; }, set() { Security.triggerTamper(); } });

const canvas = document.getElementById('game-canvas');
const webgl2 = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
if (!webgl2) throw new Error('Celestial Vanguard requires a WebGL 2.0 context.');
const renderer = new THREE.WebGLRenderer({ canvas, context: webgl2, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

let qualityMode = 'HIGH';
try {
  const gl = renderer.getContext();
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '';
  if (/NVIDIA|RTX|GTX|Radeon RX/i.test(gpuName)) qualityMode = 'ULTRA';
} catch {}

function applyQuality(mode) {
  qualityMode = mode;
  document.querySelectorAll('.q-btn').forEach(b => b.classList.toggle('active', b.dataset.quality === mode));
  if (mode === 'ULTRA') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    world.sunLight.shadow.mapSize.set(2048, 2048);
  } else if (mode === 'HIGH') {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    world.sunLight.shadow.mapSize.set(1024, 1024);
  } else {
    renderer.setPixelRatio(1);
    world.sunLight.shadow.mapSize.set(512, 512);
  }
  if (heroRigs) heroRigs.forEach((rig, i) => { if (rig.heroLight) rig.heroLight.castShadow = i === state.activeHero && mode === 'ULTRA'; });
  if (world.sunLight.shadow.map) { world.sunLight.shadow.map.dispose(); world.sunLight.shadow.map = null; }
}

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x070b19, 0.0042);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.2, 650);
const world = buildSculptedCitadel(scene, renderer);

let composer = null;
let bloomPass = null;
let gradePass = null;
let ssaoPass = null;
try {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  ssaoPass = new SSAOPass(scene, camera, window.innerWidth, window.innerHeight);
  ssaoPass.kernelRadius = 9;
  ssaoPass.minDistance = 0.004;
  ssaoPass.maxDistance = 0.12;
  composer.addPass(ssaoPass);
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.45, 0.55, 0.85);
  composer.addPass(bloomPass);
  gradePass = new ShaderPass(CinematicGradeShader);
  gradePass.uniforms.uResolution.value.set(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio());
  composer.addPass(gradePass);
  composer.addPass(new OutputPass());
} catch { composer = null; }

const contactShadowTexture = (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 14, 128, 128, 126);
  gradient.addColorStop(0, 'rgba(0,0,0,0.7)');
  gradient.addColorStop(0.4, 'rgba(0,0,0,0.42)');
  gradient.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gradient; ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
})();
const contactShadowGeometry = new THREE.PlaneGeometry(1, 1);

const heroRigs = HEROES.map((h, idx) => {
  const rig = buildSculptedHeroRig(h);
  rig.gaitPhase = idx * 0.83;
  rig.followVelocity = new THREE.Vector3();
  rig.heroLight = new THREE.PointLight(h.accent, 3.2, 15, 1.8);
  rig.heroLight.position.set(0, 1.7, 0);
  rig.heroLight.castShadow = idx === 0 && qualityMode === 'ULTRA';
  rig.heroLight.shadow.mapSize.set(256, 256);
  rig.heroLight.shadow.camera.near = 0.5;
  rig.heroLight.shadow.camera.far = 16;
  rig.heroLight.shadow.bias = -0.001;
  rig.root.add(rig.heroLight);
  const openingFormation = [[0, 16], [-5.3, 14], [5.3, 14], [-9.2, 8], [0, 5.8], [9.2, 8]];
  rig.root.position.set(openingFormation[idx][0], 0, openingFormation[idx][1]);
  scene.add(rig.root);
  rig.contactShadow = createContactShadow();
  scene.add(rig.contactShadow);
  return rig;
});

const state = {
  chapterIdx: 0,
  endlessMode: false,
  activeHero: 0,
  hp: 100,
  maxHp: 100,
  ult: 100,
  powerMult: 1.0,
  warpStyle: 'SIGNATURE',
  relicsCollected: [false, false, false, false, false, false],
  chapterRelicTaken: false,
  runeAscended: false,
  valharaTrialStep: 0,
  cutsceneActive: false,
  cutsceneTimer: 0,
  studioMode: false,
  hudHidden: false,
  lensWide: false,
  beamTimer: 0,
  reloadAnimTimer: 0,
  attackAnimTimer: 0,
  cameraYaw: 0,
  cameraPitch: 0.22,
  cameraDist: 10.5,
  shake: 0,
  velY: 0,
  grounded: true
};
applyQuality(qualityMode);

const puzzleNodes = [];
const enemies = [];
const projectiles = [];
const hitBursts = [];
const sparkGeometry = new THREE.TetrahedronGeometry(0.075, 0);
const shockwaves = [];

function createContactShadow(width = 2.4, depth = 1.65) {
  const shadow = new THREE.Mesh(contactShadowGeometry, new THREE.MeshBasicMaterial({ map: contactShadowTexture, transparent: true, opacity: 0.72, depthWrite: false, toneMapped: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  shadow.scale.set(width, depth, 1);
  shadow.renderOrder = 2;
  return shadow;
}

function kickCamera(amount = 0.22) { state.shake = Math.min(0.75, state.shake + amount); }

function spawnShockwave(position, color = 0x38d9f5, maxRadius = 22) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(0.82, 1, 64),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.copy(position).add(new THREE.Vector3(0, 0.12, 0));
  mesh.scale.setScalar(0.1);
  scene.add(mesh);
  shockwaves.push({ mesh, age: 0, duration: 0.72, maxRadius });
}

function spawnHitBurst(position, color = 0xfde047) {
  const group = new THREE.Group();
  const particles = [];
  for (let i = 0; i < 9; i++) {
    const mesh = new THREE.Mesh(sparkGeometry, new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    mesh.position.copy(position);
    const angle = i / 9 * Math.PI * 2;
    particles.push({ mesh, velocity: new THREE.Vector3(Math.cos(angle) * (2 + Math.random() * 4), 1.5 + Math.random() * 4, Math.sin(angle) * (2 + Math.random() * 4)) });
    group.add(mesh);
  }
  scene.add(group);
  hitBursts.push({ group, particles, life: 0.42 });
}

function animateRigGait(rig, speed, running, dt) {
  const stride = THREE.MathUtils.clamp(speed / 18, 0, 1);
  rig.gaitPhase += dt * (running ? 12.8 : 7.2) * (stride > 0.02 ? 1 : 0);
  const swing = Math.sin(rig.gaitPhase) * stride * (running ? 0.72 : 0.42);
  const leftKnee = Math.max(0, -Math.cos(rig.gaitPhase)) * stride * (running ? 0.95 : 0.42);
  const rightKnee = Math.max(0, Math.cos(rig.gaitPhase)) * stride * (running ? 0.95 : 0.42);
  rig.leftLegPivot.rotation.x = swing;
  rig.rightLegPivot.rotation.x = -swing;
  if (rig.leftKneePivot) rig.leftKneePivot.rotation.x = leftKnee;
  if (rig.rightKneePivot) rig.rightKneePivot.rotation.x = rightKnee;
  rig.leftArmPivot.rotation.x = -swing * 0.68;
  rig.rightArmPivot.rotation.x = swing * 0.68 - (rig.attackPose || 0);
  rig.torso.position.y = Math.abs(Math.sin(rig.gaitPhase * 2)) * stride * (running ? 0.045 : 0.018);
  rig.torso.rotation.x = -stride * (running ? 0.075 : 0.025);
}

const CHARACTER_ASSETS = {
  soldier: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Soldier.glb',
  xbot: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/Xbot.glb',
  hdr: 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/textures/equirectangular/venice_sunset_1k.hdr'
};

function findClip(clips, expression) { return clips.find(clip => expression.test(clip.name)); }

function makeProceduralAttackClip(model, mixer) {
  const arm = [];
  model.traverse(node => { if (node.isBone && /right.*arm|arm.*right|mixamorig.*rightarm/i.test(node.name)) arm.push(node); });
  if (!arm.length) return null;
  const bone = arm[0];
  const base = bone.quaternion.clone();
  const strike = base.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.78, 0, 0.42)));
  return new THREE.AnimationClip('Attack', 0.42, [new THREE.QuaternionKeyframeTrack(`${bone.name}.quaternion`, [0, 0.12, 0.28, 0.42], [...base.toArray(), ...strike.toArray(), ...base.toArray(), ...base.toArray()])]);
}

function makeEnergyWeapon(hero, index) {
  const group = new THREE.Group();
  const glow = new THREE.MeshPhysicalMaterial({ color: hero.accent, emissive: hero.accent, emissiveIntensity: 2.2, metalness: 0.64, roughness: 0.18, clearcoat: 1 });
  const metal = new THREE.MeshPhysicalMaterial({ color: hero.primary, metalness: 0.9, roughness: 0.2, clearcoat: 1 });
  const blade = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.66, 6, 20), glow);
  blade.position.y = 0.46; group.add(blade);
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.34, 20), metal);
  hilt.position.y = -0.02; group.add(hilt);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.026, 10, 32), metal);
  guard.rotation.x = Math.PI / 2; guard.position.y = 0.12; group.add(guard);
  if (index === 1) {
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.06, 12, 36, Math.PI * 1.35), glow);
    crescent.position.set(0.2, 0.82, 0); group.add(crescent);
  } else if (index === 2) {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.09, 48), metal);
    shield.rotation.x = Math.PI / 2; shield.position.set(-0.32, 0.24, 0); group.add(shield);
    const shieldArc = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.035, 12, 44), glow);
    shieldArc.position.set(-0.32, 0.24, 0.06); group.add(shieldArc);
  } else if (index === 4) {
    const twin = blade.clone(); twin.position.set(0.19, 0.42, -0.08); twin.rotation.z = -0.34; group.add(twin);
  } else if (index === 5) {
    group.remove(blade, guard);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 12, 40, Math.PI), glow);
    bow.rotation.z = -Math.PI / 2; bow.position.y = 0.38; group.add(bow);
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.82, 8), new THREE.MeshBasicMaterial({ color: 0xd8fbff }));
    string.position.y = 0.38; group.add(string);
  }
  return group;
}

function installGLBHero(rig, gltf, index) {
  const model = cloneSkeleton(gltf.scene);
  const hero = HEROES[index];
  model.traverse(node => {
    if (!node.isMesh) return;
    node.castShadow = true; node.receiveShadow = true; node.frustumCulled = false;
    if (node.geometry?.attributes?.uv && !node.geometry.attributes.uv2) node.geometry.setAttribute('uv2', node.geometry.attributes.uv.clone());
    const tintMaterial = source => new THREE.MeshPhysicalMaterial({
      color: hero.primary,
      map: source?.map || null,
      normalMap: source?.normalMap || rig.armorMat.normalMap,
      roughnessMap: source?.roughnessMap || rig.armorMat.roughnessMap,
      aoMap: rig.armorMat.aoMap,
      metalness: 0.76,
      roughness: 0.24,
      clearcoat: 0.92,
      clearcoatRoughness: 0.1,
      emissive: hero.accent,
      emissiveIntensity: 0.045
    });
    node.material = Array.isArray(node.material) ? node.material.map(tintMaterial) : tintMaterial(node.material);
  });
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  const fit = 2.36 / Math.max(size.y, 0.001);
  model.scale.setScalar(fit);
  model.position.set(-((bounds.min.x + bounds.max.x) * 0.5) * fit, -bounds.min.y * fit, -((bounds.min.z + bounds.max.z) * 0.5) * fit);
  model.updateMatrixWorld(true);

  const preservedFallback = new Set([rig.heroLight, ...(rig.wings || []), rig.core]);
  rig.root.children.forEach(child => { if (!preservedFallback.has(child)) child.visible = false; });
  rig.wings?.forEach(wing => { wing.visible = true; });
  rig.root.add(model);
  rig.loadedModel = model;
  rig.loadedAsset = index % 2 === 0 ? 'Soldier.glb' : 'Xbot.glb';
  const coreMat = new THREE.MeshPhysicalMaterial({ color: hero.accent, emissive: hero.accent, emissiveIntensity: 2.6, metalness: 0.25, roughness: 0.14, clearcoat: 1 });
  const reactor = new THREE.Mesh(new THREE.SphereGeometry(0.115, 28, 20), coreMat);
  reactor.position.set(0, 1.34, 0.23); rig.root.add(reactor);
  const weapon = makeEnergyWeapon(hero, index);
  let hand = null;
  model.traverse(node => { if (node.isBone && /right.?hand|hand.?r|mixamorig.*rightHand/i.test(node.name) && !hand) hand = node; });
  if (hand) { weapon.position.set(0, 0.02, 0.04); hand.add(weapon); }
  else { weapon.position.set(0.46, 0.9, 0.18); rig.root.add(weapon); }
  rig.loadedWeapon = weapon;

  const clips = gltf.animations || [];
  const idle = findClip(clips, /idle|stand/i) || clips[0];
  const walk = findClip(clips, /walk/i) || idle;
  const run = findClip(clips, /run|sprint/i) || walk;
  const attack = findClip(clips, /attack|shoot|strike|fight/i) || makeProceduralAttackClip(model, null);
  rig.mixer = new THREE.AnimationMixer(model);
  rig.motionActions = {
    idle: idle ? rig.mixer.clipAction(idle) : null,
    walk: walk ? rig.mixer.clipAction(walk) : null,
    run: run ? rig.mixer.clipAction(run) : null,
    attack: attack ? rig.mixer.clipAction(attack) : null
  };
  rig.currentMotion = null;
  rig.mixer.addEventListener('finished', event => { if (event.action === rig.motionActions.attack) rig.currentMotion = null; });
  if (rig.motionActions.idle) { rig.motionActions.idle.play(); rig.currentMotion = rig.motionActions.idle; }
}

function setRigMotion(rig, name, fade = 0.2) {
  if (!rig.motionActions) return;
  const next = rig.motionActions[name] || rig.motionActions.idle;
  if (!next || next === rig.currentMotion) return;
  if (rig.currentMotion === rig.motionActions.attack && rig.currentMotion.isRunning()) return;
  next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fade).play();
  rig.currentMotion?.fadeOut(fade);
  rig.currentMotion = next;
}

function loadExternalVisuals() {
  const loader = new GLTFLoader();
  Promise.all([
    loader.loadAsync(CHARACTER_ASSETS.soldier).catch(() => null),
    loader.loadAsync(CHARACTER_ASSETS.xbot).catch(() => null)
  ]).then(([soldier, xbot]) => {
    heroRigs.forEach((rig, index) => {
      const asset = index % 2 === 0 ? soldier : xbot;
      const backup = asset ? null : (index % 2 === 0 ? xbot : soldier);
      if (asset || backup) installGLBHero(rig, asset || backup, index);
    });
  }).catch(() => {});

  new RGBELoader().setDataType(THREE.HalfFloatType).load(CHARACTER_ASSETS.hdr, texture => {
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const target = pmrem.fromEquirectangular(texture);
      const oldTarget = world.environmentTarget;
      scene.environment = target.texture;
      world.environmentTarget = target;
      oldTarget?.dispose();
      texture.dispose();
      pmrem.dispose();
    } catch { texture.dispose(); }
  }, undefined, () => {});
}

const relicPedestal = new THREE.Group();
relicPedestal.position.set(0, 0, -26);
const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.0, 1.2, 24), new THREE.MeshPhysicalMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.2 }));
pedBase.position.y = 0.6;
const relicOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 2), new THREE.MeshBasicMaterial({ color: 0xf5c451 }));
relicOrb.position.y = 2.3;
relicPedestal.add(pedBase, relicOrb);
scene.add(relicPedestal);

function spawnWave(count, isBoss = false) {
  for (let i = 0; i < count; i++) {
    const isBossUnit = isBoss && i === 0;
    const scale = isBossUnit ? 2.1 : 1.0;
    const enemyGroup = new THREE.Group();
    const armorMat = new THREE.MeshPhysicalMaterial({
      color: 0x29313e,
      emissive: 0x79132d,
      emissiveIntensity: 0.85,
      metalness: 0.78,
      roughness: 0.24,
      clearcoat: 0.95,
      clearcoatRoughness: 0.12
    });
    const torsoShape = [new THREE.Vector2(0.3, -0.6), new THREE.Vector2(0.43, -0.42), new THREE.Vector2(0.36, -0.08), new THREE.Vector2(0.48, 0.24), new THREE.Vector2(0.4, 0.55), new THREE.Vector2(0.24, 0.64), new THREE.Vector2(0, 0.64)];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoShape, 40), armorMat);
    torso.position.y = 1.48 * scale; torso.scale.set(1, 1, 0.76);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.28 * scale, 36, 28), armorMat);
    helm.position.y = 2.25 * scale;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.36 * scale, 0.05 * scale, 16, 40, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff174f, toneMapped: false }));
    crown.position.set(0, 2.42 * scale, 0);
    crown.rotation.z = Math.PI;
    const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.055 * scale, 0.34 * scale, 4, 20), new THREE.MeshBasicMaterial({ color: 0xff174f, toneMapped: false }));
    visor.position.set(0, 2.25 * scale, 0.25 * scale);
    visor.rotation.z = Math.PI / 2;
    const hornGeo = new THREE.ConeGeometry(0.12 * scale, 0.72 * scale, 20);
    const hornMat = new THREE.MeshPhysicalMaterial({ color: 0x080b14, metalness: 0.78, roughness: 0.22 });
    const hornL = new THREE.Mesh(hornGeo, hornMat), hornR = new THREE.Mesh(hornGeo, hornMat);
    hornL.position.set(-0.22 * scale, 2.57 * scale, -0.02); hornR.position.set(0.22 * scale, 2.57 * scale, -0.02);
    hornL.rotation.z = 0.48; hornR.rotation.z = -0.48;
    const sword = new THREE.Mesh(new THREE.CapsuleGeometry(0.075 * scale, 1.15 * scale, 8, 24), new THREE.MeshPhysicalMaterial({ color: 0x9f1742, emissive: 0xff1b52, emissiveIntensity: 1.65, metalness: 0.56, roughness: 0.16, clearcoat: 1 }));
    sword.position.set(0.58 * scale, 1.15 * scale, 0.25 * scale); sword.rotation.z = -0.34;
    const enemyParts = [torso, helm, crown, visor, hornL, hornR, sword];
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.31 * scale, 32, 24), armorMat);
      pauldron.scale.set(1.12, 0.86, 0.9); pauldron.position.set(side * 0.52 * scale, 1.91 * scale, 0); enemyParts.push(pauldron);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.13 * scale, 0.36 * scale, 7, 24), armorMat);
      arm.position.set(side * 0.58 * scale, 1.43 * scale, 0); arm.rotation.z = -side * 0.11; enemyParts.push(arm);
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.155 * scale, 0.48 * scale, 7, 24), armorMat);
      leg.position.set(side * 0.22 * scale, 0.56 * scale, 0); enemyParts.push(leg);
    }
    enemyGroup.add(...enemyParts);

    const ang = (i / Math.max(1, count - 1) - 0.5) * 1.55;
    const dist = (isBossUnit ? 27 : 19) + Math.random() * 8;
    const leader = heroRigs[state.activeHero].root.position;
    const forward = new THREE.Vector3(-Math.sin(state.cameraYaw), 0, -Math.cos(state.cameraYaw));
    const right = new THREE.Vector3(Math.cos(state.cameraYaw), 0, -Math.sin(state.cameraYaw));
    enemyGroup.position.set(
      leader.x + (forward.x * Math.cos(ang) + right.x * Math.sin(ang)) * dist,
      0,
      leader.z + (forward.z * Math.cos(ang) + right.z * Math.sin(ang)) * dist
    );
    const threatRing = new THREE.Mesh(new THREE.TorusGeometry(isBossUnit ? 1.8 : 0.78, isBossUnit ? 0.09 : 0.045, 16, 48), new THREE.MeshBasicMaterial({ color: 0xff174f, transparent: true, opacity: 0.8, toneMapped: false }));
    threatRing.rotation.x = Math.PI / 2; threatRing.position.y = 0.12; enemyGroup.add(threatRing);
    if (isBossUnit) {
      const threatLight = new THREE.PointLight(0xff174f, 2.7, 16, 1.7);
      threatLight.position.set(0, 2.3 * scale, 0); enemyGroup.add(threatLight);
    }
    scene.add(enemyGroup);
    const shadow = createContactShadow(isBossUnit ? 4.5 : 1.8, isBossUnit ? 3.1 : 1.25);
    shadow.position.set(enemyGroup.position.x, 0.035, enemyGroup.position.z);
    scene.add(shadow);
    enemies.push({ mesh: enemyGroup, shadow, hp: isBossUnit ? 320 : 55, maxHp: isBossUnit ? 320 : 55, isBoss: isBossUnit, speed: isBossUnit ? 4.4 : 5.2 });
  }
}

function setupChapter(idx, endless = false) {
  state.chapterIdx = idx;
  state.endlessMode = endless;
  state.chapterRelicTaken = false;
  state.valharaTrialStep = 0;
  relicOrb.visible = true;

  puzzleNodes.forEach(n => scene.remove(n.mesh));
  puzzleNodes.length = 0;
  enemies.forEach(e => { scene.remove(e.mesh, e.shadow); e.shadow?.material.dispose(); });
  enemies.length = 0;

  const p = heroRigs[state.activeHero].root;
  p.position.set(0, 0, 22);
  state.velY = 0;

  const coords = [[-16, -6], [16, -6], [0, -16]];
  coords.forEach(([x, z], i) => {
    const m = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.85, 0.24, 48, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x38d9f5, emissive: 0x0284c7, emissiveIntensity: 0.7, metalness: 0.85, roughness: 0.18 })
    );
    m.position.set(x, 2.0, z);
    scene.add(m);
    puzzleNodes.push({ mesh: m, solved: false, idx: i });
  });

  world.portalLegionGroup.visible = (idx === 5);
  if (idx === 5 && !state.runeAscended) {
    if (state.activeHero === 1) switchHero(0);
    heroRigs[1].root.visible = false;
    spawnWave(8, true);
  } else {
    heroRigs[1].root.visible = true;
    spawnWave(endless ? 10 : 4 + idx, idx === 4 || idx === 5);
  }

  const ch = CHAPTERS[idx];
  document.getElementById('chapter-badge').textContent = endless ? 'ENDLESS' : `CH.${ch.num}`;
  document.getElementById('objective-text').textContent = endless
    ? 'ENDLESS CITADEL SIEGE · Survive infinite waves!'
    : ch.puzzleGoal;

  if (!endless && ch.introScene) {
    triggerCutscene(ch.introScene.tag, ch.introScene.speaker, ch.introScene.line, ch.introScene.pitch, 7.5);
  }
  updateHUD();
}

function triggerCutscene(tag, speaker, line, pitch = 1.0, duration = 7.5) {
  state.cutsceneActive = true;
  state.cutsceneTimer = duration;
  document.getElementById('cinema-chapter-tag').textContent = tag;
  document.getElementById('cinema-speaker').textContent = speaker;
  document.getElementById('cinema-subtitle').textContent = line;
  document.getElementById('cinema-overlay').classList.remove('hidden');
  sfx.speak(line, pitch);
}

function endCutscene() {
  state.cutsceneActive = false;
  document.getElementById('cinema-overlay').classList.add('hidden');
  sfx.stopSpeech();
}

function triggerThundraxRuneAscension() {
  state.runeAscended = true;
  heroRigs[1].root.visible = true;
  switchHero(1);
  const tPos = heroRigs[1].root.position;
  world.starBeam.position.set(tPos.x, 65, tPos.z);
  state.beamTimer = 2.6;
  sfx.playUltimate();

  heroRigs.forEach(rig => {
    if (rig.runeHalo) rig.runeHalo.visible = true;
    rig.trimMat.color.setHex(0xfde047);
    rig.trimMat.emissive.setHex(0xf59e0b);
    rig.trimMat.emissiveIntensity = 0.95;
  });

  triggerCutscene(
    '// SOVEREIGN RUNE-KING THUNDRAX ARRIVES',
    'SOVEREIGN RUNE-KING THUNDRAX',
    'Vanguard Legion—rise with the power of the Elder Runes! Past-Malvex and Lord Vectra, your harvest ends tonight!',
    0.82,
    9.0
  );
  showToast('ALL 6 HEROES & PORTAL LEGION EMPOWERED BY ELDER RUNES!');
  updateHUD();
}

function showToast(msg) {
  const el = document.getElementById('banner-toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('hidden'), 3200);
}

function switchHero(idx) {
  if (idx === 1 && state.chapterIdx === 5 && !state.runeAscended) {
    showToast('THUNDRAX IS COMPLETING THE 3 ELDER RUNE TRIALS — SOLVE THE 3 NODES TO SUMMON HIM!');
    return;
  }
  const prevPos = heroRigs[state.activeHero].root.position.clone();
  state.activeHero = idx;
  heroRigs.forEach((rig, i) => { if (rig.heroLight) rig.heroLight.castShadow = i === idx && qualityMode === 'ULTRA'; });
  heroRigs[idx].root.position.copy(prevPos);
  document.querySelectorAll('.hero-slot').forEach((b, i) => b.classList.toggle('active', i === idx));

  if (idx === 1 || state.warpStyle === 'STAR_CONDUIT') {
    world.starBeam.position.set(prevPos.x, 65, prevPos.z);
    state.beamTimer = 1.1;
    sfx.playThunder();
  } else {
    sfx.playPortal();
  }
  updateHUD();
}

function firePrimaryAttack() {
  if (state.cutsceneActive || state.studioMode) return;
  const rig = heroRigs[state.activeHero];
  const hero = HEROES[state.activeHero];
  state.attackAnimTimer = 0.35;
  kickCamera(0.025);
  setRigMotion(rig, 'attack', 0.06);
  const attackAction = rig.motionActions?.attack;
  if (attackAction) {
    attackAction.setLoop(THREE.LoopOnce, 1);
    attackAction.clampWhenFinished = true;
    attackAction.reset().fadeIn(0.06).play();
    rig.currentMotion = attackAction;
  }
  if (hero.id === 'KESTREL') {
    state.reloadAnimTimer = 0.65;
    sfx.playBowShot();
  } else if (hero.id === 'THUNDRAX') {
    sfx.playThunder();
  } else if (hero.id === 'BASTION') {
    sfx.playShieldBounce();
  } else {
    sfx.playLaser();
  }

  const forward = new THREE.Vector3(-Math.sin(state.cameraYaw), 0, -Math.cos(state.cameraYaw)).normalize();
  const bolt = new THREE.Mesh(
    new THREE.SphereGeometry(hero.id === 'KESTREL' ? 0.18 : 0.32, 18, 14),
    new THREE.MeshBasicMaterial({ color: state.runeAscended ? 0xfde047 : hero.accent, toneMapped: false })
  );
  bolt.position.copy(rig.root.position).add(new THREE.Vector3(0, 1.6, 0)).addScaledVector(forward, 1.2);
  const trail = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.105, 1.25, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: state.runeAscended ? 0xfde047 : hero.accent, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
  );
  trail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), forward);
  trail.position.copy(bolt.position).addScaledVector(forward, -0.52);
  scene.add(trail);
  scene.add(bolt);
  projectiles.push({ mesh: bolt, trail, vel: forward.multiplyScalar(48), dmg: 32 * state.powerMult * (state.runeAscended ? 1.6 : 1.0), life: 1.4 });
}

function triggerUltimate() {
  if (state.ult < 100 || state.cutsceneActive) return;
  state.ult = 0;
  kickCamera(0.55);
  spawnShockwave(heroRigs[state.activeHero].root.position, HEROES[state.activeHero].accent, 22);
  sfx.playUltimate();
  const p = heroRigs[state.activeHero].root.position;
  world.starBeam.position.set(p.x, 65, p.z);
  state.beamTimer = 1.4;
  showToast(`${HEROES[state.activeHero].supName} · ASTRAL SURGE UNLEASHED!`);

  for (let i = enemies.length - 1; i >= 0; i--) {
    if (enemies[i].mesh.position.distanceTo(p) < 22) {
      damageEnemy(i, 160 * state.powerMult);
    }
  }
  updateHUD();
}

function damageEnemy(i, dmg) {
  const e = enemies[i];
  if (!e) return;
  e.hp -= dmg;
  spawnHitBurst(e.mesh.position.clone().add(new THREE.Vector3(0, e.isBoss ? 2.4 : 1.5, 0)), e.isBoss ? 0xff4164 : 0xfde047);
  if (e.hp <= 0) {
    kickCamera(e.isBoss ? 0.2 : 0.075);
    scene.remove(e.mesh);
    scene.remove(e.shadow);
    e.shadow.material.dispose();
    enemies.splice(i, 1);
    Security.setShards(Security.getShards() + (e.isBoss ? 120 : 25));
    state.ult = Math.min(100, state.ult + 18);
    if (enemies.length === 0 && state.endlessMode) {
      showToast('WAVE CLEARED! NEXT WAVE INCOMING...');
      spawnWave(8, true);
    }
    updateHUD();
  }
}

function handleInteract() {
  const p = heroRigs[state.activeHero].root.position;
  for (const node of puzzleNodes) {
    if (!node.solved && node.mesh.position.distanceTo(p) < 4.5) {
      node.solved = true;
      node.mesh.material.color.setHex(0xfde047);
      node.mesh.material.emissive.setHex(0xf59e0b);
      sfx.playRelicPickup();
      const solvedCount = puzzleNodes.filter(n => n.solved).length;
      showToast(`SHRINE NODE ${solvedCount}/3 ACTIVATED!`);
      if (solvedCount === 3 && state.chapterIdx === 5 && !state.runeAscended) {
        triggerThundraxRuneAscension();
      }
      return;
    }
  }

  if (!state.chapterRelicTaken && relicPedestal.position.distanceTo(p) < 4.5) {
    const allSolved = puzzleNodes.every(n => n.solved);
    if (!allSolved) {
      showToast('SOLVE ALL 3 SHRINE NODES FIRST TO UNSEAL THE RELIC!');
      return;
    }
    state.chapterRelicTaken = true;
    state.relicsCollected[state.chapterIdx] = true;
    relicOrb.visible = false;
    sfx.playRelicPickup();
    showToast(`RELIC ACQUIRED: ${CHAPTERS[state.chapterIdx].relicName}! HEAD TO THE EXIT PORTAL!`);
    updateHUD();
    return;
  }

  if (p.distanceTo(new THREE.Vector3(0, 0, -56)) < 6.5) {
    if (!state.chapterRelicTaken && !state.endlessMode) {
      showToast('LOCKED — COLLECT CHAPTER RELIC FIRST!');
      return;
    }
    if (state.chapterIdx < 5) {
      setupChapter(state.chapterIdx + 1, false);
      showToast(`ADVANCED TO ${CHAPTERS[state.chapterIdx].title}`);
    } else {
      triggerCutscene(
        '// THE ECLIPSE CONVERGENCE · VICTORY',
        'LORD VECTRA (DEFEATED)',
        'Impossible! My timeline feast-gate is shattered by the six Rune-Empowered Vanguard heroes! Earth is saved!',
        0.75,
        8.5
      );
      showToast('CAMPAIGN COMPLETE! ENDLESS CITADEL SIEGE UNLOCKED!');
    }
  }
}

function updateHUD() {
  const h = HEROES[state.activeHero];
  document.getElementById('hero-name-hud').textContent = state.runeAscended ? h.supName : h.name;
  document.getElementById('hero-form-badge').textContent = state.runeAscended ? 'ELDER RUNE' : 'VANGUARD';
  document.getElementById('hp-val').textContent = `${Math.round((state.hp / state.maxHp) * 100)}%`;
  document.getElementById('hp-fill').style.width = `${(state.hp / state.maxHp) * 100}%`;
  document.getElementById('ult-val').textContent = `${Math.round(state.ult)}%`;
  document.getElementById('ult-fill').style.width = `${state.ult}%`;
  document.getElementById('shards-val').textContent = Security.getShards();
  document.getElementById('armory-shards').textContent = Security.getShards();
  const rCount = state.relicsCollected.filter(Boolean).length;
  document.getElementById('relics-val').textContent = `${rCount}/6`;
}

const keys = {};
let dragging = false;
let prevMouse = { x: 0, y: 0 };

window.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Escape' && state.cutsceneActive) endCutscene();
  if (e.code >= 'Digit1' && e.code <= 'Digit6') switchHero(Number(e.code.replace('Digit', '')) - 1);
  if (e.code === 'KeyE') triggerUltimate();
  if (e.code === 'KeyF') handleInteract();
  if (e.code === 'KeyG') {
    kickCamera(0.42);
    spawnShockwave(heroRigs[state.activeHero].root.position, 0xffd166, 17);
    sfx.playUltimate();
    showToast('DUAL-HERO SYNERGY BLAST!');
    enemies.forEach((_, idx) => damageEnemy(idx, 55));
  }
  if (e.code === 'KeyR') {
    heroRigs[state.activeHero].root.position.set(0, 0, 18);
    state.velY = 0;
    showToast('SAFE ARENA RESPAWN COMPLETE');
  }
  if (e.code === 'KeyU') toggleStudio();
  if (state.studioMode) {
    if (e.code === 'KeyB') { state.lensWide = !state.lensWide; camera.fov = state.lensWide ? 78 : 60; camera.updateProjectionMatrix(); }
    if (e.code === 'KeyH') { state.hudHidden = !state.hudHidden; document.getElementById('studio-hud').style.opacity = state.hudHidden ? '0.15' : '1'; }
  }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

canvas.addEventListener('mousedown', e => {
  sfx.init();
  dragging = true;
  prevMouse = { x: e.clientX, y: e.clientY };
  if (e.button === 0 && !state.studioMode) firePrimaryAttack();
  if (e.button === 2 && !state.studioMode) {
    sfx.playShieldBounce();
    showToast(`${HEROES[state.activeHero].name} · SIGNATURE ABILITY!`);
    enemies.forEach((_, idx) => damageEnemy(idx, 45 * state.powerMult));
  }
});
window.addEventListener('mouseup', () => { dragging = false; });
window.addEventListener('mousemove', e => {
  if (!dragging) return;
  const dx = e.clientX - prevMouse.x;
  const dy = e.clientY - prevMouse.y;
  prevMouse = { x: e.clientX, y: e.clientY };
  state.cameraYaw -= dx * 0.0065;
  state.cameraPitch = Math.max(0.05, Math.min(0.95, state.cameraPitch + dy * 0.0055));
});
canvas.addEventListener('wheel', e => {
  state.cameraDist = Math.max(4.5, Math.min(20, state.cameraDist + e.deltaY * 0.008));
}, { passive: true });
canvas.addEventListener('contextmenu', e => e.preventDefault());

function toggleStudio() {
  state.studioMode = !state.studioMode;
  document.getElementById('studio-hud').classList.toggle('hidden', !state.studioMode);
  document.getElementById('hud-layer').classList.toggle('hidden', state.studioMode);
  document.getElementById('top-bar').classList.toggle('hidden', state.studioMode);
}

document.querySelectorAll('.q-btn').forEach(btn => btn.addEventListener('click', () => applyQuality(btn.dataset.quality)));
document.querySelectorAll('.hero-slot').forEach(btn => btn.addEventListener('click', () => switchHero(Number(btn.dataset.hero))));
document.getElementById('btn-skip-cutscene').addEventListener('click', endCutscene);
document.getElementById('btn-studio').addEventListener('click', toggleStudio);
document.getElementById('btn-exit-studio').addEventListener('click', toggleStudio);
document.getElementById('btn-respawn').addEventListener('click', () => { heroRigs[state.activeHero].root.position.set(0, 0, 18); showToast('RESPAWNED AT CITADEL CENTER'); });
document.getElementById('btn-menu').addEventListener('click', () => document.getElementById('menu-modal').classList.remove('hidden'));
document.getElementById('btn-close-menu').addEventListener('click', () => document.getElementById('menu-modal').classList.add('hidden'));
document.getElementById('btn-exp-down').addEventListener('click', () => { renderer.toneMappingExposure = Math.max(0.5, renderer.toneMappingExposure - 0.15); });
document.getElementById('btn-exp-up').addEventListener('click', () => { renderer.toneMappingExposure = Math.min(2.2, renderer.toneMappingExposure + 0.15); });
document.getElementById('btn-lens').addEventListener('click', () => { state.lensWide = !state.lensWide; camera.fov = state.lensWide ? 78 : 60; camera.updateProjectionMatrix(); });
document.getElementById('btn-hide-hud').addEventListener('click', () => { state.hudHidden = !state.hudHidden; document.getElementById('studio-hud').style.opacity = state.hudHidden ? '0.15' : '1'; });
document.getElementById('btn-save-png').addEventListener('click', () => {
  const link = document.createElement('a');
  link.download = `celestial-vanguard-studio-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
});

document.querySelectorAll('.tab-btn').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
}));

let selectedMenuChapter = 0;
const chapGrid = document.getElementById('chapter-grid');
CHAPTERS.forEach((ch, i) => {
  const card = document.createElement('div');
  card.className = 'chap-card' + (i === 0 ? ' selected' : '');
  card.innerHTML = `<h4>${ch.title}</h4><p>${ch.puzzleGoal}</p>`;
  card.addEventListener('click', () => {
    selectedMenuChapter = i;
    document.querySelectorAll('.chap-card').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
  });
  chapGrid.appendChild(card);
});

document.getElementById('btn-play-chapter').addEventListener('click', () => {
  document.getElementById('menu-modal').classList.add('hidden');
  setupChapter(selectedMenuChapter, false);
});
document.getElementById('btn-endless').addEventListener('click', () => {
  document.getElementById('menu-modal').classList.add('hidden');
  setupChapter(5, true);
});

function tryUpgrade(fn) {
  if (Security.getShards() < 50) { showToast('NEED 50 COSMIC SHARDS!'); return; }
  Security.setShards(Security.getShards() - 50);
  fn();
  sfx.playRelicPickup();
  updateHUD();
}
document.getElementById('upg-power').addEventListener('click', () => tryUpgrade(() => { state.powerMult += 0.25; showToast('WEAPON OUTPUT UPGRADED!'); }));
document.getElementById('upg-armor').addEventListener('click', () => tryUpgrade(() => { state.maxHp += 25; state.hp = state.maxHp; showToast('NANO-ARMOR UPGRADED!'); }));
document.getElementById('upg-surge').addEventListener('click', () => tryUpgrade(() => { state.ult = 100; showToast('ASTRAL SURGE CHARGED!'); }));
document.getElementById('warp-style-select').addEventListener('change', e => { state.warpStyle = e.target.value; });

document.getElementById('btn-export-save').addEventListener('click', async () => {
  const payload = JSON.stringify({ shards: Security.getShards(), relics: state.relicsCollected, power: state.powerMult });
  const sig = await Security.hash(payload);
  document.getElementById('save-code-box').value = btoa(JSON.stringify({ payload, sig }));
});
document.getElementById('btn-import-save').addEventListener('click', async () => {
  try {
    const parsed = JSON.parse(atob(document.getElementById('save-code-box').value.trim()));
    if ((await Security.hash(parsed.payload)) !== parsed.sig) { Security.triggerTamper(); return; }
    const data = JSON.parse(parsed.payload);
    Security.setShards(data.shards || 0);
    state.relicsCollected = data.relics || state.relicsCollected;
    state.powerMult = data.power || 1.0;
    updateHUD();
    showToast('SAVE VERIFIED & LOADED!');
  } catch { Security.triggerTamper(); }
});

const radarCtx = document.getElementById('radar-canvas').getContext('2d');
function drawRadar() {
  radarCtx.clearRect(0, 0, 148, 148);
  const cx = 74, cy = 74;
  radarCtx.strokeStyle = 'rgba(56, 217, 245, 0.25)';
  radarCtx.beginPath(); radarCtx.arc(cx, cy, 48, 0, Math.PI * 2); radarCtx.stroke();

  const p = heroRigs[state.activeHero].root.position;
  radarCtx.fillStyle = '#38d9f5';
  radarCtx.beginPath(); radarCtx.arc(cx, cy, 4, 0, Math.PI * 2); radarCtx.fill();

  puzzleNodes.forEach(n => {
    if (n.solved) return;
    const rx = cx + (n.mesh.position.x - p.x) * 1.1;
    const rz = cy + (n.mesh.position.z - p.z) * 1.1;
    radarCtx.fillStyle = '#f5c451';
    radarCtx.fillRect(rx - 3, rz - 3, 6, 6);
  });

  enemies.forEach(e => {
    const rx = cx + (e.mesh.position.x - p.x) * 1.1;
    const rz = cy + (e.mesh.position.z - p.z) * 1.1;
    radarCtx.fillStyle = '#ff4d6d';
    radarCtx.beginPath(); radarCtx.arc(rx, rz, 3, 0, Math.PI * 2); radarCtx.fill();
  });
}

const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  if (gradePass) gradePass.uniforms.uTime.value = elapsed;

  if (world.skyDome.material.uniforms) {
    world.skyDome.material.uniforms.uTime.value = elapsed;
    const targetStorm = (enemies.length > 3 && !state.runeAscended) ? 0.85 : 0.0;
    world.skyDome.material.uniforms.uStormMix.value = THREE.MathUtils.damp(world.skyDome.material.uniforms.uStormMix.value, targetStorm, 2.2, dt);
    document.getElementById('weather-val').textContent = targetStorm > 0.4 ? 'HEAVY RAIN' : (state.runeAscended ? 'NEON AFTERGLOW' : 'LIGHT RAIN');
  }

  world.exitPortalMat.uniforms && (world.exitPortalMat.uniforms.uTime.value = elapsed);
  world.legionPortalMat.uniforms && (world.legionPortalMat.uniforms.uTime.value = elapsed);
  if (world.starBeamMat.uniforms) {
    world.starBeamMat.uniforms.uTime.value = elapsed;
    state.beamTimer = Math.max(0, state.beamTimer - dt);
    world.starBeamMat.uniforms.uOpacity.value = THREE.MathUtils.damp(world.starBeamMat.uniforms.uOpacity.value, state.beamTimer > 0 ? 0.92 : 0.0, 6, dt);
  }

  relicOrb.rotation.y += dt * 1.8;
  relicOrb.position.y = 2.3 + Math.sin(elapsed * 3) * 0.18;
  puzzleNodes.forEach(n => { n.mesh.rotation.y += dt * 1.4; n.mesh.rotation.x += dt * 0.7; });
  world.islands.forEach(island => {
    island.group.position.y = island.baseY + Math.sin(elapsed * 0.42 + island.phase) * 1.25;
    island.group.rotation.y += dt * 0.035;
    island.falls.forEach((fall, i) => {
      fall.material.uniforms.uTime.value = elapsed + island.phase + i * 0.2;
      fall.scale.x = fall.scale.z = 0.84 + Math.sin(elapsed * 2.5 + i) * 0.12;
    });
  });
  world.godRays.forEach((ray, i) => {
    ray.material.opacity = 0.028 + (Math.sin(elapsed * 0.65 + i * 1.7) + 1) * 0.014;
  });
  const emberPositions = world.weatherPoints.geometry.attributes.position;
  const emberArray = emberPositions.array;
  if (world.weatherType === 'rain') {
    world.weatherPoints.material.opacity = 0.32 + (enemies.length > 3 ? 0.2 : 0);
    for (let i = 0; i < world.emberVelocity.length; i++) {
      const k = i * 6;
      emberArray[k + 1] -= world.emberVelocity[i] * dt;
      emberArray[k + 4] -= world.emberVelocity[i] * dt;
      emberArray[k] += 1.1 * dt; emberArray[k + 3] += 1.1 * dt;
      emberArray[k + 2] += 0.55 * dt; emberArray[k + 5] += 0.55 * dt;
      if (emberArray[k + 1] < -0.6) {
        const x = (Math.random() - 0.5) * 105, y = 32 + Math.random() * 10, z = (Math.random() - 0.5) * 110;
        emberArray[k] = x; emberArray[k + 1] = y; emberArray[k + 2] = z;
        emberArray[k + 3] = x - 0.13; emberArray[k + 4] = y - 0.75; emberArray[k + 5] = z + 0.18;
      }
    }
  } else {
    for (let i = 0; i < world.emberVelocity.length; i++) {
      const k = i * 3;
      emberArray[k + 1] += world.emberVelocity[i] * dt;
      emberArray[k] += Math.sin(elapsed * 0.7 + i * 0.17) * dt * 0.22;
      emberArray[k + 2] += Math.cos(elapsed * 0.55 + i * 0.11) * dt * 0.12;
      if (emberArray[k + 1] > 44) emberArray[k + 1] = 0;
    }
  }
  emberPositions.needsUpdate = true;
  world.streetPosts?.forEach(({ light, phase }) => { light.intensity = 2.05 + Math.sin(elapsed * 2.1 + phase) * 0.38; });
  if (world.hovercraft) world.hovercraft.position.y = world.hovercraftBaseY + Math.sin(elapsed * 0.72) * 0.32;
  world.trees?.forEach(({ canopy, phase }) => {
    canopy.rotation.z = Math.sin(elapsed * 0.8 + phase) * 0.018;
    canopy.rotation.x = Math.cos(elapsed * 0.65 + phase) * 0.012;
  });
  world.trafficCars?.forEach(({ group, velocity, baseX }, i) => {
    group.position.z += velocity * dt;
    if (velocity < 0 && group.position.z < -91) group.position.z = 91;
    if (velocity > 0 && group.position.z > 91) group.position.z = -91;
    group.position.x = baseX + Math.sin(elapsed * 0.38 + i * 1.7) * 0.11;
  });
  scene.traverse(obj => {
    if (obj.userData.brazierLight) {
      const pulse = 0.84 + 0.16 * Math.sin(elapsed * 5.2 + obj.userData.phase);
      obj.scale.set(1, 0.8 + pulse * 0.35, 1);
      obj.userData.brazierLight.intensity = 1.8 + pulse * 0.8;
    }
  });
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const fx = shockwaves[i]; fx.age += dt;
    const t = Math.min(1, fx.age / fx.duration);
    fx.mesh.scale.setScalar(0.1 + t * fx.maxRadius);
    fx.mesh.material.opacity = (1 - t) * 0.92;
    if (t >= 1) { scene.remove(fx.mesh); fx.mesh.geometry.dispose(); fx.mesh.material.dispose(); shockwaves.splice(i, 1); }
  }
  for (let i = hitBursts.length - 1; i >= 0; i--) {
    const burst = hitBursts[i]; burst.life -= dt;
    burst.particles.forEach(({ mesh, velocity }) => {
      mesh.position.addScaledVector(velocity, dt);
      velocity.y -= 9 * dt;
      mesh.scale.multiplyScalar(0.985);
    });
    if (burst.life <= 0) {
      scene.remove(burst.group);
      burst.group.children.forEach(mesh => mesh.material.dispose());
      hitBursts.splice(i, 1);
    }
  }

  const activeRig = heroRigs[state.activeHero];
  const p = activeRig.root.position;
  heroRigs.forEach(rig => {
    if (!rig.contactShadow) return;
    const height = Math.max(0, rig.root.position.y);
    rig.contactShadow.position.set(rig.root.position.x, 0.035, rig.root.position.z);
    rig.contactShadow.material.opacity = Math.max(0.16, 0.74 - height * 0.026);
    const spread = 1 + height * 0.035;
    rig.contactShadow.scale.set(2.4 * spread, 1.65 * spread, 1);
  });
  state.attackAnimTimer = Math.max(0, state.attackAnimTimer - dt);
  state.reloadAnimTimer = Math.max(0, state.reloadAnimTimer - dt);
  const attackPhase = state.attackAnimTimer > 0 ? Math.sin((1 - state.attackAnimTimer / 0.35) * Math.PI) : 0;
  activeRig.attackPose = attackPhase * 0.78;
  if (activeRig.bowArc) {
    const draw = state.reloadAnimTimer > 0 ? Math.sin((1 - state.reloadAnimTimer / 0.65) * Math.PI) : 0;
    activeRig.bowArc.scale.set(1 + draw * 0.12, 1 + draw * 0.22, 1 + draw * 0.12);
  }

  if (state.cutsceneActive) {
    state.cutsceneTimer -= dt;
    const camAng = elapsed * 0.45;
    camera.position.lerp(new THREE.Vector3(p.x + Math.cos(camAng) * 8.5, p.y + 3.2, p.z + Math.sin(camAng) * 8.5), 4 * dt);
    camera.lookAt(p.x, p.y + 2.0, p.z);
    if (state.cutsceneTimer <= 0) endCutscene();
  } else if (state.studioMode) {
    const spd = (keys['ControlLeft'] || keys['ControlRight'] ? 28 : 12) * dt;
    const fwd = new THREE.Vector3(-Math.sin(state.cameraYaw), 0, -Math.cos(state.cameraYaw));
    const right = new THREE.Vector3(Math.cos(state.cameraYaw), 0, -Math.sin(state.cameraYaw));
    if (keys['KeyW']) camera.position.addScaledVector(fwd, spd);
    if (keys['KeyS']) camera.position.addScaledVector(fwd, -spd);
    if (keys['KeyD']) camera.position.addScaledVector(right, spd);
    if (keys['KeyA']) camera.position.addScaledVector(right, -spd);
    if (keys['KeyE']) camera.position.y += spd;
    if (keys['KeyQ']) camera.position.y = Math.max(0.6, camera.position.y - spd);
    const lookTarget = camera.position.clone().add(new THREE.Vector3(-Math.sin(state.cameraYaw), -Math.sin(state.cameraPitch), -Math.cos(state.cameraYaw)));
    camera.lookAt(lookTarget);
  } else {
    const hero = HEROES[state.activeHero];
    const moveVec = new THREE.Vector3();
    const fwd = new THREE.Vector3(-Math.sin(state.cameraYaw), 0, -Math.cos(state.cameraYaw));
    const right = new THREE.Vector3(Math.cos(state.cameraYaw), 0, -Math.sin(state.cameraYaw));
    if (keys['KeyW'] || keys['ArrowUp']) moveVec.add(fwd);
    if (keys['KeyS'] || keys['ArrowDown']) moveVec.sub(fwd);
    if (keys['KeyD'] || keys['ArrowRight']) moveVec.add(right);
    if (keys['KeyA'] || keys['ArrowLeft']) moveVec.sub(right);

    const moving = moveVec.lengthSq() > 0.001;
    if (moving) {
      moveVec.normalize();
      const sprinting = keys['ControlLeft'] || keys['ControlRight'];
      p.addScaledVector(moveVec, hero.speed * (sprinting ? 1.55 : 1) * dt);
      const targetYaw = Math.atan2(moveVec.x, moveVec.z);
      activeRig.root.rotation.y = THREE.MathUtils.damp(activeRig.root.rotation.y, targetYaw, 10, dt);
    }

    if (keys['Space']) {
      if (hero.canFly) {
        p.y = Math.min(24, p.y + (keys['ControlLeft'] || keys['ControlRight'] ? 18 : 12) * dt);
        state.velY = 0;
      } else if (state.grounded) {
        state.velY = 11.5;
        state.grounded = false;
      }
    } else if (!hero.canFly || p.y > 0) {
      state.velY -= 26 * dt;
      p.y += state.velY * dt;
      if (p.y <= 0) { p.y = 0; state.velY = 0; state.grounded = true; }
    }

    const rad = Math.hypot(p.x, p.z);
    if (rad > 78) { p.x *= 78 / rad; p.z *= 78 / rad; }

    if (activeRig.mixer) {
      setRigMotion(activeRig, moving ? ((keys['ControlLeft'] || keys['ControlRight']) ? 'run' : 'walk') : 'idle');
      activeRig.mixer.update(dt);
    }

    animateRigGait(activeRig, moving ? hero.speed * ((keys['ControlLeft'] || keys['ControlRight']) ? 1.55 : 1) : 0, keys['ControlLeft'] || keys['ControlRight'], dt);

    const formation = [[-5.3, 2.0], [5.3, 2.0], [-9.2, 8.0], [0, 10.2], [9.2, 8.0]];
    const leadForward = new THREE.Vector3(Math.sin(state.cameraYaw), 0, Math.cos(state.cameraYaw));
    const leadRight = new THREE.Vector3(Math.cos(state.cameraYaw), 0, -Math.sin(state.cameraYaw));
    const partyRunning = keys['ControlLeft'] || keys['ControlRight'];
    heroRigs.forEach((rig, i) => {
      if (i === state.activeHero || !rig.root.visible) return;
      const slot = formation[i < state.activeHero ? i : i - 1];
      const tx = p.x - leadForward.x * slot[1] + leadRight.x * slot[0];
      const tz = p.z - leadForward.z * slot[1] + leadRight.z * slot[0];
      const delta = new THREE.Vector3(tx - rig.root.position.x, 0, tz - rig.root.position.z);
      const distance = delta.length();
      const oldPosition = rig.root.position.clone();
      if (distance > 1.15) {
        delta.normalize();
        const topSpeed = HEROES[i].speed * (partyRunning ? 1.5 : 0.86);
        const desiredSpeed = Math.min(topSpeed, Math.max(0, (distance - 0.85) * 2.2));
        rig.followVelocity.lerp(delta.multiplyScalar(desiredSpeed), Math.min(1, dt * 4.6));
      } else {
        rig.followVelocity.lerp(new THREE.Vector3(), Math.min(1, dt * 5.5));
      }
      rig.root.position.addScaledVector(rig.followVelocity, dt);
      rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, p.y, 3.2, dt);
      const travel = rig.root.position.distanceTo(oldPosition) / Math.max(dt, 0.0001);
      if (travel > 0.16) {
        const targetYaw = Math.atan2(rig.followVelocity.x, rig.followVelocity.z);
        rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 7, dt);
      } else {
        rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, state.cameraYaw, 2.8, dt);
      }
      animateRigGait(rig, travel, partyRunning, dt);
      if (rig.mixer) {
        setRigMotion(rig, travel < 0.2 ? 'idle' : (partyRunning ? 'run' : 'walk'));
        rig.mixer.update(dt);
      }
    });

    const camX = p.x + Math.sin(state.cameraYaw) * Math.cos(state.cameraPitch) * state.cameraDist;
    const camY = p.y + 1.8 + Math.sin(state.cameraPitch) * state.cameraDist;
    const camZ = p.z + Math.cos(state.cameraYaw) * Math.cos(state.cameraPitch) * state.cameraDist;
    camera.position.lerp(new THREE.Vector3(camX, camY, camZ), 1 - Math.exp(-7.5 * dt));
    camera.lookAt(p.x, p.y + 1.8, p.z);
    const speedBoost = (keys['ControlLeft'] || keys['ControlRight'] || (hero.canFly && keys['Space'])) ? 8 : 0;
    camera.fov = THREE.MathUtils.damp(camera.fov, state.lensWide ? 78 : 60 + speedBoost, 4.5, dt);
    camera.updateProjectionMatrix();
  }

  state.shake = Math.max(0, state.shake - dt * 1.8);
  if (state.shake > 0 && !state.studioMode) {
    camera.position.x += (Math.random() - 0.5) * state.shake * 0.16;
    camera.position.y += (Math.random() - 0.5) * state.shake * 0.12;
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    pr.life -= dt;
    pr.mesh.position.addScaledVector(pr.vel, dt);
    pr.trail.position.copy(pr.mesh.position).addScaledVector(pr.vel, -0.012);
    pr.trail.material.opacity = Math.min(0.78, pr.life * 0.7);
    pr.mesh.scale.setScalar(0.82 + Math.sin(elapsed * 24 + i) * 0.12);
    let hit = false;
    for (let j = enemies.length - 1; j >= 0; j--) {
      if (enemies[j].mesh.position.distanceTo(pr.mesh.position) < (enemies[j].isBoss ? 2.4 : 1.3)) {
        damageEnemy(j, pr.dmg);
        hit = true;
        break;
      }
    }
    if (hit || pr.life <= 0) { scene.remove(pr.mesh, pr.trail); pr.mesh.geometry.dispose(); pr.mesh.material.dispose(); pr.trail.geometry.dispose(); pr.trail.material.dispose(); projectiles.splice(i, 1); }
  }

  enemies.forEach(e => {
    const dir = new THREE.Vector3().subVectors(p, e.mesh.position);
    dir.y = 0;
    if (dir.length() > 1.8) {
      dir.normalize();
      e.mesh.position.addScaledVector(dir, e.speed * dt);
    }
    e.shadow.position.x = e.mesh.position.x;
    e.shadow.position.z = e.mesh.position.z;
  });

  const nearInteractable =
    puzzleNodes.some(n => !n.solved && n.mesh.position.distanceTo(p) < 4.5) ||
    (!state.chapterRelicTaken && relicPedestal.position.distanceTo(p) < 4.5) ||
    p.distanceTo(new THREE.Vector3(0, 0, -56)) < 6.5;
  document.getElementById('interact-prompt').classList.toggle('hidden', !nearInteractable);

  drawRadar();
  if (composer) composer.render();
  else renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  if (ssaoPass) ssaoPass.setSize(window.innerWidth, window.innerHeight);
  if (gradePass) gradePass.uniforms.uResolution.value.set(renderer.domElement.width, renderer.domElement.height);
});

loadExternalVisuals();
setupChapter(0, false);
animate();


