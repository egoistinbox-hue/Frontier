/*==========================================================================================================================================
                                                      TITANRIGANDWEAPONS.JS
==========================================================================================================================================*/
// Hierarchical articulated mechanical rig built directly on the user's extracted Blender 5.0 meshes
// (Titan 1.blend & Titan 2.blend), upgraded with:
//   - Closed-form 2-bone forward-knee analytic IK bipedal walk cycle (+Z forward, zero hopping, zero foot slide)
//   - 12 LIVE dynamically telescoping multi-stage leg hydraulic actuators bridging moving joints every frame
//   - Multi-axis stabilized drone-style EO/IR FLIR gimbal camera balls (Wescam MX-15 / MQ-9 style) on both Titans
//   - Realistic hard-surface military weapon systems (120mm ETC smoothbore cannons w/ bore evacuators & muzzle brakes,
//     elevating M41 MLRS rocket pods, 30mm 6-barrel GAU rotary autocannon w/ linked brass feed chute, twin 35mm
//     Skyranger fluted autocannons w/ muzzle-velocity coils, & 20mm chin RWS).

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { TITAN_GEOMETRY_DATA } from './TitanGeometryData.js';

function resolvePartMaterial(mdef, mats, titanId)
{
    const col = (mdef && mdef.color) ? mdef.color : [0.15, 0.15, 0.15];
    const [r, g, b] = col;
    if (r > 0.45 && g < 0.15 && b < 0.2) return mats.armorCrimson;
    if (r < 0.06 && g < 0.06 && b < 0.06) return mats.armorDarkFrame;
    return titanId === 'titan2' ? mats.armorStealthSlate : mats.armorGunmetal;
}

function buildPartMeshes(part, side, pivotWorld, mats, titanId)
{
    const grp = new THREE.Group();
    grp.name = `${part.name}_${side > 0 ? 'L' : 'R'}`;
    const [px, py, pz] = pivotWorld;

    const buckets = new Map();
    const nTris = part.matIds.length;
    for (let t = 0; t < nTris; t++)
    {
        const mi = part.matIds[t];
        if (!buckets.has(mi)) buckets.set(mi, []);
        const arr = buckets.get(mi);
        const i0 = part.tris[t * 3];
        const i1 = part.tris[t * 3 + 1];
        const i2 = part.tris[t * 3 + 2];
        if (side > 0) arr.push(i0, i1, i2);
        else arr.push(i0, i2, i1);
    }

    for (const [mi, indices] of buckets.entries())
    {
        const positions = new Float32Array(indices.length * 3);
        const uvs = new Float32Array(indices.length * 2);
        for (let k = 0; k < indices.length; k++)
        {
            const v = part.verts[indices[k]];
            const vx = (side > 0 ? v[0] : -v[0]) - px;
            const vy = v[1] - py;
            const vz = v[2] - pz;
            positions[k * 3]     = vx;
            positions[k * 3 + 1] = vy;
            positions[k * 3 + 2] = vz;
            uvs[k * 2]     = (vx + vz) * 0.45;
            uvs[k * 2 + 1] = vy * 0.45;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        geo.computeVertexNormals();

        const mdef = part.materials[mi] || part.materials[0];
        const mesh = new THREE.Mesh(geo, resolvePartMaterial(mdef, mats, titanId));
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        grp.add(mesh);
    }
    return grp;
}

/*==========================================================================================================================================
                                      LIVE TELESCOPING KINEMATIC HYDRAULIC ACTUATOR SYSTEM
==========================================================================================================================================*/

const _hydPosA = new THREE.Vector3();
const _hydPosB = new THREE.Vector3();
const _hydDir  = new THREE.Vector3();
const _hydUp   = new THREE.Vector3(0, 1, 0);
const _hydMat  = new THREE.Matrix4();
const _hydQ    = new THREE.Quaternion();
const _hydInvQ = new THREE.Quaternion();

/**
 * Creates a REAL working 2-point telescoping hydraulic cylinder bridging two independently moving bones!
 *   - `barrelAnchor` attaches to `boneA` at `localA` and dynamically aims at `boneB`'s clevis every frame.
 *   - `rodAnchor` attaches to `boneB` at `localB` and dynamically aims at `boneA`'s clevis every frame.
 *   - As the leg joints bend during the walk cycle, the mirror-chrome piston rod visibly slides IN & OUT
 *     of the outer bolted steel cylinder barrel with zero stretching or clipping!
 */
function createLiveHydraulic(boneA, localA, boneB, localB, restLen, radius, mats, lugA = null, lugB = null)
{
    const rOuter = radius;
    const rRod   = radius * 0.56;
    const barrelLen = restLen * 0.44;
    const rodLen    = restLen * 0.72;

    const addLug = (parent, lugVec) =>
    {
        if (!lugVec) return;
        const v = new THREE.Vector3(...lugVec);
        const l = v.length();
        if (l < 0.01) return;
        const lug = new THREE.Mesh(new THREE.BoxGeometry(rOuter * 1.6, rOuter * 1.6, l), mats.weaponGunmetalMatte);
        lug.position.copy(v).multiplyScalar(0.5);
        lug.lookAt(v);
        lug.castShadow = true;
        parent.add(lug);
    };

    // --- Anchor A: Bolted Clevis Bracket + Heavy Hydraulic Cylinder Barrel ---
    const mountA = new THREE.Group();
    mountA.position.set(...localA);
    boneA.add(mountA);
    addLug(mountA, lugA);

    // Fixed bolted clevis saddle bolted flush to armor
    const clevisA = new THREE.Mesh(new THREE.BoxGeometry(rOuter * 2.4, rOuter * 2.0, rOuter * 2.1), mats.weaponGunmetalMatte);
    clevisA.castShadow = true;
    mountA.add(clevisA);
    const pinA = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 0.55, rOuter * 0.55, rOuter * 2.8, 10), mats.weaponChrome);
    pinA.rotation.z = Math.PI * 0.5;
    mountA.add(pinA);

    // Aiming barrel group (local +Z points toward Anchor B!)
    const barrelAim = new THREE.Group();
    mountA.add(barrelAim);

    // Barrel end cap
    const endCap = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 1.18, rOuter * 1.18, rOuter * 1.1, 12), mats.weaponGunmetalMatte);
    endCap.rotation.x = Math.PI * 0.5;
    endCap.position.z = rOuter * 0.85;
    barrelAim.add(endCap);

    // Main outer hydraulic pressure cylinder sleeve
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(rOuter, rOuter * 1.04, barrelLen, 14), mats.hydraulicBody);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.z = rOuter * 0.9 + barrelLen * 0.5;
    barrel.castShadow = true;
    barrelAim.add(barrel);

    // Industrial yellow pressure rating band + dual brass banjo hydraulic fittings
    const band = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 1.04, rOuter * 1.04, rOuter * 0.75, 14), mats.hazardYellow);
    band.rotation.x = Math.PI * 0.5;
    band.position.z = rOuter * 0.9 + barrelLen * 0.28;
    barrelAim.add(band);

    for (const fz of [rOuter * 1.35, rOuter * 0.9 + barrelLen * 0.82])
    {
        const banjo = new THREE.Mesh(new THREE.BoxGeometry(rOuter * 0.95, rOuter * 1.55, rOuter * 0.95), mats.brassAmmo);
        banjo.position.set(rOuter * 0.92, 0, fz);
        barrelAim.add(banjo);
    }

    // Braided high-pressure hydraulic fluid line connecting top & bottom banjo ports!
    const hosePts = [
        new THREE.Vector3(rOuter * 1.25, 0, rOuter * 1.35),
        new THREE.Vector3(rOuter * 1.85, rOuter * 0.35, rOuter * 0.9 + barrelLen * 0.45),
        new THREE.Vector3(rOuter * 1.25, 0, rOuter * 0.9 + barrelLen * 0.82)
    ];
    const hoseCurve = new THREE.CatmullRomCurve3(hosePts);
    const hose = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 10, rOuter * 0.20, 6, false), mats.hydraulicHose);
    barrelAim.add(hose);

    // Machined front gland-nut wiper collar at mouth of barrel
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 1.20, rOuter * 1.15, rOuter * 1.15, 8), mats.weaponChrome);
    gland.rotation.x = Math.PI * 0.5;
    gland.position.z = rOuter * 0.9 + barrelLen;
    barrelAim.add(gland);

    // --- Anchor B: Bolted Clevis Eye + Gleaming Mirror-Chrome Telescoping Piston Rod ---
    const mountB = new THREE.Group();
    mountB.position.set(...localB);
    boneB.add(mountB);
    addLug(mountB, lugB);

    const clevisB = new THREE.Mesh(new THREE.BoxGeometry(rOuter * 2.2, rOuter * 1.9, rOuter * 2.0), mats.weaponGunmetalMatte);
    clevisB.castShadow = true;
    mountB.add(clevisB);
    const pinB = new THREE.Mesh(new THREE.CylinderGeometry(rOuter * 0.52, rOuter * 0.52, rOuter * 2.6, 10), mats.weaponChrome);
    pinB.rotation.z = Math.PI * 0.5;
    mountB.add(pinB);

    // Aiming piston rod group (local +Z points toward Anchor A!)
    const rodAim = new THREE.Group();
    mountB.add(rodAim);

    const rodEye = new THREE.Mesh(new THREE.CylinderGeometry(rRod * 1.55, rRod * 1.55, rRod * 1.4, 10), mats.weaponGunmetalMatte);
    rodEye.rotation.x = Math.PI * 0.5;
    rodEye.position.z = rRod * 1.1;
    rodAim.add(rodEye);

    const rodGeo = new THREE.CylinderGeometry(rRod, rRod, 1.0, 12);
    rodGeo.rotateX(Math.PI * 0.5);
    rodGeo.translate(0, 0, 0.5);
    const rod = new THREE.Mesh(rodGeo, mats.hydraulicChrome);
    rod.position.z = rRod * 1.1;
    rod.scale.z = rodLen;
    rod.castShadow = true;
    rodAim.add(rod);

    return { mountA, barrelAim, mountB, rodAim, rod, rOuter, rRod, rodLen };
}

