import * as THREE from 'three';
import { TrackDef, TrackTheme } from './racingTypes';

export interface TrackSample {
  t: number; // 0..1
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
}

export interface BoostPadZone {
  t: number;
  pos: THREE.Vector3;
  mesh: THREE.Mesh;
}

export interface PitZone {
  tStart: number;
  tEnd: number;
  bayStart: number;
  bayEnd: number;
  centerT: number;
  pos: THREE.Vector3;
  extraWidth: number;
}

export interface HazardZone {
  t: number;
  lateral: number;
  radius: number;
  pos: THREE.Vector3;
}

export interface BuiltTrack3D {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  samples: TrackSample[];
  closed: boolean;
  totalLength: number;
  roadWidth: number;
  startLightMats: THREE.MeshStandardMaterial[];
  boostPads: BoostPadZone[];
  pitZone: PitZone;
  hazardZones: HazardZone[];
  outline2D: { x: number; z: number }[];
  closestSample(x: number, z: number, hintIdx?: number): { idx: number; sample: TrackSample; lateralDist: number; distSq: number };
}

function createRoadTexture(theme: TrackTheme, twoWayStreet: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const isUrban = theme === 'city' || theme === 'metropolis' || theme === 'harbor' || theme === 'neon';

  // Curb / Sidewalk outer strips (left & right)
  const curbA =
    theme === 'neon' || theme === 'metropolis'
      ? '#06b6d4'
      : theme === 'city' || theme === 'harbor'
        ? '#94a3b8'
        : theme === 'canyon'
          ? '#f59e0b'
          : '#dc2626';
  const curbB =
    theme === 'neon' || theme === 'metropolis'
      ? '#0f172a'
      : theme === 'city' || theme === 'harbor'
        ? '#cbd5e1'
        : '#f8fafc';
  const curbW = isUrban ? 28 : 36;
  const stripes = 8;
  const stripeH = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? curbA : curbB;
    ctx.fillRect(0, i * stripeH, curbW, stripeH);
    ctx.fillRect(512 - curbW, i * stripeH, curbW, stripeH);
  }

  // Asphalt base
  const asphaltBase =
    theme === 'neon' || theme === 'metropolis'
      ? '#161b26'
      : theme === 'canyon'
        ? '#2c2927'
        : isUrban
          ? '#232730'
          : '#262930';
  ctx.fillStyle = asphaltBase;
  ctx.fillRect(curbW, 0, 512 - curbW * 2, 512);

  // Asphalt micro grain
  for (let i = 0; i < 4500; i++) {
    const gx = curbW + ((i * 73) % (512 - curbW * 2));
    const gy = (i * 137) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(gx, gy, 2, 2);
  }

  // Subtle traffic lane wear bands
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(130, 0, 74, 512);
  ctx.fillRect(308, 0, 74, 512);

  // Crisp outer edge lines
  ctx.fillStyle = theme === 'neon' || theme === 'metropolis' ? '#38bdf8' : '#e2e8f0';
  ctx.fillRect(curbW + 8, 0, 7, 512);
  ctx.fillRect(512 - curbW - 15, 0, 7, 512);

  if (twoWayStreet || isUrban) {
    // Double yellow center divider for two-way city street traffic + white dashed inner lane dividers
    ctx.fillStyle = '#facc15';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(142, y, 5, 30);
      ctx.fillRect(365, y, 5, 30);
    }
  } else {
    // Dashed center lines for racing circuits
    ctx.fillStyle =
      theme === 'canyon' || theme === 'sierra'
        ? 'rgba(250, 204, 21, 0.78)'
        : 'rgba(241, 245, 249, 0.45)';
    for (let y = 16; y < 512; y += 64) {
      ctx.fillRect(253, y, 6, 34);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGroundTexture(theme: TrackTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const base =
    theme === 'sierra'
      ? '#2d4a26'
      : theme === 'canyon'
        ? '#9c5a34'
        : theme === 'neon' || theme === 'metropolis'
          ? '#11161f'
          : theme === 'city'
            ? '#333b46'
            : theme === 'harbor'
              ? '#1e4568'
              : '#2f592c';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 3, 3);
  }

  if (theme === 'neon' || theme === 'metropolis' || theme === 'city') {
    ctx.strokeStyle =
      theme === 'city' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 256; k += 32) {
      ctx.beginPath();
      ctx.moveTo(k, 0);
      ctx.lineTo(k, 256);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, k);
      ctx.lineTo(256, k);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(60, 60);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCheckeredTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const sz = 16;
  for (let y = 0; y < 64; y += sz) {
    for (let x = 0; x < 256; x += sz) {
      ctx.fillStyle = ((x / sz + y / sz) % 2 === 0) ? '#f8fafc' : '#090d11';
      ctx.fillRect(x, y, sz, sz);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBuildingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 256);
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 6; col++) {
      const lit = ((row * 7 + col * 13) % 5) !== 0;
      ctx.fillStyle = lit
        ? (row + col) % 3 === 0
          ? '#38bdf8'
          : (row + col) % 4 === 0
            ? '#f59e0b'
            : '#e2e8f0'
        : '#1e293b';
      ctx.fillRect(10 + col * 19, 10 + row * 15, 11, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildTrack3D(
  track: TrackDef,
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean
): BuiltTrack3D {
  const group = new THREE.Group();
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const closed = track.routeType !== 'sprint';

  const curvePts = track.points.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(curvePts, closed, 'centripetal', 0.5);
  const totalLength = curve.getLength();

  const SAMPLE_COUNT = 640;
  const samples: TrackSample[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const t = closed ? i / SAMPLE_COUNT : i / (SAMPLE_COUNT - 1);
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ t, pos, tangent, right });
  }

  const roadHalf = track.roadWidth * 0.5;
  const barrierOffset = roadHalf + 1.45;

  // Ground terrain plane slightly below y=0 (wider to accommodate 2.4km A->B city streets)
  const groundTex = createGroundTexture(track.theme);
  groundTex.anisotropy = maxAniso;
  groundTex.repeat.set(90, 90);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4200, 4200),
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: track.theme === 'neon' ? 0.55 : 0.92,
      metalness: track.theme === 'neon' ? 0.15 : 0.02,
    })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(160, -0.18, -480);
  ground.receiveShadow = !isSoftwareGl;
  group.add(ground);

  // Road Ribbon Geometry + Elevated Bed Skirt + Guardrails
  const roadVerts: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const skirtVerts: number[] = [];
  const skirtIndices: number[] = [];

  const railLVerts: number[] = [];
  const railRVerts: number[] = [];
  const railIndices: number[] = [];

  const PIT_OPEN_START = closed ? 0.86 : 0.50;
  const PIT_OPEN_END = closed ? 0.97 : 0.62;
  const PIT_CENTER_T = closed ? 0.92 : 0.56;
  const PIT_BAY_START = closed ? 0.895 : 0.535;
  const PIT_BAY_END = closed ? 0.945 : 0.585;
  const PIT_EXTRA_WIDTH = 6.2;
  const pitApronFactor = (tFrac: number) => {
    if (tFrac < PIT_OPEN_START || tFrac > PIT_OPEN_END) return 0;
    const u = (tFrac - PIT_OPEN_START) / (PIT_OPEN_END - PIT_OPEN_START);
    if (u < 0.18) return u / 0.18;
    if (u > 0.82) return (1 - u) / 0.18;
    return 1;
  };

  const repeatDist = 14;
  const loopLimit = closed ? SAMPLE_COUNT : SAMPLE_COUNT - 1;
  for (let i = 0; i <= loopLimit; i++) {
    const sIdx = closed ? i % SAMPLE_COUNT : i;
    const s = samples[sIdx];
    const tFrac = sIdx / SAMPLE_COUNT;
    const pitExtra = pitApronFactor(tFrac) * PIT_EXTRA_WIDTH;
    const vCoord = ((i / SAMPLE_COUNT) * totalLength) / repeatDist;

    const pL = s.pos.clone().addScaledVector(s.right, -roadHalf);
    const pR = s.pos.clone().addScaledVector(s.right, roadHalf + pitExtra);
    roadVerts.push(pL.x, pL.y + 0.04, pL.z, pR.x, pR.y + 0.04, pR.z);
    roadUvs.push(0, vCoord, 1, vCoord);

    // Road embankment skirt so elevated corners meet the ground cleanly
    const sL = s.pos.clone().addScaledVector(s.right, -(roadHalf + 1.8));
    const sR = s.pos.clone().addScaledVector(s.right, roadHalf + pitExtra + 1.8);
    skirtVerts.push(
      sL.x, -0.25, sL.z,
      pL.x, pL.y + 0.02, pL.z,
      pR.x, pR.y + 0.02, pR.z,
      sR.x, -0.25, sR.z
    );

    // Guardrail ribbons (left & right, flaring out smoothly around the Pit / Gas Station bay)
    const rL = s.pos.clone().addScaledVector(s.right, -barrierOffset);
    const rR = s.pos.clone().addScaledVector(s.right, barrierOffset + pitExtra);
    railLVerts.push(rL.x, rL.y + 0.15, rL.z, rL.x, rL.y + 0.92, rL.z);
    railRVerts.push(rR.x, rR.y + 0.15, rR.z, rR.x, rR.y + 0.92, rR.z);

    if (i < loopLimit) {
      const b = i * 2;
      roadIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);

      const sb = i * 4;
      skirtIndices.push(
        sb, sb + 1, sb + 4, sb + 1, sb + 5, sb + 4,
        sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6
      );

      railIndices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();

  const roadTex = createRoadTexture(track.theme, !closed);
  roadTex.anisotropy = maxAniso;
  const roadMesh = new THREE.Mesh(
    roadGeo,
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: track.theme === 'neon' ? 0.45 : 0.72,
      metalness: 0.08,
    })
  );
  roadMesh.receiveShadow = !isSoftwareGl;
  group.add(roadMesh);

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(
    skirtGeo,
    new THREE.MeshStandardMaterial({
      color:
        track.theme === 'canyon'
          ? 0x7c4427
          : track.theme === 'neon' || track.theme === 'metropolis'
            ? 0x1e293b
            : track.theme === 'city' || track.theme === 'harbor'
              ? 0x475569
              : 0x3f4739,
      roughness: 0.9,
      side: THREE.DoubleSide,
    })
  );
  group.add(skirtMesh);

  // Guardrails
  const isNeonRail = track.theme === 'neon' || track.theme === 'metropolis';
  const railMat = new THREE.MeshStandardMaterial({
    color: isNeonRail ? 0x38bdf8 : 0xcbd5e1,
    emissive: isNeonRail ? 0x0284c7 : 0x000000,
    emissiveIntensity: isNeonRail ? 0.45 : 0,
    roughness: 0.35,
    metalness: 0.65,
    side: THREE.DoubleSide,
  });

  const railLGeo = new THREE.BufferGeometry();
  railLGeo.setAttribute('position', new THREE.Float32BufferAttribute(railLVerts, 3));
  railLGeo.setIndex(railIndices);
  railLGeo.computeVertexNormals();
  group.add(new THREE.Mesh(railLGeo, railMat));

  const railRGeo = new THREE.BufferGeometry();
  railRGeo.setAttribute('position', new THREE.Float32BufferAttribute(railRVerts, 3));
  railRGeo.setIndex(railIndices);
  railRGeo.computeVertexNormals();
  group.add(new THREE.Mesh(railRGeo, railMat));

  // Instanced guardrail posts
  const postCount = 160;
  const postGeo = new THREE.BoxGeometry(0.18, 0.95, 0.18);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5, metalness: 0.6 });
  const postsInst = new THREE.InstancedMesh(postGeo, postMat, postCount * 2);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const tFrac = closed ? i / postCount : (i / (postCount - 1)) * 0.995;
    const s = samples[Math.min(SAMPLE_COUNT - 1, Math.floor(tFrac * SAMPLE_COUNT))];
    const pitExtra = pitApronFactor(tFrac) * PIT_EXTRA_WIDTH;
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const sign = sideIdx === 0 ? -1 : 1;
      const offset = barrierOffset + 0.12 + (sideIdx === 1 ? pitExtra : 0);
      dummy.position.copy(s.pos).addScaledVector(s.right, sign * offset);
      dummy.position.y += 0.45;
      dummy.rotation.set(0, -Math.atan2(s.tangent.z, s.tangent.x), 0);
      dummy.updateMatrix();
      postsInst.setMatrixAt(i * 2 + sideIdx, dummy.matrix);
    }
  }
  postsInst.computeBoundingSphere();
  group.add(postsInst);

  // Start Line & Gantry Arch with 5 Countdown Lights
  const startSample = closed ? samples[0] : samples[34];
  const startYaw = -Math.atan2(startSample.tangent.z, startSample.tangent.x);
  const gantry = new THREE.Group();
  gantry.position.copy(startSample.pos);
  gantry.rotation.y = startYaw;

  const checkTex = createCheckeredTexture();
  checkTex.repeat.set(3, 1);
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, track.roadWidth - 0.6),
    new THREE.MeshStandardMaterial({
      map: checkTex,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.position.y = 0.06;
  gantry.add(startLine);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
  const pillarGeo = new THREE.BoxGeometry(0.9, 7.6, 0.9);
  const pLeft = new THREE.Mesh(pillarGeo, pillarMat);
  pLeft.position.set(0, 3.8, -(roadHalf + 1.1));
  const pRight = new THREE.Mesh(pillarGeo, pillarMat);
  pRight.position.set(0, 3.8, roadHalf + 1.1);

  const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, track.roadWidth + 3.2), pillarMat);
  crossBeam.position.set(0, 7.4, 0);

  const bannerTex = createCheckeredTexture();
  bannerTex.repeat.set(6, 1);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(1.46, 1.1, track.roadWidth + 1.4),
    new THREE.MeshStandardMaterial({ map: bannerTex, roughness: 0.45 })
  );
  banner.position.set(0, 7.4, 0);
  gantry.add(pLeft, pRight, crossBeam, banner);

  // 5 Starting Lights on the front face of the gantry
  const startLightMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 5; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x3f1515,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
      roughness: 0.25,
    });
    startLightMats.push(lMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 10), lMat);
    bulb.position.set(-0.75, 6.2, (i - 2) * 1.15);
    gantry.add(bulb);
  }
  group.add(gantry);

  // Open Street Sprint: Dedicated Finish Gantry at the end (t ≈ 0.98) + end street barriers
  if (!closed) {
    const finSample = samples[Math.floor(0.98 * SAMPLE_COUNT)];
    const finGantry = new THREE.Group();
    finGantry.position.copy(finSample.pos);
    finGantry.rotation.y = -Math.atan2(finSample.tangent.z, finSample.tangent.x);

    const finLine = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, track.roadWidth - 0.6),
      new THREE.MeshStandardMaterial({
        map: checkTex,
        roughness: 0.55,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    finLine.rotation.x = -Math.PI / 2;
    finLine.position.y = 0.065;
    finGantry.add(finLine);

    const fpL = new THREE.Mesh(pillarGeo, pillarMat);
    fpL.position.set(0, 3.8, -(roadHalf + 1.1));
    const fpR = new THREE.Mesh(pillarGeo, pillarMat);
    fpR.position.set(0, 3.8, roadHalf + 1.1);
    const fBeam = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.9, track.roadWidth + 3.2), pillarMat);
    fBeam.position.set(0, 7.4, 0);

    const finCanvas = document.createElement('canvas');
    finCanvas.width = 512;
    finCanvas.height = 96;
    const fCtx = finCanvas.getContext('2d')!;
    fCtx.fillStyle = '#090d11';
    fCtx.fillRect(0, 0, 512, 96);
    fCtx.strokeStyle = '#f59e0b';
    fCtx.lineWidth = 6;
    fCtx.strokeRect(4, 4, 504, 88);
    fCtx.fillStyle = '#f59e0b';
    fCtx.font = 'bold 46px sans-serif';
    fCtx.textAlign = 'center';
    fCtx.fillText('META · LLEGADA B', 256, 62);
    const finSignTex = new THREE.CanvasTexture(finCanvas);
    finSignTex.colorSpace = THREE.SRGBColorSpace;
    const finSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 1.35, track.roadWidth + 1.2),
      new THREE.MeshStandardMaterial({
        map: finSignTex,
        emissiveMap: finSignTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.75,
      })
    );
    finSign.position.set(0, 7.4, 0);
    finGantry.add(fpL, fpR, fBeam, finSign);
    group.add(finGantry);

    // Road end-cap barriers at t=0 and t=1
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0x78350f,
      emissiveIntensity: 0.4,
      roughness: 0.4,
    });
    for (const endSample of [samples[0], samples[SAMPLE_COUNT - 1]]) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.25, track.roadWidth + 2.6), capMat);
      cap.position.copy(endSample.pos);
      cap.position.y += 0.65;
      cap.rotation.y = -Math.atan2(endSample.tangent.z, endSample.tangent.x);
      group.add(cap);
    }
  }

  // Boost Pads along the track
  const boostPads: BoostPadZone[] = [];
  const boostPadGeo = new THREE.PlaneGeometry(5.8, 3.4);
  for (const bt of track.boostPositions) {
    const sIdx = Math.min(SAMPLE_COUNT - 1, Math.floor(bt * SAMPLE_COUNT));
    const s = samples[sIdx];
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.3,
      roughness: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pad = new THREE.Mesh(boostPadGeo, padMat);
    pad.position.copy(s.pos);
    pad.position.y += 0.07;
    pad.rotation.order = 'YXZ';
    pad.rotation.y = -Math.atan2(s.tangent.z, s.tangent.x);
    pad.rotation.x = -Math.PI / 2;
    group.add(pad);
    boostPads.push({ t: bt, pos: s.pos.clone(), mesh: pad });
  }

  // Gasolinera & Pit Stop Bay on the right side
  const pitSample = samples[Math.floor(PIT_CENTER_T * SAMPLE_COUNT)];
  const pitBayCenter = pitSample.pos.clone().addScaledVector(pitSample.right, roadHalf + 2.6);
  const pitGroup = new THREE.Group();
  pitGroup.position.copy(pitBayCenter);
  pitGroup.rotation.y = -Math.atan2(pitSample.tangent.z, pitSample.tangent.x);

  // Pit stop glowing floor pad
  const pitFloorMat = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    emissive: 0x10b981,
    emissiveIntensity: 0.45,
    roughness: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const pitFloor = new THREE.Mesh(new THREE.PlaneGeometry(18, 4.6), pitFloorMat);
  pitFloor.rotation.x = -Math.PI / 2;
  pitFloor.position.y = 0.08;
  pitGroup.add(pitFloor);

  // Pit Canopy & Sign
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 96;
  const sCtx = signCanvas.getContext('2d')!;
  sCtx.fillStyle = '#090d11';
  sCtx.fillRect(0, 0, 512, 96);
  sCtx.strokeStyle = '#22c55e';
  sCtx.lineWidth = 6;
  sCtx.strokeRect(4, 4, 504, 88);
  sCtx.fillStyle = '#f59e0b';
  sCtx.font = 'bold 40px sans-serif';
  sCtx.textAlign = 'center';
  sCtx.fillText('GASOLINERA · PITS', 256, 62);
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.colorSpace = THREE.SRGBColorSpace;

  const canopyRoof = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.7, 5.4),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 })
  );
  canopyRoof.position.set(0, 4.8, 0.4);
  const canopySign = new THREE.Mesh(
    new THREE.BoxGeometry(14, 1.15, 0.25),
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: 0xffffff,
      emissiveIntensity: 0.9,
    })
  );
  canopySign.position.set(0, 4.8, -2.35);
  pitGroup.add(canopyRoof, canopySign);

  const canopyPillarMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.35, metalness: 0.6 });
  for (const px of [-6.4, 6.4]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.8, 0.42), canopyPillarMat);
    col.position.set(px, 2.4, 2.75);
    pitGroup.add(col);
  }
  // 2 Fuel Dispensers
  const pumpMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.5 });
  const pumpScreenMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 });
  for (const px of [-3.0, 3.0]) {
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.0, 0.65), pumpMat);
    pump.position.set(px, 1.0, 2.45);
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.7), pumpScreenMat);
    scr.position.set(px, 1.45, 2.45);
    pitGroup.add(pump, scr);
  }
  group.add(pitGroup);

  const pitZone: PitZone = {
    tStart: PIT_OPEN_START,
    tEnd: PIT_OPEN_END,
    bayStart: PIT_BAY_START,
    bayEnd: PIT_BAY_END,
    centerT: PIT_CENTER_T,
    pos: pitBayCenter.clone(),
    extraWidth: PIT_EXTRA_WIDTH,
  };

  // Avoidable Road Hazard Patches (potholes / debris strips that wear & puncture tires)
  const hazardZones: HazardZone[] = [];
  const hazardFracs = [
    { t: 0.21, latFrac: -0.44 },
    { t: 0.39, latFrac: 0.46 },
    { t: 0.68, latFrac: -0.4 },
    { t: 0.81, latFrac: 0.42 },
  ];
  const hazardMat = new THREE.MeshStandardMaterial({
    color: 0x292524,
    roughness: 0.98,
    metalness: 0.1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.45,
    roughness: 0.4,
  });
  for (const hz of hazardFracs) {
    const s = samples[Math.min(SAMPLE_COUNT - 1, Math.floor(hz.t * SAMPLE_COUNT))];
    const lat = hz.latFrac * roadHalf;
    const hPos = s.pos.clone().addScaledVector(s.right, lat);
    const hGroup = new THREE.Group();
    hGroup.position.copy(hPos);
    hGroup.rotation.y = -Math.atan2(s.tangent.z, s.tangent.x);

    const patch = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.95, 0.08, 10), hazardMat);
    patch.position.y = 0.05;
    const borderRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.05, 12),
      coneMat
    );
    borderRing.rotation.x = -Math.PI / 2;
    borderRing.position.y = 0.095;
    hGroup.add(patch, borderRing);
    group.add(hGroup);
    hazardZones.push({ t: hz.t, lateral: lat, radius: 2.05, pos: hPos });
  }

  // Trackside Scenery (InstancedMesh + urban intersections with traffic lights)
  buildTrackScenery(group, track, samples, roadHalf, isSoftwareGl, !closed);

  // 2D Minimap outline
  const outline2D: { x: number; z: number }[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    outline2D.push({ x: samples[i].pos.x, z: samples[i].pos.z });
  }
  if (!closed) {
    outline2D.push({ x: samples[SAMPLE_COUNT - 1].pos.x, z: samples[SAMPLE_COUNT - 1].pos.z });
  }

  const closestSample = (x: number, z: number, hintIdx?: number) => {
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIdx !== undefined && hintIdx >= 0 && hintIdx < SAMPLE_COUNT) {
      const win = 36;
      for (let offset = -win; offset <= win; offset++) {
        let idx = hintIdx + offset;
        if (closed) {
          idx = (idx + SAMPLE_COUNT) % SAMPLE_COUNT;
        } else if (idx < 0 || idx >= SAMPLE_COUNT) {
          continue;
        }
        const p = samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
      // Fallback full scan if vehicle drifted far from hint
      if (bestDistSq > 42 * 42) {
        for (let idx = 0; idx < SAMPLE_COUNT; idx += 2) {
          const p = samples[idx].pos;
          const dx = x - p.x;
          const dz = z - p.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestDistSq) {
            bestDistSq = d2;
            bestIdx = idx;
          }
        }
      }
    } else {
      for (let idx = 0; idx < SAMPLE_COUNT; idx++) {
        const p = samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestIdx = idx;
        }
      }
    }

    const s = samples[bestIdx];
    const lateralDist = (x - s.pos.x) * s.right.x + (z - s.pos.z) * s.right.z;
    return { idx: bestIdx, sample: s, lateralDist, distSq: bestDistSq };
  };

  return {
    group,
    curve,
    samples,
    closed,
    totalLength,
    roadWidth: track.roadWidth,
    startLightMats,
    boostPads,
    pitZone,
    hazardZones,
    outline2D,
    closestSample,
  };
}

