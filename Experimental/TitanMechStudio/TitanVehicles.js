/*==========================================================================================================================================
                                                        TITANVEHICLES.JS
==========================================================================================================================================*/
// Unarmed high-speed tactical runner vehicles designed to flee from or weave through Titan 1 & Titan 2
// while dodging machine-gun, autocannon, and cannon fire using non-lethal defensive & mobility abilities:
//   - [1 / Shift] Nitro Afterburner (2.1x speed burst + twin exhaust flames)
//   - [2 / Q]     Active Deflector Shield (hexagonal cyan barrier that blocks & deflects incoming fire)
//   - [3 / E]     Thermal Smoke Screen (expanding 3D volumetric smoke clouds that blind Titan drone FLIR lock)
//   - [4 / Space] EMP Jammer + Hydraulic Jump (disrupts Titan fire-control + vaults vehicle over low fire)
// ZERO weapons on any vehicle! Supports both Smart AI Evasion Convoy & direct Player WASD/Arrow driving!

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';

function createVehicleMaterials()
{
    return {
        bodyCobalt: new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#1d5da8'),
            roughness: 0.28,
            metalness: 0.55,
            clearcoat: 0.75,
            clearcoatRoughness: 0.16
        }),
        bodySand: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#c2985e'),
            roughness: 0.54,
            metalness: 0.26
        }),
        bodyEvacWhite: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#cfd8e0'),
            roughness: 0.42,
            metalness: 0.32
        }),
        bodyOrangeStripe: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#e85d22'),
            roughness: 0.38,
            metalness: 0.28
        }),
        carbonDark: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#1a1f26'),
            roughness: 0.48,
            metalness: 0.62
        }),
        rollCageSteel: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#303844'),
            roughness: 0.36,
            metalness: 0.85
        }),
        tireRubber: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#13161a'),
            roughness: 0.88,
            metalness: 0.08
        }),
        rimAlloy: new THREE.MeshStandardMaterial({
            color: new THREE.Color('#b8c4d0'),
            roughness: 0.22,
            metalness: 0.92
        }),
        glassTinted: new THREE.MeshPhysicalMaterial({
            color: new THREE.Color('#0c1c2c'),
            roughness: 0.06,
            metalness: 0.85,
            clearcoat: 1.0
        }),
        headlight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#eaf6ff') }),
        taillight: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a38') }),
        strobeAmber: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffaa1c') }),
        nitroFlame: new THREE.MeshBasicMaterial({
            color: new THREE.Color('#3ce8ff'),
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }),
        shieldMat: new THREE.MeshBasicMaterial({
            color: new THREE.Color('#2ae8ff'),
            wireframe: true,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }),
        shieldFillMat: new THREE.MeshBasicMaterial({
            color: new THREE.Color('#18b6e6'),
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        })
    };
}

function createWheel(radius, width, vmats)
{
    const pivot = new THREE.Group();
    const spin = new THREE.Group();
    pivot.add(spin);

    // Rubber tire with beveled tread profile
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), vmats.tireRubber);
    tire.rotation.z = Math.PI * 0.5;
    tire.castShadow = true;
    spin.add(tire);

    // Metallic alloy rim hub
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width * 1.04, 12), vmats.rimAlloy);
    rim.rotation.z = Math.PI * 0.5;
    spin.add(rim);

    // Visible spokes so wheel rotation reads crisply at speed!
    for (let i = 0; i < 3; i++)
    {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(width * 1.08, radius * 1.05, radius * 0.14), vmats.carbonDark);
        spoke.rotation.x = (i / 3) * Math.PI;
        spin.add(spoke);
    }

    return { pivot, spin, radius };
}

function createNitroFlames(offsets, vmats)
{
    const g = new THREE.Group();
    const cones = [];
    for (const [x, y, z] of offsets)
    {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.35, 8), vmats.nitroFlame);
        cone.rotation.x = -Math.PI * 0.5; // Points rearward (-Z)!
        cone.position.set(x, y, z - 0.65);
        g.add(cone);
        cones.push(cone);
    }
    g.visible = false;
    return { group: g, cones };
}

function createShieldDome(rx, ry, rz, vmats)
{
    const g = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(1.0, 2);
    const fill = new THREE.Mesh(geo, vmats.shieldFillMat.clone());
    const wire = new THREE.Mesh(geo, vmats.shieldMat.clone());
    g.add(fill, wire);
    g.scale.set(rx, ry, rz);
    g.position.y = ry * 0.52;
    g.visible = false;
    return { group: g, fill, wire };
}

