import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CARDS, CARD_MAP, getCardFinish, type CardId } from '../data/cards';
import { GARAGE_CARS, GARAGE_SKINS } from '../data/catalog';
import {
  CURRENCIES,
  CURRENCY_MAP,
  breakdownVaultHolding,
  type CurrencyId,
} from '../data/currencies';
import { formatQty } from '../data/regions';
import { useWallet, type AppTab } from '../state/walletStore';
import {
  buildCard3D,
  buildCurrencyPiece,
  buildGarageCar,
  buildStonePedestal,
  buildTwinMonoliths,
  disposeObject3D,
} from './geometries';
import {
  createFloorGlowMaterial,
  createStudioEnvironment,
  createSwapBeamMaterial,
} from './shaders';

export interface WalletStageProps {
  tab: AppTab;
  cardFlipped: boolean;
  onToggleCardFlip: () => void;
  inspectCurrency: CurrencyId | null;
  inspectAsBar: boolean;
  onSelectCurrencyFromVault: (id: CurrencyId) => void;
  onSelectCardFromDeck: (id: CardId) => void;
  swapFrom: CurrencyId;
  swapTo: CurrencyId;
  focusVaultCurrency: CurrencyId | null;
}

/** Smooth 11-station curved gallery layout on the 3D obsidian vault table. */
const VAULT_STATIONS: { id: CurrencyId; x: number; z: number }[] = [
  // Back prestige arc: Gold Foil Bars, Opal Prism, Platinum, Ruby, Sapphire
  { id: 'GDM', x: 0.0, z: -2.05 },
  { id: 'OPL', x: -1.85, z: -1.65 },
  { id: 'PTM', x: 1.85, z: -1.65 },
  { id: 'RBY', x: -3.25, z: -0.65 },
  { id: 'SPH', x: 3.25, z: -0.65 },
  // Mid hex-token & gemstone arc (Ref #5 trio + Jade + Amber)
  { id: 'CPM', x: -2.35, z: 0.65 },
  { id: 'SVM', x: -1.25, z: 0.55 },
  { id: 'RSM', x: -0.15, z: 0.55 },
  { id: 'JDE', x: 1.15, z: 0.55 },
  { id: 'AMB', x: 2.3, z: 0.65 },
  // Front hero anchor: Pixel Coin square-hole stacks (Ref #3)
  { id: 'PXC', x: 0.0, z: 2.05 },
];