/**
 * Updates all live telescoping hydraulics on a Titan so every cylinder & chrome piston aims
 * cleanly across its moving joint pair in world space with zero back-end poke-through!
 */
function updateLiveHydraulics(hydraulics)
{
    for (const h of hydraulics)
    {
        h.mountA.getWorldPosition(_hydPosA);
        h.mountB.getWorldPosition(_hydPosB);

        _hydDir.subVectors(_hydPosB, _hydPosA);
        const dist = _hydDir.length();
        if (dist > 1e-4)
        {
            _hydMat.lookAt(_hydPosB, _hydPosA, _hydUp);
            _hydQ.setFromRotationMatrix(_hydMat);
            h.mountA.getWorldQuaternion(_hydInvQ).invert();
            h.barrelAim.quaternion.copy(_hydInvQ).multiply(_hydQ);

            _hydMat.lookAt(_hydPosA, _hydPosB, _hydUp);
            _hydQ.setFromRotationMatrix(_hydMat);
            h.mountB.getWorldQuaternion(_hydInvQ).invert();
            h.rodAim.quaternion.copy(_hydInvQ).multiply(_hydQ);

            // Clamp chrome rod buried length so it ALWAYS reaches smoothly inside the barrel and NEVER pokes past endCap!
            const maxSafeRod = Math.max(0.10, dist - h.rOuter * 1.45 - h.rRod * 1.1);
            h.rod.scale.z = Math.min(h.rodLen, maxSafeRod);
        }
    }
}

/**
 * Static heavy-duty calf shock-absorber strut (with chrome damper rod, hydraulic reservoir & coil collar)
 * mounted cleanly along the rigid lower shin / ankle assembly.
 */
function createCalfDamperStrut(p0, p1, radius, mats)
{
    const g = new THREE.Group();
    const v0 = new THREE.Vector3(...p0), v1 = new THREE.Vector3(...p1);
    const dir = new THREE.Vector3().subVectors(v1, v0);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());

    // Clevis mounts at both ends
    for (const [pt, f] of [[v0, 0], [v1, 1]])
    {
        const brk = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.4, radius * 2.0, radius * 2.2), mats.weaponGunmetalMatte);
        brk.position.copy(pt);
        brk.quaternion.copy(q);
        g.add(brk);
    }

    // Upper dark damper cylinder
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.06, len * 0.56, 12), mats.hydraulicBody);
    cyl.position.copy(v0).addScaledVector(dir, 0.30);
    cyl.quaternion.copy(q);
    cyl.castShadow = true;
    g.add(cyl);

    // Side piggyback nitrogen pressure reservoir!
    const res = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, len * 0.34, 10), mats.weaponGunmetalMatte);
    res.position.copy(v0).addScaledVector(dir, 0.28).add(new THREE.Vector3(0, 0, -radius * 1.55));
    res.quaternion.copy(q);
    g.add(res);

    // Gland seal + brass fitting
    const gland = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.18, radius * 1.18, radius * 1.0, 8), mats.brassAmmo);
    gland.position.copy(v0).addScaledVector(dir, 0.58);
    gland.quaternion.copy(q);
    g.add(gland);

    // Lower mirror-chrome shock rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, len * 0.48, 12), mats.hydraulicChrome);
    rod.position.copy(v0).addScaledVector(dir, 0.76);
    rod.quaternion.copy(q);
    g.add(rod);

    return g;
}

/*==========================================================================================================================================
                         MULTI-AXIS STABILIZED DRONE CAMERA GIMBAL TURRETS (WESCAM MX-15 / MQ-9 FLIR STYLE)
==========================================================================================================================================*/

/**
 * Builds an authentic military UAV / drone-style 2-axis stabilized EO/IR FLIR gimbal ball camera!
 * Includes anti-vibration damper plate, rotating azimuth yoke, independently pitching spherical optic ball,
 * multi-coated sapphire FLIR thermal dome, HD telephoto optical lens, ruby laser rangefinder aperture, & LED!
 * @param scale      Overall scale (1.0 = ~0.58m primary chin turret, 0.68 = mast recon drone ball)
 * @param topMount   false = underslung (hangs down like MQ-9 Reaper / Apache), true = upright (sits on top mast!)
 */
function createDroneCameraGimbal(scale, mats, topMount = false)
{
    const s = scale;
    const signY = topMount ? 1 : -1;
    const base = new THREE.Group();
    base.name = topMount ? 'DroneMastCamGimbal' : 'DroneChinFlirGimbal';

    // Anti-vibration mounting baseplate + 4 elastomer shock isolator pucks
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * s, 0.36 * s, 0.08 * s, 14), mats.weaponGunmetalMatte);
    base.add(plate);
    for (let i = 0; i < 4; i++)
    {
        const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const iso = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 0.09 * s, 8), mats.hydraulicHose);
        iso.position.set(Math.cos(ang) * 0.24 * s, signY * 0.06 * s, Math.sin(ang) * 0.24 * s);
        base.add(iso);
    }

    // Rotating Azimuth Turret Yoke (yawPivot)
    const yawPivot = new THREE.Group();
    yawPivot.position.y = signY * 0.11 * s;
    base.add(yawPivot);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.28 * s, 0.10 * s, 14), mats.cameraBodyMatte);
    yawPivot.add(collar);

    // U-shaped dual cast-aluminum fork arms holding the stabilized ball!
    const yokeBridge = new THREE.Mesh(new THREE.BoxGeometry(0.68 * s, 0.08 * s, 0.22 * s), mats.cameraBodyMatte);
    yokeBridge.position.y = signY * 0.06 * s;
    yawPivot.add(yokeBridge);

    for (const sx of [-1, 1])
    {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.085 * s, 0.36 * s, 0.20 * s), mats.cameraBodyMatte);
        arm.position.set(sx * 0.31 * s, signY * 0.24 * s, 0);
        arm.castShadow = true;
        yawPivot.add(arm);

        // Side elevation torque-motor cap + machined chrome bearing ring
        const servo = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * s, 0.11 * s, 0.07 * s, 12), mats.weaponGunmetalMatte);
        servo.rotation.z = Math.PI * 0.5;
        servo.position.set(sx * 0.36 * s, signY * 0.38 * s, 0);
        yawPivot.add(servo);
    }

    // Independently Pitching Stabilized Spherical EO/IR Camera Ball!
    const pitchPivot = new THREE.Group();
    pitchPivot.position.y = signY * 0.38 * s;
    yawPivot.add(pitchPivot);

    // Main spherical stealth matte-charcoal housing
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.275 * s, 20, 16), mats.cameraBodyMatte);
    ball.castShadow = true;
    pitchPivot.add(ball);

    // Sculpted recessed optical faceplate bezel facing FORWARD (+Z)!
    const facePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.24 * s, 0.10 * s, 16), mats.weaponGunmetalMatte);
    facePlate.rotation.x = Math.PI * 0.5;
    facePlate.position.z = 0.21 * s;
    pitchPivot.add(facePlate);

    // Recessed dark interior optic bay
    const bay = new THREE.Mesh(new THREE.CylinderGeometry(0.195 * s, 0.195 * s, 0.04 * s, 16), mats.hydraulicHose);
    bay.rotation.x = Math.PI * 0.5;
    bay.position.z = 0.25 * s;
    pitchPivot.add(bay);

    // 1. Primary Large FLIR / Thermal Germanium Lens (left-center)
    const flirBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.105 * s, 0.112 * s, 0.07 * s, 16), mats.weaponChrome);
    flirBezel.rotation.x = Math.PI * 0.5;
    flirBezel.position.set(-0.068 * s, 0.015 * s, 0.27 * s);
    pitchPivot.add(flirBezel);

    const flirGlass = new THREE.Mesh(
        new THREE.SphereGeometry(0.092 * s, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
        mats.cameraLensFlir
    );
    flirGlass.rotation.x = Math.PI * 0.5;
    flirGlass.position.set(-0.068 * s, 0.015 * s, 0.285 * s);
    pitchPivot.add(flirGlass);

    // 2. Secondary Daylight HD Telephoto Optical Camera Lens (upper right)
    const optBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.068 * s, 0.074 * s, 0.065 * s, 14), mats.weaponGunmetalMatte);
    optBezel.rotation.x = Math.PI * 0.5;
    optBezel.position.set(0.088 * s, 0.062 * s, 0.268 * s);
    pitchPivot.add(optBezel);

    const optGlass = new THREE.Mesh(
        new THREE.SphereGeometry(0.056 * s, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
        mats.cameraLensOptical
    );
    optGlass.rotation.x = Math.PI * 0.5;
    optGlass.position.set(0.088 * s, 0.062 * s, 0.282 * s);
    pitchPivot.add(optGlass);

    // 3. Laser Target Designator / Rangefinder Aperture (lower right) + Active Telemetry LED!
    const lrfBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.044 * s, 0.048 * s, 0.055 * s, 12), mats.weaponChrome);
    lrfBezel.rotation.x = Math.PI * 0.5;
    lrfBezel.position.set(0.085 * s, -0.072 * s, 0.266 * s);
    pitchPivot.add(lrfBezel);

    const lrfGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.035 * s, 0.02 * s, 12), mats.cameraLaserAperture);
    lrfGlass.rotation.x = Math.PI * 0.5;
    lrfGlass.position.set(0.085 * s, -0.072 * s, 0.295 * s);
    pitchPivot.add(lrfGlass);

    const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.018 * s, 8, 6), mats.cyanGlow);
    statusLed.position.set(-0.01 * s, -0.135 * s, 0.278 * s);
    pitchPivot.add(statusLed);

    // Anti-glare angled top optical visor hood over the lenses
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.035 * s, 0.16 * s), mats.cameraBodyMatte);
    hood.position.set(0, 0.205 * s, 0.28 * s);
    hood.rotation.x = 0.15;
    pitchPivot.add(hood);

    // Rear thermal heat-sink cooling fins on back of gimbal ball
    for (let fi = -2; fi <= 2; fi++)
    {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022 * s, 0.28 * s, 0.08 * s), mats.weaponGunmetalMatte);
        fin.position.set(fi * 0.065 * s, 0, -0.25 * s);
        pitchPivot.add(fin);
    }

    return { base, yawPivot, pitchPivot };
}