/*==========================================================================================================================================
                                                 THREE UNARMED TACTICAL VEHICLE MODELS
==========================================================================================================================================*/

function buildInterceptorGT(vmats)
{
    const root = new THREE.Group();
    root.name = 'Vehicle_InterceptorGT';
    const body = new THREE.Group();
    root.add(body);

    // Low armored wedge chassis (4.4m long x 1.95m wide, +Z forward)
    const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.44, 4.35), vmats.carbonDark);
    lowerHull.position.set(0, 0.52, 0);
    lowerHull.castShadow = true;
    body.add(lowerHull);

    const upperDeck = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.36, 3.85), vmats.bodyCobalt);
    upperDeck.position.set(0, 0.82, -0.08);
    upperDeck.castShadow = true;
    body.add(upperDeck);

    // Sloped aerodynamic armored cabin & tinted armored windshield
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 1.85), vmats.bodyCobalt);
    cabin.position.set(0, 1.18, -0.18);
    cabin.castShadow = true;
    body.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.40, 0.78), vmats.glassTinted);
    windshield.position.set(0, 1.12, 0.72);
    windshield.rotation.x = 0.62;
    body.add(windshield);

    // Roof sensor scoop & twin rear wing spoiler
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.72), vmats.carbonDark);
    scoop.position.set(0, 1.46, -0.22);
    body.add(scoop);

    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.08, 0.36), vmats.carbonDark);
    wingBlade.position.set(0, 1.34, -1.94);
    wingBlade.rotation.x = 0.14;
    body.add(wingBlade);
    for (const sx of [-0.66, 0.66])
    {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.38, 0.24), vmats.carbonDark);
        strut.position.set(sx, 1.14, -1.90);
        body.add(strut);
    }

    // Front splitter bumper + twin LED headlights & rear taillight bar
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.42), vmats.carbonDark);
    splitter.position.set(0, 0.36, 2.15);
    body.add(splitter);

    for (const hx of [-0.64, 0.64])
    {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.08), vmats.headlight);
        hl.position.set(hx, 0.76, 2.16);
        body.add(hl);
    }
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.10, 0.08), vmats.taillight);
    tailBar.position.set(0, 0.84, -2.18);
    body.add(tailBar);

    // Twin rear smoke-discharger pods & titanium nitro exhaust pipes
    for (const ex of [-0.46, 0.46])
    {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.32, 10), vmats.rimAlloy);
        pipe.rotation.x = Math.PI * 0.5;
        pipe.position.set(ex, 0.46, -2.24);
        body.add(pipe);
    }

    // 4 spinning wheels (front two steer!)
    const wheels = [];
    const wheelCoords = [
        [-0.98, 0.39,  1.34, true],
        [ 0.98, 0.39,  1.34, true],
        [-0.98, 0.39, -1.34, false],
        [ 0.98, 0.39, -1.34, false]
    ];
    for (const [wx, wy, wz, steers] of wheelCoords)
    {
        const w = createWheel(0.39, 0.32, vmats);
        w.pivot.position.set(wx, wy, wz);
        root.add(w.pivot);
        wheels.push({ ...w, steers });
    }

    const nitro = createNitroFlames([[-0.46, 0.46, -2.35], [0.46, 0.46, -2.35]], vmats);
    body.add(nitro.group);

    const shield = createShieldDome(1.65, 1.35, 2.85, vmats);
    body.add(shield.group);

    return { root, body, wheels, nitro, shield, hitRadius: 2.1, baseHeight: 0.0, label: 'Interceptor-GT' };
}