export const WalletStage: React.FC<WalletStageProps> = ({
  tab,
  cardFlipped,
  onToggleCardFlip,
  inspectCurrency,
  inspectAsBar,
  onSelectCurrencyFromVault,
  onSelectCardFromDeck,
  swapFrom,
  swapTo,
  focusVaultCurrency,
}) => {
  const { state, activeCard, activeCardDef, getAuroraActivity } = useWallet();
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverHint, setHoverHint] = useState<{ label: string; sub: string; x: number; y: number } | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Refs shared with the persistent RAF loop
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    stageGroup: THREE.Group;
    glowMat: THREE.ShaderMaterial;
    keyLight: THREE.DirectionalLight;
    rimLight: THREE.PointLight;
    accentLight: THREE.PointLight;
    auroraMats: THREE.ShaderMaterial[];
    swapBeamMat: THREE.ShaderMaterial | null;
    interactiveRoots: { obj: THREE.Object3D; kind: 'vault' | 'card'; id: string; baseY: number }[];
    heroCardGroup: THREE.Object3D | null;
    spinTargets: THREE.Object3D[];
    orbiters: { obj: THREE.Object3D; angle: number; radius: number; y: number }[];
    camYaw: number;
    camPitch: number;
    camDist: number;
    targetYaw: number;
    targetPitch: number;
    targetDist: number;
    targetLook: THREE.Vector3;
    currentLook: THREE.Vector3;
    flipAngle: number;
    targetFlipAngle: number;
    dragging: boolean;
    dragMoved: boolean;
    lastX: number;
    lastY: number;
    pointerNdc: THREE.Vector2;
    hoveredId: string | null;
    mode: 'wallet' | 'cards' | 'vault' | 'inspect' | 'swap' | 'garage';
  } | null>(null);

  const callbacksRef = useRef({
    onToggleCardFlip,
    onSelectCurrencyFromVault,
    onSelectCardFromDeck,
    getAuroraActivity,
  });
  callbacksRef.current = {
    onToggleCardFlip,
    onSelectCurrencyFromVault,
    onSelectCardFromDeck,
    getAuroraActivity,
  };

  const stateRef = useRef(state);
  stateRef.current = state;
  const prevModeRef = useRef<string | null>(null);

  const effectiveMode: 'wallet' | 'cards' | 'vault' | 'inspect' | 'swap' | 'garage' = inspectCurrency
    ? 'inspect'
    : tab === 'matches'
      ? 'wallet'
      : tab;

  // Initialize persistent WebGLRenderer + studio PMREM environment once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser context.');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 480, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTex = createStudioEnvironment(renderer);
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 480),
      0.1,
      80
    );
    camera.position.set(0, 0.35, 6.2);

    // Three-point luxury studio rig
    const keyLight = new THREE.DirectionalLight(0xfff7eb, 2.2);
    keyLight.position.set(4.5, 6.5, 5.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.9);
    fillLight.position.set(-5.5, 3.0, 4.0);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xffffff, 8.5, 22, 1.5);
    rimLight.position.set(0, 3.5, -4.8);
    scene.add(rimLight);

    const accentLight = new THREE.PointLight(0x10e88a, 7.0, 16, 1.6);
    accentLight.position.set(0, -1.8, 2.4);
    scene.add(accentLight);

    // Soft radial floor glow halo
    const glowMat = createFloorGlowMaterial(0x10e88a, 0.32);
    const glowDisc = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), glowMat);
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = -2.25;
    scene.add(glowDisc);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const eng = {
      renderer,
      scene,
      camera,
      stageGroup,
      glowMat,
      keyLight,
      rimLight,
      accentLight,
      auroraMats: [] as THREE.ShaderMaterial[],
      swapBeamMat: null as THREE.ShaderMaterial | null,
      interactiveRoots: [] as { obj: THREE.Object3D; kind: 'vault' | 'card'; id: string; baseY: number }[],
      heroCardGroup: null as THREE.Object3D | null,
      spinTargets: [] as THREE.Object3D[],
      orbiters: [] as { obj: THREE.Object3D; angle: number; radius: number; y: number }[],
      camYaw: 0,
      camPitch: 0.08,
      camDist: 6.1,
      targetYaw: 0,
      targetPitch: 0.08,
      targetDist: 6.1,
      targetLook: new THREE.Vector3(0, 0, 0),
      currentLook: new THREE.Vector3(0, 0, 0),
      flipAngle: 0,
      targetFlipAngle: 0,
      dragging: false,
      dragMoved: false,
      lastX: 0,
      lastY: 0,
      pointerNdc: new THREE.Vector2(0, 0),
      hoveredId: null as string | null,
      mode: 'wallet' as 'wallet' | 'cards' | 'vault' | 'inspect' | 'swap' | 'garage',
    };
    engineRef.current = eng;

    const raycaster = new THREE.Raycaster();
    const dom = renderer.domElement;

    const updatePointer = (e: PointerEvent) => {
      const rect = dom.getBoundingClientRect();
      eng.pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      eng.pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      return rect;
    };

    const onPointerDown = (e: PointerEvent) => {
      updatePointer(e);
      eng.dragging = true;
      eng.dragMoved = false;
      eng.lastX = e.clientX;
      eng.lastY = e.clientY;
      dom.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = updatePointer(e);
      if (eng.dragging) {
        const dx = e.clientX - eng.lastX;
        const dy = e.clientY - eng.lastY;
        if (Math.hypot(dx, dy) > 2.5) eng.dragMoved = true;
        eng.lastX = e.clientX;
        eng.lastY = e.clientY;
        eng.targetYaw -= dx * 0.0075;
        eng.targetPitch += dy * 0.0062;
        if (eng.mode === 'vault' || eng.mode === 'garage') {
          eng.targetPitch = Math.max(0.14, Math.min(1.18, eng.targetPitch));
        } else if (eng.mode === 'inspect') {
          eng.targetPitch = Math.max(-1.25, Math.min(1.25, eng.targetPitch));
        } else {
          eng.targetPitch = Math.max(-0.52, Math.min(0.55, eng.targetPitch));
          eng.targetYaw = Math.max(-1.15, Math.min(1.15, eng.targetYaw));
        }
        setHoverHint(null);
        return;
      }

      // Hover raycast in vault & cards modes
      if (eng.interactiveRoots.length > 0) {
        raycaster.setFromCamera(eng.pointerNdc, eng.camera);
        let hitItem: (typeof eng.interactiveRoots)[number] | null = null;
        let bestDist = Infinity;
        for (const item of eng.interactiveRoots) {
          const hits = raycaster.intersectObject(item.obj, true);
          if (hits.length > 0 && hits[0].distance < bestDist) {
            bestDist = hits[0].distance;
            hitItem = item;
          }
        }
        if (hitItem) {
          eng.hoveredId = hitItem.id;
          dom.style.cursor = 'pointer';
          if (hitItem.kind === 'vault') {
            const cid = hitItem.id as CurrencyId;
            const def = CURRENCY_MAP[cid];
            const bal = stateRef.current.balances[cid] || 0;
            const bd = breakdownVaultHolding(cid, bal);
            setHoverHint({
              label: `${def.name} (${cid})`,
              sub: `${formatQty(bal)} · ${bd.summary} · Click to inspect`,
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            });
          } else {
            const cdef = CARD_MAP[hitItem.id as CardId];
            setHoverHint({
              label: cdef.name,
              sub: hitItem.id === stateRef.current.activeCardId ? 'Drag to tilt · Double-click to flip' : 'Click to focus card',
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            });
          }
        } else {
          eng.hoveredId = null;
          dom.style.cursor = 'grab';
          setHoverHint(null);
        }
      } else {
        eng.hoveredId = null;
        dom.style.cursor = 'grab';
        setHoverHint(null);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!eng.dragging) return;
      eng.dragging = false;
      dom.releasePointerCapture?.(e.pointerId);
      if (!eng.dragMoved && eng.interactiveRoots.length > 0) {
        updatePointer(e);
        raycaster.setFromCamera(eng.pointerNdc, eng.camera);
        let hitItem: (typeof eng.interactiveRoots)[number] | null = null;
        let bestDist = Infinity;
        for (const item of eng.interactiveRoots) {
          const hits = raycaster.intersectObject(item.obj, true);
          if (hits.length > 0 && hits[0].distance < bestDist) {
            bestDist = hits[0].distance;
            hitItem = item;
          }
        }
        if (hitItem) {
          if (hitItem.kind === 'vault') {
            callbacksRef.current.onSelectCurrencyFromVault(hitItem.id as CurrencyId);
          } else if (hitItem.kind === 'card') {
            const cid = hitItem.id as CardId;
            if (cid === stateRef.current.activeCardId) {
              callbacksRef.current.onToggleCardFlip();
            } else {
              callbacksRef.current.onSelectCardFromDeck(cid);
            }
          }
        }
      }
    };

    const onDoubleClick = () => {
      if (eng.mode === 'wallet' || eng.mode === 'cards') {
        callbacksRef.current.onToggleCardFlip();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (eng.mode === 'vault' || eng.mode === 'inspect' || eng.mode === 'garage') {
        e.preventDefault();
        eng.targetDist += e.deltaY * 0.004;
        if (eng.mode === 'vault') eng.targetDist = Math.max(3.6, Math.min(13.5, eng.targetDist));
        if (eng.mode === 'inspect') eng.targetDist = Math.max(1.85, Math.min(6.2, eng.targetDist));
        if (eng.mode === 'garage') eng.targetDist = Math.max(4.4, Math.min(10.5, eng.targetDist));
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('dblclick', onDoubleClick);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const w = container.clientWidth || 1;
      const h = container.clientHeight || 1;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      const lerpK = 1 - Math.exp(-dt * 6.5);

      // Gentle auto-orbit in inspect/garage when user isn't dragging
      if (!eng.dragging && (eng.mode === 'garage' || eng.mode === 'inspect')) {
        eng.targetYaw += dt * (eng.mode === 'garage' ? 0.22 : 0.36);
      } else if (!eng.dragging && (eng.mode === 'wallet' || eng.mode === 'cards')) {
        // Subtle gentle spring return toward center + soft parallax hover feel
        eng.targetYaw *= Math.exp(-dt * 1.15);
        eng.targetPitch += (0.08 - eng.targetPitch) * (1 - Math.exp(-dt * 1.25));
      }

      eng.camYaw += (eng.targetYaw - eng.camYaw) * lerpK;
      eng.camPitch += (eng.targetPitch - eng.camPitch) * lerpK;
      eng.camDist += (eng.targetDist - eng.camDist) * lerpK;
      eng.currentLook.lerp(eng.targetLook, lerpK);
      eng.flipAngle += (eng.targetFlipAngle - eng.flipAngle) * lerpK;

      const hoverYaw = eng.mode === 'wallet' || eng.mode === 'cards' ? eng.pointerNdc.x * 0.14 : 0;
      const hoverPitch = eng.mode === 'wallet' || eng.mode === 'cards' ? eng.pointerNdc.y * 0.08 : 0;
      const finalYaw = eng.camYaw + hoverYaw;
      const finalPitch = Math.max(-1.35, Math.min(1.35, eng.camPitch + hoverPitch));

      const cx = eng.currentLook.x + Math.sin(finalYaw) * Math.cos(finalPitch) * eng.camDist;
      const cy = eng.currentLook.y + Math.sin(finalPitch) * eng.camDist;
      const cz = eng.currentLook.z + Math.cos(finalYaw) * Math.cos(finalPitch) * eng.camDist;
      camera.position.set(cx, cy, cz);
      camera.lookAt(eng.currentLook);

      // Update hero card flip & subtle levitation float
      if (eng.heroCardGroup) {
        eng.heroCardGroup.rotation.y = eng.flipAngle;
        const baseY = (eng.heroCardGroup.userData.baseY as number) ?? 0;
        eng.heroCardGroup.position.y = baseY + Math.sin(t * 1.55) * 0.055;
      }

      // Spin showcase coins/gems/swap pairs
      for (const s of eng.spinTargets) {
        s.rotation.y = t * ((s.userData.spinSpeed as number) ?? 0.75);
        const by = (s.userData.baseY as number) ?? 0;
        const ph = (s.userData.phase as number) ?? 0;
        s.position.y = by + Math.sin(t * 1.8 + ph) * 0.06;
      }

      // Orbit required currency tokens around Garage showcase car
      for (const orb of eng.orbiters) {
        const a = orb.angle + t * 0.55;
        orb.obj.position.set(Math.cos(a) * orb.radius, orb.y + Math.sin(t * 2.2 + orb.angle) * 0.08, Math.sin(a) * orb.radius);
        orb.obj.rotation.y = t * 1.2 + orb.angle;
      }

      // Subtle lift highlight on hovered vault station
      for (const item of eng.interactiveRoots) {
        if (item.kind === 'vault') {
          const wantY = item.id === eng.hoveredId ? item.baseY + 0.16 : item.baseY;
          item.obj.position.y += (wantY - item.obj.position.y) * lerpK;
        }
      }

      // Drive live Jade Premier GLSL aurora shader uniforms
      const activity = callbacksRef.current.getAuroraActivity();
      const auraBoost = stateRef.current.auraIntensity;
      for (const am of eng.auroraMats) {
        am.uniforms.uTime.value = t;
        am.uniforms.uActivity.value = activity;
        am.uniforms.uAuraBoost.value = auraBoost;
        am.uniforms.uTilt.value.set(eng.pointerNdc.x, eng.pointerNdc.y);
      }

      if (eng.swapBeamMat) {
        eng.swapBeamMat.uniforms.uTime.value = t;
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('dblclick', onDoubleClick);
      dom.removeEventListener('wheel', onWheel);
      disposeObject3D(stageGroup);
      envTex.dispose();
      renderer.dispose();
      if (dom.parentNode === container) container.removeChild(dom);
      engineRef.current = null;
    };
  }, []);

  // Sync card flip angle
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.targetFlipAngle = cardFlipped ? Math.PI : 0;
  }, [cardFlipped]);

  // Focus camera gently onto a specific Vault station when clicked (or reset when cleared to null)
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || effectiveMode !== 'vault') return;
    if (!focusVaultCurrency) {
      eng.targetLook.set(0, 0.25, 0.0);
      eng.targetYaw = 0;
      eng.targetPitch = 0.58;
      eng.targetDist = 9.4;
      return;
    }
    const st = VAULT_STATIONS.find((s) => s.id === focusVaultCurrency);
    if (!st) return;
    eng.targetLook.set(st.x, 0.25, st.z);
    eng.targetYaw = Math.atan2(st.x, st.z + 3.8) * 0.65;
    eng.targetPitch = 0.44;
    eng.targetDist = 4.6;
  }, [focusVaultCurrency, effectiveMode]);

  // Rebuild dynamic 3D stage contents whenever mode, active card/finish, vault balances, swap pair, or garage selection changes
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;

    disposeObject3D(eng.stageGroup);
    eng.stageGroup.clear();
    eng.auroraMats = [];
    eng.swapBeamMat = null;
    eng.interactiveRoots = [];
    eng.heroCardGroup = null;
    eng.spinTargets = [];
    eng.orbiters = [];
    eng.mode = effectiveMode;
    setHoverHint(null);

    const glowDisc = eng.scene.children.find(
      (c) => c instanceof THREE.Mesh && c.material === eng.glowMat
    ) as THREE.Mesh | undefined;

    if (effectiveMode === 'wallet' || effectiveMode === 'cards') {
      const def = activeCardDef;
      const rt = activeCard;
      const finishOpt = getCardFinish(def, rt.finish);

      // Update ambient glow pool & accent light to match card finish
      const accentHex =
        rt.finish === 'ember-glass'
          ? 0xff7620
          : rt.finish === 'jade-aurora'
            ? 0x10e88a
            : rt.finish === 'aurum-gold' || rt.finish === 'metal-gold'
              ? 0xe5b94c
              : rt.finish === 'metal-rose'
                ? 0xd9967e
                : rt.finish === 'metal-silver'
                  ? 0xcbd5e1
                  : rt.finish === 'apex-monolith'
                    ? 0xe2e8f0
                    : 0x64748b;
      eng.glowMat.uniforms.uColor.value.setHex(accentHex);
      eng.glowMat.uniforms.uOpacity.value = (rt.finish === 'ember-glass' ? 0.48 : 0.34) * state.auraIntensity;
      eng.accentLight.color.setHex(accentHex);
      eng.accentLight.intensity = rt.finish === 'ember-glass' ? 11.0 : 7.5;
      if (glowDisc) glowDisc.position.y = def.stageProp === 'pedestal' ? -2.45 : -1.95;

      // Build hero card (with twin pair for Aurum Vertical — Ref #10!)
      const heroPivot = new THREE.Group();
      const built = buildCard3D(def, rt.finish, { revealed: rt.revealed, frozen: rt.frozen });
      if (built.auroraMaterial) eng.auroraMats.push(built.auroraMaterial);

      if (def.id === 'aurum-vertical') {
        built.group.position.set(-0.62, 0.25, 0.14);
        built.group.rotation.y = 0.22;
        heroPivot.add(built.group);

        // Staggered companion twin card (other finish: carbon or brushed gold!)
        const altFinish = rt.finish === 'aurum-gold' ? 'aurum-carbon' : 'aurum-gold';
        const twin = buildCard3D(def, altFinish, { revealed: false, frozen: rt.frozen });
        twin.group.position.set(0.88, 0.08, -0.32);
        twin.group.rotation.y = -0.24;
        twin.group.scale.setScalar(0.92);
        heroPivot.add(twin.group);

        // Sculpted matte dark stone pedestal beneath twin vertical cards
        const ped = buildStonePedestal();
        ped.position.set(0.1, -1.78, -0.08);
        eng.stageGroup.add(ped);

        heroPivot.userData.baseY = 0.12;
        eng.targetDist = effectiveMode === 'cards' ? 7.6 : 6.9;
        eng.targetLook.set(0, -0.08, 0);
      } else if (def.id === 'obsidian-apex') {
        // Ref #12: Diagonally poised obsidian card flanked by twin jagged mineral monolith rock peaks!
        built.group.rotation.z = -0.14;
        heroPivot.add(built.group);
        const peaks = buildTwinMonoliths();
        peaks.position.set(0, -0.32, -0.1);
        eng.stageGroup.add(peaks);
        heroPivot.userData.baseY = 0.14;
        eng.targetDist = effectiveMode === 'cards' ? 6.8 : 6.3;
        eng.targetLook.set(0, 0, 0);
      } else {
        heroPivot.add(built.group);
        heroPivot.userData.baseY = 0.08;
        eng.targetDist = effectiveMode === 'cards' ? 6.5 : 5.75;
        eng.targetLook.set(0, 0.05, 0);
      }

      heroPivot.position.y = heroPivot.userData.baseY;
      eng.stageGroup.add(heroPivot);
      eng.heroCardGroup = heroPivot;
      eng.interactiveRoots.push({ obj: built.group, kind: 'card', id: def.id, baseY: 0 });

      // In 'cards' tab, display the other 5 cards arranged cleanly in a recessed curved fan arc
      if (effectiveMode === 'cards') {
        const activeIdx = CARDS.findIndex((c) => c.id === def.id);
        CARDS.forEach((cdef, idx) => {
          if (cdef.id === def.id) return;
          let rel = idx - activeIdx;
          if (rel > 3) rel -= CARDS.length;
          if (rel < -2) rel += CARDS.length;
          const crt = state.cards[cdef.id];
          const sideBuilt = buildCard3D(cdef, crt.finish, { revealed: false, frozen: crt.frozen });
          if (sideBuilt.auroraMaterial) eng.auroraMats.push(sideBuilt.auroraMaterial);
          const wrap = new THREE.Group();
          wrap.add(sideBuilt.group);
          const scale = Math.abs(rel) === 1 ? 0.56 : 0.42;
          const x = rel * (Math.abs(rel) === 1 ? 3.25 : 2.55) + (rel > 0 ? 0.2 : -0.2);
          const z = -1.65 - Math.abs(rel) * 0.95;
          const y = -0.35 - Math.abs(rel) * 0.16;
          wrap.scale.setScalar(cdef.orientation === 'portrait' ? scale * 0.78 : scale);
          wrap.position.set(x, y, z);
          wrap.rotation.y = -rel * 0.36;
          eng.stageGroup.add(wrap);
          eng.interactiveRoots.push({ obj: wrap, kind: 'card', id: cdef.id, baseY: y });
        });
      }

      // Silence unused helper warning
      void finishOpt;
      eng.targetYaw = 0;
      eng.targetPitch = 0.08;
    } else if (effectiveMode === 'vault') {
      // Physical 3D Vault Display Table packed with your exact live coins, bars, hex tokens & gemstones!
      eng.glowMat.uniforms.uColor.value.setHex(0xe5b94c);
      eng.glowMat.uniforms.uOpacity.value = 0.26 * state.auraIntensity;
      eng.accentLight.color.setHex(0xf5c85c);
      eng.accentLight.intensity = 9.0;
      if (glowDisc) glowDisc.position.y = -0.42;

      // Stepped matte-obsidian oval vault plinth with concentric brass & steel inlay rings
      const table = new THREE.Mesh(
        new THREE.CylinderGeometry(4.55, 4.78, 0.36, 72),
        new THREE.MeshPhysicalMaterial({ color: 0x0d0e12, metalness: 0.38, roughness: 0.42, clearcoat: 0.28 })
      );
      table.position.y = -0.18;
      table.scale.set(1.06, 1, 0.78);
      eng.stageGroup.add(table);

      const outerRing = new THREE.Mesh(
        new THREE.TorusGeometry(4.42, 0.022, 10, 84),
        new THREE.MeshPhysicalMaterial({ color: 0xd9a834, metalness: 0.94, roughness: 0.2 })
      );
      outerRing.rotation.x = Math.PI / 2;
      outerRing.scale.set(1.06, 0.78, 1);
      outerRing.position.y = 0.01;
      eng.stageGroup.add(outerRing);

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(2.85, 0.012, 8, 72),
        new THREE.MeshPhysicalMaterial({ color: 0x3f434e, metalness: 0.85, roughness: 0.3 })
      );
      innerRing.rotation.x = Math.PI / 2;
      innerRing.scale.set(1.06, 0.78, 1);
      innerRing.position.y = 0.008;
      eng.stageGroup.add(innerRing);

      // Populate all 11 currency stations directly from live balances!
      for (const st of VAULT_STATIONS) {
        const def = CURRENCY_MAP[st.id];
        const qty = state.balances[st.id] || 0;
        const bd = breakdownVaultHolding(st.id, qty);

        const station = new THREE.Group();
        station.position.set(st.x, 0, st.z);

        // Recessed velvet-black station disc pad + subtle colored rim indicator
        const padR = st.id === 'PXC' || st.id === 'GDM' ? 0.88 : 0.62;
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(padR, padR + 0.04, 0.04, 36),
          new THREE.MeshPhysicalMaterial({ color: 0x15171d, roughness: 0.82, metalness: 0.15 })
        );
        pad.position.y = 0.02;
        station.add(pad);

        const padRim = new THREE.Mesh(
          new THREE.TorusGeometry(padR, 0.011, 8, 40),
          new THREE.MeshBasicMaterial({
            color: qty > 0 ? new THREE.Color(def.color) : 0x2c2f38,
            transparent: true,
            opacity: qty > 0 ? 0.62 : 0.25,
          })
        );
        padRim.rotation.x = Math.PI / 2;
        padRim.position.y = 0.042;
        station.add(padRim);

        // Standing vertical Foil Bars / Notes (Ref #4!) for bundled multiples
        const visBars = Math.min(5, bd.bars);
        for (let b = 0; b < visBars; b++) {
          const bar = buildCurrencyPiece(st.id, true, st.id === 'GDM' ? 0.92 : 0.72);
          const bx = (b - (visBars - 1) / 2) * 0.42;
          const bz = -0.18 + Math.abs(b - (visBars - 1) / 2) * 0.06;
          bar.position.set(bx, st.id === 'GDM' ? 0.68 : 0.54, bz);
          bar.rotation.y = (b - (visBars - 1) / 2) * 0.16;
          bar.rotation.x = -0.12;
          station.add(bar);
        }

        // Loose coins / hex tokens / gems
        if (st.id === 'PXC') {
          // Stacked square-hole Pixel Coin columns + 1 hero tilted coin revealing the square bore!
          const visCoins = Math.min(24, bd.coins);
          const cols: [number, number][] = [[-0.36, 0.02], [0.06, -0.12], [0.42, 0.08]];
          for (let i = 0; i < visCoins; i++) {
            const ci = i % cols.length;
            const row = Math.floor(i / cols.length);
            const coin = buildCurrencyPiece('PXC', false, 0.68);
            coin.position.set(cols[ci][0], 0.07 + row * 0.058, cols[ci][1]);
            coin.rotation.y = i * 0.37;
            station.add(coin);
          }
          if (bd.coins > 0) {
            const hero = buildCurrencyPiece('PXC', false, 0.78);
            hero.position.set(-0.02, 0.36, 0.42);
            hero.rotation.set(Math.PI * 0.38, 0.2, 0);
            station.add(hero);
          }
        } else if (def.unitForm === 'token') {
          // Stacked elongated hexagonal brushed-metal chip tower (Ref #5!)
          const vis = Math.min(12, bd.tokens);
          const ox = visBars > 0 ? 0.28 : 0;
          const oz = visBars > 0 ? 0.22 : 0;
          for (let i = 0; i < vis; i++) {
            const tok = buildCurrencyPiece(st.id, false, 0.78);
            tok.position.set(ox, 0.075 + i * 0.074, oz);
            tok.rotation.y = Math.sin(i * 1.9 + st.x) * 0.14;
            station.add(tok);
          }
        } else if (def.unitForm === 'coin') {
          // Proof gold/platinum or Opal Prism coins
          const vis = Math.min(8, bd.coins);
          const oz = visBars > 0 ? 0.34 : 0;
          for (let i = 0; i < vis; i++) {
            const coin = buildCurrencyPiece(st.id, false, st.id === 'OPL' ? 0.88 : 0.78);
            if (st.id === 'OPL' && i === vis - 1) {
              // Stand the hero Opal Prism coin upright so all 8 inset green gems & rainbow face gleam!
              coin.position.set((i - (vis - 1) / 2) * 0.35, 0.48, 0.12);
              coin.rotation.set(Math.PI * 0.42, 0.22, 0);
            } else {
              coin.position.set(visBars > 0 ? 0.0 : (i % 2 === 0 ? -0.1 : 0.14), 0.08 + i * 0.074, oz);
              coin.rotation.y = i * 0.5;
            }
            station.add(coin);
          }
        } else {
          // Faceted precious gemstone cluster
          const vis = Math.min(7, bd.gems);
          for (let i = 0; i < vis; i++) {
            const gem = buildCurrencyPiece(st.id, false, i === 0 ? 0.78 : 0.58);
            if (i === 0) {
              gem.position.set(0, 0.34, 0);
              gem.rotation.set(0.18, 0.4, 0.08);
            } else {
              const a = ((i - 1) / Math.max(1, vis - 1)) * Math.PI * 2 + 0.4;
              gem.position.set(Math.cos(a) * 0.36, 0.24, Math.sin(a) * 0.36);
              gem.rotation.set(0.28, a, -0.18);
            }
            station.add(gem);
          }
        }

        // Invisible generous raycast hit cylinder so clicking any station feels effortless
        const hitMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(padR * 1.05, padR * 1.05, 1.4, 16),
          new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 0.7;
        station.add(hitMesh);

        eng.stageGroup.add(station);
        eng.interactiveRoots.push({ obj: station, kind: 'vault', id: st.id, baseY: 0 });
      }

      if (!focusVaultCurrency && prevModeRef.current !== 'vault') {
        eng.targetLook.set(0, 0.25, 0.0);
        eng.targetYaw = 0;
        eng.targetPitch = 0.58;
        eng.targetDist = 9.4;
      }
    } else if (effectiveMode === 'inspect' && inspectCurrency) {
      // Macro 3D hero spin of a single selected Coin / Foil Bar / Hex Token / Gemstone!
      const def = CURRENCY_MAP[inspectCurrency];
      const showBar = inspectAsBar && Boolean(def.barBundleSize);
      const col = new THREE.Color(def.color);
      eng.glowMat.uniforms.uColor.value.copy(col);
      eng.glowMat.uniforms.uOpacity.value = 0.38 * state.auraIntensity;
      eng.accentLight.color.copy(col);
      eng.accentLight.intensity = 9.5;
      if (glowDisc) glowDisc.position.y = -1.75;

      const piece = buildCurrencyPiece(inspectCurrency, showBar, showBar ? 1.55 : 2.35);
      // Tilt flat coins/tokens up so their embossed artwork faces the viewer immediately
      if (!showBar && (def.unitForm === 'coin' || def.unitForm === 'token')) {
        piece.rotation.x = Math.PI * 0.42;
      } else if (showBar) {
        piece.rotation.x = -0.06;
      } else {
        piece.rotation.x = 0.22;
      }
      const pivot = new THREE.Group();
      pivot.add(piece);
      pivot.userData.baseY = 0.05;
      pivot.userData.spinSpeed = 0.42;
      eng.stageGroup.add(pivot);
      eng.spinTargets.push(pivot);

      eng.targetLook.set(0, 0, 0);
      eng.targetYaw = 0.25;
      eng.targetPitch = 0.14;
      eng.targetDist = showBar ? 4.35 : 3.95;
    } else if (effectiveMode === 'swap') {
      // Dual rotating 3D 'From -> To' showcase assets connected by a flowing animated energy arc!
      const fromDef = CURRENCY_MAP[swapFrom];
      const toDef = CURRENCY_MAP[swapTo];
      const cA = new THREE.Color(fromDef.color);
      const cB = new THREE.Color(toDef.color);
      eng.glowMat.uniforms.uColor.value.copy(cB);
      eng.glowMat.uniforms.uOpacity.value = 0.28 * state.auraIntensity;
      eng.accentLight.color.copy(cA);
      eng.accentLight.intensity = 8.0;
      if (glowDisc) glowDisc.position.y = -1.55;

      const leftPiece = buildCurrencyPiece(swapFrom, swapFrom === 'GDM', swapFrom === 'GDM' ? 0.95 : 1.75);
      if (swapFrom !== 'GDM' && fromDef.unitForm !== 'gem') leftPiece.rotation.x = Math.PI * 0.42;
      const leftPivot = new THREE.Group();
      leftPivot.add(leftPiece);
      leftPivot.position.set(-1.68, 0.08, 0);
      leftPivot.userData = { baseY: 0.08, spinSpeed: 0.72, phase: 0 };
      eng.stageGroup.add(leftPivot);
      eng.spinTargets.push(leftPivot);

      const rightPiece = buildCurrencyPiece(swapTo, swapTo === 'GDM', swapTo === 'GDM' ? 0.95 : 1.75);
      if (swapTo !== 'GDM' && toDef.unitForm !== 'gem') rightPiece.rotation.x = Math.PI * 0.42;
      const rightPivot = new THREE.Group();
      rightPivot.add(rightPiece);
      rightPivot.position.set(1.68, 0.08, 0);
      rightPivot.userData = { baseY: 0.08, spinSpeed: -0.72, phase: 1.8 };
      eng.stageGroup.add(rightPivot);
      eng.spinTargets.push(rightPivot);

      // Glowing arched conversion beam linking From -> To
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-1.35, 0.15, 0),
        new THREE.Vector3(0, 1.05, 0.25),
        new THREE.Vector3(1.35, 0.15, 0)
      );
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.032, 8, false);
      const beamMat = createSwapBeamMaterial(cA.getHex(), cB.getHex());
      eng.swapBeamMat = beamMat;
      eng.stageGroup.add(new THREE.Mesh(tubeGeo, beamMat));

      eng.targetLook.set(0, 0.08, 0);
      eng.targetYaw = 0;
      eng.targetPitch = 0.12;
      eng.targetDist = 5.85;
    } else if (effectiveMode === 'garage') {
      // Sculpted 3D preview car + live skin livery + orbiting required currency tokens!
      const car = GARAGE_CARS.find((c) => c.id === state.previewCarId) || GARAGE_CARS[0];
      const skin = state.previewSkinId
        ? GARAGE_SKINS.find((s) => s.id === state.previewSkinId) || null
        : null;

      const accent = new THREE.Color(skin ? skin.accentColor : car.accentColor);
      eng.glowMat.uniforms.uColor.value.copy(accent);
      eng.glowMat.uniforms.uOpacity.value = 0.34 * state.auraIntensity;
      eng.accentLight.color.copy(accent);
      eng.accentLight.intensity = 9.5;
      if (glowDisc) glowDisc.position.y = -0.18;

      const carGroup = buildGarageCar(car, skin);
      eng.stageGroup.add(carGroup);

      // Orbit the exact 3D currencies required to buy the previewed car/skin!
      const recipeEntries = Object.entries(skin && !state.ownedSkins.includes(skin.id) ? skin.price : car.price).filter(
        ([, v]) => (v ?? 0) > 0
      );
      recipeEntries.forEach(([k], i) => {
        const cid = k as CurrencyId;
        const p = buildCurrencyPiece(cid, false, 0.62);
        if (CURRENCY_MAP[cid].unitForm !== 'gem') p.rotation.x = Math.PI * 0.4;
        eng.stageGroup.add(p);
        eng.orbiters.push({
          obj: p,
          angle: (i / Math.max(1, recipeEntries.length)) * Math.PI * 2,
          radius: 2.95,
          y: 0.95 + (i % 2) * 0.28,
        });
      });

      if (prevModeRef.current !== 'garage') {
        eng.targetLook.set(0, 0.52, 0);
        eng.targetYaw = 0.58;
        eng.targetPitch = 0.32;
        eng.targetDist = 7.4;
      }
    }

    prevModeRef.current = effectiveMode;

    // Keep CURRENCIES referenced
    void CURRENCIES;
  }, [
    effectiveMode,
    activeCardDef,
    activeCard.finish,
    activeCard.revealed,
    activeCard.frozen,
    state.balances,
    state.auraIntensity,
    state.previewCarId,
    state.previewSkinId,
    state.ownedSkins,
    state.cards,
    inspectCurrency,
    inspectAsBar,
    swapFrom,
    swapTo,
    focusVaultCurrency,
  ]);

  if (webglError) {
    return (
      <div className="stage-fallback">
        <div className="stage-fallback-badge">3D Preview</div>
        <p>{webglError}</p>
      </div>
    );
  }

  return (
    <div className="wallet-stage-root" ref={mountRef}>
      {hoverHint && (
        <div
          className="stage-tooltip"
          style={{
            left: Math.max(12, Math.min(hoverHint.x + 14, (mountRef.current?.clientWidth || 400) - 220)),
            top: Math.max(12, hoverHint.y - 54),
          }}
        >
          <div className="stage-tooltip-title">{hoverHint.label}</div>
          <div className="stage-tooltip-sub">{hoverHint.sub}</div>
        </div>
      )}
    </div>
  );
};
