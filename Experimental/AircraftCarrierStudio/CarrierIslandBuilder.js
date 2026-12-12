/*==========================================================================================================================================
                                                    CARRIERISLANDBUILDER.JS
==========================================================================================================================================*/
// Ultra-detailed museum-grade USS Gerald R. Ford (CVN-78) aft-set Stealth Island Watchtower:
//   - Asymmetric multi-deck naval architecture modeled directly from real CVN-78 close-up photography
//   - Pedestal base with Golden Aviator Wings & Crossed Anchors crest, illuminated "78", "BEWARE OF JET BLAST" sign,
//     dogged watertight doors, hooded scuttles, vertical cable conduits, fire stations, caged ladders, & HVAC louvers
//   - Cantilevered 11°-sloped AN/SPY-4 VSR housing + upper AN/SPY-3 MFR tower with 6 flush-mounted bolted phased arrays
//   - 5 stacked watchtower decks (Flight Deck Control, Vulture's Row/Flag Bridge, panoramic wrap-around Nav Bridge with
//     cantilevered alidade wings, Pri-Fly Watchtower, & Roof Parapet) with semi-transparent tinted armored glazing,
//     VISIBLE glowing interior radar/MFD consoles, windshield wipers, exterior naval stairways, Big-Eyes binoculars,
//     signal searchlights, lifebuoy rings, and 22-lamp double-row NVG green + warm floodlight banks
//   - 7 flared goblet SATCOM radomes + twin aft cantilevered AN/SPN-46 parabolic dish sponsons + AN/SLQ-32 EW pods
//   - Sculpted octagonal stealth mast, 2 radial-ribbed circular maintenance collars, 22m lower trussed yardarm with
//     diagonal brace strut & 2 rotating X-band scanners, umbrella-ribbed hexagonal crown platform, 18.4m upper yardarm,
//     4-leg cross-braced steel lattice TACAN spire, wire halyards, & animated rippling U.S. Navy Ensign + signal flags
//   - Perimeter self-defense sponsons (3x Mk 15 Phalanx CIWS, 2x Mk 49 RAM, 2x Mk 29 ESSM) & port IFLOLS

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

/**
 * Builds a chamfered tapered stealth bulkhead frustum (bottom width/depth -> top width/depth, chamfered corners).
 * Authentic naval tumblehome architecture (~10-12 deg inward slope on CVN-78 island).
 */
function createStealthFrustumGeo(wBot, dBot, wTop, dTop, height, chamfer = 0.85)
{
    const makeRing = (w, d, y, ch) =>
    {
        const hw = w * 0.5, hd = d * 0.5;
        const c = Math.min(ch, hw * 0.65, hd * 0.65);
        return [
            [-hw + c, y, -hd],
            [ hw - c, y, -hd],
            [ hw,     y, -hd + c],
            [ hw,     y,  hd - c],
            [ hw - c, y,  hd],
            [-hw + c, y,  hd],
            [-hw,     y,  hd - c],
            [-hw,     y, -hd + c]
        ];
    };

    const bot = makeRing(wBot, dBot, 0, chamfer);
    const top = makeRing(wTop, dTop, height, chamfer * 0.85);
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i < 8; i++)
    {
        const j = (i + 1) % 8;
        const b0 = bot[i], b1 = bot[j], t1 = top[j], t0 = top[i];
        const segW = Math.hypot(b1[0] - b0[0], b1[2] - b0[2]);
        const base = positions.length / 3;
        positions.push(...b0, ...b1, ...t1, ...t0);
        uvs.push(0, 0, segW / 12, 0, segW / 12, height / 12, 0, height / 12);
        indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }

    const addCap = (ring, yVal, flip) =>
    {
        const centerIdx = positions.length / 3;
        positions.push(0, yVal, 0);
        uvs.push(0.5, 0.5);
        for (let i = 0; i < 8; i++)
        {
            positions.push(ring[i][0], ring[i][1], ring[i][2]);
            uvs.push(0.5 + ring[i][0] / 20, 0.5 + ring[i][2] / 20);
        }
        for (let i = 0; i < 8; i++)
        {
            const a = centerIdx + 1 + i;
            const b = centerIdx + 1 + ((i + 1) % 8);
            if (flip) indices.push(centerIdx, b, a);
            else indices.push(centerIdx, a, b);
        }
    };
    addCap(top, height, true);
    addCap(bot, 0, false);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    geo.userData.frustumSpec = { bot, top, height };
    return geo;
}

/**
 * Mounts a bolted phased-array radar panel assembly 100% FLUSH & PROUD on a specific sloped facet of a stealth frustum!
 * Facet indices: 1 = Aft-Starboard 45° chamfer, 3 = Forward-Starboard 45° chamfer, 5 = Forward-Port 45° chamfer.
 */
function mountPanelOnStealthFacet(panel, frustumMesh, facetIdx, outwardOffset = 0.06, verticalBias = 0)
{
    const { bot, top } = frustumMesh.geometry.userData.frustumSpec;
    const j = (facetIdx + 1) % 8;
    const b0 = new THREE.Vector3(...bot[facetIdx]);
    const b1 = new THREE.Vector3(...bot[j]);
    const t0 = new THREE.Vector3(...top[facetIdx]);
    const t1 = new THREE.Vector3(...top[j]);

    const center = new THREE.Vector3().add(b0).add(b1).add(t0).add(t1).multiplyScalar(0.25);
    const right = new THREE.Vector3().subVectors(b1, b0).normalize();
    const upSlope = new THREE.Vector3().subVectors(
        new THREE.Vector3().addVectors(t0, t1).multiplyScalar(0.5),
        new THREE.Vector3().addVectors(b0, b1).multiplyScalar(0.5)
    ).normalize();

    const normal = new THREE.Vector3().crossVectors(right, upSlope).normalize();
    if (normal.dot(new THREE.Vector3(center.x, 0, center.z)) < 0)
    {
        normal.negate();
        right.negate();
    }
    const orthoUp = new THREE.Vector3().crossVectors(normal, right).normalize();
    const basis = new THREE.Matrix4().makeBasis(right, orthoUp, normal);
    panel.quaternion.setFromRotationMatrix(basis);
    panel.position
        .copy(frustumMesh.position)
        .add(center)
        .addScaledVector(orthoUp, verticalBias)
        .addScaledVector(normal, outwardOffset);
}

/**
 * Creates a tapered structural steel knee-brace gusset bracket WITH a circular lightening hole!
 */
function createGussetBracketGeo(reachX, dropY, thickness = 0.16)
{
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(reachX, 0);
    s.lineTo(reachX, -0.18);
    s.lineTo(0.18, -dropY);
    s.lineTo(0, -dropY);
    s.closePath();

    const rHole = Math.min(reachX, dropY) * 0.19;
    if (rHole > 0.12)
    {
        const hole = new THREE.Path();
        hole.absarc(reachX * 0.34, -dropY * 0.34, rHole, 0, Math.PI * 2, true);
        s.holes.push(hole);
    }

    const geo = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
    geo.translate(0, 0, -thickness * 0.5);
    return geo;
}

/**
 * Adds a 3-bar tubular naval safety railing + toe-kick plate + vertical stanchions along any 2D segment.
 */
function addNavalRailSegment(parent, x0, z0, x1, z1, baseY, mats, railHeight = 1.08)
{
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.15) return;
    const yaw = Math.atan2(x1 - x0, z1 - z0);
    const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;

    // Bottom toe-kick steel lip
    const kick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, len), mats.darkSteel);
    kick.rotation.y = yaw;
    kick.position.set(mx, baseY + 0.06, mz);
    parent.add(kick);

    // 3 horizontal rails
    for (const frac of [0.36, 0.68, 1.0])
    {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, len, 6), mats.boltSteel);
        bar.rotation.x = Math.PI * 0.5;
        bar.rotation.z = -yaw;
        bar.position.set(mx, baseY + railHeight * frac, mz);
        parent.add(bar);
    }

    // Vertical stanchion posts
    const nPost = Math.max(2, Math.round(len / 1.55));
    for (let k = 0; k <= nPost; k++)
    {
        const t = k / nPost;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.032, railHeight, 6), mats.darkSteel);
        post.position.set(x0 + (x1 - x0) * t, baseY + railHeight * 0.5, z0 + (z1 - z0) * t);
        parent.add(post);
    }
}

/**
 * Adds a circular safety railing around a round mast maintenance platform.
 */
function addCircularRail(parent, radius, baseY, mats, railHeight = 1.05, segs = 16)
{
    for (let i = 0; i < segs; i++)
    {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        addNavalRailSegment(
            parent,
            Math.cos(a0) * radius, Math.sin(a0) * radius,
            Math.cos(a1) * radius, Math.sin(a1) * radius,
            baseY, mats, railHeight
        );
    }
}

/**
 * Builds an iconic CVN-78 Goblet / Flared-Cylinder SATCOM Radome with bolted flange collar & equatorial seam ring.
 */
