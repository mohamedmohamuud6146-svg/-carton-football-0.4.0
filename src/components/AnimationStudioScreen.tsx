import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Download,
  Film,
  FlipHorizontal2,
  Grid3x3,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  Video,
} from 'lucide-react';
import { HOME_KIT, getEffectivePlayer, getPlayerById } from '../data/players';
import {
  getAnimationLibraryCatalog,
  validateImportedSkeleton,
  type AnimationCategory,
} from '../game/animationLibrary';
import {
  ALL_ANIMATION_STATES,
  blendAndApplyRigPose,
  computeTargetPoseForState,
  createNeutralPose,
  type AnimationStateId,
  type RigPose,
} from '../game/animationSystem';
import { createNeutralPoseSnapshot, sampleCustomClipPose } from '../game/customEngine';
import { buildPlayerRig, type PlayerRig } from '../game/models';
import { createBallTextures, createContactShadowTexture, createPitchTextures } from '../game/textures';
import {
  BINDABLE_MATCH_STATES,
  addKeyframeToClip,
  createBlankCustomClip,
  createSamplePreviewContext,
  mirrorPoseLeftRight,
  parseCustomClipJson,
  removeKeyframeFromClip,
  sampleEngineStateToCustomClip,
} from '../services/animationStudioStore';
import {
  convertVideoFileToAnimation,
  type VideoConversionResult,
  type VideoMotionPreset,
} from '../services/videoToAnimation';
import { PITCH_PRESETS, type CustomAnimationClip, type RigPoseSnapshot, type SaveData } from '../types/game';
import { deleteCustomAnimationInSave, upsertCustomAnimationInSave } from '../utils/storage';

interface AnimationStudioScreenProps {
  save: SaveData;
  onSaveChange: (next: SaveData) => void;
  onOpenEngineStudio: () => void;
  onBack: () => void;
}

type StudioTab = 'LIBRARY' | 'EDITOR' | 'VIDEO_IMPORT' | 'SAVED';
type CameraAngleId = 'THREE_QUARTER' | 'FRONT' | 'SIDE' | 'LOW_BOOT';

const CATEGORIES: Array<'ALL' | AnimationCategory> = [
  'ALL',
  'IDLE',
  'LOCOMOTION',
  'DRIBBLING',
  'PASSING',
  'SHOOTING',
  'DEFENDING',
  'GOALKEEPER',
  'CELEBRATIONS_REACTIONS',
  'REFEREE',
];

const JOINT_SLIDERS: Array<{
  key: keyof RigPoseSnapshot;
  ar: string;
  en: string;
  min: number;
  max: number;
  step: number;
}> = [
  { key: 'bodyY', ar: 'ارتفاع الجسم', en: 'Body Height', min: -0.45, max: 0.9, step: 0.02 },
  { key: 'bodyRotX', ar: 'ميل الجسم للأمام', en: 'Body Pitch', min: -1.4, max: 1.4, step: 0.04 },
  { key: 'bodyRotY', ar: 'دوران الجسم', en: 'Body Yaw', min: -3.14, max: 3.14, step: 0.05 },
  { key: 'torsoRotX', ar: 'انحناء الجذع', en: 'Torso Pitch', min: -0.9, max: 1.1, step: 0.04 },
  { key: 'torsoRotY', ar: 'التفاف الجذع', en: 'Torso Twist', min: -1.1, max: 1.1, step: 0.04 },
  { key: 'headRotX', ar: 'إمالة الرأس', en: 'Head Pitch', min: -0.7, max: 0.7, step: 0.04 },
  { key: 'headRotY', ar: 'التفات الرأس', en: 'Head Yaw', min: -1.0, max: 1.0, step: 0.04 },
  { key: 'leftArmRotX', ar: 'الذراع الأيسر (أمام/خلف)', en: 'L Arm Swing', min: -2.9, max: 2.2, step: 0.05 },
  { key: 'leftArmRotZ', ar: 'الذراع الأيسر (رفع جانبي)', en: 'L Arm Raise', min: -0.4, max: 2.6, step: 0.05 },
  { key: 'rightArmRotX', ar: 'الذراع الأيمن (أمام/خلف)', en: 'R Arm Swing', min: -2.9, max: 2.2, step: 0.05 },
  { key: 'rightArmRotZ', ar: 'الذراع الأيمن (رفع جانبي)', en: 'R Arm Raise', min: -2.6, max: 0.4, step: 0.05 },
  { key: 'leftForearmRotX', ar: 'ثني الساعد الأيسر', en: 'L Forearm', min: -2.2, max: 0.2, step: 0.05 },
  { key: 'rightForearmRotX', ar: 'ثني الساعد الأيمن', en: 'R Forearm', min: -2.2, max: 0.2, step: 0.05 },
  { key: 'leftLegRotX', ar: 'الفخذ الأيسر', en: 'L Thigh', min: -1.8, max: 1.8, step: 0.05 },
  { key: 'rightLegRotX', ar: 'الفخذ الأيمن', en: 'R Thigh', min: -1.8, max: 1.8, step: 0.05 },
  { key: 'leftShinRotX', ar: 'الركبة اليسرى', en: 'L Knee', min: -0.2, max: 2.1, step: 0.05 },
  { key: 'rightShinRotX', ar: 'الركبة اليمنى', en: 'R Knee', min: -0.2, max: 2.1, step: 0.05 },
];

function detectSoftwareWebGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function AnimationStudioScreen({
  save,
  onSaveChange,
  onOpenEngineStudio,
  onBack,
}: AnimationStudioScreenProps) {
  const isAr = save.settings.language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const viewportMountRef = useRef<HTMLDivElement | null>(null);

  const [tab, setTab] = useState<StudioTab>('LIBRARY');
  const [selectedState, setSelectedState] = useState<AnimationStateId>('SHOOT_FINESSE');
  const [catFilter, setCatFilter] = useState<'ALL' | AnimationCategory>('ALL');
  const [search, setSearch] = useState('');
  const [playing, setPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const [scrubNorm, setScrubNorm] = useState(0);
  const [showBall, setShowBall] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [controlsCollapsed, setControlsCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraAngleId>('THREE_QUARTER');
  const [webglError, setWebglError] = useState(false);
  const [notice, setNotice] = useState('');

  // Keyframe Editor state
  const [editingClip, setEditingClip] = useState<CustomAnimationClip>(() =>
    sampleEngineStateToCustomClip('CELEB_ARMS_RAISED', 'Signature Celebration', 'احتفال خاص', 'CELEB_ARMS_RAISED'),
  );
  const [activeKeyframeIdx, setActiveKeyframeIdx] = useState(0);
  const [jsonInput, setJsonInput] = useState('');
  const [showJsonBox, setShowJsonBox] = useState(false);
  const [skeletonCheckMsg, setSkeletonCheckMsg] = useState('');

  // Video-to-Animation Converter state
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoDurationSec, setVideoDurationSec] = useState(2.5);
  const [videoStartSec, setVideoStartSec] = useState(0);
  const [videoEndSec, setVideoEndSec] = useState(2.0);
  const [videoSampleCount, setVideoSampleCount] = useState(9);
  const [videoSmoothing, setVideoSmoothing] = useState(0.35);
  const [videoPreset, setVideoPreset] = useState<VideoMotionPreset>('AUTO');
  const [videoClipName, setVideoClipName] = useState('');
  const [videoBoundState, setVideoBoundState] = useState('AUTO_MATCH');
  const [videoConverting, setVideoConverting] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [videoResult, setVideoResult] = useState<VideoConversionResult | null>(null);
  const [videoError, setVideoError] = useState('');
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (videoPreviewUrl) {
        URL.revokeObjectURL(videoPreviewUrl);
      }
    };
  }, [videoPreviewUrl]);

  const catalog = useMemo(() => getAnimationLibraryCatalog(), []);
  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((c) => {
      if (catFilter !== 'ALL' && c.category !== catFilter) return false;
      if (!q) return true;
      return c.id.toLowerCase().includes(q) || c.category.toLowerCase().includes(q);
    });
  }, [catalog, catFilter, search]);

  const savedClips = save.customAnimations ?? [];

  // Shared mutable state refs for the 3D render loop (prevents React state from recreating WebGL context)
  const runtimeRef = useRef({
    tab,
    selectedState,
    editingClip,
    activeKeyframeIdx,
    playing,
    playbackSpeed,
    scrubNorm,
    showBall,
    showGrid,
  });
  runtimeRef.current = {
    tab,
    selectedState,
    editingClip,
    activeKeyframeIdx,
    playing,
    playbackSpeed,
    scrubNorm,
    showBall,
    showGrid,
  };

  const cameraSetterRef = useRef<((preset: CameraAngleId) => void) | null>(null);
  const ballMeshRef = useRef<THREE.Mesh | null>(null);
  const gridHelperRef = useRef<THREE.GridHelper | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((cur) => (cur === msg ? '' : cur)), 3000);
  };

  // Sync ball & grid toggles without tearing down WebGL
  useEffect(() => {
    if (ballMeshRef.current) ballMeshRef.current.visible = showBall;
    if (gridHelperRef.current) gridHelperRef.current.visible = showGrid;
  }, [showBall, showGrid]);

  // Camera preset switcher
  useEffect(() => {
    cameraSetterRef.current?.(cameraPreset);
  }, [cameraPreset]);

  // Three.js 3D Studio Viewport Lifecycle
  useEffect(() => {
    const mount = viewportMountRef.current;
    if (!mount) return;

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    try {
      const isSoftwareGl = detectSoftwareWebGl();
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const rect = mount.getBoundingClientRect();
      const width = Math.max(300, rect.width || window.innerWidth);
      const height = Math.max(240, rect.height || window.innerHeight);
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const handleLost = (e: Event) => {
        e.preventDefault();
        setWebglError(true);
      };
      const handleRestored = () => {
        setWebglError(false);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x091322);
      scene.fog = new THREE.FogExp2(0x091322, 0.032);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      disposables.push(envTex);
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 120);
      camera.position.set(2.4, 2.0, 4.1);

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 1.05, 0);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.06;
      controls.minDistance = 1.8;
      controls.maxDistance = 9.5;
      controls.maxPolarAngle = Math.PI / 2 - 0.03;

      cameraSetterRef.current = (preset: CameraAngleId) => {
        if (!controls) return;
        if (preset === 'FRONT') {
          camera.position.set(0, 1.75, 4.3);
          controls.target.set(0, 1.05, 0);
        } else if (preset === 'SIDE') {
          camera.position.set(4.2, 1.65, 0.2);
          controls.target.set(0, 1.05, 0);
        } else if (preset === 'LOW_BOOT') {
          camera.position.set(1.6, 0.65, 2.5);
          controls.target.set(0, 0.65, 0.2);
        } else {
          camera.position.set(2.4, 2.0, 4.1);
          controls.target.set(0, 1.05, 0);
        }
        controls.update();
      };

      // Three-Point Studio Lighting Rig
      const hemiLight = new THREE.HemisphereLight(0xa5c9ff, 0x16261c, 0.72);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
      keyLight.position.set(4.5, 7.5, 5.0);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
      rimLight.position.set(-4.2, 4.0, -4.5);
      scene.add(rimLight);

      const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const pitchTextures = createPitchTextures(PITCH_PRESETS['11v11'], maxAniso, 'DAY');
      disposables.push(pitchTextures.map, pitchTextures.bumpMap, pitchTextures.normalMap, pitchTextures.roughnessMap);

      const stageGeo = new THREE.CylinderGeometry(5.6, 5.8, 0.24, 48);
      const stageMat = new THREE.MeshStandardMaterial({
        map: pitchTextures.map,
        roughness: 0.85,
        metalness: 0.04,
      });
      const stageDisc = new THREE.Mesh(stageGeo, stageMat);
      stageDisc.position.y = -0.12;
      stageDisc.receiveShadow = true;
      scene.add(stageDisc);
      disposables.push(stageGeo, stageMat);

      const grid = new THREE.GridHelper(10, 20, 0x38bdf8, 0x1e3a5f);
      grid.position.y = 0.015;
      grid.visible = runtimeRef.current.showGrid;
      scene.add(grid);
      gridHelperRef.current = grid;

      // Football prop next to rig
      const ballTex = createBallTextures(maxAniso);
      disposables.push(ballTex.map, ballTex.bumpMap, ballTex.roughnessMap);
      const ballGeo = new THREE.SphereGeometry(0.18, 24, 18);
      const ballMat = new THREE.MeshStandardMaterial({
        map: ballTex.map,
        bumpMap: ballTex.bumpMap,
        bumpScale: 0.012,
        roughnessMap: ballTex.roughnessMap,
        roughness: 0.42,
        metalness: 0.08,
      });
      const ballMesh = new THREE.Mesh(ballGeo, ballMat);
      ballMesh.position.set(0.28, 0.18, 0.56);
      ballMesh.castShadow = !isSoftwareGl;
      ballMesh.visible = runtimeRef.current.showBall;
      scene.add(ballMesh);
      ballMeshRef.current = ballMesh;
      disposables.push(ballGeo, ballMat);

      // Build authentic composite PlayerRig from user's squad captain or star
      const leadId = save.settings.captainId ?? save.lineup11Ids[9] ?? save.lineup11Ids[0];
      const leadProfile = getEffectivePlayer(getPlayerById(leadId), save.playerLevels[leadId] ?? 1);
      const shadowTex = createContactShadowTexture();
      disposables.push(shadowTex);
      const rig: PlayerRig = buildPlayerRig(
        leadProfile,
        HOME_KIT,
        leadProfile.position === 'GK',
        true,
        shadowTex,
        maxAniso,
      );
      scene.add(rig.root);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      const currentPose: RigPose = createNeutralPose();
      const targetPose: RigPose = createNeutralPose();
      let animPhaseNorm = 0;
      let lastTimeMs = performance.now();

      const onResize = () => {
        if (!mount || !renderer) return;
        const r = mount.getBoundingClientRect();
        const w = Math.max(300, r.width);
        const h = Math.max(240, r.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', onResize);

      const afterDraw = (cb: () => void) => {
        if (disposed || !renderer) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (sync && status === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const tick = () => {
        if (disposed || !renderer) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeMs) / 1000));
        lastTimeMs = now;

        const st = runtimeRef.current;
        const useCustomClip = st.tab === 'EDITOR' || st.tab === 'VIDEO_IMPORT';
        if (st.playing) {
          const clipDur = useCustomClip ? Math.max(0.25, st.editingClip.durationSec) : 0.85;
          animPhaseNorm = (animPhaseNorm + (dt * st.playbackSpeed) / clipDur) % 1;
        } else {
          animPhaseNorm = st.scrubNorm;
        }

        if (useCustomClip) {
          if (!st.playing && st.editingClip.keyframes[st.activeKeyframeIdx]) {
            Object.assign(targetPose, st.editingClip.keyframes[st.activeKeyframeIdx].pose);
          } else {
            sampleCustomClipPose(st.editingClip, animPhaseNorm, targetPose);
          }
        } else {
          const ctx = createSamplePreviewContext(animPhaseNorm * Math.PI * 2, animPhaseNorm * 0.9);
          if (st.selectedState.startsWith('GK_')) ctx.isGK = true;
          if (st.selectedState.startsWith('CELEB_')) ctx.isCelebrating = true;
          computeTargetPoseForState(st.selectedState, ctx, targetPose);
        }

        blendAndApplyRigPose(rig, currentPose, targetPose, st.playing ? 18 : 28, dt);

        if (ballMesh.visible && st.playing) {
          ballMesh.rotation.x += dt * 1.4;
          ballMesh.rotation.z += dt * 0.9;
        }

        controls?.update();
        renderer.render(scene, camera);

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          frameId = window.requestAnimationFrame(tick);
        }
      };

      tick();

      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        window.removeEventListener('resize', onResize);
        renderer?.domElement.removeEventListener('webglcontextlost', handleLost);
        renderer?.domElement.removeEventListener('webglcontextrestored', handleRestored);
        rig.root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach((m) => m?.dispose());
            } else if (mesh.material) {
              mesh.material.dispose();
            }
          }
        });
        controls?.dispose();
        disposables.forEach((d) => d.dispose());
        renderer?.dispose();
      };
    } catch {
      setWebglError(true);
      return () => {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        controls?.dispose();
        renderer?.dispose();
      };
    }
  }, [save.lineup11Ids, save.playerLevels, save.settings.captainId]);

  const activeKeyframe = editingClip.keyframes[activeKeyframeIdx] ?? editingClip.keyframes[0];

  const handleCloneToEditor = (stateId: AnimationStateId) => {
    const cloned = sampleEngineStateToCustomClip(stateId);
    setEditingClip(cloned);
    setActiveKeyframeIdx(0);
    setTab('EDITOR');
    flash(isAr ? `تم نسخ ${stateId} إلى محرر الإطارات` : `Cloned ${stateId} into Keyframe Editor`);
  };

  const handleJointChange = (key: keyof RigPoseSnapshot, value: number) => {
    setPlaying(false);
    setEditingClip((prev) => {
      const nextFrames = prev.keyframes.map((kf, idx) =>
        idx === activeKeyframeIdx ? { ...kf, pose: { ...kf.pose, [key]: value } } : kf,
      );
      return { ...prev, keyframes: nextFrames, updatedAt: Date.now() };
    });
  };

  const handleAddKeyframe = () => {
    const basePose = activeKeyframe?.pose ?? createNeutralPoseSnapshot();
    const nextClip = addKeyframeToClip(editingClip, scrubNorm, basePose);
    const nextIdx = nextClip.keyframes.findIndex((k) => Math.abs(k.timeNorm - Number(scrubNorm.toFixed(2))) < 0.03);
    setEditingClip(nextClip);
    setActiveKeyframeIdx(Math.max(0, nextIdx));
    flash(isAr ? 'تمت إضافة إطار مفتاحي جديد' : 'Keyframe added');
  };

  const handleDeleteKeyframe = () => {
    if (editingClip.keyframes.length <= 1) return;
    const nextClip = removeKeyframeFromClip(editingClip, activeKeyframeIdx);
    setEditingClip(nextClip);
    setActiveKeyframeIdx(Math.max(0, activeKeyframeIdx - 1));
  };

  const handleMirrorPose = () => {
    if (!activeKeyframe) return;
    setEditingClip((prev) => ({
      ...prev,
      keyframes: prev.keyframes.map((kf, idx) =>
        idx === activeKeyframeIdx ? { ...kf, pose: mirrorPoseLeftRight(kf.pose) } : kf,
      ),
    }));
    flash(isAr ? 'تم عكس الوضعية يمين/يسار' : 'Mirrored L/R joints');
  };

  const handleResetPose = () => {
    setEditingClip((prev) => ({
      ...prev,
      keyframes: prev.keyframes.map((kf, idx) =>
        idx === activeKeyframeIdx ? { ...kf, pose: createNeutralPoseSnapshot() } : kf,
      ),
    }));
  };

  const handleSaveToGameData = () => {
    const nextSave = upsertCustomAnimationInSave(save, editingClip);
    onSaveChange(nextSave);
    flash(
      editingClip.boundState
        ? isAr
          ? `تم حفظ الحركة وربطها بـ ${editingClip.boundState} داخل بيانات اللعبة`
          : `Saved & bound clip to ${editingClip.boundState}`
        : isAr
        ? 'تم حفظ الحركة في بيانات اللعبة (SaveData)'
        : 'Animation saved to game data',
    );
  };

  const handleExportClipJson = async () => {
    const payload = JSON.stringify(editingClip, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      flash(isAr ? 'تم نسخ كود الحركة JSON' : 'Copied animation clip JSON');
    } catch {
      setJsonInput(payload);
      setShowJsonBox(true);
    }
  };

  const handleImportClipJson = () => {
    const parsed = parseCustomClipJson(jsonInput);
    if (!parsed.ok || !parsed.clip) {
      flash(isAr ? 'فشل الاستيراد: تأكد من صيغة JSON' : parsed.error ?? 'Import failed');
      return;
    }
    setEditingClip(parsed.clip);
    setActiveKeyframeIdx(0);
    setShowJsonBox(false);
    flash(isAr ? 'تم استيراد الحركة إلى المحرر' : 'Imported animation clip into editor');
  };

  const handleValidateMixamoPreset = () => {
    const sampleMixamo = [
      'mixamorig:Hips',
      'mixamorig:Spine1',
      'mixamorig:Head',
      'mixamorig:LeftArm',
      'mixamorig:RightArm',
      'mixamorig:LeftUpLeg',
      'mixamorig:RightUpLeg',
      'mixamorig:LeftLeg',
      'mixamorig:RightLeg',
    ];
    const check = validateImportedSkeleton(sampleMixamo);
    setSkeletonCheckMsg(
      check.valid
        ? isAr
          ? `هيكل متوافق (${check.detectedFormat}) · ${check.mappedBones.length} عظمة مربوطة بنجاح`
          : `Valid skeleton (${check.detectedFormat}) · ${check.mappedBones.length} mapped joints`
        : check.errors[0] ?? 'Invalid',
    );
  };

  const handleSelectVideoFile = (file: File | null) => {
    if (!file) return;
    setVideoError('');
    setVideoResult(null);
    setVideoFile(file);
    const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (!videoClipName.trim()) {
      setVideoClipName(baseName || (isAr ? 'حركة فيديو' : 'Video Motion'));
    }
    const nextUrl = URL.createObjectURL(file);
    setVideoPreviewUrl(nextUrl);
  };

  const handleConvertVideoToAnimation = async () => {
    if (!videoFile || videoConverting) return;
    setVideoConverting(true);
    setVideoProgress(0);
    setVideoError('');
    try {
      const boundArg = videoBoundState === 'AUTO_MATCH' ? undefined : videoBoundState;
      const result = await convertVideoFileToAnimation(videoFile, {
        name: videoClipName.trim() || undefined,
        nameAr: videoClipName.trim() || undefined,
        startSec: videoStartSec,
        endSec: videoEndSec,
        sampleCount: videoSampleCount,
        smoothing: videoSmoothing,
        motionPreset: videoPreset,
        boundState: boundArg,
        onProgress: (pct) => setVideoProgress(pct),
      });
      setVideoResult(result);
      setEditingClip(result.clip);
      setActiveKeyframeIdx(0);
      setPlaying(true);
      flash(
        isAr
          ? `تم تحويل الفيديو إلى ${result.clip.keyframes.length} إطاراً ثلاثي الأبعاد!`
          : `Converted video into ${result.clip.keyframes.length} 3D keyframes!`,
      );
    } catch (err) {
      setVideoError(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تحليل ملف الفيديو. جرّب MP4 أو WebM آخر.'
          : 'Failed to decode video file. Try another MP4 or WebM clip.',
      );
    } finally {
      setVideoConverting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-30 flex flex-col bg-[#08101c] text-slate-100 overflow-hidden">
      {/* Compact Studio Top Header */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0b1626] safe-pad-x safe-pad-t shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center justify-center w-10 h-10 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 cursor-pointer shrink-0"
            aria-label={isAr ? 'رجوع' : 'Back'}
          >
            <BackIcon className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2 truncate">
              <Film className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{isAr ? 'برنامج استوديو الأنيميشن 3D' : '3D Animation Studio'}</span>
            </h1>
            <div className="text-[11px] text-slate-400 tabular-nums truncate">
              {ALL_ANIMATION_STATES.length} {isAr ? 'حركة محرك' : 'engine states'} · {savedClips.length}{' '}
              {isAr ? 'حركة مخصصة' : 'custom clips'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <div className="flex items-center p-1 rounded-xl bg-[#070f1d] border border-white/10 overflow-x-auto no-scrollbar">
            {(['LIBRARY', 'EDITOR', 'VIDEO_IMPORT', 'SAVED'] as StudioTab[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-extrabold cursor-pointer whitespace-nowrap transition-colors flex items-center gap-1 ${
                  tab === t ? 'bg-amber-400 text-[#071122]' : 'text-slate-300 hover:text-white'
                }`}
              >
                {t === 'VIDEO_IMPORT' && <Video className="w-3.5 h-3.5 shrink-0" />}
                <span>
                  {t === 'LIBRARY'
                    ? isAr
                      ? 'المكتبة'
                      : 'Library'
                    : t === 'EDITOR'
                    ? isAr
                      ? 'محرر المفاصل'
                      : 'Keyframe Editor'
                    : t === 'VIDEO_IMPORT'
                    ? isAr
                      ? 'فيديو → أنيميشن'
                      : 'Video → Anim'
                    : `${isAr ? 'المحفوظة' : 'Saved'} (${savedClips.length})`}
                </span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenEngineStudio}
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'محرك اللعبة' : 'Engine Core'}</span>
          </button>
        </div>
      </header>

      {notice && (
        <div className="relative z-20 px-4 py-1.5 text-center text-xs font-bold bg-amber-950/85 border-b border-amber-400/30 text-amber-200">
          {notice}
        </div>
      )}

      {/* Main Split: Unobstructed 3D Viewport + Side Inspector Panel */}
      <div className="relative flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Isolated 3D WebGL Canvas Stage */}
        <div className="relative flex-1 min-h-[260px] bg-[#091322] overflow-hidden">
          {webglError ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center gap-2 bg-[#091322]">
              <Film className="w-10 h-10 text-amber-400" />
              <div className="text-sm font-bold text-white">
                {isAr ? 'تعذر تهيئة عارض WebGL ثلاثي الأبعاد' : 'WebGL 3D Viewport Unavailable'}
              </div>
              <div className="text-xs text-slate-400 max-w-sm">
                {isAr
                  ? 'لا يزال بإمكانك تعديل الإطارات وحفظ الحركات في بيانات اللعبة.'
                  : 'You can still edit keyframes and save animation data directly.'}
              </div>
            </div>
          ) : (
            <div ref={viewportMountRef} className="w-full h-full" aria-label="3D Animation Viewport" />
          )}

          {/* Top-Left Camera & Scene Switches (Clean solid buttons, zero backdrop-blur) */}
          <div className="absolute top-3 start-3 z-10 flex items-center gap-1.5 flex-wrap">
            {(['THREE_QUARTER', 'FRONT', 'SIDE', 'LOW_BOOT'] as CameraAngleId[]).map((cam) => (
              <button
                key={cam}
                type="button"
                onClick={() => setCameraPreset(cam)}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  cameraPreset === cam
                    ? 'bg-cyan-400 border-cyan-300 text-[#071122]'
                    : 'bg-[#0b1626]/95 border-white/15 text-slate-200 hover:border-white/35'
                }`}
              >
                <Camera className="w-3 h-3" />
                <span>
                  {cam === 'THREE_QUARTER'
                    ? '3/4'
                    : cam === 'FRONT'
                    ? isAr
                      ? 'أمامي'
                      : 'Front'
                    : cam === 'SIDE'
                    ? isAr
                      ? 'جانبي'
                      : 'Side'
                    : isAr
                    ? 'القدم'
                    : 'Boots'}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowBall((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                showBall
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-[#0b1626]/95 border-white/15 text-slate-400'
              }`}
            >
              {isAr ? 'الكرة' : 'Ball'}
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              className={`min-h-[36px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                showGrid
                  ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                  : 'bg-[#0b1626]/95 border-white/15 text-slate-400'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Collapsible Bottom Playback Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(640px,94%)] flex flex-col items-center">
            <button
              type="button"
              onClick={() => setControlsCollapsed((v) => !v)}
              className="px-3 py-1 rounded-t-lg border border-b-0 border-white/15 bg-[#0b1626]/95 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {controlsCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{controlsCollapsed ? (isAr ? 'إظهار شريط التحكم' : 'Show Dock') : isAr ? 'إخفاء الشريط' : 'Hide Dock'}</span>
            </button>

            {!controlsCollapsed && (
              <div className="w-full rounded-xl border border-white/15 bg-[#0b1626]/95 p-3 flex flex-wrap items-center gap-3 shadow-2xl">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="min-h-[42px] px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#071122] font-black text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  <span>{playing ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}</span>
                </button>

                <div className="flex-1 min-w-[140px] flex items-center gap-2">
                  <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                    {Math.round(scrubNorm * 100)}%
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={scrubNorm}
                    onChange={(e) => {
                      setPlaying(false);
                      setScrubNorm(Number(e.target.value));
                    }}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="flex items-center gap-1">
                  {[0.5, 1, 1.5].map((spd) => (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => setPlaybackSpeed(spd)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono tabular-nums cursor-pointer ${
                        playbackSpeed === spd
                          ? 'bg-cyan-400 text-[#071122]'
                          : 'bg-[#12223a] text-slate-300 hover:text-white'
                      }`}
                    >
                      {spd}x
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right / Bottom Studio Inspector Panel */}
        <aside className="w-full lg:w-[400px] xl:w-[430px] max-h-[48vh] lg:max-h-none border-t lg:border-t-0 lg:border-s border-white/10 bg-[#0b1626] flex flex-col overflow-hidden shrink-0">
          {tab === 'LIBRARY' && (
            <div className="flex-1 flex flex-col min-h-0 p-4 gap-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={isAr ? 'ابحث في 175+ حركة...' : 'Search 175+ motions...'}
                    className="w-full min-h-[40px] ps-8 pe-3 py-1.5 rounded-xl bg-[#070f1d] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleCloneToEditor(selectedState)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#071122] font-black text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{isAr ? 'نسخ للمحرر' : 'Clone'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 shrink-0">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer border ${
                      catFilter === cat
                        ? 'bg-cyan-400 border-cyan-300 text-[#071122]'
                        : 'bg-[#08101c] border-white/10 text-slate-300 hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto pitch-scroll space-y-1.5 pe-1">
                {filteredCatalog.map((item) => {
                  const active = selectedState === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSelectedState(item.id);
                        setPlaying(true);
                      }}
                      className={`w-full min-h-[44px] px-3 py-2 rounded-xl border text-start flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#152d4f] border-amber-400 text-white'
                          : 'bg-[#08101c] border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span className="text-xs font-mono font-bold truncate">{item.id}</span>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {item.durationSec.toFixed(2)}s
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'EDITOR' && (
            <div className="flex-1 overflow-y-auto pitch-scroll p-4 space-y-4">
              {/* Clip Metadata & Match Action Binding */}
              <div className="p-3.5 rounded-xl bg-[#08101c] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-amber-300">
                    {isAr ? 'بيانات الحركة وربطها بالمباراة' : 'Clip Settings & Match Binding'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingClip(createBlankCustomClip());
                      setActiveKeyframeIdx(0);
                    }}
                    className="text-[11px] font-bold text-cyan-300 hover:underline cursor-pointer"
                  >
                    {isAr ? '+ حركة فارغة' : '+ Blank Clip'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={isAr ? editingClip.nameAr : editingClip.name}
                    onChange={(e) =>
                      setEditingClip((prev) => ({
                        ...prev,
                        [isAr ? 'nameAr' : 'name']: e.target.value,
                      }))
                    }
                    placeholder={isAr ? 'اسم الحركة' : 'Clip name'}
                    className="min-h-[38px] px-2.5 py-1 rounded-lg bg-[#050b14] border border-white/15 text-xs text-white"
                  />
                  <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#050b14] border border-white/15">
                    <span className="text-[11px] text-slate-400">{isAr ? 'المدة' : 'Dur'}</span>
                    <input
                      type="number"
                      min={0.25}
                      max={4}
                      step={0.05}
                      value={editingClip.durationSec}
                      onChange={(e) =>
                        setEditingClip((prev) => ({
                          ...prev,
                          durationSec: Math.max(0.25, Math.min(4, Number(e.target.value) || 0.8)),
                        }))
                      }
                      className="w-full bg-transparent text-xs font-mono text-white focus:outline-none tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isAr ? 'ربط الحركة بحالة لعب حقيقية في المباراة:' : 'Bind to Live Match Action:'}
                  </label>
                  <select
                    value={editingClip.boundState ?? ''}
                    onChange={(e) =>
                      setEditingClip((prev) => ({
                        ...prev,
                        boundState: e.target.value || undefined,
                      }))
                    }
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#050b14] border border-white/15 text-xs text-white"
                  >
                    <option value="">{isAr ? 'بدون ربط (حفظ في المكتبة فقط)' : 'None (Studio clip only)'}</option>
                    {BINDABLE_MATCH_STATES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {isAr ? st.ar : st.en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleSaveToGameData}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#071122] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isAr ? 'حفظ في بيانات اللعبة' : 'Save to Game Data'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportClipJson}
                    title={isAr ? 'نسخ JSON' : 'Export JSON'}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-white/15 bg-[#0d1a2e] hover:bg-white/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowJsonBox((v) => !v)}
                    title={isAr ? 'استيراد JSON' : 'Import JSON'}
                    className="min-h-[42px] px-3 py-2 rounded-xl border border-white/15 bg-[#0d1a2e] hover:bg-white/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showJsonBox && (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <textarea
                      rows={3}
                      value={jsonInput}
                      onChange={(e) => setJsonInput(e.target.value)}
                      placeholder='{"name":"Custom Kick","keyframes":[...]}'
                      className="w-full p-2 rounded-lg bg-[#050b14] border border-white/15 text-[11px] font-mono text-cyan-200"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleImportClipJson}
                        className="min-h-[36px] px-3 py-1 rounded-lg bg-cyan-400 text-[#071122] font-black text-xs cursor-pointer"
                      >
                        {isAr ? 'استيراد' : 'Import'}
                      </button>
                      <button
                        type="button"
                        onClick={handleValidateMixamoPreset}
                        className="min-h-[36px] px-3 py-1 rounded-lg border border-white/15 text-xs font-bold text-slate-200 cursor-pointer"
                      >
                        {isAr ? 'فحص هيكل Mixamo' : 'Test Skeleton Retarget'}
                      </button>
                    </div>
                    {skeletonCheckMsg && (
                      <div className="text-[11px] text-emerald-300 font-bold">{skeletonCheckMsg}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Keyframe Strip */}
              <div className="p-3.5 rounded-xl bg-[#08101c] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white">
                    {isAr ? 'الإطارات المفتاحية (Keyframes)' : 'Keyframes'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleAddKeyframe}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-cyan-400 text-[#071122] font-black text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إضافة' : 'Add'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteKeyframe}
                      disabled={editingClip.keyframes.length <= 1}
                      className="min-h-[34px] px-2 py-1 rounded-lg border border-white/15 text-rose-300 disabled:opacity-35 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {editingClip.keyframes.map((kf, idx) => (
                    <button
                      key={`${kf.timeNorm}_${idx}`}
                      type="button"
                      onClick={() => {
                        setPlaying(false);
                        setActiveKeyframeIdx(idx);
                        setScrubNorm(kf.timeNorm);
                      }}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-mono font-bold tabular-nums cursor-pointer border ${
                        idx === activeKeyframeIdx
                          ? 'bg-amber-400 border-amber-300 text-[#071122]'
                          : 'bg-[#0b1626] border-white/10 text-slate-300'
                      }`}
                    >
                      {Math.round(kf.timeNorm * 100)}%
                    </button>
                  ))}
                </div>
              </div>

              {/* 11-Joint Biomechanical Pose Sliders */}
              {activeKeyframe && (
                <div className="p-3.5 rounded-xl bg-[#08101c] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-white">
                      {isAr ? 'تحريك المفاصل الثلاثية الأبعاد' : '3D Joint Controls'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleMirrorPose}
                        className="min-h-[32px] px-2 py-1 rounded-lg border border-white/15 text-[11px] font-bold text-cyan-200 flex items-center gap-1 cursor-pointer"
                      >
                        <FlipHorizontal2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'عكس' : 'Mirror'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleResetPose}
                        className="min-h-[32px] px-2 py-1 rounded-lg border border-white/15 text-[11px] font-bold text-slate-300 flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{isAr ? 'تصفير' : 'Reset'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {JOINT_SLIDERS.map((joint) => {
                      const val = activeKeyframe.pose[joint.key];
                      return (
                        <div key={joint.key} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300 font-semibold">{isAr ? joint.ar : joint.en}</span>
                            <span className="font-mono text-amber-300 tabular-nums">{val.toFixed(2)}</span>
                          </div>
                          <input
                            type="range"
                            min={joint.min}
                            max={joint.max}
                            step={joint.step}
                            value={val}
                            onChange={(e) => handleJointChange(joint.key, Number(e.target.value))}
                            className="w-full accent-amber-400 cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'VIDEO_IMPORT' && (
            <div className="flex-1 overflow-y-auto pitch-scroll p-4 space-y-3.5">
              <div className="p-3.5 rounded-xl bg-[#08101c] border border-cyan-400/25 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-cyan-300 shrink-0" />
                    <span className="text-xs font-extrabold text-white">
                      {isAr ? 'محوّل الفيديو إلى أنيميشن 3D' : 'Video-to-Animation Studio'}
                    </span>
                  </div>
                  {videoFile && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoFile(null);
                        setVideoPreviewUrl(null);
                        setVideoResult(null);
                        setVideoError('');
                      }}
                      className="text-[11px] font-bold text-slate-400 hover:text-white cursor-pointer"
                    >
                      {isAr ? 'مسح' : 'Clear'}
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {isAr
                    ? 'ارفع مقطع فيديو لحركة لاعب (MP4 / WebM / MOV)، وسنستخرج حركة الجسم والمفاصل تلقائياً ونعرضها مباشرة على اللاعب 3D.'
                    : 'Upload any player clip (MP4 / WebM / MOV) to extract body motion keyframes and drive the 3D footballer rig.'}
                </p>

                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  onChange={(e) => handleSelectVideoFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-dashed border-cyan-400/50 bg-[#0b1930] hover:bg-[#112445] text-cyan-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span className="truncate">
                    {videoFile
                      ? videoFile.name
                      : isAr
                      ? 'اختر ملف فيديو (MP4 / WebM / MOV)'
                      : 'Choose Video File (MP4 / WebM / MOV)'}
                  </span>
                </button>

                {videoPreviewUrl && (
                  <div className="rounded-xl overflow-hidden border border-white/15 bg-black">
                    <video
                      src={videoPreviewUrl}
                      controls
                      muted
                      playsInline
                      onLoadedMetadata={(e) => {
                        const dur = e.currentTarget.duration;
                        if (Number.isFinite(dur) && dur > 0) {
                          const clampedEnd = Number(Math.min(dur, 3.0).toFixed(2));
                          setVideoDurationSec(Number(dur.toFixed(2)));
                          setVideoStartSec(0);
                          setVideoEndSec(clampedEnd);
                        }
                      }}
                      className="w-full max-h-[168px] object-contain"
                    />
                  </div>
                )}
              </div>

              {/* Extraction Parameters */}
              <div className="p-3.5 rounded-xl bg-[#08101c] border border-white/10 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="col-span-2">
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isAr ? 'اسم الحركة الناتجة' : 'Output Clip Name'}
                    </label>
                    <input
                      type="text"
                      value={videoClipName}
                      onChange={(e) => setVideoClipName(e.target.value)}
                      placeholder={isAr ? 'مثال: مراوغة ميسي' : 'e.g. Custom Skill Move'}
                      className="w-full min-h-[38px] px-2.5 py-1 rounded-lg bg-[#050b14] border border-white/15 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isAr ? 'من الثانية' : 'Start (sec)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, videoDurationSec - 0.2)}
                      step={0.1}
                      value={videoStartSec}
                      onChange={(e) => {
                        const v = Math.max(0, Number(e.target.value) || 0);
                        setVideoStartSec(v);
                        if (videoEndSec <= v + 0.2) {
                          setVideoEndSec(Number(Math.min(videoDurationSec, v + 0.5).toFixed(2)));
                        }
                      }}
                      className="w-full min-h-[38px] px-2.5 py-1 rounded-lg bg-[#050b14] border border-white/15 text-xs font-mono text-white tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      {isAr ? 'إلى الثانية' : 'End (sec)'}
                    </label>
                    <input
                      type="number"
                      min={0.2}
                      max={Math.max(0.5, videoDurationSec)}
                      step={0.1}
                      value={videoEndSec}
                      onChange={(e) =>
                        setVideoEndSec(
                          Math.max(videoStartSec + 0.2, Math.min(videoDurationSec, Number(e.target.value) || 1.5)),
                        )
                      }
                      className="w-full min-h-[38px] px-2.5 py-1 rounded-lg bg-[#050b14] border border-white/15 text-xs font-mono text-white tabular-nums"
                    />
                  </div>
                </div>

                {/* Motion Style Preset */}
                <div>
                  <span className="block text-[11px] text-slate-400 mb-1.5">
                    {isAr ? 'نوع الحركة في الفيديو:' : 'Motion Profile:'}
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'AUTO', ar: 'تلقائي', en: 'Auto' },
                        { id: 'DRIBBLE_SKILL', ar: 'مهارة', en: 'Skill' },
                        { id: 'SHOT_KICK', ar: 'تسديدة', en: 'Shot' },
                        { id: 'CELEBRATION', ar: 'احتفال', en: 'Celeb' },
                        { id: 'GK_DIVE', ar: 'حارس', en: 'GK Dive' },
                      ] as Array<{ id: VideoMotionPreset; ar: string; en: string }>
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setVideoPreset(preset.id)}
                        className={`min-h-[36px] px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          videoPreset === preset.id
                            ? 'bg-cyan-400 border-cyan-300 text-[#071122]'
                            : 'bg-[#050b14] border-white/15 text-slate-300 hover:border-white/30'
                        }`}
                      >
                        {isAr ? preset.ar : preset.en}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sample Keyframe Density + Smoothing */}
                <div className="grid grid-cols-2 gap-2.5 items-center">
                  <div>
                    <span className="block text-[11px] text-slate-400 mb-1">
                      {isAr ? 'عدد الإطارات' : 'Keyframes'}
                    </span>
                    <div className="flex items-center gap-1">
                      {[6, 9, 12].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setVideoSampleCount(cnt)}
                          className={`flex-1 min-h-[36px] rounded-lg border text-xs font-mono font-bold tabular-nums cursor-pointer ${
                            videoSampleCount === cnt
                              ? 'bg-amber-400 border-amber-300 text-[#071122]'
                              : 'bg-[#050b14] border-white/15 text-slate-300'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1">
                      <span className="text-slate-400">{isAr ? 'النعومة' : 'Smooth'}</span>
                      <span className="font-mono text-cyan-300 tabular-nums">
                        {Math.round(videoSmoothing * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={videoSmoothing}
                      onChange={(e) => setVideoSmoothing(Number(e.target.value))}
                      className="w-full accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    {isAr ? 'ربط الحركة داخل المباراة:' : 'Auto-Bind Match State:'}
                  </label>
                  <select
                    value={videoBoundState}
                    onChange={(e) => setVideoBoundState(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1.5 rounded-lg bg-[#050b14] border border-white/15 text-xs text-white"
                  >
                    <option value="AUTO_MATCH">
                      {isAr ? 'تحديد تلقائي حسب نوع الحركة' : 'Auto-select by detected motion'}
                    </option>
                    <option value="">{isAr ? 'بدون ربط (للاستوديو فقط)' : 'None (Studio only)'}</option>
                    {BINDABLE_MATCH_STATES.map((st) => (
                      <option key={st.id} value={st.id}>
                        {isAr ? st.ar : st.en}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  disabled={!videoFile || videoConverting}
                  onClick={handleConvertVideoToAnimation}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-[#071122] font-black text-xs cursor-pointer transition-colors"
                >
                  {videoConverting
                    ? isAr
                      ? `جاري تحليل الفيديو... ${videoProgress}%`
                      : `Extracting Motion... ${videoProgress}%`
                    : isAr
                    ? 'تحويل الفيديو إلى أنيميشن 3D'
                    : 'Convert Video to 3D Animation'}
                </button>

                {videoError && (
                  <div className="p-2.5 rounded-lg bg-rose-950/80 border border-rose-500/40 text-[11px] text-rose-200 font-semibold">
                    {videoError}
                  </div>
                )}
              </div>

              {/* Converted Filmstrip & Save Actions */}
              {videoResult && (
                <div className="p-3.5 rounded-xl bg-[#08101c] border border-emerald-400/35 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-300">
                      {isAr ? 'النتيجة الجاهزة على اللاعب 3D' : 'Converted 3D Motion Ready'}
                    </span>
                    <span className="text-[11px] font-mono text-slate-300 tabular-nums">
                      {videoResult.detectedPreset} · {videoResult.clip.durationSec}s
                    </span>
                  </div>

                  {videoResult.warnings.length > 0 && (
                    <div className="text-[11px] text-amber-300">{videoResult.warnings[0]}</div>
                  )}

                  {/* Video-Frame Thumbnail Strip synced to Keyframes */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {videoResult.frameAnalyses.map((fa, idx) => (
                      <button
                        key={`${fa.timeSec}_${idx}`}
                        type="button"
                        onClick={() => {
                          setPlaying(false);
                          setActiveKeyframeIdx(idx);
                          setScrubNorm(fa.timeNorm);
                        }}
                        className={`rounded-lg overflow-hidden border text-start cursor-pointer transition-colors ${
                          !playing && idx === activeKeyframeIdx
                            ? 'border-amber-400 bg-amber-400/15'
                            : 'border-white/10 bg-[#050b14] hover:border-white/30'
                        }`}
                      >
                        {fa.thumbnailUrl ? (
                          <img src={fa.thumbnailUrl} alt="" className="w-full h-11 object-cover block" />
                        ) : (
                          <div className="w-full h-11 flex items-center justify-center text-[10px] text-slate-400 font-mono">
                            #{idx + 1}
                          </div>
                        )}
                        <div className="px-1.5 py-0.5 flex items-center justify-between text-[10px] font-mono text-slate-300 tabular-nums">
                          <span>{fa.timeSec.toFixed(1)}s</span>
                          <span className="text-cyan-300">{Math.round(fa.motionEnergy * 100)}%</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={handleSaveToGameData}
                      className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#071122] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isAr ? 'حفظ في بيانات اللعبة' : 'Save to Game Data'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('EDITOR')}
                      className="min-h-[42px] px-3 py-2 rounded-xl bg-cyan-400/20 border border-cyan-400/40 text-cyan-200 font-bold text-xs cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'تعديل المفاصل' : 'Refine Joints'}
                    </button>
                    <button
                      type="button"
                      onClick={handleExportClipJson}
                      title={isAr ? 'نسخ JSON' : 'Export JSON'}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-white/15 bg-[#0d1a2e] hover:bg-white/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'SAVED' && (
            <div className="flex-1 overflow-y-auto pitch-scroll p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-white">
                  {isAr ? 'الحركات المحفوظة في بيانات اللعبة' : 'Saved Game-Data Animations'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingClip(createBlankCustomClip());
                    setActiveKeyframeIdx(0);
                    setTab('EDITOR');
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-amber-400 text-[#071122] text-xs font-black cursor-pointer"
                >
                  {isAr ? '+ حركة جديدة' : '+ New'}
                </button>
              </div>

              {savedClips.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {isAr
                    ? 'لم تحفظ أي حركات مخصصة بعد. انسخ أي حركة من المكتبة أو أنشئ حركة جديدة في المحرر.'
                    : 'No custom animations saved yet. Clone a clip from the Library or create one in Keyframe Editor.'}
                </div>
              ) : (
                savedClips.map((clip) => (
                  <div
                    key={clip.id}
                    className="p-3.5 rounded-xl bg-[#08101c] border border-white/10 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white truncate">
                          {isAr ? clip.nameAr : clip.name}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                          {clip.keyframes.length} {isAr ? 'إطارات' : 'frames'} · {clip.durationSec}s
                          {clip.boundState ? ` · ${clip.boundState}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClip(clip);
                            setActiveKeyframeIdx(0);
                            setTab('EDITOR');
                            setPlaying(true);
                          }}
                          className="min-h-[36px] px-2.5 py-1 rounded-lg bg-cyan-400/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold cursor-pointer"
                        >
                          {isAr ? 'تعديل' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSaveChange(deleteCustomAnimationInSave(save, clip.id))}
                          className="min-h-[36px] w-9 flex items-center justify-center rounded-lg border border-white/15 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
