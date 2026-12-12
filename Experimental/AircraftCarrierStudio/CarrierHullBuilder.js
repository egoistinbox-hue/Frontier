/*==========================================================================================================================================
                                                     CARRIERHULLBUILDER.JS
==========================================================================================================================================*/
// High-fidelity parametric naval architecture builder for USS Gerald R. Ford (CVN-78) hull & empty flight deck.
// Real metric scale (1 unit = 1 meter):
//   - Overall length: 337.0 m (z = -168.5 stern .. +168.5 bow)
//   - Waterline beam: 41.0 m  (x = -20.5 port .. +20.5 starboard)
//   - Flight deck beam: 78.0 m (x = -38.5 port angled sponson .. +38.0 starboard)
//   - Draft: 12.0 m (y = -12.0 keel .. 0.0 waterline .. +18.4 flight deck)
// Strictly ZERO aircraft and ZERO deck vehicles (100% empty operational flight deck).

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
function smoothstep(e0, e1, x) { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); }

/**
 * Exact CVN-78 flight deck 2D polygon in (z, x) meters (z = aft..bow, x = port..starboard).
 */
export const FLIGHT_DECK_POLY = [
    [-168.0, -24.0], // Aft port transom corner
    [-168.0,  26.0], // Aft starboard transom corner
    [-136.0,  31.5], // Starboard aft sponson flare
    [-108.0,  36.8], // Starboard aft island edge
    [  50.0,  36.8], // Starboard main sponson (hosts Island + Elev 1 & 2)
    [  74.0,  32.5], // Starboard forward taper
    [ 112.0,  27.8], // Starboard bow taper
    [ 166.5,  19.2], // Forward starboard bow corner
    [ 167.8,  15.0], // Forward bow chamfer stbd
    [ 167.8, -13.0], // Forward bow chamfer port
    [ 166.5, -17.2], // Forward port bow corner
    [ 104.0, -24.0], // Port bow waist notch
    [  65.0, -38.4], // Forward corner of angled landing deck (Cat 4 end)
    [ -68.0, -38.4], // Port angled sponson edge
    [-102.0, -33.2], // Port Elev 3 forward edge
    [-136.0, -28.6], // Port aft taper
];

/**
 * Evaluates half-beam of the lower/main naval hull at longitudinal station z and height y (-12 .. +17.5).
 * Produces an authentic curved monohull with submerged bulbous bow, flared hurricane bow, and cut-up stern.
 */
function hullHalfBeam(z, y)
{
    // Normalized longitudinal coordinate u: 0 = stern (-168), 1 = bow (+168)
    const u = clamp((z + 168.0) / 336.0, 0, 1);

    // Waterline beam envelope (max 20.5m half-beam amidships)
    let wlBeam;
    if (u < 0.22)
    {
        // Graceful stern run tapering to transom (13.5m half-beam at waterline)
        const t = smoothstep(0.0, 0.22, u);
        wlBeam = 12.2 + 8.3 * Math.pow(t, 0.72);
    }
    else if (u < 0.68)
    {
        // Full parallel midbody
        wlBeam = 20.5;
    }
    else
    {
        // Fine forward entry toward sharp stem
        const t = (u - 0.68) / 0.32;
        wlBeam = 20.5 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.55)), 0.85);
    }

    // Vertical shaping: flat bottom with rounded bilge radius below y = -6m, slight outward flare up to hangar deck
    const yNorm = clamp((y + 12.0) / 29.5, 0, 1);
    let bilgeFactor = 1.0;
    if (y < -6.0)
    {
        const bt = clamp((y + 12.0) / 6.0, 0, 1);
        bilgeFactor = 0.74 + 0.26 * Math.sqrt(bt);
    }

    // Stern underwater cut-up for propeller shafts & rudders (clears all 4 x 6.4m propellers cleanly!)
    let sternCut = 1.0;
    if (z < -105.0 && y < -1.5)
    {
        const st = smoothstep(-105.0, -162.0, z);
        const yt = smoothstep(-1.5, -11.5, y);
        sternCut = 1.0 - st * yt * 0.88;
    }

    // Forward sweeping hurricane bow flare above waterline (widens dramatically from stem up to flight deck)
    let flareAdd = 0.0;
    if (y > 0.0)
    {
        const ht = smoothstep(0.0, 17.5, y);
        const bowWeight = smoothstep(0.55, 0.98, u);
        const midWeight = smoothstep(0.15, 0.45, u) * (1 - smoothstep(0.65, 0.95, u));
        const aftWeight = 1 - smoothstep(0.0, 0.25, u);
        flareAdd = ht * ht * (bowWeight * 15.8 + midWeight * 7.2 + aftWeight * 8.5);
    }

    // Submerged Bulbous Bow smoothly faired into the lower stem (z = +148 .. +169, y = -11.4 .. -1.2)
    let bulbAdd = 0.0;
    if (z > 142.0 && y < -0.5 && y > -11.8)
    {
        const bz = (z - 157.5) / 11.5;
        const by = (y + 6.8) / 4.8;
        const r2 = bz * bz + by * by;
        if (r2 < 1.0)
        {
            bulbAdd = 3.8 * Math.pow(1 - r2, 0.65);
        }
    }

    let hb = wlBeam * bilgeFactor * sternCut + flareAdd;
    hb = Math.max(hb, bulbAdd);

    // Taper cleanly to razor stem at extreme bow tip (except submerged bulb)
    if (z > 165.5 && y > -1.0)
    {
        const tipT = clamp((168.2 - z) / 2.7, 0, 1);
        hb *= Math.pow(tipT, 0.5);
    }
    return Math.max(0.06, hb);
}