/**
 * Compact 360-degree situational awareness micro-drone optical dome (mounted on hull corners).
 */
function createMicroDroneDome(mats)
{
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 12), mats.weaponGunmetalMatte);
    g.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.cameraLensFlir);
    dome.position.y = 0.03;
    g.add(dome);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 6, 16), mats.weaponChrome);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.035;
    g.add(ring);
    return g;
}

/**
 * Builds a razor-sharp volumetric 3D muzzle flash mesh (hidden until firing).
 */
function createMuzzleFlash(flashMat, scale = 1.0)
{
    const s = scale * 0.72;
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.19 * s, 10, 8), flashMat);
    g.add(core);
    const spikeGeo = new THREE.ConeGeometry(0.13 * s, 1.0 * s, 6);
    spikeGeo.translate(0, 0.48 * s, 0);
    spikeGeo.rotateX(Math.PI * 0.5);
    g.add(new THREE.Mesh(spikeGeo, flashMat));
    for (let i = 0; i < 4; i++)
    {
        const ang = (i / 4) * Math.PI * 2;
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.08 * s, 0.48 * s, 5), flashMat);
        fin.position.set(Math.cos(ang) * 0.15 * s, Math.sin(ang) * 0.15 * s, 0.09 * s);
        fin.rotation.z = ang - Math.PI * 0.5;
        fin.rotation.x = 0.25;
        g.add(fin);
    }
    g.visible = false;
    return g;
}

/*==========================================================================================================================================
                                     TITAN 1 REALISTIC MILITARY WEAPONS (VANGUARD SIEGE)
==========================================================================================================================================*/

/**
 * M280 120mm Smoothbore Electro-Thermal-Chemical (ETC) Heavy Cannon (Tank/Mech-Grade Hard-Surface!)
 * Features:
 *   - Sloped armored gunshield mantlet + bolted elevation trunnion yoke + hydraulic elevation ram
 *   - Visible twin chrome hydro-pneumatic recoil cylinders alongside the heavy breech
 *   - Stepped tapered 120mm steel barrel w/ eccentric bore evacuator (fume extractor) + thermal shroud
 *   - Multi-baffle slotted tank muzzle brake + Muzzle Reference Sensor (MRS) mast on barrel tip
 *   - Rear armored autoloader bustle magazine + Coaxial 12.7mm HMG + Laser Rangefinder box
 */
function createM280HeavyCannon(side, mats)
{
    const mount = new THREE.Group();
    mount.name = `Titan1_M280_120mm_${side > 0 ? 'L' : 'R'}`;

    // Heavy bolted vertical weapon arm descending from shoulder pylon
    const armPylon = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.96), mats.weaponGunmetalMatte);
    armPylon.position.set(0, 0.36, -0.10);
    armPylon.castShadow = true;
    mount.add(armPylon);

    // Side structural stiffener gussets + bolted trunnion cheeks
    for (const gx of [-0.24, 0.24])
    {
        const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.72), mats.armorDarkFrame);
        cheek.position.set(gx, 0.18, -0.05);
        mount.add(cheek);
    }

    // Articulated Elevation Gimbal Pivot!
    const gimbal = new THREE.Group();
    mount.add(gimbal);

    // Heavy trunnion axle drum
    const trunnion = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.72, 14), mats.weaponBarrelSteel);
    trunnion.rotation.z = Math.PI * 0.5;
    gimbal.add(trunnion);

    // Sloped armored gun mantlet & cradle body
    const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.58, 1.85), mats.armorGunmetal);
    cradle.position.set(0, -0.04, 0.28);
    cradle.castShadow = true;
    gimbal.add(cradle);

    // Chamfered upper/side armor shroud panels + crimson tactical unit stripe
    const topArmor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.14, 1.55), mats.weaponGunmetalMatte);
    topArmor.position.set(0, 0.30, 0.25);
    gimbal.add(topArmor);

    const sideShield = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 1.52), mats.armorCrimson);
    sideShield.position.set(side * 0.37, -0.02, 0.28);
    gimbal.add(sideShield);

    // Side louver cooling vents on receiver
    for (let vi = 0; vi < 4; vi++)
    {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.045, 0.12), mats.armorDarkFrame);
        vent.position.set(0, 0.14 - vi * 0.09, 0.55);
        gimbal.add(vent);
    }

    // Rear Armored Autoloader Bustle Magazine + Brass Ammo Window + Spent-Casing Chute!
    const bustle = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.50, 0.88), mats.weaponOliveDrab);
    bustle.position.set(0, 0.02, -0.96);
    bustle.castShadow = true;
    gimbal.add(bustle);

    const ejectPort = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.34), mats.armorDarkFrame);
    ejectPort.position.set(side * 0.30, -0.06, -0.82);
    gimbal.add(ejectPort);

    const brassWindow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.42), mats.brassAmmo);
    brassWindow.position.set(side * 0.29, 0.08, -1.04);
    gimbal.add(brassWindow);

    // Underslung Coaxial 12.7mm Heavy Machine Gun + Laser Rangefinder Box!
    const coaxRec = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.68), mats.weaponGunmetalMatte);
    coaxRec.position.set(-side * 0.34, -0.18, 0.85);
    gimbal.add(coaxRec);
    const coaxBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.05, 8), mats.weaponBarrelSteel);
    coaxBarrel.rotation.x = Math.PI * 0.5;
    coaxBarrel.position.set(-side * 0.34, -0.18, 1.56);
    gimbal.add(coaxBarrel);

    const lrfBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.38), mats.cameraBodyMatte);
    lrfBox.position.set(-side * 0.34, 0.14, 0.98);
    gimbal.add(lrfBox);
    const lrfGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 10), mats.cameraLensFlir);
    lrfGlass.rotation.x = Math.PI * 0.5;
    lrfGlass.position.set(-side * 0.34, 0.14, 1.18);
    gimbal.add(lrfGlass);

    // Fixed Twin Hydro-Pneumatic Recoil Buffer Cylinders (chrome rods slide in/out on recoil!)
    for (const ry of [-0.17, 0.13])
    {
        const bufCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.95, 10), mats.hydraulicBody);
        bufCyl.rotation.x = Math.PI * 0.5;
        bufCyl.position.set(side * 0.26, ry, 1.25);
        gimbal.add(bufCyl);
    }

    // === RECOILING 120mm SMOOTHBORE BARREL & BREECH SLEIGH ===
    const recoilGroup = new THREE.Group();
    recoilGroup.position.set(0, -0.02, 1.18);
    gimbal.add(recoilGroup);

    // Chrome recoil slide guide rods entering the fixed buffer cylinders!
    for (const ry of [-0.15, 0.15])
    {
        const rRod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.88, 10), mats.hydraulicChrome);
        rRod.rotation.x = Math.PI * 0.5;
        rRod.position.set(side * 0.26, ry, 0.32);
        recoilGroup.add(rRod);
    }

    // Reinforced Mantlet Breech Collar & Armored Thermal Jacket
    const breechCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.62, 16), mats.weaponGunmetalMatte);
    breechCollar.rotation.x = Math.PI * 0.5;
    breechCollar.position.z = 0.28;
    breechCollar.castShadow = true;
    recoilGroup.add(breechCollar);

    // Perforated steel heat shroud sleeve around rear barrel section
    const heatShroud = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.175, 0.78, 12), mats.armorDarkFrame);
    heatShroud.rotation.x = Math.PI * 0.5;
    heatShroud.position.z = 0.86;
    recoilGroup.add(heatShroud);

    // Stepped Tapered 120mm Smoothbore Main Cannon Tube!
    const barrelRear = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.140, 1.35, 16), mats.weaponBarrelSteel);
    barrelRear.rotation.x = Math.PI * 0.5;
    barrelRear.position.z = 1.48;
    barrelRear.castShadow = true;
    recoilGroup.add(barrelRear);

    // Authentic Eccentric Bore Evacuator (Fume Extractor) bulge mid-barrel!
    const evac = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.165, 0.54, 16), mats.weaponGunmetalMatte);
    evac.rotation.x = Math.PI * 0.5;
    evac.position.set(0, 0.018, 1.56);
    evac.castShadow = true;
    recoilGroup.add(evac);
    for (const ez of [1.27, 1.85])
    {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.08, 16), mats.weaponChrome);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.set(0, 0.01, ez);
        recoilGroup.add(ring);
    }

    // Forward tapered precision barrel section
    const barrelFront = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.112, 1.18, 16), mats.weaponBarrelSteel);
    barrelFront.rotation.x = Math.PI * 0.5;
    barrelFront.position.z = 2.52;
    barrelFront.castShadow = true;
    recoilGroup.add(barrelFront);

    // Authentic Multi-Baffle Slotted Tank Muzzle Brake!
    const brakeCore = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.46), mats.weaponGunmetalMatte);
    brakeCore.position.z = 3.22;
    brakeCore.castShadow = true;
    recoilGroup.add(brakeCore);
    for (const bz of [3.08, 3.22, 3.36])
    {
        const baffle = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.27, 0.045), mats.armorDarkFrame);
        baffle.position.z = bz;
        recoilGroup.add(baffle);
    }
    // Dark recessed bore hole
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.08, 12), mats.hydraulicHose);
    bore.rotation.x = Math.PI * 0.5;
    bore.position.z = 3.44;
    recoilGroup.add(bore);

    // Muzzle Reference Sensor (MRS) collimating mast on top of barrel tip (real Abrams/Leopard detail!)
    const mrsMast = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.045), mats.weaponChrome);
    mrsMast.position.set(0, 0.16, 2.94);
    recoilGroup.add(mrsMast);
    const mrsMirror = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.03), mats.hazardYellow);
    mrsMirror.position.set(0, 0.24, 2.94);
    recoilGroup.add(mrsMirror);

    const flash = createMuzzleFlash(mats.muzzleFlashOrange, 1.25);
    flash.position.set(0, 0, 3.55);
    recoilGroup.add(flash);

    // Hydraulic elevation actuator piston bridging armPylon -> gimbal!
    const elevHyd = createLiveHydraulic(armPylon, [0, 0.16, 0.44], gimbal, [0, 0.26, 0.92], 0.55, 0.045, mats);

    return {
        mount,
        gimbal,
        recoilGroup,
        flash,
        elevHyd,
        muzzleLocal: new THREE.Vector3(0, 0, 3.56),
        recoil: 0,
        flashTimer: 0
    };
}