function createGobletRadome(radius, totalH, mats, boltOwnerList)
{
    const g = new THREE.Group();
    const baseH = totalH * 0.52;

    // Bolted steel mounting collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.72, radius * 0.80, 0.28, 16), mats.darkSteel);
    collar.position.y = 0.14;
    g.add(collar);

    const flange = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.88, radius * 0.88, 0.08, 16), mats.bracketSteel);
    flange.position.y = 0.04;
    g.add(flange);

    // Flared goblet conical stem
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.66, baseH, 22), mats.radomeIvory);
    stem.position.y = 0.26 + baseH * 0.5;
    stem.castShadow = true;
    g.add(stem);

    // Hemispherical top dome
    const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.54), mats.radomeIvory);
    dome.position.y = 0.26 + baseH;
    dome.castShadow = true;
    g.add(dome);

    // Equatorial bolted seam ring + top lightning cap
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.99, 0.055, 6, 22), mats.bracketSteel);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.26 + baseH;
    g.add(ring);

    // Local bolt positions around mounting flange
    const boltOffsets = [];
    for (let i = 0; i < 10; i++)
    {
        const a = (i / 10) * Math.PI * 2;
        boltOffsets.push([Math.cos(a) * radius * 0.80, 0.10, Math.sin(a) * radius * 0.80]);
    }
    g.userData.verticalBolts = boltOffsets;
    if (boltOwnerList) boltOwnerList.push(g);

    return g;
}

/**
 * Builds a recessed 3D AESA Phased-Array Radar Panel (AN/SPY-4 or AN/SPY-3) with crisp double-stepped
 * white/gray composite perimeter bezel (exact match to real CVN-78 photography!) and 3D hex bolts all around!
 */
function createRadarPanelAssembly(w, h, faceMat, mats, useWhiteTrim = false)
{
    const g = new THREE.Group();
    const frameThick = 0.34;
    const outerMat = useWhiteTrim ? (mats.whiteBezel || mats.radomeWhite) : mats.bracketSteel;

    // Outer raised chamfered steel collar housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.66, h + 0.66, frameThick), mats.bracketSteel);
    housing.castShadow = true;
    g.add(housing);

    // Crisp light-gray / off-white inner composite bezel frame (signature CVN-78 SPY-3 / SPY-4 look!)
    const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.44, h + 0.44, 0.12), outerMat);
    trim.position.z = frameThick * 0.5 + 0.01;
    g.add(trim);

    // Recessed phased-array dielectric tile face
    const face = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.14), faceMat);
    face.position.z = frameThick * 0.5 + 0.04;
    g.add(face);

    // 4 mitered dark steel clamping strips
    for (const sy of [-1, 1])
    {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.70, 0.14, 0.14), mats.darkSteel);
        bar.position.set(0, sy * (h * 0.5 + 0.27), frameThick * 0.5 + 0.04);
        g.add(bar);
    }
    for (const sx of [-1, 1])
    {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.14, h + 0.70, 0.14), mats.darkSteel);
        bar.position.set(sx * (w * 0.5 + 0.27), 0, frameThick * 0.5 + 0.04);
        g.add(bar);
    }

    // 3D Hex bolt ring around radar bezel
    const boltOffsets = [];
    const nEdge = 7;
    for (let i = 0; i <= nEdge; i++)
    {
        const u = -0.5 + i / nEdge;
        boltOffsets.push([u * (w + 0.48),  (h * 0.5 + 0.27), frameThick * 0.5 + 0.12]);
        boltOffsets.push([u * (w + 0.48), -(h * 0.5 + 0.27), frameThick * 0.5 + 0.12]);
    }
    for (let i = 1; i < nEdge; i++)
    {
        const u = -0.5 + i / nEdge;
        boltOffsets.push([ (w * 0.5 + 0.27), u * (h + 0.48), frameThick * 0.5 + 0.12]);
        boltOffsets.push([-(w * 0.5 + 0.27), u * (h + 0.48), frameThick * 0.5 + 0.12]);
    }
    g.userData.boltOffsets = boltOffsets;
    return g;
}

/**
 * Builds a naval 25x150 "Big Eyes" Tripod Observation Binocular Stand for bridge wings / Vulture's Row.
 */
function createBigEyesBinoculars(mats)
{
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.05, 8), mats.darkSteel);
    ped.position.y = 0.52;
    g.add(ped);
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.16), mats.bracketSteel);
    yoke.position.y = 1.12;
    g.add(yoke);
    for (const sx of [-0.09, 0.09])
    {
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.58, 8), mats.islandGray);
        tube.rotation.x = Math.PI * 0.5;
        tube.position.set(sx, 1.24, 0.14);
        g.add(tube);
    }
    return g;
}

/**
 * Builds a 12-inch Naval Carbon-Arc Signal Searchlight on a gimbaled bridge-wing pedestal.
 */
function createSignalSearchlight(mats)
{
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.95, 8), mats.darkSteel);
    ped.position.y = 0.48;
    g.add(ped);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.42, 12), mats.islandGray);
    drum.rotation.x = Math.PI * 0.5;
    drum.position.set(0, 1.14, 0.04);
    g.add(drum);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.20, 12), mats.floodLightWarm);
    lens.position.set(0, 1.14, 0.26);
    g.add(lens);
    return g;
}

/**
 * Builds a realistic inclined exterior Naval Steel Stairway (accommodation ladder) with stringers, treads, & handrails!
 */
function createNavalStairway(riseY, runZ, width, mats)
{
    const g = new THREE.Group();
    const len = Math.hypot(riseY, runZ);
    const slope = Math.atan2(riseY, runZ);
    // Twin side steel channel stringers
    for (const sx of [-width * 0.5, width * 0.5])
    {
        const str = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.20, len), mats.darkSteel);
        str.position.set(sx, riseY * 0.5, runZ * 0.5);
        str.rotation.x = -slope;
        g.add(str);
        // Parallel upper tubular handrail
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 6), mats.boltSteel);
        rail.position.set(sx, riseY * 0.5 + 0.92, runZ * 0.5);
        rail.rotation.x = Math.PI * 0.5 - slope;
        g.add(rail);
        for (const f of [0.1, 0.5, 0.9])
        {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.92, 6), mats.darkSteel);
            post.position.set(sx, riseY * f + 0.46, runZ * f);
            g.add(post);
        }
    }
    // Individual horizontal non-skid step treads
    const steps = Math.max(5, Math.round(riseY / 0.28));
    for (let i = 1; i < steps; i++)
    {
        const f = i / steps;
        const tread = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.045, 0.26), mats.bracketSteel);
        tread.position.set(0, riseY * f, runZ * f);
        g.add(tread);
    }
    return g;
}

/**
 * Builds a museum-grade cantilevered wrap-around reverse-raked glazed watchtower bridge deck
 * (Flight Deck Control / Flag Bridge / Navigation Bridge / Pri-Fly) with:
 *   - Semi-transparent tinted armored glazing + VISIBLE lit interior bridge decks & glowing tactical MFD consoles!
 *   - Reverse-raked heavy steel mullions + individual pantograph windshield wiper arms!
 *   - Anti-glare roof visor eyebrow + rain-drip lip + recessed soffit lighting
 *   - Tapered steel knee-brace gusset brackets (with circular lightening holes!) underneath catwalk wings
 *   - 3-bar safety railings, toe-kick plates, lifebuoy rings, Big-Eyes binoculars, & signal searchlights!
 */