/**
 * Computes keel bottom Y at station z (rises gracefully at stern cut-up and forward forefoot).
 */
function hullKeelY(z)
{
    let ky = -12.0;
    if (z < -112.0)
    {
        ky += 7.2 * smoothstep(-112.0, -168.0, z);
    }
    if (z > 152.0)
    {
        ky += 1.4 * smoothstep(152.0, 168.0, z);
    }
    return ky;
}

/**
 * Builds the 48-station smooth curved lofted monohull split into 3 authentic paint zones:
 *   1. Oxide Red anti-fouling lower hull (y < -0.6)
 *   2. Black boot-top waterline belt (-0.6 .. +1.8)
 *   3. Welded Haze Gray upper hull (+1.8 .. +17.6)
 */
function buildLoftedMonohull(mats)
{
    const group = new THREE.Group();
    group.name = 'LoftedMonohull';

    // Dense longitudinal stations (tighter near bow bulb & stern transom for smooth curves)
    const zStations = [];
    for (let z = -168; z <= -140; z += 4) zStations.push(z);
    for (let z = -132; z <= 128; z += 10) zStations.push(z);
    for (let z = 134; z <= 162; z += 4) zStations.push(z);
    zStations.push(164.5, 166.5, 167.8, 168.4);

    // Helper to build one vertical band of the lofted hull (both port & starboard + transom/keel caps)
    const buildBand = (yStart, yEnd, ySteps, mat, includeBottom = false) =>
    {
        const positions = [];
        const uvs = [];
        const indices = [];

        const nz = zStations.length;
        const ny = ySteps + 1;

        for (let side of [-1, 1]) // -1 = port, +1 = starboard
        {
            const baseVert = positions.length / 3;
            for (let iz = 0; iz < nz; iz++)
            {
                const z = zStations[iz];
                const ky = hullKeelY(z);
                for (let iy = 0; iy < ny; iy++)
                {
                    const fy = iy / ySteps;
                    const yRaw = yStart + (yEnd - yStart) * fy;
                    const y = Math.max(ky, yRaw);
                    const hb = (includeBottom && iy === 0) ? 0.0 : hullHalfBeam(z, y);
                    const x = side * hb;
                    positions.push(x, y, z);
                    uvs.push((z + 168) / 336, (y + 12) / 30);
                }
            }
            for (let iz = 0; iz < nz - 1; iz++)
            {
                for (let iy = 0; iy < ny - 1; iy++)
                {
                    const a = baseVert + iz * ny + iy;
                    const b = baseVert + (iz + 1) * ny + iy;
                    const c = baseVert + (iz + 1) * ny + (iy + 1);
                    const d = baseVert + iz * ny + (iy + 1);
                    if (side === 1)
                    {
                        indices.push(a, d, c, a, c, b);
                    }
                    else
                    {
                        indices.push(a, b, c, a, c, d);
                    }
                }
            }
        }

        // Stern transom closure for this vertical band
        const transBase = positions.length / 3;
        const zAft = zStations[0];
        const kyAft = hullKeelY(zAft);
        for (let iy = 0; iy < ny; iy++)
        {
            const y = Math.max(kyAft, yStart + (yEnd - yStart) * (iy / ySteps));
            const hb = (includeBottom && iy === 0) ? 0.0 : hullHalfBeam(zAft, y);
            positions.push(-hb, y, zAft);
            uvs.push(0, (y + 12) / 30);
            positions.push(hb, y, zAft);
            uvs.push(0.25, (y + 12) / 30);
        }
        for (let iy = 0; iy < ny - 1; iy++)
        {
            const l0 = transBase + iy * 2;
            const r0 = l0 + 1;
            const l1 = l0 + 2;
            const r1 = l0 + 3;
            indices.push(l0, l1, r1, l0, r1, r0);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
    };

    // Three seamless lofted bands
    group.add(buildBand(-12.0, -0.6, 10, mats.hullOxideRed, true));
    group.add(buildBand(-0.6,   1.8,  3, mats.bootTopBlack, false));
    group.add(buildBand( 1.8,  17.6, 10, mats.hullGray, false));

    // Twin hydro-dynamic Bilge Keels (anti-roll fins along lower hull bilge turn)
    for (const side of [-1, 1])
    {
        const bkPts = [];
        for (let z = -92; z <= 82; z += 14)
        {
            const y = -9.6;
            const x = side * (hullHalfBeam(z, y) + 0.15);
            bkPts.push(new THREE.Vector3(x, y, z));
        }
        const bkShape = new THREE.Shape();
        bkShape.moveTo(0, -0.22);
        bkShape.lineTo(1.45, -0.05);
        bkShape.lineTo(1.45, 0.05);
        bkShape.lineTo(0, 0.22);
        bkShape.closePath();
        const bkGeo = new THREE.ExtrudeGeometry(bkShape, { depth: 170, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
        const bk = new THREE.Mesh(bkGeo, mats.hullOxideRed);
        bk.position.set(side * 19.6, -9.6, -90);
        bk.rotation.z = side === 1 ? -0.52 : Math.PI + 0.52;
        group.add(bk);
    }

    // Bow Hawsepipes, Recessed Anchor Pockets, Heavy Stockless Bower Anchors & Stud-Link Chains
    for (const side of [-1, 1])
    {
        const az = 138;
        const ay = 10.8;
        const ax = side * (hullHalfBeam(az, ay) + 0.22);
        const pocket = new THREE.Group();
        pocket.position.set(ax, ay, az);
        pocket.rotation.y = side * -0.28;

        // Cast steel bolster lip
        const bolster = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.26, 10, 20), mats.darkSteel);
        bolster.scale.set(0.65, 1.35, 0.6);
        bolster.rotation.y = Math.PI * 0.5;
        pocket.add(bolster);

        // Anchor shank & twin curved flukes
        const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 3.2, 10), mats.chainIron);
        shank.position.set(side * 0.25, -1.2, 0);
        pocket.add(shank);
        const crown = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 2.3), mats.chainIron);
        crown.position.set(side * 0.35, -2.6, 0);
        pocket.add(crown);
        for (const fz of [-0.95, 0.95])
        {
            const fluke = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.9, 5), mats.chainIron);
            fluke.position.set(side * 0.42, -1.75, fz);
            fluke.rotation.x = fz > 0 ? 0.32 : -0.32;
            pocket.add(fluke);
        }
        group.add(pocket);
    }

    // Recessed stern anchor pocket on centerline transom
    const sternAnchor = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.22, 8, 16), mats.darkSteel);
    sternAnchor.position.set(0, 8.2, -168.1);
    group.add(sternAnchor);

    return group;
}

