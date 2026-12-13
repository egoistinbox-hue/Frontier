/**
 * 2D Seafloor Transect Map (4x2 Underwater Geology Stations) for the 8 Master Rock 2.0 Formations.
 * Click any station node to swim/focus directly to that underwater geological formation.
 */
export function createShowcaseMinimap2D(canvas, world, onSelectExhibit) {
  if (!canvas) {
    return { render() {}, setWorld() {}, dispose() {} };
  }
  const ctx = canvas.getContext('2d');
  let curWorld = world;
  let activeIndex = 0;

  const spanX = 248.0;
  const spanZ = 248.0;
  function toMap(wx, wz) {
    const w = canvas.width;
    const h = canvas.height;
    return [
      ((wx / spanX) + 0.5) * (w - 24) + 12,
      ((wz / spanZ) + 0.5) * (h - 24) + 12
    ];
  }

  function handleClick(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / Math.max(1, rect.width));
    const sy = (e.clientY - rect.top) * (canvas.height / Math.max(1, rect.height));
    let bestIdx = -1;
    let bestD2 = 30 * 30;
    for (let i = 0; i < curWorld.exhibits.length; i++) {
      const ex = curWorld.exhibits[i];
      const [mx, my] = toMap(ex.group.position.x, ex.group.position.z);
      const d2 = (mx - sx) * (mx - sx) + (my - sy) * (my - sy);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0 && onSelectExhibit) {
      onSelectExhibit(bestIdx);
    }
  }
  canvas.addEventListener('click', handleClick);

  function render(camPos, camForward, activeIdx = 0) {
    activeIndex = activeIdx;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#071018';
    ctx.fillRect(0, 0, w, h);

    // Subtle 5x5 seafloor transect grid lines
    ctx.strokeStyle = 'rgba(130, 210, 230, 0.08)';
    ctx.lineWidth = 1;
    for (let g = 1; g < 5; g++) {
      const p = (g / 5) * w;
      ctx.beginPath(); ctx.moveTo(p, 8); ctx.lineTo(p, h - 8); ctx.stroke();
      const q = (g / 5) * h;
      ctx.beginPath(); ctx.moveTo(8, q); ctx.lineTo(w - 8, q); ctx.stroke();
    }

    // 25 Underwater Geological Formation Stations
    for (let i = 0; i < curWorld.exhibits.length; i++) {
      const ex = curWorld.exhibits[i];
      const [mx, my] = toMap(ex.group.position.x, ex.group.position.z);
      const isAct = i === activeIndex;
      const isVolc = ex.spec.geologyType === 'volcanic';

      ctx.beginPath();
      ctx.arc(mx, my, isAct ? 11.5 : 9.2, 0, Math.PI * 2);
      ctx.fillStyle = isAct
        ? 'rgba(239, 244, 207, 0.24)'
        : (isVolc ? 'rgba(90, 155, 190, 0.14)' : 'rgba(180, 195, 165, 0.14)');
      ctx.fill();
      ctx.lineWidth = isAct ? 1.6 : 1.0;
      ctx.strokeStyle = isAct
        ? '#eff4cf'
        : (ex.ready ? 'rgba(140, 215, 235, 0.55)' : 'rgba(255,255,255,0.18)');
      ctx.stroke();

      ctx.fillStyle = isAct ? '#eff4cf' : (ex.ready ? '#cbd5e1' : '#64748b');
      ctx.font = 'bold 8.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ex.spec.code, mx, my + 0.5);
    }

    // Camera position + FOV cone
    if (camPos && camForward) {
      const [cx, cy] = toMap(camPos.x, camPos.z);
      const yaw = Math.atan2(camForward.x, camForward.z);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-yaw);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-9, 20);
      ctx.lineTo(9, 20);
      ctx.closePath();
      ctx.fillStyle = 'rgba(252, 211, 77, 0.24)';
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#fcd34d';
      ctx.fill();
    }
  }

  return {
    render,
    setWorld(nextWorld) { curWorld = nextWorld; },
    dispose() { canvas.removeEventListener('click', handleClick); }
  };
}