function createGlazedBridgeTier(w, d, h, mats, options = {})
{
    const g = new THREE.Group();
    const walkPad = options.walkPad ?? 1.45;
    const wingOutX = options.wingOutX ?? 0; // Extra cantilevered bridge-wing observation pods on port/stbd!
    const hasInterior = options.hasInterior !== false;
    const hasWipers = options.hasWipers !== false;

    const deckW = w + walkPad * 2;
    const deckD = d + walkPad * 2;

    // Exterior catwalk deck slab with chamfered corners
    const deckSlab = new THREE.Mesh(
        createStealthFrustumGeo(deckW, deckD, deckW, deckD, 0.34, 0.95),
        mats.darkSteel
    );
    deckSlab.castShadow = true;
    deckSlab.receiveShadow = true;
    g.add(deckSlab);

    // Underside structural steel deck beams + gusseted knee-brace brackets (with lightening holes!)
    const brkGeo = createGussetBracketGeo(walkPad + 0.35, 1.38, 0.15);
    for (let z = -d * 0.42; z <= d * 0.42; z += 2.2)
    {
        for (const side of [-1, 1])
        {
            const b = new THREE.Mesh(brkGeo, mats.bracketSteel);
            b.position.set(side * (w * 0.5 - 0.22), 0, z);
            if (side === -1) b.rotation.y = Math.PI;
            g.add(b);
        }
    }
    for (let x = -w * 0.38; x <= w * 0.38; x += 2.2)
    {
        for (const sz of [-1, 1])
        {
            const b = new THREE.Mesh(brkGeo, mats.bracketSteel);
            b.position.set(x, 0, sz * (d * 0.5 - 0.22));
            b.rotation.y = sz > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
            g.add(b);
        }
    }

    // Optional cantilevered bridge-wing observation pods (Port & Starboard Alidade wings on Nav Bridge!)
    if (wingOutX > 0.2)
    {
        const wingBrkGeo = createGussetBracketGeo(wingOutX + 0.4, 1.85, 0.18);
        for (const side of [-1, 1])
        {
            const wingZ = d * 0.22;
            const wingPlat = new THREE.Mesh(new THREE.BoxGeometry(wingOutX, 0.32, 4.4), mats.darkSteel);
            wingPlat.position.set(side * (deckW * 0.5 + wingOutX * 0.5 - 0.1), 0.17, wingZ);
            wingPlat.castShadow = true;
            g.add(wingPlat);

            // Twin heavy gusset brackets under bridge wing
            for (const dz of [-1.5, 1.5])
            {
                const wb = new THREE.Mesh(wingBrkGeo, mats.bracketSteel);
                wb.position.set(side * (deckW * 0.5 - 0.15), 0.02, wingZ + dz);
                if (side === -1) wb.rotation.y = Math.PI;
                g.add(wb);
            }

            // Perimeter safety rail around bridge wing
            const xIn = side * (deckW * 0.5 - 0.05);
            const xOut = side * (deckW * 0.5 + wingOutX - 0.15);
            addNavalRailSegment(g, xIn, wingZ - 2.15, xOut, wingZ - 2.15, 0.32, mats);
            addNavalRailSegment(g, xOut, wingZ - 2.15, xOut, wingZ + 2.15, 0.32, mats);
            addNavalRailSegment(g, xOut, wingZ + 2.15, xIn, wingZ + 2.15, 0.32, mats);

            // Bridge wing equipment: Gyro Pelorus / Big-Eyes Binoculars + Signal Searchlight + Red/Green Nav Light!
            const bino = createBigEyesBinoculars(mats);
            bino.position.set(xOut - side * 0.55, 0.32, wingZ + 0.85);
            bino.rotation.y = side > 0 ? Math.PI * 0.35 : -Math.PI * 0.35;
            g.add(bino);

            const sl = createSignalSearchlight(mats);
            sl.position.set(xOut - side * 0.65, 0.32, wingZ - 0.95);
            sl.rotation.y = side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
            g.add(sl);

            // Port (Red) / Starboard (Green) Marine Navigation Sidelight Box
            const navBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.36), mats.darkSteel);
            navBox.position.set(xOut, 1.15, wingZ + 1.85);
            g.add(navBox);
            const navLens = new THREE.Mesh(
                new THREE.SphereGeometry(0.11, 8, 8),
                side > 0 ? mats.navLightGreen : mats.navLightRed
            );
            navLens.position.set(xOut + side * 0.14, 1.15, wingZ + 1.92);
            g.add(navLens);
        }
    }

    // Lower solid armored sill wall
    const sillH = h * 0.34;
    const sill = new THREE.Mesh(createStealthFrustumGeo(w, d, w + 0.12, d + 0.12, sillH, 0.75), mats.islandGray);
    sill.position.y = 0.34;
    sill.castShadow = true;
    g.add(sill);

    // Recessed DETAILED INTERIOR BRIDGE ROOM visible through the semi-transparent tinted armored glazing!
    const winH = h * 0.52;
    if (hasInterior)
    {
        const intY = 0.34 + sillH;
        // Dark interior bulkhead core (recessed 1.25m behind glass so windows have real architectural depth!)
        const coreW = Math.max(2.4, w - 2.6);
        const coreD = Math.max(2.4, d - 2.6);
        const intWallMat = mats.bridgeInteriorWall || mats.darkSteel;
        const core = new THREE.Mesh(new THREE.BoxGeometry(coreW, winH * 0.96, coreD), intWallMat);
        core.position.y = intY + winH * 0.48;
        g.add(core);

        // Glowing tactical console / MFD display desks wrapped right inside the windows!
        const consoleMat = mats.bridgeConsoleGlow || mats.navLightGreen;
        const deskH = winH * 0.42;
        const deskFront = new THREE.Mesh(new THREE.BoxGeometry(w - 1.35, deskH, 0.55), mats.darkSteel);
        deskFront.position.set(0, intY + deskH * 0.5, d * 0.5 - 0.85);
        g.add(deskFront);
        const screenFront = new THREE.Mesh(new THREE.PlaneGeometry(w - 1.65, deskH * 0.62), consoleMat);
        screenFront.position.set(0, intY + deskH * 0.95, d * 0.5 - 0.85);
        screenFront.rotation.x = -0.58;
        g.add(screenFront);

        // Port flight-deck overlooking Pri-Fly / Air Boss console desk!
        const deskPort = new THREE.Mesh(new THREE.BoxGeometry(0.55, deskH, d - 1.55), mats.darkSteel);
        deskPort.position.set(-w * 0.5 + 0.85, intY + deskH * 0.5, 0);
        g.add(deskPort);
        const screenPort = new THREE.Mesh(new THREE.PlaneGeometry(d - 1.85, deskH * 0.62), consoleMat);
        screenPort.position.set(-w * 0.5 + 0.85, intY + deskH * 0.95, 0);
        screenPort.rotation.order = 'YXZ';
        screenPort.rotation.y = -Math.PI * 0.5;
        screenPort.rotation.x = -0.58;
        g.add(screenPort);

        // Bridge Captain / Air Boss leather high-back chairs (subtle silhouettes visible inside!)
        for (const [cx, cz] of [[-w * 0.28, d * 0.22], [w * 0.22, d * 0.24], [-w * 0.30, -d * 0.14]])
        {
            const chair = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.92, 0.50), mats.darkSteel);
            chair.position.set(cx, intY + 0.52, cz);
            g.add(chair);
        }
    }

    // Reverse-raked (outward-leaning anti-glare!) semi-transparent reflective armored glass band
    const winBotW = w - 0.16, winBotD = d - 0.16;
    const winTopW = w + 0.52, winTopD = d + 0.52;
    const glass = new THREE.Mesh(createStealthFrustumGeo(winBotW, winBotD, winTopW, winTopD, winH, 0.72), mats.bridgeGlass);
    glass.position.y = 0.34 + sillH;
    g.add(glass);

    // Heavy reverse-raked vertical steel window mullions + horizontal transom bar + pantograph windshield wipers!
    const mullH = Math.hypot(winH, 0.34);
    const mullRake = Math.atan2(0.34, winH);
    const mullGeo = new THREE.BoxGeometry(0.14, mullH, 0.18);
    const wiperGeo = new THREE.BoxGeometry(0.032, winH * 0.54, 0.04);

    // Forward & aft panes
    const nFront = Math.max(5, Math.round(w / 1.05));
    for (let i = 0; i <= nFront; i++)
    {
        const mx = -w * 0.43 + (i / nFront) * (w * 0.86);
        for (const sz of [-1, 1])
        {
            const m = new THREE.Mesh(mullGeo, mats.darkSteel);
            m.position.set(mx, 0.34 + sillH + winH * 0.5, sz * (d * 0.5 + 0.09));
            m.rotation.x = sz * mullRake;
            g.add(m);
        }
        // Individual windshield wipers centered on forward panes!
        if (hasWipers && i < nFront && i % 2 === 0)
        {
            const wx = mx + (w * 0.86) / (nFront * 2);
            const wip = new THREE.Mesh(wiperGeo, mats.darkSteel);
            wip.position.set(wx, 0.34 + sillH + winH * 0.62, d * 0.5 + 0.22);
            wip.rotation.x = mullRake;
            wip.rotation.z = 0.14;
            g.add(wip);
        }
    }

    // Port & starboard panes
    const nSide = Math.max(5, Math.round(d / 1.15));
    for (let i = 0; i <= nSide; i++)
    {
        const mz = -d * 0.43 + (i / nSide) * (d * 0.86);
        for (const sx of [-1, 1])
        {
            const m = new THREE.Mesh(mullGeo, mats.darkSteel);
            m.position.set(sx * (w * 0.5 + 0.09), 0.34 + sillH + winH * 0.5, mz);
            m.rotation.z = -sx * mullRake;
            g.add(m);
        }
        if (hasWipers && i < nSide && i % 2 === 1)
        {
            const wz = mz + (d * 0.86) / (nSide * 2);
            const wip = new THREE.Mesh(wiperGeo, mats.darkSteel);
            wip.position.set(-w * 0.5 - 0.22, 0.34 + sillH + winH * 0.62, wz);
            wip.rotation.z = mullRake;
            wip.rotation.x = -0.14;
            g.add(wip);
        }
    }

    // Overhanging anti-glare armored roof visor eyebrow + drip lip
    const roofY = 0.34 + sillH + winH;
    const roof = new THREE.Mesh(
        createStealthFrustumGeo(winTopW + 0.38, winTopD + 0.38, winTopW + 0.64, winTopD + 0.64, h * 0.16, 0.78),
        mats.islandGray
    );
    roof.position.y = roofY;
    roof.castShadow = true;
    g.add(roof);

    // 3-Bar perimeter tubular safety railing + stanchions along main exterior catwalk
    const hrw = (deckW - 0.16) * 0.5;
    const hrd = (deckD - 0.16) * 0.5;
    addNavalRailSegment(g, -hrw, -hrd,  hrw, -hrd, 0.34, mats);
    addNavalRailSegment(g,  hrw, -hrd,  hrw,  hrd, 0.34, mats);
    addNavalRailSegment(g,  hrw,  hrd, -hrw,  hrd, 0.34, mats);
    addNavalRailSegment(g, -hrw,  hrd, -hrw, -hrd, 0.34, mats);

    // Orange naval lifebuoy ring mounted on port railing
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16), mats.hazardRed);
    buoy.rotation.y = Math.PI * 0.5;
    buoy.position.set(-hrw - 0.08, 0.96, d * 0.25);
    g.add(buoy);

    return g;
}