function buildNomadBuggy(vmats)
{
    const root = new THREE.Group();
    root.name = 'Vehicle_Nomad4x4';
    const body = new THREE.Group();
    root.add(body);

    // High-clearance desert Baja runner chassis (4.2m x 2.1m)
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 3.65), vmats.bodySand);
    tub.position.set(0, 0.84, 0);
    tub.castShadow = true;
    body.add(tub);

    const skid = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 1.10), vmats.rimAlloy);
    skid.position.set(0, 0.56, 1.62);
    skid.rotation.x = -0.35;
    body.add(skid);

    // Armored hood & tubular exo-roll-cage!
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.24, 1.45), vmats.bodySand);
    hood.position.set(0, 1.18, 0.98);
    hood.rotation.x = 0.08;
    body.add(hood);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.48, 0.10), vmats.glassTinted);
    windshield.position.set(0, 1.48, 0.36);
    windshield.rotation.x = -0.45;
    body.add(windshield);

    // Roll-cage roof bars & pillars
    const roofPlate = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.10, 1.48), vmats.rollCageSteel);
    roofPlate.position.set(0, 1.84, -0.44);
    roofPlate.castShadow = true;
    body.add(roofPlate);
    for (const [px, pz] of [[-0.64, 0.22], [0.64, 0.22], [-0.64, -1.10], [0.64, -1.10]])
    {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.82, 8), vmats.rollCageSteel);
        pillar.position.set(px, 1.44, pz);
        body.add(pillar);
    }

    // Roof LED desert light bar + rear angled spare off-road tire!
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.10, 0.12), vmats.headlight);
    lightBar.position.set(0, 1.94, 0.24);
    body.add(lightBar);

    const spare = createWheel(0.46, 0.34, vmats);
    spare.pivot.position.set(0, 1.32, -1.68);
    spare.pivot.rotation.z = Math.PI * 0.5;
    spare.pivot.rotation.x = 0.42;
    body.add(spare.pivot);

    // Visible independent suspension A-arms connecting chassis out to wheels
    for (const sz of [1.32, -1.32])
    {
        const axle = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.12, 0.18), vmats.rollCageSteel);
        axle.position.set(0, 0.56, sz);
        body.add(axle);
    }

    const wheels = [];
    for (const [wx, wy, wz, steers] of [
        [-1.12, 0.52,  1.32, true],
        [ 1.12, 0.52,  1.32, true],
        [-1.12, 0.52, -1.32, false],
        [ 1.12, 0.52, -1.32, false]
    ])
    {
        const w = createWheel(0.52, 0.42, vmats);
        w.pivot.position.set(wx, wy, wz);
        root.add(w.pivot);
        wheels.push({ ...w, steers });
    }

    const nitro = createNitroFlames([[-0.42, 0.78, -1.96], [0.42, 0.78, -1.96]], vmats);
    body.add(nitro.group);

    const shield = createShieldDome(1.75, 1.55, 2.75, vmats);
    body.add(shield.group);

    return { root, body, wheels, nitro, shield, hitRadius: 2.2, baseHeight: 0.0, label: 'Nomad-4x4' };
}

function buildAegisEvacMRAP(vmats)
{
    const root = new THREE.Group();
    root.name = 'Vehicle_AegisMRAP';
    const body = new THREE.Group();
    root.add(body);

    // Heavy unarmed 6x6 armored evac courier truck (5.4m x 2.2m)
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.36, 4.95), vmats.bodyEvacWhite);
    hull.position.set(0, 1.44, -0.18);
    hull.castShadow = true;
    body.add(hull);

    // Orange high-visibility rescue/evac stripe & dark armored lower skirt
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.20, 0.44, 5.15), vmats.carbonDark);
    skirt.position.set(0, 0.72, -0.10);
    body.add(skirt);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.22, 4.82), vmats.bodyOrangeStripe);
    stripe.position.set(0, 1.38, -0.18);
    body.add(stripe);

    // Sloped armored hood + steel bull-bar ram bumper
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.68, 1.35), vmats.bodyEvacWhite);
    hood.position.set(0, 1.24, 2.38);
    hood.castShadow = true;
    body.add(hood);

    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.56, 0.22), vmats.rollCageSteel);
    bullBar.position.set(0, 1.02, 3.12);
    body.add(bullBar);

    // Armored narrow vision slit windshield + headlights + roof emergency beacon!
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.42, 0.14), vmats.glassTinted);
    glass.position.set(0, 1.78, 2.28);
    glass.rotation.x = -0.22;
    body.add(glass);

    for (const hx of [-0.74, 0.74])
    {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.10), vmats.headlight);
        hl.position.set(hx, 1.18, 3.08);
        body.add(hl);
    }

    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 12), vmats.strobeAmber);
    beacon.position.set(0, 2.24, 1.55);
    body.add(beacon);

    // 6 heavy treaded MRAP wheels (front 2 steer!)
    const wheels = [];
    for (const [wx, wy, wz, steers] of [
        [-1.16, 0.54,  1.88, true],
        [ 1.16, 0.54,  1.88, true],
        [-1.16, 0.54, -0.35, false],
        [ 1.16, 0.54, -0.35, false],
        [-1.16, 0.54, -1.72, false],
        [ 1.16, 0.54, -1.72, false]
    ])
    {
        const w = createWheel(0.54, 0.42, vmats);
        w.pivot.position.set(wx, wy, wz);
        root.add(w.pivot);
        wheels.push({ ...w, steers });
    }

    const nitro = createNitroFlames([[-0.65, 0.72, -2.72], [0.65, 0.72, -2.72]], vmats);
    body.add(nitro.group);

    const shield = createShieldDome(1.95, 1.85, 3.65, vmats);
    body.add(shield.group);

    return { root, body, wheels, nitro, shield, hitRadius: 2.6, baseHeight: 0.0, label: 'Aegis-MRAP', beacon };
}

