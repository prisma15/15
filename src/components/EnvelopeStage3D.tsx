import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { INVITATION_CONFIG } from '../config/invitation';
import {
  clamp,
  computeFlapProfile,
  easeInCubic,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  span,
} from '../three/envelopeMath';
import {
  createCanvasTex,
  createPaperGrainTextures,
  ENVELOPE_FLAP_H,
  ENVELOPE_FRONT_H,
  ENVELOPE_HINGE_ROWS,
  ENVELOPE_TIP_HW,
  ENVELOPE_TIP_Y,
  flapTipAt,
  loadFirstAvailableImage,
  paintEnvelopeBackOuterTexture,
  paintFlapOuterTexture,
  paintInnerCardFrame,
  paintLinerTexture,
  paintPocketFrontTexture,
  paintWaxSealTextures,
  prepareEnvelopeTextureSource,
} from '../three/envelopeTextures';

export interface EnvelopeStage3DProps {
  isOpen: boolean;
  entranceActive: boolean;
  resetSignal: number;
  videoElement: HTMLVideoElement | null;
  preloadedTexture: HTMLImageElement | null;
  onTapEnvelope: () => void;
  onOpenAnimationComplete: () => void;
}

function createGridGeo(cols: number, rows: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const n = (cols + 1) * (rows + 1);
  const pos = new Float32Array(3 * n);
  const uv = new Float32Array(2 * n);
  const idx: number[] = [];

  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const k = r * (cols + 1) + c;
      uv[2 * k] = c / cols;
      uv[2 * k + 1] = 1 - r / rows;
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + 1;
      const d = a + cols + 1;
      const e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }

  g.setIndex(idx);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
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

