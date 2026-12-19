import * as THREE from "three";

const CORE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPulse;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisplace;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  void main() {
    float n1 = noise(position * 2.1 + vec3(uTime * 0.45, -uTime * 0.35, uTime * 0.25));
    float n2 = noise(position * 4.4 - vec3(uTime * 0.65, uTime * 0.5, -uTime * 0.4));
    float disp = (n1 * 0.65 + n2 * 0.35 - 0.5) * (0.26 + uPulse * 0.12);
    vDisplace = disp;

    vec3 displaced = position + normal * disp;
    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CORE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorDeep;
  uniform vec3 uColorMid;
  uniform vec3 uColorGlow;
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying float vDisplace;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    vec3 L1 = normalize(vec3(0.65, 0.85, 0.55));
    vec3 L2 = normalize(vec3(-0.75, 0.25, -0.45));
    vec3 H1 = normalize(L1 + V);

    float diff = max(dot(N, L1), 0.0);
    float spec = pow(max(dot(N, H1), 0.0), 36.0);
    float backRim = pow(1.0 - max(dot(N, V), 0.0), 2.8);
    float vein = smoothstep(0.02, 0.16, abs(vDisplace)) * (0.65 + 0.35 * sin(uTime * 2.2 + vDisplace * 18.0));
    float band = smoothstep(-0.14, 0.16, vDisplace);

    vec3 col = mix(uColorDeep, uColorMid, band * 0.78 + diff * 0.22);
    col += uColorGlow * (backRim * 1.15 + vein * 0.52);
    col += vec3(1.0, 0.96, 0.88) * spec * 0.48;
    col += uColorMid * max(dot(N, L2), 0.0) * 0.25;
    gl_FragColor = vec4(col, 0.98);
  }
`;

const AURA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURA_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uAuraA;
  uniform vec3 uAuraB;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv - vec2(0.5);
    float d = length(p) * 2.0;
    if (d > 1.0) discard;
    float halo = pow(1.0 - d, 2.6);
    float ring = smoothstep(0.18, 0.0, abs(d - (0.58 + 0.03 * sin(uTime * 1.4)))) * 0.32;
    vec3 col = mix(uAuraA, uAuraB, clamp(d * 1.15, 0.0, 1.0));
    gl_FragColor = vec4(col, (halo * 0.62 + ring) * uOpacity);
  }
`;

const PARTICLES_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  attribute float aScale;
  attribute float aSpeed;
  attribute float aRadius;
  attribute float aAngle;
  attribute float aY;
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    float angle = aAngle + uTime * aSpeed;
    float radialBreath = aRadius + sin(uTime * 0.6 + aAngle * 2.0) * 0.32;
    vec3 pos = vec3(
      cos(angle) * radialBreath,
      aY + sin(uTime * 0.75 + aAngle * 3.0) * 0.28,
      sin(angle) * radialBreath
    );

    pos.x += uPointer.x * 0.45 * (aRadius * 0.18);
    pos.y += uPointer.y * 0.35 * (aRadius * 0.18);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = clamp(aScale * uPixelRatio * (18.0 / max(-mvPos.z, 1.0)), 1.5, 11.0);
    vAlpha = smoothstep(14.0, 2.5, length(pos)) * (0.45 + 0.55 * sin(uTime * 1.6 + aAngle * 5.0));
    vWarmth = fract(aAngle * 1.37);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const PARTICLES_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = pow(1.0 - d * 2.0, 1.85);
    vec3 col = mix(uColorA, uColorB, vWarmth);
    gl_FragColor = vec4(col, soft * vAlpha * 0.85);
  }