/**
 * Builds underwater propulsion: 4 inclined shafts, A-frame V-struts, 4 × 6.4m 5-bladed skewed bronze propellers,
 * and twin streamlined airfoil spade rudders (clearly visible in Drydock mode!).
 */
function buildUnderwaterPropulsion(mats)
{
    const group = new THREE.Group();
    group.name = 'UnderwaterPropulsion';

    const shaftConfigs = [
        // Outer shafts (slightly forward)
        { x: -11.4, zProp: -137.0, zExit: -102.0 },
        { x:  11.4, zProp: -137.0, zExit: -102.0 },
        // Inner shafts (further aft)
        { x:  -5.4, zProp: -151.0, zExit: -116.0 },
        { x:   5.4, zProp: -151.0, zExit: -116.0 }
    ];

    // Custom hydrofoil skewed propeller blade geometry
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0.0, 0.0);
    bladeShape.bezierCurveTo(0.45, 0.7, 0.95, 1.8, 0.55, 2.75);
    bladeShape.bezierCurveTo(0.25, 3.15, -0.35, 3.0, -0.58, 2.25);
    bladeShape.bezierCurveTo(-0.78, 1.4, -0.40, 0.5, 0.0, 0.0);
    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 0.14,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 2
    });
    bladeGeo.translate(0, 0.45, -0.07);

    const propellers = [];

    for (const sc of shaftConfigs)
    {
        const yProp = -9.8;
        const yExit = -7.6;
        const len = Math.hypot(sc.zExit - sc.zProp, yExit - yProp);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, len, 14), mats.darkSteel);
        shaft.position.set(sc.x, (yProp + yExit) * 0.5, (sc.zProp + sc.zExit) * 0.5);
        shaft.rotation.x = Math.PI * 0.5 - Math.atan2(yExit - yProp, sc.zExit - sc.zProp);
        group.add(shaft);

        // Propeller bossing / A-frame V-strut
        const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.80, 2.6, 14), mats.hullOxideRed);
        boss.rotation.x = Math.PI * 0.5;
        boss.position.set(sc.x, yProp, sc.zProp + 2.2);
        group.add(boss);

        for (const a of [-0.48, 0.48])
        {
            const strut = new THREE.Mesh(new THREE.BoxGeometry(0.36, 5.2, 1.3), mats.hullOxideRed);
            strut.position.set(sc.x + Math.sin(a) * 1.45, yProp + 2.4, sc.zProp + 2.2);
            strut.rotation.z = -a;
            group.add(strut);
        }

        // 5-Bladed 6.4 m Skewed Bronze Propeller (30 tons each on CVN-78!)
        const propGrp = new THREE.Group();
        propGrp.position.set(sc.x, yProp, sc.zProp);

        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.85, 16), mats.bronzeProp);
        hub.rotation.x = Math.PI * 0.5;
        propGrp.add(hub);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 16), mats.bronzeProp);
        cap.rotation.x = -Math.PI * 0.5;
        cap.position.z = -1.35;
        propGrp.add(cap);

        for (let bi = 0; bi < 5; bi++)
        {
            const pivot = new THREE.Group();
            pivot.rotation.z = (bi / 5) * Math.PI * 2;
            const bl = new THREE.Mesh(bladeGeo, mats.bronzeProp);
            bl.rotation.y = 0.58; // Hydrodynamic pitch angle
            pivot.add(bl);
            propGrp.add(pivot);
        }

        propellers.push(propGrp);
        group.add(propGrp);
    }

    // Twin Airfoil Spade Rudders aft of inner shafts
    const rShape = new THREE.Shape();
    rShape.moveTo(0, 2.6);
    rShape.bezierCurveTo(0.85, 1.8, 0.82, -0.8, 0, -2.6);
    rShape.bezierCurveTo(-0.82, -0.8, -0.85, 1.8, 0, 2.6);
    const rudderGeo = new THREE.ExtrudeGeometry(rShape, { depth: 6.4, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.10, bevelSegments: 2 });
    rudderGeo.rotateX(Math.PI * 0.5);

    for (const rx of [-5.8, 5.8])
    {
        const rud = new THREE.Mesh(rudderGeo, mats.hullOxideRed);
        rud.position.set(rx, -4.6, -158.0);
        group.add(rud);
        const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.5, 12), mats.darkSteel);
        stock.position.set(rx, -3.8, -157.4);
        group.add(stock);
    }

    return { group, propellers };
}