export function EnvelopeStage3D({
  isOpen,
  entranceActive,
  resetSignal,
  videoElement,
  preloadedTexture,
  onTapEnvelope,
  onOpenAnimationComplete,
}: EnvelopeStage3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const callbacksRef = useRef({ onTapEnvelope, onOpenAnimationComplete });
  callbacksRef.current = { onTapEnvelope, onOpenAnimationComplete };

  const videoRef = useRef<HTMLVideoElement | null>(videoElement);
  videoRef.current = videoElement;

  const initialTextureRef = useRef<HTMLImageElement | null>(preloadedTexture);
  if (!initialTextureRef.current && preloadedTexture) {
    initialTextureRef.current = preloadedTexture;
  }

  const initialEntranceActiveRef = useRef<boolean>(entranceActive);

  const controlRef = useRef<{
    startEntrance: () => void;
    triggerOpen: () => void;
    triggerReset: () => void;
    applyCustomTexture: (img: HTMLImageElement) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'pan-y';
    canvas.setAttribute('data-testid', 'envelope-canvas');
    canvas.setAttribute('aria-label', 'Sobre 3D interactivo de invitación');
    container.appendChild(canvas);

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      32,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.04,
      60,
    );

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/Cool 3-point lighting rig
    const hemi = new THREE.HemisphereLight('#fff5f7', '#201329', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff0de', 2.25);
    keyLight.position.set(2.2, 3.2, 3.8);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#ff86aa', 2.1, 12);
    rimLight.position.set(-2.3, 1.8, -1.6);
    scene.add(rimLight);

    const goldFill = new THREE.PointLight('#dfc084', 1.25, 10);
    goldFill.position.set(2.1, -0.4, 2.4);
    scene.add(goldFill);

    // Tactile paper grain bump & roughness
    const paperGrain = createPaperGrainTextures(maxAnisotropy);

    // Canvas textures (adaptable to custom image!)
    const frontBundle = createCanvasTex(1024, ENVELOPE_FRONT_H, true, maxAnisotropy);
    const backOuterBundle = createCanvasTex(1024, ENVELOPE_FRONT_H, true, maxAnisotropy);
    const linerBundle = createCanvasTex(1024, ENVELOPE_FRONT_H, true, maxAnisotropy);
    const flapOuterBundle = createCanvasTex(1024, ENVELOPE_FLAP_H, true, maxAnisotropy);
    const flapInnerBundle = createCanvasTex(1024, ENVELOPE_FLAP_H, true, maxAnisotropy);
    const sealColorBundle = createCanvasTex(512, 512, true, maxAnisotropy);
    const sealBumpBundle = createCanvasTex(512, 512, false, maxAnisotropy);
    const cardBundle = createCanvasTex(800, 1060, true, maxAnisotropy);

    let appliedTextureRef: HTMLImageElement | null = null;
    const paintAllEnvelopeTextures = (img: HTMLImageElement | null) => {
      if (img && appliedTextureRef === img) return;
      appliedTextureRef = img;
      const prepared = prepareEnvelopeTextureSource(img, 1024);
      paintPocketFrontTexture(frontBundle, prepared);
      paintEnvelopeBackOuterTexture(backOuterBundle, prepared);
      paintLinerTexture(linerBundle, prepared, 19);
      paintFlapOuterTexture(flapOuterBundle, prepared);
      paintLinerTexture(flapInnerBundle, prepared, 31);
      paintWaxSealTextures(sealColorBundle, sealBumpBundle, INVITATION_CONFIG.monogram);
    };

    // Paint synchronously with already-preloaded texture on frame 1 (zero pop-in!)
    paintAllEnvelopeTextures(initialTextureRef.current);
    paintInnerCardFrame(cardBundle, videoRef.current, 0, {
      eventTitle: INVITATION_CONFIG.eventTitle,
      line1: INVITATION_CONFIG.honoreeLine1,
      line2: INVITATION_CONFIG.honoreeLine2,
      dateLong: INVITATION_CONFIG.dateLong,
      venueName: INVITATION_CONFIG.venueName,
      venueCity: INVITATION_CONFIG.venueCity,
    });

    let disposed = false;
    if (!initialTextureRef.current) {
      loadFirstAvailableImage(INVITATION_CONFIG.assets.envelopeTexturePaths).then(
        (customImg) => {
          if (!disposed && customImg) {
            paintAllEnvelopeTextures(customImg);
          }
        },
      );
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        paintWaxSealTextures(sealColorBundle, sealBumpBundle, INVITATION_CONFIG.monogram);
        paintInnerCardFrame(cardBundle, videoRef.current, performance.now() * 0.001, {
          eventTitle: INVITATION_CONFIG.eventTitle,
          line1: INVITATION_CONFIG.honoreeLine1,
          line2: INVITATION_CONFIG.honoreeLine2,
          dateLong: INVITATION_CONFIG.dateLong,
          venueName: INVITATION_CONFIG.venueName,
          venueCity: INVITATION_CONFIG.venueCity,
        });
      });
    }

    // Envelope 3D Hierarchy
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const envOuter = new THREE.Group();
    const envLean = new THREE.Group();
    envLean.rotation.x = (-6 * Math.PI) / 180;
    rootGroup.add(envOuter);
    envOuter.add(envLean);

    const makePaperMat = (
      map: THREE.Texture,
      extra: THREE.MeshPhysicalMaterialParameters = {},
    ) =>
      new THREE.MeshPhysicalMaterial({
        map,
        color: 0xffffff,
        roughness: 0.78,
        roughnessMap: paperGrain.roughness,
        metalness: 0.04,
        sheen: 0.14,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color('#804766'),
        bumpMap: paperGrain.bump,
        bumpScale: 0.016,
        envMapIntensity: 0.2,
        ...extra,
      });

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const backGeo = new THREE.PlaneGeometry(1.6, 1.08);
    geometries.push(backGeo);

    const backLinerMat = makePaperMat(linerBundle.texture, { roughness: 0.56 });
    const backOutMat = makePaperMat(backOuterBundle.texture, { side: THREE.BackSide });
    materials.push(backLinerMat, backOutMat);

    const backLiner = new THREE.Mesh(backGeo, backLinerMat);
    backLiner.position.set(0, 0.54, -0.016);
    const backOuter = new THREE.Mesh(backGeo, backOutMat);
    backOuter.position.copy(backLiner.position);

    // Front V-Pocket
    const pocketShape = new THREE.Shape();
    pocketShape.moveTo(-0.8, 0);
    pocketShape.lineTo(0.8, 0);
    pocketShape.lineTo(0.8, 1.08);
    pocketShape.lineTo(0, 0.54);
    pocketShape.lineTo(-0.8, 1.08);
    pocketShape.closePath();

    const pocketGeo = new THREE.ShapeGeometry(pocketShape);
    {
      const p = pocketGeo.attributes.position;
      const uv = pocketGeo.attributes.uv;
      for (let k = 0; k < p.count; k++) {
        uv.setXY(k, (p.getX(k) + 0.8) / 1.6, p.getY(k) / 1.08);
      }
    }
    geometries.push(pocketGeo);

    const pocketMat = makePaperMat(frontBundle.texture);
    const pocketInMat = makePaperMat(linerBundle.texture, { side: THREE.BackSide });
    materials.push(pocketMat, pocketInMat);

    const pocket = new THREE.Mesh(pocketGeo, pocketMat);
    pocket.position.z = 0.004;
    const pocketIn = new THREE.Mesh(pocketGeo, pocketInMat);
    pocketIn.position.z = 0.004;

    // 3D Gold-foil piping along the V-pocket seam
    const goldFoilMat = new THREE.MeshPhysicalMaterial({
      color: '#dfc084',
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.65,
      envMapIntensity: 1.35,
    });
    materials.push(goldFoilMat);

    const foilCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.798, 0.004, 0.0065),
      new THREE.Vector3(-0.4, 0.39, 0.0065),
      new THREE.Vector3(0, 0.625, 0.0065),
    );
    const foilCurveRight = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0.625, 0.0065),
      new THREE.Vector3(0.4, 0.39, 0.0065),
      new THREE.Vector3(0.798, 0.004, 0.0065),
    );
    const foilLeftGeo = new THREE.TubeGeometry(foilCurve, 20, 0.0032, 6, false);
    const foilRightGeo = new THREE.TubeGeometry(foilCurveRight, 20, 0.0032, 6, false);
    geometries.push(foilLeftGeo, foilRightGeo);

    const foilLeft = new THREE.Mesh(foilLeftGeo, goldFoilMat);
    const foilRight = new THREE.Mesh(foilRightGeo, goldFoilMat);

    // Side & bottom folded edges
    const edgeGeoV = new THREE.PlaneGeometry(0.02, 1.08);
    const edgeGeoH = new THREE.PlaneGeometry(1.6, 0.02);
    geometries.push(edgeGeoV, edgeGeoH);
    const edgeMat = makePaperMat(backOuterBundle.texture, { side: THREE.DoubleSide });
    materials.push(edgeMat);

    const leftEdge = new THREE.Mesh(edgeGeoV, edgeMat);
    leftEdge.rotation.y = Math.PI / 2;
    leftEdge.position.set(-0.8, 0.54, -0.006);

    const rightEdge = new THREE.Mesh(edgeGeoV, edgeMat);
    rightEdge.rotation.y = Math.PI / 2;
    rightEdge.position.set(0.8, 0.54, -0.006);

    const botEdge = new THREE.Mesh(edgeGeoH, edgeMat);
    botEdge.rotation.x = Math.PI / 2;
    botEdge.position.set(0, 0.001, -0.006);

    envLean.add(
      backLiner,
      backOuter,
      pocket,
      pocketIn,
      foilLeft,
      foilRight,
      leftEdge,
      rightEdge,
      botEdge,
    );

    // Deformable Triangular Flap
    const FLAP_LEN = 0.648;
    const FLAP_HINGE_R = 0.0115;
    const FLAP_ROWS = 40;
    const FLAP_COLS = 20;
    const SEAL_ROW = 31.05;

    const flapRows: [number, number][] = [];
    for (let i = 0; i <= 4; i++) {
      flapRows.push([(ENVELOPE_HINGE_ROWS * i) / 4, 512]);
    }
    for (let i = 1; i <= 36; i++) {
      const t = i / 36;
      flapRows.push([
        lerp(ENVELOPE_HINGE_ROWS, ENVELOPE_TIP_Y, t),
        lerp(512, ENVELOPE_TIP_HW, t),
      ]);
    }
    for (let i = 1; i <= 10; i++) {
      const [cx, cy] = flapTipAt((i / 10) * 0.5);
      flapRows.push([cy, Math.max(0.5, cx - 512)]);
    }

    const flapGeo = createGridGeo(FLAP_COLS, flapRows.length - 1);
    {
      const uv = flapGeo.attributes.uv.array as Float32Array;
      flapRows.forEach(([cy, hw], r) => {
        for (let k = 0; k <= FLAP_COLS; k++) {
          const j = (r * (FLAP_COLS + 1) + k) * 2;
          uv[j] = (512 - hw + (2 * hw * k) / FLAP_COLS) / 1024;
          uv[j + 1] = 1 - cy / ENVELOPE_FLAP_H;
        }
      });
    }
    geometries.push(flapGeo);

    const flapOutMat = makePaperMat(flapOuterBundle.texture);
    const flapInMat = makePaperMat(flapInnerBundle.texture, {
      side: THREE.BackSide,
      roughness: 0.56,
    });
    materials.push(flapOutMat, flapInMat);

    const flapMesh = new THREE.Mesh(flapGeo, flapOutMat);
    const flapInMesh = new THREE.Mesh(flapGeo, flapInMat);
    flapMesh.frustumCulled = false;
    flapInMesh.frustumCulled = false;
    envLean.add(flapMesh, flapInMesh);

    // Multi-part sculpted Wax Seal ("M" + gold inner bezel + organic rim)
    const sealGroup = new THREE.Group();
    envLean.add(sealGroup);

    const sealProfile = [
      [0, 0],
      [0.125, 0],
      [0.138, 0.006],
      [0.135, 0.016],
      [0.126, 0.023],
      [0.112, 0.026],
      [0, 0.026],
    ].map(([a, b]) => new THREE.Vector2(a, b));

    const sealRimGeo = new THREE.LatheGeometry(sealProfile, 56);
    // Subtle organic hand-poured wax wave around rim
    {
      const pos = sealRimGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vz = pos.getZ(i);
        const r = Math.hypot(vx, vz);
        if (r > 0.118) {
          const theta = Math.atan2(vz, vx);
          const wave = 1 + Math.sin(theta * 5) * 0.03 + Math.cos(theta * 9) * 0.018;
          pos.setX(i, vx * wave);
          pos.setZ(i, vz * wave);
        }
      }
      sealRimGeo.computeVertexNormals();
    }
    geometries.push(sealRimGeo);

    const sealRimMat = new THREE.MeshPhysicalMaterial({
      color: '#9b1c48',
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.45,
      clearcoatRoughness: 0.28,
      envMapIntensity: 0.35,
    });
    materials.push(sealRimMat);
    const sealRim = new THREE.Mesh(sealRimGeo, sealRimMat);

    const sealBezelGeo = new THREE.TorusGeometry(0.112, 0.0045, 10, 48);
    geometries.push(sealBezelGeo);
    const sealBezel = new THREE.Mesh(sealBezelGeo, goldFoilMat);
    sealBezel.rotation.x = Math.PI / 2;
    sealBezel.position.y = 0.0255;

    const sealFaceGeo = new THREE.CircleGeometry(0.112, 56);
    geometries.push(sealFaceGeo);
    const sealFaceMat = new THREE.MeshPhysicalMaterial({
      map: sealColorBundle.texture,
      color: 0xffffff,
      roughness: 0.36,
      metalness: 0.06,
      clearcoat: 0.42,
      clearcoatRoughness: 0.28,
      bumpMap: sealBumpBundle.texture,
      bumpScale: 0.038,
      envMapIntensity: 0.32,
    });
    materials.push(sealFaceMat);
    const sealFace = new THREE.Mesh(sealFaceGeo, sealFaceMat);
    sealFace.rotation.x = -Math.PI / 2;
    sealFace.position.y = 0.0262;

    sealGroup.add(sealRim, sealBezel, sealFace);

    // Invitation Card sliding out
    const cardGeo = new THREE.PlaneGeometry(1.42, 0.98);
    geometries.push(cardGeo);
    const cardMat = new THREE.MeshBasicMaterial({
      map: cardBundle.texture,
      side: THREE.DoubleSide,
    });
    materials.push(cardMat);
    const cardMesh = new THREE.Mesh(cardGeo, cardMat);
    cardMesh.position.set(0, 0.53, -0.006);
    envLean.add(cardMesh);

    // Pre-allocated scratch math objects (zero GC in render loop)
    const _xAxis = new THREE.Vector3(1, 0, 0);
    const _nrm = new THREE.Vector3();
    const _tan = new THREE.Vector3();
    const _basisM4 = new THREE.Matrix4();

    function bendFlap(angle: number, sealLift: number = 0) {
      const profile = computeFlapProfile(angle, FLAP_ROWS, FLAP_LEN, FLAP_HINGE_R);
      const arr = flapGeo.attributes.position.array as Float32Array;

      for (let r = 0; r < flapRows.length; r++) {
        const [cy, hw] = flapRows[r];
        const s = Math.min((cy / ENVELOPE_FLAP_H) * FLAP_ROWS, FLAP_ROWS - 1e-6);
        const i0 = Math.floor(s);
        const f = s - i0;
        const ry = lerp(profile.y[i0], profile.y[i0 + 1], f);
        const rz = lerp(profile.z[i0], profile.z[i0 + 1], f);
        const x0 = ((512 - hw) / 1024) * 1.6 - 0.8;
        const dx = ((2 * hw) / 1024) * 1.6;
        for (let k = 0; k <= FLAP_COLS; k++) {
          const n = (r * (FLAP_COLS + 1) + k) * 3;
          arr[n] = x0 + (dx * k) / FLAP_COLS;
          arr[n + 1] = ry;
          arr[n + 2] = rz;
        }
      }
      flapGeo.attributes.position.needsUpdate = true;
      flapGeo.computeVertexNormals();

      const n0 = Math.floor(SEAL_ROW);
      const f = SEAL_ROW - n0;
      const sy = lerp(profile.y[n0], profile.y[n0 + 1], f);
      const sz = lerp(profile.z[n0], profile.z[n0 + 1], f);
      const sa = lerp(profile.angle[n0], profile.angle[n0 + 1], f);

      _nrm.set(0, Math.sin(sa), Math.cos(sa));
      _tan.set(0, -Math.cos(sa), Math.sin(sa));
      _basisM4.makeBasis(_xAxis, _nrm, _tan);
      sealGroup.quaternion.setFromRotationMatrix(_basisM4);
      sealGroup.position
        .set(0, sy, sz)
        .addScaledVector(_nrm, 0.002 + sealLift * 0.045);
      sealGroup.scale.setScalar(1 + sealLift * 0.06);
    }

    let phase: 'waiting' | 'flyIn' | 'idle' | 'opening' | 'done' =
      initialEntranceActiveRef.current ? 'flyIn' : 'waiting';
    let phaseStartMs = performance.now();
    let entranceDelayTimer = 0;
    let lastCardPaintMs = 0;
    let idleT = 0;
    let ptrTX = 0;
    let ptrTY = 0;
    let ptrX = 0;
    let ptrY = 0;
    let hovered = false;
    let peek = 0;
    let frameId = 0;
    let lastTime = performance.now();
    let completeTriggered = false;

    const resize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
      );
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    const baseCamDist = () => {
      const aspect = camera.aspect;
      if (aspect < 0.56) return 5.65;
      if (aspect < 0.72) return 4.95;
      if (aspect < 1.08) return 3.7;
      return 3.15;
    };

    const afterDraw = (cb: () => void) => {
      try {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const scheduleNext = () => {
      if (disposed || phase === 'done') return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    function tick() {
      if (disposed || phase === 'done') return;
      const now = performance.now();
      const dt = Math.min(0.18, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const k = 1 - Math.exp(-6 * dt);
      ptrX += (ptrTX - ptrX) * k;
      ptrY += (ptrTY - ptrY) * k;

      const peekTarget = hovered && phase === 'idle' ? 1 : 0;
      peek += (peekTarget - peek) * (1 - Math.exp(-8 * dt));

      keyLight.position.set(2.0 + ptrX * 1.4, 3.0 - ptrY * 0.9, 3.6);
      const camDist = baseCamDist();
      const restY = camera.aspect < 0.72 ? -0.34 : -0.44;

      if (phase === 'waiting') {
        // Hold parked at the distant fly-in start pose while pre-warmed under the veil
        rootGroup.position.set(-1.15, 1.1, -5.8);
        rootGroup.scale.setScalar(0.24);
        rootGroup.rotation.set(0.38, -0.82, -0.24);
        bendFlap(0, 0);
        cardMesh.position.set(0, 0.53, -0.006);
        camera.position.set(0, 0.08, camDist);
        camera.lookAt(0, 0.04, 0);
        renderer.render(scene, camera);
        return;
      }

      if (phase === 'flyIn') {
        const flyProgress = Math.min(1, (now - phaseStartMs) / 1450);
        const u = easeOutCubic(flyProgress);

        rootGroup.position.set(
          lerp(-1.15, 0, u),
          lerp(1.1, restY, u) + Math.sin(u * Math.PI) * 0.24,
          lerp(-5.8, 0, u),
        );
        rootGroup.scale.setScalar(lerp(0.24, 1, u));
        rootGroup.rotation.set(
          lerp(0.38, 0, u),
          lerp(-0.82, 0, u),
          lerp(-0.24, 0, u),
        );

        bendFlap(0, 0);
        cardMesh.position.set(0, 0.53, -0.006);
        camera.position.set(0, 0.08, camDist);
        camera.lookAt(0, 0.04, 0);

        if (flyProgress >= 1) {
          phase = 'idle';
          idleT = 0;
        }
      } else if (phase === 'idle') {
        idleT += dt;
        const nudge = Math.pow(Math.max(0, Math.sin(idleT * 1.35)), 12) * 0.14;
        rootGroup.position.set(0, restY + Math.sin(idleT * 1.6) * 0.022, 0);
        rootGroup.scale.setScalar(1);
        rootGroup.rotation.set(
          ptrY * 0.13,
          ptrX * 0.24,
          Math.sin(idleT * 1.1) * 0.014,
        );

        bendFlap(peek * 0.25 + nudge, 0);
        cardMesh.position.set(0, 0.53, -0.006);
        camera.position.set(ptrX * 0.12, 0.08 - ptrY * 0.08, camDist);
        camera.lookAt(0, 0.04, 0);
      } else if (phase === 'opening') {
        const openElapsedSec = (now - phaseStartMs) / 1000;

        // Only repaint card canvas if a live video is playing or at gentle intervals
        const hasLiveVideo =
          videoRef.current &&
          videoRef.current.readyState >= 2 &&
          videoRef.current.videoWidth > 0;
        const repaintInterval = hasLiveVideo ? 80 : 250;
        if (!isSoftwareGl && now - lastCardPaintMs >= repaintInterval) {
          lastCardPaintMs = now;
          paintInnerCardFrame(cardBundle, videoRef.current, now * 0.001, {
            eventTitle: INVITATION_CONFIG.eventTitle,
            line1: INVITATION_CONFIG.honoreeLine1,
            line2: INVITATION_CONFIG.honoreeLine2,
            dateLong: INVITATION_CONFIG.dateLong,
            venueName: INVITATION_CONFIG.venueName,
            venueCity: INVITATION_CONFIG.venueCity,
          });
        }

        // Subtle wax unseal pulse before flap lifts
        const sealUnseal = Math.sin(span(openElapsedSec, 0, 0.34) * Math.PI);
        const flapP = easeInOutCubic(span(openElapsedSec, 0.1, 0.85));
        bendFlap(1.08 * Math.PI * flapP, sealUnseal);

        const slideP = easeInOutCubic(span(openElapsedSec, 0.52, 1.28));
        cardMesh.position.set(0, 0.53 + slideP * 0.82, -0.006 + slideP * 0.36);
        cardMesh.rotation.x = slideP * 0.08;

        envOuter.position.set(0, -slideP * 0.14, -slideP * 0.24);
        rootGroup.rotation.set(
          lerp(rootGroup.rotation.x, 0, 0.14),
          lerp(rootGroup.rotation.y, 0, 0.14),
          0,
        );

        const zoomP = easeInCubic(span(openElapsedSec, 1.05, 1.75));
        const targetY = lerp(0.04, 0.72, slideP);
        camera.position.set(0, lerp(0.08, 0.76, zoomP), lerp(camDist, 0.42, zoomP));
        camera.lookAt(0, targetY, lerp(0, 0.3, zoomP));

        if (openElapsedSec >= 1.78 && !completeTriggered) {
          completeTriggered = true;
          phase = 'done';
          callbacksRef.current.onOpenAnimationComplete();
          return;
        }
      }

      renderer.render(scene, camera);
      scheduleNext();
    }

    const onPointerMove = (e: PointerEvent) => {
      const w = window.innerWidth || 1;
      const h = window.innerHeight || 1;
      ptrTX = clamp((e.clientX / w) * 2 - 1, -1, 1);
      ptrTY = clamp((e.clientY / h) * 2 - 1, -1, 1);
    };
    const onPointerEnter = () => {
      hovered = true;
    };
    const onPointerLeave = () => {
      hovered = false;
      ptrTX = 0;
      ptrTY = 0;
    };
    const onCanvasClick = () => {
      if (phase === 'flyIn' || phase === 'idle') {
        callbacksRef.current.onTapEnvelope();
      }
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
    };
    const onContextRestored = () => {
      lastTime = performance.now();
      scheduleNext();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    canvas.addEventListener('pointerenter', onPointerEnter);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onCanvasClick);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('resize', resize);

    // Pre-compile WebGL shaders & upload textures once before animation starts
    bendFlap(0, 0);
    renderer.compile(scene, camera);

    controlRef.current = {
      startEntrance() {
        if (disposed || phase !== 'waiting') return;
        window.clearTimeout(entranceDelayTimer);
        // Let the fast curtain fade begin clearing so 100% of the fly-in is visible
        entranceDelayTimer = window.setTimeout(() => {
          if (disposed || phase !== 'waiting') return;
          phase = 'flyIn';
          phaseStartMs = performance.now();
          lastTime = performance.now();
          tick();
        }, 90);
      },
      triggerOpen() {
        if (phase === 'opening' || phase === 'done') return;
        window.clearTimeout(entranceDelayTimer);
        const wasWaiting = phase === 'waiting';
        phase = 'opening';
        phaseStartMs = performance.now();
        lastCardPaintMs = 0;
        completeTriggered = false;
        if (wasWaiting) {
          lastTime = performance.now();
          tick();
        }
      },
      triggerReset() {
        window.clearTimeout(entranceDelayTimer);
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        phase = 'flyIn';
        phaseStartMs = performance.now();
        lastCardPaintMs = 0;
        idleT = 0;
        completeTriggered = false;
        envOuter.position.set(0, 0, 0);
        cardMesh.rotation.set(0, 0, 0);
        lastTime = performance.now();
        tick();
      },
      applyCustomTexture(img: HTMLImageElement) {
        if (!disposed) {
          paintAllEnvelopeTextures(img);
          if (phase === 'waiting') {
            renderer.render(scene, camera);
          }
        }
      },
    };

    tick();

    return () => {
      disposed = true;
      window.clearTimeout(entranceDelayTimer);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerenter', onPointerEnter);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onCanvasClick);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('resize', resize);

      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      paperGrain.bump.dispose();
      paperGrain.roughness.dispose();
      [
        frontBundle,
        backOuterBundle,
        linerBundle,
        flapOuterBundle,
        flapInnerBundle,
        sealColorBundle,
        sealBumpBundle,
        cardBundle,
      ].forEach((b) => b.texture.dispose());
      envTarget.dispose();
      renderer.dispose();

      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
      controlRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (isOpen) {
      if (controlRef.current) {
        controlRef.current.triggerOpen();
      } else if (webglUnavailable) {
        const t = window.setTimeout(
          () => callbacksRef.current.onOpenAnimationComplete(),
          600,
        );
        return () => clearTimeout(t);
      }
    }
  }, [isOpen, webglUnavailable]);

  useEffect(() => {
    if (resetSignal > 0 && controlRef.current) {
      controlRef.current.triggerReset();
    }
  }, [resetSignal]);

  useEffect(() => {
    if (entranceActive && controlRef.current) {
      controlRef.current.startEntrance();
    }
  }, [entranceActive]);

  useEffect(() => {
    if (preloadedTexture && controlRef.current) {
      controlRef.current.applyCustomTexture(preloadedTexture);
    }
  }, [preloadedTexture]);

  if (webglUnavailable) {
    return (
      <div
        className="w-[min(86vw,370px)] aspect-[4/2.85] rounded-2xl bg-gradient-to-br from-[#2a1c33] via-[#150e1a] to-[#211626] border border-[#dfc084]/55 shadow-2xl flex flex-col items-center justify-center text-center p-6 cursor-pointer"
        onClick={() => callbacksRef.current.onTapEnvelope()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') callbacksRef.current.onTapEnvelope();
        }}
      >
        <p className="font-serif-elegant text-xs uppercase tracking-[0.26em] text-[#dfc084]">
          {INVITATION_CONFIG.eventTitle}
        </p>
        <p className="font-script text-4xl text-[#f6ecde] text-glow-pink mt-2">
          {INVITATION_CONFIG.honoreeName}
        </p>
        <p className="text-xs text-[#f5b7c8]/85 mt-2">
          {INVITATION_CONFIG.dateLong}
        </p>
      </div>
    );
  }

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
}
