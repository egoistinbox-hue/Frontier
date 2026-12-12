import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * REAL-TIME 3D WIND-TUNNEL AIRFLOW STREAMLINES & LIVE DOWNFORCE / DRAG FORCE ARROWS!
 * Visually proves how Variable Front Canards and the Hydraulic Active Rear Spoiler/Airbrake
 * redirect airflow under Acceleration (DRS), High-Speed Cruise, Cornering, and Hard Braking!
 */
export function buildActiveAeroWindTunnel() {
  const root = new THREE.Group();
  root.name = 'WindTunnelFlowVisualizer';

  const NUM_SEGS = 44;
  // 9 Streamline Ribbons spanning Driver's Right (-X) -> Center -> Driver's Left (+X)!
  const laneConfigs = [
    { x: -1.16, yBase: 0.34, role: 'canardR' },
    { x: -1.04, yBase: 0.50, role: 'canardR' },
    { x: -0.62, yBase: 0.54, role: 'bodyR'   },
    { x: -0.28, yBase: 0.58, role: 'center'  },
    { x:  0.00, yBase: 0.62, role: 'center'  },
    { x:  0.28, yBase: 0.58, role: 'center'  },
    { x:  0.62, yBase: 0.54, role: 'bodyL'   },
    { x:  1.04, yBase: 0.50, role: 'canardL' },
    { x:  1.16, yBase: 0.34, role: 'canardL' }
  ];

  const lines = [];
  for (const cfg of laneConfigs) {
    const pos = new Float32Array(NUM_SEGS * 3);
    const col = new Float32Array(NUM_SEGS * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.88 });
    const line = new THREE.Line(geo, mat);
    root.add(line);
    lines.push({ cfg, pos, col, geo });
  }

  // --- LIVE 3D FORCE ARROWS (Front Downforce, Rear Downforce, Airbrake Drag!) ---
  const arrowsGroup = new THREE.Group();
  root.add(arrowsGroup);

  function makeForceArrow(colorHex) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88 });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 10), mat);
    shaft.position.y = 0.5;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 12), mat);
    cone.position.y = 1.12;
    g.add(shaft, cone);
    arrowsGroup.add(g);
    return { g, shaft, cone };
  }

  // Downward Cyan Arrows for Front & Rear Downforce + Rearward Red-Orange Arrow for Airbrake Drag
  const frontDfArrow = makeForceArrow(0x28e0ff);
  frontDfArrow.g.rotation.x = Math.PI; // points straight DOWN onto front axle!
  const rearDfArrow  = makeForceArrow(0x38ff9c);
  rearDfArrow.g.rotation.x  = Math.PI; // points straight DOWN onto rear wing!
  const dragArrow    = makeForceArrow(0xff5228);
  dragArrow.g.rotation.x    = -Math.PI * 0.5; // points straight BACKWARD (-Z)!

  let flowPhase = 0;

  function updateFlow(aero, speedKmh, dt = 1 / 60) {
    const spdNorm = THREE.MathUtils.clamp(speedKmh / 240, 0.08, 1.6);
    flowPhase += dt * (4.0 + spdNorm * 14.0);

    const wingLiftFactor = Math.max(0, aero.wingPitch) / 62.0; // 0..1 (1 = full 62 deg Airbrake!)
    const canLFactor = aero.canardPitchL / 50.0;
    const canRFactor = aero.canardPitchR / 50.0;

    for (const ln of lines) {
      const { cfg, pos, col, geo } = ln;
      for (let i = 0; i < NUM_SEGS; i++) {
        const t = i / (NUM_SEGS - 1);
        const z = 4.2 - t * 9.2; // flows from z = +4.2m (ahead of nose) -> z = -5.0m (behind wake!)
        let x = cfg.x;
        let y = cfg.yBase;
        let heat = 0.0; // 0 = clean blue air, 0.5 = active downforce cyan-amber, 1.0 = airbrake red-orange!

        // 1. Nose / Canopy contour lift over car body
        if (Math.abs(cfg.x) < 0.85) {
          const hoodBump = Math.exp(-Math.pow((z - 0.15) / 1.55, 2)) * (0.68 - Math.abs(cfg.x) * 0.25);
          y += hoodBump;
        }

        // 2. Variable Front Canard upward deflection (pure X-axis angle of attack!)
        if (cfg.role === 'canardL' || cfg.role === 'canardR') {
          const cf = cfg.role === 'canardL' ? canLFactor : canRFactor;
          if (z < 2.25) {
            const after = THREE.MathUtils.clamp((2.25 - z) / 2.6, 0, 1);
            y += after * cf * 0.72 + Math.sin(z * 2.8 + flowPhase) * 0.04 * cf;
            heat = Math.max(heat, cf * Math.exp(-Math.pow((z - 1.4) / 1.8, 2)));
          }
        }

        // 3. Hydraulic Rear Spoiler / Airbrake upward wake deflection (z < -1.80)!
        if (z < -1.75 && Math.abs(cfg.x) < 1.10) {
          const wake = THREE.MathUtils.clamp((-1.75 - z) / 2.8, 0, 1);
          y += wake * (0.28 + wingLiftFactor * 1.55);
          // Turbulent airbrake wake ripple behind wing!
          if (wingLiftFactor > 0.45) {
            y += Math.sin(z * 5.0 + flowPhase * 1.4) * 0.08 * wingLiftFactor * wake;
          }
          heat = Math.max(heat, wingLiftFactor * Math.min(1, wake * 2.2));
        }

        pos[i * 3 + 0] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = z;

        // Animated flowing pulse along each streamline so you clearly see airflow velocity!
        const pulse = 0.55 + 0.45 * Math.sin(t * 24.0 - flowPhase);
        const r = THREE.MathUtils.lerp(0.12, 1.00, heat) * pulse;
        const g = THREE.MathUtils.lerp(0.75, 0.32, heat) * pulse;
        const b = THREE.MathUtils.lerp(1.00, 0.14, heat) * pulse;
        col[i * 3 + 0] = r;
        col[i * 3 + 1] = g;
        col[i * 3 + 2] = b;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }

    // Update 3D Downforce & Drag Force Arrows!
    const fScale = THREE.MathUtils.clamp(aero.frontDownforceKg / 320, 0, 1.5);
    const rScale = THREE.MathUtils.clamp(aero.rearDownforceKg  / 420, 0, 1.6);
    const dScale = THREE.MathUtils.clamp(aero.dragKg           / 420, 0, 1.8);

    frontDfArrow.g.visible = fScale > 0.06;
    frontDfArrow.g.position.set(0, 1.45 + fScale * 0.65, 1.85);
    frontDfArrow.g.scale.set(1, Math.max(0.2, fScale), 1);

    rearDfArrow.g.visible = rScale > 0.06;
    rearDfArrow.g.position.set(0, 2.08 + rScale * 0.65, -2.08);
    rearDfArrow.g.scale.set(1, Math.max(0.2, rScale), 1);

    dragArrow.g.visible = dScale > 0.08;
    dragArrow.g.position.set(0, 1.15, -2.42);
    dragArrow.g.scale.set(1, Math.max(0.2, dScale), 1);
  }

  return { root, arrowsGroup, updateFlow };
}
