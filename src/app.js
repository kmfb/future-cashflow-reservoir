import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { assetCatalog, projectCashflow, riskCatalog } from "./financeEngine.js";
import { toSceneModel } from "./sceneAdapter.js";

const state = {
  selectedAssetIds: new Set(["china-mobile", "yangtze-power", "midea", "shop"]),
  activeRiskIds: new Set(),
  years: 10,
  monthlySaving: 10000,
  monthlyExpense: 26000,
  reinvest: true,
  rebalanced: false,
};

const dom = {
  canvas: document.querySelector("#reservoir-scene"),
  assetLibrary: document.querySelector("#assetLibrary"),
  riskCards: document.querySelector("#riskCards"),
  yearSlider: document.querySelector("#yearSlider"),
  monthlySaving: document.querySelector("#monthlySaving"),
  monthlyExpense: document.querySelector("#monthlyExpense"),
  reinvestToggle: document.querySelector("#reinvestToggle"),
  resetAssets: document.querySelector("#resetAssets"),
  rebalanceButton: document.querySelector("#rebalanceButton"),
  yearText: document.querySelector("#yearText"),
  incomeText: document.querySelector("#incomeText"),
  expenseText: document.querySelector("#expenseText"),
  coverageText: document.querySelector("#coverageText"),
  coverageBanner: document.querySelector("#coverageBanner"),
  rebalanceHint: document.querySelector("#rebalanceHint"),
};

const renderer = new THREE.WebGLRenderer({ canvas: dom.canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x06111f, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x06111f, 9, 22);

const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80);
camera.position.set(0, 6.8, 11.2);

const controls = new OrbitControls(camera, dom.canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 7.2;
controls.maxDistance = 16;
controls.maxPolarAngle = Math.PI * 0.47;
controls.target.set(0, 0.8, 0);

const root = new THREE.Group();
const assetGroup = new THREE.Group();
const pipeGroup = new THREE.Group();
const flowGroup = new THREE.Group();
const weatherGroup = new THREE.Group();
scene.add(root, assetGroup, pipeGroup, flowGroup, weatherGroup);

const reservoir = createReservoir();
root.add(reservoir.group);

const salaryRiver = createRiver();
root.add(salaryRiver);

const outlet = createOutlet();
root.add(outlet);

const passiveLine = createPassiveLine();
root.add(passiveLine);

const markers = createTimeMarkers();
root.add(markers);

const ambient = new THREE.AmbientLight(0x9fc7ff, 1.15);
const key = new THREE.DirectionalLight(0xffffff, 2.8);
key.position.set(-4, 7, 5);
const rim = new THREE.PointLight(0x38bdf8, 4, 12);
rim.position.set(0, 3, 3.5);
scene.add(ambient, key, rim);

let visualModel = null;
let flowParticles = [];

renderAssetControls();
renderRiskControls();
bindEvents();
updateProjection();
resize();
animate();

function renderAssetControls() {
  dom.assetLibrary.innerHTML = "";
  assetCatalog.forEach((asset) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `asset-card ${state.selectedAssetIds.has(asset.id) ? "active" : ""}`;
    button.draggable = true;
    button.dataset.id = asset.id;
    button.innerHTML = `<strong>${asset.name}</strong><span>${asset.type} · 年化水流 ${(asset.yieldRate * 100).toFixed(1)}%</span>`;
    button.addEventListener("click", () => toggleAsset(asset.id));
    button.addEventListener("dragstart", (event) => event.dataTransfer.setData("text/plain", asset.id));
    dom.assetLibrary.appendChild(button);
  });
}

function renderRiskControls() {
  dom.riskCards.innerHTML = "";
  riskCatalog.forEach((risk) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `risk-card ${state.activeRiskIds.has(risk.id) ? "active" : ""}`;
    button.dataset.id = risk.id;
    button.innerHTML = `<span>${risk.label}</span>`;
    button.addEventListener("click", () => toggleRisk(risk.id));
    dom.riskCards.appendChild(button);
  });
}