/*==========================================================================================================================================
                                      TACTICAL VEHICLE FLEET CONTROLLER (AI EVASION + PLAYER DRIVE)
==========================================================================================================================================*/

export class TitanVehicleFleet
{
    constructor(scene)
    {
        this.scene = scene;
        this.vmats = createVehicleMaterials();
        this.group = new THREE.Group();
        this.group.name = 'UnarmedEvaderVehicles';
        scene.add(this.group);

        this.fxGroup = new THREE.Group();
        scene.add(this.fxGroup);

        // Shared geometries for smoke puffs, EMP shockwave rings, & hit sparks
        this._smokeGeo = new THREE.DodecahedronGeometry(0.55, 1);
        this._empGeo   = new THREE.RingGeometry(0.8, 1.45, 32).rotateX(-Math.PI * 0.5);
        this._sparkGeo = new THREE.SphereGeometry(0.14, 6, 6);

        this.smokeClouds = [];
        this.empRings = [];
        this.sparks = [];

        // Scenario & control state
        this.enabled = true;
        this.scenario = 'escape';    // 'escape' (fleeing ahead of Titans) | 'gauntlet' (weaving right through Titans!)
        this.playerControl = false;  // false = AI Convoy Autopilot, true = Player WASD/Arrows controls Interceptor-GT!
        this.titanJammedTimer = 0;   // > 0 when an EMP pulse disrupts Titan fire-control!
        this.stats = { dodged: 0, blocked: 0, runs: 0 };

        // Keyboard input state for Playable Drive Mode
        this.keys = {};
        window.addEventListener('keydown', (e) => this._onKey(e, true));
        window.addEventListener('keyup',   (e) => this._onKey(e, false));

        // Build all 3 unarmed tactical runner vehicles!
        this.vehicles = [
            this._initVehicle(buildInterceptorGT(this.vmats), 0,  0.0, 14.5),
            this._initVehicle(buildNomadBuggy(this.vmats),    1, -5.8, 18.0),
            this._initVehicle(buildAegisEvacMRAP(this.vmats), 2,  6.2, 20.5)
        ];
    }

    _initVehicle(meshObj, idx, startX, startZ)
    {
        this.group.add(meshObj.root);
        meshObj.root.position.set(startX, 0, startZ);
        return {
            ...meshObj,
            idx,
            pos: meshObj.root.position,
            velX: 0,
            velZ: 0,
            velY: 0,
            y: 0,
            yaw: 0,
            steerAngle: 0,
            speed: 8.5,
            hp: 100,
            maxHp: 100,
            // Active evasion ability timers & cooldowns
            nitroTimer: 0,   nitroCd: 0,
            shieldTimer: 0,  shieldCd: 0,
            smokeTimer: 0,   smokeCd: 0,  smokeSpawnAcc: 0,
            empCd: 0,
            // AI weaving parameters
            aiPhase: idx * 2.1,
            aiLaneX: startX,
            aiGauntletDir: 1,
            hitFlash: 0
        };
    }

    _onKey(e, down)
    {
        const k = e.key.toLowerCase();
        this.keys[k] = down;
        if (!down || !this.enabled) return;

        // Pressing WASD/Arrows while enabled automatically lets user drive lead car if desired when playerControl is on
        if (this.playerControl)
        {
            const lead = this.vehicles[0];
            if (k === 'shift' || k === '1') this.triggerAbility(lead, 'nitro');
            if (k === 'q'     || k === '2') this.triggerAbility(lead, 'shield');
            if (k === 'e'     || k === '3') this.triggerAbility(lead, 'smoke');
            if (k === ' '     || k === '4') { e.preventDefault(); this.triggerAbility(lead, 'emp'); }
        }
    }

    setEnabled(flag)
    {
        this.enabled = flag;
        this.group.visible = flag;
        this.fxGroup.visible = flag;
    }

