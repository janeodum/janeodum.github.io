const root = document.querySelector("[data-campus]");

async function initializeCampus() {
  if (!root) return;
  const enter = root.querySelector("[data-world-enter]");
  const loading = root.querySelector("[data-world-loading]");
  try {
    const [THREE, { createCampusEffects }] = await Promise.all([import("./three/three.module.min.js"), import("./campus-effects.js")]);
    createCampus(THREE, root, createCampusEffects);
  } catch (error) {
    console.warn("The 3D campus could not start.", error);
    enter.hidden = true;
    root.querySelector("[data-world-tour]").hidden = true;
    loading.textContent = "3D is unavailable on this browser. Use the crew links below to explore my work.";
    root.querySelector(".campus-arrival-kicker").textContent = "WELCOME TO MY CAMPUS";
  }
}

initializeCampus();

function createCampus(T, root, createCampusEffects) {
  const $ = (selector) => root.querySelector(selector);
  const canvas = $("[data-world-canvas]");
  const viewport = $("[data-world-viewport]");
  const dialog = $("[data-world-dialog]");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const storeKey = "jane-odum-campus-v1";
  const base = root.dataset.base;
  const crew = [
    {
      id: "research",
      name: "NOVA",
      role: "The research companion",
      color: "#fb923c",
      x: -6,
      z: -2,
      destination: "Research lab",
      href: "research/",
      action: "Explore my research ↗",
      text: "Hi, I’m NOVA. I keep an eye on possible futures. Jane’s research uses generative and multimodal models to forecast time series, especially when data is sparse and uncertainty matters. Come see what we’re investigating.",
    },
    {
      id: "projects",
      name: "BOLT",
      role: "The resident builder",
      color: "#fdba74",
      x: 6,
      z: -2,
      destination: "Build studio",
      href: "projects/",
      action: "Discover the projects ↗",
      text: "BOLT here. This is where ideas become things people can use: EpiCast for community health workers, MyFixam for finding artisans, and more. We build for the real world, including limited compute and unreliable connectivity.",
    },
    {
      id: "publications",
      name: "ATLAS",
      role: "The keeper of knowledge",
      color: "#d8bf88",
      x: -6,
      z: 4,
      destination: "Paper archive",
      href: "publications/",
      action: "Read the papers ↗",
      text: "Welcome to the archive. I’m ATLAS. Every useful idea deserves a closer look. Explore Jane’s papers on probabilistic forecasting, diffusion models, and learning from multiple signals.",
    },
    {
      id: "about",
      name: "PIXEL",
      role: "Your campus guide",
      color: "#a3ad80",
      x: 6,
      z: 4,
      destination: "Jane’s corner",
      href: "#portfolio",
      action: "Get to know Jane ↓",
      text: "You found me! I’m PIXEL. Jane is an AI researcher with a completed Ph.D. in Computer Science from the University of Georgia. She builds practical AI for low-resource environments. Off campus? Think hiking, painting, dancing, and experimenting in the kitchen.",
    },
  ];
  const signalPositions = [
    [-3, 7],
    [3, 7],
    [-7, 1],
    [7, 1],
    [-3, -4],
    [3, -4],
    [0, -8],
    [0, 4],
  ];
  let progress = { met: [], signals: [] };
  let canSave = true;
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
    progress.met = crew.map((c) => c.id).filter((id) => saved?.met?.includes?.(id));
    progress.signals = signalPositions.map((_, i) => i).filter((i) => Array.isArray(saved?.signals) && saved.signals.includes(i));
  } catch {
    /* A blocked store or invalid JSON starts a fresh campus. */
  }

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new T.Scene();
  scene.background = new T.Color("#1c1917");
  scene.fog = new T.FogExp2("#1c1917", 0.008);
  const camera = new T.PerspectiveCamera(43, 1, 0.1, 160);
  const hemi = new T.HemisphereLight("#f5f1e9", "#45423e", 2.4);
  scene.add(hemi);
  const sun = new T.DirectionalLight("#fff8ee", 3);
  sun.position.set(-12, 24, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const rim = new T.DirectionalLight("#e9d8b8", 1.2);
  rim.position.set(10, 12, -15);
  scene.add(rim);

  const materials = new Map();
  function material(color, glow = false, transparent = false) {
    const key = `${color}-${glow}-${transparent}`;
    if (!materials.has(key))
      materials.set(
        key,
        new T.MeshStandardMaterial({
          color,
          roughness: 0.75,
          metalness: 0.12,
          ...(glow ? { emissive: color, emissiveIntensity: 0.65 } : {}),
          ...(transparent ? { transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide } : {}),
        })
      );
    return materials.get(key);
  }
  const shapes = {
    box: new T.BoxGeometry(1, 1, 1),
    sphere: new T.SphereGeometry(1, 18, 12),
    cylinder: new T.CylinderGeometry(1, 1, 1, 40),
    hex: new T.CylinderGeometry(1, 1, 1, 6),
    cone: new T.ConeGeometry(1, 1, 6),
    crystal: new T.OctahedronGeometry(1),
  };
  function mesh(parent, shape, color, pos, scale, glow = false, transparent = false) {
    const object = new T.Mesh(typeof shape === "string" ? shapes[shape] : shape, material(color, glow, transparent));
    object.position.set(...pos);
    object.scale.set(...scale);
    object.castShadow = !glow && !transparent;
    object.receiveShadow = !glow;
    parent.add(object);
    return object;
  }
  function ring(parent, radius, tube, color, x, y, z, flat = true, glow = true) {
    const object = mesh(parent, new T.TorusGeometry(radius, tube, 8, 64), color, [x, y, z], [1, 1, 1], glow);
    if (flat) object.rotation.x = Math.PI / 2;
    return object;
  }
  const island = new T.Group();
  scene.add(island);
  const palette = { clay: "#bb653d", orange: "#f97316", cream: "#e6d5b5", ink: "#292524", brass: "#b59456", olive: "#78815b", leaf: "#506047" };
  // A cut-away architectural model: uneven corners and a thick, bevelled earth base.
  const outline = new T.Shape();
  [
    [-10, -13],
    [6, -14],
    [13, -9],
    [15, 2],
    [11, 11],
    [2, 14],
    [-11, 12],
    [-15, 3],
    [-14, -7],
  ].forEach(([x, z], i) => (i ? outline.lineTo(x, -z) : outline.moveTo(x, -z)));
  outline.closePath();
  const landGeometry = new T.ExtrudeGeometry(outline, {
    depth: 1.1,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.35,
    bevelThickness: 0.28,
  });
  const land = mesh(island, landGeometry, "#57534e", [0, -1.2, 0], [1, 1, 1]);
  land.rotation.x = -Math.PI / 2;
  const lower = mesh(island, landGeometry, "#302d29", [0, -2, 0], [0.97, 0.97, 0.97]);
  lower.rotation.x = -Math.PI / 2;
  const obstacles = [{ x: 0, z: 0, r: 2.5 }];
  const rotators = [];
  function slab(parent, x, y, z, w, h, d, color) {
    return mesh(parent, "box", color, [x, y, z], [w, h, d]);
  }
  // Pale stone paths feel like a place to wander, rather than glowing spokes.
  function pathTo(x, z) {
    const length = Math.hypot(x, z),
      angle = Math.atan2(x, z);
    const path = slab(island, x / 2, 0.14, z / 2, 1.6, 0.12, length, "#a99a7f");
    path.rotation.y = angle;
    for (let i = 1.5; i < length; i += 1.4) {
      const joint = slab(island, Math.sin(angle) * i, 0.21, Math.cos(angle) * i, 1.55, 0.012, 0.035, "#74674f");
      joint.rotation.y = angle;
    }
  }
  [
    [-8, -6],
    [8, -6],
    [-8, 6],
    [8, 6],
    [0, 10],
    [0, -10],
  ].forEach((p) => pathTo(...p));
  function station(x, z, color) {
    const group = new T.Group();
    group.position.set(x, 0, z);
    island.add(group);
    slab(group, 0, 0.22, 0, 5.4, 0.35, 5.1, color);
    obstacles.push({ x, z, r: 2.45 });
    return group;
  }
  // Lettering belongs to the architecture, not another floating HUD panel.
  function sign(parent, text, x, y, z, width = 3, color = "#e6d5b5", ink = "#292524") {
    const textureCanvas = document.createElement("canvas");
    textureCanvas.width = 512;
    textureCanvas.height = 128;
    const ctx = textureCanvas.getContext("2d");
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = ink;
    ctx.font = "600 42px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 256, 68);
    const texture = new T.CanvasTexture(textureCanvas);
    texture.colorSpace = T.SRGBColorSpace;
    const panel = new T.Mesh(new T.PlaneGeometry(width, width / 4), new T.MeshStandardMaterial({ map: texture, roughness: 0.9 }));
    panel.position.set(x, y, z);
    parent.add(panel);
    return panel;
  }
  function plant(parent, x, z, size = 1) {
    mesh(parent, "cylinder", palette.clay, [x, 0.3 * size, z], [0.38 * size, 0.6 * size, 0.38 * size]);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4;
      const leaf = mesh(
        parent,
        "sphere",
        i % 2 ? palette.leaf : palette.olive,
        [x + Math.cos(a) * 0.28 * size, (0.8 + i * 0.12) * size, z + Math.sin(a) * 0.28 * size],
        [0.18 * size, 0.52 * size, 0.12 * size]
      );
      leaf.rotation.z = Math.cos(a) * 0.65;
      leaf.rotation.x = Math.sin(a) * 0.5;
    }
  }
  // Research: an ivory observatory with a copper roof, stairs, and a real instrument.
  const lab = station(-8, -6, "#7f775e");
  mesh(lab, "cylinder", palette.cream, [0, 1.1, 0], [1.85, 1.8, 1.85]);
  const roof = mesh(lab, new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), palette.clay, [0, 2, 0], [2, 1.9, 2]);
  mesh(lab, "box", palette.ink, [0, 1.2, 1.79], [0.9, 1.45, 0.15]);
  for (const x of [-1.25, 1.25]) slab(lab, x, 1.35, 1.4, 0.35, 0.7, 0.18, "#655e4e");
  for (let i = 0; i < 3; i++) slab(lab, 0, 0.18 + i * 0.16, 2.2 - i * 0.22, 1.4, 0.18, 0.5, palette.cream);
  const telescopePivot = new T.Group();
  telescopePivot.position.set(0.1, 3.25, 0.2);
  lab.add(telescopePivot);
  telescopePivot.rotation.z = -0.7;
  mesh(telescopePivot, "cylinder", palette.ink, [0, 0.3, 0], [0.27, 1.9, 0.27]);
  mesh(telescopePivot, "cylinder", palette.brass, [0, 1.3, 0], [0.4, 0.18, 0.4]);
  sign(lab, "01 / RESEARCH", 0, 2.35, 1.94, 2.35);
  plant(lab, -2, 1.7, 0.7);
  // Projects: an open-front fabrication shed with an orange sawtooth canopy.
  const workshop = station(8, -6, "#a46642");
  slab(workshop, 0, 1.5, -1.25, 4.5, 2.7, 0.35, palette.cream);
  for (const x of [-2.1, 2.1]) slab(workshop, x, 1.6, 0, 0.32, 2.8, 3.1, palette.ink);
  for (let i = 0; i < 4; i++) {
    const canopy = slab(workshop, -1.7 + i * 1.1, 3.25, 0, 1.2, 0.2, 3.9, i % 2 ? "#d77a37" : palette.orange);
    canopy.rotation.z = -0.12;
  }
  slab(workshop, 0, 1.05, 0.2, 3, 0.22, 1.2, palette.brass);
  for (const x of [-1.2, 1.2]) slab(workshop, x, 0.6, 0.2, 0.15, 1, 0.8, palette.ink);
  mesh(workshop, "box", palette.clay, [-0.7, 1.4, 0.2], [0.6, 0.5, 0.5]);
  mesh(workshop, "sphere", palette.olive, [0.7, 1.4, 0.2], [0.3, 0.3, 0.3]);
  for (let i = 0; i < 5; i++) slab(workshop, -1.5 + i * 0.65, 2, -1.02, 0.1, 0.6, 0.1, palette.ink);
  sign(workshop, "02 / BUILD", 0, 2.85, 1.97, 3.3, palette.orange);
  for (let i = 0; i < 3; i++) slab(workshop, 2.2, 0.5 + i * 0.4, 1.6, 0.8, 0.37, 0.8, i % 2 ? palette.cream : palette.clay);
  // Papers: a stepped terracotta archive, books visible through the open shelves.
  const archive = station(-8, 6, "#756957");
  slab(archive, 0, 1.7, 0, 3.8, 3, 2.3, palette.clay);
  slab(archive, -0.7, 3.5, -0.3, 2.4, 0.8, 1.8, palette.cream);
  slab(archive, 0.4, 2.1, 1.2, 2.5, 2.5, 0.12, palette.ink);
  for (let shelf = 0; shelf < 3; shelf++) {
    slab(archive, 0.4, 1 + shelf * 0.75, 1.4, 2.8, 0.13, 0.65, palette.brass);
    for (let b = 0; b < 6; b++) {
      const book = slab(
        archive,
        -0.7 + b * 0.42,
        1.32 + shelf * 0.75,
        1.35,
        0.25,
        0.45 + (b % 2) * 0.13,
        0.35,
        [palette.cream, palette.olive, "#c7773a"][b % 3]
      );
      if (b === 4) book.rotation.z = -0.15;
    }
  }
  sign(archive, "03 / PAPERS", 0, 3.12, 1.32, 2.9, palette.clay, palette.cream);
  for (let i = 0; i < 3; i++) slab(archive, -1.9, 0.25 + i * 0.22, 1.3 - i * 0.3, 0.8, 0.22, 1.4, palette.cream);
  // About Jane: an olive pergola, drawing desk, plants and a graduation cap.
  const garden = station(8, 6, "#7c7755");
  for (const x of [-1.8, 1.8]) for (const z of [-1.5, 1.5]) slab(garden, x, 1.65, z, 0.13, 3, 0.13, palette.cream);
  for (let i = 0; i < 7; i++) slab(garden, -1.9 + i * 0.63, 3.25, 0, 0.25, 0.16, 3.8, palette.cream);
  slab(garden, 0, 1.1, 0.1, 2.8, 0.18, 1.5, palette.clay);
  for (const x of [-1.1, 1.1]) slab(garden, x, 0.6, 0.1, 0.13, 1, 0.8, palette.ink);
  slab(garden, -0.45, 1.23, 0.3, 0.8, 0.04, 0.8, palette.cream);
  mesh(garden, "cylinder", palette.ink, [0.7, 1.35, 0], [0.3, 0.28, 0.3]);
  const cap = slab(garden, 0.7, 1.52, 0, 0.85, 0.08, 0.85, palette.ink);
  cap.rotation.y = 0.3;
  mesh(garden, "cylinder", palette.orange, [1, 1.28, 0.25], [0.02, 0.45, 0.02]);
  sign(garden, "04 / JANE", 0, 2.8, 1.6, 2.8, palette.cream);
  plant(garden, -1.4, -1, 1.1);
  plant(garden, 1.5, 1.3, 0.8);
  // A sculptural orange doorway anchors the garden. Its open centre frames the scene.
  const archGeo = new T.TorusGeometry(1.55, 0.33, 12, 40, Math.PI);
  const arch = mesh(island, archGeo, palette.orange, [0, 2.4, 0], [1, 1, 1]);
  for (const x of [-1.55, 1.55]) slab(island, x, 1.3, 0, 0.66, 2.25, 0.66, palette.orange);
  slab(island, 0, 0.32, 0, 4.3, 0.4, 2.7, "#786447");
  sign(island, "J / O", 0, 3.45, 0.4, 1.5, palette.orange, "#292524");
  const core = mesh(island, "crystal", palette.brass, [0, 1.9, 0], [0.42, 0.58, 0.42]);
  rotators.push({ object: core, axis: "y", speed: 0.35 });
  plant(island, -1.8, 1.2, 0.7);
  plant(island, 1.8, -1, 0.9);
  const coreLight = new T.PointLight("#fb923c", 5, 8, 2);
  coreLight.position.set(0, 2.2, 1);
  scene.add(coreLight);
  // The arrival is a small doormat rather than a glowing spaceship landing pad.
  slab(island, 0, 0.15, 8, 2.3, 0.08, 2.1, "#ae6c3d");
  for (let i = 0; i < 5; i++) slab(island, 0, 0.2, 7.25 + i * 0.35, 2.2, 0.02, 0.03, palette.cream);
  // Irregular planting beds and stones make the campus a lived-in landscape.
  for (const [x, z, s] of [
    [-11, -2, 1.2],
    [11, 0, 1],
    [-3, -10, 1.4],
    [4, -11, 1],
    [-10, 9, 0.9],
    [10, 10, 1],
    [-5, 10, 1.2],
    [4, 11, 1],
  ]) {
    const bed = mesh(island, "sphere", "#656e48", [x, 0.12, z], [1.2 * s, 0.2, 1.1 * s]);
    plant(island, x, z, s);
    for (let i = 0; i < 3; i++) mesh(island, "sphere", i % 2 ? "#8b805f" : "#b2a687", [x + (i - 1) * 0.65, 0.22, z + 0.7], [0.25, 0.17, 0.24]);
  }
  // One copper tree, offset behind the archive, gives the skyline a softer silhouette.
  for (const [x, z, s] of [
    [-11, 4, 1.2],
    [11, -8, 1],
    [1, -11, 0.85],
  ]) {
    const trunk = mesh(island, "cylinder", "#6a4a31", [x, 1.4 * s, z], [0.16 * s, 2.7 * s, 0.16 * s]);
    trunk.rotation.z = 0.08;
    for (const [dx, dy, dz] of [
      [0, 3, 0],
      [-0.65, 2.7, 0.3],
      [0.6, 3.4, 0],
      [0.3, 2.5, -0.6],
    ])
      mesh(island, "sphere", dy > 3 ? "#a4a26a" : "#75845a", [x + dx * s, dy * s, z + dz * s], [0.8 * s, 0.8 * s, 0.65 * s]);
  }
  for (const [x, z] of [
    [-4, 9],
    [3, 10],
    [-11, -5],
    [11, 4],
    [4, -9],
  ]) {
    slab(island, x, 0.55, z, 0.08, 1, 0.08, palette.ink);
    mesh(island, "sphere", "#f6c881", [x, 1.1, z], [0.15, 0.18, 0.15], true);
  }

  function robot(color, scale = 1, variant = 0) {
    const group = new T.Group();
    island.add(group);
    group.scale.setScalar(scale);
    const body = new T.Group();
    group.add(body);
    const head = new T.Group();
    body.add(head);
    const arms = [],
      legs = [],
      eyes = [];
    const dark = "#302a25",
      cream = "#eee0c4",
      metal = "#8b795d";
    const isBuilder = variant === 1,
      isArchivist = variant === 2,
      isGardener = variant === 3,
      isPlayer = variant === 4;
    // Different bodies and proportions, not recolours of a shared silhouette.
    if (isBuilder) {
      slab(body, 0, 1.1, 0, 1.25, 1.2, 0.85, "#e57c29");
      slab(body, 0, 1.18, 0.46, 0.7, 0.4, 0.08, dark);
      for (let i = 0; i < 3; i++) slab(body, -0.2 + i * 0.2, 1.18, 0.51, 0.08, 0.2, 0.03, "#edc587");
      for (const x of [-0.63, 0.63]) {
        const tread = mesh(body, "cylinder", dark, [x, 0.3, 0], [0.36, 0.3, 0.36]);
        tread.rotation.z = Math.PI / 2;
        const hub = mesh(body, "cylinder", metal, [x * 1.2, 0.3, 0], [0.16, 0.04, 0.16]);
        hub.rotation.z = Math.PI / 2;
      }
      head.position.y = 2;
      slab(head, 0, 0, 0, 1.3, 0.72, 0.8, cream);
      slab(head, 0, 0.44, 0, 1.5, 0.16, 1, "#e57c29");
    } else if (isArchivist) {
      mesh(body, "cylinder", "#99845d", [0, 1.15, 0], [0.4, 1.7, 0.4]);
      slab(body, 0, 1.1, 0.4, 0.45, 0.72, 0.1, dark);
      head.position.y = 2.35;
      mesh(head, "sphere", cream, [0, 0, 0], [0.67, 0.45, 0.45]);
      // A book satchel is visible even from behind.
      slab(body, 0, 1.3, -0.42, 0.72, 0.9, 0.25, "#765b3e");
      for (let i = 0; i < 3; i++) slab(body, -0.2 + i * 0.18, 1.45, -0.6, 0.13, 0.6, 0.15, i % 2 ? cream : "#ad6038");
    } else if (isGardener) {
      mesh(body, "sphere", "#7f8e62", [0, 1, 0], [0.6, 0.65, 0.45]);
      slab(body, 0, 1.12, 0.43, 0.52, 0.6, 0.05, cream);
      head.position.y = 1.85;
      mesh(head, "sphere", cream, [0, 0, 0], [0.6, 0.5, 0.45]);
      for (const x of [-0.23, 0.23]) {
        const ear = slab(head, x, 0.65, -0.05, 0.14, 0.5, 0.15, "#7f8e62");
        ear.rotation.z = x * -0.7;
      }
    } else if (isPlayer) {
      mesh(body, "sphere", cream, [0, 1, 0], [0.5, 0.63, 0.4]);
      slab(body, 0, 1.12, -0.42, 0.6, 0.65, 0.28, "#d36d2d");
      head.position.y = 1.9;
      mesh(head, "sphere", cream, [0, 0, 0], [0.65, 0.5, 0.46]);
      mesh(body, "cylinder", "#f97316", [0, 1.55, 0], [0.38, 0.16, 0.38]);
      const scarf = slab(body, 0.4, 1.35, -0.16, 0.22, 0.65, 0.08, "#f97316");
      scarf.rotation.z = -0.25;
    } else {
      mesh(body, "sphere", cream, [0, 1.15, 0], [0.47, 0.75, 0.4]);
      mesh(body, "cylinder", metal, [0, 1.7, 0], [0.2, 0.3, 0.2]);
      head.position.y = 2.25;
      mesh(head, "sphere", "#bc7950", [0, 0, 0], [0.68, 0.6, 0.56]);
      const lens = mesh(head, "cylinder", dark, [0, 0, 0.5], [0.42, 0.2, 0.42]);
      lens.rotation.x = Math.PI / 2;
      const iris = mesh(head, "cylinder", "#edb477", [0, 0, 0.62], [0.28, 0.06, 0.28], true);
      iris.rotation.x = Math.PI / 2;
      mesh(head, "sphere", dark, [0, 0, 0.67], [0.13, 0.2, 0.04]);
      mesh(head, "cylinder", metal, [0, 0.75, 0], [0.035, 0.4, 0.035]);
      mesh(head, "sphere", "#f97316", [0, 0.99, 0], [0.12, 0.12, 0.12]);
    }
    if (variant !== 0) {
      slab(head, 0, 0, 0.39, isBuilder ? 1.05 : 0.93, 0.34, 0.13, dark);
      for (const x of [-0.22, 0.22]) {
        const eye = mesh(head, "sphere", "#ffce8b", [x, 0, 0.48], [0.075, isGardener ? 0.08 : 0.12, 0.035], true);
        eyes.push({ mesh: eye, height: eye.scale.y });
        if (isArchivist) ring(head, 0.17, 0.035, metal, x, 0, 0.51, false, false);
      }
      slab(head, 0, -0.12, 0.49, 0.16, 0.025, 0.025, "#e9b77a");
    }
    for (const side of [-1, 1]) {
      const arm = new T.Group();
      arm.position.set(side * (isBuilder ? 0.76 : 0.57), 1.4, 0);
      body.add(arm);
      mesh(arm, "cylinder", metal, [0, -0.25, 0], [0.11, 0.5, 0.11]);
      mesh(arm, "sphere", isBuilder ? "#e57c29" : cream, [0, -0.55, 0], [0.17, 0.18, 0.17]);
      arms.push(arm);
      const leg = new T.Group();
      leg.position.set(side * 0.23, 0.55, 0);
      body.add(leg);
      if (!isBuilder) {
        mesh(leg, "cylinder", dark, [0, -0.16, 0], [0.13, 0.35, 0.13]);
        mesh(leg, "sphere", isPlayer ? "#d36d2d" : cream, [0, -0.37, 0.1], [0.23, 0.17, 0.31]);
      }
      legs.push(leg);
    }
    if (isBuilder) {
      // A spanner held upright by the workshop mechanic.
      slab(arms[1], 0, -0.2, 0.2, 0.12, 0.8, 0.1, metal);
      ring(arms[1], 0.16, 0.055, metal, 0, 0.25, 0.2, false, false);
    }
    if (isArchivist) {
      const book = slab(arms[0], 0, -0.45, 0.2, 0.45, 0.6, 0.23, "#a7603c");
      book.rotation.z = 0.2;
      slab(arms[0], 0, -0.45, 0.33, 0.35, 0.48, 0.025, cream);
    }
    if (isGardener) {
      mesh(arms[0], "cylinder", "#c28b4a", [-0.15, -0.55, 0.25], [0.22, 0.38, 0.22]);
      const spout = mesh(arms[0], "cylinder", "#c28b4a", [-0.43, -0.36, 0.25], [0.07, 0.45, 0.07]);
      spout.rotation.z = -0.8;
    }
    return { group, body, head, arms, legs, eyes };
  }
  const player = robot("#f97316", 1.05, 4);
  player.group.position.set(0, 0.2, 8);
  player.group.rotation.y = Math.PI;
  ring(player.group, 0.7, 0.025, "#fb923c", 0, 0.03, 0);
  const playerLabel = document.createElement("span");
  playerLabel.className = "campus-player-label";
  playerLabel.textContent = "YOU";
  playerLabel.setAttribute("aria-hidden", "true");
  $("[data-world-labels]").append(playerLabel);
  const npcObjects = [];
  for (const [index, npc] of crew.entries()) {
    const model = robot(npc.color, 1.18, index);
    model.group.position.set(npc.x, 0.2, npc.z);
    model.group.rotation.y = Math.atan2(-npc.x, 8 - npc.z);
    const label = document.createElement("button");
    label.type = "button";
    label.className = "campus-label";
    label.style.setProperty("--station", npc.color);
    label.innerHTML = `${npc.name}<span>${npc.destination}</span>`;
    label.setAttribute("aria-label", `Walk to ${npc.name} at ${npc.destination}`);
    label.addEventListener("click", () => visit(npc));
    $("[data-world-labels]").append(label);
    label.addEventListener("pointerenter", () => setHovered(npc.id));
    label.addEventListener("pointerleave", () => setHovered(null));
    label.addEventListener("focus", () => {
      focusedNpcId = npc.id;
      setHovered(npc.id);
    });
    label.addEventListener("blur", () => {
      focusedNpcId = null;
      setHovered(null);
    });
    label.dataset.robot = npc.id;
    const side = Math.sign(npc.x);
    const back = npc.z < 0;
    const patrol = back
      ? [
          [npc.x, npc.z],
          [side * 4, -4],
          [side * 3.5, -2],
          [side * 5, 0],
        ]
      : [
          [npc.x, npc.z],
          [side * 4, 5],
          [side * 3.5, 3],
          [side * 5, 2],
        ];
    npcObjects.push({
      ...npc,
      model,
      label,
      labelHeight: [4.2, 3.15, 3.6, 3.55][index],
      facing: model.group.rotation.y,
      patrol,
      waypoint: 1,
      dwell: index * 1.4,
      gait: 0,
      stride: 0,
    });
    ring(model.group, 0.72, 0.025, npc.color, 0, 0.025, 0);
  }
  const crystals = signalPositions.map(([x, z], index) => {
    const group = new T.Group();
    group.position.set(x, 0.95, z);
    island.add(group);
    mesh(group, "crystal", "#ef9d39", [0, 0, 0], [0.2, 0.3, 0.2], true);
    ring(group, 0.35, 0.015, "#997841", 0, -0.35, 0);
    return { group, index, x, z };
  });
  // Warm studio ground and a quiet horizon keep the miniature tied to the site's palette.
  const studioFloor = mesh(scene, new T.PlaneGeometry(240, 240), "#1c1917", [0, -2.8, 0], [1, 1, 1]);
  studioFloor.rotation.x = -Math.PI / 2;
  studioFloor.receiveShadow = true;

  const effects = createCampusEffects(T, scene, island);
  const keys = new Set();
  const joystick = { x: 0, y: 0 };
  let playing = false,
    paused = reducedMotion.matches,
    inView = true,
    contextLost = false;
  let target = null,
    pendingNpc = null,
    nearby = null,
    jumpVelocity = 0,
    jumpHeight = 0;
  let yaw = 0.12,
    pitch = 0.69,
    distance = 40,
    zoom = 1,
    time = 0,
    last = performance.now(),
    moving = false;
  let renderYaw = yaw,
    renderPitch = pitch,
    renderZoom = zoom,
    walkBlend = 0;
  let hoveredNpcId = null,
    focusedNpcId = null,
    pointerInside = false,
    hoverClock = 0;
  let tour = null,
    conversationNpc = null,
    celebration = 0,
    cameraCut = false;
  const tourShots = [
    {
      id: "research",
      title: "NOVA looks ahead.",
      text: "Generative AI, forecasting, and a telescope trained on what comes next.",
      x: -6.4,
      z: -3.3,
      yaw: -0.48,
    },
    {
      id: "projects",
      title: "BOLT makes it work.",
      text: "From an idea to something useful. This is where Jane’s projects take shape.",
      x: 6.4,
      z: -3.3,
      yaw: 0.48,
    },
    {
      id: "publications",
      title: "ATLAS connects the ideas.",
      text: "Papers, experiments, and the questions behind them. There is always more to discover.",
      x: -6.3,
      z: 4.4,
      yaw: -0.48,
    },
    {
      id: "about",
      title: "PIXEL keeps things growing.",
      text: "Meet the person behind the research: Jane, AI researcher and Computer Science Ph.D. graduate.",
      x: 6.3,
      z: 4.4,
      yaw: 0.48,
    },
    {
      id: null,
      title: "Now it’s your campus.",
      text: "Meet all four robots and gather eight signals. Watch the campus come online as you explore.",
      x: 0,
      z: 1,
      yaw: 0.12,
    },
  ];
  const mouseLook = new T.Vector2();
  const screenPointer = new T.Vector2();
  function setHovered(id) {
    hoveredNpcId = id;
    npcObjects.forEach((n) => n.label.classList.toggle("is-hovered", n.id === id));
    canvas.style.cursor = id ? "pointer" : "grab";
  }
  function dampAngle(current, goal, dt, speed = 9) {
    const delta = Math.atan2(Math.sin(goal - current), Math.cos(goal - current));
    return current + delta * (1 - Math.exp(-dt * speed));
  }
  let toastUntil = 0;
  const lookAt = new T.Vector3(0, 0.5, 2);
  let route = [];
  const raycaster = new T.Raycaster(),
    pointer = new T.Vector2(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), -0.2),
    hit = new T.Vector3();
  function save() {
    try {
      localStorage.setItem(storeKey, JSON.stringify(progress));
      canSave = true;
    } catch {
      canSave = false;
    }
    $("[data-world-storage]").textContent = canSave
      ? "Exploration progress is saved in this browser."
      : "Browser storage is unavailable. Progress lasts for this visit.";
  }
  function updateProgress() {
    $("[data-world-connections]").textContent = progress.met.length;
    $("[data-world-signals]").textContent = progress.signals.length;
    npcObjects.forEach((n) => n.label.classList.toggle("is-met", progress.met.includes(n.id)));
    crystals.forEach((c) => {
      c.group.visible = !progress.signals.includes(c.index);
    });
    const connected = progress.met.length + progress.signals.length;
    $("[data-world-energy]").value = connected;
    $("[data-world-energy]").textContent = `${connected} of 12 connections`;
    $("[data-world-mission-detail]").textContent =
      connected === 12 ? "Campus online · welcome to the crew" : `${12 - connected} discoveries to bring it online`;
    root.classList.toggle("is-connected", connected === 12);
    save();
  }
  function toast(message, duration = 3500) {
    $("[data-world-toast]").textContent = message;
    $("[data-world-toast]").hidden = false;
    toastUntil = performance.now() + duration;
  }
  function checkComplete() {
    if (progress.met.length === crew.length && progress.signals.length === crystals.length) {
      celebration = 7;
      effects.burst(new T.Vector3(0, 3, 0), "#ffc875");
      toast("Campus connected. All four robots met, all eight signals found. Welcome to the crew!", 8000);
    }
  }
  function start() {
    playing = true;
    zoom = viewport.clientWidth < 650 ? 0.94 : 0.82;
    root.classList.add("is-playing");
    $("[data-world-arrival]").hidden = true;
    $("[data-world-touch]").hidden = false;
    $("[data-world-tools]").hidden = false;
    $("[data-world-reset]").hidden = false;
    $("[data-world-storage]").hidden = false;
    canvas.focus({ preventScroll: true });
  }
  $("[data-world-enter]").addEventListener("click", () => {
    stopTour(false);
    start();
    toast("You’re the robot in the orange scarf. Meet the crew to connect the campus.");
  });
  function showTourShot() {
    const shot = tourShots[tour.index];
    tour.elapsed = 0;
    cameraCut = paused || reducedMotion.matches;
    $("[data-world-tour-step]").textContent = `${String(tour.index + 1).padStart(2, "0")} / 05`;
    $("[data-world-tour-title]").textContent = shot.title;
    $("[data-world-tour-text]").textContent = shot.text;
    $("[data-world-tour-next]").textContent = tour.index === 4 ? "Explore freely →" : "Next stop →";
    root.dataset.tourStation = shot.id || "overview";
    if (shot.id) effects.activateStation(shot.id);
  }
  function startTour() {
    if (contextLost) return;
    if (dialog.open) dialog.close();
    conversationNpc = null;
    const wasPlaying = playing;
    if (!playing) start();
    if (paused && !reducedMotion.matches) {
      paused = false;
      updatePause();
    }
    clearInput();
    route = [];
    target = pendingNpc = nearby = null;
    effects.clearDestination();
    tour = { index: 0, elapsed: 0, wasPlaying, yaw, pitch, zoom };
    root.classList.add("is-touring");
    $("[data-world-tour-card]").hidden = false;
    $("[data-world-tour-toggle]").setAttribute("aria-pressed", "true");
    $("[data-world-tour-toggle]").setAttribute("aria-label", "Stop guided tour");
    showTourShot();
    $("[data-world-tour-next]").focus({ preventScroll: true });
  }
  function stopTour(restoreCamera = true) {
    if (!tour) return;
    if (restoreCamera) {
      yaw = tour.yaw;
      pitch = tour.pitch;
      zoom = tour.zoom;
    }
    tour = null;
    cameraCut = paused || reducedMotion.matches;
    root.classList.remove("is-touring");
    delete root.dataset.tourStation;
    $("[data-world-tour-card]").hidden = true;
    $("[data-world-tour-toggle]").setAttribute("aria-pressed", "false");
    $("[data-world-tour-toggle]").setAttribute("aria-label", "Take the guided tour");
    canvas.focus({ preventScroll: true });
  }
  function nextTourShot() {
    if (!tour) return;
    if (tour.index === tourShots.length - 1) {
      stopTour();
      return;
    }
    tour.index++;
    showTourShot();
  }
  $("[data-world-tour]").addEventListener("click", startTour);
  $("[data-world-tour-toggle]").addEventListener("click", () => (tour ? stopTour() : startTour()));
  $("[data-world-tour-next]").addEventListener("click", nextTourShot);
  $("[data-world-tour-stop]").addEventListener("click", () => stopTour());
  root.addEventListener("keydown", (event) => {
    if (!tour) return;
    if (event.code === "Escape") {
      event.preventDefault();
      stopTour();
    } else if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
      event.preventDefault();
      stopTour();
      keys.add(event.code);
    }
  });
  function positionConversation() {
    const rect = viewport.getBoundingClientRect();
    const narrow = rect.width < 650;
    const height = Math.min(rect.height * (narrow ? 0.48 : 0.84), innerHeight - 32);
    dialog.style.right = `${Math.max(16, innerWidth - rect.right + 20)}px`;
    dialog.style.bottom = `${Math.min(Math.max(16, innerHeight - rect.bottom + 20), innerHeight - height - 16)}px`;
    dialog.style.maxWidth = `${Math.min(rect.width, innerWidth) - 40}px`;
    dialog.style.maxHeight = `${height}px`;
    dialog.style.setProperty("--conversation-height", `${height}px`);
  }
  window.addEventListener(
    "scroll",
    () => {
      if (dialog.open) positionConversation();
    },
    { passive: true }
  );
  function openConversation(npc) {
    stopTour();
    npc = npcObjects.find((n) => n.id === npc.id);
    conversationNpc = npc;
    root.classList.add("is-conversing");
    keys.clear();
    joystick.x = joystick.y = 0;
    route = [];
    target = null;
    pendingNpc = null;
    effects.clearDestination();
    effects.activateStation(npc.id);
    const fresh = !progress.met.includes(npc.id);
    if (fresh) {
      progress.met.push(npc.id);
      updateProgress();
      if (!reducedMotion.matches) effects.burst(new T.Vector3(npc.x, 1.2, npc.z), npc.color);
    }
    $("[data-world-role]").textContent = npc.role;
    $("[data-world-name]").textContent = npc.name;
    $("[data-world-dialog-text]").textContent = npc.text;
    $("[data-world-dialog-link]").textContent = npc.action;
    $("[data-world-dialog-link]").href = npc.href.startsWith("#") ? npc.href : base + npc.href;
    dialog.style.setProperty("--robot-color", npc.color);
    positionConversation();
    const scrollPosition = { left: scrollX, top: scrollY, behavior: "instant" };
    dialog.showModal();
    $(".campus-dialog-content").scrollTop = 0;
    $("[data-world-close]").focus({ preventScroll: true });
    window.scrollTo(scrollPosition);
  }
  const closeConversation = () => {
    dialog.close();
    canvas.focus({ preventScroll: true });
  };
  $("[data-world-close]").addEventListener("click", closeConversation);
  $("[data-world-continue]").addEventListener("click", closeConversation);
  $("[data-world-dialog-link]").addEventListener("click", async (event) => {
    dialog.close();
    if (event.currentTarget.getAttribute("href") === "#portfolio" && document.fullscreenElement === viewport) {
      event.preventDefault();
      await document.exitFullscreen();
      location.hash = "portfolio";
      document.getElementById("portfolio").focus({ preventScroll: true });
    }
  });
  dialog.addEventListener("close", () => {
    keys.clear();
    conversationNpc = null;
    root.classList.remove("is-conversing");
    checkComplete();
  });
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeConversation();
    }
  });

  function walkable(x, z) {
    return Math.hypot(x, z) < 13 && obstacles.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + 0.35);
  }
  // Grid search routes visitors around buildings and the central sculpture.
  function navigate(x, z) {
    const goal = { x: Math.round(x), z: Math.round(z) },
      start = { x: Math.round(player.group.position.x), z: Math.round(player.group.position.z) };
    const key = (p) => `${p.x},${p.z}`;
    const queue = [start],
      seen = new Set([key(start)]),
      parents = new Map();
    let found = null;
    for (let i = 0; i < queue.length && i < 850; i++) {
      const p = queue[i];
      if (Math.hypot(p.x - goal.x, p.z - goal.z) < 1.1) {
        found = p;
        break;
      }
      for (const [dx, dz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const n = { x: p.x + dx, z: p.z + dz },
          k = key(n);
        if (!seen.has(k) && walkable(n.x, n.z)) {
          seen.add(k);
          parents.set(k, p);
          queue.push(n);
        }
      }
    }
    if (!found) {
      effects.clearDestination();
      toast("Try a spot on one of the open paths.");
      return false;
    }
    route = [];
    while (key(found) !== key(start)) {
      route.unshift(found);
      found = parents.get(key(found));
    }
    if (walkable(x, z)) route.push({ x, z });
    target = route.shift() || null;
    effects.setDestination(new T.Vector3(x, 0.24, z));
    return true;
  }
  function visit(npc) {
    stopTour();
    npc = npcObjects.find((n) => n.id === npc.id);
    if (!playing) start();
    if (paused) {
      paused = false;
      updatePause();
    }
    if (Math.hypot(player.group.position.x - npc.x, player.group.position.z - npc.z) < 2.4) {
      openConversation(npc);
      return;
    }
    pendingNpc = npc;
    if (!navigate(npc.x, npc.z + 1.2)) pendingNpc = null;
    else toast(`On the way to ${npc.name}.`);
    canvas.focus({ preventScroll: true });
  }
  root.querySelectorAll("[data-destination]").forEach((link) =>
    link.addEventListener("click", (event) => {
      if (contextLost || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      visit(crew.find((n) => n.id === link.dataset.destination));
      viewport.scrollIntoView({ block: "center", behavior: reducedMotion.matches ? "instant" : "smooth" });
    })
  );
  $("[data-world-interact]").addEventListener("click", () => {
    if (nearby) openConversation(nearby);
  });
  function jump() {
    if (tour) stopTour();
    if (playing && !paused && !dialog.open && jumpHeight === 0) jumpVelocity = 5;
  }
  $("[data-world-jump]").addEventListener("click", jump);
  canvas.addEventListener("keydown", (event) => {
    if (!playing || dialog.open) return;
    if (event.code === "Escape" && tour) {
      event.preventDefault();
      stopTour();
      return;
    }
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyE"].includes(event.code)) {
      event.preventDefault();
      if (tour) stopTour();
      keys.add(event.code);
      if (event.code === "Space" && !event.repeat) jump();
      if (event.code === "KeyE" && !event.repeat && nearby) openConversation(nearby);
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  const clearInput = () => {
    keys.clear();
    joystick.x = joystick.y = 0;
    $("[data-world-stick]").style.transform = "";
  };
  canvas.addEventListener("blur", () => keys.clear());
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInput();
    last = performance.now();
  });
  const fullscreenButton = $("[data-world-fullscreen]");
  fullscreenButton.hidden = typeof viewport.requestFullscreen !== "function";
  fullscreenButton.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === viewport) await document.exitFullscreen();
      else await viewport.requestFullscreen();
    } catch {
      toast("Fullscreen is unavailable in this browser. You can still explore here.");
    }
  });
  document.addEventListener("fullscreenchange", () => {
    const expanded = document.fullscreenElement === viewport;
    fullscreenButton.setAttribute("aria-label", expanded ? "Exit fullscreen" : "Enter fullscreen");
    fullscreenButton.setAttribute("aria-pressed", String(expanded));
    fullscreenButton.title = expanded ? "Exit fullscreen" : "Expand world";
    canvas.focus({ preventScroll: true });
  });
  // Orbit controls with a little inertia; no scroll hijacking on the page.
  let drag = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (!playing || dialog.open || event.button !== 0) return;
    stopTour();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
  });
  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    screenPointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, (-(event.clientY - rect.top) / rect.height) * 2 + 1);
    pointerInside = event.pointerType !== "touch";
    mouseLook.set(screenPointer.x, screenPointer.y);
    if (!drag || drag.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) drag.moved = true;
    if (drag.moved) {
      yaw -= (event.clientX - drag.x) * 0.006;
      pitch = T.MathUtils.clamp(pitch + (event.clientY - drag.y) * 0.003, 0.4, 1.1);
      cameraCut = paused;
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener("pointerup", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (!drag.moved && !paused) {
      const rect = canvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, (-(event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const npcHits = raycaster.intersectObjects(
        npcObjects.map((n) => n.model.group),
        true
      );
      if (npcHits.length) {
        let object = npcHits[0].object;
        while (object.parent && !npcObjects.some((n) => n.model.group === object)) object = object.parent;
        const npc = npcObjects.find((n) => n.model.group === object);
        if (npc) visit(npc);
      } else if (raycaster.ray.intersectPlane(ground, hit)) {
        pendingNpc = null;
        navigate(hit.x, hit.z);
      }
    }
    drag = null;
  });
  canvas.addEventListener("pointerleave", () => {
    pointerInside = false;
    mouseLook.set(0, 0);
    setHovered(null);
  });
  canvas.addEventListener("pointercancel", () => {
    drag = null;
  });
  const joystickEl = $("[data-world-joystick]");
  let joystickPointer = null;
  function moveStick(event) {
    const r = joystickEl.getBoundingClientRect(),
      dx = event.clientX - r.left - r.width / 2,
      dy = event.clientY - r.top - r.height / 2,
      length = Math.hypot(dx, dy),
      scale = Math.min(1, 28 / Math.max(length, 1));
    joystick.x = (dx * scale) / 28;
    joystick.y = (dy * scale) / 28;
    $("[data-world-stick]").style.transform = `translate(${dx * scale}px,${dy * scale}px)`;
  }
  joystickEl.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    stopTour();
    joystickPointer = event.pointerId;
    joystickEl.setPointerCapture(event.pointerId);
    moveStick(event);
  });
  joystickEl.addEventListener("pointermove", (event) => {
    if (event.pointerId === joystickPointer) moveStick(event);
  });
  const releaseStick = () => {
    joystickPointer = null;
    joystick.x = joystick.y = 0;
    $("[data-world-stick]").style.transform = "";
  };
  joystickEl.addEventListener("pointerup", releaseStick);
  joystickEl.addEventListener("pointercancel", releaseStick);
  joystickEl.addEventListener("lostpointercapture", releaseStick);
  root.querySelectorAll("[data-world-zoom]").forEach((button) =>
    button.addEventListener("click", () => {
      stopTour();
      zoom = T.MathUtils.clamp(zoom * (button.dataset.worldZoom === "in" ? 0.85 : 1.18), 0.48, 1.4);
      cameraCut = paused;
    })
  );
  function home() {
    stopTour(false);
    player.group.position.set(0, 0.2, 8);
    jumpHeight = jumpVelocity = 0;
    route = [];
    target = pendingNpc = null;
    nearby = null;
    effects.clearDestination();
    zoom = 1;
    yaw = 0.12;
    pitch = 0.69;
    cameraCut = paused;
    clearInput();
  }
  $("[data-world-home]").addEventListener("click", home);
  function updatePause() {
    if (paused) {
      yaw = renderYaw;
      pitch = renderPitch;
      zoom = renderZoom;
    }
    const button = $("[data-world-pause]");
    button.setAttribute("aria-pressed", String(paused));
    button.setAttribute("aria-label", paused ? "Resume world animation" : "Pause world animation");
    button.title = paused ? "Resume world" : "Pause world";
    button.textContent = paused ? "▷" : "Ⅱ";
    clearInput();
  }
  $("[data-world-pause]").addEventListener("click", () => {
    paused = !paused;
    updatePause();
  });
  $("[data-world-reset]").addEventListener("click", () => {
    progress = { met: [], signals: [] };
    updateProgress();
    home();
    toast("A new adventure. The crew is ready to meet you again.");
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== storeKey) return;
    try {
      const saved = JSON.parse(event.newValue);
      progress.met = crew.map((n) => n.id).filter((id) => Array.isArray(saved?.met) && saved.met.includes(id));
      progress.signals = signalPositions.map((_, i) => i).filter((i) => Array.isArray(saved?.signals) && saved.signals.includes(i));
      updateProgress();
    } catch {
      /* Ignore malformed cross-tab updates. */
    }
  });
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    stopTour(false);
    clearInput();
    $("[data-world-arrival]").hidden = false;
    $("[data-world-enter]").hidden = true;
    $("[data-world-tour]").hidden = true;
    $("[data-world-loading]").textContent = "The 3D view was interrupted. Reload to return, or use the destination links below.";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    $("[data-world-arrival]").hidden = playing;
    $("[data-world-enter]").hidden = false;
    $("[data-world-tour]").hidden = false;
    last = performance.now();
  });
  const observer = new IntersectionObserver((entries) => {
    inView = entries[0].isIntersecting;
    if (!inView) clearInput();
    last = performance.now();
  });
  observer.observe(viewport);
  function resize() {
    const width = viewport.clientWidth,
      height = viewport.clientHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    distance = Math.max(35, 32 / camera.aspect);
    if (dialog.open) positionConversation();
  }
  new ResizeObserver(resize).observe(viewport);
  resize();
  const projected = new T.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.045);
    last = now;
    if (!inView || document.hidden || contextLost) return;
    const animate = !paused;
    const decorate = animate && !reducedMotion.matches;
    if (animate) time += dt;
    if (tour && decorate) {
      tour.elapsed += dt;
      if (tour.elapsed > 9 && tour.index < tourShots.length - 1) nextTourShot();
    }
    moving = false;
    if (playing && animate && !dialog.open && !tour) {
      let horizontal = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) + joystick.x;
      let vertical = (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) + joystick.y;
      let dx = 0,
        dz = 0;
      if (Math.hypot(horizontal, vertical) > 0.1) {
        route = [];
        target = pendingNpc = null;
        effects.clearDestination();
        dx = Math.cos(yaw) * horizontal + Math.sin(yaw) * vertical;
        dz = -Math.sin(yaw) * horizontal + Math.cos(yaw) * vertical;
      } else if (target) {
        dx = target.x - player.group.position.x;
        dz = target.z - player.group.position.z;
        if (Math.hypot(dx, dz) < 0.18) {
          target = route.shift() || null;
          if (!target) effects.clearDestination();
          dx = dz = 0;
        }
      }
      const length = Math.hypot(dx, dz);
      if (length > 0.01) {
        const speed = target ? Math.min(length, 4.7 * dt) : Math.min(length, 1) * 4.7 * dt;
        dx = (dx / length) * speed;
        dz = (dz / length) * speed;
        const p = player.group.position,
          oldX = p.x,
          oldZ = p.z;
        if (walkable(p.x + dx, p.z)) p.x += dx;
        if (walkable(p.x, p.z + dz)) p.z += dz;
        moving = Math.hypot(p.x - oldX, p.z - oldZ) > 0.001;
        if (moving)
          player.group.rotation.y = reducedMotion.matches ? Math.atan2(dx, dz) : dampAngle(player.group.rotation.y, Math.atan2(dx, dz), dt, 14);
      }
      if (jumpVelocity !== 0 || jumpHeight > 0) {
        jumpVelocity -= 12 * dt;
        jumpHeight = Math.max(0, jumpHeight + jumpVelocity * dt);
        if (jumpHeight === 0) jumpVelocity = 0;
      }
      player.group.position.y = 0.2 + jumpHeight;
      for (const crystal of crystals) {
        if (
          !progress.signals.includes(crystal.index) &&
          Math.hypot(player.group.position.x - crystal.x, player.group.position.z - crystal.z) < 0.75
        ) {
          progress.signals.push(crystal.index);
          if (!reducedMotion.matches) effects.burst(crystal.group.position.clone());
          updateProgress();
          toast(`Signal collected · ${progress.signals.length} of 8`);
          checkComplete();
        }
      }
      nearby = npcObjects.find((n) => Math.hypot(n.x - player.group.position.x, n.z - player.group.position.z) < 2.4) || null;
      if (pendingNpc && nearby?.id === pendingNpc.id) openConversation(pendingNpc);
    }
    $("[data-world-interact]").hidden = !playing || !nearby || dialog.open || paused || !!tour;
    if (nearby) $("[data-world-interact] span").textContent = nearby.name;
    if (animate) {
      walkBlend = T.MathUtils.lerp(walkBlend, moving ? 1 : 0, 1 - Math.exp(-dt * 12));
      player.arms.forEach((limb, i) => {
        limb.rotation.x = Math.sin(time * 12 + i * Math.PI) * 0.65 * walkBlend;
      });
      player.legs.forEach((limb, i) => {
        limb.rotation.x = Math.sin(time * 12 - i * Math.PI) * 0.65 * walkBlend;
      });
      player.body.position.y = Math.abs(Math.sin(time * 12)) * 0.07 * walkBlend + (decorate ? Math.sin(time * 2) * 0.025 * (1 - walkBlend) : 0);
      player.body.rotation.x = walkBlend * 0.09;
      for (const [i, npc] of npcObjects.entries()) {
        const onTour = tour && tourShots[tour.index].id === npc.id;
        const speaking = conversationNpc?.id === npc.id;
        const playerClose = playing && !tour && Math.hypot(npc.x - player.group.position.x, npc.z - player.group.position.z) < 3.3;
        const attention = playerClose || hoveredNpcId === npc.id || pendingNpc?.id === npc.id || speaking || onTour;
        let walking = false;
        let facing = npc.facing;
        if (decorate && !attention) {
          if (npc.dwell > 0) npc.dwell -= dt;
          else {
            const [px, pz] = npc.patrol[npc.waypoint];
            const dx = px - npc.x,
              dz = pz - npc.z,
              length = Math.hypot(dx, dz);
            if (length < 0.08) {
              npc.waypoint = (npc.waypoint + 1) % npc.patrol.length;
              npc.dwell = 2.4 + i * 0.5;
            } else {
              const step = Math.min(length, dt * (npc.id === "projects" ? 1.05 : 0.8));
              const x = npc.x + (dx / length) * step,
                z = npc.z + (dz / length) * step;
              if (walkable(x, z)) {
                npc.x = x;
                npc.z = z;
                npc.model.group.position.set(x, 0.2, z);
                npc.facing = facing = Math.atan2(dx, dz);
                walking = true;
                npc.gait += step * 8;
              } else npc.waypoint = (npc.waypoint + 1) % npc.patrol.length;
            }
          }
        }
        if (attention) {
          facing =
            speaking || onTour || !playing
              ? Math.atan2(camera.position.x - npc.x, camera.position.z - npc.z)
              : Math.atan2(player.group.position.x - npc.x, player.group.position.z - npc.z);
        }
        npc.label.dataset.activity = attention ? "greeting" : walking ? "walking" : "working";
        npc.stride = T.MathUtils.lerp(npc.stride, walking ? 1 : 0, 1 - Math.exp(-dt * 10));
        npc.model.group.rotation.y = dampAngle(npc.model.group.rotation.y, facing, dt, 3);
        npc.label.classList.toggle("is-nearby", nearby?.id === npc.id);
        if (decorate) {
          npc.model.body.position.y = Math.sin(time * 1.7 + i) * 0.035 + Math.abs(Math.sin(npc.gait)) * 0.08 * npc.stride;
          npc.model.body.rotation.z = Math.sin(npc.gait) * 0.035 * npc.stride;
          npc.model.legs.forEach((leg, side) => (leg.rotation.x = Math.sin(npc.gait + side * Math.PI) * 0.6 * npc.stride));
          npc.model.head.rotation.y = attention ? 0 : Math.sin(time * 0.6 + i) * 0.24;
          npc.model.head.rotation.x = npc.id === "publications" && !attention ? 0.2 + Math.sin(time) * 0.08 : Math.sin(time * 0.8 + i) * 0.06;
          // Wave when noticed, otherwise work on each character's own task.
          const wave = attention ? 2.25 + Math.sin(time * 7) * 0.35 : Math.sin(time * 1.3 + i) * 0.15 - 0.1;
          npc.model.arms[1].rotation.z = T.MathUtils.lerp(npc.model.arms[1].rotation.z, wave, 1 - Math.exp(-dt * 8));
          npc.model.arms[1].rotation.x = T.MathUtils.lerp(
            npc.model.arms[1].rotation.x,
            walking ? Math.sin(npc.gait + Math.PI) * 0.65 : !attention && npc.id === "projects" ? -0.65 + Math.sin(time * 3) * 0.45 : 0,
            1 - Math.exp(-dt * 8)
          );
          npc.model.arms[0].rotation.z = npc.id === "about" ? -0.35 + Math.sin(time * 1.2) * 0.25 : 0;
          npc.model.arms[0].rotation.x = npc.id === "publications" ? -0.55 : Math.sin(npc.gait) * 0.65 * npc.stride;
          const blinkPhase = (time + i * 0.8) % 4.7;
          const blink = blinkPhase < 0.18 ? Math.max(0.12, Math.abs(blinkPhase - 0.09) / 0.09) : 1;
          npc.model.eyes.forEach((eye) => {
            eye.mesh.scale.y = eye.height * blink;
          });
        }
      }
      if (decorate) {
        for (const r of rotators) r.object.rotation[r.axis] += dt * r.speed;
        crystals.forEach((c) => {
          c.group.rotation.y = time * 0.9;
          c.group.position.y = 0.95 + Math.sin(time * 2 + c.index) * 0.12;
        });
        core.rotation.z = Math.sin(time * 0.7) * 0.08;
        telescopePivot.rotation.y = Math.sin(time * 0.36) * 0.65;
        telescopePivot.rotation.z = -0.7 + Math.sin(time * 0.6) * 0.18;
        celebration = Math.max(0, celebration - dt);
        const coreScale = 1 + (progress.met.length + progress.signals.length) * 0.012 + (celebration > 0 ? Math.sin(time * 5) * 0.1 : 0);
        core.scale.set(0.42 * coreScale, 0.58 * coreScale, 0.42 * coreScale);
      }
    }
    effects.update(dt, time, {
      animate,
      reducedMotion: reducedMotion.matches,
      activeStation: conversationNpc?.id || (tour && tourShots[tour.index].id) || hoveredNpcId || nearby?.id || null,
      connectedStations: progress.met,
      energy: (progress.met.length + progress.signals.length) / 12,
    });
    const follow = playing ? 0.52 : 0;
    const desiredLook = new T.Vector3(player.group.position.x * follow, 0.7, playing ? player.group.position.z * follow : 1);
    const shot = tour && tourShots[tour.index];
    const closeup = !!conversationNpc || !!shot?.id;
    const mobile = viewport.clientWidth < 650;
    const drift = decorate && !playing ? Math.sin(time * 0.15) * 0.2 : 0;
    const parallax = decorate && !drag ? mouseLook.x * (playing ? 0.025 : 0.055) : 0;
    let yawGoal = yaw + drift + parallax;
    let pitchGoal = pitch + (decorate && !drag ? mouseLook.y * 0.025 : 0);
    let zoomGoal = zoom;
    if (shot) {
      desiredLook.set(shot.x, mobile ? 0.4 : 1.2, shot.z);
      yawGoal = shot.yaw + (decorate ? Math.sin(tour.elapsed * 0.18) * 0.18 : 0);
      pitchGoal = shot.id ? 0.48 : 0.65;
      zoomGoal = shot.id ? (mobile ? 24 : 21) / distance : 0.94;
    } else if (conversationNpc) {
      desiredLook.set(conversationNpc.x + (mobile ? 0 : 1.6), mobile ? 0.1 : 1, conversationNpc.z);
      yawGoal = conversationNpc.x < 0 ? -0.3 : 0.3;
      pitchGoal = 0.46;
      zoomGoal = (mobile ? 24 : 18) / distance;
    }
    if (!paused || (reducedMotion.matches && tour) || cameraCut) {
      if (reducedMotion.matches || cameraCut) {
        lookAt.copy(desiredLook);
        renderYaw = yawGoal;
        renderPitch = pitchGoal;
        renderZoom = zoomGoal;
      } else {
        const ease = closeup || tour ? 2.3 : 4;
        lookAt.lerp(desiredLook, 1 - Math.exp(-dt * ease));
        renderYaw = dampAngle(renderYaw, yawGoal, dt, ease);
        renderPitch = T.MathUtils.lerp(renderPitch, pitchGoal, 1 - Math.exp(-dt * ease));
        renderZoom = T.MathUtils.lerp(renderZoom, zoomGoal, 1 - Math.exp(-dt * ease));
      }
      cameraCut = false;
      const field = 43 + (decorate && moving ? 1.8 : 0);
      if (Math.abs(field - camera.fov) > 0.005) {
        camera.fov = T.MathUtils.lerp(camera.fov, field, 1 - Math.exp(-dt * 4));
        camera.updateProjectionMatrix();
      }
    }
    const d = distance * renderZoom;
    camera.position.set(
      lookAt.x + Math.sin(renderYaw) * Math.cos(renderPitch) * d,
      lookAt.y + Math.sin(renderPitch) * d,
      lookAt.z + Math.cos(renderYaw) * Math.cos(renderPitch) * d
    );
    camera.lookAt(lookAt);
    hoverClock += dt;
    if (pointerInside && !drag && !focusedNpcId && hoverClock > 0.08 && !dialog.open && !tour) {
      hoverClock = 0;
      raycaster.setFromCamera(screenPointer, camera);
      const hits = raycaster.intersectObjects(
        npcObjects.map((n) => n.model.group),
        true
      );
      let object = hits[0]?.object;
      while (object && object.parent && !npcObjects.some((n) => n.model.group === object)) object = object.parent;
      setHovered(npcObjects.find((n) => n.model.group === object)?.id || null);
    }
    renderer.render(scene, camera);
    const width = viewport.clientWidth,
      height = viewport.clientHeight;
    projected
      .copy(player.group.position)
      .add(new T.Vector3(0, 3.1, 0))
      .project(camera);
    playerLabel.style.left = `${(projected.x * 0.5 + 0.5) * width}px`;
    playerLabel.style.top = `${(-projected.y * 0.5 + 0.5) * height}px`;
    playerLabel.hidden = projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1;
    for (const npc of npcObjects) {
      projected.set(npc.x, npc.labelHeight, npc.z).project(camera);
      npc.label.style.left = `${(projected.x * 0.5 + 0.5) * width}px`;
      npc.label.style.top = `${(-projected.y * 0.5 + 0.5) * height}px`;
      npc.label.hidden = projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1;
    }
    if (now > toastUntil) $("[data-world-toast]").hidden = true;
  }
  updateProgress();
  updatePause();
  $("[data-world-hud]").hidden = false;
  $("[data-world-labels]").hidden = false;
  $("[data-world-enter]").disabled = false;
  $("[data-world-enter]").textContent = "Enter the campus →";
  $("[data-world-loading]").textContent = "Four places to explore. Take your time.";
  if (reducedMotion.matches) $("[data-world-loading]").textContent = "Reduced motion is on. Resume animation to move around.";
  requestAnimationFrame(frame);
}
