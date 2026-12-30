import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react';

const GLB_URL = '/assets/dev/Original_Climbing_Animation_Demo.glb';
const TARGET_CLIP_NAME = 'Original_Climb_Loop';

interface ModelSummary {
  loaded: boolean;
  clipFound: boolean;
  clipName: string | null;
  allClips: string[];
  duration: number;
  channelCount: number;
  nodeCount: number;
  meshCount: number;
  skinCount: number;
  skeletonNodes: string[];
  materialCount: number;
  error: string | null;
}

interface PlaybackStats {
  playing: boolean;
  time: number;
  loopCount: number;
  armAngleDeg: number;
  rootY: number;
}

interface AnimationImportPreviewProps {
  onBack?: () => void;
}

declare global {
  interface Window {
    __ANIM_PREVIEW_DEBUG__?: {
      loaded: boolean;
      clipFound: boolean;
      clipName: string | null;
      duration: number;
      playing: boolean;
      time: number;
      loopCount: number;
      error: string | null;
      sampleJoints: Record<string, { rx: number; ry: number; rz: number; y: number }>;
    };
  }
}

const INITIAL_SUMMARY: ModelSummary = {
  loaded: false,
  clipFound: false,
  clipName: null,
  allClips: [],
  duration: 0,
  channelCount: 0,
  nodeCount: 0,
  meshCount: 0,
  skinCount: 0,
  skeletonNodes: [],
  materialCount: 0,
  error: null,
};