    setScenario(sc)
    {
        this.scenario = sc;
        if (sc === 'escape')
        {
            // Fleeing ahead of the Titans along +Z!
            const starts = [[0.0, 13.5], [-5.8, 17.5], [6.2, 19.5]];
            this.vehicles.forEach((v, i) =>
            {
                v.pos.set(starts[i][0], 0, starts[i][1]);
                v.y = 0; v.velY = 0; v.yaw = 0; v.hp = v.maxHp;
            });
        }
        else
        {
            // Gauntlet Run: start BEHIND the Titans (-Z) and charge/weave right THROUGH the Titan blockade!
            const starts = [[0.0, -18.0], [-4.8, -24.5], [4.8, -29.0]];
            this.vehicles.forEach((v, i) =>
            {
                v.pos.set(starts[i][0], 0, starts[i][1]);
                v.y = 0; v.velY = 0; v.yaw = 0; v.hp = v.maxHp;
            });
        }
    }

    triggerAbility(v, ability)
    {
        if (!v) return false;
        if (ability === 'nitro' && v.nitroCd <= 0)
        {
            v.nitroTimer = 2.6;
            v.nitroCd = 5.5;
            return true;
        }
        if (ability === 'shield' && v.shieldCd <= 0)
        {
            v.shieldTimer = 3.4;
            v.shieldCd = 7.0;
            return true;
        }
        if (ability === 'smoke' && v.smokeCd <= 0)
        {
            v.smokeTimer = 3.2;
            v.smokeCd = 7.5;
            return true;
        }
        if (ability === 'emp' && v.empCd <= 0)
        {
            v.empCd = 8.0;
            // Launch hydraulic evasion jump + emit EMP pulse ring disrupting Titan fire-control!
            if (v.y <= 0.05) v.velY = 8.6;
            this.titanJammedTimer = Math.max(this.titanJammedTimer, 2.4);
            this._spawnEmpRing(v.pos.x, v.pos.z);
            return true;
        }
        return false;
    }

    triggerLeadAbility(ability)
    {
        return this.triggerAbility(this.vehicles[0], ability);
    }

    _spawnSmokePuff(x, y, z)
    {
        const mat = new THREE.MeshStandardMaterial({
            color: new THREE.Color('#c8d2dc'),
            roughness: 0.95,
            transparent: true,
            opacity: 0.72,
            depthWrite: false
        });
        const puff = new THREE.Mesh(this._smokeGeo, mat);
        puff.position.set(x + (Math.random() - 0.5) * 0.6, y + 0.55, z + (Math.random() - 0.5) * 0.6);
        puff.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        this.fxGroup.add(puff);
        this.smokeClouds.push({ mesh: puff, age: 0, maxAge: 2.8, driftY: 0.55 + Math.random() * 0.35 });
    }

    _spawnEmpRing(x, z)
    {
        const mat = new THREE.MeshBasicMaterial({
            color: new THREE.Color('#b44cff'),
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const ring = new THREE.Mesh(this._empGeo, mat);
        ring.position.set(x, 0.45, z);
        this.fxGroup.add(ring);
        this.empRings.push({ mesh: ring, age: 0, maxAge: 0.95 });
    }

    _spawnImpactSparks(pos, colorHex, count = 6)
    {
        for (let i = 0; i < count; i++)
        {
            const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1.0 });
            const sp = new THREE.Mesh(this._sparkGeo, mat);
            sp.position.copy(pos);
            this.fxGroup.add(sp);
            this.sparks.push({
                mesh: sp,
                vel: new THREE.Vector3((Math.random() - 0.5) * 12, 3 + Math.random() * 6, (Math.random() - 0.5) * 12),
                age: 0,
                maxAge: 0.38
            });
        }
    }

    /**
     * Returns true if a Titan's view of `vehicle` is obscured by active Thermal Smoke or EMP jamming!
     */
    isTargetingDisrupted(vehicle)
    {
        if (this.titanJammedTimer > 0) return true;
        if (vehicle.smokeTimer > 0) return true;
        for (const sc of this.smokeClouds)
        {
            const dx = sc.mesh.position.x - vehicle.pos.x;
            const dz = sc.mesh.position.z - vehicle.pos.z;
            if (dx * dx + dz * dz < 16.0 && sc.age < 2.2) return true;
        }
        return false;
    }

