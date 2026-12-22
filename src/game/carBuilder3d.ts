import * as THREE from 'three';
import { DEFAULT_CAR_TUNING } from './racingCatalog';
import { CarDef, CarTuning, DamageZone } from './racingTypes';

export interface BuiltCar3D {
  group: THREE.Group;
  bodyTiltGroup: THREE.Group; // pitches & rolls on suspension (or leans on moto)
  wheels: THREE.Mesh[];
  frontWheels: THREE.Group[];
  steeringWheel?: THREE.Group;
  cockpitEyeLocal: THREE.Vector3;
  hoodEyeLocal: THREE.Vector3;
  headlightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  beamGroup: THREE.Group;
  nitroFlames: THREE.Mesh[];
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  dashCanvas?: HTMLCanvasElement;
  dashCtx?: CanvasRenderingContext2D;
  dashTex?: THREE.CanvasTexture;
  driverGroup: THREE.Group;
  wheelRadius: number;
  damageZones: Record<DamageZone, THREE.Mesh[]>;
  allDentMeshes: THREE.Mesh[];
  hoodMesh?: THREE.Mesh;
  frontBumperMesh?: THREE.Mesh;
  rearBumperMesh?: THREE.Mesh;
  headlightBaseIntensity: number;
  dentLevels: Record<DamageZone, number>;
}

function registerDentMesh(mesh: THREE.Mesh) {
  const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
  if (posAttr && !mesh.userData.origVerts) {
    mesh.userData.origVerts = new Float32Array(posAttr.array);
  }
  mesh.userData.basePos = mesh.position.clone();
  mesh.userData.baseRot = mesh.rotation.clone();
}

export function applyCarDent(
  car: BuiltCar3D,
  zone: DamageZone,
  amount01: number,
  bodyHealthPct: number
) {
  const clamped = Math.max(0.08, Math.min(1, amount01));
  car.dentLevels[zone] = Math.min(1, car.dentLevels[zone] + clamped);
  const dmg = car.dentLevels[zone];

  // Push vertices inward & crumple along impact face
  const targets = car.damageZones[zone];
  for (const mesh of targets) {
    const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    const orig = mesh.userData.origVerts as Float32Array | undefined;
    if (!posAttr || !orig) continue;

    const arr = posAttr.array as Float32Array;
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    const minX = bb ? bb.min.x : -0.5;
    const maxX = bb ? bb.max.x : 0.5;
    const minZ = bb ? bb.min.z : -0.5;
    const maxZ = bb ? bb.max.z : 0.5;

    for (let i = 0; i < arr.length; i += 3) {
      const ox = orig[i];
      const oy = orig[i + 1];
      const oz = orig[i + 2];

      let weight = 0;
      let dx = 0;
      let dy = 0;
      let dz = 0;

      if (zone === 'front') {
        const u = Math.max(0, (ox - minX) / Math.max(0.1, maxX - minX));
        weight = u * u;
        dx = -dmg * 0.28 * weight;
        dy = Math.sin(oz * 9 + oy * 7) * dmg * 0.08 * weight;
      } else if (zone === 'rear') {
        const u = Math.max(0, (maxX - ox) / Math.max(0.1, maxX - minX));
        weight = u * u;
        dx = dmg * 0.26 * weight;
        dy = Math.sin(oz * 8 + oy * 6) * dmg * 0.08 * weight;
      } else if (zone === 'left') {
        const u = Math.max(0, (maxZ - oz) / Math.max(0.1, maxZ - minZ));
        weight = u;
        dz = dmg * 0.19 * weight;
        dy = Math.cos(ox * 6 + oy * 8) * dmg * 0.07 * weight;
      } else {
        const u = Math.max(0, (oz - minZ) / Math.max(0.1, maxZ - minZ));
        weight = u;
        dz = -dmg * 0.19 * weight;
        dy = Math.cos(ox * 6 + oy * 8) * dmg * 0.07 * weight;
      }

      const crease = Math.sin(ox * 13 + oy * 17 + oz * 11) * dmg * 0.05 * weight;
      arr[i] = ox + dx + crease;
      arr[i + 1] = oy + dy + Math.abs(crease) * 0.45;
      arr[i + 2] = oz + dz + crease;
    }
    posAttr.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  // Twist bumpers & pop hood open progressively so dents read clearly at racing distance
  if (zone === 'front') {
    if (car.frontBumperMesh && car.frontBumperMesh.userData.basePos) {
      const bp = car.frontBumperMesh.userData.basePos as THREE.Vector3;
      const br = car.frontBumperMesh.userData.baseRot as THREE.Euler;
      car.frontBumperMesh.position.set(bp.x - dmg * 0.11, bp.y - dmg * 0.07, bp.z);
      car.frontBumperMesh.rotation.set(br.x + dmg * 0.18, br.y, br.z - dmg * 0.14);
    }
    if (car.hoodMesh && car.hoodMesh.userData.basePos) {
      const bp = car.hoodMesh.userData.basePos as THREE.Vector3;
      const br = car.hoodMesh.userData.baseRot as THREE.Euler;
      car.hoodMesh.position.set(bp.x - dmg * 0.05, bp.y + dmg * 0.06, bp.z);
      car.hoodMesh.rotation.set(br.x, br.y, br.z + dmg * 0.12);
    }
  } else if (zone === 'rear') {
    if (car.rearBumperMesh && car.rearBumperMesh.userData.basePos) {
      const bp = car.rearBumperMesh.userData.basePos as THREE.Vector3;
      const br = car.rearBumperMesh.userData.baseRot as THREE.Euler;
      car.rearBumperMesh.position.set(bp.x + dmg * 0.1, bp.y - dmg * 0.08, bp.z);
      car.rearBumperMesh.rotation.set(br.x - dmg * 0.2, br.y, br.z + dmg * 0.14);
    }
  }

  // Damage headlights when front is hit or totaled
  if (bodyHealthPct <= 0) {
    car.headlightMat.emissiveIntensity = 0.02;
    car.beamGroup.visible = false;
  } else if (car.dentLevels.front > 0.45) {
    car.headlightMat.emissiveIntensity = car.headlightBaseIntensity * 0.35;
  }
}

export function repairCarDents(car: BuiltCar3D, nightMode: boolean) {
  car.dentLevels = { front: 0, rear: 0, left: 0, right: 0 };
  for (const mesh of car.allDentMeshes) {
    const posAttr = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    const orig = mesh.userData.origVerts as Float32Array | undefined;
    if (posAttr && orig) {
      (posAttr.array as Float32Array).set(orig);
      posAttr.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    if (mesh.userData.basePos) {
      mesh.position.copy(mesh.userData.basePos as THREE.Vector3);
    }
    if (mesh.userData.baseRot) {
      mesh.rotation.copy(mesh.userData.baseRot as THREE.Euler);
    }
  }
  car.headlightMat.emissiveIntensity = car.headlightBaseIntensity;
  car.beamGroup.visible = nightMode;
}

export function createContactShadowTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.68)');
  grad.addColorStop(0.65, 'rgba(0,0,0,0.24)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTex(): THREE.CanvasTexture {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTex();
  return sharedShadowTex;
}

function buildDriverMesh(helmetColor: string, suitColor: string): THREE.Group {
  const g = new THREE.Group();
  const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.78 });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: helmetColor,
    roughness: 0.18,
    metalness: 0.2,
    clearcoat: 0.9,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    roughness: 0.08,
    metalness: 0.85,
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.42), suitMat);
  torso.position.set(0, 0.26, 0);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), helmetMat);
  helmet.position.set(0.02, 0.65, 0);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.24), visorMat);
  visor.position.set(0.13, 0.66, 0);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.09), suitMat);
  armL.position.set(0.18, 0.4, -0.2);
  armL.rotation.z = 0.25;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.09), suitMat);
  armR.position.set(0.18, 0.4, 0.2);
  armR.rotation.z = 0.25;

  g.add(torso, helmet, visor, armL, armR);
  return g;
}

export interface DashboardTelemetry {
  odometerKm: number;
  tripKm: number;
  fuelPct: number;
  bodyHealthPct?: number;
  tires: [number, number, number, number];
  punctured: [boolean, boolean, boolean, boolean];
  inPitZone: boolean;
}

