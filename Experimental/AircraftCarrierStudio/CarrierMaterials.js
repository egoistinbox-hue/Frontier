/*==========================================================================================================================================
                                                      CARRIERMATERIALS.JS
==========================================================================================================================================*/
// High-resolution procedural PBR texture & material suite for USS Gerald R. Ford (CVN-78).
// Generates real albedo, roughness, and bump maps on offscreen HTML5 canvases:
//   - Non-skid flight deck with exact CVN-78 angled runway (~9.3 deg), foul lines, 4 EMALS tracks,
//     bow "78" marking, tie-down padeye grid, and tire-scuff weathering (100% empty deck — zero aircraft)
//   - Welded Navy Haze Gray steel hull plating with horizontal/vertical plate seams, rivet lines & subtle salt streaks
//   - AN/SPY-4 (S-Band) and AN/SPY-3 (X-Band) AESA phased-array tile matrices
//   - Illuminated island "78" hull number plate & flight-deck warning signage
//   - Anti-fouling oxide red lower hull, black boot-top belt, bronze propeller alloy, armored bridge glass

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function makeCanvas(w, h)
{
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function seededRand(seed)
{
    let s = seed >>> 0;
    return () =>
    {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
    };
}

/**
 * Generates welded naval steel plate albedo + bump + roughness maps (Haze Gray FS 36270).
 */
function createHullSteelTextures()
{
    const W = 1024, H = 1024;
    const cAlb = makeCanvas(W, H), gA = cAlb.getContext('2d');
    const cBmp = makeCanvas(W, H), gB = cBmp.getContext('2d');
    const cRgh = makeCanvas(W, H), gR = cRgh.getContext('2d');
    const rand = seededRand(7801);

    // Base Haze Gray steel
    gA.fillStyle = '#7b848e';
    gA.fillRect(0, 0, W, H);
    gB.fillStyle = '#808080';
    gB.fillRect(0, 0, W, H);
    gR.fillStyle = '#a8a8a8';
    gR.fillRect(0, 0, W, H);

    // Staggered welded steel hull plates (strakes)
    const rows = 16;
    const cols = 8;
    const rh = H / rows;
    const cw = W / cols;

    for (let r = 0; r < rows; r++)
    {
        const xOff = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++)
        {
            const x = c * cw + xOff;
            const y = r * rh;
            const v = Math.round((rand() - 0.5) * 14);
            const rr = 121 + v, gg = 130 + v, bb = 140 + v;
            gA.fillStyle = `rgb(${rr},${gg},${bb})`;
            gA.fillRect(x + 1, y + 1, cw - 2, rh - 2);

            // Subtle oil-canning pillowing inside each welded plate on bump map
            const grad = gB.createRadialGradient(
                x + cw * 0.5, y + rh * 0.5, 4,
                x + cw * 0.5, y + rh * 0.5, cw * 0.65
            );
            grad.addColorStop(0, '#8d8d8d');
            grad.addColorStop(1, '#757575');
            gB.fillStyle = grad;
            gB.fillRect(x + 2, y + 2, cw - 4, rh - 4);

            // Plate roughness variation
            const rv = Math.round(150 + rand() * 44);
            gR.fillStyle = `rgb(${rv},${rv},${rv})`;
            gR.fillRect(x + 1, y + 1, cw - 2, rh - 2);

            // Raised weld bead seams
            gA.strokeStyle = 'rgba(54, 60, 68, 0.55)';
            gA.lineWidth = 2;
            gA.strokeRect(x + 0.5, y + 0.5, cw - 1, rh - 1);

            gB.strokeStyle = '#c4c4c4';
            gB.lineWidth = 2.2;
            gB.strokeRect(x + 0.5, y + 0.5, cw - 1, rh - 1);

            // Subtle bolted/riveted flange dots along vertical butt joints
            gB.fillStyle = '#e0e0e0';
            for (let k = 6; k < rh - 4; k += 10)
            {
                gB.fillRect(x + 3, y + k, 2, 2);
                gB.fillRect(x + cw - 5, y + k, 2, 2);
            }
        }
    }

    // Fine vertical salt / rainwater / faint rust streaks from scuppers
    for (let i = 0; i < 110; i++)
    {
        const sx = rand() * W;
        const sy = rand() * H;
        const len = 30 + rand() * 140;
        const w = 1.2 + rand() * 3.5;
        const isRust = rand() < 0.34;
        const gr = gA.createLinearGradient(sx, sy, sx, sy + len);
        if (isRust)
        {
            gr.addColorStop(0, 'rgba(128, 72, 42, 0.28)');
            gr.addColorStop(0.5, 'rgba(116, 68, 44, 0.14)');
            gr.addColorStop(1, 'rgba(116, 68, 44, 0.0)');
        }
        else
        {
            gr.addColorStop(0, 'rgba(46, 52, 60, 0.22)');
            gr.addColorStop(1, 'rgba(46, 52, 60, 0.0)');
        }
        gA.fillStyle = gr;
        gA.fillRect(sx, sy, w, len);
    }

    // Fine micro-grain speckle
    for (let i = 0; i < 6000; i++)
    {
        const px = rand() * W, py = rand() * H;
        const a = rand() * 0.09;
        gA.fillStyle = rand() > 0.5 ? `rgba(220,228,235,${a})` : `rgba(25,30,36,${a})`;
        gA.fillRect(px, py, 2, 2);
    }

    const map = new THREE.CanvasTexture(cAlb);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(8, 2);
    map.anisotropy = 8;

    const bumpMap = new THREE.CanvasTexture(cBmp);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(8, 2);
    bumpMap.anisotropy = 8;

    const roughnessMap = new THREE.CanvasTexture(cRgh);
    roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(8, 2);
    roughnessMap.anisotropy = 8;

    return { map, bumpMap, roughnessMap };
}