/**
 * M41 MLRS / HIMARS 12-Tube Armored Tactical Rocket Pod with Hydraulic Elevation & Blast Cover!
 */
function createM41RocketPod(side, mats)
{
    const base = new THREE.Group();
    base.name = `Titan1_M41_MLRS_${side > 0 ? 'L' : 'R'}`;

    // Bolted steel turntable & elevation clevis pedestal
    const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 1.15), mats.weaponGunmetalMatte);
    pedestal.position.y = 0.09;
    base.add(pedestal);

    for (const tx of [-0.46, 0.46])
    {
        const lug = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.36), mats.armorDarkFrame);
        lug.position.set(tx, 0.26, -0.32);
        base.add(lug);
    }

    // Articulated Elevation Pivot (tilts upward to launch angle when combat begins!)
    const elevPivot = new THREE.Group();
    elevPivot.position.set(0, 0.34, -0.32);
    base.add(elevPivot);

    // Sloped Olive-Drab & Gunmetal Armored Launch Box
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.72, 1.38), mats.weaponOliveDrab);
    box.position.set(0, 0.30, 0.36);
    box.castShadow = true;
    elevPivot.add(box);

    // Corner armored steel reinforcement rails + tactical yellow hazard markings
    for (const cy of [-0.04, 0.64])
    {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(1.03, 0.075, 1.40), mats.weaponGunmetalMatte);
        rail.position.set(0, cy, 0.36);
        elevPivot.add(rail);
    }
    const unitBand = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.10, 0.85), mats.armorCrimson);
    unitBand.position.set(0, 0.50, 0.32);
    elevPivot.add(unitBand);
    const haz = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.065, 0.32), mats.hazardYellow);
    haz.position.set(0, 0.14, 0.72);
    elevPivot.add(haz);

    // Rear angled blast-deflector exhaust louvers
    for (let li = 0; li < 4; li++)
    {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.14), mats.armorDarkFrame);
        louver.position.set(0, 0.08 + li * 0.15, -0.35);
        louver.rotation.x = 0.45;
        elevPivot.add(louver);
    }

    // Front recessed dark launch grid + 12 realistic tactical rocket warheads (white/olive/red-band!)
    const gridPlate = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.64, 0.06), mats.armorDarkFrame);
    gridPlate.position.set(0, 0.30, 1.04);
    elevPivot.add(gridPlate);

    const tubeOffsets = [];
    for (let r = 0; r < 3; r++)
    {
        for (let c = 0; c < 4; c++)
        {
            const tx = -0.32 + c * 0.213;
            const ty = 0.11 + r * 0.19;
            const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.12, 10), mats.hydraulicHose);
            tube.rotation.x = Math.PI * 0.5;
            tube.position.set(tx, ty, 1.03);
            elevPivot.add(tube);

            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.08, 10), mats.weaponChrome);
            body.rotation.x = Math.PI * 0.5;
            body.position.set(tx, ty, 1.04);
            elevPivot.add(body);

            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 10), mats.armorCrimson);
            cone.rotation.x = Math.PI * 0.5;
            cone.position.set(tx, ty, 1.12);
            elevPivot.add(cone);

            tubeOffsets.push(new THREE.Vector3(tx, ty, 1.20));
        }
    }

    // Hinged top armored weather/blast door
    const doorPivot = new THREE.Group();
    doorPivot.position.set(0, 0.66, 1.05);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.065), mats.weaponGunmetalMatte);
    door.position.set(0, -0.34, 0.03);
    doorPivot.add(door);
    const doorWarn = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.07, 0.075), mats.hazardYellow);
    doorWarn.position.set(0, -0.58, 0.03);
    doorPivot.add(doorWarn);
    elevPivot.add(doorPivot);

    // Live hydraulic elevation piston raising the rocket pod!
    const elevHyd = createLiveHydraulic(base, [0, 0.16, 0.36], elevPivot, [0, 0.04, 0.68], 0.42, 0.042, mats);

    return {
        pod: base,
        elevPivot,
        doorPivot,
        elevHyd,
        tubeOffsets,
        nextTube: 0,
        doorAngle: 0,
        elevAngle: 0
    };
}

/*==========================================================================================================================================
                                     TITAN 2 REALISTIC MILITARY WEAPONS (RAVEN GUNSHIP)
==========================================================================================================================================*/

/**
 * GAU-30 6-Barrel 30mm Heavy Rotary Autocannon (A-10 / Apache-Inspired Military Hard-Surface!)
 * Features:
 *   - Armored rotary breech housing + hydraulic drive motor + brass casing ejection port
 *   - 6 spinning steel barrels held by 3 machined clamps, perforated shroud, & slotted rotary muzzle brake
 *   - Armored drum magazine with curved flexible linked-30mm brass ammunition feed chute!
 *   - Live hydraulic elevation piston!
 */
function createGAU30RotaryCannon(mats)
{
    const mount = new THREE.Group();
    mount.name = 'Titan2_GAU30_RotaryCannon';

    // Bolted side sponson bracket attaching flush to Titan 2's starboard hull flank
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.50, 0.92), mats.weaponGunmetalMatte);
    bracket.position.set(0.32, 0.06, -0.10);
    bracket.castShadow = true;
    mount.add(bracket);

    const gimbal = new THREE.Group();
    mount.add(gimbal);

    // Armored Rotary Receiver & Hydraulic Drive Motor Housing
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 1.56), mats.armorStealthSlate);
    housing.position.set(0, 0.0, 0.16);
    housing.castShadow = true;
    gimbal.add(housing);

    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.64, 14), mats.weaponGunmetalMatte);
    motor.rotation.x = Math.PI * 0.5;
    motor.position.set(0, 0.12, -0.78);
    gimbal.add(motor);

    // Brass spent-casing ejection chute on outer flank
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.42), mats.armorDarkFrame);
    chute.position.set(-0.38, -0.14, 0.22);
    chute.rotation.z = 0.35;
    gimbal.add(chute);

    // Heavy Underslung 30mm Drum Magazine + Curved Linked-Brass Ammo Feed Chute!
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.68, 18), mats.weaponOliveDrab);
    drum.rotation.z = Math.PI * 0.5;
    drum.position.set(0.14, -0.56, -0.18);
    drum.castShadow = true;
    gimbal.add(drum);
    for (const dx of [-0.35, 0.35])
    {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.05, 18), mats.weaponGunmetalMatte);
        cap.rotation.z = Math.PI * 0.5;
        cap.position.set(0.14 + dx, -0.56, -0.18);
        gimbal.add(cap);
    }
    const drumStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.08, 18), mats.hazardYellow);
    drumStripe.rotation.z = Math.PI * 0.5;
    drumStripe.position.set(0.14, -0.56, -0.18);
    gimbal.add(drumStripe);

    // Visible linked 30mm brass cartridges curving up from drum into breech!
    for (let bi = 0; bi < 8; bi++)
    {
        const t = bi / 7;
        const a = -0.3 + t * 1.4;
        const round = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.24, 8), mats.brassAmmo);
        round.rotation.x = Math.PI * 0.5;
        round.position.set(-0.24 - Math.sin(a) * 0.14, -0.44 + t * 0.38, 0.05 + t * 0.16);
        gimbal.add(round);
    }

    // Perforated outer cooling shroud collar at front of receiver
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.68, 14), mats.weaponGunmetalMatte);
    shroud.rotation.x = Math.PI * 0.5;
    shroud.position.set(0, -0.02, 1.15);
    gimbal.add(shroud);

    // === SPINNING 6-BARREL 30mm ROTARY CLUSTER ===
    const barrelSpinGroup = new THREE.Group();
    barrelSpinGroup.position.set(0, -0.02, 0.96);
    gimbal.add(barrelSpinGroup);

    const ringR = 0.148;
    for (let i = 0; i < 6; i++)
    {
        const ang = (i / 6) * Math.PI * 2;
        const bx = Math.cos(ang) * ringR;
        const by = Math.sin(ang) * ringR;
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.040, 2.55, 10), mats.weaponBarrelSteel);
        barrel.rotation.x = Math.PI * 0.5;
        barrel.position.set(bx, by, 1.28);
        barrel.castShadow = true;
        barrelSpinGroup.add(barrel);
    }

    // Central drive spindle + 3 machined heavy steel barrel clamps + slotted muzzle clamp!
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 2.35, 10), mats.weaponChrome);
    spindle.rotation.x = Math.PI * 0.5;
    spindle.position.z = 1.18;
    barrelSpinGroup.add(spindle);

    for (const [cz, cr, cl] of [[0.72, 0.21, 0.14], [1.46, 0.20, 0.14], [2.18, 0.20, 0.16], [2.52, 0.215, 0.20]])
    {
        const clamp = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr, cl, 12), mats.weaponGunmetalMatte);
        clamp.rotation.x = Math.PI * 0.5;
        clamp.position.z = cz;
        barrelSpinGroup.add(clamp);
    }

    const flash = createMuzzleFlash(mats.muzzleFlashOrange, 1.0);
    flash.position.set(0, -0.02, 3.68);
    gimbal.add(flash);

    const elevHyd = createLiveHydraulic(bracket, [-0.18, -0.22, 0.18], gimbal, [0.16, -0.26, 0.72], 0.56, 0.04, mats);

    return {
        mount,
        gimbal,
        barrelSpinGroup,
        flash,
        elevHyd,
        muzzleLocal: new THREE.Vector3(0, -0.02, 3.66),
        spinSpeed: 0,
        flashTimer: 0
    };
}