/**
 * Builds the exact CVN-78 flight deck slab with world-mapped non-skid UVs, beveled steel deck-edge coaming,
 * under-deck hangar support structure, sponson bulkheads, and angled overhang fairing.
 */
function buildFlightDeckAndSponsons(mats)
{
    const group = new THREE.Group();
    group.name = 'FlightDeckAndSponsons';

    // Build 2D Three.js Shape in (x, y_shape = z)
    const deckShape = new THREE.Shape();
    FLIGHT_DECK_POLY.forEach(([z, x], i) =>
    {
        if (i === 0) deckShape.moveTo(x, z);
        else deckShape.lineTo(x, z);
    });
    deckShape.closePath();

    // Top non-skid flight deck surface mesh with EXACT UV mapping matching CarrierMaterials.js
    const topGeo = new THREE.ShapeGeometry(deckShape, 1);
    topGeo.rotateX(-Math.PI * 0.5); // maps shape (x, z_shape) -> world (x, 0, -z_shape)!
    // Wait: rotateX(-PI/2) sends (x, y, 0) -> (x, 0, -y), so let's flip Z cleanly by mapping shapeY = -z!
    const deckShapeWorld = new THREE.Shape();
    FLIGHT_DECK_POLY.forEach(([z, x], i) =>
    {
        if (i === 0) deckShapeWorld.moveTo(x, -z);
        else deckShapeWorld.lineTo(x, -z);
    });
    deckShapeWorld.closePath();

    const deckTopGeo = new THREE.ShapeGeometry(deckShapeWorld, 1);
    deckTopGeo.rotateX(-Math.PI * 0.5);
    const posAttr = deckTopGeo.attributes.position;
    const uvAttr = deckTopGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++)
    {
        const wx = posAttr.getX(i);
        const wz = posAttr.getZ(i);
        const u = (wz + 168.5) / 337.0;
        const v = 1.0 - (wx + 41.0) / 82.0; // Canvas Y=0 is top (V=1 in WebGL texture!)
        uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;

    const deckTop = new THREE.Mesh(deckTopGeo, mats.flightDeck);
    deckTop.position.y = 18.42;
    deckTop.receiveShadow = true;
    group.add(deckTop);

    // Thick structural steel flight deck box girder + beveled steel edge coaming
    // Positioned cleanly so top bevel sits at y = 18.30, 12 cm below deckTop (y = 18.42) with zero Z-fighting!
    const slabGeo = new THREE.ExtrudeGeometry(deckShapeWorld, {
        depth: 1.45,
        bevelEnabled: true,
        bevelThickness: 0.14,
        bevelSize: 0.16,
        bevelSegments: 2
    });
    slabGeo.rotateX(-Math.PI * 0.5);
    const deckSlab = new THREE.Mesh(slabGeo, mats.hullGray);
    deckSlab.position.y = 16.71;
    deckSlab.castShadow = true;
    deckSlab.receiveShadow = true;
    group.add(deckSlab);

    // Sculpted under-deck sloped sponson fairings (gallery deck & angled-deck overhang wedge — NOT boxes!)
    // Port angled-deck overhang underside sloped wedge
    const portOverShape = new THREE.Shape();
    portOverShape.moveTo(-20.2, 9.2);
    portOverShape.lineTo(-37.6, 16.65);
    portOverShape.lineTo(-20.2, 16.65);
    portOverShape.closePath();
    const portOverGeo = new THREE.ExtrudeGeometry(portOverShape, { depth: 130, bevelEnabled: false });
    const portOver = new THREE.Mesh(portOverGeo, mats.hullGray);
    portOver.position.set(0, 0, -67);
    portOver.castShadow = true;
    portOver.receiveShadow = true;
    group.add(portOver);

    // Starboard gallery deck overhang wedge (strictly below deckSlab & between elevator shafts)
    const stbdOverShape = new THREE.Shape();
    stbdOverShape.moveTo(20.2, 10.6);
    stbdOverShape.lineTo(35.8, 16.65);
    stbdOverShape.lineTo(20.2, 16.65);
    stbdOverShape.closePath();
    for (const [z0, dLen] of [[-108, 79], [-1, 14], [41, 28]])
    {
        const sGeo = new THREE.ExtrudeGeometry(stbdOverShape, { depth: dLen, bevelEnabled: false });
        const sMesh = new THREE.Mesh(sGeo, mats.hullGray);
        sMesh.position.set(0, 0, z0);
        sMesh.castShadow = true;
        sMesh.receiveShadow = true;
        group.add(sMesh);
    }

    // Stern fantail gallery & boat-bay overhang balcony (CVN-78 iconic stern openings)
    const sternDeck = new THREE.Mesh(new THREE.BoxGeometry(44, 1.2, 8.5), mats.hullGray);
    sternDeck.position.set(0, 11.4, -163.5);
    group.add(sternDeck);

    // Stern recessed boat-bay & stern gallery louvered vents
    for (const sx of [-13, 0, 13])
    {
        const bay = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 1.6), mats.louverMat);
        bay.position.set(sx, 14.0, -167.2);
        group.add(bay);
    }

    return group;
}