    /**
     * Picks the best active vehicle target for a given Titan to track & fire at!
     */
    pickTargetForTitan(titanPos)
    {
        if (!this.enabled) return null;
        let best = null, bestScore = 1e9;
        for (const v of this.vehicles)
        {
            // Titans prefer shooting targets in front of them (+Z > -2.5)
            const dz = v.pos.z - titanPos.z;
            if (dz < -2.5) continue;
            const d = Math.hypot(v.pos.x - titanPos.x, dz);
            const smokePenalty = this.isTargetingDisrupted(v) ? 28 : 0;
            if (d + smokePenalty < bestScore)
            {
                bestScore = d + smokePenalty;
                best = v;
            }
        }
        return best;
    }

    /**
     * Checks live Titan projectiles against all vehicles (handles Active Shield deflections & hull hits!).
     * Returns true if projectile hit/deflected and should be consumed.
     */
    checkProjectileHit(projPos)
    {
        if (!this.enabled) return false;
        for (const v of this.vehicles)
        {
            const dx = projPos.x - v.pos.x;
            const dy = projPos.y - (v.y + 1.0);
            const dz = projPos.z - v.pos.z;
            const r = v.shieldTimer > 0 ? v.hitRadius + 0.75 : v.hitRadius * 0.88;
            if (dx * dx + dy * dy + dz * dz < r * r)
            {
                if (v.shieldTimer > 0)
                {
                    // DEFLECTED BY ACTIVE ENERGY SHIELD!
                    this.stats.blocked++;
                    this._spawnImpactSparks(projPos, 0x3ef0ff, 7);
                    v.shield.wire.material.opacity = 0.95;
                }
                else
                {
                    // Direct hit on armor!
                    this._spawnImpactSparks(projPos, 0xff9230, 8);
                    v.hp = Math.max(15, v.hp - 9);
                    v.hitFlash = 0.25;
                    // Smart AI reflex: pop shield or smoke immediately after taking fire!
                    if (!this.playerControl || v.idx > 0)
                    {
                        if (!this.triggerAbility(v, 'shield')) this.triggerAbility(v, 'smoke');
                    }
                }
                return true;
            }
        }
        return false;
    }