/**
 * Generates high-resolution non-skid flight deck texture mapped directly to CVN-78 world coordinates:
 *   U = (z + 168.5) / 337.0  (0 = aft stern z=-168.5, 1 = forward bow z=+168.5)
 *   V = (x + 41.0) / 82.0    (0 = port edge x=-41, 1 = starboard edge x=+41)
 * 100% empty operational deck: crisp CVN-78 markings, angled runway, foul lines, catapult tracks,
 * JBD pits, tie-down padeye grid, subtle rubber touchdown skid marks, zero aircraft/vehicles!
 */
export function createFlightDeckTextures()
{
    const W = 2048, H = 1024;
    const cAlb = makeCanvas(W, H), g = cAlb.getContext('2d');
    const cBmp = makeCanvas(W, H), gb = cBmp.getContext('2d');
    const cRgh = makeCanvas(W, H), gr = cRgh.getContext('2d');
    const rand = seededRand(7878);

    // Coordinate converters: world (z: -168.5..+168.5, x: -41..+41) -> canvas (u: 0..W, v: 0..H)
    const toU = (z) => ((z + 168.5) / 337.0) * W;
    const toV = (x) => ((x + 41.0) / 82.0) * H;
    const lenU = (dz) => (dz / 337.0) * W;
    const lenV = (dx) => (dx / 82.0) * H;

    // 1. Base coarse asphalt-charcoal non-skid coating
    g.fillStyle = '#2d3137';
    g.fillRect(0, 0, W, H);
    gb.fillStyle = '#787878';
    gb.fillRect(0, 0, W, H);
    gr.fillStyle = '#d4d4d4';
    gr.fillRect(0, 0, W, H);

    // Subtle patched resurfacing panels across flight deck
    for (let i = 0; i < 42; i++)
    {
        const px = rand() * W, py = rand() * H;
        const pw = 60 + rand() * 240, ph = 30 + rand() * 110;
        const shade = 40 + Math.round(rand() * 14);
        g.fillStyle = `rgba(${shade},${shade + 3},${shade + 7},0.35)`;
        g.fillRect(px, py, pw, ph);
        const rShade = 190 + Math.round(rand() * 50);
        gr.fillStyle = `rgba(${rShade},${rShade},${rShade},0.45)`;
        gr.fillRect(px, py, pw, ph);
    }

    // Coarse non-skid grit texture (albedo + bump)
    for (let i = 0; i < 45000; i++)
    {
        const x = rand() * W, y = rand() * H;
        const bright = rand() > 0.5;
        g.fillStyle = bright ? 'rgba(90,96,105,0.16)' : 'rgba(18,20,24,0.22)';
        g.fillRect(x, y, 2, 2);
        gb.fillStyle = bright ? '#a8a8a8' : '#505050';
        gb.fillRect(x, y, 1.5, 1.5);
    }

    // Steel flight deck plating expansion seams + tie-down padeye grid (star-cross flush steel cups)
    g.strokeStyle = 'rgba(20, 22, 26, 0.35)';
    g.lineWidth = 1;
    for (let z = -164; z <= 164; z += 12)
    {
        const u = toU(z);
        g.beginPath(); g.moveTo(u, 0); g.lineTo(u, H); g.stroke();
        gb.strokeStyle = '#555555';
        gb.beginPath(); gb.moveTo(u, 0); gb.lineTo(u, H); gb.stroke();
    }
    for (let x = -38; x <= 38; x += 6)
    {
        const v = toV(x);
        g.beginPath(); g.moveTo(0, v); g.lineTo(W, v); g.stroke();
    }

    // Flush tie-down padeyes across deck (every 5.5m x 4.5m)
    g.fillStyle = 'rgba(140, 148, 158, 0.42)';
    gb.fillStyle = '#383838';
    for (let z = -158; z <= 160; z += 5.5)
    {
        for (let x = -35; x <= 35; x += 4.5)
        {
            const u = toU(z), v = toV(x);
            g.fillRect(u - 1.4, v - 1.4, 2.8, 2.8);
            gb.fillRect(u - 1.5, v - 1.5, 3, 3);
        }
    }

    // 2. Angled Landing Area (CVN-78: ~9.3 deg cant toward port forward)
    // Start aft near stern (z=-166, x=-6.5) -> forward port waist exit (z=+62, x=-34.5)
    const angAftZ = -166, angAftX = -4.0;
    const angFwdZ = 66, angFwdX = -35.8;
    const angDz = angFwdZ - angAftZ, angDx = angFwdX - angAftX;
    const angLen = Math.hypot(angDz, angDx);
    const dirZ = angDz / angLen, dirX = angDx / angLen;
    const perpZ = -dirX, perpX = dirZ; // points toward starboard

    const drawDeckLine = (z0, x0, z1, x1, color, widthPx, dash = []) =>
    {
        g.save();
        g.strokeStyle = color;
        g.lineWidth = widthPx;
        g.setLineDash(dash);
        g.beginPath();
        g.moveTo(toU(z0), toV(x0));
        g.lineTo(toU(z1), toV(x1));
        g.stroke();
        g.restore();
    };

    // Rubber tire touchdown marks inside the angled landing touchdown zone (z = -155 .. -70)
    for (let i = 0; i < 65; i++)
    {
        const t = 0.04 + rand() * 0.42;
        const lat = (rand() - 0.5) * 9.5;
        const sz = angAftZ + dirZ * (t * angLen) + perpZ * lat;
        const sx = angAftX + dirX * (t * angLen) + perpX * lat;
        const skLen = 8 + rand() * 22;
        g.strokeStyle = `rgba(12, 13, 16, ${0.14 + rand() * 0.22})`;
        g.lineWidth = 2.5 + rand() * 3.5;
        g.beginPath();
        g.moveTo(toU(sz), toV(sx));
        g.lineTo(toU(sz + dirZ * skLen), toV(sx + dirX * skLen));
        g.stroke();
    }

    // Angled landing area double-striped boundary lines (white + red-white foul line)
    const halfW = 12.2;
    for (const side of [-1, 1])
    {
        // Solid white landing runway edge line
        drawDeckLine(
            angAftZ + perpZ * (side * halfW), angAftX + perpX * (side * halfW),
            angFwdZ + perpZ * (side * halfW), angFwdX + perpX * (side * halfW),
            '#d9dde2', 5.5
        );
        // Red & white alternating foul line slightly outside runway boundary
        const fOff = side * (halfW + 1.8);
        drawDeckLine(
            angAftZ + perpZ * fOff, angAftX + perpX * fOff,
            angFwdZ + perpZ * fOff, angFwdX + perpX * fOff,
            '#e3e6ea', 4.0
        );
        drawDeckLine(
            angAftZ + perpZ * fOff, angAftX + perpX * fOff,
            angFwdZ + perpZ * fOff, angFwdX + perpX * fOff,
            '#c83b32', 4.0, [14, 14]
        );
    }

    // Angled runway dashed white centerline with yellow-amber centerline core
    drawDeckLine(angAftZ, angAftX, angFwdZ, angFwdX, '#e5e7eb', 5.0, [24, 18]);
    drawDeckLine(angAftZ, angAftX, angFwdZ, angFwdX, '#d8a636', 2.0, [24, 18]);

    // Stern landing threshold white chevron bars (exact carrier fantail approach bars)
    for (let b = -3; b <= 3; b++)
    {
        if (b === 0) continue;
        const bz0 = angAftZ + 2.5 + perpZ * (b * 2.8);
        const bx0 = angAftX + 0.3 + perpX * (b * 2.8);
        drawDeckLine(bz0, bx0, bz0 + dirZ * 8.5, bx0 + dirX * 8.5, '#dde2e7', 7.0);
    }

    // 3. Yellow deck-edge safety boundary lines & elevator hazard chevrons
    const deckOutline = [
        [-167, -23.5], [-167, 25.5], [-108, 35.5], [48, 35.5], [108, 27.5],
        [165.5, 19.0], [165.5, -16.5], [102, -23.5], [64, -37.2], [-66, -37.2], [-134, -27.5]
    ];
    g.strokeStyle = '#d6a42b';
    g.lineWidth = 4.0;
    g.beginPath();
    deckOutline.forEach(([z, x], i) =>
    {
        if (i === 0) g.moveTo(toU(z), toV(x));
        else g.lineTo(toU(z), toV(x));
    });
    g.closePath();
    g.stroke();

    // 4. Four EMALS Catapult Track Paint Lanes (2 Bow + 2 Waist)
    const cats = [
        // Cat 1 (Starboard Bow)
        { z0: 66, x0: 12.2, z1: 162, x1: 9.8 },
        // Cat 2 (Port Bow)
        { z0: 66, x0: -2.4, z1: 162, x1: -5.4 },
        // Cat 3 (Inner Waist)
        { z0: -48, x0: -14.8, z1: 48, x1: -24.2 },
        // Cat 4 (Outer Port Waist)
        { z0: -38, x0: -26.5, z1: 56, x1: -34.2 }
    ];
    for (const c of cats)
    {
        // Dark metallic recessed track trough
        drawDeckLine(c.z0, c.x0, c.z1, c.x1, '#15181c', 7.0);
        // Yellow/black flanking safety stripes
        const dz = c.z1 - c.z0, dx = c.x1 - c.x0, l = Math.hypot(dz, dx);
        const pz = -dx / l, px = dz / l;
        drawDeckLine(c.z0 + pz * 1.35, c.x0 + px * 1.35, c.z1 + pz * 1.35, c.x1 + px * 1.35, '#d6a42b', 2.2, [10, 8]);
        drawDeckLine(c.z0 - pz * 1.35, c.x0 - px * 1.35, c.z1 - pz * 1.35, c.x1 - px * 1.35, '#d6a42b', 2.2, [10, 8]);
        // Steel shuttle slot highlight
        drawDeckLine(c.z0, c.x0, c.z1, c.x1, '#7e8894', 2.0);
    }

    // 5. Three AAG Arresting Wire Paint Markers across angled landing deck
    for (let wi = 0; wi < 3; wi++)
    {
        const distFromStern = 30 + wi * 13.5;
        const cz = angAftZ + dirZ * distFromStern;
        const cx = angAftX + dirX * distFromStern;
        drawDeckLine(
            cz - perpZ * 12.5, cx - perpX * 12.5,
            cz + perpZ * 12.5, cx + perpX * 12.5,
            '#1a1d22', 4.5
        );
        // Sheave deck boxes at ends
        for (const s of [-1, 1])
        {
            g.fillStyle = '#c99728';
            g.fillRect(toU(cz + perpZ * s * 13.2) - 4, toV(cx + perpX * s * 13.2) - 4, 8, 8);
        }
    }

    // 6. Bow Hull Number "78" painted crisp white with dark shadow outline on forward flight deck
    g.save();
    g.translate(toU(143), toV(2.5));
    g.rotate(Math.PI * 0.5);
    g.font = '900 112px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 7;
    g.strokeStyle = '#181b20';
    g.strokeText('78', 0, 0);
    g.fillStyle = '#e6eaee';
    g.fillText('78', 0, 0);
    g.restore();

    // 7. Aircraft Elevator deck-edge yellow/black hazard borders (2 starboard fwd, 1 port aft)
    const drawElevBorder = (zMin, zMax, xMin, xMax) =>
    {
        const u0 = toU(zMin), v0 = toV(xMin), uw = lenU(zMax - zMin), vh = lenV(xMax - xMin);
        g.strokeStyle = '#d8a62a';
        g.lineWidth = 4;
        g.strokeRect(u0, v0, uw, vh);
        g.strokeStyle = '#1b1e23';
        g.lineWidth = 4;
        g.setLineDash([8, 8]);
        g.strokeRect(u0, v0, uw, vh);
        g.setLineDash([]);
    };
    drawElevBorder(14, 40, 24, 37);    // Starboard Elev 1
    drawElevBorder(-28, -2, 24, 37);   // Starboard Elev 2
    drawElevBorder(-132, -106, -34, -20); // Port Elev 3

    // 8. Advanced Weapons Elevator (AWE) flush deck hatches near starboard staging area
    for (const [hz, hx] of [[52, 24], [8, 22], [-34, 22]])
    {
        const u = toU(hz), v = toV(hx);
        g.fillStyle = '#383d45';
        g.fillRect(u - 16, v - 14, 32, 28);
        g.strokeStyle = '#d6a42b';
        g.lineWidth = 2.5;
        g.strokeRect(u - 16, v - 14, 32, 28);
    }

    const map = new THREE.CanvasTexture(cAlb);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 16;

    const bumpMap = new THREE.CanvasTexture(cBmp);
    bumpMap.anisotropy = 8;

    const roughnessMap = new THREE.CanvasTexture(cRgh);
    roughnessMap.anisotropy = 8;

    return { map, bumpMap, roughnessMap };
}