function bindEvents() {
  dom.yearSlider.addEventListener("input", () => {
    state.years = Number(dom.yearSlider.value);
    updateProjection();
  });
  dom.monthlySaving.addEventListener("input", () => {
    state.monthlySaving = Number(dom.monthlySaving.value);
    updateProjection();
  });
  dom.monthlyExpense.addEventListener("input", () => {
    state.monthlyExpense = Number(dom.monthlyExpense.value);
    updateProjection();
  });
  dom.reinvestToggle.addEventListener("change", () => {
    state.reinvest = dom.reinvestToggle.checked;
    updateProjection();
  });
  dom.resetAssets.addEventListener("click", () => {
    state.selectedAssetIds = new Set(["china-mobile", "yangtze-power", "midea", "shop"]);
    state.activeRiskIds.clear();
    state.rebalanced = false;
    renderAssetControls();
    renderRiskControls();
    updateProjection();
  });
  dom.rebalanceButton.addEventListener("click", () => {
    state.rebalanced = !state.rebalanced;
    updateProjection();
  });
  dom.canvas.addEventListener("dragover", (event) => event.preventDefault());
  dom.canvas.addEventListener("drop", (event) => {
    event.preventDefault();
    const id = event.dataTransfer.getData("text/plain");
    if (id) {
      state.selectedAssetIds.add(id);
      renderAssetControls();
      updateProjection();
    }
  });
  window.addEventListener("resize", resize);
}

function toggleAsset(id) {
  if (state.selectedAssetIds.has(id)) {
    state.selectedAssetIds.delete(id);
  } else {
    state.selectedAssetIds.add(id);
  }
  renderAssetControls();
  updateProjection();
}

function toggleRisk(id) {
  if (state.activeRiskIds.has(id)) {
    state.activeRiskIds.delete(id);
  } else {
    state.activeRiskIds.add(id);
  }
  renderRiskControls();
  updateProjection();
}

function updateProjection() {
  const assets = assetCatalog
    .filter((asset) => state.selectedAssetIds.has(asset.id))
    .map((asset) => {
      if (!state.rebalanced || asset.id !== "cosco") return asset;
      return {
        ...asset,
        value: asset.value * 0.68,
        yieldRate: asset.yieldRate * 0.72,
        cyclicality: asset.cyclicality * 0.72,
      };
    });
  const activeRisks = riskCatalog.filter((risk) => state.activeRiskIds.has(risk.id));
  const projection = projectCashflow({
    assets,
    activeRisks,
    years: state.years,
    monthlySaving: state.monthlySaving,
    monthlyExpense: state.monthlyExpense,
    reinvest: state.reinvest,
  });
  visualModel = toSceneModel(projection);
  updateScene(visualModel);
  updateCopy(projection);
}

function updateCopy(projection) {
  const passivePercent = Math.round(projection.coverage * 100);
  dom.yearText.textContent = projection.years === 0 ? "现在" : `${projection.years} 年后`;
  dom.incomeText.textContent = formatMoney(projection.passiveIncome);
  dom.expenseText.textContent = formatMoney(projection.annualExpense);
  dom.coverageText.textContent = `${passivePercent}%`;
  dom.coverageBanner.style.borderColor = projection.retirementReady ? "rgba(52, 211, 153, 0.72)" : "rgba(148, 163, 184, 0.18)";
  dom.coverageText.style.color = projection.retirementReady ? "var(--green)" : "var(--gold-soft)";
  dom.rebalanceHint.textContent = state.rebalanced
    ? "已把周期资产的一部分转入现金池，水流更稳，但短期喷发力下降。"
    : "当资产塔很高但水管偏细时，说明价格涨了，现金流没同步变强。";
}

function updateScene(model) {
  clearGroup(assetGroup);
  clearGroup(pipeGroup);
  clearGroup(flowGroup);
  clearGroup(weatherGroup);
  flowParticles = [];

  reservoir.water.scale.y = model.waterLevel;
  reservoir.water.position.y = 0.08 + model.waterLevel * 0.58;
  reservoir.water.material.color.set(model.retirementReady ? 0x34d399 : 0x38bdf8);
  passiveLine.position.y = 0.86 + Math.min(model.coverage, 1.25) * 0.76;
  passiveLine.material.color.set(model.retirementReady ? 0x34d399 : 0xfbbf24);
  salaryRiver.scale.x = 0.7 + Math.min(1.2, state.monthlySaving / 18000);
  outlet.scale.x = 0.72 + Math.min(1.4, state.monthlyExpense / 32000);

  const positions = layoutPositions(model.assets.length);
  model.assets.forEach((asset, index) => {
    const position = positions[index];
    const tower = createAssetTower(asset);
    tower.position.set(position.x, 0, position.z);
    assetGroup.add(tower);

    const pipe = createPipe(new THREE.Vector3(position.x, 1.1, position.z), new THREE.Vector3(-0.75, 1.25, 0.2), asset.pipeWidth, asset.glow);
    pipeGroup.add(pipe);

    const particlePath = createFlowParticles(position, asset);
    particlePath.forEach((particle) => {
      flowParticles.push(particle.userData);
      flowGroup.add(particle);
    });
  });

  if (model.shock > 0) {
    const weather = createWeather(model.shock);
    weatherGroup.add(weather);
  }
}

