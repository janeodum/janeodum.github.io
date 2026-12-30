const root = document.querySelector("[data-campus]");

async function initializeCampus() {
  if (!root) return;
  const enter = root.querySelector("[data-world-enter]");
  const loading = root.querySelector("[data-world-loading]");
  try {
    const THREE = await import("./three/three.module.min.js");
    createCampus(THREE, root);
  } catch (error) {
    console.warn("The 3D campus could not start.", error);
    enter.hidden = true;
    loading.textContent = "3D is unavailable on this browser. Use the crew links below to explore my work.";
    root.querySelector(".campus-arrival-kicker").textContent = "WELCOME TO MY CAMPUS";
  }
}

initializeCampus();

function createCampus(T, root) {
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
      color: "#67e8f9",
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
      color: "#c4b5fd",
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
      color: "#f9a8d4",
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
  scene.background = new T.Color("#0c1629");
  scene.fog = new T.FogExp2("#0c1629", 0.008);
  const camera = new T.PerspectiveCamera(43, 1, 0.1, 160);
  const hemi = new T.HemisphereLight("#bbdfff", "#27405e", 2.8);
  scene.add(hemi);
  const sun = new T.DirectionalLight("#fff0d7", 4);
  sun.position.set(-12, 24, 13);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  const rim = new T.DirectionalLight("#5c9dff", 2.2);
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
          roughness: 0.45,
          metalness: 0.25,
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
  mesh(island, "cylinder", "#253e58", [0, -0.6, 0], [14.5, 1.25, 14.5]);
  mesh(island, "cylinder", "#455e74", [0, -0.02, 0], [14.35, 0.22, 14.35]);
  mesh(island, "cylinder", "#13263c", [0, -1.5, 0], [13.5, 0.7, 13.5]);
  const bottom = mesh(island, "cone", "#14273f", [0, -3.5, 0], [13.3, 4, 13.3]);
  bottom.rotation.z = Math.PI;
  ring(island, 14.45, 0.055, "#59bddd", 0, -0.25, 0);
  ring(island, 13.4, 0.045, "#467baf", 0, -1.85, 0);
  ring(island, 11.6, 0.045, "#8da9bc", 0, 0.12, 0, true, false);
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const panel = mesh(
      island,
      "box",
      i % 3 === 0 ? "#6ce5ec" : "#334e69",
      [Math.cos(a) * 14.2, -0.65, Math.sin(a) * 14.2],
      [1.5, 0.25, 0.08],
      i % 3 === 0
    );
    panel.rotation.y = -a + Math.PI / 2;
  }
  // Radiating paths connect the campus quadrants.
  for (const [x, z] of [
    [-8, -6],
    [8, -6],
    [-8, 6],
    [8, 6],
    [0, 10],
    [0, -10],
  ]) {
    const length = Math.hypot(x, z);
    const path = mesh(island, "box", "#647e92", [x / 2, 0.105, z / 2], [1.7, 0.06, length]);
    path.rotation.y = Math.atan2(x, z);
    const line = mesh(island, "box", "#80c5ce", [x / 2, 0.145, z / 2], [0.06, 0.015, length], true);
    line.rotation.y = path.rotation.y;
  }
  const obstacles = [{ x: 0, z: 0, r: 2.5 }];
  const rotators = [];
  function station(x, z, color) {
    const group = new T.Group();
    group.position.set(x, 0, z);
    island.add(group);
    mesh(group, "cylinder", "#233c54", [0, 0.13, 0], [2.7, 0.22, 2.7]);
    ring(group, 2.6, 0.045, color, 0, 0.26, 0);
    obstacles.push({ x, z, r: 2.45 });
    return group;
  }
  // NOVA's observatory: glass hemisphere, telescope and orbiting satellite.
  const lab = station(-8, -6, "#67e8f9");
  mesh(lab, "cylinder", "#c9dce5", [0, 0.65, 0], [1.9, 1, 1.9]);
  mesh(lab, new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), "#67c7e0", [0, 1.15, 0], [1.9, 1.9, 1.9], false, true);
  ring(lab, 1.9, 0.08, "#cfebf5", 0, 1.15, 0, true, false);
  const domeRib = ring(lab, 1.9, 0.055, "#b9e6f5", 0, 1.15, 0, false, false);
  domeRib.rotation.y = Math.PI / 2;
  mesh(lab, "cylinder", "#1b354d", [0, 1.3, 0], [0.3, 1.8, 0.3]);
  const telescope = mesh(lab, "cylinder", "#e3f0f4", [0, 2.3, 0], [0.32, 1.8, 0.32]);
  telescope.rotation.z = -0.7;
  const orbiter = new T.Group();
  lab.add(orbiter);
  mesh(orbiter, "sphere", "#83efff", [2.3, 3.7, 0], [0.16, 0.16, 0.16], true);
  ring(lab, 2.3, 0.025, "#355c7b", 0, 3.7, 0);
  rotators.push({ object: orbiter, axis: "y", speed: 0.3 });
  // BOLT's workshop: modular orange gantry and solar arrays.
  const workshop = station(8, -6, "#fdba74");
  mesh(workshop, "box", "#c3d2dc", [0, 1.15, 0], [3.4, 1.9, 2.6]);
  mesh(workshop, "box", "#15273b", [0, 1.15, 1.32], [2.2, 1.35, 0.08]);
  for (const x of [-1.55, 1.55]) mesh(workshop, "box", "#df8c55", [x, 1.4, 0], [0.35, 2.7, 3]);
  mesh(workshop, "box", "#f5af71", [0, 2.65, 0], [3.5, 0.4, 3.1]);
  for (const x of [-0.9, 0, 0.9]) {
    const solar = mesh(workshop, "box", "#285877", [x, 3.02, 0], [0.8, 0.12, 2.5]);
    solar.rotation.x = 0.2;
    for (const z of [-0.7, 0, 0.7]) mesh(workshop, "box", "#67c9dd", [x, 3.12, z], [0.72, 0.02, 0.025], true);
  }
  for (const x of [-0.7, 0.7]) mesh(workshop, "box", "#fdba74", [x, 1.2, 1.39], [0.45, 0.65, 0.05], true);
  // ATLAS's archive: a crystalline tower surrounded by three data stacks.
  const archive = station(-8, 6, "#c4b5fd");
  for (let i = 0; i < 5; i++) {
    const floor = mesh(archive, "hex", i % 2 ? "#647d9b" : "#bdcddd", [0, 0.5 + i * 0.53, 0], [1.5, 0.38, 1.5]);
    floor.rotation.y = i * 0.12;
    ring(archive, 1.12, 0.035, "#b3a4ff", 0, 0.75 + i * 0.53, 0);
  }
  const archiveCrystal = mesh(archive, "crystal", "#c4b5fd", [0, 4.1, 0], [0.65, 1.2, 0.65], true);
  rotators.push({ object: archiveCrystal, axis: "y", speed: 0.4 });
  for (const x of [-1.95, 1.95])
    for (let i = 0; i < 3; i++) mesh(archive, "box", i % 2 ? "#7d8cb8" : "#d6daf2", [x, 0.4 + i * 0.37, 0.1], [0.6, 0.25, 1.2]);
  // PIXEL's garden: a holographic graduation monument and a quiet bench.
  const garden = station(8, 6, "#f9a8d4");
  mesh(garden, "cylinder", "#b4cad5", [0, 0.65, 0], [1.3, 0.85, 1.3]);
  mesh(garden, "cylinder", "#556b89", [0, 1.4, 0], [0.9, 0.75, 0.9]);
  const cap = mesh(garden, "box", "#d9c3e5", [0, 1.9, 0], [2.4, 0.15, 2.4]);
  cap.rotation.y = 0.35;
  mesh(garden, "cylinder", "#f9a8d4", [0.85, 1.4, 0.8], [0.035, 0.9, 0.035], true);
  const halo = ring(garden, 1.65, 0.045, "#f9a8d4", 0, 2.7, 0);
  halo.rotation.z = 0.2;
  rotators.push({ object: halo, axis: "z", speed: 0.12 });
  mesh(garden, "box", "#ddbd9c", [0, 0.55, 2.05], [1.8, 0.2, 0.5]);
  for (const x of [-0.65, 0.65]) mesh(garden, "box", "#22384d", [x, 0.3, 2.05], [0.15, 0.5, 0.3]);

  // Central quantum garden, with intersecting orbital rings.
  mesh(island, "cylinder", "#213951", [0, 0.35, 0], [2.3, 0.5, 2.3]);
  mesh(island, "cylinder", "#83a6ba", [0, 0.65, 0], [1.8, 0.14, 1.8]);
  mesh(island, "cylinder", "#142b43", [0, 1.1, 0], [0.65, 0.9, 0.65]);
  const core = mesh(island, "sphere", "#8ce7ec", [0, 2.65, 0], [0.75, 0.75, 0.75], true);
  const rings = new T.Group();
  rings.position.y = 2.65;
  island.add(rings);
  for (let i = 0; i < 3; i++) {
    const orbit = ring(rings, 1.35 + i * 0.2, 0.045, i === 1 ? "#f9b66d" : "#a5f3fc", 0, 0, 0, false);
    orbit.rotation.set(i * 1.04, 0.5 + i * 0.7, 0.3);
  }
  rotators.push({ object: rings, axis: "y", speed: 0.23 });
  const coreLight = new T.PointLight("#6ee7ff", 14, 11, 2);
  coreLight.position.set(0, 3, 0);
  scene.add(coreLight);
  // Landing pad and a few sculptural plants soften the machinery.
  mesh(island, "cylinder", "#1e3951", [0, 0.15, 8], [1.7, 0.2, 1.7]);
  ring(island, 1.5, 0.04, "#a5f3fc", 0, 0.26, 8);
  for (const [x, z] of [
    [-11, -1],
    [11, -1],
    [-3, -11],
    [3, -11],
    [-10, 8],
    [10, 8],
    [-4, 11],
    [4, 11],
  ]) {
    mesh(island, "hex", "#273d56", [x, 0.28, z], [0.55, 0.5, 0.55]);
    mesh(island, "cylinder", "#5e8a92", [x, 0.9, z], [0.08, 1.1, 0.08]);
    mesh(island, "sphere", "#43868a", [x, 1.5, z], [0.6, 0.65, 0.6]);
    mesh(island, "sphere", "#6ab3a8", [x + 0.3, 1.8, z], [0.42, 0.4, 0.42]);
  }
  // Small perimeter lamps define the edge without an invisible wall.
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      x = Math.cos(a) * 12.8,
      z = Math.sin(a) * 12.8;
    mesh(island, "cylinder", "#213449", [x, 0.45, z], [0.09, 0.8, 0.09]);
    mesh(island, "sphere", "#b7edf0", [x, 0.92, z], [0.16, 0.16, 0.16], true);
  }

  function robot(color, scale = 1, variant = 0) {
    const group = new T.Group();
    island.add(group);
    group.scale.setScalar(scale);
    const body = new T.Group();
    group.add(body);
    mesh(body, "sphere", "#dbe8ed", [0, 1.05, 0], [0.48, 0.62, 0.34]);
    mesh(body, "box", "#19334c", [0, 1.15, 0.32], [0.38, 0.26, 0.08]);
    mesh(body, "sphere", color, [0, 1.15, 0.38], [0.09, 0.09, 0.04], true);
    const head = new T.Group();
    head.position.y = 1.9;
    body.add(head);
    mesh(head, "sphere", "#edf5f5", [0, 0, 0], [0.58, 0.44, 0.43]);
    mesh(head, "box", "#11243a", [0, -0.01, 0.36], [0.79, 0.35, 0.13]);
    for (const x of [-0.2, 0.2]) mesh(head, "sphere", color, [x, 0, 0.445], [0.075, 0.1, 0.035], true);
    mesh(head, "box", color, [0, -0.12, 0.445], [0.15, 0.025, 0.015], true);
    for (const x of [-0.59, 0.59]) {
      const ear = mesh(head, "cylinder", color, [x, 0, 0], [0.13, 0.12, 0.13]);
      ear.rotation.z = Math.PI / 2;
    }
    mesh(head, "cylinder", "#647c92", [0, 0.55, 0], [0.035, 0.25, 0.035]);
    mesh(head, "sphere", color, [0, 0.72, 0], [0.1, 0.1, 0.1], true);
    if (variant === 1) mesh(head, "box", "#f7af63", [0, 0.35, 0], [1, 0.12, 0.8]);
    if (variant === 2)
      for (const x of [-0.2, 0.2]) {
        const glasses = ring(head, 0.15, 0.025, color, x, 0, 0.47, false, false);
        glasses.scale.setScalar(0.9);
      }
    if (variant === 3) mesh(head, "crystal", color, [0.42, 0.31, 0], [0.17, 0.17, 0.17], true);
    const arms = [],
      legs = [];
    for (const side of [-1, 1]) {
      const arm = new T.Group();
      arm.position.set(side * 0.58, 1.35, 0);
      body.add(arm);
      mesh(arm, "cylinder", "#a1b6c9", [0, -0.25, 0], [0.12, 0.5, 0.12]);
      mesh(arm, "sphere", "#dfeaf1", [0, -0.55, 0], [0.16, 0.17, 0.16]);
      arms.push(arm);
      const leg = new T.Group();
      leg.position.set(side * 0.23, 0.55, 0);
      body.add(leg);
      mesh(leg, "cylinder", "#6f859b", [0, -0.15, 0], [0.13, 0.35, 0.13]);
      mesh(leg, "sphere", "#e0edf4", [0, -0.36, 0.1], [0.21, 0.17, 0.31]);
      legs.push(leg);
    }
    return { group, body, head, arms, legs };
  }
  const player = robot("#a5f3fc", 0.85);
  player.group.position.set(0, 0.2, 8);
  player.group.rotation.y = Math.PI;
  ring(player.group, 0.7, 0.025, "#67e8f9", 0, 0.03, 0);
  const playerLabel = document.createElement("span");
  playerLabel.className = "campus-player-label";
  playerLabel.textContent = "YOU";
  playerLabel.setAttribute("aria-hidden", "true");
  $("[data-world-labels]").append(playerLabel);
  const npcObjects = [];
  for (const [index, npc] of crew.entries()) {
    const model = robot(npc.color, 1, index);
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
    npcObjects.push({ ...npc, model, label });
    ring(island, 0.85, 0.035, npc.color, npc.x, 0.18, npc.z);
  }
  const crystals = signalPositions.map(([x, z], index) => {
    const group = new T.Group();
    group.position.set(x, 0.95, z);
    island.add(group);
    mesh(group, "crystal", "#a5f3fc", [0, 0, 0], [0.22, 0.36, 0.22], true);
    ring(group, 0.35, 0.015, "#75a5bd", 0, -0.35, 0);
    return { group, index, x, z };
  });
  // Deterministic stars and tiny orbiting satellites in the surrounding sky.
  let seed = 71;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const stars = new Float32Array(450 * 3);
  for (let i = 0; i < stars.length; i += 3) {
    stars[i] = (random() - 0.5) * 140;
    stars[i + 1] = (random() - 0.35) * 70;
    stars[i + 2] = (random() - 0.5) * 140;
  }
  const starGeometry = new T.BufferGeometry();
  starGeometry.setAttribute("position", new T.BufferAttribute(stars, 3));
  scene.add(
    new T.Points(starGeometry, new T.PointsMaterial({ color: "#a9c9e6", size: 0.08, transparent: true, opacity: 0.65, sizeAttenuation: true }))
  );
  for (const [x, y, z, s] of [
    [-23, -4, -18, 2],
    [23, -6, -14, 1.5],
    [-20, -9, 15, 1.2],
  ]) {
    mesh(scene, "hex", "#223952", [x, y, z], [s, 0.45, s]);
    ring(scene, s, 0.025, "#426f98", x, y + 0.2, z);
  }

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
  let toastUntil = 0;
  const lookAt = new T.Vector3(0, 0, 0);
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
    save();
  }
  function toast(message, duration = 3500) {
    $("[data-world-toast]").textContent = message;
    $("[data-world-toast]").hidden = false;
    toastUntil = performance.now() + duration;
  }
  function checkComplete() {
    if (progress.met.length === crew.length && progress.signals.length === crystals.length)
      toast("Campus connected. All four robots met, all eight signals found. Welcome to the crew!", 8000);
  }
  function start() {
    playing = true;
    root.classList.add("is-playing");
    $("[data-world-arrival]").hidden = true;
    $("[data-world-touch]").hidden = false;
    $("[data-world-tools]").hidden = false;
    $("[data-world-reset]").hidden = false;
    $("[data-world-storage]").hidden = false;
    canvas.focus({ preventScroll: true });
  }
  $("[data-world-enter]").addEventListener("click", () => {
    start();
    toast("You’re the little blue robot on the landing pad. Meet the crew!");
  });
  function openConversation(npc) {
    keys.clear();
    joystick.x = joystick.y = 0;
    route = [];
    target = null;
    pendingNpc = null;
    const fresh = !progress.met.includes(npc.id);
    if (fresh) {
      progress.met.push(npc.id);
      updateProgress();
    }
    $("[data-world-role]").textContent = npc.role;
    $("[data-world-name]").textContent = npc.name;
    $("[data-world-dialog-text]").textContent = npc.text;
    $("[data-world-dialog-link]").textContent = npc.action;
    $("[data-world-dialog-link]").href = npc.href.startsWith("#") ? npc.href : base + npc.href;
    dialog.style.setProperty("--robot-color", npc.color);
    dialog.showModal();
  }
  const closeConversation = () => {
    dialog.close();
    canvas.focus({ preventScroll: true });
    checkComplete();
  };
  $("[data-world-close]").addEventListener("click", closeConversation);
  $("[data-world-continue]").addEventListener("click", closeConversation);
  $("[data-world-dialog-link]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    keys.clear();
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
    return true;
  }
  function visit(npc) {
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
    if (playing && !paused && !dialog.open && jumpHeight === 0) jumpVelocity = 5;
  }
  $("[data-world-jump]").addEventListener("click", jump);
  canvas.addEventListener("keydown", (event) => {
    if (!playing || dialog.open) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyE"].includes(event.code)) {
      event.preventDefault();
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
  let drag = null;
  canvas.addEventListener("pointerdown", (event) => {
    if (!playing || dialog.open || event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, moved: false };
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) drag.moved = true;
    if (drag.moved) {
      yaw -= (event.clientX - drag.x) * 0.006;
      pitch = T.MathUtils.clamp(pitch + (event.clientY - drag.y) * 0.003, 0.4, 1.1);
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
      zoom = T.MathUtils.clamp(zoom * (button.dataset.worldZoom === "in" ? 0.85 : 1.18), 0.48, 1.4);
    })
  );
  function home() {
    player.group.position.set(0, 0.2, 8);
    jumpHeight = jumpVelocity = 0;
    route = [];
    target = pendingNpc = null;
    nearby = null;
    zoom = 1;
    yaw = 0.12;
    pitch = 0.69;
    clearInput();
  }
  $("[data-world-home]").addEventListener("click", home);
  function updatePause() {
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
    clearInput();
    $("[data-world-arrival]").hidden = false;
    $("[data-world-enter]").hidden = true;
    $("[data-world-loading]").textContent = "The 3D view was interrupted. Reload to return, or use the destination links below.";
  });
  canvas.addEventListener("webglcontextrestored", () => {
    contextLost = false;
    $("[data-world-arrival]").hidden = playing;
    $("[data-world-enter]").hidden = false;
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
    distance = Math.max(38, 32 / camera.aspect);
  }
  new ResizeObserver(resize).observe(viewport);
  resize();
  const projected = new T.Vector3();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.045);
    last = now;
    if (!inView || document.hidden || contextLost) return;
    const animate = !paused && !dialog.open;
    if (animate) time += dt;
    moving = false;
    if (playing && animate) {
      let horizontal = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0) + joystick.x;
      let vertical = (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) - (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) + joystick.y;
      let dx = 0,
        dz = 0;
      if (Math.hypot(horizontal, vertical) > 0.1) {
        route = [];
        target = pendingNpc = null;
        dx = Math.cos(yaw) * horizontal + Math.sin(yaw) * vertical;
        dz = -Math.sin(yaw) * horizontal + Math.cos(yaw) * vertical;
      } else if (target) {
        dx = target.x - player.group.position.x;
        dz = target.z - player.group.position.z;
        if (Math.hypot(dx, dz) < 0.18) {
          target = route.shift() || null;
          dx = dz = 0;
        }
      }
      const length = Math.hypot(dx, dz);
      if (length > 0.01) {
        const speed = Math.min(length, 1) * 4.7 * dt;
        dx = (dx / length) * speed;
        dz = (dz / length) * speed;
        const p = player.group.position,
          oldX = p.x,
          oldZ = p.z;
        if (walkable(p.x + dx, p.z)) p.x += dx;
        if (walkable(p.x, p.z + dz)) p.z += dz;
        moving = Math.hypot(p.x - oldX, p.z - oldZ) > 0.001;
        if (moving) player.group.rotation.y = Math.atan2(dx, dz);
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
          updateProgress();
          toast(`Signal collected · ${progress.signals.length} of 8`);
          checkComplete();
        }
      }
      nearby = crew.find((n) => Math.hypot(n.x - player.group.position.x, n.z - player.group.position.z) < 2.4) || null;
      if (pendingNpc && nearby?.id === pendingNpc.id) openConversation(pendingNpc);
    }
    $("[data-world-interact]").hidden = !playing || !nearby || dialog.open || paused;
    if (nearby) $("[data-world-interact] span").textContent = nearby.name;
    if (animate) {
      player.arms.forEach((limb, i) => {
        limb.rotation.x = moving ? Math.sin(time * 12 + i * Math.PI) * 0.65 : 0;
      });
      player.legs.forEach((limb, i) => {
        limb.rotation.x = moving ? Math.sin(time * 12 - i * Math.PI) * 0.65 : 0;
      });
      player.body.position.y = moving ? Math.abs(Math.sin(time * 12)) * 0.07 : Math.sin(time * 2) * 0.025;
      for (const [i, npc] of npcObjects.entries()) {
        npc.model.body.position.y = Math.sin(time * 1.7 + i) * 0.045;
        npc.model.head.rotation.y = Math.sin(time * 0.6 + i) * 0.2;
        npc.model.arms[1].rotation.z = Math.sin(time * 1.3 + i) * 0.15 - 0.1;
      }
      for (const r of rotators) r.object.rotation[r.axis] += dt * r.speed;
      crystals.forEach((c) => {
        c.group.rotation.y = time * 0.9;
        c.group.position.y = 0.95 + Math.sin(time * 2 + c.index) * 0.12;
      });
      core.scale.setScalar(0.75 + Math.sin(time) * 0.025);
    }
    const follow = playing ? 0.3 : 0;
    lookAt.lerp(new T.Vector3(player.group.position.x * follow, 0.5, player.group.position.z * follow), 1 - Math.exp(-dt * 3));
    const d = distance * zoom;
    camera.position.set(
      lookAt.x + Math.sin(yaw) * Math.cos(pitch) * d,
      lookAt.y + Math.sin(pitch) * d,
      lookAt.z + Math.cos(yaw) * Math.cos(pitch) * d
    );
    camera.lookAt(lookAt);
    renderer.render(scene, camera);
    const width = viewport.clientWidth,
      height = viewport.clientHeight;
    projected
      .copy(player.group.position)
      .add(new T.Vector3(0, 2.7, 0))
      .project(camera);
    playerLabel.style.left = `${(projected.x * 0.5 + 0.5) * width}px`;
    playerLabel.style.top = `${(-projected.y * 0.5 + 0.5) * height}px`;
    playerLabel.hidden = projected.z > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1;
    for (const npc of npcObjects) {
      projected.set(npc.x, 3.6, npc.z).project(camera);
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
  $("[data-world-loading]").textContent = "No download. Just curiosity.";
  if (reducedMotion.matches) $("[data-world-loading]").textContent = "Reduced motion is on. Resume animation to move around.";
  requestAnimationFrame(frame);
}