/**
 * Generates an authentic AN/SPY-4 / AN/SPY-3 AESA phased-array tile texture with bolted stainless bezel.
 */
function createRadarArrayTexture(isSpy4 = true)
{
    const S = 512;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    const cb = makeCanvas(S, S), gb = cb.getContext('2d');

    // Outer bolted steel frame
    g.fillStyle = '#9aa2aa';
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#d8d8d8';
    gb.fillRect(0, 0, S, S);

    // Recessed composite radome face (warm gray-taupe dielectric like real CVN-78 SPY-3/4)
    const pad = 34;
    g.fillStyle = isSpy4 ? '#8d8b84' : '#85847e';
    g.fillRect(pad, pad, S - pad * 2, S - pad * 2);
    gb.fillStyle = '#606060';
    gb.fillRect(pad, pad, S - pad * 2, S - pad * 2);

    // Beveled frame shadow
    g.strokeStyle = '#3e444c';
    g.lineWidth = 10;
    g.strokeRect(pad, pad, S - pad * 2, S - pad * 2);

    // Sub-array dielectric module grid
    const n = isSpy4 ? 12 : 8;
    const cell = (S - pad * 2) / n;
    g.strokeStyle = 'rgba(48, 52, 56, 0.32)';
    g.lineWidth = 1.5;
    gb.strokeStyle = '#404040';
    gb.lineWidth = 1.5;
    for (let i = 1; i < n; i++)
    {
        const p = pad + i * cell;
        g.beginPath(); g.moveTo(p, pad); g.lineTo(p, S - pad); g.stroke();
        g.beginPath(); g.moveTo(pad, p); g.lineTo(S - pad, p); g.stroke();
        gb.beginPath(); gb.moveTo(p, pad); gb.lineTo(p, S - pad); gb.stroke();
        gb.beginPath(); gb.moveTo(pad, p); gb.lineTo(S - pad, p); gb.stroke();
    }

    // Perimeter hex-bolt flange heads (visible in real CVN-78 close-up photos!)
    const boltCount = 18;
    for (let i = 0; i <= boltCount; i++)
    {
        const t = 14 + (i / boltCount) * (S - 28);
        const pts = [[t, 14], [t, S - 14], [14, t], [S - 14, t]];
        for (const [bx, by] of pts)
        {
            g.fillStyle = '#535b64';
            g.beginPath(); g.arc(bx, by, 4.2, 0, Math.PI * 2); g.fill();
            g.fillStyle = '#c9d0d6';
            g.beginPath(); g.arc(bx - 1, by - 1, 2.2, 0, Math.PI * 2); g.fill();

            gb.fillStyle = '#ffffff';
            gb.beginPath(); gb.arc(bx, by, 4.0, 0, Math.PI * 2); gb.fill();
        }
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const bumpMap = new THREE.CanvasTexture(cb);
    return { map, bumpMap };
}

/**
 * Generates the iconic CVN-78 island pedestal hull number "78" with LED bulb outline + naval winged emblem.
 */
function createIsland78Texture(nightMode = false)
{
    const W = 512, H = 512;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const ce = makeCanvas(W, H), ge = ce.getContext('2d');

    g.fillStyle = '#79828c';
    g.fillRect(0, 0, W, H);
    ge.fillStyle = '#000000';
    ge.fillRect(0, 0, W, H);

    // Subtle steel plate seams behind the "78"
    g.strokeStyle = 'rgba(42, 48, 56, 0.45)';
    g.lineWidth = 2;
    for (let y = 64; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }

    // Crisp military stencil "78"
    g.font = '900 290px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.strokeStyle = '#2b3036';
    g.strokeText('78', W * 0.5, H * 0.54);
    g.fillStyle = '#eef1f5';
    g.fillText('78', W * 0.5, H * 0.54);

    // Emissive outline for Night Ops illumination
    ge.font = '900 290px "Arial Black", Impact, sans-serif';
    ge.textAlign = 'center';
    ge.textBaseline = 'middle';
    ge.lineWidth = 12;
    ge.strokeStyle = '#ffeed0';
    ge.strokeText('78', W * 0.5, H * 0.54);
    ge.fillStyle = '#e8f0ff';
    ge.fillText('78', W * 0.5, H * 0.54);

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const emissiveMap = new THREE.CanvasTexture(ce);
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
    return { map, emissiveMap };
}

/**
 * Generates the iconic CVN-78 forward island Golden Naval Aviator Wings & Crossed Fouled Anchors crest
 * (exact visual match to USS Gerald R. Ford forward-port island bulkhead under the AN/SPY-4 overhang!).
 */
function createIslandCrestTexture()
{
    const W = 768, H = 256;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#8b949d';
    g.fillRect(0, 0, W, H);

    // Subtle steel plate seams
    g.strokeStyle = 'rgba(42, 48, 56, 0.35)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(W, H * 0.5); g.stroke();

    const cx = W * 0.5, cy = H * 0.52;

    // Draw symmetric sculpted golden aviator wings (left & right)
    const drawWing = (dir) =>
    {
        g.save();
        g.translate(cx + dir * 74, cy - 12);
        g.scale(dir, 1);

        // Dark shadow outline
        g.fillStyle = '#24221b';
        g.beginPath();
        g.moveTo(0, -28);
        g.quadraticCurveTo(130, -34, 278, -22);
        g.lineTo(252, -4);
        g.lineTo(222, 14);
        g.lineTo(180, 32);
        g.lineTo(126, 48);
        g.lineTo(68, 56);
        g.quadraticCurveTo(22, 54, 0, 34);
        g.closePath();
        g.fill();

        // Layered gold feathers
        const grad = g.createLinearGradient(0, -30, 260, 50);
        grad.addColorStop(0, '#c89b2d');
        grad.addColorStop(0.5, '#e8c456');
        grad.addColorStop(1, '#a97e1f');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(4, -22);
        g.quadraticCurveTo(128, -28, 266, -18);
        g.lineTo(240, -2);
        g.lineTo(208, 14);
        g.lineTo(166, 30);
        g.lineTo(116, 42);
        g.lineTo(64, 48);
        g.quadraticCurveTo(24, 46, 4, 28);
        g.closePath();
        g.fill();

        // Individual feather separation grooves
        g.strokeStyle = '#4b3b12';
        g.lineWidth = 3;
        for (let fi = 0; fi < 7; fi++)
        {
            const y0 = -16 + fi * 9.5;
            const len = 250 - fi * 28;
            g.beginPath();
            g.moveTo(12, y0);
            g.quadraticCurveTo(len * 0.55, y0 - 4, len, y0 + 6);
            g.stroke();
        }
        g.restore();
    };
    drawWing(-1);
    drawWing(1);

    // Center Crossed Fouled Anchors (dark gunmetal black with subtle metallic bevel)
    const drawAnchor = (angle) =>
    {
        g.save();
        g.translate(cx, cy + 4);
        g.rotate(angle);
        g.strokeStyle = '#181d23';
        g.fillStyle = '#1d2228';
        g.lineWidth = 11;
        g.lineCap = 'round';
        // Shank
        g.beginPath(); g.moveTo(0, -56); g.lineTo(0, 56); g.stroke();
        // Stock bar
        g.beginPath(); g.moveTo(-26, -40); g.lineTo(26, -40); g.stroke();
        // Top ring
        g.lineWidth = 7;
        g.beginPath(); g.arc(0, -64, 10, 0, Math.PI * 2); g.stroke();
        // Curved fluke crown
        g.lineWidth = 11;
        g.beginPath(); g.arc(0, 26, 36, 0.25 * Math.PI, 0.75 * Math.PI); g.stroke();
        // Fluke arrowheads
        for (const s of [-1, 1])
        {
            g.beginPath();
            g.moveTo(s * 34, 42);
            g.lineTo(s * 46, 24);
            g.lineTo(s * 24, 30);
            g.closePath();
            g.fill();
        }
        g.restore();
    };
    drawAnchor(0.68);
    drawAnchor(-0.68);

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
}

/**
 * Generates the authentic CVN-78 aft-port pedestal warning sign: "BEWARE OF JET BLAST / PROPELLERS AND ROTORS".
 */
function createJetBlastSignTexture()
{
    const W = 512, H = 192;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#89929b';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8b62c';
    g.font = '900 34px "Arial Black", Impact, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BEWARE OF JET BLAST', W * 0.5, H * 0.34);
    g.font = '900 28px "Arial Black", Impact, sans-serif';
    g.fillText('PROPELLERS AND ROTORS', W * 0.5, H * 0.68);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    return map;
}