/**
 * Twin-Barrel 35mm Rheinmetall/Skyranger Heavy Fluted Autocannon (Port Weapon System for Titan 2!)
 * Features:
 *   - Sloped stealth armored mantlet turret + side-mounted flat phased-array target-tracking micro-radar
 *   - Dual-feed armored 35mm ammunition canisters w/ brass cartridge belts
 *   - Twin independently recoiling fluted 35mm barrels with perforated cooling jackets, twin chrome recoil
 *     buffers, and AHEAD programmable airburst muzzle-velocity radar rings at barrel tips!
 */
function createTwin35mmAutocannon(mats)
{
    const mount = new THREE.Group();
    mount.name = 'Titan2_Twin35mm_Skyranger';

    // Bolted port sponson mounting pylon
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.50, 0.92), mats.weaponGunmetalMatte);
    bracket.position.set(-0.32, 0.06, -0.10);
    bracket.castShadow = true;
    mount.add(bracket);

    const gimbal = new THREE.Group();
    mount.add(gimbal);

    // Sloped stealth faceted turret receiver box
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.62, 1.72), mats.armorStealthSlate);
    receiver.position.set(0, 0, 0.22);
    receiver.castShadow = true;
    gimbal.add(receiver);

    // Top sloped armor cowling + side flat tracking radar panel (AESA fire-control plate!)
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 1.48), mats.weaponGunmetalMatte);
    cowl.position.set(0, 0.34, 0.18);
    gimbal.add(cowl);

    const radarPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.56), mats.weaponOliveDrab);
    radarPlate.position.set(0.40, 0.06, 0.42);
    gimbal.add(radarPlate);
    const radarBezel = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.60), mats.armorDarkFrame);
    radarBezel.position.set(0.37, 0.06, 0.42);
    gimbal.add(radarBezel);

    // Dual armored 35mm ammo hoppers mounted at rear-bottom with visible brass links
    const hopper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.84), mats.weaponOliveDrab);
    hopper.position.set(0, -0.18, -0.84);
    hopper.castShadow = true;
    gimbal.add(hopper);
    const ammoStrip = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.10, 0.42), mats.brassAmmo);
    ammoStrip.position.set(0, -0.02, -0.68);
    gimbal.add(ammoStrip);

    // === TWIN RECOILING 35mm FLUTED BARREL ASSEMBLIES ===
    const barrels = [];
    for (const bx of [-0.18, 0.18])
    {
        const recoilGroup = new THREE.Group();
        recoilGroup.position.set(bx, 0.02, 1.06);
        gimbal.add(recoilGroup);

        // Twin chrome hydro-pneumatic recoil cylinders hugging each barrel breech
        const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.72, 10), mats.hydraulicChrome);
        buf.rotation.x = Math.PI * 0.5;
        buf.position.set(0, -0.14, 0.34);
        recoilGroup.add(buf);

        // Perforated outer cooling jacket
        const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.130, 0.92, 10), mats.weaponGunmetalMatte);
        jacket.rotation.x = Math.PI * 0.5;
        jacket.position.z = 0.48;
        jacket.castShadow = true;
        recoilGroup.add(jacket);

        // Cooling fin rings along rear jacket
        for (let fi = 0; fi < 5; fi++)
        {
            const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.138, 0.04, 12), mats.armorDarkFrame);
            fin.rotation.x = Math.PI * 0.5;
            fin.position.z = 0.16 + fi * 0.17;
            recoilGroup.add(fin);
        }

        // Precision 35mm fluted steel barrel
        const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.072, 1.72, 12), mats.weaponBarrelSteel);
        tube.rotation.x = Math.PI * 0.5;
        tube.position.z = 1.68;
        tube.castShadow = true;
        recoilGroup.add(tube);

        // Authentic AHEAD programmable airburst muzzle-velocity radar collar + slotted flash hider!
        const ahead = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.28, 12), mats.weaponGunmetalMatte);
        ahead.rotation.x = Math.PI * 0.5;
        ahead.position.z = 2.48;
        recoilGroup.add(ahead);
        const coilBand = new THREE.Mesh(new THREE.CylinderGeometry(0.094, 0.094, 0.05, 12), mats.weaponCopperShroud);
        coilBand.rotation.x = Math.PI * 0.5;
        coilBand.position.z = 2.48;
        recoilGroup.add(coilBand);

        const flash = createMuzzleFlash(mats.muzzleFlashOrange, 0.85);
        flash.position.set(0, 0, 2.74);
        recoilGroup.add(flash);

        barrels.push({
            recoilGroup,
            flash,
            muzzleLocal: new THREE.Vector3(0, 0, 2.72),
            recoil: 0,
            flashTimer: 0
        });
    }

    const elevHyd = createLiveHydraulic(bracket, [0.18, -0.22, 0.18], gimbal, [-0.16, -0.26, 0.72], 0.56, 0.04, mats);

    return { mount, gimbal, barrels, elevHyd, nextBarrel: 0 };
}

/**
 * Compact Stabilized 20mm Under-Chin Remote Weapon Station (RWS) w/ offset ammo box & micro-FLIR optic!
 */
function createChin20mmRWS(mats)
{
    const yawPivot = new THREE.Group();
    yawPivot.name = 'Titan2_Chin20mm_RWS';

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.30, 0.14, 14), mats.weaponGunmetalMatte);
    yawPivot.add(ring);

    const pitchPivot = new THREE.Group();
    pitchPivot.position.y = -0.16;
    yawPivot.add(pitchPivot);

    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.68), mats.armorDarkFrame);
    rec.position.z = 0.08;
    pitchPivot.add(rec);

    // Side offset 20mm ammunition box + tiny brass feed belt
    const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 0.34), mats.weaponOliveDrab);
    ammoBox.position.set(-0.24, -0.02, 0.04);
    pitchPivot.add(ammoBox);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.16), mats.brassAmmo);
    belt.position.set(-0.15, 0.02, 0.06);
    pitchPivot.add(belt);

    // Co-mounted micro optical sensor box on opposite side
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.24), mats.cameraBodyMatte);
    optic.position.set(0.22, 0.02, 0.12);
    pitchPivot.add(optic);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.04, 10), mats.cameraLensOptical);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0.22, 0.02, 0.24);
    pitchPivot.add(lens);

    // Single precision 20mm barrel with perforated shroud & slotted muzzle brake
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.046, 1.18, 10), mats.weaponBarrelSteel);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.set(0, 0, 0.86);
    pitchPivot.add(barrel);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.16, 8), mats.weaponGunmetalMatte);
    brake.rotation.x = Math.PI * 0.5;
    brake.position.set(0, 0, 1.46);
    pitchPivot.add(brake);

    const flash = createMuzzleFlash(mats.muzzleFlashOrange, 0.55);
    flash.position.set(0, 0, 1.58);
    pitchPivot.add(flash);

    return { yawPivot, pitchPivot, flash, muzzleLocal: new THREE.Vector3(0, 0, 1.58), flashTimer: 0 };
}

/*==========================================================================================================================================
                                                 BUILD RIGGED & ARMED TITAN ASSEMBLY
==========================================================================================================================================*/