/**
 * Builds an AN/SLQ-32(V)6 SEWIP faceted Electronic Warfare wedge sensor pod mounted on watchtower flanks.
 */
function createSlq32Pod(mats)
{
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.22, 2.85), mats.darkSteel);
    g.add(deck);
    const body = new THREE.Mesh(createStealthFrustumGeo(1.45, 2.35, 1.10, 1.95, 1.35, 0.35), mats.islandGray);
    body.position.y = 0.11;
    body.castShadow = true;
    g.add(body);
    // Dark dielectric EW array window strip
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.55), mats.darkSteel);
    strip.position.set(-0.68, 0.78, 0);
    g.add(strip);
    // Underside brace struts
    for (const dz of [-0.95, 0.95])
    {
        const st = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.18, 0.18), mats.bracketSteel);
        st.position.set(0.55, -0.68, dz);
        st.rotation.z = -0.62;
        g.add(st);
    }
    return g;
}

/**
 * Builds a Mk 15 Phalanx CIWS (Close-In Weapon System) — iconic white cylindrical R2-D2 radome,
 * 6-barrel 20mm Vulcan rotary cannon, ammo drum, elevation yoke, and bolted steel pedestal.
 */
function createPhalanxCIWS(mats)
{
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.15, 12), mats.darkSteel);
    ped.position.y = 0.58;
    g.add(ped);

    const barbette = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.55, 14), mats.islandGray);
    barbette.position.y = 1.40;
    g.add(barbette);

    const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.95, 1.10), mats.islandGray);
    yoke.position.y = 2.05;
    g.add(yoke);

    const radCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.56, 1.75, 16), mats.radomeWhite);
    radCyl.position.set(0, 3.35, -0.08);
    radCyl.castShadow = true;
    g.add(radCyl);
    const radCap = new THREE.Mesh(new THREE.SphereGeometry(0.54, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.radomeWhite);
    radCap.position.set(0, 4.22, -0.08);
    g.add(radCap);

    const gunGrp = new THREE.Group();
    gunGrp.position.set(0, 2.25, 0.45);
    gunGrp.rotation.x = -0.28;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.95, 12), mats.darkSteel);
    drum.rotation.x = Math.PI * 0.5;
    drum.position.set(0, -0.35, 0.10);
    gunGrp.add(drum);
    for (let b = 0; b < 6; b++)
    {
        const ang = (b / 6) * Math.PI * 2;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.15, 6), mats.darkSteel);
        barrel.rotation.x = Math.PI * 0.5;
        barrel.position.set(Math.cos(ang) * 0.11, Math.sin(ang) * 0.11, 1.05);
        gunGrp.add(barrel);
    }
    const clampRing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.18, 12), mats.boltSteel);
    clampRing.rotation.x = Math.PI * 0.5;
    clampRing.position.set(0, 0, 1.75);
    gunGrp.add(clampRing);
    g.add(gunGrp);

    return g;
}

/**
 * Builds a Mk 49 RIM-116 RAM 21-Cell Rolling Airframe Missile Launcher with individual missile tubes.
 */
function createRamLauncher(mats)
{
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.10, 1.35, 12), mats.darkSteel);
    ped.position.y = 0.68;
    g.add(ped);

    const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.15, 1.2), mats.islandGray);
    yoke.position.y = 1.75;
    g.add(yoke);

    const pod = new THREE.Group();
    pod.position.set(0, 2.55, 0.15);
    pod.rotation.x = -0.38;
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.55, 3.25), mats.islandGray);
    box.castShadow = true;
    pod.add(box);
    for (let r = -1; r <= 1; r++)
    {
        for (let c = -3; c <= 3; c++)
        {
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 8), mats.darkSteel);
            tube.rotation.x = Math.PI * 0.5;
            tube.position.set(c * 0.27, r * 0.36, 1.64);
            pod.add(tube);
        }
    }
    g.add(pod);
    return g;
}

/**
 * Builds a Mk 29 RIM-162 ESSM 8-Cell Box Launcher with individual hinged blast doors.
 */
function createEssmLauncher(mats)
{
    const g = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 1.45, 12), mats.darkSteel);
    ped.position.y = 0.72;
    g.add(ped);

    const boxGrp = new THREE.Group();
    boxGrp.position.set(0, 2.65, 0);
    boxGrp.rotation.x = -0.32;
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.1, 4.1), mats.islandGray);
    mainBox.castShadow = true;
    boxGrp.add(mainBox);

    for (const r of [-0.48, 0.48])
    {
        for (let c = -1.5; c <= 1.5; c += 1.0)
        {
            const door = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.14), mats.darkSteel);
            door.position.set(c * 0.80, r, 2.08);
            boxGrp.add(door);
        }
    }
    g.add(boxGrp);
    return g;
}

/**
 * Builds the entire ultra-detailed CVN-78 Island Watchtower + Dual Band Radar + 5 Stacked Watchtower Decks +
 * Mast/Crown/Lattice TACAN/Rigging/Ensign + Perimeter Self-Defense Weapons Sponsons & IFLOLS!
 */
