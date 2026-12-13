/**
 * 2D Gallery Map (4x4 Museum Courtyard) for the 16 Unique Rock Formation 2.0 Exhibits.
 * Click any exhibit node to focus & orbit that rock formation immediately.
 */
export function createShowcaseMinimap2D(canvas, world, onSelectExhibit) {
  if (!canvas) {
    return { render() {}, setWorld() {}, dispose() {} };
  }
  const ctx = canvas.getContext('2d');
  let curWorld = world;
  let activeIndex = 0;

  const span = 104.0;
  function toMap(wx, wz) {
    const w = canvas.width;
    const h = canvas.height;
    return [
      ((wx / span) + 0.5) * (w - 26) + 13,
      ((wz / span) + 0.5) * (h - 26) + 13
    ];
  }

  function handleClick(e) {
    const rect = canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (canvas.width / Math.max(1, rect.width));
    const sy = (e.clientY - rect.top) * (canvas.height / Math.max(1, rect.height));
    let bestIdx = -1;
    let bestD2 = 28 * 28;
    for (let i = 0; i < curWorld.exhibits.length; i++) {
      const ex = curWorld.exhibits[i];
      const [mx, my] = toMap(ex.x, ex.z);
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

    ctx.fillStyle = '#070a0f';
    ctx.fillRect(0, 0, w, h);

    // Subtle gallery grid lines
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (let g = 1; g < 4; g++) {
      const p = (g / 4) * w;
      ctx.beginPath(); ctx.moveTo(p, 8); ctx.lineTo(p, h - 8); ctx.stroke();
      const q = (g / 4) * h;
      ctx.beginPath(); ctx.moveTo(8, q); ctx.lineTo(w - 8, q); ctx.stroke();
    }

    // 16 Plinth Exhibit Pads
    for (let i = 0; i < curWorld.exhibits.length; i++) {
      const ex = curWorld.exhibits[i];
      const [mx, my] = toMap(ex.x, ex.z);
      const isAct = i === activeIndex;

      ctx.beginPath();
      ctx.arc(mx, my, isAct ? 14 : 11, 0, Math.PI * 2);
      ctx.fillStyle = isAct
        ? 'rgba(239, 244, 207, 0.22)'
        : (ex.ready ? 'rgba(110, 210, 232, 0.12)' : 'rgba(255, 255, 255, 0.04)');
      ctx.fill();
      ctx.lineWidth = isAct ? 1.8 : 1.0;
      ctx.strokeStyle = isAct
        ? '#eff4cf'
        : (ex.ready ? 'rgba(140, 215, 235, 0.55)' : 'rgba(255,255,255,0.18)');
      ctx.stroke();

      ctx.fillStyle = isAct ? '#eff4cf' : (ex.ready ? '#cbd5e1' : '#64748b');
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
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
      ctx.fillStyle = 'rgba(252, 211, 77, 0.22)';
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