/**
 * Generates glowing interior bridge radar / Pri-Fly MFD console displays visible behind tinted armored glass!
 */
function createBridgeConsoleTexture()
{
    const W = 512, H = 128;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    g.fillStyle = '#091118';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++)
    {
        const x = 10 + i * 84;
        g.fillStyle = '#112230';
        g.fillRect(x, 16, 72, 92);
        g.strokeStyle = i % 2 === 0 ? '#2be4a8' : '#3fb4ff';
        g.lineWidth = 2;
        g.strokeRect(x + 3, 19, 66, 86);
        if (i % 2 === 0)
        {
            // Radar scope rings
            g.beginPath(); g.arc(x + 36, 62, 24, 0, Math.PI * 2); g.stroke();
            g.beginPath(); g.arc(x + 36, 62, 13, 0, Math.PI * 2); g.stroke();
            g.beginPath(); g.moveTo(x + 36, 62); g.lineTo(x + 54, 46); g.stroke();
        }
        else
        {
            // Telemetry bar graph / flight deck status lines
            g.fillStyle = '#ffb84d';
            for (let row = 0; row < 5; row++)
            {
                g.fillRect(x + 10, 28 + row * 14, 24 + ((row * 17 + i * 11) % 28), 6);
            }
        }
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
}

/**
 * Generates a crisp U.S. Navy Ensign flag texture for the watchtower mast halyard.
 */