    update(dt, elapsed, titanPositions, floorScrollSpeed)
    {
        if (!this.enabled) return;
        this.titanJammedTimer = Math.max(0, this.titanJammedTimer - dt);

        for (const v of this.vehicles)
        {
            // Tick cooldowns & active durations
            v.nitroTimer  = Math.max(0, v.nitroTimer - dt);
            v.nitroCd     = Math.max(0, v.nitroCd - dt);
            v.shieldTimer = Math.max(0, v.shieldTimer - dt);
            v.shieldCd    = Math.max(0, v.shieldCd - dt);
            v.smokeTimer  = Math.max(0, v.smokeTimer - dt);
            v.smokeCd     = Math.max(0, v.smokeCd - dt);
            v.empCd       = Math.max(0, v.empCd - dt);
            v.hitFlash    = Math.max(0, v.hitFlash - dt);

            // Slow auto-repair so action keeps flowing
            v.hp = Math.min(v.maxHp, v.hp + dt * 1.8);

            const nitroMul = v.nitroTimer > 0 ? 2.05 : 1.0;

            if (this.playerControl && v.idx === 0)
            {
                // === PLAYER DIRECT DRIVE MODE (WASD / Arrow Keys) ===
                const fwd  = (this.keys['w'] || this.keys['arrowup']) ? 1 : 0;
                const back = (this.keys['s'] || this.keys['arrowdown']) ? 1 : 0;
                const left = (this.keys['a'] || this.keys['arrowleft']) ? 1 : 0;
                const right= (this.keys['d'] || this.keys['arrowright']) ? 1 : 0;

                const targetVelZ = (fwd - back) * 14.5 * nitroMul;
                const targetVelX = (left - right) * 11.5 * nitroMul; // +X is left when facing +Z!
                v.velZ += (targetVelZ - v.velZ) * Math.min(1, dt * 5.0);
                v.velX += (targetVelX - v.velX) * Math.min(1, dt * 6.5);

                v.pos.x = Math.max(-16, Math.min(16, v.pos.x + v.velX * dt));
                v.pos.z = Math.max(-24, Math.min(34, v.pos.z + v.velZ * dt));

                const targetYaw = Math.atan2(v.velX, Math.max(4.0, 10.0 + v.velZ));
                v.yaw += (targetYaw - v.yaw) * Math.min(1, dt * 8.0);
                v.steerAngle = (left - right) * 0.42;
                v.speed = Math.hypot(v.velX, floorScrollSpeed * 6.0 + v.velZ);
            }
            else if (this.scenario === 'escape')
            {
                // === AI PURSUIT ESCAPE: Weaving & fleeing ahead of the marching Titans (+Z)! ===
                v.aiPhase += dt * (1.25 + v.idx * 0.18) * (v.nitroTimer > 0 ? 1.55 : 1.0);
                const baseLane = v.idx === 0 ? 0.0 : (v.idx === 1 ? -6.2 : 6.4);
                const weaveAmp = v.idx === 0 ? 5.6 : 3.4;
                const targetX = baseLane + Math.sin(v.aiPhase) * weaveAmp;

                // Surge forward when Nitro fires, drift back slightly when cooling down so drama stays right in camera view!
                const baseZ = v.idx === 0 ? 13.5 : (v.idx === 1 ? 17.5 : 20.5);
                const targetZ = baseZ + (v.nitroTimer > 0 ? 6.5 : Math.cos(v.aiPhase * 0.7) * 2.8);

                const dx = targetX - v.pos.x;
                const dz = targetZ - v.pos.z;
                v.velX += (dx * 2.2 - v.velX) * Math.min(1, dt * 4.0);
                v.velZ += (dz * 1.8 - v.velZ) * Math.min(1, dt * 3.5);

                v.pos.x += v.velX * dt;
                v.pos.z += v.velZ * dt;

                const targetYaw = Math.atan2(v.velX, 14.0) * 0.85;
                v.yaw += (targetYaw - v.yaw) * Math.min(1, dt * 6.0);
                v.steerAngle = Math.max(-0.45, Math.min(0.45, v.velX * 0.055));
                v.speed = (11.5 * nitroMul) + Math.abs(v.velX) * 0.4;

                // AI smartly rotates evasion abilities!
                if (Math.random() < dt * 0.32)
                {
                    const roll = Math.random();
                    if (roll < 0.30) this.triggerAbility(v, 'nitro');
                    else if (roll < 0.58) this.triggerAbility(v, 'smoke');
                    else if (roll < 0.82) this.triggerAbility(v, 'shield');
                    else this.triggerAbility(v, 'emp');
                }
            }
            else
            {
                // === AI GAUNTLET RUN: Charging & threading right BETWEEN & PAST the firing Titans! ===
                const runSpeed = (11.8 + v.idx * 0.8) * nitroMul;
                v.pos.z += runSpeed * dt;

                // Dynamically steer cleanly around both Titan leg footprints so vehicles thread right through the gap!
                let desiredX = Math.sin(elapsed * 1.1 + v.idx * 2.2) * 5.2;
                if (Math.abs(v.pos.z) < 7.5)
                {
                    // Thread the center gap (X = 0) or wide flanks (X = +/-9.5) cleanly avoiding Titan feet at +/-3.9!
                    desiredX = v.idx === 0 ? Math.sin(elapsed * 2.4) * 1.1 : (v.idx === 1 ? -9.2 : 9.2);
                }
                const dx = desiredX - v.pos.x;
                v.velX += (dx * 3.2 - v.velX) * Math.min(1, dt * 5.5);
                v.pos.x += v.velX * dt;

                // Loop smoothly back behind Titans after breaking through the gauntlet!
                if (v.pos.z > 32.0)
                {
                    v.pos.z = -24.0 - Math.random() * 6.0;
                    v.pos.x = (Math.random() - 0.5) * 12.0;
                    this.stats.runs++;
                }

                const targetYaw = Math.atan2(v.velX, runSpeed);
                v.yaw += (targetYaw - v.yaw) * Math.min(1, dt * 8.0);
                v.steerAngle = Math.max(-0.48, Math.min(0.48, v.velX * 0.06));
                v.speed = runSpeed;

                // Pop Shield, Nitro, or EMP right as car threads through the Titans' killzone!
                if (v.pos.z > -4.0 && v.pos.z < 10.0 && Math.random() < dt * 0.85)
                {
                    const roll = Math.random();
                    if (roll < 0.35) this.triggerAbility(v, 'shield');
                    else if (roll < 0.65) this.triggerAbility(v, 'nitro');
                    else if (roll < 0.85) this.triggerAbility(v, 'smoke');
                    else this.triggerAbility(v, 'emp');
                }
            }

            // Keep vehicles from physically clipping through Titan legs!
            for (const tp of titanPositions)
            {
                const dx = v.pos.x - tp.x;
                const dz = v.pos.z - tp.z;
                const dist = Math.hypot(dx, dz);
                const minDist = 3.2;
                if (dist < minDist && dist > 0.01)
                {
                    const push = (minDist - dist) / dist;
                    v.pos.x += dx * push;
                    v.pos.z += dz * push;
                }
            }

            // Vertical Jump-Jet gravity & landing suspension physics!
            if (v.y > 0 || v.velY > 0)
            {
                v.velY -= 24.0 * dt;
                v.y += v.velY * dt;
                if (v.y <= 0) { v.y = 0; v.velY = 0; }
            }
            v.root.position.y = v.y;
            v.root.rotation.y = v.yaw;

            // Dynamic suspension body roll (leans into turns!), squat under Nitro, & pitch during jump!
            const targetRoll = -v.velX * 0.014;
            const targetPitch = (v.nitroTimer > 0 ? -0.045 : 0) - v.velY * 0.025 + Math.sin(elapsed * 18 + v.idx) * 0.008;
            v.body.rotation.z += (targetRoll - v.body.rotation.z) * Math.min(1, dt * 8.0);
            v.body.rotation.x += (targetPitch - v.body.rotation.x) * Math.min(1, dt * 8.0);

            // Spin all wheels proportional to real ground speed + steer front wheels!
            for (const w of v.wheels)
            {
                w.spin.rotation.x += (v.speed * dt) / w.radius;
                if (w.steers) w.pivot.rotation.y = v.steerAngle;
            }

            // Visual ability effects: Nitro exhaust flames, Shield bubble shimmer, Thermal Smoke puffs!
            v.nitro.group.visible = v.nitroTimer > 0;
            if (v.nitro.group.visible)
            {
                const flick = 0.82 + Math.random() * 0.42;
                for (const c of v.nitro.cones) c.scale.set(1.0, flick, 1.0);
            }

            v.shield.group.visible = v.shieldTimer > 0;
            if (v.shield.group.visible)
            {
                v.shield.wire.rotation.y += dt * 1.4;
                v.shield.wire.material.opacity += (0.42 - v.shield.wire.material.opacity) * Math.min(1, dt * 6.0);
            }

            if (v.smokeTimer > 0)
            {
                v.smokeSpawnAcc += dt;
                if (v.smokeSpawnAcc >= 0.085)
                {
                    v.smokeSpawnAcc = 0;
                    this._spawnSmokePuff(v.pos.x, v.y, v.pos.z - 2.2);
                }
            }

            if (v.beacon)
            {
                v.beacon.visible = Math.floor(elapsed * 8) % 2 === 0;
            }
        }

        // Update Volumetric Thermal Smoke Clouds (expand, drift back with ground, fade cleanly)
        for (let i = this.smokeClouds.length - 1; i >= 0; i--)
        {
            const sc = this.smokeClouds[i];
            sc.age += dt;
            const u = sc.age / sc.maxAge;
            const s = 1.0 + u * 5.2;
            sc.mesh.scale.set(s, s * 0.72, s);
            sc.mesh.position.y += sc.driftY * dt;
            sc.mesh.position.z -= (floorScrollSpeed + 3.2) * dt;
            sc.mesh.rotation.y += dt * 0.6;
            sc.mesh.material.opacity = Math.max(0, 0.68 * (1 - u));
            if (sc.age >= sc.maxAge)
            {
                this.fxGroup.remove(sc.mesh);
                sc.mesh.material.dispose();
                this.smokeClouds.splice(i, 1);
            }
        }

        // Update EMP Jammer Shockwave Rings
        for (let i = this.empRings.length - 1; i >= 0; i--)
        {
            const r = this.empRings[i];
            r.age += dt;
            const u = r.age / r.maxAge;
            const s = 1.0 + u * 22.0;
            r.mesh.scale.set(s, s, s);
            r.mesh.material.opacity = Math.max(0, 0.90 * (1 - u));
            if (r.age >= r.maxAge)
            {
                this.fxGroup.remove(r.mesh);
                r.mesh.material.dispose();
                this.empRings.splice(i, 1);
            }
        }

        // Update Deflection & Armor Impact Sparks
        for (let i = this.sparks.length - 1; i >= 0; i--)
        {
            const sp = this.sparks[i];
            sp.age += dt;
            sp.vel.y -= 18 * dt;
            sp.mesh.position.addScaledVector(sp.vel, dt);
            sp.mesh.material.opacity = Math.max(0, 1 - sp.age / sp.maxAge);
            if (sp.age >= sp.maxAge)
            {
                this.fxGroup.remove(sp.mesh);
                sp.mesh.material.dispose();
                this.sparks.splice(i, 1);
            }
        }
    }
}