/**
 * Builds the 3 CVN-78 Aircraft Elevators (2 starboard fwd, 1 port aft) + Open Hangar Bay chambers
 * with corrugated blast doors, interior ceiling girders, cantilevered elevator decks, steel truss under-frames,
 * guide rails, and hydraulic pistons.
 */
function buildElevatorsAndHangars(mats)
{
    const group = new THREE.Group();
    group.name = 'ElevatorsAndHangars';

    const elevators = [
        { name: 'StbdElev1', side:  1, zCenter:   27.0, zLen: 25.0, xInner: 21.5, xOuter: 37.0 },
        { name: 'StbdElev2', side:  1, zCenter:  -15.0, zLen: 25.0, xInner: 21.5, xOuter: 37.0 },
        { name: 'PortElev3', side: -1, zCenter: -119.0, zLen: 25.0, xInner: 18.5, xOuter: 32.0 }
    ];

    for (const el of elevators)
    {
        const eg = new THREE.Group();
        const widthX = el.xOuter - el.xInner;
        const xMid = el.side * (el.xInner + widthX * 0.5);

        // Recessed Hangar Bay dark chamber + warm interior overhead glow
        const bayBox = new THREE.Mesh(new THREE.BoxGeometry(4.5, 8.4, el.zLen - 2.2), mats.hangarInterior);
        bayBox.position.set(el.side * (el.xInner - 0.8), 11.4, el.zCenter);
        eg.add(bayBox);

        // Half-open corrugated armored hangar blast doors flanking opening
        for (const dz of [-1, 1])
        {
            const door = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.0, 4.2), mats.louverMat);
            door.position.set(el.side * (el.xInner + 0.5), 11.4, el.zCenter + dz * (el.zLen * 0.5 - 2.3));
            eg.add(door);
        }

        // Steel I-beam hangar portal lintel & vertical guide columns
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, el.zLen + 1.0), mats.darkSteel);
        lintel.position.set(el.side * (el.xInner + 0.8), 15.8, el.zCenter);
        eg.add(lintel);

        // Cantilevered Elevator Platform Deck (flush cleanly below top non-skid skin)
        const plat = new THREE.Mesh(new THREE.BoxGeometry(widthX, 1.25, el.zLen), mats.darkSteel);
        plat.position.set(xMid, 17.55, el.zCenter);
        plat.castShadow = true;
        plat.receiveShadow = true;
        eg.add(plat);

        // Under-platform multi-ribbed diagonal steel truss frame (real CVN-78 elevator engineering!)
        for (let k = -2; k <= 2; k++)
        {
            const tz = el.zCenter + k * (el.zLen * 0.21);
            // Tapered triangular steel cantilever girder under elevator
            const trussShape = new THREE.Shape();
            trussShape.moveTo(0, 0);
            trussShape.lineTo(widthX - 1.2, 0);
            trussShape.lineTo(0, -6.2);
            trussShape.closePath();
            const tGeo = new THREE.ExtrudeGeometry(trussShape, { depth: 0.48, bevelEnabled: false });
            const tMesh = new THREE.Mesh(tGeo, mats.bracketSteel);
            tMesh.position.set(el.side * el.xInner, 17.0, tz - 0.24);
            if (el.side === -1) tMesh.scale.x = -1;
            tMesh.castShadow = true;
            eg.add(tMesh);
        }

        // Twin massive hydraulic guide rails & steel lifting cables
        for (const dz of [-el.zLen * 0.36, el.zLen * 0.36])
        {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 13.5, 0.9), mats.darkSteel);
            rail.position.set(el.side * (el.xInner + 0.9), 11.2, el.zCenter + dz);
            eg.add(rail);
            const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 9.5, 10), mats.boltSteel);
            piston.position.set(el.side * (el.xInner + 1.5), 11.5, el.zCenter + dz);
            eg.add(piston);
        }

        group.add(eg);
    }

    return group;
}

/**
 * Builds the 4 EMALS Catapult shuttle tracks, 4 animated hydraulic Jet Blast Deflectors (JBDs),
 * 3 tensioned AAG Arresting Gear cross-deck wires with deck sheaves, and the ICCS bubble!
 */