function createUsFlagTexture()
{
    const W = 256, H = 144;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const stripeH = H / 13;
    for (let i = 0; i < 13; i++)
    {
        g.fillStyle = i % 2 === 0 ? '#b22234' : '#f1f2f4';
        g.fillRect(0, i * stripeH, W, stripeH + 0.5);
    }
    g.fillStyle = '#1d3461';
    g.fillRect(0, 0, W * 0.42, stripeH * 7);
    g.fillStyle = '#ffffff';
    for (let r = 0; r < 5; r++)
    {
        for (let col = 0; col < 6; col++)
        {
            g.fillRect(8 + col * 16 + (r % 2) * 5, 7 + r * 14, 4, 4);
        }
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    return map;
}

/**
 * Generates corrugated ventilation louver / hangar blast door texture.
 */
function createLouverTexture()
{
    const S = 256;
    const c = makeCanvas(S, S), g = c.getContext('2d');
    const cb = makeCanvas(S, S), gb = cb.getContext('2d');
    g.fillStyle = '#4c535b';
    g.fillRect(0, 0, S, S);
    gb.fillStyle = '#606060';
    gb.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 14)
    {
        g.fillStyle = '#22262b';
        g.fillRect(6, y + 2, S - 12, 5);
        g.fillStyle = '#737c86';
        g.fillRect(6, y + 7, S - 12, 5);
        gb.fillStyle = '#202020';
        gb.fillRect(6, y + 2, S - 12, 5);
        gb.fillStyle = '#dadada';
        gb.fillRect(6, y + 7, S - 12, 5);
    }
    g.strokeStyle = '#333940';
    g.lineWidth = 8;
    g.strokeRect(4, 4, S - 8, S - 8);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(cb);
    return { map, bumpMap };
}