export function buildArmedTitan(titanId, mats)
{
    const spec = TITAN_GEOMETRY_DATA[titanId];
    if (!spec) throw new Error(`Unknown titanId: ${titanId}`);
    const piv = spec.pivots;

    const root = new THREE.Group();
    root.name = titanId === 'titan1' ? 'Titan_1_Vanguard_Siege' : 'Titan_2_Raven_Gunship';

    const pelvisY = piv.hipR[1];
    const pelvisZ = piv.hipR[2];
    const pelvisPivot = new THREE.Group();
    pelvisPivot.name = 'PelvisPivot';
    pelvisPivot.position.set(0, pelvisY, pelvisZ);
    root.add(pelvisPivot);

    const torsoPivot = new THREE.Group();
    torsoPivot.name = 'TorsoPivot';
    torsoPivot.position.set(0, 0.42, 0);
    pelvisPivot.add(torsoPivot);

    const torsoOriginWorld  = [0, pelvisY + 0.42, pelvisZ];
    const pelvisOriginWorld = [0, pelvisY, pelvisZ];
    const toLocal = (w, origin) => [w[0] - origin[0], w[1] - origin[1], w[2] - origin[2]];

    // Array of ALL live dynamically telescoping hydraulics updated every single frame!
    const liveHydraulics = [];

    // Build Left & Right Articulated Forward-Knee Bipedal Leg Chains (+Z Forward) + 6 Live Leg Hydraulics!
    const buildLegChain = (isRight) =>
    {
        const sKey = isRight ? 'R' : 'L';
        const side = isRight ? -1 : 1; // Stored half is +X (Left = side 1); Right (-X) is mirrored (side -1)
        const sx   = isRight ? -1 : 1;
        const hW = piv['hip' + sKey];
        const kW = piv['knee' + sKey];
        const aW = piv['ankle' + sKey];

        const hipPivot = new THREE.Group();
        hipPivot.name = `HipPivot_${sKey}`;
        hipPivot.position.set(...toLocal(hW, pelvisOriginWorld));
        pelvisPivot.add(hipPivot);

        const kneePivot = new THREE.Group();
        kneePivot.name = `KneePivot_${sKey}`;
        kneePivot.position.set(...toLocal(kW, hW));
        hipPivot.add(kneePivot);

        const anklePivot = new THREE.Group();
        anklePivot.name = `AnklePivot_${sKey}`;
        anklePivot.position.set(...toLocal(aW, kW));
        kneePivot.add(anklePivot);

        for (const part of spec.parts)
        {
            if (part.slot === 'legHip' || part.slot === 'legThigh')
            {
                hipPivot.add(buildPartMeshes(part, side, hW, mats, titanId));
            }
            else if (part.slot === 'legKnee')
            {
                kneePivot.add(buildPartMeshes(part, side, kW, mats, titanId));
            }
            else if (part.slot === 'legAnkle' || part.slot === 'legFoot')
            {
                anklePivot.add(buildPartMeshes(part, side, aW, mats, titanId));
            }
        }

        // === 1. COMPACT OUTER HIP-JOINT HYDRAULIC ACTUATOR (right outside outer hip flank, 0% clipping!) ===
        liveHydraulics.push(createLiveHydraulic(
            pelvisPivot, toLocal([sx * 1.38, 4.02,  0.04], pelvisOriginWorld),
            hipPivot,    toLocal([sx * 1.68, 3.04,  0.20], hW),
            1.04, 0.060, mats,
            [-sx * 0.42, -0.06, -0.08], [-sx * 0.22, 0, -0.04]
        ));

        // === 2. OUTER THIGH-TO-SHIN MAIN KNEE ACTUATOR (hugs outer leg channel tightly, 0% clipping!) ===
        liveHydraulics.push(createLiveHydraulic(
            hipPivot,   toLocal([sx * 1.66, 2.86,  0.10], hW),
            anklePivot, toLocal([sx * 1.78, 1.38,  0.02], aW),
            1.50, 0.080, mats,
            [-sx * 0.18, 0, 0], [-sx * 0.20, 0, 0]
        ));

        // === 3. INNER THIGH-TO-SHIN TWIN KNEE ACTUATOR (symmetrical inner flank, 0% clipping!) ===
        liveHydraulics.push(createLiveHydraulic(
            hipPivot,   toLocal([sx * 0.62, 2.80,  0.20], hW),
            anklePivot, toLocal([sx * 0.64, 1.38,  0.10], aW),
            1.44, 0.064, mats,
            [sx * 0.24, 0, 0], [sx * 0.24, 0, 0]
        ));

        // === 4. LOWER SHIN ACHILLES / ANKLE DAMPER HYDRAULIC (hugs outer-rear shin down to heel!) ===
        const outerCalfTop = toLocal([sx * 1.78, 1.56, 0.28], aW);
        const outerCalfBot = toLocal([sx * 1.84, 0.42, 0.84], aW);
        anklePivot.add(createCalfDamperStrut(outerCalfTop, outerCalfBot, 0.062, mats));
        for (const pt of [outerCalfTop, outerCalfBot])
        {
            const lug = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.12), mats.weaponGunmetalMatte);
            lug.position.set(pt[0] - sx * 0.09, pt[1], pt[2]);
            anklePivot.add(lug);
        }

        const footProbe = new THREE.Object3D();
        footProbe.position.set(0, -aW[1], 0.87 - aW[2]);
        anklePivot.add(footProbe);

        return { hipPivot, kneePivot, anklePivot, footProbe, wasPlanted: true };
    };

    const legR = buildLegChain(true);
    const legL = buildLegChain(false);

    // Attach Pelvis & Torso extracted Blender parts
    for (const part of spec.parts)
    {
        if (part.slot === 'pelvis')
        {
            pelvisPivot.add(buildPartMeshes(part, 1, pelvisOriginWorld, mats, titanId));
            if (part.mirrorX) pelvisPivot.add(buildPartMeshes(part, -1, pelvisOriginWorld, mats, titanId));
        }
        else if (part.slot === 'torso')
        {
            torsoPivot.add(buildPartMeshes(part, 1, torsoOriginWorld, mats, titanId));
            if (part.mirrorX) torsoPivot.add(buildPartMeshes(part, -1, torsoOriginWorld, mats, titanId));
        }
    }

    const toTorsoLocal = (wx, wy, wz) => toLocal([wx, wy, wz], torsoOriginWorld);
    const weapons = {};
    const droneCameras = [];

    if (titanId === 'titan1')
    {
        // === TITAN 1 ("VANGUARD SIEGE"): Dual M280 120mm ETC Heavy Cannons + Dual M41 MLRS Rocket Pods ===
        const cannonR = createM280HeavyCannon(-1, mats);
        cannonR.mount.position.set(...toTorsoLocal(-2.36, 4.42, -0.76));
        torsoPivot.add(cannonR.mount);
        liveHydraulics.push(cannonR.elevHyd);

        const cannonL = createM280HeavyCannon(1, mats);
        cannonL.mount.position.set(...toTorsoLocal(2.36, 4.42, -0.76));
        torsoPivot.add(cannonL.mount);
        liveHydraulics.push(cannonL.elevHyd);

        const podR = createM41RocketPod(-1, mats);
        podR.pod.position.set(...toTorsoLocal(-1.86, 6.12, -0.92));
        torsoPivot.add(podR.pod);
        liveHydraulics.push(podR.elevHyd);

        const podL = createM41RocketPod(1, mats);
        podL.pod.position.set(...toTorsoLocal(1.86, 6.12, -0.92));
        torsoPivot.add(podL.pod);
        liveHydraulics.push(podL.elevHyd);

        // === FLUSH-MOUNTED DRONE CAMERA GIMBALS ON TITAN 1 (ZERO STICKS / ZERO POLES!) ===
        // 1. Low-profile armored EO/IR Drone Gimbal bolted DIRECTLY FLUSH onto Titan 1's front nose bevel!
        const noseTurretPad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.44), mats.weaponGunmetalMatte);
        noseTurretPad.position.set(...toTorsoLocal(0, 5.10, 1.48));
        noseTurretPad.castShadow = true;
        torsoPivot.add(noseTurretPad);
        const chinCam = createDroneCameraGimbal(0.74, mats, false);
        chinCam.base.position.set(...toTorsoLocal(0, 5.00, 1.66));
        torsoPivot.add(chinCam.base);
        droneCameras.push({ cam: chinCam, yawRange: 0.72, speed: 0.85, phase: 0.0 });

        // 2. Low-profile Roof Commander's CITV Drone Gimbal bolted DIRECTLY FLUSH onto Cube.006 roof (NO STICK!)
        const mastCam = createDroneCameraGimbal(0.76, mats, true);
        mastCam.base.position.set(...toTorsoLocal(0.78, 5.82, -0.35));
        torsoPivot.add(mastCam.base);
        droneCameras.push({ cam: mastCam, yawRange: 1.35, speed: 1.25, phase: 1.4 });

        // Dual Situational-Awareness Micro Drone Domes seated FLUSH on Cube.006 roof (Y = 5.653)!
        for (const dx of [-0.80, 0.80])
        {
            const dome = createMicroDroneDome(mats);
            dome.position.set(...toTorsoLocal(dx, 5.66, 0.35));
            torsoPivot.add(dome);
        }

        // Armored recessed optical sensor slit on Titan 1's front brow
        const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.10), mats.weaponGunmetalMatte);
        visorFrame.position.set(...toTorsoLocal(0, 5.44, 0.98));
        torsoPivot.add(visorFrame);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.12, 0.12), mats.cameraLensFlir);
        visor.position.set(...toTorsoLocal(0, 5.44, 1.00));
        torsoPivot.add(visor);

        // Twin rear exhaust turbine heat louvers
        for (const rx of [-0.58, 0.58])
        {
            const vent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), mats.weaponGunmetalMatte);
            vent.position.set(...toTorsoLocal(rx, 5.55, -2.58));
            torsoPivot.add(vent);
            const core = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.38, 0.10), mats.amberGlow);
            core.position.set(...toTorsoLocal(rx, 5.55, -2.69));
            torsoPivot.add(core);
        }

        weapons.type = 'titan1';
        weapons.cannonR = cannonR;
        weapons.cannonL = cannonL;
        weapons.podR = podR;
        weapons.podL = podL;
    }
    else
    {
        // === TITAN 2 ("RAVEN GUNSHIP"): Starboard GAU-30 Rotary + Port Twin 35mm Skyranger + Chin 20mm RWS ===
        const gatlingR = createGAU30RotaryCannon(mats);
        gatlingR.mount.position.set(...toTorsoLocal(-2.26, 4.72, -0.30));
        torsoPivot.add(gatlingR.mount);
        liveHydraulics.push(gatlingR.elevHyd);

        const twin35L = createTwin35mmAutocannon(mats);
        twin35L.mount.position.set(...toTorsoLocal(2.26, 4.74, -0.30));
        torsoPivot.add(twin35L.mount);
        liveHydraulics.push(twin35L.elevHyd);

        // Compact belly-mounted 20mm Chin RWS bolted FLUSH under Cube.005 forward chin lip (NO protruding bar!)
        const chin = createChin20mmRWS(mats);
        chin.yawPivot.position.set(...toTorsoLocal(0, 3.94, 0.94));
        torsoPivot.add(chin.yawPivot);

        // === FLUSH-MOUNTED DRONE CAMERA GIMBALS ON TITAN 2 (ZERO STICKS / ZERO POLES!) ===
        // 1. Primary EO/IR Drone Gimbal bolted DIRECTLY FLUSH under Titan 2's overhanging stealth brow!
        const noseCam = createDroneCameraGimbal(0.76, mats, false);
        noseCam.base.position.set(...toTorsoLocal(-0.82, 5.04, 1.06));
        torsoPivot.add(noseCam.base);
        droneCameras.push({ cam: noseCam, yawRange: 0.78, speed: 0.95, phase: 0.6 });

        // 2. Low-profile Commander's Roof Drone Gimbal bolted DIRECTLY FLUSH onto Cube.005 center deck (NO STICK!)
        const mastCam = createDroneCameraGimbal(0.78, mats, true);
        mastCam.base.position.set(...toTorsoLocal(0, 5.29, 0.22));
        torsoPivot.add(mastCam.base);
        droneCameras.push({ cam: mastCam, yawRange: 1.55, speed: 1.40, phase: 2.1 });

        // Dual Panoramic Micro Drone Domes seated FLUSH on Cube.005 forward top deck (Y = 5.629)!
        for (const dx of [-1.40, 1.40])
        {
            const dome = createMicroDroneDome(mats);
            dome.position.set(...toTorsoLocal(dx, 5.63, 0.80));
            torsoPivot.add(dome);
        }

        // Recessed multi-coated armored optical cockpit visor on Titan 2's front face
        const visorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.24, 0.10), mats.weaponGunmetalMatte);
        visorFrame.position.set(...toTorsoLocal(0, 5.04, 1.22));
        torsoPivot.add(visorFrame);
        const visor = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.13, 0.12), mats.cameraLensOptical);
        visor.position.set(...toTorsoLocal(0, 5.04, 1.24));
        torsoPivot.add(visor);

        // Twin rear stealth exhaust vents
        for (const rx of [-0.74, 0.74])
        {
            const vent = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.44, 0.26), mats.weaponGunmetalMatte);
            vent.position.set(...toTorsoLocal(rx, 4.98, -1.96));
            torsoPivot.add(vent);
            const core = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.10), mats.cyanGlow);
            core.position.set(...toTorsoLocal(rx, 4.98, -2.08));
            torsoPivot.add(core);
        }

        weapons.type = 'titan2';
        weapons.gatlingR = gatlingR;
        weapons.twin35L = twin35L;
        weapons.chin = chin;
    }

    // Initialize hydraulic orientations immediately in rest pose
    root.updateMatrixWorld(true);
    updateLiveHydraulics(liveHydraulics);

    return {
        id: titanId,
        root,
        pelvisPivot,
        torsoPivot,
        legR,
        legL,
        weapons,
        droneCameras,
        liveHydraulics,
        basePelvisY: pelvisY,
        basePelvisZ: pelvisZ,
        walkPhase: titanId === 'titan2' ? Math.PI * 0.55 : 0,
        fireCooldown: 0,
        salvoStep: 0
    };
}