function createReservoir() {
  const group = new THREE.Group();
  const basinGeometry = new THREE.CylinderGeometry(2.55, 2.95, 0.84, 96, 1, true);
  const basinMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x102238,
    metalness: 0.2,
    roughness: 0.45,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
  });
  const basin = new THREE.Mesh(basinGeometry, basinMaterial);
  basin.position.y = 0.5;
  group.add(basin);

  const rimGeometry = new THREE.TorusGeometry(2.56, 0.035, 12, 120);
  const rimMaterial = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.35 });
  const rim = new THREE.Mesh(rimGeometry, rimMaterial);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.94;
  group.add(rim);

  const waterGeometry = new THREE.CylinderGeometry(2.34, 2.54, 1.18, 96);
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0,
    transmission: 0.18,
    transparent: true,
    opacity: 0.72,
  });
  const water = new THREE.Mesh(waterGeometry, waterMaterial);
  water.position.y = 0.54;
  group.add(water);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(3.15, 3.35, 0.2, 96),
    new THREE.MeshStandardMaterial({ color: 0x0b1728, roughness: 0.8 }),
  );
  base.position.y = 0.04;
  group.add(base);

  group.position.set(0, 0, 0);
  return { group, water };
}

function createAssetTower(asset) {
  const group = new THREE.Group();
  const color = asset.type.includes("间歇") ? 0xfb7185 : asset.type.includes("工厂") ? 0x8b5cf6 : asset.type.includes("租金") ? 0xf59e0b : 0x38bdf8;
  const foundation = new THREE.Mesh(
    new THREE.CylinderGeometry(asset.radius * 1.28, asset.radius * 1.48, 0.18 + asset.foundationStrength * 0.18, 32),
    new THREE.MeshStandardMaterial({ color: 0x132238, roughness: 0.76 }),
  );
  foundation.position.y = 0.12;
  group.add(foundation);

  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(asset.radius * 0.74, asset.radius, asset.height, 7),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.18, emissive: color, emissiveIntensity: asset.glow * 0.08 }),
  );
  tower.position.y = 0.28 + asset.height / 2;
  group.add(tower);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(asset.radius * 0.82, asset.radius * 0.82, 0.08, 32),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.34, emissive: color, emissiveIntensity: 0.08 }),
  );
  cap.position.y = 0.34 + asset.height;
  group.add(cap);

  if (asset.imbalance > 1.45) {
    const warning = new THREE.Mesh(
      new THREE.TorusGeometry(asset.radius * 1.05, 0.025, 8, 48),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.3 }),
    );
    warning.rotation.x = Math.PI / 2;
    warning.position.y = 0.42 + asset.height;
    group.add(warning);
  }

  return group;
}

function createPipe(from, to, width, glow) {
  const direction = to.clone().sub(from);
  const length = direction.length();
  const geometry = new THREE.CylinderGeometry(width, width, length, 16);
  const material = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.2,
    transparent: true,
    opacity: 0.58,
    emissive: 0x38bdf8,
    emissiveIntensity: glow * 0.18,
  });
  const pipe = new THREE.Mesh(geometry, material);
  pipe.position.copy(from.clone().add(to).multiplyScalar(0.5));
  pipe.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return pipe;
}

function createFlowParticles(position, asset) {
  const particles = [];
  const count = Math.max(6, Math.round(asset.pipeWidth * 85));
  for (let i = 0; i < count; i += 1) {
    const particle = new THREE.Mesh(
      new THREE.SphereGeometry(Math.max(0.035, asset.pipeWidth * 0.5), 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, emissive: 0x38bdf8, emissiveIntensity: 0.5 }),
    );
    particle.userData = {
      mesh: particle,
      start: new THREE.Vector3(position.x, 1.1, position.z),
      end: new THREE.Vector3(-0.75, 1.25, 0.2),
      phase: i / count,
      speed: 0.08 + asset.flowSpeed * 0.05,
      wave: asset.waveLevel,
    };
    particles.push(particle);
  }
  return particles;
}