/**
 * Generates a realistic PMREM sky/ocean environment reflection map for PBR metals & armored glass.
 */
export function createNavalEnvironmentMap(renderer, preset = 'golden')
{
    const W = 512, H = 256;
    const c = makeCanvas(W, H), g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, H);

    if (preset === 'daylight')
    {
        grad.addColorStop(0.00, '#2e5fa0');
        grad.addColorStop(0.35, '#72a4d6');
        grad.addColorStop(0.49, '#d6e7f5');
        grad.addColorStop(0.51, '#264968');
        grad.addColorStop(1.00, '#0d1f30');
    }
    else if (preset === 'overcast')
    {
        grad.addColorStop(0.00, '#5a6875');
        grad.addColorStop(0.45, '#9eaab5');
        grad.addColorStop(0.51, '#31424e');
        grad.addColorStop(1.00, '#141e26');
    }
    else if (preset === 'night')
    {
        grad.addColorStop(0.00, '#060a14');
        grad.addColorStop(0.47, '#16243d');
        grad.addColorStop(0.51, '#091220');
        grad.addColorStop(1.00, '#03060c');
    }
    else
    {
        // Golden hour (default — matches CVN-78 reference photo!)
        grad.addColorStop(0.00, '#2a456e');
        grad.addColorStop(0.32, '#6c84a3');
        grad.addColorStop(0.46, '#e8b992');
        grad.addColorStop(0.50, '#ffd4a6');
        grad.addColorStop(0.52, '#2d465e');
        grad.addColorStop(1.00, '#0c1a28');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);

    // Sun specular hotspot
    if (preset !== 'night')
    {
        const sx = W * 0.28, sy = preset === 'golden' ? H * 0.44 : H * 0.24;
        const sg = g.createRadialGradient(sx, sy, 2, sx, sy, preset === 'overcast' ? 80 : 42);
        sg.addColorStop(0, preset === 'golden' ? 'rgba(255,244,218,1)' : 'rgba(255,255,250,0.95)');
        sg.addColorStop(1, 'rgba(255,220,180,0)');
        g.fillStyle = sg;
        g.fillRect(0, 0, W, H);
    }

    const eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const envRT = pmrem.fromEquirectangular(eqTex);
    eqTex.dispose();
    pmrem.dispose();
    return envRT.texture;
}