function buildFlightDeckEquipment(mats)
{
    const group = new THREE.Group();
    group.name = 'FlightDeckEquipment';
    const jbdPivots = [];

    const cats = [
        { z0:  66, x0:  12.2, z1: 162, x1:   9.8, jbdZ:  58.5, jbdX:  12.4 },
        { z0:  66, x0:  -2.4, z1: 162, x1:  -5.4, jbdZ:  58.5, jbdX:  -2.2 },
        { z0: -48, x0: -14.8, z1:  48, x1: -24.2, jbdZ: -55.0, jbdX: -14.1 },
        { z0: -38, x0: -26.5, z1:  56, x1: -34.2, jbdZ: -45.0, jbdX: -25.9 }
    ];

    for (const c of cats)
    {
        const dz = c.z1 - c.z0, dx = c.x1 - c.x0;
        const len = Math.hypot(dz, dx);
        const yaw = Math.atan2(dx, dz);

        // Twin stainless EMALS track cover rails
        for (const side of [-0.26, 0.26])
        {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, len), mats.boltSteel);
            rail.position.set((c.x0 + c.x1) * 0.5 + Math.cos(yaw) * side, 18.45, (c.z0 + c.z1) * 0.5 - Math.sin(yaw) * side);
            rail.rotation.y = yaw;
            group.add(rail);
        }

        // EMALS launch shuttle shoe sitting at ready position
        const shuttle = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 1.35), mats.safetyYellow);
        shuttle.position.set(c.x0 + (dx / len) * 6.0, 18.52, c.z0 + (dz / len) * 6.0);
        shuttle.rotation.y = yaw;
        group.add(shuttle);

        // Multi-panel Ribbed Jet Blast Deflector (JBD) with hydraulic struts & hinge knuckles
        const jbdRoot = new THREE.Group();
        jbdRoot.position.set(c.jbdX, 18.44, c.jbdZ);
        jbdRoot.rotation.y = yaw;

        // Recessed pit frame with bolted edge strip
        const pit = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.08, 4.4), mats.darkSteel);
        pit.position.set(0, 0.01, -2.0);
        jbdRoot.add(pit);

        // Hinged 6-panel blast shield pivot (rotates around +X to tilt up into jet exhaust!)
        const pivot = new THREE.Group();
        pivot.position.set(0, 0.06, 0.0);
        const panelW = 1.62;
        for (let pi = 0; pi < 6; pi++)
        {
            const px = (pi - 2.5) * 1.72;
            const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, 0.22, 4.1), mats.jbdSteel);
            panel.position.set(px, 0.11, -2.05);
            panel.castShadow = true;
            panel.receiveShadow = true;
            pivot.add(panel);

            // Hinge knuckle + steel pin at leading edge
            const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.45, 8), mats.boltSteel);
            knuckle.rotation.z = Math.PI * 0.5;
            knuckle.position.set(px, 0.06, 0.0);
            pivot.add(knuckle);

            // Hydraulic rear telescoping strut (visible when raised)
            const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 2.9, 8), mats.boltSteel);
            strut.position.set(px, -0.85, -2.6);
            strut.rotation.x = 0.72;
            pivot.add(strut);
        }
        jbdRoot.add(pivot);
        jbdPivots.push(pivot);
        group.add(jbdRoot);
    }

    // Pop-up ICCS (Integrated Catapult Control Station) armored observation bubble between Bow Cats 1 & 2
    const iccs = new THREE.Group();
    iccs.position.set(4.5, 18.44, 118.0);
    const iccsBase = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.65, 12), mats.darkSteel);
    iccsBase.position.y = 0.32;
    iccs.add(iccsBase);
    const iccsGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.12, 0.55, 12), mats.bridgeGlass);
    iccsGlass.position.y = 0.88;
    iccs.add(iccsGlass);
    const iccsCap = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.08, 0.16, 12), mats.hullGray);
    iccsCap.position.y = 1.22;
    iccs.add(iccsCap);
    group.add(iccs);

    // Three 3D Advanced Arresting Gear (AAG) tensioned steel cross-deck pendants + deck sheaves
    const angAftZ = -166, angAftX = -4.0;
    const angFwdZ = 66, angFwdX = -35.8;
    const angDz = angFwdZ - angAftZ, angDx = angFwdX - angAftX;
    const angLen = Math.hypot(angDz, angDx);
    const dirZ = angDz / angLen, dirX = angDx / angLen;
    const perpZ = -dirX, perpX = dirZ;
    const wireYaw = Math.atan2(perpX, perpZ);

    for (let wi = 0; wi < 3; wi++)
    {
        const d = 30 + wi * 13.5;
        const cz = angAftZ + dirZ * d;
        const cx = angAftX + dirX * d;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 25.4, 8), mats.cableWire);
        cable.rotation.x = Math.PI * 0.5;
        cable.rotation.z = -wireYaw;
        cable.position.set(cx, 18.54, cz);
        group.add(cable);

        for (const s of [-1, 1])
        {
            const sheave = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.28, 1.1), mats.safetyYellow);
            sheave.position.set(cx + perpX * s * 13.0, 18.52, cz + perpZ * s * 13.0);
            group.add(sheave);
        }
    }

    return { group, jbdPivots };
}