function createRiver() {
  const geometry = new THREE.BoxGeometry(4.2, 0.08, 0.34);
  const material = new THREE.MeshStandardMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.72, emissive: 0x0891b2, emissiveIntensity: 0.2 });
  const river = new THREE.Mesh(geometry, material);
  river.position.set(-4.85, 0.54, -1.15);
  river.rotation.y = -0.18;
  return river;
}

function createOutlet() {
  const outletGroup = new THREE.Group();
  const channel = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.12, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xfb7185, transparent: true, opacity: 0.72, emissive: 0xbe123c, emissiveIntensity: 0.18 }),
  );
  channel.position.set(4.0, 0.52, 0.65);
  channel.rotation.y = 0.22;
  outletGroup.add(channel);
  const mouth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.46, 24),
    new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.45 }),
  );
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(2.72, 0.52, 0.35);
  outletGroup.add(mouth);
  return outletGroup;
}

function createPassiveLine() {
  const geometry = new THREE.TorusGeometry(2.78, 0.018, 8, 140);
  const material = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.2 });
  const line = new THREE.Mesh(geometry, material);
  line.rotation.x = Math.PI / 2;
  line.position.y = 1.35;
  return line;
}

function createTimeMarkers() {
  const group = new THREE.Group();
  [
    [-1.9, "5"],
    [-0.7, "10"],
    [0.65, "18"],
    [1.85, "R"],
  ].forEach(([x, label]) => {
    const marker = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72 }),
    );
    marker.position.set(x, 1.32, -2.25);
    group.add(marker);
    const float = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.08, 0.18),
      new THREE.MeshStandardMaterial({ color: label === "R" ? 0x34d399 : 0xfbbf24, roughness: 0.3 }),
    );
    float.position.set(x, 0.98, -2.25);
    group.add(float);
  });
  return group;
}

function createWeather(shock) {
  const group = new THREE.Group();
  for (let i = 0; i < 70 * shock; i += 1) {
    const drop = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.28, 0.018),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.38 }),
    );
    drop.position.set(random(-5.5, 5.5), random(2.2, 6.5), random(-3.6, 3.8));
    drop.rotation.z = -0.28;
    drop.userData.speed = random(0.018, 0.045);
    group.add(drop);
  }
  return group;
}

function layoutPositions(count) {
  if (count === 0) return [];
  const radius = count > 4 ? 5.0 : 4.4;
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI * 0.82 + (index / Math.max(1, count - 1)) * Math.PI * 0.86;
    return { x: Math.cos(angle) * radius - 0.5, z: Math.sin(angle) * radius + 0.6 };
  });
}

function resize() {
  const rect = dom.canvas.parentElement.getBoundingClientRect();
  renderer.setSize(rect.width, rect.height, false);
  camera.aspect = rect.width / rect.height;
  camera.updateProjectionMatrix();
}

function animate(time = 0) {
  requestAnimationFrame(animate);
  const t = time * 0.001;
  controls.update();
  reservoir.water.rotation.y = t * 0.06;
  reservoir.water.position.y += Math.sin(t * 1.6) * 0.0009;
  assetGroup.children.forEach((child, index) => {
    child.rotation.y = Math.sin(t * 0.35 + index) * 0.035;
  });
  flowParticles.forEach((particle) => {
    particle.phase = (particle.phase + particle.speed * 0.01) % 1;
    const p = particle.start.clone().lerp(particle.end, particle.phase);
    p.y += Math.sin((particle.phase + t) * Math.PI * 2) * particle.wave * 0.18;
    particle.mesh.position.copy(p);
  });
  weatherGroup.children.forEach((group) => {
    group.children.forEach((drop) => {
      drop.position.y -= drop.userData.speed;
      if (drop.position.y < 0.2) drop.position.y = random(3.4, 6.6);
    });
  });
  renderer.render(scene, camera);
}

function clearGroup(group) {
  while (group.children.length) {
    const child = group.children.pop();
    child.traverse((item) => {
      if (item.geometry) item.geometry.dispose();
      if (item.material) item.material.dispose();
    });
  }
}

function formatMoney(value) {
  return new Intl.NumberFormat("zh-CN", {
    style: "currency",
    currency: "CNY",
    maximumFractionDigits: 0,
  }).format(value);
}

function random(min, max) {
  return min + Math.random() * (max - min);
}
