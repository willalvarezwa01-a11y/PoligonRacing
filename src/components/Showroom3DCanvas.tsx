import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildCar3D, BuiltCar3D } from '../game/carBuilder3d';
import { DEFAULT_CAR_TUNING, RACING_CARS } from '../game/racingCatalog';
import { CarDef, CarTuning } from '../game/racingTypes';

interface Showroom3DCanvasProps {
  carId: string;
  carDef?: CarDef;
  colorHex: string;
  tuning?: CarTuning;
  interactive?: boolean;
  cameraOffset?: [number, number, number];
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function Showroom3DCanvas({
  carId,
  carDef,
  colorHex,
  tuning = DEFAULT_CAR_TUNING,
  interactive = true,
  cameraOffset = [4.9, 2.05, 4.9],
}: Showroom3DCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const carGroupRef = useRef<THREE.Group | null>(null);
  const currentBuiltRef = useRef<BuiltCar3D | null>(null);
  const isSwRef = useRef(false);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const yawRef = useRef(0.55);
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const isSw = detectSoftwareGl();
    isSwRef.current = isSw;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSw,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSw ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSw;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(260, el.clientWidth || window.innerWidth);
    const h = Math.max(200, el.clientHeight || window.innerHeight);
    renderer.setSize(w, h);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d11);
    scene.fog = new THREE.Fog(0x090d11, 14, 42);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, w / h, 0.2, 100);
    camera.position.set(cameraOffset[0], cameraOffset[1], cameraOffset[2]);
    camera.lookAt(0, 0.72, 0);

    // Three-point studio lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.75);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e0, 2.8);
    keyLight.position.set(6, 10, 6);
    keyLight.castShadow = !isSw;
    if (keyLight.castShadow) {
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    // Turntable podium & floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(70, 70),
      new THREE.MeshStandardMaterial({ color: 0x0b1016, roughness: 0.35, metalness: 0.4 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = !isSw;
    scene.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.5, 3.7, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x141c26, roughness: 0.28, metalness: 0.65 })
    );
    plinth.position.y = 0.07;
    plinth.receiveShadow = !isSw;
    scene.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(3.52, 3.62, 64),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.145;
    scene.add(ring);

    const holder = new THREE.Group();
    holder.position.y = 0.14;
    scene.add(holder);
    carGroupRef.current = holder;

    let destroyed = false;
    let frameId = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (destroyed) return;
        const st = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (destroyed) return;
      const dt = Math.min(0.05, clock.getDelta());
      if (!draggingRef.current) {
        yawRef.current += dt * 0.42;
      }
      holder.rotation.y = yawRef.current;
      renderer.render(scene, camera);
      if (isSw) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    const onResize = () => {
      if (destroyed) return;
      const nw = Math.max(260, el.clientWidth || window.innerWidth);
      const nh = Math.max(200, el.clientHeight || window.innerHeight);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(el);
    window.addEventListener('resize', onResize);

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      scene.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      envRT.dispose();
      renderer.dispose();
      carGroupRef.current = null;
      currentBuiltRef.current = null;
      sceneRef.current = null;
    };
  }, []);

  // Swap car model whenever carId or colorHex changes without tearing down WebGLRenderer
  useEffect(() => {
    const holder = carGroupRef.current;
    if (!holder) return;

    if (currentBuiltRef.current) {
      holder.remove(currentBuiltRef.current.group);
      currentBuiltRef.current.group.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      currentBuiltRef.current = null;
    }

    const def = carDef ?? RACING_CARS.find((c) => c.id === carId) ?? RACING_CARS[0];
    const built = buildCar3D(def, colorHex, {
      isPlayer: true,
      isSoftwareGl: isSwRef.current,
      nightMode: true,
      tuning,
    });
    holder.add(built.group);
    currentBuiltRef.current = built;
  }, [carId, carDef, colorHex, tuning]);

  return (
    <div
      ref={mountRef}
      onPointerDown={(e) => {
        if (!interactive) return;
        draggingRef.current = true;
        lastXRef.current = e.clientX;
      }}
      onPointerMove={(e) => {
        if (!interactive || !draggingRef.current) return;
        const dx = e.clientX - lastXRef.current;
        lastXRef.current = e.clientX;
        yawRef.current += dx * 0.01;
      }}
      onPointerUp={() => {
        draggingRef.current = false;
      }}
      onPointerLeave={() => {
        draggingRef.current = false;
      }}
      className={`w-full h-full ${interactive ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
    />
  );
}