export function updateCarLiveDashboard(
  car: BuiltCar3D,
  kmh: number,
  rpmNorm: number,
  gear: string,
  nitroPct: number,
  telemetry?: DashboardTelemetry
) {
  if (!car.dashCtx || !car.dashTex) return;
  const ctx = car.dashCtx;
  const w = 512;
  const h = 160;
  ctx.fillStyle = '#060a0f';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, w - 4, h - 4);

  // Shift lights bar across top
  const shiftLeds = 10;
  for (let i = 0; i < shiftLeds; i++) {
    const lit = rpmNorm >= (i + 1) / (shiftLeds + 0.5);
    ctx.fillStyle = !lit
      ? '#17202b'
      : i >= 8
        ? '#ef4444'
        : i >= 5
          ? '#f59e0b'
          : '#22c55e';
    ctx.fillRect(148 + i * 22, 8, 18, 6);
  }

  const drawDial = (cx: number, cy: number, r: number, val01: number, color: string, label: string, subVal: string) => {
    const a0 = Math.PI * 0.78;
    const a1 = Math.PI * 2.22;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.strokeStyle = '#1a2332';
    ctx.lineWidth = 10;
    ctx.stroke();

    const clamped = Math.max(0, Math.min(1, val01));
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * clamped);
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.stroke();

    const na = a0 + (a1 - a0) * clamped;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(na) * (r - 8), cy + Math.sin(na) * (r - 8));
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(subVal, cx, cy + 20);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px monospace';
    ctx.fillText(label, cx, cy + r * 0.76);
  };

  const rpmDisplay = Math.round(1000 + rpmNorm * 7500);
  drawDial(78, 86, 54, rpmNorm, rpmNorm > 0.85 ? '#ef4444' : '#38bdf8', 'RPM', `${(rpmDisplay / 1000).toFixed(1)}k`);
  drawDial(434, 86, 54, kmh / 380, '#f59e0b', 'KM/H', `${Math.round(kmh)}`);

  // Center cluster: Digital Speed & Gear
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(kmh)}`, 234, 52);

  ctx.fillStyle = gear === 'R' ? '#f87171' : gear === 'N' ? '#ffffff' : '#4ade80';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(gear, 304, 52);

  const odoKm = telemetry?.odometerKm ?? 0;
  const tripKm = telemetry?.tripKm ?? 0;
  const fuelPct = telemetry?.fuelPct ?? 100;
  const tires = telemetry?.tires ?? [100, 100, 100, 100];
  const punctured = telemetry?.punctured ?? [false, false, false, false];

  // Odometer & Trip readout
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(156, 62, 200, 26);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(156, 62, 200, 26);
  ctx.fillStyle = '#f59e0b';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`ODO ${odoKm.toFixed(1).padStart(7, '0')}`, 163, 79);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'right';
  ctx.fillText(`TRIP ${tripKm.toFixed(1)}`, 349, 79);

  // Fuel bar
  const f01 = Math.max(0, Math.min(1, fuelPct / 100));
  ctx.fillStyle = fuelPct < 20 ? '#ef4444' : '#94a3b8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(telemetry?.inPitZone ? 'PIT GAS' : 'GAS', 156, 106);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(204, 96, 114, 11);
  ctx.fillStyle = fuelPct < 20 ? '#ef4444' : fuelPct < 45 ? '#f59e0b' : '#22c55e';
  ctx.fillRect(204, 96, 114 * f01, 11);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(fuelPct)}%`, 356, 106);

  const n01 = Math.max(0, Math.min(1, nitroPct / 100));
  const bodyHealth = telemetry?.bodyHealthPct ?? 100;
  ctx.fillStyle = bodyHealth <= 0 ? '#ef4444' : bodyHealth < 45 ? '#f59e0b' : '#22d3ee';
  ctx.textAlign = 'left';
  ctx.fillText(bodyHealth < 65 ? 'DAÑO' : 'N2O', 156, 125);
  const barVal = bodyHealth < 65 ? Math.max(0, bodyHealth / 100) : n01;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(204, 115, 114, 10);
  ctx.fillStyle =
    bodyHealth < 35
      ? '#ef4444'
      : bodyHealth < 65
        ? '#f59e0b'
        : '#06b6d4';
  ctx.fillRect(204, 115, 114 * barVal, 10);
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(bodyHealth < 65 ? bodyHealth : nitroPct)}%`, 356, 125);

  // 4 Tires mini status bar at bottom
  const tireLabels = ['DI', 'DD', 'TI', 'TD'];
  for (let ti = 0; ti < 4; ti++) {
    const tx = 156 + ti * 51;
    const isPunc = punctured[ti];
    const hp = tires[ti];
    ctx.fillStyle = isPunc ? '#7f1d1d' : '#111827';
    ctx.fillRect(tx, 132, 46, 19);
    ctx.strokeStyle = isPunc ? '#ef4444' : hp < 35 ? '#f59e0b' : '#22c55e';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx, 132, 46, 19);
    ctx.fillStyle = isPunc ? '#fca5a5' : hp < 35 ? '#fde047' : '#86efac';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(isPunc ? `${tireLabels[ti]}:X` : `${tireLabels[ti]} ${Math.round(hp)}`, tx + 23, 145);
  }

  car.dashTex.needsUpdate = true;
}

export function buildCar3D(
  def: CarDef,
  colorHex: string,
  options: {
    isPlayer?: boolean;
    isSoftwareGl?: boolean;
    nightMode?: boolean;
    helmetColor?: string;
    tuning?: CarTuning;
  } = {}
): BuiltCar3D {
  const {
    isPlayer = false,
    isSoftwareGl = false,
    nightMode = false,
    helmetColor = '#f8fafc',
    tuning = DEFAULT_CAR_TUNING,
  } = options;

  const group = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  // Suspension lowering drop (-4cm / -8cm)
  const suspDrop = tuning.suspensionLevel === 2 ? -0.09 : tuning.suspensionLevel === 1 ? -0.045 : 0;
  bodyTiltGroup.position.y = suspDrop;
  group.add(bodyTiltGroup);

  const len = def.length;
  const wid = def.width;
  const shape = def.shape;

  const isMoto = shape === 'moto';
  const isFormula = shape === 'formula';
  const isTruck = shape === 'truck';
  const isPickup = shape === 'pickup';
  const isSuv = shape === 'suv';
  const isHumvee = shape === 'humvee';
  const isSport = shape === 'sport' || shape === 'hyper' || shape === 'drift';
  const isHyper = shape === 'hyper';
  const isRally = shape === 'rally';
  const isMuscle = shape === 'muscle';
  const isPolice = shape === 'police';
  const isTaxi = shape === 'taxi';

  // Contact shadow grounded at Y=0.03
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(len + 1.3, wid + 1.1),
    new THREE.MeshBasicMaterial({
      map: getShadowTex(),
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  // Underglow Neon
  if (tuning.neon !== 'none') {
    const neonColor = new THREE.Color(tuning.neon);
    const underMat = new THREE.MeshBasicMaterial({
      color: neonColor,
      transparent: true,
      opacity: nightMode ? 0.55 : 0.35,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const underGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(len * 0.92, wid * 1.25),
      underMat
    );
    underGlow.rotation.x = -Math.PI / 2;
    underGlow.position.y = 0.04;
    group.add(underGlow);

    const railMat = new THREE.MeshBasicMaterial({ color: neonColor });
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(len * 0.56, 0.035, 0.04),
        railMat
      );
      rail.position.set(0, 0.16, side * (wid * 0.46));
      bodyTiltGroup.add(rail);
    }
  }

  // Materials with calibrated PBR roughness/metalness contrast + PaintFinish tuning
  const finish = tuning.finish;
  const bodyMat =
    finish === 'matte'
      ? new THREE.MeshStandardMaterial({
          color: colorHex,
          roughness: 0.82,
          metalness: 0.12,
        })
      : finish === 'chrome'
        ? new THREE.MeshPhysicalMaterial({
            color: colorHex,
            roughness: 0.06,
            metalness: 0.98,
            clearcoat: 1.0,
            clearcoatRoughness: 0.04,
          })
        : finish === 'pearl'
          ? new THREE.MeshPhysicalMaterial({
              color: colorHex,
              roughness: 0.14,
              metalness: 0.48,
              clearcoat: 1.0,
              clearcoatRoughness: 0.08,
              iridescence: 0.85,
              iridescenceIOR: 1.45,
            })
          : new THREE.MeshPhysicalMaterial({
              color: colorHex,
              roughness: isHumvee ? 0.58 : 0.22,
              metalness: isHumvee ? 0.22 : 0.55,
              clearcoat: 0.85,
              clearcoatRoughness: 0.12,
            });

  const accentMat = new THREE.MeshStandardMaterial({
    color: def.accentColor,
    roughness: 0.32,
    metalness: 0.4,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x171b22,
    roughness: 0.58,
    metalness: 0.22,
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: isSport || isHyper ? 0x451218 : 0x22262e,
    roughness: 0.88,
    metalness: 0.04,
  });

  const tintOpacity = tuning.tint === 'limo' ? 0.88 : tuning.tint === 'smoke' ? 0.48 : 0.22;
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: tuning.tint === 'limo' ? 0x05070a : 0x0f172a,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: tintOpacity,
    depthWrite: false,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x141619,
    roughness: 0.92,
    metalness: 0.04,
  });

  const rimColorMap: Record<CarTuning['rims'], number> = {
    silver: 0xcbd5e1,
    black: 0x18181b,
    gold: 0xfacc15,
    bronze: 0xb45309,
    chrome: 0xf8fafc,
  };
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColorMap[tuning.rims] ?? (isRally ? 0xfacc15 : 0xcbd5e1),
    roughness: tuning.rims === 'black' ? 0.48 : tuning.rims === 'chrome' ? 0.06 : 0.2,
    metalness: tuning.rims === 'black' ? 0.5 : tuning.rims === 'chrome' ? 0.98 : 0.86,
  });

  const caliperColor =
    tuning.brakesLevel >= 2 ? 0xfacc15 : tuning.brakesLevel === 1 ? 0xef4444 : 0x64748b;
  const caliperMat = new THREE.MeshStandardMaterial({
    color: caliperColor,
    roughness: 0.35,
    metalness: 0.5,
  });

  // Live dashboard texture for player (and static crisp cluster for AI)
  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 512;
  dashCanvas.height = 160;
  const dashCtx = dashCanvas.getContext('2d')!;
  const dashTex = new THREE.CanvasTexture(dashCanvas);
  dashTex.colorSpace = THREE.SRGBColorSpace;
  const dashMat = new THREE.MeshStandardMaterial({
    map: dashTex,
    emissiveMap: dashTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.92,
    roughness: 0.28,
  });

  const wheels: THREE.Mesh[] = [];
  const frontWheels: THREE.Group[] = [];
  const nitroFlames: THREE.Mesh[] = [];
  let steeringWheel: THREE.Group | undefined;
  const cockpitEyeLocal = new THREE.Vector3(0, 1.35, 0);
  const hoodEyeLocal = new THREE.Vector3(len * 0.16, 1.16, 0);
  const driverSeatPos = new THREE.Vector3(0, 0.6, 0);

  const damageZones: Record<DamageZone, THREE.Mesh[]> = {
    front: [],
    rear: [],
    left: [],
    right: [],
  };
  const allDentMeshes: THREE.Mesh[] = [];
  let hoodMesh: THREE.Mesh | undefined;
  let frontBumperMesh: THREE.Mesh | undefined;
  let rearBumperMesh: THREE.Mesh | undefined;

  const trackDentMesh = (mesh: THREE.Mesh, zones: DamageZone[]) => {
    registerDentMesh(mesh);
    allDentMeshes.push(mesh);
    for (const z of zones) {
      damageZones[z].push(mesh);
    }
  };

  const id = def.id;
  const isBugatti = id.includes('bugatti') || id.includes('chiron');
  const isF40 = id.includes('f40');
  const isLambo = id.includes('lamborghini') || id.includes('huracan');
  const isMcLaren = id.includes('mclaren') || id.includes('vipera') || id.includes('valkyrie') || id.includes('volt');
  const isPorsche = id.includes('porsche') || id.includes('gt3') || id.includes('monza');
  const isSupra = id.includes('supra');
  const isR34 = id.includes('r34') || id.includes('gtr');
  const isRx7 = id.includes('rx7');
  const isMiata = id.includes('mx5') || id.includes('miata');
  const isBmw = id.includes('bmw') || id.includes('m3');
  const isHellcat = id.includes('hellcat') || id.includes('charger');
  const isMustang = id.includes('gt500') || id.includes('mustang');
  const isSubaru = id.includes('subaru') || id.includes('wrx');
  const isEvo = id.includes('evo');

  const extrudeSideProfile = (
    pts: Array<[number, number]>,
    widthZ: number,
    bevel = 0.032
  ) => {
    const sh = new THREE.Shape();
    pts.forEach(([px, py], i) => {
      if (i === 0) sh.moveTo(px, py);
      else sh.lineTo(px, py);
    });
    sh.closePath();
    const depth = Math.max(0.06, widthZ - bevel * 2);
    const geo = new THREE.ExtrudeGeometry(sh, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      steps: 3,
      curveSegments: 6,
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.computeVertexNormals();
    return geo;
  };

  const wRadius = isMoto
    ? 0.38
    : isTruck
      ? 0.58
      : isPickup || isHumvee || isSuv
        ? 0.49
        : isFormula
          ? 0.42
          : isHyper || isSport
            ? 0.4
            : 0.41;

  if (isMoto) {
    // Superbike sculpted fairing, tank, forks, dual exhaust
    const frame = new THREE.Mesh(
      extrudeSideProfile(
        [
          [-len * 0.34, 0.42],
          [len * 0.24, 0.46],
          [len * 0.16, 0.72],
          [-len * 0.3, 0.68],
        ],
        wid * 0.4,
        0.02
      ),
      carbonMat
    );
    frame.castShadow = !isSoftwareGl;

    const fairing = new THREE.Mesh(
      extrudeSideProfile(
        [
          [len * 0.02, 0.48],
          [len * 0.44, 0.56],
          [len * 0.34, 0.96],
          [len * 0.08, 0.98],
        ],
        wid * 0.54,
        0.025
      ),
      bodyMat
    );
    fairing.castShadow = !isSoftwareGl;
    hoodMesh = fairing;
    trackDentMesh(fairing, ['front']);

    const tank = new THREE.Mesh(
      extrudeSideProfile(
        [
          [-len * 0.06, 0.76],
          [len * 0.18, 0.8],
          [len * 0.12, 1.02],
          [-len * 0.08, 0.96],
        ],
        wid * 0.48,
        0.025
      ),
      bodyMat
    );

    const seat = new THREE.Mesh(new THREE.BoxGeometry(len * 0.34, 0.12, wid * 0.36), seatMat);
    seat.position.set(-len * 0.19, 0.82, 0);

    const tail = new THREE.Mesh(
      extrudeSideProfile(
        [
          [-len * 0.24, 0.76],
          [-len * 0.48, 0.94],
          [-len * 0.44, 1.04],
          [-len * 0.2, 0.86],
        ],
        wid * 0.32,
        0.015
      ),
      bodyMat
    );
    trackDentMesh(tail, ['rear']);

    const forkPivot = new THREE.Group();
    forkPivot.position.set(len * 0.28, 0.94, 0);
    for (const fz of [-0.1, 0.1]) {
      const forkTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.62, 8), rimMat);
      forkTube.position.set(0.07, -0.25, fz);
      forkTube.rotation.z = -0.36;
      forkPivot.add(forkTube);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, wid * 0.95, 8), carbonMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(-0.04, 0.06, 0);
    const dashPod = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.24), dashMat);
    dashPod.position.set(0.06, 0.12, 0);
    dashPod.rotation.z = -0.4;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.36), glassMat);
    visor.position.set(0.14, 0.22, 0);
    visor.rotation.z = -0.58;
    visor.renderOrder = 4;
    forkPivot.add(bar, dashPod, visor);
    steeringWheel = forkPivot;

    bodyTiltGroup.add(frame, fairing, tank, seat, tail, forkPivot);
    cockpitEyeLocal.set(-len * 0.08, 1.38, 0);
    hoodEyeLocal.set(len * 0.22, 1.12, 0);
    driverSeatPos.set(-len * 0.18, 0.84, 0);
  } else if (isFormula) {
    // Open-wheel Formula 1 single seater with sculpted nosecone & sidepod undercuts
    const floorY = 0.2;
    const tub = new THREE.Mesh(
      extrudeSideProfile(
        [
          [-len * 0.36, floorY + 0.04],
          [len * 0.24, floorY + 0.05],
          [len * 0.22, floorY + 0.44],
          [-len * 0.12, floorY + 0.52],
          [-len * 0.38, floorY + 0.34],
        ],
        wid * 0.34,
        0.025
      ),
      bodyMat
    );
    tub.castShadow = !isSoftwareGl;

    const nose = new THREE.Mesh(
      extrudeSideProfile(
        [
          [len * 0.16, floorY + 0.08],
          [len * 0.5, floorY + 0.07],
          [len * 0.49, floorY + 0.16],
          [len * 0.16, floorY + 0.42],
        ],
        wid * 0.22,
        0.02
      ),
      bodyMat
    );
    nose.castShadow = !isSoftwareGl;
    hoodMesh = nose;

    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, wid * 1.08, 3, 1, 4), accentMat);
    frontWing.position.set(len * 0.48, floorY + 0.05, 0);
    frontBumperMesh = frontWing;

    for (const sz of [-1, 1]) {
      const endPlateF = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.035), bodyMat);
      endPlateF.position.set(len * 0.48, floorY + 0.13, sz * (wid * 0.54));
      bodyTiltGroup.add(endPlateF);
    }

    const sidepodGeo = extrudeSideProfile(
      [
        [-len * 0.3, floorY + 0.08],
        [len * 0.08, floorY + 0.12],
        [len * 0.1, floorY + 0.38],
        [-len * 0.26, floorY + 0.28],
      ],
      wid * 0.24,
      0.025
    );
    const sidepodL = new THREE.Mesh(sidepodGeo, bodyMat);
    sidepodL.position.z = -wid * 0.26;
    const sidepodR = new THREE.Mesh(sidepodGeo, bodyMat);
    sidepodR.position.z = wid * 0.26;

    const airbox = new THREE.Mesh(
      extrudeSideProfile(
        [
          [-len * 0.28, floorY + 0.38],
          [-0.1, floorY + 0.44],
          [-0.12, floorY + 0.78],
          [-len * 0.36, floorY + 0.52],
        ],
        0.28,
        0.02
      ),
      bodyMat
    );
    const tCam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.32), carbonMat);
    tCam.position.set(-0.18, floorY + 0.84, 0);

    // Halo safety hoop
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 8, 14, Math.PI * 1.25), carbonMat);
    halo.rotation.x = Math.PI / 2;
    halo.rotation.z = -Math.PI * 0.12;
    halo.position.set(0.18, floorY + 0.56, 0);

    // Formula rear wing
    const wingPylonL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.5, 0.05), carbonMat);
    wingPylonL.position.set(-len * 0.44, floorY + 0.48, -0.24);
    const wingPylonR = wingPylonL.clone();
    wingPylonR.position.z = 0.24;
    const rearWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, wid * 0.96, 3, 1, 4), accentMat);
    rearWing.position.set(-len * 0.46, floorY + 0.74, 0);
    rearBumperMesh = rearWing;
    const rearPlateL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.04), bodyMat);
    rearPlateL.position.set(-len * 0.46, floorY + 0.67, -wid * 0.48);
    const rearPlateR = rearPlateL.clone();
    rearPlateR.position.z = wid * 0.48;

    trackDentMesh(nose, ['front']);
    trackDentMesh(frontWing, ['front']);
    trackDentMesh(sidepodL, ['left']);
    trackDentMesh(sidepodR, ['right']);
    trackDentMesh(tub, ['rear']);
    trackDentMesh(rearWing, ['rear']);

    const wheelTilt = new THREE.Group();
    wheelTilt.position.set(0.32, floorY + 0.45, 0);
    const wheelSpinner = new THREE.Group();
    const fRim = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.19, 0.3), carbonMat);
    const fDash = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.2), dashMat);
    fDash.position.x = -0.01;
    wheelSpinner.add(fRim, fDash);
    wheelTilt.add(wheelSpinner);
    steeringWheel = wheelSpinner;

    bodyTiltGroup.add(
      tub,
      nose,
      frontWing,
      sidepodL,
      sidepodR,
      airbox,
      tCam,
      halo,
      wingPylonL,
      wingPylonR,
      rearWing,
      rearPlateL,
      rearPlateR,
      wheelTilt
    );

    cockpitEyeLocal.set(-0.08, floorY + 0.76, 0);
    hoodEyeLocal.set(0.65, floorY + 0.62, 0);
    driverSeatPos.set(-0.08, floorY + 0.14, 0);
  } else {
    // Distinct sculpted full-bodied cars, supercars, muscle, rally, pickups, SUVs & trucks
    const floorY = isPickup || isHumvee || isSuv ? 0.46 : isTruck ? 0.54 : isHyper ? 0.21 : isSport ? 0.24 : 0.28;
    const bodyH = isTruck
      ? 1.06
      : isHumvee
        ? 0.74
        : isSuv
          ? 0.76
          : isPickup
            ? 0.72
            : isHyper
              ? 0.47
              : isSport
                ? 0.53
                : isMuscle
                  ? 0.64
                  : 0.65;
    const cabH = isTruck
      ? 1.06
      : isHumvee || isSuv
        ? 0.74
        : isHyper
          ? 0.46
          : isMiata
            ? 0.36
            : isSport
              ? 0.5
              : 0.64;
    const beltY = floorY + bodyH;
    const isCabForward = isHyper && !isF40;
    const cabLen = isTruck
      ? len * 0.4
      : isPickup
        ? len * 0.42
        : isCabForward
          ? len * 0.48
          : isSuv || isHumvee
            ? len * 0.6
            : len * 0.52;
    const cabX = isTruck
      ? len * 0.2
      : isPickup
        ? len * 0.09
        : isCabForward
          ? len * 0.04
          : isPorsche
            ? 0.02
            : -len * 0.04;
    const hoodStart = cabX + cabLen / 2;
    const hoodEnd = len / 2;
    const hoodLen = Math.max(0.45, hoodEnd - hoodStart);
    const rearStart = -len / 2;
    const rearEnd = cabX - cabLen / 2;
    const rearLen = Math.max(0.4, rearEnd - rearStart);

    // Floor pan, front bumper / splitter & rear bumper / diffuser
    const floorPan = new THREE.Mesh(new THREE.BoxGeometry(len * 0.94, 0.12, wid * 0.92), carbonMat);
    floorPan.position.set(0, floorY, 0);
    floorPan.receiveShadow = true;

    const frontBumperH = isHyper ? 0.16 : isPickup || isHumvee || isTruck ? 0.28 : 0.21;
    const frontBumper = new THREE.Mesh(
      new THREE.BoxGeometry(isTruck ? 0.3 : 0.22, frontBumperH, wid * (isHyper ? 0.98 : 1.01), 2, 2, 4),
      isPickup || isHumvee ? carbonMat : bodyMat
    );
    frontBumper.position.set(len / 2 + 0.02, floorY + frontBumperH * 0.45, 0);
    frontBumperMesh = frontBumper;

    const rearBumper = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, frontBumperH, wid * 1.0, 2, 2, 4),
      carbonMat
    );
    rearBumper.position.set(-len / 2 - 0.02, floorY + frontBumperH * 0.45, 0);
    rearBumperMesh = rearBumper;
    trackDentMesh(frontBumper, ['front']);
    trackDentMesh(rearBumper, ['rear']);
    bodyTiltGroup.add(floorPan, frontBumper, rearBumper);

    // Body Kit: Sport Splitter + Side Skirts + Widebody Fender Flares
    const hasSportKit = isSport || isHyper || tuning.bodyKit === 'sport' || tuning.bodyKit === 'wide';
    if (hasSportKit && !isTruck && !isPickup && !isHumvee) {
      const kitW = tuning.bodyKit === 'wide' ? wid * 1.08 : wid * 1.03;
      const splitter = new THREE.Mesh(
        new THREE.BoxGeometry(tuning.bodyKit === 'wide' ? 0.42 : 0.32, 0.045, kitW),
        carbonMat
      );
      splitter.position.set(len / 2 + 0.08, floorY + 0.015, 0);
      const skirtL = new THREE.Mesh(
        new THREE.BoxGeometry(cabLen * 1.08, 0.07, tuning.bodyKit === 'wide' ? 0.2 : 0.12),
        carbonMat
      );
      skirtL.position.set(cabX, floorY + 0.035, -wid * (tuning.bodyKit === 'wide' ? 0.52 : 0.49));
      const skirtR = skirtL.clone();
      skirtR.position.z = -skirtL.position.z;
      bodyTiltGroup.add(splitter, skirtL, skirtR);
    }

    if (tuning.bodyKit === 'wide' || isHumvee || isRally || isBmw || isF40) {
      const archPositions = [
        [len * 0.32, -wid * 0.5],
        [len * 0.32, wid * 0.5],
        [-len * 0.32, -wid * 0.5],
        [-len * 0.32, wid * 0.5],
      ];
      for (const [ax, az] of archPositions) {
        const arch = new THREE.Mesh(
          new THREE.BoxGeometry(isHumvee ? 1.05 : 0.88, isHumvee ? 0.32 : 0.24, 0.14),
          isHumvee ? carbonMat : bodyMat
        );
        arch.position.set(ax, floorY + (isHumvee ? 0.32 : 0.22), az);
        bodyTiltGroup.add(arch);
      }
    }

    if (tuning.engineLevel >= 2 || isEvo || isR34 || isSupra) {
      const intercooler = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.2, wid * 0.48),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.24, metalness: 0.9 })
      );
      intercooler.position.set(len / 2 + 0.06, floorY + 0.13, 0);
      bodyTiltGroup.add(intercooler);
    }

    // 1. SCULPTED HOOD / NOSE PROFILE (unique per car model/shape!)
    const hoodMat = tuning.livery === 'twotone' ? carbonMat : bodyMat;
    let nosePts: Array<[number, number]>;
    if (isTruck) {
      // Flat tall semi cab nose
      nosePts = [
        [hoodStart, floorY + 0.05],
        [hoodEnd, floorY + 0.06],
        [hoodEnd - 0.05, floorY + bodyH * 0.92],
        [hoodStart, beltY],
      ];
    } else if (isHumvee) {
      // Angled military armored hood
      nosePts = [
        [hoodStart, floorY + 0.06],
        [hoodEnd, floorY + 0.12],
        [hoodEnd - 0.06, beltY - 0.12],
        [hoodStart, beltY],
      ];
    } else if (isPickup || isSuv) {
      // Bold high truck/SUV hood
      nosePts = [
        [hoodStart, floorY + 0.06],
        [hoodEnd, floorY + 0.1],
        [hoodEnd - 0.08, beltY - 0.1],
        [hoodStart, beltY],
      ];
    } else if (isLambo || isMcLaren || isF40 || isHyper) {
      // Razor-low supercar / hypercar wedge nose
      const tipY = floorY + 0.13;
      const midY = floorY + bodyH * (isF40 ? 0.56 : 0.62);
      nosePts = [
        [hoodStart, floorY + 0.03],
        [hoodEnd + 0.04, floorY + 0.04],
        [hoodEnd + 0.02, tipY],
        [hoodStart + hoodLen * 0.52, midY],
        [hoodStart, beltY],
      ];
    } else if (isPorsche) {
      // Iconic low sloping 911 nose dipping between frog-eye fenders
      nosePts = [
        [hoodStart, floorY + 0.03],
        [hoodEnd + 0.02, floorY + 0.05],
        [hoodEnd, floorY + 0.18],
        [hoodStart + hoodLen * 0.55, floorY + bodyH * 0.62],
        [hoodStart, beltY],
      ];
    } else if (isMuscle) {
      // Long flat intimidating muscle car hood
      nosePts = [
        [hoodStart, floorY + 0.05],
        [hoodEnd + 0.02, floorY + 0.08],
        [hoodEnd, beltY - 0.09],
        [hoodStart, beltY + 0.02],
      ];
    } else if (isSport || isMiata) {
      // Sleek curved coupe / roadster hood
      nosePts = [
        [hoodStart, floorY + 0.04],
        [hoodEnd + 0.02, floorY + 0.06],
        [hoodEnd - 0.04, floorY + bodyH * 0.54],
        [hoodStart + hoodLen * 0.48, beltY - 0.07],
        [hoodStart, beltY],
      ];
    } else {
      // Rally / Sedan / Taxi / Police sloped front hood
      nosePts = [
        [hoodStart, floorY + 0.05],
        [hoodEnd, floorY + 0.08],
        [hoodEnd - 0.04, floorY + bodyH * 0.68],
        [hoodStart + hoodLen * 0.42, beltY - 0.05],
        [hoodStart, beltY],
      ];
    }

    const hood = new THREE.Mesh(extrudeSideProfile(nosePts, wid * 0.98, 0.035), hoodMat);
    hood.castShadow = !isSoftwareGl;
    hood.receiveShadow = true;
    hoodMesh = hood;
    trackDentMesh(hood, ['front']);
    bodyTiltGroup.add(hood);

    // Porsche 911 raised front fender pods (so the hood dips cleanly between round headlights!)
    if (isPorsche) {
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(
          extrudeSideProfile(
            [
              [hoodStart + 0.05, floorY + 0.16],
              [hoodEnd - 0.04, floorY + 0.16],
              [hoodEnd - 0.1, floorY + bodyH * 0.72],
              [hoodStart + 0.05, beltY - 0.02],
            ],
            wid * 0.25,
            0.025
          ),
          bodyMat
        );
        pod.position.z = side * (wid * 0.36);
        bodyTiltGroup.add(pod);
      }
    }

    // Model-Specific Hood Scoops / Superchargers / Grilles / Push-Bars
    const hoodMidX = hoodStart + hoodLen * 0.45;
    if (id === 'centenario_v8' || id === 'v8_charger' || tuning.engineLevel === 3) {
      const blower = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.4), rimMat);
      blower.position.set(hoodMidX, beltY + 0.08, 0);
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.13, 0.34), carbonMat);
      intake.position.set(hoodMidX + 0.22, beltY + 0.14, 0);
      bodyTiltGroup.add(blower, intake);
    } else if (isHellcat || isMustang) {
      // Muscle Shaker / Heat-extractor hood bulge
      const bulge = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.56), carbonMat);
      bulge.position.set(hoodMidX, beltY + 0.03, 0);
      bodyTiltGroup.add(bulge);
    } else if (isRally) {
      // Classic WRX STI / Evo TMIC hood scoop + 4 rally fog lights
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.52), isSubaru ? bodyMat : carbonMat);
      scoop.position.set(hoodMidX - 0.04, beltY + 0.04, 0);
      const scoopHole = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.42), carbonMat);
      scoopHole.position.set(hoodMidX + 0.18, beltY + 0.04, 0);
      bodyTiltGroup.add(scoop, scoopHole);

      const fogMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 0.7 });
      for (const fz of [-0.46, -0.2, 0.2, 0.46]) {
        const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 10), fogMat);
        fog.rotation.z = Math.PI / 2;
        fog.position.set(len / 2 + 0.04, floorY + 0.22, fz);
        bodyTiltGroup.add(fog);
      }
    } else if (isBmw) {
      // Iconic BMW Twin Kidney Grille + Hood Powerdome
      const dome = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 0.46), bodyMat);
      dome.position.set(hoodMidX, beltY - 0.02, 0);
      bodyTiltGroup.add(dome);
      for (const kz of [-0.17, 0.17]) {
        const kidney = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.17, 0.24), carbonMat);
        kidney.position.set(len / 2 + 0.02, floorY + 0.28, kz);
        const rimKid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.27), rimMat);
        rimKid.position.set(len / 2 + 0.01, floorY + 0.28, kz);
        bodyTiltGroup.add(rimKid, kidney);
      }
    } else if (isBugatti) {
      // Iconic Bugatti Horseshoe Front Grille
      const horseshoe = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 14), rimMat);
      horseshoe.rotation.y = Math.PI / 2;
      horseshoe.position.set(len / 2 + 0.02, floorY + 0.18, 0);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 12), carbonMat);
      hole.rotation.z = Math.PI / 2;
      hole.position.set(len / 2 + 0.02, floorY + 0.18, 0);
      bodyTiltGroup.add(horseshoe, hole);
    } else if (isPolice) {
      // Heavy Steel Interceptor Push-Bar
      const pushL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.07), carbonMat);
      pushL.position.set(len / 2 + 0.14, floorY + 0.24, -0.34);
      const pushR = pushL.clone();
      pushR.position.z = 0.34;
      const pushCross = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.78), carbonMat);
      pushCross.position.set(len / 2 + 0.16, floorY + 0.35, 0);
      bodyTiltGroup.add(pushL, pushR, pushCross);
    } else if (isHumvee) {
      // Military 7-slot grille & heavy steel brush guard
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, wid * 0.85), carbonMat);
      guard.position.set(len / 2 + 0.14, floorY + 0.32, 0);
      const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.95, 8), carbonMat);
      snorkel.position.set(cabX + cabLen * 0.4, beltY + 0.42, wid * 0.48);
      bodyTiltGroup.add(guard, snorkel);
    } else if (isTruck) {
      // Huge Chrome Semi-Truck Grille + Roof Sunvisor
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, bodyH * 0.68, wid * 0.66), rimMat);
      grille.position.set(len / 2 + 0.03, floorY + bodyH * 0.48, 0);
      const visorT = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, wid * 0.88), bodyMat);
      visorT.position.set(cabX + cabLen * 0.46, beltY + cabH - 0.08, 0);
      visorT.rotation.z = -0.25;
      bodyTiltGroup.add(grille, visorT);
    } else if (isPickup) {
      // Heavy Truck Chrome Grille + Bullbar
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, bodyH * 0.5, wid * 0.62), carbonMat);
      grille.position.set(len / 2 + 0.03, floorY + bodyH * 0.52, 0);
      const bull = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, wid * 0.58), rimMat);
      bull.position.set(len / 2 + 0.15, floorY + 0.24, 0);
      bodyTiltGroup.add(grille, bull);
    }

    // 2. SCULPTED REAR DECK / FASTBACK / HATCH / CARGO BED
    const rearMat = isPolice ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28 }) : bodyMat;
    let rearPts: Array<[number, number]>;
    if (isTruck) {
      // Sleeper / Aero race fairing deck behind cab
      rearPts = [
        [rearStart, floorY + 0.08],
        [rearEnd, floorY + 0.08],
        [rearEnd, beltY + cabH * 0.65],
        [rearStart + rearLen * 0.35, beltY + cabH * 0.25],
        [rearStart, floorY + bodyH * 0.68],
      ];
    } else if (isPickup) {
      // Open Pickup Bed Walls
      rearPts = [
        [rearStart, floorY + 0.08],
        [rearEnd, floorY + 0.08],
        [rearEnd, beltY - 0.06],
        [rearStart, beltY - 0.08],
      ];
    } else if (isHumvee) {
      // Slant-back tactical military rear hatch
      rearPts = [
        [rearStart, floorY + 0.1],
        [rearEnd, floorY + 0.1],
        [rearEnd, beltY + cabH],
        [rearStart + 0.06, beltY - 0.02],
        [rearStart, floorY + bodyH * 0.55],
      ];
    } else if (isSuv) {
      // Full-height 2-box SUV tailgate
      rearPts = [
        [rearStart, floorY + 0.08],
        [rearEnd, floorY + 0.08],
        [rearEnd, beltY + cabH],
        [rearStart + 0.12, beltY + cabH - 0.04],
        [rearStart, beltY - 0.05],
      ];
    } else if (isPorsche) {
      // Iconic sloping 911 teardrop rear haunches
      rearPts = [
        [rearStart, floorY + 0.05],
        [rearEnd, floorY + 0.05],
        [rearEnd, beltY + cabH * 0.86],
        [rearStart + rearLen * 0.4, beltY + 0.08],
        [rearStart, beltY - 0.05],
      ];
    } else if (isF40 || isLambo || isMcLaren || isBugatti || isHyper) {
      // Muscular mid-engine rear haunches + aggressive rear overhang
      rearPts = [
        [rearStart, floorY + 0.06],
        [rearEnd, floorY + 0.05],
        [rearEnd, beltY + cabH * 0.55],
        [rearStart + 0.06, beltY + 0.04],
        [rearStart, beltY - 0.06],
      ];
    } else if (isMuscle || isSupra || isRx7 || isSport) {
      // Fastback / Coupe sculpted rear quarters
      rearPts = [
        [rearStart, floorY + 0.05],
        [rearEnd, floorY + 0.05],
        [rearEnd, beltY + cabH * 0.25],
        [rearStart + 0.05, beltY - 0.02],
        [rearStart, beltY - 0.08],
      ];
    } else {
      // Sedan / Rally notchback rear trunk
      rearPts = [
        [rearStart, floorY + 0.06],
        [rearEnd, floorY + 0.06],
        [rearEnd, beltY],
        [rearStart, beltY - 0.05],
      ];
    }

    const rearBody = new THREE.Mesh(extrudeSideProfile(rearPts, wid * 0.98, 0.032), rearMat);
    rearBody.castShadow = !isSoftwareGl;
    rearBody.receiveShadow = true;
    trackDentMesh(rearBody, ['rear']);
    bodyTiltGroup.add(rearBody);

    // Pickup open bed floor, tubular rollbar & angled spare off-road tire!
    if (isPickup) {
      const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(rearLen * 0.88, 0.12, wid * 0.82), carbonMat);
      bedFloor.position.set(rearStart + rearLen * 0.5, floorY + bodyH * 0.55, 0);
      const rollHoop = new THREE.Mesh(new THREE.TorusGeometry(wid * 0.38, 0.045, 8, 14, Math.PI), carbonMat);
      rollHoop.rotation.y = Math.PI / 2;
      rollHoop.position.set(rearEnd - 0.22, beltY + 0.04, 0);
      const spareTire = new THREE.Mesh(new THREE.CylinderGeometry(wRadius * 0.88, wRadius * 0.88, 0.3, 14), tireMat);
      spareTire.rotation.z = 0.85;
      spareTire.position.set(rearStart + rearLen * 0.45, beltY - 0.02, 0);
      const spareRim = new THREE.Mesh(new THREE.CylinderGeometry(wRadius * 0.52, wRadius * 0.52, 0.32, 10), rimMat);
      spareTire.add(spareRim);
      bodyTiltGroup.add(bedFloor, rollHoop, spareTire);
    }

    // Truck twin tall chrome smokestack exhaust pipes!
    if (isTruck) {
      for (const sz of [-1, 1]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cabH + 0.7, 10), rimMat);
        stack.position.set(cabX - cabLen * 0.52, beltY + cabH * 0.48, sz * (wid * 0.44));
        bodyTiltGroup.add(stack);
      }
    }

    // Ferrari F40 slatted louvered engine bay cover!
    if (isF40) {
      const redEngine = new THREE.Mesh(
        new THREE.BoxGeometry(rearLen * 0.65, 0.08, wid * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.5, roughness: 0.3 })
      );
      redEngine.position.set(rearStart + rearLen * 0.52, beltY + 0.02, 0);
      bodyTiltGroup.add(redEngine);
      for (let li = 0; li < 4; li++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, wid * 0.64), carbonMat);
        slat.position.set(rearEnd - 0.2 - li * 0.22, beltY + 0.1 + (3 - li) * 0.04, 0);
        slat.rotation.z = -0.18;
        bodyTiltGroup.add(slat);
      }
    }

    // Doors + firewall + rear bulkhead (hollow cockpit, dentable side doors)
    const doorGeoL = new THREE.BoxGeometry(cabLen + 0.08, bodyH * 0.92, 0.14, 4, 3, 2);
    const doorGeoR = new THREE.BoxGeometry(cabLen + 0.08, bodyH * 0.92, 0.14, 4, 3, 2);
    const doorL = new THREE.Mesh(doorGeoL, isPolice ? rearMat : bodyMat);
    doorL.position.set(cabX, floorY + bodyH * 0.46, -wid / 2 + 0.06);
    const doorR = new THREE.Mesh(doorGeoR, isPolice ? rearMat : bodyMat);
    doorR.position.set(cabX, floorY + bodyH * 0.46, wid / 2 - 0.06);
    trackDentMesh(doorL, ['left']);
    trackDentMesh(doorR, ['right']);
    const firewall = new THREE.Mesh(new THREE.BoxGeometry(0.12, bodyH * 0.9, wid * 0.86), carbonMat);
    firewall.position.set(cabX + cabLen / 2, floorY + bodyH * 0.45, 0);
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, bodyH * 0.9, wid * 0.86), carbonMat);
    rearWall.position.set(cabX - cabLen / 2, floorY + bodyH * 0.45, 0);
    bodyTiltGroup.add(doorL, doorR, firewall, rearWall);

    // Side Air Scoops on Hypercars / Bugatti C-Line Signature Curve!
    if (isBugatti) {
      for (const side of [-1, 1]) {
        const cCurve = new THREE.Mesh(
          new THREE.TorusGeometry(cabH * 0.72, 0.045, 8, 16, Math.PI * 1.1),
          accentMat
        );
        cCurve.rotation.z = Math.PI * 0.45;
        cCurve.position.set(cabX - 0.04, beltY + cabH * 0.25, side * (wid * 0.5));
        bodyTiltGroup.add(cCurve);
      }
    } else if (isLambo || isMcLaren || isF40) {
      for (const side of [-1, 1]) {
        const intake = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.45, bodyH * 0.48, 0.07), carbonMat);
        intake.position.set(cabX - cabLen * 0.22, floorY + bodyH * 0.48, side * (wid * 0.51));
        bodyTiltGroup.add(intake);
      }
    }

    // Livery stripes
    if (tuning.livery === 'stripes') {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(hoodLen * 0.88, 0.025, 0.32), accentMat);
      stripe.position.set(hoodMidX, beltY - 0.03, 0);
      const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(rearLen * 0.88, 0.025, 0.32), accentMat);
      rearStripe.position.set(rearStart + rearLen * 0.5, beltY + 0.01, 0);
      bodyTiltGroup.add(stripe, rearStripe);
    } else if (tuning.livery === 'side') {
      for (const side of [-1, 1]) {
        const sStripe = new THREE.Mesh(new THREE.BoxGeometry(len * 0.76, 0.12, 0.03), accentMat);
        sStripe.position.set(0, floorY + bodyH * 0.48, side * (wid * 0.505));
        bodyTiltGroup.add(sStripe);
      }
    }

    // Cockpit seats
    const seatZ = wid * 0.22;
    const frontSeatX = cabX + cabLen * 0.02;
    for (const sz of [-seatZ, seatZ]) {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.46), seatMat);
      cushion.position.set(frontSeatX, floorY + 0.15, sz);
      const backRest = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.44), seatMat);
      backRest.position.set(frontSeatX - 0.21, floorY + 0.45, sz);
      backRest.rotation.z = 0.18;
      const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.22), seatMat);
      headRest.position.set(frontSeatX - 0.26, floorY + 0.78, sz);
      bodyTiltGroup.add(cushion, backRest, headRest);
    }

    // Dashboard, Binnacle, Shifter & Animated Steering Wheel
    const dashX = cabX + cabLen * 0.36;
    const dashBody = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, wid * 0.84), carbonMat);
    dashBody.position.set(dashX, beltY - 0.02, 0);
    const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, wid * 0.4), carbonMat);
    binnacle.position.set(dashX - 0.06, beltY + 0.13, -seatZ * 0.55);
    const gaugePanel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.21, wid * 0.54), dashMat);
    gaugePanel.position.set(dashX - 0.18, beltY + 0.04, -seatZ * 0.65);
    gaugePanel.rotation.z = 0.24;

    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(cabLen * 0.56, 0.2, 0.22), carbonMat);
    consoleBox.position.set(cabX + cabLen * 0.04, floorY + 0.14, 0);
    const shiftStick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.22, 8), rimMat);
    shiftStick.position.set(cabX + cabLen * 0.14, floorY + 0.32, 0);
    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), accentMat);
    shiftKnob.position.set(cabX + cabLen * 0.14, floorY + 0.43, 0);
    bodyTiltGroup.add(dashBody, binnacle, gaugePanel, consoleBox, shiftStick, shiftKnob);

    const wheelTilt = new THREE.Group();
    wheelTilt.position.set(dashX - 0.24, beltY + 0.07, -seatZ);
    wheelTilt.rotation.z = 0.36;
    const colShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.24, 8), carbonMat);
    colShaft.rotation.z = Math.PI / 2;
    colShaft.position.x = 0.11;
    wheelTilt.add(colShaft);

    const wheelSpinner = new THREE.Group();
    const rimGeoSteer = new THREE.TorusGeometry(0.17, 0.024, 8, 20);
    rimGeoSteer.rotateY(Math.PI / 2);
    const steerRim = new THREE.Mesh(rimGeoSteer, carbonMat);
    const topBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.046, 0.052),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.4 })
    );
    topBand.position.y = 0.17;
    const steerHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.042, 10), carbonMat);
    steerHub.rotation.z = Math.PI / 2;
    const spokeV = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.028), rimMat);
    spokeV.position.y = -0.08;
    const spokeH = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.028, 0.33), rimMat);
    wheelSpinner.add(steerRim, topBand, steerHub, spokeV, spokeH);
    wheelTilt.add(wheelSpinner);
    steeringWheel = wheelSpinner;
    bodyTiltGroup.add(wheelTilt);

    // Roof + Pillars (Open-top roll hoops on Mazda Miata!)
    const roofY = beltY + cabH;
    const roofMat = tuning.livery === 'twotone' ? carbonMat : isPolice ? rearMat : bodyMat;

    if (isMiata) {
      // Open-top Roadster: twin roll hoops behind seats, low raked windshield, no roof!
      for (const hz of [-seatZ, seatZ]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.032, 8, 14, Math.PI), rimMat);
        hoop.rotation.y = Math.PI / 2;
        hoop.position.set(frontSeatX - 0.34, beltY + 0.22, hz);
        bodyTiltGroup.add(hoop);
      }
      const aLen = Math.hypot(cabLen * 0.24, cabH * 1.05);
      const aTilt = Math.atan2(cabLen * 0.24, cabH * 1.05);
      for (const side of [-1, 1]) {
        const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, aLen, 0.06), carbonMat);
        aPillar.position.set(cabX + cabLen * 0.36, beltY + cabH * 0.48, side * (wid * 0.42));
        aPillar.rotation.z = aTilt;
        bodyTiltGroup.add(aPillar);
      }
      const wsMesh = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.82, aLen), glassMat);
      wsMesh.position.set(cabX + cabLen * 0.36, beltY + cabH * 0.48, 0);
      wsMesh.rotation.order = 'YXZ';
      wsMesh.rotation.y = Math.PI / 2;
      wsMesh.rotation.x = -aTilt;
      wsMesh.renderOrder = 4;
      bodyTiltGroup.add(wsMesh);
    } else {
      const roofLen = isPorsche || isSupra || isRx7 || isHyper ? cabLen * 0.62 : cabLen * 0.78;
      const roofX = isPorsche || isHyper ? cabX - cabLen * 0.06 : cabX - cabLen * 0.04;
      const roofCap = new THREE.Mesh(
        new THREE.BoxGeometry(roofLen, 0.09, wid * (isHyper ? 0.78 : 0.84)),
        roofMat
      );
      roofCap.position.set(roofX, roofY, 0);
      roofCap.castShadow = !isSoftwareGl;
      bodyTiltGroup.add(roofCap);

      // Lamborghini / Hypercar Roof Air Snorkel Scoop!
      if (isLambo || id === 'valkyrie_lm') {
        const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.28), carbonMat);
        roofScoop.position.set(roofX - 0.1, roofY + 0.08, 0);
        bodyTiltGroup.add(roofScoop);
      }
      if (isSuv) {
        for (const rz of [-wid * 0.34, wid * 0.34]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(roofLen * 0.9, 0.05, 0.05), rimMat);
          rail.position.set(roofX, roofY + 0.07, rz);
          bodyTiltGroup.add(rail);
        }
      }
      if (tuning.livery === 'stripes') {
        const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(roofLen + 0.01, 0.105, 0.32), accentMat);
        roofStripe.position.copy(roofCap.position);
        bodyTiltGroup.add(roofStripe);
      }

      const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.04), carbonMat);
      mirrorArm.position.set(cabX + cabLen * 0.28, roofY - 0.08, 0);
      const rearMirror = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.065, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.1 })
      );
      rearMirror.position.set(cabX + cabLen * 0.26, roofY - 0.13, 0);
      bodyTiltGroup.add(mirrorArm, rearMirror);

      const isFastbackBody =
        shape === 'sport' || shape === 'hyper' || shape === 'drift' || shape === 'muscle';
      const rakeFactor = isHyper ? 0.32 : isSport || isPorsche ? 0.24 : isTruck ? 0.08 : 0.18;
      const aLen = Math.hypot(cabLen * rakeFactor, cabH);
      const aTilt = Math.atan2(cabLen * rakeFactor, cabH);
      const cLen = isPorsche || isSupra || isFastbackBody ? Math.hypot(cabLen * 0.36, cabH) : cabH;
      const cTilt = isPorsche || isSupra || isFastbackBody ? -Math.atan2(cabLen * 0.36, cabH) : -0.1;

      for (const side of [-1, 1]) {
        const pz = side * (wid * (isHyper ? 0.37 : 0.41));
        const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, aLen, 0.075), carbonMat);
        aPillar.position.set(cabX + cabLen * 0.39, beltY + cabH * 0.5, pz);
        aPillar.rotation.z = aTilt;
        const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabH, 0.065), carbonMat);
        bPillar.position.set(cabX - cabLen * 0.04, beltY + cabH * 0.5, pz);
        const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, cLen, 0.08), carbonMat);
        cPillar.position.set(cabX - cabLen * 0.42, beltY + cabH * 0.5, pz);
        cPillar.rotation.z = cTilt;
        const wingM = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.08, 0.16), bodyMat);
        wingM.position.set(cabX + cabLen * 0.34, beltY + 0.08, side * (wid * 0.54));
        bodyTiltGroup.add(aPillar, bPillar, cPillar, wingM);
      }

      const wsMesh = new THREE.Mesh(new THREE.PlaneGeometry(wid * (isHyper ? 0.72 : 0.8), aLen), glassMat);
      wsMesh.position.set(cabX + cabLen * 0.39, beltY + cabH * 0.5, 0);
      wsMesh.rotation.order = 'YXZ';
      wsMesh.rotation.y = Math.PI / 2;
      wsMesh.rotation.x = -aTilt;
      wsMesh.renderOrder = 4;

      const rwMesh = new THREE.Mesh(new THREE.PlaneGeometry(wid * 0.76, cLen * 0.9), glassMat);
      rwMesh.position.set(cabX - cabLen * 0.42, beltY + cabH * 0.5, 0);
      rwMesh.rotation.order = 'YXZ';
      rwMesh.rotation.y = Math.PI / 2;
      rwMesh.rotation.x = -cTilt;
      rwMesh.renderOrder = 4;
      bodyTiltGroup.add(wsMesh, rwMesh);
    }

    // 3. SIGNATURE REAR WINGS / SPOILERS (Model-accurate when Stock, or Custom Aftermarket!)
    const spoilerStyle = tuning.spoiler;
    if (spoilerStyle === 'street') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, wid * 0.94), carbonMat);
      lip.position.set(-len * 0.46, beltY + 0.04, 0);
      bodyTiltGroup.add(lip);
    } else if (spoilerStyle === 'gt' || spoilerStyle === 'dual') {
      const isDual = spoilerStyle === 'dual';
      const wingH = isDual ? 0.38 : 0.32;
      const pylonL = new THREE.Mesh(new THREE.BoxGeometry(0.22, wingH, 0.05), carbonMat);
      pylonL.position.set(-len * 0.44, beltY + wingH * 0.5, -wid * 0.28);
      const pylonR = pylonL.clone();
      pylonR.position.z = wid * 0.28;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, wid * (isDual ? 1.06 : 0.98)), carbonMat);
      wing.position.set(-len * 0.45, beltY + wingH + 0.02, 0);
      bodyTiltGroup.add(pylonL, pylonR, wing);
      if (isDual) {
        const lowerWing = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, wid * 0.96), bodyMat);
        lowerWing.position.set(-len * 0.44, beltY + wingH * 0.55, 0);
        const endL = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.04), accentMat);
        endL.position.set(-len * 0.45, beltY + wingH, -wid * 0.53);
        const endR = endL.clone();
        endR.position.z = wid * 0.53;
        bodyTiltGroup.add(lowerWing, endL, endR);
      }
    } else if (spoilerStyle === 'stock') {
      if (isF40) {
        // Iconic Ferrari F40 integrated wraparound box wing!
        const f40H = 0.36;
        const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.46, f40H, 0.1), bodyMat);
        sideL.position.set(-len * 0.45, beltY + f40H * 0.5, -wid * 0.44);
        const sideR = sideL.clone();
        sideR.position.z = wid * 0.44;
        const f40Blade = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, wid * 0.98), bodyMat);
        f40Blade.position.set(-len * 0.45, beltY + f40H, 0);
        bodyTiltGroup.add(sideL, sideR, f40Blade);
      } else if (isSupra) {
        // Iconic Toyota Supra tall arched hoop spoiler!
        const hoopL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.09), bodyMat);
        hoopL.position.set(-len * 0.45, beltY + 0.14, -wid * 0.44);
        hoopL.rotation.z = -0.2;
        const hoopR = hoopL.clone();
        hoopR.position.z = wid * 0.44;
        const archBlade = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.075, wid * 0.96), bodyMat);
        archBlade.position.set(-len * 0.46, beltY + 0.28, 0);
        bodyTiltGroup.add(hoopL, hoopR, archBlade);
      } else if (isPorsche) {
        // Massive Porsche 911 GT3 RS Swan-Neck Wing!
        const swanL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.04), carbonMat);
        swanL.position.set(-len * 0.4, beltY + 0.24, -wid * 0.24);
        const swanR = swanL.clone();
        swanR.position.z = wid * 0.24;
        const gt3Blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, wid * 1.04), bodyMat);
        gt3Blade.position.set(-len * 0.44, beltY + 0.42, 0);
        const epL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.04), accentMat);
        epL.position.set(-len * 0.44, beltY + 0.41, -wid * 0.52);
        const epR = epL.clone();
        epR.position.z = wid * 0.52;
        bodyTiltGroup.add(swanL, swanR, gt3Blade, epL, epR);
      } else if (isRally) {
        // Boxed WRC Rally Wing with side plates
        const wrcH = 0.28;
        const wrcL = new THREE.Mesh(new THREE.BoxGeometry(0.36, wrcH, 0.06), bodyMat);
        wrcL.position.set(-len * 0.45, beltY + wrcH * 0.5, -wid * 0.42);
        const wrcR = wrcL.clone();
        wrcR.position.z = wid * 0.42;
        const wrcTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, wid * 0.92), bodyMat);
        wrcTop.position.set(-len * 0.45, beltY + wrcH, 0);
        bodyTiltGroup.add(wrcL, wrcR, wrcTop);
      } else if (isSport || isR34 || isRx7 || isBmw || isTaxi) {
        const wingH = isLambo || isMcLaren ? 0.3 : 0.23;
        const pylonL = new THREE.Mesh(new THREE.BoxGeometry(0.2, wingH, 0.05), carbonMat);
        pylonL.position.set(-len * 0.44, beltY + wingH * 0.5, -wid * 0.28);
        const pylonR = pylonL.clone();
        pylonR.position.z = wid * 0.28;
        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.065, wid * 0.98),
          isHyper || shape === 'drift' ? carbonMat : bodyMat
        );
        wing.position.set(-len * 0.45, beltY + wingH + 0.02, 0);
        bodyTiltGroup.add(pylonL, pylonR, wing);
      }
    }

    // Taxi roof sign
    if (isTaxi) {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.19, 0.7),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.75 })
      );
      sign.position.set(cabX - cabLen * 0.04, roofY + 0.13, 0);
      bodyTiltGroup.add(sign);
    }

    // Pickup / Rally roof light bar
    if (isPickup || isRally) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.09, wid * 0.62),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfde047, emissiveIntensity: 0.65 })
      );
      bar.position.set(cabX + cabLen * 0.2, roofY + 0.09, 0);
      bodyTiltGroup.add(bar);
    }

    cockpitEyeLocal.set(frontSeatX - 0.05, floorY + 0.78 + cabH * 0.24, -seatZ);
    hoodEyeLocal.set(hoodMidX + 0.1, beltY + 0.22, 0);
    driverSeatPos.set(frontSeatX - 0.04, floorY + 0.4, -seatZ);
  }

  // Detailed Multi-Spoke Wheels + Brake Rotors + Calipers + Front Steering Pivots
  const tireThick = isMoto ? 0.22 : isTruck || isHumvee ? 0.42 : isHyper || isSport ? 0.38 : 0.34;
  const wheelGeo = new THREE.CylinderGeometry(wRadius, wRadius, tireThick, 18);
  wheelGeo.rotateX(Math.PI / 2);
  const barrelGeo = new THREE.CylinderGeometry(wRadius * 0.66, wRadius * 0.66, tireThick + 0.01, 14);
  barrelGeo.rotateX(Math.PI / 2);
  const innerWellGeo = new THREE.CylinderGeometry(wRadius * 0.61, wRadius * 0.61, tireThick - 0.04, 14);
  innerWellGeo.rotateX(Math.PI / 2);
  const brakeDiscGeo = new THREE.CylinderGeometry(wRadius * 0.48, wRadius * 0.48, 0.06, 12);
  brakeDiscGeo.rotateX(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wRadius * 0.16, wRadius * 0.16, tireThick + 0.04, 8);
  hubGeo.rotateX(Math.PI / 2);

  const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.85 });
  const innerDarkMat = new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.85 });
  const spokeCount = isHyper || isPorsche ? 6 : 5;
  const spokeGeo = new THREE.BoxGeometry(wRadius * 1.18, 0.048, tireThick + 0.025);

  const wPositions: Array<[number, number, boolean]> = isMoto
    ? [
        [len * 0.34, 0, true],
        [-len * 0.34, 0, false],
      ]
    : [
        [len * 0.32, wid * 0.48, true],
        [len * 0.32, -wid * 0.48, true],
        [-len * 0.32, wid * 0.48, false],
        [-len * 0.32, -wid * 0.48, false],
      ];

  for (const [wx, wz, isFront] of wPositions) {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = !isSoftwareGl;
    const inner = new THREE.Mesh(innerWellGeo, innerDarkMat);
    const barrel = new THREE.Mesh(barrelGeo, rimMat);
    //Hollow look: thin outer lip ring + spokes + rotor
    barrel.scale.set(1, 1, 0.25);
    const rotor = new THREE.Mesh(brakeDiscGeo, rotorMat);
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.16, 0.09), caliperMat);
    caliper.position.set(wRadius * 0.32, 0.04, wz >= 0 ? -0.04 : 0.04);
    const hub = new THREE.Mesh(hubGeo, rimMat);

    tire.add(inner, barrel, rotor, caliper, hub);
    for (let si = 0; si < spokeCount; si++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.z = (si / spokeCount) * Math.PI;
      tire.add(spoke);
    }

    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wRadius, wz);
      steerPivot.add(tire);
      group.add(steerPivot);
      frontWheels.push(steerPivot);
    } else {
      tire.position.set(wx, wRadius, wz);
      group.add(tire);
    }
    wheels.push(tire);
  }

  // Model-Distinctive Headlights & Taillights
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: nightMode ? 1.85 : 0.38,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xff1e1e,
    emissiveIntensity: 0.4,
  });

  if (!isFormula) {
    const hlY = isMoto ? 0.78 : isTruck ? 0.84 : isPickup || isHumvee || isSuv ? 0.82 : isHyper ? 0.42 : 0.56;
    const blY = isMoto ? 0.86 : isTruck ? 0.8 : isPickup || isHumvee || isSuv ? 0.86 : isHyper ? 0.52 : 0.62;

    // Front headlights
    if (isPorsche) {
      // Twin round tilted 911 frog-eye headlights
      const roundHlGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.08, 12);
      roundHlGeo.rotateZ(Math.PI / 2);
      for (const side of [-1, 1]) {
        const hl = new THREE.Mesh(roundHlGeo, headlightMat);
        hl.position.set(len / 2 - 0.16, hlY + 0.08, side * (wid * 0.36));
        hl.rotation.z = -0.45;
        bodyTiltGroup.add(hl);
      }
    } else if (isHellcat || isBmw) {
      // Quad round headlights!
      const quadHlGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.08, 10);
      quadHlGeo.rotateZ(Math.PI / 2);
      for (const side of [-1, 1]) {
        for (const offset of [-0.08, 0.08]) {
          const hl = new THREE.Mesh(quadHlGeo, headlightMat);
          hl.position.set(len / 2 + 0.01, hlY, side * (wid * 0.33) + offset);
          bodyTiltGroup.add(hl);
        }
      }
    } else {
      const hlGeo = new THREE.BoxGeometry(
        0.1,
        isHyper || isSport ? 0.1 : 0.18,
        isMoto ? 0.24 : isHyper ? 0.38 : 0.42
      );
      for (const side of isMoto ? [0] : [-1, 1]) {
        const hl = new THREE.Mesh(hlGeo, headlightMat);
        hl.position.set(len / 2 - (isHyper ? 0.06 : -0.02), hlY, side * (wid * 0.32));
        if (isLambo || isMcLaren || isSupra) {
          hl.rotation.y = side * -0.22;
        }
        bodyTiltGroup.add(hl);
      }
    }

    // Rear taillights (Quad round, Mustang triple-bars, Chiron/Hellcat full lightbar, or classic)
    if (!isMoto && (isR34 || isF40 || isSupra)) {
      const tlRoundGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.08, 12);
      tlRoundGeo.rotateZ(Math.PI / 2);
      for (const side of [-1, 1]) {
        for (const off of [-0.11, 0.11]) {
          const bl = new THREE.Mesh(tlRoundGeo, brakeMat);
          bl.position.set(-len / 2 - 0.02, blY, side * (wid * 0.31) + off);
          bodyTiltGroup.add(bl);
        }
      }
    } else if (isBugatti || isHellcat || isRx7 || id === 'hyper_volt') {
      const lightBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, wid * 0.84), brakeMat);
      lightBar.position.set(-len / 2 - 0.02, blY, 0);
      bodyTiltGroup.add(lightBar);
    } else if (isMustang) {
      const barGeo = new THREE.BoxGeometry(0.08, 0.18, 0.06);
      for (const side of [-1, 1]) {
        for (const off of [-0.11, 0, 0.11]) {
          const bl = new THREE.Mesh(barGeo, brakeMat);
          bl.position.set(-len / 2 - 0.02, blY, side * (wid * 0.32) + off);
          bodyTiltGroup.add(bl);
        }
      }
    } else {
      const blGeo = new THREE.BoxGeometry(0.1, isHyper ? 0.1 : 0.17, isMoto ? 0.22 : 0.44);
      for (const side of isMoto ? [0] : [-1, 1]) {
        const bl = new THREE.Mesh(blGeo, brakeMat);
        bl.position.set(-len / 2 - 0.02, blY, side * (wid * 0.32));
        bodyTiltGroup.add(bl);
      }
    }
  } else {
    const fRainLight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.14), brakeMat);
    fRainLight.position.set(-len / 2 - 0.02, 0.42, 0);
    bodyTiltGroup.add(fRainLight);
  }

  // Headlight light cones
  const beamGroup = new THREE.Group();
  const beamGeo = new THREE.ConeGeometry(3.2, 16, 10, 1, true);
  beamGeo.rotateZ(Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(len / 2 + 8, 0.65, 0);
  beamGroup.add(beamMesh);
  beamGroup.visible = nightMode;
  bodyTiltGroup.add(beamGroup);

  // Exhaust Pipes & Nitro Flame Cones
  const isTitanium = tuning.exhaust === 'titanium';
  const isSportEx = tuning.exhaust === 'sport';
  const flameScaleLen = isTitanium ? 1.25 : isSportEx ? 1.08 : 0.95;
  const flameGeo = new THREE.ConeGeometry(isTitanium ? 0.16 : 0.13, flameScaleLen, 8);
  flameGeo.rotateZ(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: tuning.nitroLevel >= 2 ? 0xa855f7 : isTitanium ? 0x22d3ee : 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });

  const exhaustMat = isTitanium
    ? new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.14, metalness: 0.96 })
    : new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.18, metalness: 0.92 });

  const pipeRadius = isTitanium ? 0.082 : isSportEx ? 0.072 : 0.06;
  const exhaustOffsets =
    isMoto || isFormula
      ? [0]
      : isBugatti || isF40 || isPorsche
        ? [-0.14, -0.05, 0.05, 0.14]
        : isTitanium
          ? [-wid * 0.28, -wid * 0.18, wid * 0.18, wid * 0.28]
          : [-wid * 0.24, wid * 0.24];

  for (const ez of exhaustOffsets) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(pipeRadius, pipeRadius * 1.1, isTitanium || isSportEx ? 0.34 : 0.28, 8),
      exhaustMat
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(-len / 2 - 0.08, 0.32, ez);
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(-len / 2 - 0.6, 0.32, ez);
    flame.visible = false;
    bodyTiltGroup.add(pipe, flame);
    nitroFlames.push(flame);
  }

  // Police Interceptor Siren Bar
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;
  if (isPolice) {
    sirenRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff1f1f, emissiveIntensity: 0.5 });
    sirenBlueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 0.5 });
    const lr = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.56), sirenRedMat);
    lr.position.set(0.08, 1.66, -0.32);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.56), sirenBlueMat);
    lb.position.set(0.08, 1.66, 0.32);
    bodyTiltGroup.add(lr, lb);
  }


  // Driver mesh (hidden in cockpit camera for player, visible otherwise)
  const driverGroup = buildDriverMesh(helmetColor, isPlayer ? '#f59e0b' : '#334155');
  driverGroup.position.copy(driverSeatPos);
  bodyTiltGroup.add(driverGroup);

  const built: BuiltCar3D = {
    group,
    bodyTiltGroup,
    wheels,
    frontWheels,
    steeringWheel,
    cockpitEyeLocal,
    hoodEyeLocal,
    headlightMat,
    brakeMat,
    beamGroup,
    nitroFlames,
    sirenRedMat,
    sirenBlueMat,
    dashCanvas,
    dashCtx,
    dashTex,
    driverGroup,
    wheelRadius: wRadius,
    damageZones,
    allDentMeshes,
    hoodMesh,
    frontBumperMesh,
    rearBumperMesh,
    headlightBaseIntensity: nightMode ? 1.8 : 0.35,
    dentLevels: { front: 0, rear: 0, left: 0, right: 0 },
  };

  updateCarLiveDashboard(built, 0, 0.1, 'N', 100);
  return built;
}