function isNearTrack(x: number, z: number, samples: TrackSample[], minDist: number): boolean {
  const minD2 = minDist * minDist;
  for (let i = 0; i < samples.length; i += 4) {
    const p = samples[i].pos;
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx * dx + dz * dz < minD2) return true;
  }
  return false;
}

function buildTrackScenery(
  group: THREE.Group,
  track: TrackDef,
  samples: TrackSample[],
  roadHalf: number,
  isSoftwareGl: boolean,
  isOpenSprint: boolean
) {
  const dummy = new THREE.Object3D();
  const minClear = roadHalf + 8.5;

  // Deterministic PRNG
  let seed = track.id.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 31, 1337);
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (track.theme === 'sierra' || track.theme === 'gp') {
    // Pine trees via InstancedMesh (trunks + foliage cones)
    const treePositions: Array<{ x: number; z: number; sc: number }> = [];
    for (let i = 0; i < 420 && treePositions.length < 220; i++) {
      const s = samples[Math.floor(rand() * samples.length)];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = minClear + 4 + rand() * 85;
      const x = s.pos.x + s.right.x * side * dist + (rand() - 0.5) * 18;
      const z = s.pos.z + s.right.z * side * dist + (rand() - 0.5) * 18;
      if (!isNearTrack(x, z, samples, minClear)) {
        treePositions.push({ x, z, sc: 0.75 + rand() * 0.75 });
      }
    }

    if (treePositions.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 3.2, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3e28, roughness: 0.92 });
      const crownGeo = new THREE.ConeGeometry(2.6, 8.2, 8);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.85 });

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
      crowns.castShadow = !isSoftwareGl;

      const colorTmp = new THREE.Color();
      treePositions.forEach((tp, idx) => {
        dummy.position.set(tp.x, 1.4 * tp.sc, tp.z);
        dummy.scale.setScalar(tp.sc);
        dummy.rotation.set(0, rand() * Math.PI, 0);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tp.x, 5.2 * tp.sc, tp.z);
        dummy.updateMatrix();
        crowns.setMatrixAt(idx, dummy.matrix);

        colorTmp.setHSL(0.34 + (rand() - 0.5) * 0.04, 0.48, 0.22 + rand() * 0.1);
        crowns.setColorAt(idx, colorTmp);
      });
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      group.add(trunks, crowns);
    }
  }

  if (track.theme === 'canyon' || track.theme === 'sierra') {
    // Sandstone mesas / mountain boulders around perimeter
    const rockCount = track.theme === 'canyon' ? 110 : 55;
    const rockPositions: Array<{ x: number; z: number; sx: number; sy: number; sz: number }> = [];
    for (let i = 0; i < 240 && rockPositions.length < rockCount; i++) {
      const s = samples[Math.floor(rand() * samples.length)];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = minClear + 14 + rand() * 95;
      const x = s.pos.x + s.right.x * side * dist;
      const z = s.pos.z + s.right.z * side * dist;
      if (!isNearTrack(x, z, samples, minClear + 6)) {
        const isMesa = track.theme === 'canyon';
        rockPositions.push({
          x,
          z,
          sx: (isMesa ? 8 : 5) + rand() * 14,
          sy: (isMesa ? 12 : 6) + rand() * (isMesa ? 28 : 14),
          sz: (isMesa ? 8 : 5) + rand() * 14,
        });
      }
    }

    if (rockPositions.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(1, 0);
      const rockMat = new THREE.MeshStandardMaterial({
        color: track.theme === 'canyon' ? 0xb4532a : 0x646a6e,
        roughness: 0.94,
        flatShading: true,
      });
      const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockPositions.length);
      const col = new THREE.Color();
      rockPositions.forEach((rp, idx) => {
        dummy.position.set(rp.x, rp.sy * 0.38, rp.z);
        dummy.scale.set(rp.sx, rp.sy, rp.sz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.updateMatrix();
        rocks.setMatrixAt(idx, dummy.matrix);
        col.setHex(track.theme === 'canyon' ? 0xb4532a : 0x646a6e).offsetHSL(0, 0, (rand() - 0.5) * 0.12);
        rocks.setColorAt(idx, col);
      });
      rocks.computeBoundingSphere();
      group.add(rocks);
    }
  }

  const isCityTheme =
    track.theme === 'neon' ||
    track.theme === 'city' ||
    track.theme === 'metropolis' ||
    track.theme === 'harbor';

  if (isCityTheme) {
    // Urban buildings & skyscrapers via InstancedMesh
    const bldTex = createBuildingTexture();
    const isNightUrban = track.theme === 'neon' || track.theme === 'metropolis';
    const bldGeo = new THREE.BoxGeometry(1, 1, 1);
    const bldMat = new THREE.MeshStandardMaterial({
      map: bldTex,
      emissiveMap: bldTex,
      emissive: new THREE.Color(isNightUrban ? 0xffffff : 0xffe4b5),
      emissiveIntensity: isNightUrban ? 0.62 : 0.16,
      roughness: 0.45,
      metalness: 0.28,
    });

    const targetBldCount =
      track.theme === 'metropolis' ? 140 : track.theme === 'city' ? 135 : 96;
    const bldPositions: Array<{ x: number; z: number; w: number; h: number; d: number }> = [];
    for (let i = 0; i < 340 && bldPositions.length < targetBldCount; i++) {
      const s = samples[Math.floor(rand() * samples.length)];
      const side = rand() < 0.5 ? -1 : 1;
      const dist = minClear + 8 + rand() * 88;
      const x = s.pos.x + s.right.x * side * dist;
      const z = s.pos.z + s.right.z * side * dist;
      if (!isNearTrack(x, z, samples, minClear + 4)) {
        const tall = track.theme === 'metropolis' || track.theme === 'neon';
        bldPositions.push({
          x,
          z,
          w: 11 + rand() * 17,
          h: (tall ? 26 : 14) + rand() * (tall ? 74 : 42),
          d: 11 + rand() * 17,
        });
      }
    }

    if (bldPositions.length > 0) {
      const blds = new THREE.InstancedMesh(bldGeo, bldMat, bldPositions.length);
      const bColor = new THREE.Color();
      const dayPalette = [0xcbd5e1, 0x94a3b8, 0xd6d3d1, 0xbae6fd, 0xfde68a];
      const harborPalette = [0xf8fafc, 0xe0f2fe, 0xfed7aa, 0xcbd5e1];
      const nightPalette = [0xffffff, 0x93c5fd, 0xc4b5fd, 0xfde68a];

      bldPositions.forEach((bp, idx) => {
        dummy.position.set(bp.x, bp.h * 0.5 - 0.2, bp.z);
        dummy.scale.set(bp.w, bp.h, bp.d);
        dummy.rotation.set(0, track.theme === 'city' ? 0 : rand() * 0.35, 0);
        dummy.updateMatrix();
        blds.setMatrixAt(idx, dummy.matrix);

        const pal =
          track.theme === 'harbor'
            ? harborPalette
            : track.theme === 'city'
              ? dayPalette
              : nightPalette;
        bColor.setHex(pal[idx % pal.length]);
        blds.setColorAt(idx, bColor);
      });
      blds.computeBoundingSphere();
      group.add(blds);
    }

    // Trackside Streetlamps
    const lampCount = isOpenSprint ? 88 : 64;
    const poleGeo = new THREE.CylinderGeometry(0.14, 0.18, 6.5, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
    const bulbGeo = new THREE.BoxGeometry(1.1, 0.22, 0.45);
    const bulbHex = isNightUrban ? 0x38bdf8 : 0xfef08a;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: bulbHex,
      emissive: bulbHex,
      emissiveIntensity: isNightUrban ? 1.85 : 0.75,
    });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
    const bulbs = new THREE.InstancedMesh(bulbGeo, bulbMat, lampCount);
    for (let i = 0; i < lampCount; i++) {
      const s = samples[Math.floor((i / lampCount) * samples.length)];
      const side = i % 2 === 0 ? -1 : 1;
      const yaw = -Math.atan2(s.tangent.z, s.tangent.x);
      const px = s.pos.x + s.right.x * side * (roadHalf + 3.2);
      const pz = s.pos.z + s.right.z * side * (roadHalf + 3.2);
      dummy.position.set(px, s.pos.y + 3.25, pz);
      dummy.scale.setScalar(1);
      dummy.rotation.set(0, yaw, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        px - s.right.x * side * 0.6,
        s.pos.y + 6.45,
        pz - s.right.z * side * 0.6
      );
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
    }
    poles.computeBoundingSphere();
    bulbs.computeBoundingSphere();
    group.add(poles, bulbs);

    // Urban Cross-Street Intersections with Zebra Crosswalks & Stoplights
    const crossFracs = isOpenSprint ? [0.18, 0.36, 0.70, 0.85] : [0.22, 0.58];
    const crossAsphaltMat = new THREE.MeshStandardMaterial({
      color: isNightUrban ? 0x181e2b : 0x242830,
      roughness: 0.76,
    });
    const zebraMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const signalBoxMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.6 });
    const greenLightMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.5 });
    const redLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.4 });

    for (let ci = 0; ci < crossFracs.length; ci++) {
      const s = samples[Math.floor(crossFracs[ci] * samples.length)];
      if (Math.abs(s.pos.y) > 1.2) continue;
      const intersection = new THREE.Group();
      intersection.position.copy(s.pos);
      intersection.rotation.y = -Math.atan2(s.tangent.z, s.tangent.x);

      // Perpendicular city avenue cutting left-to-right across the route
      const crossRoad = new THREE.Mesh(
        new THREE.BoxGeometry(15, 0.05, 190),
        crossAsphaltMat
      );
      crossRoad.position.y = 0.015;
      intersection.add(crossRoad);

      // Zebra crosswalk stripes before & after the intersection
      for (let zi = -3; zi <= 3; zi++) {
        const stripeA = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.15), zebraMat);
        stripeA.rotation.x = -Math.PI / 2;
        stripeA.position.set(-8.6, 0.065, zi * 2.3);
        const stripeB = stripeA.clone();
        stripeB.position.x = 8.6;
        intersection.add(stripeA, stripeB);
      }

      // Corner Traffic Light Poles (Green for main boulevard, Red for cross street!)
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6.2, 6), poleMat);
        post.position.set(-7.5, 3.1, side * (roadHalf + 2.2));
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 4.4), poleMat);
        arm.position.set(-7.5, 5.9, side * (roadHalf + 0.1));
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 0.52), signalBoxMat);
        housing.position.set(-7.5, 5.55, side * (roadHalf - 1.5));
        const lampGreen = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), greenLightMat);
        lampGreen.position.set(-7.75, 5.2, side * (roadHalf - 1.5));
        const lampRed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), redLightMat);
        lampRed.position.set(-7.25, 5.85, side * (roadHalf - 1.5));
        intersection.add(post, arm, housing, lampGreen, lampRed);
      }
      group.add(intersection);
    }

    // City Avenue Overpass / Sign Arches
    const archFractions = isOpenSprint ? [0.28, 0.64, 0.89] : [0.24, 0.52, 0.78];
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.7,
      roughness: 0.3,
    });
    const signAccentMat = new THREE.MeshStandardMaterial({
      color: isNightUrban ? 0x06b6d4 : 0x16a34a,
      emissive: isNightUrban ? 0x06b6d4 : 0x14532d,
      emissiveIntensity: isNightUrban ? 1.2 : 0.3,
    });
    for (const af of archFractions) {
      const s = samples[Math.floor(af * samples.length) % samples.length];
      const arch = new THREE.Group();
      arch.position.copy(s.pos);
      arch.rotation.y = -Math.atan2(s.tangent.z, s.tangent.x);
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 7.2, 0.7), archMat);
      pL.position.set(0, 3.6, -(roadHalf + 1.3));
      const pR = pL.clone();
      pR.position.z = roadHalf + 1.3;
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.5, track.roadWidth + 3.4),
        signAccentMat
      );
      beam.position.set(0, 6.9, 0);
      arch.add(pL, pR, beam);
      group.add(arch);
    }

    // Boulevard trees for City & Harbor
    if (track.theme === 'city' || track.theme === 'harbor') {
      const treeSpots: Array<{ x: number; y: number; z: number }> = [];
      for (let i = 0; i < 64; i++) {
        const s = samples[Math.floor((i / 64) * samples.length)];
        const side = i % 2 === 0 ? 1 : -1;
        const tx = s.pos.x + s.right.x * side * (roadHalf + 5.2);
        const tz = s.pos.z + s.right.z * side * (roadHalf + 5.2);
        if (!isNearTrack(tx, tz, samples, roadHalf + 3.5)) {
          treeSpots.push({ x: tx, y: s.pos.y, z: tz });
        }
      }
      if (treeSpots.length > 0) {
        const tTrunks = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.22, 0.3, 3.4, 6),
          new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 }),
          treeSpots.length
        );
        const tCrowns = new THREE.InstancedMesh(
          track.theme === 'harbor'
            ? new THREE.ConeGeometry(2.4, 2.2, 7)
            : new THREE.DodecahedronGeometry(1.8, 0),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
          treeSpots.length
        );
        treeSpots.forEach((tp, idx) => {
          dummy.position.set(tp.x, tp.y + 1.7, tp.z);
          dummy.scale.setScalar(1);
          dummy.rotation.set(0, idx * 0.7, 0);
          dummy.updateMatrix();
          tTrunks.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(tp.x, tp.y + 4.1, tp.z);
          dummy.updateMatrix();
          tCrowns.setMatrixAt(idx, dummy.matrix);
        });
        tTrunks.computeBoundingSphere();
        tCrowns.computeBoundingSphere();
        group.add(tTrunks, tCrowns);
      }
    }

    // Harbor shipping cranes & container stacks
    if (track.theme === 'harbor') {
      const craneMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.6 });
      const contColors = [0x2563eb, 0xf59e0b, 0x10b981, 0xdc2626];
      for (let ci = 0; ci < 5; ci++) {
        const s = samples[Math.floor((0.12 + ci * 0.18) * samples.length)];
        const side = ci % 2 === 0 ? 1 : -1;
        const cx = s.pos.x + s.right.x * side * (roadHalf + 18);
        const cz = s.pos.z + s.right.z * side * (roadHalf + 18);
        if (!isNearTrack(cx, cz, samples, roadHalf + 10)) {
          const crane = new THREE.Group();
          crane.position.set(cx, 0, cz);
          crane.rotation.y = -Math.atan2(s.tangent.z, s.tangent.x);
          const leg1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 22, 1.1), craneMat);
          leg1.position.set(-4, 11, 0);
          const leg2 = leg1.clone();
          leg2.position.x = 4;
          const boom = new THREE.Mesh(new THREE.BoxGeometry(18, 1.4, 2.2), craneMat);
          boom.position.set(2, 22, 0);
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(7, 3.2, 3.2),
            new THREE.MeshStandardMaterial({ color: contColors[ci % contColors.length], roughness: 0.6 })
          );
          box.position.set(0, 1.6, 5.5);
          crane.add(leg1, leg2, boom, box);
          group.add(crane);
        }
      }
    }
  }

  if (track.theme === 'gp' || track.theme === 'oval') {
    // Grandstands along main straight & corners
    const standSpots = track.theme === 'oval' ? [0.05, 0.16, 0.52, 0.64] : [0.06, 0.28, 0.72];
    const standBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75 });
    const seatColors = [0xdc2626, 0xf59e0b, 0x2563eb, 0xf8fafc];
    for (let si = 0; si < standSpots.length; si++) {
      const s = samples[Math.floor(standSpots[si] * samples.length)];
      const side = si % 2 === 0 ? 1 : -1;
      const stand = new THREE.Group();
      stand.position.copy(s.pos).addScaledVector(s.right, side * (roadHalf + 11));
      stand.rotation.y = -Math.atan2(s.tangent.z, s.tangent.x) + (side === 1 ? 0 : Math.PI);

      const base = new THREE.Mesh(new THREE.BoxGeometry(36, 4.5, 9), standBaseMat);
      base.position.y = 2.25;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(37, 0.45, 10), standBaseMat);
      roof.position.set(0, 9.5, 0);
      roof.rotation.x = 0.12;
      stand.add(base, roof);

      for (let tier = 0; tier < 4; tier++) {
        const tierMesh = new THREE.Mesh(
          new THREE.BoxGeometry(35, 0.7, 1.8),
          new THREE.MeshStandardMaterial({ color: seatColors[(tier + si) % seatColors.length], roughness: 0.7 })
        );
        tierMesh.position.set(0, 2.5 + tier * 1.1, -2.5 + tier * 1.6);
        stand.add(tierMesh);
      }
      group.add(stand);
    }
  }
}