`;

const FLOOR_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const FLOOR_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uGridColor;
  uniform vec3 uAccentColor;
  uniform float uTime;
  varying vec3 vWorldPos;

  void main() {
    vec2 coord = vWorldPos.xz * 0.9;
    vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);

    vec2 majorCoord = vWorldPos.xz * 0.225;
    vec2 majorGrid = abs(fract(majorCoord - 0.5) - 0.5) / fwidth(majorCoord);
    float majorLine = 1.0 - min(min(majorGrid.x, majorGrid.y), 1.0);

    float dist = length(vWorldPos.xz);
    float fade = smoothstep(15.5, 1.8, dist);
    float ringWave = smoothstep(0.18, 0.0, abs(fract(dist * 0.14 - uTime * 0.08) - 0.5));

    vec3 col = mix(uGridColor, uAccentColor, clamp(majorLine * 0.65 + ringWave * 0.45, 0.0, 1.0));
    float alpha = (line * 0.22 + majorLine * 0.34 + ringWave * 0.14) * fade;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const PILLARS = [
  {
    id: "core",
    code: "01",
    name: "V-Native Runtime",
    metric: "3.93 ms CLI · 6.46 MiB Vulpi",
    detail:
      "One compiled V 0.5.3 core drives Desktop, OpenTUI, SQLite WAL, and resumable SSE.",
    orbitRadius: 3.15,
    orbitSpeed: 0.26,
    orbitOffset: 0.35,
    yOffset: 0.42,
    colorDark: 0xe8a94c,
    colorLight: 0xb4690e,
    camFocus: new THREE.Vector3(2.8, 1.15, 5.2),
  },
  {
    id: "world",
    code: "02",
    name: "World & Durable People",
    metric: "4 HD-2D Rooms · 16 Animated NPCs",
    detail:
      "Persistent collaborators with custom harnesses, flags, and live click-to-converse map presence.",
    orbitRadius: 3.45,
    orbitSpeed: -0.21,
    orbitOffset: 1.95,
    yOffset: -0.34,
    colorDark: 0x34d399,
    colorLight: 0x047857,
    camFocus: new THREE.Vector3(-2.6, 1.05, 5.5),
  },
  {
    id: "creative",
    code: "03",
    name: "Creative & Social Studio",
    metric: "11-Stage Media · Kdenlive + Blender",
    detail:
      "Native editable .kdenlive, .blend, and .svg pipelines with draft-first YouTube and X queues.",
    orbitRadius: 3.7,
    orbitSpeed: 0.18,
    orbitOffset: 3.55,
    yOffset: 0.68,
    colorDark: 0x38bdf8,
    colorLight: 0x0369a1,
    camFocus: new THREE.Vector3(1.6, 1.85, 5.4),
  },
  {
    id: "security",
    code: "04",
    name: "Fail-Closed Containment",
    metric: "3-OS Sandbox · ATIF-v1.8 Evals",
    detail:
      "Bubblewrap, Seatbelt, and AppContainer+Job sandboxes with bearer loopback auth and native evals.",
    orbitRadius: 3.25,
    orbitSpeed: -0.24,
    orbitOffset: 5.1,
    yOffset: -0.58,
    colorDark: 0xf59e0b,
    colorLight: 0x9a3412,
    camFocus: new THREE.Vector3(-1.4, 0.35, 5.6),
  },
];

function readThemePalette() {
  const isLight =
    document.documentElement.getAttribute("data-theme") === "light";
  if (isLight) {
    return {
      isLight: true,
      bg: 0xf7faf8,
      fog: 0xf7faf8,
      coreDeep: new THREE.Color(0x0f172a),
      coreMid: new THREE.Color(0x057a55),
      coreGlow: new THREE.Color(0xe59a3c),
      auraA: new THREE.Color(0x057a55),
      auraB: new THREE.Color(0xe59a3c),
      auraOpacity: 0.24,
      shellColor: 0x18181b,
      shellEmissive: 0x064e3b,
      wireColor: 0x057a55,
      ringA: 0x1f2937,
      ringB: 0x9a4a0c,
      ringC: 0x057a55,
      particleA: new THREE.Color(0x057a55),
      particleB: new THREE.Color(0x9a4a0c),
      gridColor: new THREE.Color(0x64748b),
      gridAccent: new THREE.Color(0x057a55),
      ambientIntensity: 1.2,
      keyColor: 0xffffff,
      keyIntensity: 2.4,
      rimColor: 0x057a55,
      rimIntensity: 1.8,
      warmColor: 0xd97706,
      warmIntensity: 1.9,
    };
  }
  return {
    isLight: false,
    bg: 0x090b10,
    fog: 0x090b10,
    coreDeep: new THREE.Color(0x0b0f17),
    coreMid: new THREE.Color(0x0f766e),
    coreGlow: new THREE.Color(0xffbe55),
    auraA: new THREE.Color(0xf59e0b),
    auraB: new THREE.Color(0x3ef0a8),
    auraOpacity: 0.42,
    shellColor: 0x111827,
    shellEmissive: 0x1e293b,
    wireColor: 0x3ef0a8,
    ringA: 0x334155,
    ringB: 0xf59e0b,
    ringC: 0x3ef0a8,
    particleA: new THREE.Color(0xffbe55),
    particleB: new THREE.Color(0x3ef0a8),
    gridColor: new THREE.Color(0x334155),
    gridAccent: new THREE.Color(0x3ef0a8),
    ambientIntensity: 0.62,
    keyColor: 0xffe8c2,
    keyIntensity: 2.8,
    rimColor: 0x3ef0a8,
    rimIntensity: 2.4,
    warmColor: 0xf59e0b,
    warmIntensity: 3.3,
  };
}

export function initStudioStage(stageRoot) {
  if (!stageRoot || stageRoot.dataset?.studioStageReady === "1") return null;
  if (stageRoot.dataset) stageRoot.dataset.studioStageReady = "1";

  const canvas = stageRoot.querySelector("[data-studio-hero-canvas]");
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;

  // Bind HUD pillar switcher & readout
  const pillarButtons = Array.from(
    stageRoot.querySelectorAll("[data-pillar-select]"),
  );
  const hudTitle = stageRoot.querySelector("[data-hud-pillar-name]");
  const hudMetric = stageRoot.querySelector("[data-hud-pillar-metric]");
  const hudDetail = stageRoot.querySelector("[data-hud-pillar-detail]");
  const fpsReadout = stageRoot.querySelector("[data-hud-fps]");

  let activePillarId = null;

  const setActivePillar = (id) => {
    activePillarId = id;
    const p = PILLARS.find((item) => item.id === id) || PILLARS[0];
    for (const btn of pillarButtons) {
      const match = btn.getAttribute("data-pillar-select") === id;
      btn.classList.toggle("is-active", match);
      btn.setAttribute("aria-pressed", match ? "true" : "false");
    }
    if (hudTitle) hudTitle.textContent = `${p.code} · ${p.name}`;
    if (hudMetric) hudMetric.textContent = p.metric;
    if (hudDetail) hudDetail.textContent = p.detail;
  };

  for (const btn of pillarButtons) {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-pillar-select");
      setActivePillar(activePillarId === id ? null : id);
    });
  }

  // Interactive 3D tilt on showcase window (if present below hero)
  const workbench = document.querySelector("[data-workbench-stage]");
  if (workbench && !reducedMotion) {
    workbench.addEventListener("pointermove", (event) => {
      const rect = workbench.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      const ny = (event.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      workbench.style.setProperty("--tilt-y", `${(nx * 5.5).toFixed(2)}deg`);
      workbench.style.setProperty("--tilt-x", `${(-ny * 4.2).toFixed(2)}deg`);
      workbench.style.setProperty(
        "--glare-x",
        `${((nx + 0.5) * 100).toFixed(1)}%`,
      );
      workbench.style.setProperty(
        "--glare-y",
        `${((ny + 0.5) * 100).toFixed(1)}%`,
      );
    });
    workbench.addEventListener("pointerleave", () => {
      workbench.style.setProperty("--tilt-y", "0deg");
      workbench.style.setProperty("--tilt-x", "0deg");
    });
  }

  if (!canvas) return () => {};

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch {
    if (stageRoot.dataset) stageRoot.dataset.studioFallback = "1";
    return () => {};
  }

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  let palette = readThemePalette();
  scene.fog = new THREE.FogExp2(palette.fog, 0.055);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
  const baseCamPos = new THREE.Vector3(0.0, 0.9, 8.2);
  camera.position.copy(baseCamPos);

  // Lights
  const ambientLight = new THREE.AmbientLight(
    0xffffff,
    palette.ambientIntensity,
  );
  scene.add(ambientLight);

  const keyLight = new THREE.DirectionalLight(
    palette.keyColor,
    palette.keyIntensity,
  );
  keyLight.position.set(5, 7, 6);
  scene.add(keyLight);

  const rimLight = new THREE.PointLight(
    palette.rimColor,
    palette.rimIntensity,
    24,
  );
  rimLight.position.set(-5.5, 3.2, -3.5);
  scene.add(rimLight);

  const warmLight = new THREE.PointLight(
    palette.warmColor,
    palette.warmIntensity,
    22,
  );
  warmLight.position.set(3.5, -1.8, 4.2);
  scene.add(warmLight);

  // Root sculpture group (offset right on desktop so left editorial display breathes)
  const rig = new THREE.Group();
  scene.add(rig);

  // 1. Inner high-res molten plasma core + volumetric aura billboard
  const coreGeo = new THREE.IcosahedronGeometry(1.12, 32);
  const coreMat = new THREE.ShaderMaterial({
    vertexShader: CORE_VERTEX_SHADER,
    fragmentShader: CORE_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uColorDeep: { value: palette.coreDeep.clone() },
      uColorMid: { value: palette.coreMid.clone() },
      uColorGlow: { value: palette.coreGlow.clone() },
    },
    transparent: true,
  });
  const coreMesh = new THREE.Mesh(coreGeo, coreMat);
  rig.add(coreMesh);

  const auraGeo = new THREE.PlaneGeometry(5.8, 5.8);
  const auraMat = new THREE.ShaderMaterial({
    vertexShader: AURA_VERTEX_SHADER,
    fragmentShader: AURA_FRAGMENT_SHADER,
    uniforms: {
      uAuraA: { value: palette.auraA.clone() },
      uAuraB: { value: palette.auraB.clone() },
      uTime: { value: 0 },
      uOpacity: { value: palette.auraOpacity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const auraMesh = new THREE.Mesh(auraGeo, auraMat);
  auraMesh.position.z = -1.2;
  rig.add(auraMesh);

  // 2. Faceted metallic outer shell + wireframe cage
  const shellGeo = new THREE.IcosahedronGeometry(1.62, 1);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: palette.shellColor,
    emissive: palette.shellEmissive,
    emissiveIntensity: 0.45,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: 0.34,
    flatShading: true,
  });
  const shellMesh = new THREE.Mesh(shellGeo, shellMat);
  rig.add(shellMesh);

  const wireGeo = new THREE.EdgesGeometry(shellGeo);
  const wireMat = new THREE.LineBasicMaterial({
    color: palette.wireColor,
    transparent: true,
    opacity: 0.62,
  });
  const wireMesh = new THREE.LineSegments(wireGeo, wireMat);
  shellMesh.add(wireMesh);

  // 3. Three precision gyroscopic foundry rings
  const ringMatA = new THREE.MeshStandardMaterial({
    color: palette.ringA,
    metalness: 0.85,
    roughness: 0.25,
  });
  const ringMatB = new THREE.MeshStandardMaterial({
    color: palette.ringB,
    emissive: palette.ringB,
    emissiveIntensity: 0.32,
    metalness: 0.9,
    roughness: 0.2,
  });
  const ringMatC = new THREE.MeshStandardMaterial({
    color: palette.ringC,
    emissive: palette.ringC,
    emissiveIntensity: 0.25,
    metalness: 0.85,
    roughness: 0.22,
  });

  const ringA = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.028, 16, 120),
    ringMatA,
  );
  ringA.rotation.x = Math.PI * 0.38;
  rig.add(ringA);

  const ringB = new THREE.Mesh(
    new THREE.TorusGeometry(2.58, 0.02, 16, 128),
    ringMatB,
  );
  ringB.rotation.set(Math.PI * 0.62, Math.PI * 0.22, 0);
  rig.add(ringB);

  const ringC = new THREE.Mesh(
    new THREE.TorusGeometry(2.96, 0.014, 12, 128),
    ringMatC,
  );
  ringC.rotation.set(Math.PI * 0.2, -Math.PI * 0.35, 0.4);
  rig.add(ringC);

  // 4. Four interactive orbiting pillar satellites + energy tethers
  const satGeos = [
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.DodecahedronGeometry(0.26, 0),
    new THREE.TorusKnotGeometry(0.18, 0.06, 64, 10),
    new THREE.IcosahedronGeometry(0.27, 0),
  ];

  const satellites = PILLARS.map((pillar, idx) => {
    const colorHex = palette.isLight ? pillar.colorLight : pillar.colorDark;
    const mat = new THREE.MeshPhysicalMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 0.45,
      metalness: 0.78,
      roughness: 0.18,
      clearcoat: 1.0,
    });
    const mesh = new THREE.Mesh(satGeos[idx], mat);
    mesh.userData.pillarId = pillar.id;
    rig.add(mesh);

    // Halo ring around each satellite
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.012, 8, 48),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.55,
      }),
    );
    mesh.add(halo);

    // Energy tether from core to satellite
    const tetherGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(1, 0, 0),
    ]);
    const tetherMat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.28,
    });
    const tether = new THREE.Line(tetherGeo, tetherMat);
    rig.add(tether);

    return { pillar, mesh, halo, tether, tetherGeo, mat };
  });

  // 5. 2,000 custom-shader 3D forge embers & orbital particles
  const particleCount = 1800;
  const pGeo = new THREE.BufferGeometry();
  const dummyPos = new Float32Array(particleCount * 3);
  const scales = new Float32Array(particleCount);
  const speeds = new Float32Array(particleCount);
  const radii = new Float32Array(particleCount);
  const angles = new Float32Array(particleCount);
  const ys = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const r = 1.9 + Math.pow(Math.random(), 0.72) * 8.5;
    radii[i] = r;
    angles[i] = Math.random() * Math.PI * 2;
    ys[i] = (Math.random() - 0.5) * (r * 0.65);
    speeds[i] = (0.04 + Math.random() * 0.16) * (i % 2 === 0 ? 1 : -0.7);
    scales[i] = 0.65 + Math.random() * 2.1;
  }
  pGeo.setAttribute("position", new THREE.BufferAttribute(dummyPos, 3));
  pGeo.setAttribute("aScale", new THREE.BufferAttribute(scales, 1));
  pGeo.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));
  pGeo.setAttribute("aRadius", new THREE.BufferAttribute(radii, 1));
  pGeo.setAttribute("aAngle", new THREE.BufferAttribute(angles, 1));
  pGeo.setAttribute("aY", new THREE.BufferAttribute(ys, 1));

  const pMat = new THREE.ShaderMaterial({
    vertexShader: PARTICLES_VERTEX_SHADER,
    fragmentShader: PARTICLES_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uPointer: { value: new THREE.Vector2(0, 0) },
      uColorA: { value: palette.particleA.clone() },
      uColorB: { value: palette.particleB.clone() },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const particles = new THREE.Points(pGeo, pMat);
  rig.add(particles);

  // 6. Infinite radial-fade architectural floor grid
  const floorGeo = new THREE.PlaneGeometry(36, 36, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    vertexShader: FLOOR_VERTEX_SHADER,
    fragmentShader: FLOOR_FRAGMENT_SHADER,
    uniforms: {
      uGridColor: { value: palette.gridColor.clone() },
      uAccentColor: { value: palette.gridAccent.clone() },
      uTime: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -2.45;
  scene.add(floorMesh);

  // Theme sync observer
  const applyTheme = () => {
    palette = readThemePalette();
    scene.fog.color.setHex(palette.fog);
    coreMat.uniforms.uColorDeep.value.copy(palette.coreDeep);
    coreMat.uniforms.uColorMid.value.copy(palette.coreMid);
    coreMat.uniforms.uColorGlow.value.copy(palette.coreGlow);
    auraMat.uniforms.uAuraA.value.copy(palette.auraA);
    auraMat.uniforms.uAuraB.value.copy(palette.auraB);
    auraMat.uniforms.uOpacity.value = palette.auraOpacity;
    auraMat.blending = palette.isLight
      ? THREE.NormalBlending
      : THREE.AdditiveBlending;
    shellMat.color.setHex(palette.shellColor);
    shellMat.emissive.setHex(palette.shellEmissive);
    wireMat.color.setHex(palette.wireColor);
    ringMatA.color.setHex(palette.ringA);
    ringMatB.color.setHex(palette.ringB);
    ringMatB.emissive.setHex(palette.ringB);
    ringMatC.color.setHex(palette.ringC);
    ringMatC.emissive.setHex(palette.ringC);
    pMat.uniforms.uColorA.value.copy(palette.particleA);
    pMat.uniforms.uColorB.value.copy(palette.particleB);
    pMat.blending = palette.isLight
      ? THREE.NormalBlending
      : THREE.AdditiveBlending;
    floorMat.uniforms.uGridColor.value.copy(palette.gridColor);
    floorMat.uniforms.uAccentColor.value.copy(palette.gridAccent);
    ambientLight.intensity = palette.ambientIntensity;
    keyLight.color.setHex(palette.keyColor);
    keyLight.intensity = palette.keyIntensity;
    rimLight.color.setHex(palette.rimColor);
    rimLight.intensity = palette.rimIntensity;
    warmLight.color.setHex(palette.warmColor);
    warmLight.intensity = palette.warmIntensity;

    for (const sat of satellites) {
      const hex = palette.isLight
        ? sat.pillar.colorLight
        : sat.pillar.colorDark;
      sat.mat.color.setHex(hex);
      sat.mat.emissive.setHex(hex);
      sat.halo.material.color.setHex(hex);
      sat.tether.material.color.setHex(hex);
    }
  };

  const themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });

  // Resize handling
  let isDesktopLayout = true;
  const resize = () => {
    const rect = stageRoot.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(480, Math.floor(rect.height));
    isDesktopLayout = w >= 980;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    rig.position.x = isDesktopLayout ? 2.18 : 0.0;
    rig.position.y = isDesktopLayout ? 0.12 : 0.55;
    rig.scale.setScalar(isDesktopLayout ? 0.96 : 0.74);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  // Pointer orbit, raycasting & scroll choreography
  const pointer = new THREE.Vector2(0, 0);
  const pointerNdc = new THREE.Vector2(-9, -9);
  const raycaster = new THREE.Raycaster();
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let userRotY = 0;
  let userRotX = 0;
  let targetRotY = 0;
  let targetRotX = 0;
  let hoveredPillarId = null;
  let scrollProgress = 0;

  const updateScroll = () => {
    const h = Math.max(stageRoot.offsetHeight, 1);
    scrollProgress = Math.max(0, Math.min(1.2, window.scrollY / h));
  };
  window.addEventListener("scroll", updateScroll, { passive: true });
  updateScroll();

  stageRoot.addEventListener("pointermove", (event) => {
    const rect = stageRoot.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    const ny = -(
      ((event.clientY - rect.top) / Math.max(rect.height, 1)) * 2 -
      1
    );
    pointer.set(nx, ny);
    pointerNdc.set(nx, ny);

    if (isDragging) {
      targetRotY += (event.clientX - dragStartX) * 0.0065;
      targetRotX = Math.max(
        -0.55,
        Math.min(0.55, targetRotX + (event.clientY - dragStartY) * 0.0045),
      );
      dragStartX = event.clientX;
      dragStartY = event.clientY;
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    isDragging = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    canvas.style.cursor = "grabbing";
  });

  window.addEventListener("pointerup", () => {
    if (!isDragging) return;
    isDragging = false;
    canvas.style.cursor = hoveredPillarId ? "pointer" : "grab";
  });

  canvas.addEventListener("click", () => {
    if (hoveredPillarId) {
      setActivePillar(
        activePillarId === hoveredPillarId ? null : hoveredPillarId,
      );
    }
  });

  // Render loop
  let rafId = 0;
  let startTime = performance.now();
  let lastFrame = startTime;
  let fpsAccumulator = 0;
  let fpsFrames = 0;
  let inView = true;

  const visObserver = new IntersectionObserver(
    (entries) => {
      inView = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 },
  );
  visObserver.observe(stageRoot);

  const satMeshes = satellites.map((s) => s.mesh);
  const desiredCam = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();

  const renderFrame = (now) => {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    const t = (now - startTime) / 1000;

    if (fpsReadout && !reducedMotion) {
      fpsAccumulator += dt;
      fpsFrames += 1;
      if (fpsAccumulator >= 0.75) {
        const fps = Math.round(fpsFrames / fpsAccumulator);
        fpsReadout.textContent = `WEBGL2 · ${Math.min(fps, 120)} FPS`;
        fpsAccumulator = 0;
        fpsFrames = 0;
      }
    }

    // Core, aura & shell motion
    coreMat.uniforms.uTime.value = t;
    auraMat.uniforms.uTime.value = t;
    auraMesh.quaternion.copy(camera.quaternion);
    coreMat.uniforms.uPulse.value = activePillarId
      ? 1.0
      : 0.35 + 0.25 * Math.sin(t * 1.4);
    pMat.uniforms.uTime.value = t;
    pMat.uniforms.uPointer.value.lerp(pointer, 0.06);
    floorMat.uniforms.uTime.value = t;

    userRotY += (targetRotY - userRotY) * 0.08;
    userRotX += (targetRotX - userRotX) * 0.08;
    rig.rotation.y = t * 0.08 + userRotY;
    rig.rotation.x = userRotX + scrollProgress * 0.25;

    coreMesh.rotation.y = -t * 0.22;
    shellMesh.rotation.y = t * 0.14;
    shellMesh.rotation.x = Math.sin(t * 0.25) * 0.22;

    ringA.rotation.z = t * 0.28;
    ringB.rotation.z = -t * 0.21;
    ringC.rotation.y = t * 0.17;

    // Update orbiting pillar satellites & tethers
    for (const sat of satellites) {
      const a = sat.pillar.orbitOffset + t * sat.pillar.orbitSpeed;
      const r = sat.pillar.orbitRadius;
      const sx = Math.cos(a) * r;
      const sz = Math.sin(a) * r;
      const sy =
        sat.pillar.yOffset + Math.sin(t * 1.1 + sat.pillar.orbitOffset) * 0.24;
      sat.mesh.position.set(sx, sy, sz);
      sat.mesh.rotation.x = t * 0.65;
      sat.mesh.rotation.y = t * 0.85;
      sat.halo.lookAt(camera.position);

      const isFocus =
        sat.pillar.id === activePillarId || sat.pillar.id === hoveredPillarId;
      const targetScale = isFocus ? 1.38 : 1.0;
      sat.mesh.scale.lerp(
        new THREE.Vector3(targetScale, targetScale, targetScale),
        0.12,
      );
      sat.mat.emissiveIntensity = isFocus ? 0.95 : 0.42;

      const posAttr = sat.tetherGeo.attributes.position;
      posAttr.setXYZ(1, sx, sy, sz);
      posAttr.needsUpdate = true;
    }

    // Raycast hover detection
    if (!isDragging && pointerNdc.x > -2) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(satMeshes, false);
      hoveredPillarId = hits[0]?.object?.userData?.pillarId ?? null;
      canvas.style.cursor = hoveredPillarId ? "pointer" : "grab";
    }

    // Camera choreography (pillar focus + pointer parallax + scroll dive)
    const activePillar = PILLARS.find((p) => p.id === activePillarId);
    if (activePillar) {
      desiredCam.copy(activePillar.camFocus);
      desiredCam.x += rig.position.x * 0.65;
    } else {
      desiredCam.set(
        baseCamPos.x + pointer.x * 0.65,
        baseCamPos.y + pointer.y * 0.42 - scrollProgress * 0.85,
        baseCamPos.z - scrollProgress * 2.2,
      );
    }
    camera.position.lerp(desiredCam, 0.06);
    lookTarget.set(rig.position.x * 0.65, rig.position.y * 0.5, 0);
    camera.lookAt(lookTarget);

    renderer.render(scene, camera);
  };

  const dispose = () => {
    window.cancelAnimationFrame(rafId);
    themeObserver.disconnect();
    visObserver.disconnect();
    renderer.dispose();
  };

  if (reducedMotion) {
    renderFrame(startTime + 1800);
    if (fpsReadout) fpsReadout.textContent = "WEBGL2 · STATIC";
    return dispose;
  }

  const tick = (now) => {
    rafId = window.requestAnimationFrame(tick);
    if (!inView || document.visibilityState === "hidden") return;
    renderFrame(now);
  };
  rafId = window.requestAnimationFrame(tick);

  window.addEventListener("pagehide", dispose);
  return dispose;
}

// Kinetic number counter on scroll (for BigNumbersStrip / proof metrics)
export function initKineticReveals() {
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const revealEls = Array.from(document.querySelectorAll("[data-reveal]"));
  if (reducedMotion) {
    for (const el of revealEls) el.classList.add("is-revealed");
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          io.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 },
  );
  for (const el of revealEls) io.observe(el);
}
