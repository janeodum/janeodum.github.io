/** Small, pooled effects for the campus. No extra lights, textures, or network assets. */
export function createCampusEffects(T, scene, island) {
  const group = new T.Group();
  group.name = "campus-motion-effects";
  island.add(group);

  const dummy = new T.Object3D();
  const amber = new T.Color("#f3b768");
  const dark = new T.MeshStandardMaterial({ color: "#39332b", roughness: 0.8 });
  const shell = new T.MeshStandardMaterial({ color: "#e8d9bd", roughness: 0.65, metalness: 0.15 });
  const orange = new T.MeshStandardMaterial({ color: "#cf702d", roughness: 0.65 });
  const glow = new T.MeshBasicMaterial({ color: amber, toneMapped: false });
  const box = new T.BoxGeometry(1, 1, 1);
  const sphere = new T.SphereGeometry(1, 10, 6);
  const smallStone = new T.IcosahedronGeometry(1, 0);
  let clock = 0;
  let reducedMotion = false;
  let animate = true;

  // A single courier crosses the back of the campus, above buildings and walking routes.
  const courier = new T.Group();
  courier.name = "campus-courier";
  group.add(courier);
  function part(geometry, material, position, scale) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    courier.add(mesh);
    return mesh;
  }
  part(sphere, shell, [0, 0, 0], [0.44, 0.2, 0.34]);
  part(box, dark, [0, 0.02, 0.31], [0.24, 0.07, 0.03]);
  part(box, orange, [0, -0.4, 0], [0.4, 0.32, 0.36]);
  const support = new T.InstancedMesh(box, dark, 2);
  courier.add(support);
  for (let i = 0; i < 2; i++) {
    dummy.position.set((i ? 1 : -1) * 0.2, -0.2, 0);
    dummy.scale.set(0.035, 0.26, 0.035);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    support.setMatrixAt(i, dummy.matrix);
  }
  const rotorRing = new T.TorusGeometry(0.25, 0.035, 5, 18);
  for (const side of [-1, 1]) {
    const hoop = part(rotorRing, shell, [side * 0.6, 0.03, 0], [1, 1, 1]);
    hoop.rotation.x = Math.PI / 2;
  }
  const blades = new T.InstancedMesh(box, dark, 4);
  blades.frustumCulled = false;
  courier.add(blades);

  // Eighteen small motes stay close to planting beds, not across the whole screen.
  const moteCount = 18;
  const motes = new T.InstancedMesh(smallStone, glow, moteCount);
  motes.frustumCulled = false;
  group.add(motes);
  const beds = [
    [-10, 1],
    [9, 8],
    [-3, -10],
  ];
  const moteSeeds = Array.from({ length: moteCount }, (_, index) => {
    const [x, z] = beds[index % beds.length];
    return { x, z, phase: index * 2.39996, height: 0.65 + (index % 5) * 0.22 };
  });

  // A ring marks a clicked destination. Keep it legible even with reduced motion.
  const destination = new T.Group();
  destination.visible = false;
  group.add(destination);
  const destinationMaterial = new T.MeshBasicMaterial({
    color: "#f5bd78",
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const destinationRing = new T.Mesh(new T.RingGeometry(0.34, 0.38, 36), destinationMaterial);
  destinationRing.rotation.x = -Math.PI / 2;
  destination.add(destinationRing);
  const destinationDot = new T.Mesh(new T.CircleGeometry(0.055, 12), destinationMaterial);
  destinationDot.rotation.x = -Math.PI / 2;
  destination.add(destinationDot);

  // Four reusable bursts with twelve sparks each. Burst calls allocate no geometry.
  const burstCount = 4;
  const sparksPerBurst = 12;
  const sparkMesh = new T.InstancedMesh(smallStone, glow, burstCount * sparksPerBurst);
  sparkMesh.frustumCulled = false;
  sparkMesh.visible = false;
  group.add(sparkMesh);
  const burstRingGeometry = new T.RingGeometry(0.93, 1, 36);
  const bursts = Array.from({ length: burstCount }, () => {
    const material = new T.MeshBasicMaterial({
      color: "#fb923c",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: T.DoubleSide,
      toneMapped: false,
    });
    const ring = new T.Mesh(burstRingGeometry, material);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    group.add(ring);
    return { age: 2, origin: new T.Vector3(), ring };
  });
  let nextBurst = 0;
  const sparkColor = new T.Color();
  dummy.position.set(0, 0, 0);
  dummy.scale.setScalar(0);
  dummy.updateMatrix();
  for (let i = 0; i < sparkMesh.count; i++) sparkMesh.setMatrixAt(i, dummy.matrix);

  // Working instruments make the campus active even before a visitor starts walking.
  const brass = new T.MeshStandardMaterial({ color: "#b99b63", roughness: 0.42, metalness: 0.55 });
  const instrumentGlow = new T.MeshBasicMaterial({ color: "#e5b573", transparent: true, opacity: 0.8, toneMapped: false });
  const cylinder = new T.CylinderGeometry(1, 1, 1, 16);
  function mechanismPart(parent, geometry, material, position, scale) {
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }
  const instrument = new T.Group();
  instrument.name = "campus-research-instrument";
  instrument.position.set(-8.8, 4.75, -6.4);
  group.add(instrument);
  mechanismPart(instrument, cylinder, brass, [0, -0.7, 0], [0.07, 1.1, 0.07]);
  mechanismPart(instrument, smallStone, instrumentGlow, [0, 0, 0], [0.28, 0.42, 0.28]);
  const instrumentRingGeometry = new T.TorusGeometry(1, 0.035, 6, 48);
  const instrumentRings = Array.from({ length: 3 }, (_, index) => {
    const ring = mechanismPart(instrument, instrumentRingGeometry, brass, [0, 0, 0], [1 + index * 0.13, 1 + index * 0.13, 1 + index * 0.13]);
    ring.rotation.set(index * 0.85, index * 0.7, 0.25);
    return ring;
  });
  const researchNodes = new T.InstancedMesh(sphere, instrumentGlow, 3);
  researchNodes.frustumCulled = false;
  instrument.add(researchNodes);

  // A small pick-and-place arm works beside BOLT's shed, away from the walking path.
  const machine = new T.Group();
  machine.name = "campus-builder-arm";
  machine.position.set(9.1, 0.32, -3.6);
  group.add(machine);
  mechanismPart(machine, cylinder, dark, [0, 0.18, 0], [0.48, 0.36, 0.48]);
  mechanismPart(machine, cylinder, orange, [0, 0.43, 0], [0.3, 0.25, 0.3]);
  const shoulder = new T.Group();
  shoulder.position.y = 0.56;
  machine.add(shoulder);
  mechanismPart(shoulder, box, orange, [0, 0.56, 0], [0.28, 1.12, 0.3]);
  const elbow = new T.Group();
  elbow.position.y = 1.12;
  shoulder.add(elbow);
  mechanismPart(elbow, sphere, brass, [0, 0, 0], [0.24, 0.24, 0.24]);
  mechanismPart(elbow, box, shell, [0, 0.5, 0], [0.23, 1, 0.24]);
  const gripper = new T.Group();
  gripper.position.y = 1.05;
  elbow.add(gripper);
  mechanismPart(gripper, cylinder, dark, [0, 0, 0], [0.18, 0.22, 0.18]);
  const fingers = new T.InstancedMesh(box, brass, 2);
  fingers.frustumCulled = false;
  gripper.add(fingers);
  // A low work stand and a component that moves with the gripper during its cycle.
  mechanismPart(machine, box, dark, [-1.2, 0.3, 0.15], [0.12, 0.6, 0.5]);
  mechanismPart(machine, box, brass, [-1.2, 0.62, 0.15], [0.85, 0.1, 0.7]);
  const component = mechanismPart(group, smallStone, orange, [7.9, 1.12, -3.45], [0.2, 0.2, 0.2]);
  component.name = "campus-builder-component";
  const componentPosition = new T.Vector3();

  // Activating a station leaves a quiet connection and briefly sends signals to the arch.
  const stationPaths = [
    {
      id: "research",
      points: [
        [-6.7, 0.3, -4.4],
        [-5.7, 0.45, -4.1],
        [-2.5, 0.45, -2],
        [-0.8, 0.6, -0.35],
      ],
    },
    {
      id: "projects",
      points: [
        [6.7, 0.3, -4.4],
        [5.7, 0.45, -4.1],
        [2.5, 0.45, -2],
        [0.8, 0.6, -0.35],
      ],
    },
    {
      id: "publications",
      points: [
        [-6.7, 0.3, 5],
        [-5.5, 0.45, 3.8],
        [-2.8, 0.45, 1.7],
        [-0.8, 0.6, 0.35],
      ],
    },
    {
      id: "about",
      points: [
        [6.7, 0.3, 5],
        [5.5, 0.45, 3.8],
        [2.8, 0.45, 1.7],
        [0.8, 0.6, 0.35],
      ],
    },
  ].map((station) => ({
    id: station.id,
    curve: new T.CubicBezierCurve3(...station.points.map((p) => new T.Vector3(...p))),
    connected: false,
    visible: false,
    until: -1,
  }));
  const lineSegments = 28;
  const connectionPositions = new Float32Array(stationPaths.length * lineSegments * 6);
  const connectionGeometry = new T.BufferGeometry();
  connectionGeometry.setAttribute("position", new T.BufferAttribute(connectionPositions, 3));
  const connectionMaterial = new T.LineBasicMaterial({ color: "#c28c46", transparent: true, opacity: 0.33, depthWrite: false, toneMapped: false });
  const connections = new T.LineSegments(connectionGeometry, connectionMaterial);
  connections.name = "campus-station-links";
  connections.frustumCulled = false;
  connections.visible = false;
  group.add(connections);
  const packetsPerPath = 3;
  const packets = new T.InstancedMesh(smallStone, instrumentGlow, stationPaths.length * packetsPerPath);
  packets.name = "campus-station-signals";
  packets.frustumCulled = false;
  packets.visible = false;
  group.add(packets);
  const pathPoint = new T.Vector3();
  let connectionDirty = false;
  let selectedStation = null;
  let energy = 0;
  let completionAge = 3;
  const energyMaterial = new T.MeshBasicMaterial({
    color: "#e1ae63",
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const energyGeometry = new T.RingGeometry(1.08, 1.15, 64, 1, -Math.PI / 2);
  const energyRing = new T.Mesh(energyGeometry, energyMaterial);
  energyRing.name = "campus-core-energy";
  energyRing.position.set(0, 0.55, 0);
  energyRing.rotation.x = -Math.PI / 2;
  energyRing.visible = false;
  group.add(energyRing);
  const completionMaterial = new T.MeshBasicMaterial({
    color: "#ffc67a",
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const completionRing = new T.Mesh(new T.RingGeometry(0.94, 1, 48), completionMaterial);
  completionRing.name = "campus-core-completion";
  completionRing.position.set(0, 0.57, 0);
  completionRing.rotation.x = -Math.PI / 2;
  completionRing.visible = false;
  group.add(completionRing);

  function activateStation(id) {
    const station = stationPaths.find((item) => item.id === id);
    if (!station) return false;
    station.until = clock + 7.5;
    selectedStation = station.id;
    connectionDirty = true;
    return true;
  }
  function syncConnections() {
    for (const station of stationPaths) {
      const visible = station.connected || clock < station.until || station.id === selectedStation;
      if (visible !== station.visible) {
        station.visible = visible;
        connectionDirty = true;
      }
    }
    if (!connectionDirty) return;
    for (let stationIndex = 0; stationIndex < stationPaths.length; stationIndex++) {
      const station = stationPaths[stationIndex];
      for (let i = 0; i < lineSegments; i++) {
        for (let end = 0; end < 2; end++) {
          const offset = (stationIndex * lineSegments * 2 + i * 2 + end) * 3;
          if (station.visible) station.curve.getPoint((i + end) / lineSegments, pathPoint);
          else pathPoint.set(0, 0, 0);
          connectionPositions[offset] = pathPoint.x;
          connectionPositions[offset + 1] = pathPoint.y;
          connectionPositions[offset + 2] = pathPoint.z;
        }
      }
    }
    connectionGeometry.attributes.position.needsUpdate = true;
    connections.visible = stationPaths.some((station) => station.visible);
    connectionDirty = false;
  }
  function updateMechanisms(step) {
    // Different speeds keep the astrolabe mechanical rather than perfectly synchronized.
    instrumentRings.forEach((ring, index) => {
      ring.rotation.x = index * 0.85 + clock * (0.18 + index * 0.07);
      ring.rotation.y = index * 0.7 + clock * (index % 2 ? -0.26 : 0.2);
      const a = clock * (0.55 + index * 0.12) + index * 2.1;
      dummy.position.set(Math.cos(a) * (1 + index * 0.13), Math.sin(a) * 0.7, Math.sin(a * 0.8) * 0.55);
      dummy.scale.setScalar(0.075);
      dummy.rotation.set(0, a, 0);
      dummy.updateMatrix();
      researchNodes.setMatrixAt(index, dummy.matrix);
    });
    researchNodes.instanceMatrix.needsUpdate = true;
    const work = clock * 0.78;
    shoulder.rotation.z = 0.55 + Math.sin(work) * 0.35;
    shoulder.rotation.y = Math.sin(work * 0.5) * 0.13;
    elbow.rotation.z = 0.9 + Math.sin(work + 0.8) * 0.45;
    gripper.rotation.z = -shoulder.rotation.z - elbow.rotation.z;
    const holding = Math.sin(work) > -0.35;
    for (let i = 0; i < 2; i++) {
      dummy.position.set((i ? 1 : -1) * (holding ? 0.12 : 0.21), -0.14, 0);
      dummy.scale.set(0.055, 0.24, 0.13);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      fingers.setMatrixAt(i, dummy.matrix);
    }
    fingers.instanceMatrix.needsUpdate = true;
    if (holding) {
      machine.updateWorldMatrix(true, true);
      gripper.getWorldPosition(componentPosition);
      group.worldToLocal(componentPosition);
      component.position.copy(componentPosition);
      component.position.y -= 0.3;
    } else component.position.set(7.9, 1.12, -3.45);
    component.rotation.y = holding ? clock * 0.3 : 0;
    let signalsVisible = false;
    for (let index = 0; index < stationPaths.length; index++) {
      const station = stationPaths[index];
      const flowing = station.visible && (clock < station.until || station.id === selectedStation);
      signalsVisible ||= flowing;
      for (let packet = 0; packet < packetsPerPath; packet++) {
        const phase = (clock * 0.28 + packet / packetsPerPath) % 1;
        station.curve.getPoint(phase, pathPoint);
        dummy.position.copy(pathPoint);
        dummy.scale.setScalar(flowing ? 0.065 + Math.sin(phase * Math.PI) * 0.025 : 0);
        dummy.rotation.set(clock, phase * 2, 0);
        dummy.updateMatrix();
        packets.setMatrixAt(index * packetsPerPath + packet, dummy.matrix);
      }
    }
    packets.visible = signalsVisible;
    packets.instanceMatrix.needsUpdate = true;
    completionAge += step;
    completionRing.visible = completionAge < 2.4;
    if (completionRing.visible) {
      completionRing.scale.setScalar(1.1 + completionAge * 0.65);
      completionMaterial.opacity = Math.pow(1 - completionAge / 2.4, 2) * 0.55;
    }
  }

  function finitePosition(position) {
    return position && Number.isFinite(position.x) && Number.isFinite(position.z);
  }
  function setDestination(position) {
    if (!finitePosition(position)) return;
    destination.position.set(position.x, 0.24, position.z);
    destination.scale.setScalar(1);
    destinationMaterial.opacity = 0.75;
    destination.visible = true;
  }
  function clearDestination() {
    destination.visible = false;
  }
  function burst(position, color = "#fb923c") {
    if (!animate || reducedMotion || !finitePosition(position)) return;
    const event = bursts[nextBurst];
    event.age = 0;
    event.origin.set(position.x, Number.isFinite(position.y) ? Math.max(0.35, position.y) : 0.95, position.z);
    event.ring.position.set(position.x, 0.25, position.z);
    event.ring.material.color.set(color);
    event.ring.material.opacity = 0.65;
    event.ring.scale.setScalar(0.12);
    event.ring.visible = true;
    sparkColor.set(color);
    for (let i = 0; i < sparksPerBurst; i++) sparkMesh.setColorAt(nextBurst * sparksPerBurst + i, sparkColor);
    sparkMesh.instanceColor.needsUpdate = true;
    sparkMesh.visible = true;
    nextBurst = (nextBurst + 1) % burstCount;
  }

  function update(dt, time, options = {}) {
    animate = options.animate !== false;
    reducedMotion = options.reducedMotion === true;
    courier.visible = !reducedMotion;
    motes.visible = !reducedMotion;
    if (Array.isArray(options.connectedStations)) {
      for (const station of stationPaths) {
        const connected = options.connectedStations.includes(station.id);
        if (station.connected !== connected) {
          station.connected = connected;
          connectionDirty = true;
        }
      }
    }
    if (typeof options.activeStation === "string" && options.activeStation !== selectedStation) activateStation(options.activeStation);
    else if (options.activeStation === null) selectedStation = null;
    if (Number.isFinite(options.energy)) {
      const nextEnergy = T.MathUtils.clamp(options.energy, 0, 1);
      if (nextEnergy >= 1 && energy < 1 && !reducedMotion) completionAge = 0;
      if (nextEnergy === 0 && energy > 0) {
        stationPaths.forEach((station) => {
          if (!Array.isArray(options.connectedStations)) station.connected = false;
          station.until = -1;
        });
        selectedStation = null;
        connectionDirty = true;
        completionAge = 3;
      }
      energy = nextEnergy;
      energyGeometry.setDrawRange(0, Math.round(energy * 64) * 6);
      energyRing.visible = energy > 0;
      connectionMaterial.opacity = 0.25 + energy * 0.15;
    }
    syncConnections();
    if (reducedMotion) {
      packets.visible = false;
      completionRing.visible = false;
      sparkMesh.visible = false;
      bursts.forEach((event) => {
        event.age = 2;
        event.ring.visible = false;
      });
      destination.scale.setScalar(1);
      destinationMaterial.opacity = 0.75;
      return;
    }
    if (!animate) return;
    // Local accumulated time prevents a jump after pausing or returning to the tab.
    const step = Math.min(Math.max(Number.isFinite(dt) ? dt : 0, 0), 0.05);
    clock += step;
    updateMechanisms(step);
    const flight = clock * 0.16;
    courier.position.set(Math.cos(flight) * 8.7, 6.2 + Math.sin(flight * 2) * 0.25, -7 + Math.sin(flight) * 2.7);
    courier.rotation.set(Math.sin(flight) * 0.04, Math.atan2(-Math.sin(flight) * 8.7, Math.cos(flight) * 2.7), Math.sin(flight * 2) * 0.08);
    for (let i = 0; i < 4; i++) {
      dummy.position.set((i < 2 ? -1 : 1) * 0.6, 0.04, 0);
      dummy.scale.set(0.43, 0.015, 0.035);
      dummy.rotation.set(0, clock * 11 + ((i % 2) * Math.PI) / 2, 0);
      dummy.updateMatrix();
      blades.setMatrixAt(i, dummy.matrix);
    }
    blades.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < moteCount; i++) {
      const seed = moteSeeds[i];
      const phase = clock * 0.35 + seed.phase;
      dummy.position.set(seed.x + Math.cos(phase) * 1.05, seed.height + Math.sin(phase * 1.4) * 0.25, seed.z + Math.sin(phase * 0.8) * 0.8);
      dummy.scale.setScalar(0.018 + 0.014 * (0.5 + 0.5 * Math.sin(clock * 1.1 + seed.phase)));
      dummy.rotation.set(0, phase, phase);
      dummy.updateMatrix();
      motes.setMatrixAt(i, dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
    if (destination.visible) {
      destination.scale.setScalar(1 + Math.sin(clock * 4) * 0.12);
      destinationMaterial.opacity = 0.62 + Math.sin(clock * 4) * 0.15;
    }
    let active = false;
    for (let b = 0; b < burstCount; b++) {
      const event = bursts[b];
      event.age += step;
      const alive = event.age < 0.9;
      active ||= alive;
      event.ring.visible = alive;
      if (alive) {
        event.ring.scale.setScalar(0.12 + event.age * 1.6);
        event.ring.material.opacity = (1 - event.age / 0.9) * 0.6;
      }
      for (let i = 0; i < sparksPerBurst; i++) {
        const phase = i * 2.39996 + b * 0.7;
        const age = event.age;
        dummy.position.set(
          event.origin.x + Math.cos(phase) * age * 1.3,
          event.origin.y + age * (1.1 + (i % 3) * 0.25) - age * age * 1.7,
          event.origin.z + Math.sin(phase) * age * 1.3
        );
        dummy.scale.setScalar(alive ? 0.045 * (1 - age / 0.9) : 0);
        dummy.rotation.set(age * 3 + phase, phase, age * 2);
        dummy.updateMatrix();
        sparkMesh.setMatrixAt(b * sparksPerBurst + i, dummy.matrix);
      }
    }
    sparkMesh.visible = active;
    if (active) sparkMesh.instanceMatrix.needsUpdate = true;
  }

  // Initialize positions before the first animation frame, including paused starts.
  update(0, 0, { animate: true, reducedMotion: false });
  return { update, burst, setDestination, clearDestination, activateStation };
}