/*==========================================================================================================================================
                                 CLOSED-FORM 2-BONE ANALYTIC IK WALK CYCLE & COMBAT ANIMATION ENGINE
==========================================================================================================================================*/

const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();

const IK_HIP_Y   = 3.59263;
const IK_HIP_Z   = -0.23417;
const IK_ANKLE_Y = 1.76434;
const IK_ANKLE_Z = 0.17816;
const IK_FOOT_Y  = 0.0;
const IK_FOOT_Z  = 0.870;

const IK_L1 = Math.hypot(IK_ANKLE_Y - IK_HIP_Y, IK_ANKLE_Z - IK_HIP_Z);
const IK_L2 = Math.hypot(IK_FOOT_Y - IK_ANKLE_Y, IK_FOOT_Z - IK_ANKLE_Z);
const IK_REST_A1 = Math.atan2(IK_ANKLE_Z - IK_HIP_Z, -(IK_ANKLE_Y - IK_HIP_Y));
const IK_REST_A2 = Math.atan2(IK_FOOT_Z - IK_ANKLE_Z, -(IK_FOOT_Y - IK_ANKLE_Y));

export const TITAN_GAIT_OMEGA   = 2.60;
export const TITAN_STRIDE_LEN   = 1.65;
export const TITAN_GROUND_SPEED = TITAN_STRIDE_LEN / (Math.PI / TITAN_GAIT_OMEGA);

function solveForwardKneeIK(leg, pelvisY, hipZ, footY, footZ)
{
    const ty = footY - pelvisY;
    const tz = footZ - hipZ;
    const maxReach = IK_L1 + IK_L2 - 0.03;
    const D = Math.min(maxReach, Math.max(0.45, Math.hypot(ty, tz)));

    const targetA = Math.atan2(tz, -ty);
    const cosB = Math.max(-1, Math.min(1, (IK_L1 * IK_L1 + D * D - IK_L2 * IK_L2) / (2 * IK_L1 * D)));
    const cosC = Math.max(-1, Math.min(1, (IK_L1 * IK_L1 + IK_L2 * IK_L2 - D * D) / (2 * IK_L1 * IK_L2)));

    const a1 = targetA + Math.acos(cosB);
    const a2 = a1 - (Math.PI - Math.acos(cosC));

    const hipRotX = -(a1 - IK_REST_A1);
    const ankleRotX = -(a2 - IK_REST_A2) - hipRotX;

    leg.hipPivot.rotation.x = hipRotX;
    leg.kneePivot.rotation.x = 0;
    leg.anklePivot.rotation.x = ankleRotX;
}