export function AnimationImportPreview({ onBack }: AnimationImportPreviewProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<{
    play: () => void;
    pause: () => void;
    restart: () => void;
  } | null>(null);

  const [summary, setSummary] = useState<ModelSummary>(INITIAL_SUMMARY);
  const [stats, setStats] = useState<PlaybackStats>({
    playing: false,
    time: 0,
    loopCount: 0,
    armAngleDeg: 0,
    rootY: 0,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x141820);
    scene.fog = new THREE.Fog(0x141820, 8, 22);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(2.3, 1.55, 3.15);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'default' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const orbit = new OrbitControls(camera, renderer.domElement);
    orbit.target.set(0, 1.05, 0);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.minDistance = 1.4;
    orbit.maxDistance = 8.0;
    orbit.update();

    // Clean studio lighting
    const hemi = new THREE.HemisphereLight(0xcdd7e6, 0x262930, 0.9);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dc, 1.8);
    key.position.set(3.5, 5.2, 4.0);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x6c9bd1, 0.85);
    rim.position.set(-3.2, 3.0, -3.5);
    scene.add(rim);

    // Ground grid & faint reference climbing wall + rungs behind the mannequin
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.MeshStandardMaterial({ color: 0x1b2029, roughness: 0.92, metalness: 0.05 })
    );
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(10, 20, 0x3b4454, 0x262c38);
    grid.position.y = 0.004;
    scene.add(grid);

    const refGroup = new THREE.Group();
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x232934,
      roughness: 0.95,
      metalness: 0.05,
      transparent: true,
      opacity: 0.55,
    });
    const rungMat = new THREE.MeshStandardMaterial({
      color: 0x5c6678,
      roughness: 0.7,
      metalness: 0.25,
    });
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.5, 0.06), wallMat);
    wallBack.position.set(0, 1.25, -0.46);
    refGroup.add(wallBack);
    for (let i = 0; i < 6; i++) {
      const rung = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.08), rungMat);
      rung.position.set(0, 0.35 + i * 0.36, -0.41);
      refGroup.add(rung);
    }
    scene.add(refGroup);

    const trackedDisposables: Array<{ dispose: () => void }> = [
      floor.geometry,
      floor.material as THREE.Material,
      wallMat,
      rungMat,
      wallBack.geometry,
      envTex,
      pmrem,
    ];

    let disposed = false;
    let mixer: THREE.AnimationMixer | null = null;
    let action: THREE.AnimationAction | null = null;
    let isPlaying = false;
    let loopCount = 0;
    let clipDuration = 0;
    let loadedModel: THREE.Object3D | null = null;
    const namedJoints: Record<string, THREE.Object3D> = {};

    const debugState = {
      loaded: false,
      clipFound: false,
      clipName: null as string | null,
      duration: 0,
      playing: false,
      time: 0,
      loopCount: 0,
      error: null as string | null,
      sampleJoints: {} as Record<string, { rx: number; ry: number; rz: number; y: number }>,
    };
    window.__ANIM_PREVIEW_DEBUG__ = debugState;

    const syncStats = () => {
      const t = action ? action.time : 0;
      const arm = namedJoints.L_UpperArm;
      const rootNode = namedJoints.Root;
      const armAngleDeg = arm ? Math.round(THREE.MathUtils.radToDeg(arm.rotation.x)) : 0;
      const rootY = rootNode ? Number(rootNode.position.y.toFixed(4)) : 0;

      debugState.playing = isPlaying;
      debugState.time = Number(t.toFixed(4));
      debugState.loopCount = loopCount;
      for (const name of ['Root', 'Spine', 'L_UpperArm', 'R_UpperArm', 'L_Forearm', 'L_Thigh', 'R_Thigh', 'L_Shin']) {
        const j = namedJoints[name];
        if (j) {
          debugState.sampleJoints[name] = {
            rx: Number(THREE.MathUtils.radToDeg(j.rotation.x).toFixed(2)),
            ry: Number(THREE.MathUtils.radToDeg(j.rotation.y).toFixed(2)),
            rz: Number(THREE.MathUtils.radToDeg(j.rotation.z).toFixed(2)),
            y: Number(j.position.y.toFixed(4)),
          };
        }
      }

      setStats({ playing: isPlaying, time: t, loopCount, armAngleDeg, rootY });
    };

    const handlePlay = () => {
      if (!action) return;
      action.paused = false;
      action.play();
      isPlaying = true;
      syncStats();
    };

    const handlePause = () => {
      if (!action) return;
      action.paused = true;
      isPlaying = false;
      syncStats();
    };

    const handleRestart = () => {
      if (!action || !mixer) return;
      loopCount = 0;
      action.reset();
      action.paused = false;
      action.play();
      mixer.update(0);
      isPlaying = true;
      syncStats();
    };

    controlsRef.current = {
      play: handlePlay,
      pause: handlePause,
      restart: handleRestart,
    };

    const loader = new GLTFLoader();
    loader.load(
      GLB_URL,
      (gltf) => {
        if (disposed) return;

        loadedModel = gltf.scene;
        const jointNames: string[] = [];
        let nodeCount = 0;
        let meshCount = 0;
        let skinCount = 0;
        const seenMaterials = new Set<THREE.Material>();
        const flatGeoCache = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();

        loadedModel.traverse((obj) => {
          nodeCount += 1;
          if (obj.name) namedJoints[obj.name] = obj;
          if (obj.name && !obj.name.startsWith('Mesh_') && obj.name !== 'Scene') {
            jointNames.push(obj.name);
          }
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            meshCount += 1;
            if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) skinCount += 1;
            // The source GLB cube mesh has no NORMAL attribute; convert to non-indexed flat normals for crisp facets
            if (mesh.geometry && !mesh.geometry.getAttribute('normal')) {
              let flatGeo = flatGeoCache.get(mesh.geometry);
              if (!flatGeo) {
                flatGeo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
                flatGeo.computeVertexNormals();
                flatGeoCache.set(mesh.geometry, flatGeo);
                trackedDisposables.push(flatGeo);
              }
              mesh.geometry = flatGeo;
            }
            const mat = mesh.material;
            if (mat && !Array.isArray(mat)) {
              const std = mat as THREE.MeshStandardMaterial;
              std.flatShading = true;
              std.needsUpdate = true;
              seenMaterials.add(std);
            }
          }
        });

        scene.add(loadedModel);

        const allClips = gltf.animations.map((c) => c.name);
        const clip =
          THREE.AnimationClip.findByName(gltf.animations, TARGET_CLIP_NAME) ??
          null;

        const nextSummary: ModelSummary = {
          loaded: true,
          clipFound: Boolean(clip),
          clipName: clip ? clip.name : null,
          allClips,
          duration: clip ? clip.duration : 0,
          channelCount: clip ? clip.tracks.length : 0,
          nodeCount,
          meshCount,
          skinCount,
          skeletonNodes: jointNames,
          materialCount: seenMaterials.size,
          error: clip ? null : `Clip "${TARGET_CLIP_NAME}" not found in GLB.`,
        };

        debugState.loaded = true;
        debugState.clipFound = nextSummary.clipFound;
        debugState.clipName = nextSummary.clipName;
        debugState.duration = nextSummary.duration;
        debugState.error = nextSummary.error;

        if (clip) {
          mixer = new THREE.AnimationMixer(loadedModel);
          mixer.addEventListener('loop', () => {
            loopCount += 1;
          });
          action = mixer.clipAction(clip);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.clampWhenFinished = false;
          clipDuration = clip.duration;
          action.play();
          isPlaying = true;
        }

        setSummary(nextSummary);
        syncStats();
      },
      undefined,
      (err) => {
        if (disposed) return;
        const msg = err instanceof Error ? err.message : 'Failed to load GLB asset.';
        debugState.error = msg;
        setSummary({ ...INITIAL_SUMMARY, error: msg });
      }
    );

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastTs = performance.now();
    let uiAcc = 0;

    const animate = (ts: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      if (mixer && isPlaying) {
        mixer.update(dt);
      }
      orbit.update();
      renderer.render(scene, camera);

      uiAcc += dt;
      if (uiAcc >= 0.08) {
        uiAcc = 0;
        syncStats();
      }
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      controlsRef.current = null;
      if (mixer) {
        mixer.stopAllAction();
        if (loadedModel) mixer.uncacheRoot(loadedModel);
      }
      orbit.dispose();
      for (const d of trackedDisposables) d.dispose();
      renderer.dispose();
      delete window.__ANIM_PREVIEW_DEBUG__;
      void clipDuration;
    };
  }, []);

  const handleBack = () => {
    if (onBack) {
      onBack();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete('anim_preview');
    window.location.href = url.toString();
  };

  return (
    <main
      className="relative h-full w-full overflow-hidden bg-[#141820] text-[#ebe5d8]"
      data-anim-preview="true"
      data-anim-loaded={summary.loaded ? 'true' : 'false'}
      data-anim-clip={summary.clipName ?? ''}
      data-anim-state={stats.playing ? 'playing' : 'paused'}
      data-anim-time={stats.time.toFixed(3)}
      data-anim-loops={String(stats.loopCount)}
    >
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Top-left header */}
      <div className="pointer-events-auto absolute top-4 left-4 flex items-center gap-3 border border-[#c99b62]/30 bg-[#11151d]/90 px-3 py-2">
        <button
          type="button"
          onClick={handleBack}
          className="flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/35 bg-[#1b2230] px-2.5 py-1 text-xs font-semibold tracking-[0.08em] text-[#ebe5d8] uppercase hover:bg-[#252e40]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>
        <div>
          <div className="font-display text-xs font-bold tracking-[0.14em] text-[#e7be84] uppercase">
            Dev Animation Import Test
          </div>
          <div className="text-[11px] text-[#a9b3c4]">
            Original_Climbing_Animation_Demo.glb
          </div>
        </div>
      </div>

      {/* Right diagnostic panel */}
      <aside className="pointer-events-auto absolute top-4 right-4 w-72 border border-[#c99b62]/30 bg-[#11151d]/92 p-3 text-xs">
        <div className="mb-2 border-b border-[#c99b62]/20 pb-1.5 font-display text-[11px] font-bold tracking-[0.14em] text-[#e7be84] uppercase">
          GLB Inspection
        </div>

        {summary.error && (
          <div className="mb-2 border border-red-400/40 bg-red-950/60 px-2 py-1.5 text-[11px] text-red-200">
            {summary.error}
          </div>
        )}

        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[11px]">
          <dt className="text-[#8e99ab]">Loaded</dt>
          <dd className={summary.loaded ? 'font-semibold text-emerald-300' : 'text-[#c7bfae]'}>
            {summary.loaded ? 'Yes' : 'Loading...'}
          </dd>
          <dt className="text-[#8e99ab]">Clip</dt>
          <dd className={summary.clipFound ? 'font-semibold text-emerald-300' : 'text-[#c7bfae]'}>
            {summary.clipFound ? summary.clipName : 'Not found'}
          </dd>
          <dt className="text-[#8e99ab]">Duration</dt>
          <dd>{summary.duration.toFixed(2)}s ({summary.channelCount} tracks)</dd>
          <dt className="text-[#8e99ab]">Hierarchy</dt>
          <dd>{summary.nodeCount} nodes / {summary.meshCount} box meshes</dd>
          <dt className="text-[#8e99ab]">Skins</dt>
          <dd>{summary.skinCount} (rigid node hierarchy)</dd>
          <dt className="text-[#8e99ab]">Playhead</dt>
          <dd className="tabular-nums">
            {stats.time.toFixed(2)}s / {summary.duration.toFixed(2)}s (loops: {stats.loopCount})
          </dd>
          <dt className="text-[#8e99ab]">L_UpperArm</dt>
          <dd className="tabular-nums">{stats.armAngleDeg}°</dd>
          <dt className="text-[#8e99ab]">Root Y</dt>
          <dd className="tabular-nums">{stats.rootY.toFixed(3)}m</dd>
        </dl>

        {summary.skeletonNodes.length > 0 && (
          <div className="mt-2.5 border-t border-[#c99b62]/20 pt-2">
            <div className="mb-1 text-[10px] font-semibold tracking-[0.1em] text-[#8e99ab] uppercase">
              Transform Nodes ({summary.skeletonNodes.length})
            </div>
            <div className="max-h-24 overflow-y-auto text-[10px] leading-relaxed text-[#b9c2d1]">
              {summary.skeletonNodes.join(', ')}
            </div>
          </div>
        )}
      </aside>

      {/* Bottom playback controls */}
      <div className="pointer-events-auto absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 border border-[#c99b62]/35 bg-[#11151d]/92 px-3 py-2">
        <button
          type="button"
          data-anim-play="true"
          disabled={!summary.clipFound || stats.playing}
          onClick={() => controlsRef.current?.play()}
          className="flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/40 bg-[#1e2a38] px-3 py-1.5 text-xs font-semibold tracking-[0.08em] text-[#ebe5d8] uppercase hover:bg-[#2a394c] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Play className="h-3.5 w-3.5" />
          Play
        </button>
        <button
          type="button"
          data-anim-pause="true"
          disabled={!summary.clipFound || !stats.playing}
          onClick={() => controlsRef.current?.pause()}
          className="flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/40 bg-[#1e2a38] px-3 py-1.5 text-xs font-semibold tracking-[0.08em] text-[#ebe5d8] uppercase hover:bg-[#2a394c] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Pause className="h-3.5 w-3.5" />
          Pause
        </button>
        <button
          type="button"
          data-anim-restart="true"
          disabled={!summary.clipFound}
          onClick={() => controlsRef.current?.restart()}
          className="flex cursor-pointer items-center gap-1.5 border border-[#c99b62]/40 bg-[#1e2a38] px-3 py-1.5 text-xs font-semibold tracking-[0.08em] text-[#ebe5d8] uppercase hover:bg-[#2a394c] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </button>
        <span className="ml-2 text-[11px] text-[#9aa5b8]">
          Drag to orbit · Scroll to zoom
        </span>
      </div>
    </main>
  );
}