/**
 * Builds the full perimeter flight-deck catwalks, 3-bar safety railings, outward-angled safety nets,
 * life-raft canisters, cast-steel double bollards, AND hundreds of instanced tapered steel T-beam knee brackets
 * and 3D hex bolts around every overhang and sponson!
 */
function buildCatwalksBracketsAndBolts(mats)
{
    const group = new THREE.Group();
    group.name = 'CatwalksBracketsAndBolts';

    // Custom high-detail Tapered Steel Knee-Brace Bracket Geometry (with triangular gusset web + flanged lip + mounting pad!)
    const brkShape = new THREE.Shape();
    brkShape.moveTo(0.0, 0.0);
    brkShape.lineTo(3.2, 0.0);
    brkShape.lineTo(3.2, -0.35);
    brkShape.lineTo(0.45, -3.4);
    brkShape.lineTo(0.0, -3.4);
    brkShape.closePath();
    // Circular structural lightening cutout hole in the bracket web!
    const hole = new THREE.Path();
    hole.absarc(1.15, -1.05, 0.44, 0, Math.PI * 2, true);
    brkShape.holes.push(hole);

    const bracketGeo = new THREE.ExtrudeGeometry(brkShape, {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 1
    });
    bracketGeo.translate(0, 0, -0.12);

    // Real 3D Hex Bolt + Washer Geometry (6-sided hex head!)
    const boltGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.09, 6);

    // Life-raft white canister cradle geometry
    const raftGeo = new THREE.CylinderGeometry(0.36, 0.36, 1.55, 10);
    raftGeo.rotateZ(Math.PI * 0.5);

    const bracketMatrices = [];
    const boltMatrices = [];
    const raftMatrices = [];
    const stanchionMatrices = [];
    const dummy = new THREE.Object3D();

    const N = FLIGHT_DECK_POLY.length;
    for (let i = 0; i < N; i++)
    {
        const [z0, x0] = FLIGHT_DECK_POLY[i];
        const [z1, x1] = FLIGHT_DECK_POLY[(i + 1) % N];
        const dz = z1 - z0, dx = x1 - x0;
        const segLen = Math.hypot(dz, dx);
        if (segLen < 2.0) continue;

        // Outward normal in XZ plane (polygon is clockwise in (z,x), verify outward sign against center (0,0))
        let nx = -dz / segLen, nz = dx / segLen;
        const midX = (x0 + x1) * 0.5, midZ = (z0 + z1) * 0.5;
        if (nx * midX + nz * midZ < 0) { nx = -nx; nz = -nz; }
        const edgeYaw = Math.atan2(dx, dz);
        const outYaw = Math.atan2(-nz, nx); // rotates local +X to outward normal (nx, nz)

        // Skip safety nets directly across bow catapult launch front edge
        const isBowFront = (z0 > 165 && z1 > 165);
        const isSternBack = (z0 < -166 && z1 < -166);

        // Catwalk grated walkway shelf recessed 1.15m below flight deck edge
        if (!isBowFront)
        {
            const cw = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.22, segLen), mats.darkSteel);
            cw.position.set(midX + nx * 0.72, 17.15, midZ + nz * 0.72);
            cw.rotation.y = edgeYaw;
            group.add(cw);

            // Outer 2-bar safety net frame rails angled 15° outward
            const netOuter = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.07, segLen), mats.bracketSteel);
            netOuter.position.set(midX + nx * 1.95, 17.55, midZ + nz * 1.95);
            netOuter.rotation.y = edgeYaw;
            netOuter.rotation.z = (nx >= 0 ? 0.22 : -0.22);
            group.add(netOuter);

            // Safety handrail top & mid bar along catwalk
            for (const ry of [17.72, 18.18])
            {
                const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, segLen, 6), mats.boltSteel);
                rail.rotation.x = Math.PI * 0.5;
                rail.rotation.z = -edgeYaw;
                rail.position.set(midX + nx * 1.44, ry, midZ + nz * 1.44);
                group.add(rail);
            }
        }

        // Place vertical railing stanchions, structural steel knee brackets, 3D hex bolts, & life-raft pods
        const stepM = 4.6;
        const count = Math.max(1, Math.floor(segLen / stepM));
        for (let k = 0; k < count; k++)
        {
            const t = (k + 0.5) / count;
            const px = x0 + dx * t;
            const pz = z0 + dz * t;

            // Skip brackets directly inside open aircraft elevator shafts
            const inElev1 = (px > 20 && pz > 13 && pz < 41);
            const inElev2 = (px > 20 && pz > -29 && pz < -1);
            const inElev3 = (px < -18 && pz > -133 && pz < -105);
            if (inElev1 || inElev2 || inElev3) continue;

            // Vertical catwalk stanchion post
            if (!isBowFront)
            {
                dummy.position.set(px + nx * 1.44, 17.70, pz + nz * 1.44);
                dummy.rotation.set(0, edgeYaw, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                stanchionMatrices.push(dummy.matrix.clone());
            }

            // Heavy Tapered Steel Knee-Brace Bracket supporting the flight deck overhang!
            if (k % 2 === 0 && !isBowFront && !isSternBack)
            {
                dummy.position.set(px - nx * 2.95, 16.90, pz - nz * 2.95);
                dummy.rotation.set(0, outYaw, 0);
                dummy.scale.set(1.0, 1.0, 1.0);
                dummy.updateMatrix();
                bracketMatrices.push(dummy.matrix.clone());

                // 6 real 3D Hex Bolts securing each steel bracket flange plate!
                for (let bi = 0; bi < 6; bi++)
                {
                    const by = 16.65 - (bi % 3) * 0.95;
                    const sideOff = (bi < 3 ? -0.18 : 0.18);
                    const bx = px - nx * 2.88 + (-nz) * sideOff;
                    const bz = pz - nz * 2.88 + nx * sideOff;
                    dummy.position.set(bx, by, bz);
                    dummy.rotation.set(0, outYaw, Math.PI * 0.5);
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    boltMatrices.push(dummy.matrix.clone());
                }
            }

            // Deck-edge structural splice plate hex bolts (4 bolts per splice along coaming!)
            for (const dy of [17.18, 17.68])
            {
                for (const ds of [-0.28, 0.28])
                {
                    dummy.position.set(px + nx * 0.18 + (-nz) * ds, dy, pz + nz * 0.18 + nx * ds);
                    dummy.rotation.set(0, outYaw, Math.PI * 0.5);
                    dummy.scale.set(1, 1, 1);
                    dummy.updateMatrix();
                    boltMatrices.push(dummy.matrix.clone());
                }
            }

            // White cylindrical Mk 7 inflatable life-raft canisters along catwalks
            if (k % 4 === 1 && !isBowFront && !isSternBack)
            {
                dummy.position.set(px + nx * 1.12, 17.55, pz + nz * 1.12);
                dummy.rotation.set(0, edgeYaw + Math.PI * 0.5, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                raftMatrices.push(dummy.matrix.clone());
            }
        }
    }

    // Cast-steel double mooring bollards/bitts bolted along deck & sponsor edges
    const bollardCoords = [
        [154, 18.5], [122, 24.5], [88, 28.5], [-148, 27.5],
        [154, -16.5], [116, -21.5], [-148, -24.5]
    ];
    for (const [bz, bx] of bollardCoords)
    {
        const bg = new THREE.Group();
        bg.position.set(bx, 18.42, bz);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 2.2), mats.darkSteel);
        plate.position.y = 0.07;
        bg.add(plate);
        for (const pz of [-0.55, 0.55])
        {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.85, 10), mats.darkSteel);
            post.position.set(0, 0.50, pz);
            bg.add(post);
            const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.14, 10), mats.darkSteel);
            cap.position.set(0, 0.94, pz);
            bg.add(cap);
        }
        // 8 anchor bolts around bollard baseplate
        for (const ax of [-0.55, 0.55])
        {
            for (const az of [-0.90, -0.30, 0.30, 0.90])
            {
                dummy.position.set(bx + ax, 18.58, bz + az);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(0.85, 0.85, 0.85);
                dummy.updateMatrix();
                boltMatrices.push(dummy.matrix.clone());
            }
        }
        group.add(bg);
    }

    // Commit InstancedMeshes for blazing-fast GPU rendering of thousands of real brackets & hex bolts!
    const makeInst = (geo, mat, matrices, castShadow = false) =>
    {
        if (matrices.length === 0) return null;
        const im = new THREE.InstancedMesh(geo, mat, matrices.length);
        for (let i = 0; i < matrices.length; i++) im.setMatrixAt(i, matrices[i]);
        im.instanceMatrix.needsUpdate = true;
        im.castShadow = castShadow;
        im.receiveShadow = true;
        group.add(im);
        return im;
    };

    const stGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.05, 6);
    makeInst(bracketGeo, mats.bracketSteel, bracketMatrices, true);
    makeInst(boltGeo, mats.boltSteel, boltMatrices, false);
    makeInst(raftGeo, mats.radomeWhite, raftMatrices, false);
    makeInst(stGeo, mats.darkSteel, stanchionMatrices, false);

    return {
        group,
        counts: {
            brackets: bracketMatrices.length,
            bolts: boltMatrices.length,
            stanchions: stanchionMatrices.length,
            rafts: raftMatrices.length
        }
    };
}

/**
 * Builds the entire CVN-78 Hull, Underwater Propulsion, Empty Flight Deck, Elevators, Catapults,
 * JBDs, Arresting Gear, Catwalks, Brackets & Bolts!
 */
export function buildCarrierHullAssembly(mats)
{
    const root = new THREE.Group();
    root.name = 'CVN78_HullAssembly';

    const hull = buildLoftedMonohull(mats);
    const { group: propGrp, propellers } = buildUnderwaterPropulsion(mats);
    const deckAndSponsons = buildFlightDeckAndSponsons(mats);
    const elevators = buildElevatorsAndHangars(mats);
    const { group: equipGrp, jbdPivots } = buildFlightDeckEquipment(mats);
    const { group: catwalkGrp, counts } = buildCatwalksBracketsAndBolts(mats);

    root.add(hull, propGrp, deckAndSponsons, elevators, equipGrp, catwalkGrp);

    return {
        group: root,
        propellers,
        jbdPivots,
        counts
    };
}