function sampleFootTrajectory(phi, strideScale = 1.0)
{
    const q = ((phi % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    // Centered cleanly under the hip joint (hipZ = -0.234) so leg extends equally FORWARD (+0.68) AND BACKWARD (-0.96)!
    const zCenter = -0.14;
    const halfStep = (TITAN_STRIDE_LEN * 0.5) * strideScale;
    const zFront = zCenter + halfStep;
    const zBack  = zCenter - halfStep;

    if (q < Math.PI)
    {
        const u = q / Math.PI;
        return { planted: true, y: 0.0, z: zFront - (zFront - zBack) * u };
    }
    else
    {
        const u = (q - Math.PI) / Math.PI;
        const s = 0.5 - 0.5 * Math.cos(u * Math.PI);
        const lift = Math.pow(Math.sin(u * Math.PI), 0.90) * 0.48 * strideScale;
        return { planted: false, y: lift, z: zBack + (zFront - zBack) * s };
    }
}

export function updateTitanAnimation(titan, dt, elapsed, config, callbacks = {})
{
    const {
        mode = 'walk',
        walkSpeed = 1.0,
        manualPhase = null,
        fireRequested = false,
        autoFire = false,
        targetPos = null,
        targetDisrupted = false
    } = config;

    const isWalking = (mode === 'walk' || mode === 'combat_walk');
    const isCombat  = (mode === 'combat_walk' || mode === 'stance' || fireRequested || autoFire);

    // Compute smooth tactical target tracking yaw & elevation pitch toward fleeing/weaving vehicles!
    let targetYaw = null;
    let targetPitch = null;
    if (targetPos && isCombat)
    {
        const dx = targetPos.x - titan.root.position.x;
        const dy = (targetPos.y + 1.0) - 4.7;
        const dz = Math.max(2.0, targetPos.z - titan.root.position.z);
        const rawYaw = Math.atan2(dx, dz);
        const rawPitch = -Math.atan2(dy, Math.hypot(dx, dz));
        // Thermal smoke or EMP pulse blinds drone FLIR lock -> wide scatter jitter!
        const jitterYaw   = targetDisrupted ? Math.sin(elapsed * 9.5 + (titan.id === 'titan2' ? 2 : 0)) * 0.34 : 0;
        const jitterPitch = targetDisrupted ? Math.cos(elapsed * 8.0) * 0.16 : 0;
        targetYaw   = Math.max(-0.68, Math.min(0.68, rawYaw + jitterYaw));
        targetPitch = Math.max(-0.12, Math.min(0.36, rawPitch + jitterPitch));
    }

    if (manualPhase !== null) titan.walkPhase = manualPhase;
    else if (isWalking) titan.walkPhase += dt * TITAN_GAIT_OMEGA * walkSpeed;

    const phi = titan.walkPhase;

    if (isWalking)
    {
        const strideScale = Math.min(1.04, 0.86 + 0.14 * walkSpeed);
        const pelvisY = 3.55 + 0.08 * Math.abs(Math.sin(phi));
        const swayX = Math.sin(phi) * 0.12 * strideScale;
        const hipRoll = Math.sin(phi) * 0.030 * strideScale;
        const hipYaw = -Math.cos(phi) * 0.045 * strideScale;

        titan.pelvisPivot.position.set(swayX, pelvisY, titan.basePelvisZ);
        titan.pelvisPivot.rotation.set(0.035 * strideScale, hipYaw, hipRoll);

        const fL = sampleFootTrajectory(phi, strideScale);
        const fR = sampleFootTrajectory(phi + Math.PI, strideScale);
        solveForwardKneeIK(titan.legL, pelvisY, titan.basePelvisZ, fL.y, fL.z);
        solveForwardKneeIK(titan.legR, pelvisY, titan.basePelvisZ, fR.y, fR.z);

        const combatSweep = targetYaw !== null
            ? targetYaw
            : (isCombat ? Math.sin(elapsed * 0.85 + (titan.id === 'titan2' ? 1.1 : 0)) * 0.24 : 0);
        const desiredTorsoY = Math.cos(phi) * 0.09 * strideScale + combatSweep;
        titan.torsoPivot.rotation.y += (desiredTorsoY - titan.torsoPivot.rotation.y) * Math.min(1, dt * 6.0);
        titan.torsoPivot.rotation.x = -0.02 * strideScale + Math.sin(phi * 2) * 0.012 * strideScale;
        titan.torsoPivot.rotation.z = -hipRoll * 0.65;

        titan.root.updateMatrixWorld(true);

        if (callbacks.onFootstep)
        {
            if (fL.planted && !titan.legL.wasPlanted)
            {
                titan.legL.footProbe.getWorldPosition(_tmpVec);
                callbacks.onFootstep(_tmpVec.x, _tmpVec.z);
            }
            if (fR.planted && !titan.legR.wasPlanted)
            {
                titan.legR.footProbe.getWorldPosition(_tmpVec);
                callbacks.onFootstep(_tmpVec.x, _tmpVec.z);
            }
        }
        titan.legL.wasPlanted = fL.planted;
        titan.legR.wasPlanted = fR.planted;
    }
    else if (mode === 'stance')
    {
        const breathe = Math.sin(elapsed * 2.1) * 0.025;
        const pelvisY = 3.28 + breathe;
        titan.pelvisPivot.position.set(0, pelvisY, titan.basePelvisZ);
        titan.pelvisPivot.rotation.set(0.03, -0.06, 0);

        solveForwardKneeIK(titan.legL, pelvisY, titan.basePelvisZ, 0.0, 0.36);
        solveForwardKneeIK(titan.legR, pelvisY, titan.basePelvisZ, 0.0, -0.46);

        const desiredStanceY = targetYaw !== null
            ? targetYaw
            : Math.sin(elapsed * 0.95 + (titan.id === 'titan2' ? 1.5 : 0)) * 0.34;
        titan.torsoPivot.rotation.y += (desiredStanceY - titan.torsoPivot.rotation.y) * Math.min(1, dt * 6.0);
        titan.torsoPivot.rotation.x = 0.02 + breathe * 0.4;
        titan.torsoPivot.rotation.z = 0;
    }
    else
    {
        const breathe = Math.sin(elapsed * 1.8 + (titan.id === 'titan2' ? 0.9 : 0));
        const pelvisY = 3.58 + breathe * 0.028;
        titan.pelvisPivot.position.set(0, pelvisY, titan.basePelvisZ);
        titan.pelvisPivot.rotation.set(0, 0, 0);

        solveForwardKneeIK(titan.legL, pelvisY, titan.basePelvisZ, 0.0, 0.02);
        solveForwardKneeIK(titan.legR, pelvisY, titan.basePelvisZ, 0.0, 0.02);

        titan.torsoPivot.rotation.y = Math.sin(elapsed * 0.55) * 0.14;
        titan.torsoPivot.rotation.x = breathe * 0.015;
        titan.torsoPivot.rotation.z = 0;
    }

    // =========================================================================
    // STABILIZED DRONE CAMERA GIMBAL TRACKING (Smooth independent EO/IR scanning!)
    // =========================================================================
    for (const dc of titan.droneCameras)
    {
        if (targetYaw !== null && !targetDisrupted)
        {
            dc.cam.yawPivot.rotation.y = (targetYaw - titan.torsoPivot.rotation.y) * 0.85;
            dc.cam.pitchPivot.rotation.x = targetPitch;
        }
        else
        {
            dc.cam.yawPivot.rotation.y = Math.sin(elapsed * dc.speed + dc.phase) * dc.yawRange - titan.torsoPivot.rotation.y * 0.45;
            dc.cam.pitchPivot.rotation.x = 0.08 + Math.sin(elapsed * dc.speed * 1.45 + dc.phase) * 0.22;
        }
    }

    // =========================================================================
    // REALISTIC WEAPON ELEVATION, RECOIL, ELEVATING ROCKET PODS & LIVE SALVOS!
    // =========================================================================
    const w = titan.weapons;
    const shouldFire = isCombat && (mode === 'combat_walk' || mode === 'stance' || fireRequested || autoFire);
    titan.fireCooldown = Math.max(0, titan.fireCooldown - dt * (targetDisrupted ? 0.45 : 1.0));
    const aimPitch = targetPitch !== null
        ? targetPitch
        : (isCombat ? (-0.04 + Math.sin(elapsed * 1.35) * 0.055) : 0.06);

    if (w.type === 'titan1')
    {
        w.cannonL.gimbal.rotation.x = aimPitch;
        w.cannonR.gimbal.rotation.x = aimPitch;

        // Smoothly elevate MLRS rocket pods upward & flip open armored weather doors during combat!
        const targetDoor = shouldFire ? -1.88 : 0.0;
        const targetElev = shouldFire ? -0.26 : 0.0; // Negative X tilts front of pod UPWARD (+Y) for launch!
        for (const pod of [w.podL, w.podR])
        {
            pod.doorAngle += (targetDoor - pod.doorAngle) * Math.min(1, dt * 6.0);
            pod.elevAngle += (targetElev - pod.elevAngle) * Math.min(1, dt * 3.8);
            pod.doorPivot.rotation.x = pod.doorAngle;
            pod.elevPivot.rotation.x = pod.elevAngle;
        }

        if (shouldFire && titan.fireCooldown <= 0)
        {
            const step = titan.salvoStep++;
            if (step % 3 < 2)
            {
                const gun = (step % 2 === 0) ? w.cannonR : w.cannonL;
                gun.recoil = 0.56;
                gun.flashTimer = 0.095;
                if (callbacks.onSpawnProjectile)
                {
                    gun.recoilGroup.updateMatrixWorld(true);
                    const origin = gun.muzzleLocal.clone().applyMatrix4(gun.recoilGroup.matrixWorld);
                    _tmpDir.set(0, 0, 1).transformDirection(gun.recoilGroup.matrixWorld).normalize();
                    callbacks.onSpawnProjectile(origin, _tmpDir, 'cannon120');
                }
                titan.fireCooldown = 0.52;
            }
            else if (Math.abs(w.podL.doorAngle) > 1.2)
            {
                for (const pod of [w.podL, w.podR])
                {
                    const tubePos = pod.tubeOffsets[pod.nextTube % pod.tubeOffsets.length];
                    pod.nextTube++;
                    if (callbacks.onSpawnProjectile)
                    {
                        pod.elevPivot.updateMatrixWorld(true);
                        const origin = tubePos.clone().applyMatrix4(pod.elevPivot.matrixWorld);
                        _tmpDir.set(0, 0.14, 1).transformDirection(pod.elevPivot.matrixWorld).normalize();
                        callbacks.onSpawnProjectile(origin, _tmpDir, 'missile');
                    }
                }
                titan.fireCooldown = 0.60;
            }
        }

        for (const gun of [w.cannonL, w.cannonR])
        {
            gun.recoil = Math.max(0, gun.recoil - dt * 2.1);
            gun.recoilGroup.position.z = 1.18 - gun.recoil;
            gun.flashTimer = Math.max(0, gun.flashTimer - dt);
            gun.flash.visible = gun.flashTimer > 0;
            if (gun.flash.visible) gun.flash.rotation.z = elapsed * 48;
        }
    }
    else
    {
        w.gatlingR.gimbal.rotation.x = aimPitch;
        w.twin35L.gimbal.rotation.x = aimPitch * 0.90;
        w.chin.yawPivot.rotation.y = Math.sin(elapsed * 1.85) * 0.44;
        w.chin.pitchPivot.rotation.x = aimPitch + 0.06;

        const targetSpin = shouldFire ? 28.0 : 0.6;
        w.gatlingR.spinSpeed += (targetSpin - w.gatlingR.spinSpeed) * Math.min(1, dt * 4.5);
        w.gatlingR.barrelSpinGroup.rotation.z += dt * w.gatlingR.spinSpeed;

        if (shouldFire && titan.fireCooldown <= 0)
        {
            const step = titan.salvoStep++;
            w.gatlingR.flashTimer = 0.055;
            if (callbacks.onSpawnProjectile)
            {
                w.gatlingR.gimbal.updateMatrixWorld(true);
                const origin = w.gatlingR.muzzleLocal.clone().applyMatrix4(w.gatlingR.gimbal.matrixWorld);
                _tmpDir.set((Math.random() - 0.5) * 0.028, (Math.random() - 0.5) * 0.028, 1)
                    .transformDirection(w.gatlingR.gimbal.matrixWorld).normalize();
                callbacks.onSpawnProjectile(origin, _tmpDir, 'gatling');
            }

            if (step % 3 === 0)
            {
                // Alternating 35mm Skyranger twin-barrel autocannon punch!
                const b = w.twin35L.barrels[w.twin35L.nextBarrel % 2];
                w.twin35L.nextBarrel++;
                b.recoil = 0.34;
                b.flashTimer = 0.085;
                if (callbacks.onSpawnProjectile)
                {
                    b.recoilGroup.updateMatrixWorld(true);
                    const origin = b.muzzleLocal.clone().applyMatrix4(b.recoilGroup.matrixWorld);
                    _tmpDir.set(0, 0, 1).transformDirection(b.recoilGroup.matrixWorld).normalize();
                    callbacks.onSpawnProjectile(origin, _tmpDir, 'autocannon35');
                }
            }
            if (step % 4 === 1)
            {
                w.chin.flashTimer = 0.05;
                if (callbacks.onSpawnProjectile)
                {
                    w.chin.pitchPivot.updateMatrixWorld(true);
                    const origin = w.chin.muzzleLocal.clone().applyMatrix4(w.chin.pitchPivot.matrixWorld);
                    _tmpDir.set(0, 0, 1).transformDirection(w.chin.pitchPivot.matrixWorld).normalize();
                    callbacks.onSpawnProjectile(origin, _tmpDir, 'gatling');
                }
            }
            titan.fireCooldown = 0.11;
        }

        for (const b of w.twin35L.barrels)
        {
            b.recoil = Math.max(0, b.recoil - dt * 2.8);
            b.recoilGroup.position.z = 1.06 - b.recoil;
            b.flashTimer = Math.max(0, b.flashTimer - dt);
            b.flash.visible = b.flashTimer > 0;
            if (b.flash.visible) b.flash.rotation.z = elapsed * 58;
        }
        for (const unit of [w.gatlingR, w.chin])
        {
            unit.flashTimer = Math.max(0, unit.flashTimer - dt);
            unit.flash.visible = unit.flashTimer > 0;
            if (unit.flash.visible) unit.flash.rotation.z = elapsed * 62;
        }
    }

    // Update ALL live telescoping leg & weapon hydraulic actuators to track moving joint positions!
    titan.root.updateMatrixWorld(true);
    updateLiveHydraulics(titan.liveHydraulics);
}