/**
 * Constructs the full shared PBR material library for CVN-78.
 */
export function createCarrierMaterials()
{
    const hullTex = createHullSteelTextures();
    const deckTex = createFlightDeckTextures();
    const spy4Tex = createRadarArrayTexture(true);
    const spy3Tex = createRadarArrayTexture(false);
    const id78Tex = createIsland78Texture(false);
    const louverTex = createLouverTexture();

    const hullGray = new THREE.MeshStandardMaterial({
        map: hullTex.map,
        bumpMap: hullTex.bumpMap,
        bumpScale: 0.06,
        roughnessMap: hullTex.roughnessMap,
        roughness: 0.68,
        metalness: 0.34
    });

    const islandGray = new THREE.MeshStandardMaterial({
        map: hullTex.map,
        bumpMap: hullTex.bumpMap,
        bumpScale: 0.045,
        roughnessMap: hullTex.roughnessMap,
        color: new THREE.Color('#cfd5dc'),
        roughness: 0.62,
        metalness: 0.30
    });

    const darkSteel = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#3b424b'),
        roughness: 0.50,
        metalness: 0.72
    });

    const bracketSteel = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#5a636e'),
        roughness: 0.56,
        metalness: 0.58
    });

    const boltSteel = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#9fa9b3'),
        roughness: 0.34,
        metalness: 0.88
    });

    const bootTopBlack = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1c2026'),
        bumpMap: hullTex.bumpMap,
        bumpScale: 0.04,
        roughness: 0.58,
        metalness: 0.25
    });

    const hullOxideRed = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#7a2720'),
        bumpMap: hullTex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.74,
        metalness: 0.16
    });

    const flightDeck = new THREE.MeshStandardMaterial({
        map: deckTex.map,
        bumpMap: deckTex.bumpMap,
        bumpScale: 0.05,
        roughnessMap: deckTex.roughnessMap,
        roughness: 0.88,
        metalness: 0.12
    });

    const radomeWhite = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#d2d5d8'),
        roughness: 0.42,
        metalness: 0.08
    });

    const radomeIvory = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#c7c6be'),
        roughness: 0.48,
        metalness: 0.06
    });

    const spy4Face = new THREE.MeshStandardMaterial({
        map: spy4Tex.map,
        bumpMap: spy4Tex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.50,
        metalness: 0.26
    });

    const spy3Face = new THREE.MeshStandardMaterial({
        map: spy3Tex.map,
        bumpMap: spy3Tex.bumpMap,
        bumpScale: 0.04,
        roughness: 0.48,
        metalness: 0.28
    });

    const island78Plate = new THREE.MeshStandardMaterial({
        map: id78Tex.map,
        emissiveMap: id78Tex.emissiveMap,
        emissive: new THREE.Color('#fff1d0'),
        emissiveIntensity: 0.15,
        roughness: 0.58,
        metalness: 0.22
    });

    const islandCrestPlate = new THREE.MeshStandardMaterial({
        map: createIslandCrestTexture(),
        roughness: 0.52,
        metalness: 0.34
    });

    const jetBlastSign = new THREE.MeshStandardMaterial({
        map: createJetBlastSignTexture(),
        roughness: 0.58,
        metalness: 0.20
    });

    const bridgeGlass = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color('#0c1c2a'),
        emissive: new THREE.Color('#132c3d'),
        emissiveIntensity: 0.12,
        roughness: 0.06,
        metalness: 0.22,
        reflectivity: 0.96,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0.62
    });

    const bridgeInteriorWall = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#1a222b'),
        roughness: 0.82,
        metalness: 0.25
    });

    const bridgeConsoleGlow = new THREE.MeshStandardMaterial({
        map: createBridgeConsoleTexture(),
        emissiveMap: createBridgeConsoleTexture(),
        emissive: new THREE.Color('#66f0d8'),
        emissiveIntensity: 1.25,
        roughness: 0.35,
        metalness: 0.15
    });

    const whiteBezel = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#d8dce0'),
        roughness: 0.44,
        metalness: 0.28
    });

    const usFlagMat = new THREE.MeshStandardMaterial({
        map: createUsFlagTexture(),
        roughness: 0.85,
        metalness: 0.02,
        side: THREE.DoubleSide
    });

    const bronzeProp = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#b68b44'),
        roughness: 0.28,
        metalness: 0.92
    });

    const jbdSteel = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#474d56'),
        bumpMap: louverTex.bumpMap,
        bumpScale: 0.07,
        roughness: 0.62,
        metalness: 0.68
    });

    const louverMat = new THREE.MeshStandardMaterial({
        map: louverTex.map,
        bumpMap: louverTex.bumpMap,
        bumpScale: 0.05,
        roughness: 0.66,
        metalness: 0.48
    });

    const safetyYellow = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#d6a227'),
        roughness: 0.52,
        metalness: 0.24
    });

    const hazardRed = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#b8322a'),
        roughness: 0.50,
        metalness: 0.22
    });

    const hangarInterior = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#252a30'),
        emissive: new THREE.Color('#4a3c28'),
        emissiveIntensity: 0.35,
        roughness: 0.85,
        metalness: 0.25
    });

    const navLightGreen = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#38f2a2'),
        emissive: new THREE.Color('#22e68f'),
        emissiveIntensity: 1.6,
        roughness: 0.2
    });

    const navLightRed = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#ff5544'),
        emissive: new THREE.Color('#ff3322'),
        emissiveIntensity: 1.6,
        roughness: 0.2
    });

    const floodLightWarm = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#fff5dd'),
        emissive: new THREE.Color('#ffe2a8'),
        emissiveIntensity: 0.9,
        roughness: 0.2
    });

    const cableWire = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2a2f35'),
        roughness: 0.5,
        metalness: 0.85
    });

    const chainIron = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#2d3138'),
        roughness: 0.72,
        metalness: 0.78
    });

    return {
        hullGray,
        islandGray,
        darkSteel,
        bracketSteel,
        boltSteel,
        bootTopBlack,
        hullOxideRed,
        flightDeck,
        radomeWhite,
        radomeIvory,
        spy4Face,
        spy3Face,
        island78Plate,
        islandCrestPlate,
        jetBlastSign,
        bridgeGlass,
        bridgeInteriorWall,
        bridgeConsoleGlow,
        whiteBezel,
        usFlagMat,
        bronzeProp,
        jbdSteel,
        louverMat,
        safetyYellow,
        hazardRed,
        hangarInterior,
        navLightGreen,
        navLightRed,
        floodLightWarm,
        cableWire,
        chainIron
    };
}
