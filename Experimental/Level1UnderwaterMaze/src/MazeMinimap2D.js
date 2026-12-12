import * as THREE from '../../../Tools/StudioKitViewer/vendor/three/three.module.js';

/**
 * 2D Topographic Maze Minimap for the 3.5 km × 640 m Underwater Karst & Cave Maze.
 * - Renders static cached canyon lanes, split forks, sea arches, and all 5 distinct cave types.
 * - Updates live camera/vehicle position + FOV cone every frame.
 * - Supports click-to-jump teleportation anywhere on the 2D maze map and M-key toggling.
 */
export function createMazeMinimap2D(canvas, world, onTeleport) {
  if (!canvas) {
    return { setWorld() {}, render() {} };
  }

  const W = canvas.width;
  const H = canvas.height;
  const ctx = canvas.getContext('2d');

  const offscreen = document.createElement('canvas');
  offscreen.width = W;
  offscreen.height = H;
  const offCtx = offscreen.getContext('2d');

  let activeWorld = world;
  const padX = 12;
  const padY = 14;
  const plotW = W - padX * 2;
  const plotH = H - padY * 2;

  function worldToMap(wx, wz) {
    const hw = Math.max(activeWorld.halfW || 320, 80);
    const hl = Math.max(activeWorld.halfLen || 1800, 200);
    const nx = (wx + hw) / (hw * 2);
    const nz = (wz + hl) / (hl * 2); // North (-Z) is top, South (+Z) is bottom
    return {
      x: padX + nx * plotW,
      y: padY + nz * plotH
    };
  }

  function mapToWorld(mx, my) {
    const hw = Math.max(activeWorld.halfW || 320, 80);
    const hl = Math.max(activeWorld.halfLen || 1800, 200);
    const nx = THREE.MathUtils.clamp((mx - padX) / plotW, 0, 1);
    const nz = THREE.MathUtils.clamp((my - padY) / plotH, 0, 1);
    return {
      wx: (nx * 2 - 1) * hw,
      wz: (nz * 2 - 1) * hl
    };
  }

  const CAVE_COLORS = {
    cathedral: '#6ee7d8',
    forked: '#f3c669',
    cenote: '#7dd3fc',
    labyrinth: '#f08a6c',
    columnar: '#c4b5fd'
  };

  function rebuildStaticLayer() {
    offCtx.clearRect(0, 0, W, H);
    offCtx.fillStyle = '#07141d';
    offCtx.fillRect(0, 0, W, H);

    // Subtle 2D topographic grid
    offCtx.strokeStyle = 'rgba(130, 210, 230, 0.08)';
    offCtx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      const gx = padX + (plotW * i) / 6;
      offCtx.beginPath();
      offCtx.moveTo(gx, padY);
      offCtx.lineTo(gx, H - padY);
      offCtx.stroke();
    }
    for (let j = 1; j < 10; j++) {
      const gy = padY + (plotH * j) / 10;
      offCtx.beginPath();
      offCtx.moveTo(padX, gy);
      offCtx.lineTo(W - padX, gy);
      offCtx.stroke();
    }

    const lanes = activeWorld.lanes || [];
    offCtx.lineCap = 'round';
    offCtx.lineJoin = 'round';

    // Outer canyon cliff rim envelope
    offCtx.strokeStyle = '#123e52';
    offCtx.lineWidth = 7.5;
    for (const ln of lanes) {
      const a = worldToMap(ln.ax, ln.az);
      const b = worldToMap(ln.bx, ln.bz);
      offCtx.beginPath();
      offCtx.moveTo(a.x, a.y);
      offCtx.lineTo(b.x, b.y);
      offCtx.stroke();
    }

    // Inner driveable sandy seabed corridor
    offCtx.strokeStyle = '#338da6';
    offCtx.lineWidth = 3.2;
    for (const ln of lanes) {
      const a = worldToMap(ln.ax, ln.az);
      const b = worldToMap(ln.bx, ln.bz);
      offCtx.beginPath();
      offCtx.moveTo(a.x, a.y);
      offCtx.lineTo(b.x, b.y);
      offCtx.stroke();
    }

    // Sea Arches (warm sand ticks)
    offCtx.strokeStyle = 'rgba(232, 194, 122, 0.85)';
    offCtx.lineWidth = 2.0;
    for (const ar of activeWorld.archConfigs || []) {
      const p = worldToMap(ar.cx, ar.cz);
      const rx = Math.cos(ar.yaw) * 4.5;
      const ry = Math.sin(ar.yaw) * 2.5;
      offCtx.beginPath();
      offCtx.moveTo(p.x - rx, p.y - ry);
      offCtx.lineTo(p.x + rx, p.y + ry);
      offCtx.stroke();
    }

    // 5 Distinct Cave Systems (color-coded markers along maze)
    for (const cv of activeWorld.caveConfigs || []) {
      const p = worldToMap(cv.cx, cv.cz);
      const col = CAVE_COLORS[cv.variant] || '#6ee7d8';
      offCtx.fillStyle = col;
      offCtx.beginPath();
      offCtx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      offCtx.fill();
      offCtx.strokeStyle = '#06131c';
      offCtx.lineWidth = 1.1;
      offCtx.stroke();
    }

    // Start (South) & Exit (North) markers
    if (activeWorld.entrancePos) {
      const s = worldToMap(activeWorld.entrancePos.x, activeWorld.entrancePos.z);
      offCtx.fillStyle = '#eff4cf';
      offCtx.font = '600 9px monospace';
      offCtx.fillText('START', Math.min(W - 34, s.x + 6), Math.min(H - 6, s.y + 3));
    }
    if (activeWorld.exitPos) {
      const n = worldToMap(activeWorld.exitPos.x, activeWorld.exitPos.z);
      offCtx.fillStyle = '#8ad4e6';
      offCtx.font = '600 9px monospace';
      offCtx.fillText('EXIT', Math.min(W - 28, n.x + 6), Math.max(12, n.y + 3));
    }
  }

  rebuildStaticLayer();

  canvas.addEventListener('click', (e) => {
    if (!onTeleport) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * W;
    const my = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * H;
    const { wx, wz } = mapToWorld(mx, my);
    onTeleport(wx, wz);
  });

  const fwd = new THREE.Vector3();

  function render(camera, vehicle) {
    ctx.drawImage(offscreen, 0, 0);

    // Draw Integrator Vehicle marker
    if (vehicle) {
      const vp = worldToMap(vehicle.x, vehicle.z);
      ctx.fillStyle = '#e86b35';
      ctx.beginPath();
      ctx.arc(vp.x, vp.y, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5ea';
      ctx.lineWidth = 1.0;
      ctx.stroke();
    }

    // Draw Camera / Player position + directional FOV cone
    if (camera) {
      const cp = worldToMap(camera.position.x, camera.position.z);
      fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      const ang = Math.atan2(fwd.z, fwd.x); // +X right, +Z down on canvas

      ctx.fillStyle = 'rgba(239, 244, 207, 0.24)';
      ctx.beginPath();
      ctx.moveTo(cp.x, cp.y);
      ctx.arc(cp.x, cp.y, 17, ang - 0.45, ang + 0.45);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#eff4cf';
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0b0b0b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  return {
    setWorld(nextWorld) {
      activeWorld = nextWorld;
      rebuildStaticLayer();
    },
    render
  };
}