export function buildCarrierIslandAndWeapons(mats)
{
    const root = new THREE.Group();
    root.name = 'CVN78_IslandAndWeapons';

    const rotatingRadars = [];
    const flagMeshes = [];
    const verticalBoltOwners = [];

    const island = new THREE.Group();
    island.name = 'CVN78_WatchtowerIsland';
    // Exact CVN-78 aft-set island position: far aft & tight to starboard flight deck edge!
    island.position.set(29.8, 18.42, -74.0);

    // =========================================================================
    // 1. PEDESTAL BASE (Levels 01–03, y = 0 .. 9.6 m above flight deck)
    // =========================================================================
    const ped = new THREE.Mesh(createStealthFrustumGeo(11.8, 23.4, 11.4, 22.8, 9.6, 1.05), mats.islandGray);
    ped.castShadow = true;
    ped.receiveShadow = true;
    island.add(ped);

    // Iconic Illuminated Hull Number "78" on Port (flight-deck facing) pedestal wall
    const signPort = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), mats.island78Plate);
    signPort.position.set(-5.84, 4.75, 1.2);
    signPort.rotation.y = -Math.PI * 0.5;
    island.add(signPort);

    // Authentic Yellow Warning Placard: "BEWARE OF JET BLAST / PROPELLERS AND ROTORS" aft of "78" on port wall!
    if (mats.jetBlastSign)
    {
        const jbSign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.65), mats.jetBlastSign);
        jbSign.position.set(-5.83, 6.75, -5.6);
        jbSign.rotation.y = -Math.PI * 0.5;
        island.add(jbSign);
    }

    // Iconic Golden Naval Aviator Wings & Crossed Fouled Anchors Crest on Forward pedestal bulkhead (exact Photo #1 & #2!)
    if (mats.islandCrestPlate)
    {
        const crestFwd = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 2.75), mats.islandCrestPlate);
        crestFwd.position.set(0.0, 7.35, 11.64);
        island.add(crestFwd);
    }
    // Forward hull number "78" lower below crest
    const signFwd = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), mats.island78Plate);
    signFwd.position.set(0.0, 3.3, 11.64);
    island.add(signFwd);

    // Hooded oval air-intake vents / blast scuttles across forward & port pedestal walls (seen in Photo #1!)
    for (const fx of [-2.8, 0.0, 2.8])
    {
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.36), mats.darkSteel);
        hood.position.set(fx, 5.45, 11.68);
        island.add(hood);
    }
    for (const fz of [-8.8, -5.2, -1.6, 5.2, 8.8])
    {
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.85), mats.darkSteel);
        hood.position.set(-5.88, 7.6, fz);
        island.add(hood);
    }

    // Armored Watertight Doors with steel coaming, rounded jamb frames & circular dogging handwheels!
    for (const dz of [-7.6, -3.2, 7.4])
    {
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.28, 1.24), mats.bracketSteel);
        frame.position.set(-5.82, 1.22, dz);
        island.add(frame);
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.30, 2.08, 1.02), mats.darkSteel);
        door.position.set(-5.85, 1.22, dz);
        island.add(door);
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 6, 12), mats.boltSteel);
        wheel.rotation.y = Math.PI * 0.5;
        wheel.position.set(-6.02, 1.22, dz + 0.18);
        island.add(wheel);
        const coam = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 1.28), mats.safetyYellow);
        coam.position.set(-5.84, 0.12, dz);
        island.add(coam);
        // Overhead bulkhead battle-lantern
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mats.floodLightWarm);
        lamp.position.set(-5.96, 2.48, dz);
        island.add(lamp);
    }

    // Red Fire-Hose Reel Stations & Orange Emergency Life-Ring Cabinets along island base
    for (const dz of [-5.4, 5.4])
    {
        const fbox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.22, 0.78), mats.hazardRed);
        fbox.position.set(-5.95, 0.68, dz);
        island.add(fbox);
        const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 10), mats.darkSteel);
        reel.rotation.z = Math.PI * 0.5;
        reel.position.set(-6.18, 0.75, dz);
        island.add(reel);
    }

    // Vertical Exterior Cable Conduit Trays & Rain-Gutter Downspouts with bolted clamps
    for (const [cx, cz] of [[-5.88, -2.1], [-5.88, 4.6], [5.88, -4.0], [5.88, 4.0]])
    {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 9.4, 8), mats.bracketSteel);
        pipe.position.set(cx, 4.7, cz);
        island.add(pipe);
        for (let py = 1.2; py <= 8.6; py += 1.85)
        {
            const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.28), mats.darkSteel);
            clamp.position.set(cx, py, cz);
            island.add(clamp);
        }
    }

    // Louvered Turbine/HVAC Intake Grilles on starboard & aft pedestal
    for (const dz of [-6.0, 0.0, 6.0])
    {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.4, 3.8), mats.louverMat);
        vent.position.set(5.82, 4.6, dz);
        island.add(vent);
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 4.0), mats.bracketSteel);
        hood.position.set(5.90, 6.38, dz);
        island.add(hood);
    }

    // Exterior Caged Safety Vertical Ladder (with curved safety hoops every 0.9m!) up port aft face
    const ladderH = 9.4;
    for (const lz of [-9.4, -8.92])
    {
        const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, ladderH, 6), mats.darkSteel);
        rail.position.set(-5.90, ladderH * 0.5, lz);
        island.add(rail);
    }
    for (let y = 0.45; y < ladderH; y += 0.40)
    {
        const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.48, 6), mats.boltSteel);
        rung.rotation.x = Math.PI * 0.5;
        rung.position.set(-5.90, y, -9.16);
        island.add(rung);
    }
    for (let y = 2.4; y < ladderH; y += 1.15)
    {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.026, 6, 14, Math.PI), mats.darkSteel);
        hoop.rotation.x = Math.PI * 0.5;
        hoop.rotation.z = Math.PI * 0.5;
        hoop.position.set(-5.95, y, -9.16);
        island.add(hoop);
    }

    // =========================================================================
    // 2. CANTILEVERED SLOPED AN/SPY-4 VSR RADAR HOUSING + LOWER WATCHTOWER DECKS (y = 9.6 .. 16.8 m)
    // =========================================================================
    // Projects boldly forward with ~11° inward tumblehome slope & broad 45° stealth radar facets!
    const spy4House = new THREE.Mesh(createStealthFrustumGeo(15.2, 26.2, 12.6, 22.6, 7.2, 4.6), mats.islandGray);
    spy4House.position.set(-0.4, 9.6, 1.0);
    spy4House.castShadow = true;
    spy4House.receiveShadow = true;
    island.add(spy4House);

    // Heavy gusseted knee-brace brackets (with circular lightening holes!) supporting the cantilevered SPY-4 overhang!
    const ovBrkGeo = createGussetBracketGeo(2.05, 2.35, 0.22);
    for (let dz = -8.4; dz <= 8.4; dz += 2.8)
    {
        const b = new THREE.Mesh(ovBrkGeo, mats.bracketSteel);
        b.position.set(-5.55, 9.6, dz);
        b.rotation.y = Math.PI;
        island.add(b);
    }
    // Forward underside gussets directly framing the Golden Aviator Crest!
    for (const fx of [-4.2, 4.2])
    {
        const b = new THREE.Mesh(ovBrkGeo, mats.bracketSteel);
        b.position.set(fx, 9.6, 11.45);
        b.rotation.y = -Math.PI * 0.5;
        island.add(b);
    }

    // 3 × Massive AN/SPY-4 S-Band Phased Array Panels (4.05m × 4.05m) mounted 100% FLUSH & PROUD on the 45° stealth facets!
    const spy4Panels = [];
    for (const facetIdx of [5, 3, 1])
    {
        const p = createRadarPanelAssembly(4.05, 4.05, mats.spy4Face, mats, false);
        mountPanelOnStealthFacet(p, spy4House, facetIdx, 0.06);
        island.add(p);
        spy4Panels.push(p);
    }

    // 03-LEVEL FLIGHT DECK CONTROL / MINI-VULTURE'S ROW BAY (cantilevered aft-port overlooking flight deck — exact Photo #2!)
    const fdcBay = createGlazedBridgeTier(4.2, 7.4, 2.55, mats, { walkPad: 1.05, hasWipers: false });
    fdcBay.position.set(-6.9, 10.2, -5.6);
    island.add(fdcBay);

    // 04-LEVEL VULTURE'S ROW / FLAG OBSERVATION BALCONY (directly above Flight Deck Control, exact Photo #2!)
    const vultureDeck = createGlazedBridgeTier(4.6, 8.2, 2.65, mats, { walkPad: 1.20, hasWipers: true });
    vultureDeck.position.set(-7.1, 13.3, -5.4);
    island.add(vultureDeck);
    // Add Big-Eyes binoculars & signal searchlight on Vulture's Row observation catwalk
    const vBino = createBigEyesBinoculars(mats);
    vBino.position.set(-10.1, 13.64, -2.5);
    vBino.rotation.y = -Math.PI * 0.45;
    island.add(vBino);
    const vLight = createSignalSearchlight(mats);
    vLight.position.set(-10.1, 13.64, -8.0);
    vLight.rotation.y = -Math.PI * 0.55;
    island.add(vLight);

    // Exterior Inclined Naval Steel Stairways connecting Flight Deck Control -> Vulture's Row -> Nav Bridge!
    const stair1 = createNavalStairway(3.1, 2.4, 0.92, mats);
    stair1.position.set(-9.5, 10.5, -10.8);
    island.add(stair1);
    const stair2 = createNavalStairway(3.4, 2.6, 0.92, mats);
    stair2.position.set(-9.5, 13.6, -10.6);
    island.add(stair2);

    // AN/SLQ-32(V)6 SEWIP Electronic Warfare Sensor Sponsons on watchtower flanks!
    const ewPort = createSlq32Pod(mats);
    ewPort.position.set(-7.4, 15.2, 5.2);
    island.add(ewPort);
    const ewStbd = createSlq32Pod(mats);
    ewStbd.position.set(7.4, 14.8, -1.2);
    ewStbd.rotation.y = Math.PI;
    island.add(ewStbd);

    // =========================================================================
    // 3. STACKED PANORAMIC WATCHTOWER BRIDGES (Flag, Wrap-Around Nav Bridge + Wings, Pri-Fly)
    // =========================================================================
    // Level 07: Flag Bridge (wraps forward-starboard & port-fwd under Main Nav Bridge)
    const flagBridge = createGlazedBridgeTier(11.4, 15.4, 2.75, mats, { walkPad: 1.40, hasWipers: true });
    flagBridge.position.set(-0.3, 16.75, 4.2);
    island.add(flagBridge);

    // Level 08: Main Navigation Bridge (broadest panoramic wrap-around watchtower deck WITH cantilevered Alidade Wings!)
    const navBridge = createGlazedBridgeTier(12.6, 21.8, 3.00, mats, { walkPad: 1.75, wingOutX: 2.35, hasWipers: true });
    navBridge.position.set(-0.4, 19.65, 1.0);
    island.add(navBridge);

    // Level 09: Primary Flight Control (PRI-FLY Watchtower — elevated aft-port panoramic air-boss deck!)
    const priFly = createGlazedBridgeTier(10.6, 13.8, 2.95, mats, { walkPad: 1.50, hasWipers: true });
    priFly.position.set(-0.9, 22.80, -2.0);
    island.add(priFly);

    // Exterior inclined steel stairway linking Nav Bridge catwalk up to Pri-Fly deck!
    const stair3 = createNavalStairway(3.15, 2.5, 0.92, mats);
    stair3.position.set(-7.6, 20.0, -9.8);
    island.add(stair3);

    // PRI-FLY DOUBLE-ROW FLIGHT-DECK FLOODLIGHT BANK (22 gimbaled lamps — emerald-green NVG + warm halogen, exact Photo #1 & #2!)
    const addFloodlightRack = (x, y, zCenter, count, spanZ, greenTopRow = true) =>
    {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.68, spanZ + 0.5), mats.darkSteel);
        bar.position.set(x, y, zCenter);
        island.add(bar);
        for (let row = 0; row < 2; row++)
        {
            const ry = y + (row === 0 ? -0.18 : 0.22);
            for (let li = 0; li < count; li++)
            {
                const lz = zCenter - spanZ * 0.5 + (li / Math.max(1, count - 1)) * spanZ;
                const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 10), mats.darkSteel);
                housing.rotation.z = Math.PI * 0.5;
                housing.position.set(x - 0.16, ry, lz);
                island.add(housing);
                const lensMat = (row === 1 && greenTopRow) || (li % 4 === 0) ? mats.navLightGreen : mats.floodLightWarm;
                const lens = new THREE.Mesh(new THREE.CircleGeometry(0.135, 10), lensMat);
                lens.rotation.y = -Math.PI * 0.5;
                lens.position.set(x - 0.34, ry, lz);
                island.add(lens);
            }
        }
    };
    // Main Pri-Fly Port Parapet Bank (22 lamps: 2 rows x 11)
    addFloodlightRack(-7.15, 26.25, -2.0, 11, 9.8, true);
    // Forward SPY-3 Parapet Green Night-Ops Bank (12 lamps: 2 rows x 6)
    addFloodlightRack(-5.25, 33.85,  1.2,  6, 5.2, true);

    // =========================================================================
    // 4. UPPER SLOPED AN/SPY-3 MFR RADAR TOWER + 7 GOBLET SATCOM RADOMES (y = 25.8 .. 33.8 m)
    // =========================================================================
    const spy3Tower = new THREE.Mesh(createStealthFrustumGeo(10.4, 16.4, 7.6, 11.8, 8.0, 3.0), mats.islandGray);
    spy3Tower.position.set(-0.2, 25.8, 1.2);
    spy3Tower.castShadow = true;
    spy3Tower.receiveShadow = true;
    island.add(spy3Tower);

    // Roof safety railing parapet wrapping top of SPY-3 tower deck (y = 33.8 m)
    addNavalRailSegment(island, -3.7, -4.6,  3.5, -4.6, 33.8, mats);
    addNavalRailSegment(island,  3.5, -4.6,  3.5,  7.0, 33.8, mats);
    addNavalRailSegment(island,  3.5,  7.0, -3.7,  7.0, 33.8, mats);
    addNavalRailSegment(island, -3.7,  7.0, -3.7, -4.6, 33.8, mats);

    // 3 × AN/SPY-3 X-Band MFR Phased-Array Panels inside crisp WHITE/LIGHT-GRAY framed bezels (exact Photo #1 & #2!)
    const spy3Panels = [];
    for (const facetIdx of [5, 3, 1])
    {
        const p = createRadarPanelAssembly(2.15, 2.85, mats.spy3Face, mats, true);
        mountPanelOnStealthFacet(p, spy3Tower, facetIdx, 0.06);
        island.add(p);
        spy3Panels.push(p);
    }

    // 7 Iconic CVN-78 Goblet / Mushroom SATCOM Radome Pods perched on bridge wings & tower roof (exact Photo #1 & #2!)
    const radomeSpecs = [
        { pos: [-5.8, 22.8,  9.2], r: 1.22, h: 3.15 }, // Forward-port Nav Bridge wing goblet
        { pos: [-4.9, 25.9, -6.4], r: 1.32, h: 3.35 }, // Aft-port Pri-Fly roof large goblet
        { pos: [-5.2, 25.9, -3.2], r: 0.78, h: 1.95 }, // Companion smaller aft-port dome
        { pos: [ 4.7, 25.9,  7.4], r: 1.10, h: 2.80 }, // Forward-starboard goblet
        { pos: [-2.1, 33.8,  4.4], r: 1.82, h: 4.35 }, // Main roof giant goblet (front-port — Photo #1 centerpiece!)
        { pos: [ 2.2, 33.8, -2.4], r: 1.60, h: 3.85 }, // Main roof large goblet (aft-starboard)
        { pos: [ 2.6, 33.8,  3.4], r: 0.96, h: 2.30 }  // Companion forward-starboard roof dome
    ];
    for (const rs of radomeSpecs)
    {
        const rad = createGobletRadome(rs.r, rs.h, mats, verticalBoltOwners);
        rad.position.set(...rs.pos);
        island.add(rad);
    }

    // Twin Aft Cantilevered Radar Sponsons with Articulated AN/SPN-46 Parabolic Dishes, Safety Rails & Gussets (Photo #2!)
    const aftBrkGeo = createGussetBracketGeo(3.4, 2.6, 0.22);
    for (const dy of [11.2, 16.0])
    {
        const sp = new THREE.Group();
        sp.position.set(0.5, dy, -13.6);
        const plat = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.32, 3.8), mats.darkSteel);
        sp.add(plat);
        // Perimeter safety railing around aft dish sponson!
        addNavalRailSegment(sp, -2.2, -1.8,  2.2, -1.8, 0.16, mats, 0.95);
        addNavalRailSegment(sp, -2.2, -1.8, -2.2,  1.8, 0.16, mats, 0.95);
        addNavalRailSegment(sp,  2.2, -1.8,  2.2,  1.8, 0.16, mats, 0.95);
        // Heavy gusseted knee-brace brackets bolting sponson to aft island bulkhead!
        for (const bx of [-1.5, 1.5])
        {
            const gb = new THREE.Mesh(aftBrkGeo, mats.bracketSteel);
            gb.position.set(bx, -0.14, 1.6);
            gb.rotation.y = Math.PI * 0.5;
            sp.add(gb);
        }
        // Articulated dual-axis gimbal pedestal + lathe-turned parabolic SPN-46 dish + 3-strut tripod feed horn!
        const pedS = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.48, 1.15, 12), mats.islandGray);
        pedS.position.set(0, 0.72, -0.35);
        sp.add(pedS);
        const yokeS = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.52), mats.darkSteel);
        yokeS.position.set(0, 1.38, -0.35);
        sp.add(yokeS);

        const dishGrp = new THREE.Group();
        dishGrp.position.set(0, 1.75, -0.58);
        dishGrp.rotation.x = -Math.PI * 0.42;
        const dishPts = [];
        for (let i = 0; i <= 12; i++)
        {
            const r = (i / 12) * 1.42;
            dishPts.push(new THREE.Vector2(r, 0.25 * r * r));
        }
        const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 20), mats.radomeWhite);
        dish.castShadow = true;
        dishGrp.add(dish);
        // Dish rim hoop
        const dRim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.045, 6, 20), mats.bracketSteel);
        dRim.rotation.x = Math.PI * 0.5;
        dRim.position.y = 0.25 * 1.42 * 1.42;
        dishGrp.add(dRim);
        // Tripod feed-horn struts + central receiver cone!
        const feedHead = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.32, 8), mats.darkSteel);
        feedHead.position.y = 1.05;
        dishGrp.add(feedHead);
        for (let ti = 0; ti < 3; ti++)
        {
            const ang = (ti / 3) * Math.PI * 2;
            const p0 = new THREE.Vector3(Math.cos(ang) * 1.15, 0.34, Math.sin(ang) * 1.15);
            const p1 = new THREE.Vector3(0, 1.02, 0);
            const dir = new THREE.Vector3().subVectors(p1, p0);
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, dir.length(), 6), mats.boltSteel);
            leg.position.copy(p0).addScaledVector(dir, 0.5);
            leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
            dishGrp.add(leg);
        }
        sp.add(dishGrp);
        island.add(sp);
    }

    // =========================================================================
    // 5. SCULPTED OCTAGONAL MAST, RADIAL-RIBBED CROWN, DUAL TRUSSED YARDARMS & LATTICE TACAN (y = 33.8 .. 58.5 m!)
    //    Modeled directly from Photo #1 (looking straight up at the CVN-78 watchtower mast!)
    // =========================================================================
    const mastRoot = new THREE.Group();
    mastRoot.position.set(-0.2, 33.8, 0.4);

    // Main tapered octagonal stealth mast column
    const mastCol = new THREE.Mesh(new THREE.CylinderGeometry(1.10, 1.68, 17.5, 8), mats.islandGray);
    mastCol.position.y = 8.75;
    mastCol.castShadow = true;
    mastRoot.add(mastCol);

    // Vertical exterior cable-tray trunk & mast climbing ladder
    const mastCableTray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 16.5, 0.28), mats.darkSteel);
    mastCableTray.position.set(1.22, 8.2, 0);
    mastRoot.add(mastCableTray);

    // TWO Concentric Cantilevered Circular Maintenance Collar Decks with RADIAL UNDERSIDE GUSSET RIBS & SAFETY RAILS!
    const collarRibGeo = createGussetBracketGeo(1.15, 1.05, 0.12);
    for (const [cy, cr] of [[6.8, 2.55], [11.2, 2.35]])
    {
        const colPlat = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr * 0.92, 0.34, 16), mats.darkSteel);
        colPlat.position.y = cy;
        colPlat.castShadow = true;
        mastRoot.add(colPlat);

        // 8 radial underside gusset ribs fanning around collar
        for (let ri = 0; ri < 8; ri++)
        {
            const a = (ri / 8) * Math.PI * 2;
            const rib = new THREE.Mesh(collarRibGeo, mats.bracketSteel);
            rib.position.set(Math.cos(a) * (cr - 1.2), cy - 0.14, Math.sin(a) * (cr - 1.2));
            rib.rotation.y = -a;
            mastRoot.add(rib);
        }
        // Full circular 3-bar safety railing around mast collar!
        addCircularRail(mastRoot, cr - 0.12, cy + 0.17, mats, 1.02, 14);
    }

    // -------------------------------------------------------------------------
    // 5A. LOWER BROAD TRUSSED YARDARM (y = 4.6 m up mast, spans 22.0 m! — exact Photo #1 & #2!)
    // -------------------------------------------------------------------------
    const lowYardY = 4.6;
    const lowYardSpan = 22.0;
    const lowYard = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.56, lowYardSpan), mats.islandGray);
    lowYard.position.set(0, lowYardY, -0.8);
    lowYard.castShadow = true;
    mastRoot.add(lowYard);

    // Tapered under-yardarm structural I-beam truss spine + 10 gusset ribs!
    const lowSpine = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, lowYardSpan - 2.4), mats.bracketSteel);
    lowSpine.position.set(0, lowYardY - 0.55, -0.8);
    mastRoot.add(lowSpine);

    // Iconic long diagonal tubular steel brace struts anchoring lower yardarm down to the SPY-3 tower roof!
    for (const [p0, p1] of [
        [[0, lowYardY - 0.3, -7.8], [0, -0.1, -3.2]],
        [[0, lowYardY - 0.3,  6.2], [0, -0.1,  3.2]]
    ])
    {
        const v0 = new THREE.Vector3(...p0), v1 = new THREE.Vector3(...p1);
        const dir = new THREE.Vector3().subVectors(v1, v0);
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, dir.length(), 8), mats.islandGray);
        strut.position.copy(v0).addScaledVector(dir, 0.5);
        strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        mastRoot.add(strut);
    }

    // Full 3-bar safety railings running the entire 22m length of the lower yardarm walkway!
    addNavalRailSegment(mastRoot, -0.68, -0.8 - lowYardSpan * 0.49, -0.68, -0.8 + lowYardSpan * 0.49, lowYardY + 0.28, mats, 0.96);
    addNavalRailSegment(mastRoot,  0.68, -0.8 - lowYardSpan * 0.49,  0.68, -0.8 + lowYardSpan * 0.49, lowYardY + 0.28, mats, 0.96);

    // Two rotating AN/SPS-73 X-Band Navigation Radar Scanners on bolted steel pedestals!
    for (const rz of [-5.8, 4.6])
    {
        const scanPed = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 0.95, 10), mats.islandGray);
        scanPed.position.set(0, lowYardY + 0.76, rz);
        mastRoot.add(scanPed);
        const motor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.74), mats.darkSteel);
        motor.position.set(0, lowYardY + 1.32, rz);
        mastRoot.add(motor);
        const barPivot = new THREE.Group();
        barPivot.position.set(0, lowYardY + 1.62, rz);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 3.25), mats.radomeWhite);
        barPivot.add(bar);
        mastRoot.add(barPivot);
        rotatingRadars.push({ obj: barPivot, speed: rz > 0 ? 1.85 : -1.35 });
    }

    // Row of 8 vertical UHF/IFF blade antennas + green NVG night mast floodlights along lower yardarm (Photo #1 & #2!)
    for (let bi = 0; bi < 8; bi++)
    {
        const bz = -9.6 + bi * 0.52;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 0.24), mats.darkSteel);
        blade.position.set(-0.42, lowYardY + 0.72, bz);
        mastRoot.add(blade);
    }
    for (const gz of [-8.2, -4.0, 2.2, 6.8])
    {
        const gLamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), mats.navLightGreen);
        gLamp.position.set(-0.74, lowYardY + 0.12, gz);
        mastRoot.add(gLamp);
    }

    // -------------------------------------------------------------------------
    // 5B. UPPER UMBRELLA-RIBBED HEXAGONAL CROWN PLATFORM & TOP YARDARM (y = 15.6 m up mast — Photo #1 Centerpiece!)
    // -------------------------------------------------------------------------
    const topYardY = 15.6;
    const crownW = 6.2, crownD = 7.4;

    // Dramatic chamfered hexagonal/octagonal armored crown housing!
    const topDeck = new THREE.Mesh(createStealthFrustumGeo(crownW, crownD, crownW + 0.7, crownD + 0.7, 1.65, 1.85), mats.islandGray);
    topDeck.position.set(0, topYardY, 0);
    topDeck.castShadow = true;
    mastRoot.add(topDeck);

    // 12 RADIATING UMBRELLA-STYLE STRUCTURAL STEEL GUSSET RIBS fanning out underneath the hexagonal crown (exact Photo #1!)
    const crownRibGeo = createGussetBracketGeo(2.85, 2.25, 0.16);
    for (let ri = 0; ri < 12; ri++)
    {
        const a = (ri / 12) * Math.PI * 2;
        const rib = new THREE.Mesh(crownRibGeo, mats.bracketSteel);
        rib.position.set(Math.cos(a) * 0.95, topYardY + 0.05, Math.sin(a) * 0.95);
        rib.rotation.y = -a;
        mastRoot.add(rib);
    }

    // Broad Upper Trussed Yardarm (18.4 m span!) with underside ribs, handrails, & wingtip whip antennas!
    const topYardSpan = 18.4;
    const topYard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, topYardSpan), mats.islandGray);
    topYard.position.set(0, topYardY + 0.25, 0);
    topYard.castShadow = true;
    mastRoot.add(topYard);

    const topSpine = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, topYardSpan - 1.8), mats.bracketSteel);
    topSpine.position.set(0, topYardY - 0.28, 0);
    mastRoot.add(topSpine);

    // Top Yardarm Safety Railings + Wingtip Vertical VHF/UHF Whip Masts!
    addNavalRailSegment(mastRoot, -0.52, -topYardSpan * 0.49, -0.52, topYardSpan * 0.49, topYardY + 0.52, mats, 0.92);
    addNavalRailSegment(mastRoot,  0.52, -topYardSpan * 0.49,  0.52, topYardSpan * 0.49, topYardY + 0.52, mats, 0.92);
    for (const wz of [-topYardSpan * 0.49, topYardSpan * 0.49])
    {
        const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 2.8, 6), mats.darkSteel);
        whip.position.set(0, topYardY + 1.8, wz);
        mastRoot.add(whip);
    }

    // Giant Central Hemispherical SATCOM Radome nestled in the hexagonal crown + 2 Flanking Spherical SATCOM Domes!
    const topDome = new THREE.Mesh(new THREE.SphereGeometry(2.25, 24, 16), mats.radomeIvory);
    topDome.position.set(0, topYardY + 2.95, 0.35);
    topDome.castShadow = true;
    mastRoot.add(topDome);
    const topDomeCollar = new THREE.Mesh(new THREE.CylinderGeometry(2.30, 2.38, 0.45, 20), mats.darkSteel);
    topDomeCollar.position.set(0, topYardY + 1.80, 0.35);
    mastRoot.add(topDomeCollar);

    for (const dz of [-5.8, 5.8])
    {
        const pedD = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.62, 0.65, 12), mats.darkSteel);
        pedD.position.set(0, topYardY + 0.80, dz);
        mastRoot.add(pedD);
        const sDome = new THREE.Mesh(new THREE.SphereGeometry(0.96, 18, 12), mats.radomeIvory);
        sDome.position.set(0, topYardY + 1.65, dz);
        sDome.castShadow = true;
        mastRoot.add(sDome);
    }

    // -------------------------------------------------------------------------
    // 5C. AFT 4-LEGGED CROSS-BRACED STEEL LATTICE TACAN / METEOROLOGY TOWER (peaks at 76.5 m above keel!)
    // -------------------------------------------------------------------------
    const latBaseY = topYardY + 1.65;
    const latH = 6.6;
    const latZ = -2.35;
    const latHalfBot = 0.64, latHalfTop = 0.38;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

    const addStrut = (v0, v1, r, mat) =>
    {
        const dir = new THREE.Vector3().subVectors(v1, v0);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, dir.length(), 6), mat);
        cyl.position.copy(v0).addScaledVector(dir, 0.5);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
        mastRoot.add(cyl);
    };

    // 4 Tapered corner steel legs
    for (const [cx, cz] of corners)
    {
        addStrut(
            new THREE.Vector3(cx * latHalfBot, latBaseY, latZ + cz * latHalfBot),
            new THREE.Vector3(cx * latHalfTop, latBaseY + latH, latZ + cz * latHalfTop),
            0.055, mats.darkSteel
        );
    }
    // 4 Horizontal collar rings + X-bracing diagonals on all 4 bays!
    const nBays = 4;
    for (let bi = 0; bi < nBays; bi++)
    {
        const f0 = bi / nBays, f1 = (bi + 1) / nBays;
        const y0 = latBaseY + f0 * latH, y1 = latBaseY + f1 * latH;
        const h0 = latHalfBot + (latHalfTop - latHalfBot) * f0;
        const h1 = latHalfBot + (latHalfTop - latHalfBot) * f1;
        for (let ci = 0; ci < 4; ci++)
        {
            const [ax, az] = corners[ci];
            const [bx, bz] = corners[(ci + 1) % 4];
            const p00 = new THREE.Vector3(ax * h0, y0, latZ + az * h0);
            const p10 = new THREE.Vector3(bx * h0, y0, latZ + bz * h0);
            const p01 = new THREE.Vector3(ax * h1, y1, latZ + az * h1);
            const p11 = new THREE.Vector3(bx * h1, y1, latZ + bz * h1);
            addStrut(p01, p11, 0.036, mats.bracketSteel);
            addStrut(p00, p11, 0.028, mats.boltSteel);
            addStrut(p10, p01, 0.028, mats.boltSteel);
        }
    }

    // Rotating TACAN Antenna Drum + Lightning Arrestor Rod + Red Aviation Obstruction Beacon!
    const tacanPlat = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.65, 0.22, 12), mats.darkSteel);
    tacanPlat.position.set(0, latBaseY + latH, latZ);
    mastRoot.add(tacanPlat);
    const tacanDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.72, 16), mats.radomeWhite);
    tacanDrum.position.set(0, latBaseY + latH + 0.55, latZ);
    mastRoot.add(tacanDrum);
    const lightningRod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.045, 2.2, 6), mats.boltSteel);
    lightningRod.position.set(0, latBaseY + latH + 1.95, latZ);
    mastRoot.add(lightningRod);
    const redBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), mats.navLightRed);
    redBeacon.position.set(0, latBaseY + latH + 1.15, latZ);
    mastRoot.add(redBeacon);

    // -------------------------------------------------------------------------
    // 5D. TAUT WIRE RIGGING HALYARDS & FLUTTERING U.S. NAVY ENSIGN + SIGNAL FLAGS (Photo #1 & #2!)
    // -------------------------------------------------------------------------
    const addCable = (p0, p1) => addStrut(new THREE.Vector3(...p0), new THREE.Vector3(...p1), 0.020, mats.cableWire);
    // Upper yardarm stays down to lower yardarm & bridge roof
    addCable([0, topYardY + 0.2,  8.8], [0, lowYardY + 0.2,  9.4]);
    addCable([0, topYardY + 0.2,  7.2], [0, lowYardY + 0.2,  7.6]);
    addCable([0, topYardY + 0.2, -8.8], [0, lowYardY + 0.2, -10.2]);
    addCable([0, topYardY + 0.2, -6.8], [0, lowYardY + 0.2, -7.8]);
    // Radiating signal flag halyards from lower yardarm tips down to bridge roof rails!
    addCable([0, lowYardY,  9.8], [-4.8, -7.6,  8.6]);
    addCable([0, lowYardY,  8.2], [-4.4, -7.6,  6.8]);
    addCable([0, lowYardY,  9.2], [ 4.2, -7.6,  7.8]);
    addCable([0, lowYardY, -10.8], [-4.9, -7.6, -9.8]);
    addCable([0, lowYardY, -9.2], [-4.6, -7.6, -8.0]);
    addCable([0, lowYardY, -10.4], [ 4.2, -7.6, -9.2]);

    // Fluttering U.S. Navy Ensign rigged on aft halyard (just like Photo #2!)
    if (mats.usFlagMat)
    {
        const flagGeo = new THREE.PlaneGeometry(3.2, 1.8, 12, 4);
        flagGeo.translate(1.6, 0, 0); // Pivot on hoist edge
        const flagMesh = new THREE.Mesh(flagGeo, mats.usFlagMat);
        flagMesh.position.set(0, topYardY - 3.6, -6.8);
        flagMesh.rotation.y = Math.PI * 0.5;
        flagMesh.userData.basePos = new Float32Array(flagGeo.attributes.position.array);
        mastRoot.add(flagMesh);
        flagMeshes.push(flagMesh);
    }

    // 3 Crisp Naval Signal Pennant Flags fluttering along forward-port halyard (seen in Photo #1!)
    const sigCols = [mats.radomeWhite, mats.safetyYellow, mats.hazardRed];
    for (let fi = 0; fi < 3; fi++)
    {
        const sg = new THREE.PlaneGeometry(1.15, 0.78, 6, 2);
        sg.translate(0.58, 0, 0);
        const sm = new THREE.Mesh(sg, sigCols[fi]);
        sm.position.set(-1.6 - fi * 0.72, lowYardY - 2.2 - fi * 1.45, 9.2 - fi * 0.25);
        sm.rotation.y = Math.PI * 0.5;
        sm.userData.basePos = new Float32Array(sg.attributes.position.array);
        sm.userData.phase = fi * 1.4;
        mastRoot.add(sm);
        flagMeshes.push(sm);
    }

    island.add(mastRoot);
    root.add(island);

    // =========================================================================
    // 6. PERIMETER SELF-DEFENSE WEAPON SPONSONS (3x CIWS, 2x RAM, 2x ESSM, IFLOLS)
    // =========================================================================
    const addWeaponSponson = (x, y, z, yaw, weaponObj, side) =>
    {
        const sp = new THREE.Group();
        sp.position.set(x, y, z);

        const deck = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 2.4, 2.2, 8), mats.hullGray);
        deck.position.y = -1.1;
        deck.castShadow = true;
        deck.receiveShadow = true;
        sp.add(deck);

        for (const dz of [-1.6, 1.6])
        {
            const strut = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.36, 0.34), mats.bracketSteel);
            strut.position.set(-side * 1.9, -2.5, dz);
            strut.rotation.z = side * 0.62;
            sp.add(strut);
        }

        const rim = new THREE.Mesh(new THREE.CylinderGeometry(3.55, 3.55, 0.85, 8, 1, true), mats.darkSteel);
        rim.position.y = 0.42;
        sp.add(rim);

        weaponObj.rotation.y = yaw;
        sp.add(weaponObj);
        root.add(sp);
    };

    // 3 × Mk 15 Phalanx CIWS
    addWeaponSponson( 35.8, 15.8, -104.0,  Math.PI * 0.62, createPhalanxCIWS(mats),  1);
    addWeaponSponson(-30.5, 15.6, -148.0, -Math.PI * 0.72, createPhalanxCIWS(mats), -1);
    addWeaponSponson( 25.4, 15.6,  118.0,  Math.PI * 0.25, createPhalanxCIWS(mats),  1);

    // 2 × Mk 49 RIM-116 RAM 21-Cell Launchers
    addWeaponSponson( 29.8, 15.6,   92.0,  Math.PI * 0.35, createRamLauncher(mats),  1);
    addWeaponSponson(-34.6, 15.6,  -88.0, -Math.PI * 0.55, createRamLauncher(mats), -1);

    // 2 × Mk 29 RIM-162 ESSM 8-Cell Launchers
    addWeaponSponson( 33.4, 15.6, -138.0,  Math.PI * 0.75, createEssmLauncher(mats),  1);
    addWeaponSponson(-26.8, 15.6,   86.0, -Math.PI * 0.25, createEssmLauncher(mats), -1);

    // Port-Side IFLOLS (Improved Fresnel Lens Optical Landing System)
    const iflols = new THREE.Group();
    iflols.position.set(-39.6, 17.8, -62.0);
    const iDeck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.35, 4.6), mats.darkSteel);
    iflols.add(iDeck);
    const lensBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.25, 0.85), mats.darkSteel);
    lensBox.position.set(0, 1.35, 0);
    iflols.add(lensBox);
    const datumBar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.16), mats.navLightGreen);
    datumBar.position.set(0, 1.35, -0.45);
    iflols.add(datumBar);
    const meatball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), mats.safetyYellow);
    meatball.position.set(0, 1.35, -0.48);
    iflols.add(meatball);
    root.add(iflols);

    // =========================================================================
    // 7. COMMIT INSTANCED 3D HEX BOLTS ON ALL 6 RADAR BEZELS + 7 GOBLET RADOME FLANGES!
    // =========================================================================
    root.updateMatrixWorld(true);
    const radarBoltMatrices = [];
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpScale = new THREE.Vector3();
    const dummy = new THREE.Object3D();

    for (const panel of [...spy4Panels, ...spy3Panels])
    {
        panel.updateMatrixWorld(true);
        const mWorld = panel.matrixWorld;
        mWorld.decompose(tmpPos, tmpQuat, tmpScale);
        for (const [bx, by, bz] of (panel.userData.boltOffsets || []))
        {
            const wp = new THREE.Vector3(bx, by, bz).applyMatrix4(mWorld);
            dummy.position.copy(wp);
            dummy.quaternion.copy(tmpQuat);
            dummy.rotateX(Math.PI * 0.5);
            dummy.scale.set(0.74, 0.74, 0.74);
            dummy.updateMatrix();
            radarBoltMatrices.push(dummy.matrix.clone());
        }
    }
    for (const owner of verticalBoltOwners)
    {
        owner.updateMatrixWorld(true);
        const mWorld = owner.matrixWorld;
        mWorld.decompose(tmpPos, tmpQuat, tmpScale);
        for (const [bx, by, bz] of (owner.userData.verticalBolts || []))
        {
            const wp = new THREE.Vector3(bx, by, bz).applyMatrix4(mWorld);
            dummy.position.copy(wp);
            dummy.quaternion.copy(tmpQuat);
            dummy.scale.set(0.68, 0.68, 0.68);
            dummy.updateMatrix();
            radarBoltMatrices.push(dummy.matrix.clone());
        }
    }

    if (radarBoltMatrices.length > 0)
    {
        const boltGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.08, 6);
        const imBolts = new THREE.InstancedMesh(boltGeo, mats.boltSteel, radarBoltMatrices.length);
        for (let i = 0; i < radarBoltMatrices.length; i++) imBolts.setMatrixAt(i, radarBoltMatrices[i]);
        imBolts.instanceMatrix.needsUpdate = true;
        root.add(imBolts);
    }

    return {
        group: root,
        rotatingRadars,
        flagMeshes,
        radarBoltCount: radarBoltMatrices.length
    };
}
