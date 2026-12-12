/*==========================================================================================================================================
                                                            TITANAPP.JS
==========================================================================================================================================*/
// Interactive WebGL2 3D Mech Studio for the user's Google Drive models: Titan 1.blend & Titan 2.blend
// Features custom weapon systems, articulated reverse-knee bipedal walk cycles, live projectiles & recoil,
// ground footstep impact rings, synchronized proving-ground deck, lighting presets, & GLB export.

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { GLTFExporter } from '../CityBlockStudio/Vendor/GLTFExporter.js';
import { createTitanMaterials, createMechEnvironmentMap } from './TitanMaterials.js';
import { buildArmedTitan, updateTitanAnimation, TITAN_GROUND_SPEED } from './TitanRigAndWeapons.js';
import { TitanVehicleFleet } from './TitanVehicles.js';

const LIGHTING_PRESETS = {
    hangar: {
        name: 'Tactical Hangar',
        bg: 0x101620,
        fog: 0x101620,
        sunColor: 0xfff4e0,
        sunInt: 2.9,
        sunPos: [14, 22, 16],
        rimColor: 0x5ca4ff,
        rimInt: 1.65,
        hemiSky: 0x6f8fb3,
        hemiGnd: 0x1a2028,
        hemiInt: 1.05,
        exposure: 1.12
    },
    desert: {
        name: 'Proving Ground',
        bg: 0xc29873,
        fog: 0xc29873,
        sunColor: 0xffd7a4,
        sunInt: 3.4,
        sunPos: [20, 18, 12],
        rimColor: 0x7cb6f5,
        rimInt: 1.10,
        hemiSky: 0xd6b79c,
        hemiGnd: 0x4a3827,
        hemiInt: 1.0,
        exposure: 1.04
    },
    night: {
        name: 'Night Combat',
        bg: 0x050912,
        fog: 0x050912,
        sunColor: 0x7aa4e0,
        sunInt: 1.25,
        sunPos: [-12, 18, 14],
        rimColor: 0x2ec8ff,
        rimInt: 2.2,
        hemiSky: 0x22385c,
        hemiGnd: 0x060b14,
        hemiInt: 0.65,
        exposure: 1.22
    }
};

const CAMERA_PRESETS = {
    formation: { pos: [13.5, 8.2, 27.5], target: [0, 3.0, 6.2] },
    chaseCar:  { pos: [0, 4.4, 24.0],    target: [0, 2.2, 6.0], dynamicChase: true },
    titan1:    { pos: [-8.6, 5.2, 7.6],  target: [-3.9, 3.8, 0.8] },
    titan2:    { pos: [8.6, 5.0, 7.6],   target: [3.9, 3.6, 0.8] },
    walkSide:  { pos: [13.2, 2.7, 1.4],  target: [3.9, 2.1, 0.2] },
    weapons:   { pos: [0.4, 5.2, 8.2],   target: [0, 4.7, 0.9] }
};

class TitanMechStudioApp
{
    constructor()
    {
        this.canvas = document.getElementById('viewport-canvas');
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.12;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x101620);
        this.scene.fog = new THREE.FogExp2(0x101620, 0.016);

        this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 220);
        this.camera.position.set(...CAMERA_PRESETS.formation.pos);

        this.controls = new OrbitControls(this.camera, this.canvas);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.06;
        this.controls.target.set(...CAMERA_PRESETS.formation.target);
        this.controls.minDistance = 2.8;
        this.controls.maxDistance = 42;
        this.controls.maxPolarAngle = Math.PI * 0.495;

        // Lighting Rig
        this.sunLight = new THREE.DirectionalLight(0xfff4e0, 2.9);
        this.sunLight.position.set(14, 22, 16);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.camera.near = 2;
        this.sunLight.shadow.camera.far = 70;
        const sd = 14;
        this.sunLight.shadow.camera.left = -sd;
        this.sunLight.shadow.camera.right = sd;
        this.sunLight.shadow.camera.top = sd;
        this.sunLight.shadow.camera.bottom = -sd;
        this.sunLight.shadow.bias = -0.0004;
        this.scene.add(this.sunLight);

        this.rimLight = new THREE.DirectionalLight(0x5ca4ff, 1.65);
        this.rimLight.position.set(-14, 12, -16);
        this.scene.add(this.rimLight);

        this.hemiLight = new THREE.HemisphereLight(0x6f8fb3, 0x1a2028, 1.05);
        this.scene.add(this.hemiLight);

        // Materials & Proving Ground Tactical Floor
        this.mats = createTitanMaterials();
        const floorGeo = new THREE.PlaneGeometry(140, 140);
        floorGeo.rotateX(-Math.PI * 0.5);
        this.floorMesh = new THREE.Mesh(floorGeo, this.mats.floorMat);
        this.floorMesh.receiveShadow = true;
        this.scene.add(this.floorMesh);

        // Subtle glowing lane strip guides flanking the marching Titans
        const laneMat = new THREE.MeshBasicMaterial({ color: 0x2688c9, transparent: true, opacity: 0.35 });
        for (const lx of [-7.5, 0, 7.5])
        {
            const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 90), laneMat);
            strip.rotation.x = -Math.PI * 0.5;
            strip.position.set(lx, 0.012, 0);
            this.scene.add(strip);
        }

        // Build BOTH Armed & Rigged Titans directly from user's Google Drive .blend files!
        this.titan1 = buildArmedTitan('titan1', this.mats);
        this.titan2 = buildArmedTitan('titan2', this.mats);
        this.titan1.root.position.set(-3.9, 0, 0);
        this.titan2.root.position.set( 3.9, 0, 0);
        this.scene.add(this.titan1.root, this.titan2.root);

        // Build Unarmed Tactical Evader Vehicles (fleeing / weaving through Titans with non-lethal abilities!)
        this.vehicles = new TitanVehicleFleet(this.scene);

        // Live 3D Projectiles & Footstep Shockwave Rings
        this.projectiles = [];
        this.shockwaves = [];
        this.fxGroup = new THREE.Group();
        this.scene.add(this.fxGroup);

        // Shared realistic military ordnance projectile geometries
        this._projGeos = {
            cannon120:    new THREE.CylinderGeometry(0.055, 0.068, 2.35, 8).rotateX(Math.PI * 0.5),
            autocannon35: new THREE.CylinderGeometry(0.040, 0.048, 1.55, 8).rotateX(Math.PI * 0.5),
            gatling:      new THREE.CylinderGeometry(0.028, 0.032, 1.25, 6).rotateX(Math.PI * 0.5),
            missile:      new THREE.CylinderGeometry(0.055, 0.070, 0.78, 8).rotateX(Math.PI * 0.5)
        };
        this._ringGeo = new THREE.RingGeometry(0.32, 0.52, 24);
        this._ringGeo.rotateX(-Math.PI * 0.5);

        // Studio State (default to Combat March & Fire + Pursuit Escape so Titans & Evader Cars are alive immediately!)
        this.state = {
            formation: 'both',      // 'both' | 'titan1' | 'titan2'
            mode: 'combat_walk',    // 'combat_walk' | 'walk' | 'stance' | 'idle'
            walkSpeed: 1.0,
            manualScrub: false,
            scrubPhase: 0,
            fireBurstTimer: 0,
            lighting: 'hangar',
            wireframe: false,
            chaseCar: false
        };

        this._camAnim = null;
        this._clock = new THREE.Clock();

        this.applyLighting('hangar');
        this._updateTelemetry();
        this._bindUi();
        window.addEventListener('resize', () => this._onResize());
        this._animate();
    }

    _spawnFootstepRing(x, z)
    {
        const mat = new THREE.MeshBasicMaterial({
            color: 0x8cc2ff,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
            depthWrite: false
        });
        const ring = new THREE.Mesh(this._ringGeo, mat);
        ring.position.set(x, 0.03, z);
        this.fxGroup.add(ring);
        this.shockwaves.push({ mesh: ring, age: 0, maxAge: 0.68 });
    }

    _spawnProjectile(origin, dir, kind)
    {
        let mat = this.mats.muzzleFlashOrange;
        let speed = 66;
        if (kind === 'cannon120') { mat = this.mats.amberGlow; speed = 96; }
        else if (kind === 'autocannon35') { mat = this.mats.muzzleFlashOrange; speed = 78; }
        else if (kind === 'missile') { mat = this.mats.crimsonGlow; speed = 34; }

        const mesh = new THREE.Mesh(this._projGeos[kind] || this._projGeos.gatling, mat);
        mesh.position.copy(origin);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.clone().normalize());
        this.fxGroup.add(mesh);

        this.projectiles.push({
            mesh,
            vel: dir.clone().normalize().multiplyScalar(speed),
            kind,
            age: 0,
            maxAge: kind === 'missile' ? 1.55 : 0.85
        });
    }

    setFormation(f)
    {
        this.state.formation = f;
        if (f === 'both')
        {
            this.titan1.root.visible = true;
            this.titan2.root.visible = true;
            this.titan1.root.position.set(-3.9, 0, 0);
            this.titan2.root.position.set( 3.9, 0, 0);
            this.flyToPreset('formation');
        }
        else if (f === 'titan1')
        {
            this.titan1.root.visible = true;
            this.titan2.root.visible = false;
            this.titan1.root.position.set(0, 0, 0);
            this._flyTo([6.2, 5.2, 8.8], [0, 3.8, 0.6]);
        }
        else
        {
            this.titan1.root.visible = false;
            this.titan2.root.visible = true;
            this.titan2.root.position.set(0, 0, 0);
            this._flyTo([6.2, 5.0, 8.8], [0, 3.6, 0.6]);
        }
        document.querySelectorAll('[data-formation]').forEach(b => b.classList.toggle('active', b.dataset.formation === f));
    }

    applyLighting(key)
    {
        const p = LIGHTING_PRESETS[key] || LIGHTING_PRESETS.hangar;
        this.state.lighting = key;
        this.scene.background.setHex(p.bg);
        this.scene.fog.color.setHex(p.fog);
        this.sunLight.color.setHex(p.sunColor);
        this.sunLight.intensity = p.sunInt;
        this.sunLight.position.set(...p.sunPos);
        this.rimLight.color.setHex(p.rimColor);
        this.rimLight.intensity = p.rimInt;
        this.hemiLight.color.setHex(p.hemiSky);
        this.hemiLight.groundColor.setHex(p.hemiGnd);
        this.hemiLight.intensity = p.hemiInt;
        this.renderer.toneMappingExposure = p.exposure;

        const env = createMechEnvironmentMap(this.renderer, key);
        if (this.scene.environment) this.scene.environment.dispose();
        this.scene.environment = env;

        document.querySelectorAll('[data-light]').forEach(b => b.classList.toggle('active', b.dataset.light === key));
    }

    _flyTo(pos, target, dur = 0.85)
    {
        this._camAnim = {
            startPos: this.camera.position.clone(),
            endPos: new THREE.Vector3(...pos),
            startTarget: this.controls.target.clone(),
            endTarget: new THREE.Vector3(...target),
            t: 0,
            dur
        };
    }

    flyToPreset(key)
    {
        const p = CAMERA_PRESETS[key];
        if (!p) return;
        this.state.chaseCar = !!p.dynamicChase;
        if (!this.state.chaseCar)
        {
            let pos = [...p.pos], tgt = [...p.target];
            if (key === 'titan1' && this.state.formation === 'titan1') { pos = [-5.2, 5.2, 8.0]; tgt = [0, 3.8, 0.8]; }
            if (key === 'titan2' && this.state.formation === 'titan2') { pos = [ 5.2, 5.0, 8.0]; tgt = [0, 3.6, 0.8]; }
            this._flyTo(pos, tgt);
        }
        else
        {
            this._camAnim = null;
        }
        document.querySelectorAll('[data-cam]').forEach(b => b.classList.toggle('active', b.dataset.cam === key));
    }

    exportGlb(which)
    {
        const target = which === 'titan2' ? this.titan2.root : this.titan1.root;
        const btn = document.getElementById(`btn-export-${which}`);
        if (btn) btn.textContent = 'Exporting...';
        const exporter = new GLTFExporter();
        exporter.parse(
            target,
            (result) =>
            {
                const blob = new Blob([result], { type: 'model/gltf-binary' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = which === 'titan2' ? 'Titan_2_Armed_Raven.glb' : 'Titan_1_Armed_Vanguard.glb';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                if (btn) btn.textContent = which === 'titan2' ? 'Export Titan 2 (.GLB)' : 'Export Titan 1 (.GLB)';
            },
            (err) => { console.error(err); if (btn) btn.textContent = 'Export Error'; },
            { binary: true }
        );
    }

    _updateTelemetry()
    {
        const countTris = (grp) =>
        {
            let tris = 0;
            grp.traverse(o =>
            {
                if (o.isMesh && o.geometry)
                {
                    const g = o.geometry;
                    tris += Math.round((g.index ? g.index.count : g.attributes.position.count) / 3);
                }
            });
            return tris;
        };
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        set('stat-t1-tris', countTris(this.titan1.root).toLocaleString());
        set('stat-t2-tris', countTris(this.titan2.root).toLocaleString());
    }

    _bindUi()
    {
        document.querySelectorAll('[data-formation]').forEach(b =>
            b.addEventListener('click', () => this.setFormation(b.dataset.formation))
        );
        document.querySelectorAll('[data-mode]').forEach(b =>
            b.addEventListener('click', () =>
            {
                this.state.mode = b.dataset.mode;
                this.state.manualScrub = false;
                const sc = document.getElementById('chk-scrub');
                if (sc) sc.checked = false;
                document.querySelectorAll('[data-mode]').forEach(x => x.classList.toggle('active', x === b));
            })
        );
        document.querySelectorAll('[data-light]').forEach(b =>
            b.addEventListener('click', () => this.applyLighting(b.dataset.light))
        );
        document.querySelectorAll('[data-cam]').forEach(b =>
            b.addEventListener('click', () => this.flyToPreset(b.dataset.cam))
        );

        const spd = document.getElementById('rng-speed');
        const spdLbl = document.getElementById('lbl-speed');
        if (spd) spd.addEventListener('input', () =>
        {
            this.state.walkSpeed = parseFloat(spd.value);
            if (spdLbl) spdLbl.textContent = `${this.state.walkSpeed.toFixed(1)}×`;
        });

        const phase = document.getElementById('rng-phase');
        const phaseLbl = document.getElementById('lbl-phase');
        const chkScrub = document.getElementById('chk-scrub');
        if (phase) phase.addEventListener('input', () =>
        {
            this.state.manualScrub = true;
            if (chkScrub) chkScrub.checked = true;
            this.state.scrubPhase = (parseFloat(phase.value) * Math.PI) / 180;
            if (phaseLbl) phaseLbl.textContent = `${Math.round(parseFloat(phase.value))}°`;
        });
        if (chkScrub) chkScrub.addEventListener('change', () => { this.state.manualScrub = chkScrub.checked; });

        const fireBtn = document.getElementById('btn-fire');
        if (fireBtn) fireBtn.addEventListener('click', () => { this.state.fireBurstTimer = 1.8; });

        const wireBtn = document.getElementById('btn-wire');
        if (wireBtn) wireBtn.addEventListener('click', () =>
        {
            this.state.wireframe = !this.state.wireframe;
            wireBtn.classList.toggle('active', this.state.wireframe);
            for (const m of Object.values(this.mats))
            {
                if (m && m !== this.mats.floorMat && 'wireframe' in m) m.wireframe = this.state.wireframe;
            }
        });

        document.getElementById('btn-export-titan1')?.addEventListener('click', () => this.exportGlb('titan1'));
        document.getElementById('btn-export-titan2')?.addEventListener('click', () => this.exportGlb('titan2'));

        // Unarmed Vehicle Pursuit / Gauntlet / Drive Mode / Abilities controls!
        document.querySelectorAll('[data-vehicle-mode]').forEach(b =>
            b.addEventListener('click', () =>
            {
                const m = b.dataset.vehicleMode;
                if (m === 'off')
                {
                    this.vehicles.setEnabled(false);
                    this.state.chaseCar = false;
                }
                else
                {
                    this.vehicles.setEnabled(true);
                    this.vehicles.setScenario(m);
                }
                document.querySelectorAll('[data-vehicle-mode]').forEach(x => x.classList.toggle('active', x === b));
            })
        );

        const driveBtn = document.getElementById('btn-drive-mode');
        if (driveBtn) driveBtn.addEventListener('click', () =>
        {
            this.vehicles.setEnabled(true);
            this.vehicles.playerControl = !this.vehicles.playerControl;
            driveBtn.classList.toggle('active', this.vehicles.playerControl);
            driveBtn.textContent = this.vehicles.playerControl
                ? 'Driving Interceptor-GT (WASD)'
                : 'Take Wheel: Drive Car (WASD)';
            if (this.vehicles.playerControl) this.flyToPreset('chaseCar');
        });

        document.querySelectorAll('[data-ability]').forEach(b =>
            b.addEventListener('click', () =>
            {
                if (!this.vehicles.enabled) return;
                this.vehicles.triggerLeadAbility(b.dataset.ability);
            })
        );

        const toggleHud = document.getElementById('btn-toggle-hud');
        const panel = document.getElementById('hud-panel');
        if (toggleHud && panel) toggleHud.addEventListener('click', () =>
        {
            panel.classList.toggle('collapsed');
            toggleHud.textContent = panel.classList.contains('collapsed') ? 'Show Controls' : 'Hide Controls';
        });
    }

    _onResize()
    {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    _animate()
    {
        requestAnimationFrame(() => this._animate());
        const dt = Math.min(0.05, this._clock.getDelta());
        const elapsed = this._clock.elapsedTime;

        this.state.fireBurstTimer = Math.max(0, this.state.fireBurstTimer - dt);
        const isWalking = (this.state.mode === 'walk' || this.state.mode === 'combat_walk') && !this.state.manualScrub;

        // Scroll proving ground deck BACKWARD (-Z) at EXACT Titan stance-foot speed so planted feet NEVER slide!
        // Note: PlaneGeometry rotated -PI/2 has UV.y=0 at +Z and UV.y=1 at -Z, so DECREMENTING offset.y scrolls tiles toward -Z!
        const strideScale = Math.min(1.06, 0.86 + 0.14 * this.state.walkSpeed);
        const groundSpeed = TITAN_GROUND_SPEED * this.state.walkSpeed * strideScale;
        if (isWalking)
        {
            this.mats.floorMat.map.offset.y -= (dt * groundSpeed) / (140 / 18);
        }

        // Update Unarmed Evader Vehicles (Pursuit Escape / Gauntlet Run / Player Drive!)
        const activeTitanPositions = [];
        if (this.titan1.root.visible) activeTitanPositions.push(this.titan1.root.position);
        if (this.titan2.root.visible) activeTitanPositions.push(this.titan2.root.position);
        this.vehicles.update(dt, elapsed, activeTitanPositions, isWalking ? groundSpeed : 0);

        const baseCfg = {
            mode: this.state.mode,
            walkSpeed: this.state.walkSpeed,
            manualPhase: this.state.manualScrub ? this.state.scrubPhase : null,
            fireRequested: this.state.fireBurstTimer > 0,
            autoFire: this.state.mode === 'combat_walk' || this.state.mode === 'stance'
        };
        const cbs = {
            onFootstep: (x, z) => this._spawnFootstepRing(x, z),
            onSpawnProjectile: (origin, dir, kind) => this._spawnProjectile(origin, dir, kind)
        };

        if (this.titan1.root.visible)
        {
            const tgt1 = this.vehicles.pickTargetForTitan(this.titan1.root.position);
            updateTitanAnimation(this.titan1, dt, elapsed, {
                ...baseCfg,
                targetPos: tgt1 ? tgt1.pos : null,
                targetDisrupted: tgt1 ? this.vehicles.isTargetingDisrupted(tgt1) : false
            }, cbs);
        }
        if (this.titan2.root.visible)
        {
            const tgt2 = this.vehicles.pickTargetForTitan(this.titan2.root.position);
            updateTitanAnimation(this.titan2, dt, elapsed, {
                ...baseCfg,
                targetPos: tgt2 ? tgt2.pos : null,
                targetDisrupted: tgt2 ? this.vehicles.isTargetingDisrupted(tgt2) : false
            }, cbs);
        }

        // Update live 3D projectiles (with gentle missile arc, vehicle shield deflections & impact sparks!)
        for (let i = this.projectiles.length - 1; i >= 0; i--)
        {
            const pr = this.projectiles[i];
            pr.age += dt;
            if (pr.kind === 'missile')
            {
                pr.vel.y -= dt * 7.5;
                pr.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pr.vel.clone().normalize());
            }
            pr.mesh.position.addScaledVector(pr.vel, dt);

            const hitCar = this.vehicles.checkProjectileHit(pr.mesh.position);
            if (hitCar || pr.age >= pr.maxAge || pr.mesh.position.y < 0.05)
            {
                this.fxGroup.remove(pr.mesh);
                this.projectiles.splice(i, 1);
            }
        }

        // Update live Vehicle HUD status & ability readiness
        const lead = this.vehicles.vehicles[0];
        if (lead)
        {
            const hpEl = document.getElementById('stat-car-hp');
            if (hpEl) hpEl.textContent = `${Math.round(lead.hp)}%`;
            const blkEl = document.getElementById('stat-car-blocked');
            if (blkEl) blkEl.textContent = String(this.vehicles.stats.blocked);
            const runEl = document.getElementById('stat-car-runs');
            if (runEl) runEl.textContent = String(this.vehicles.stats.runs);

            const setAbState = (key, active, cd) =>
            {
                const el = document.querySelector(`[data-ability="${key}"]`);
                if (!el) return;
                el.classList.toggle('active', active > 0);
                el.style.opacity = (cd > 0 && active <= 0) ? '0.52' : '1.0';
            };
            setAbState('nitro',  lead.nitroTimer,  lead.nitroCd);
            setAbState('shield', lead.shieldTimer, lead.shieldCd);
            setAbState('smoke',  lead.smokeTimer,  lead.smokeCd);
            setAbState('emp',    this.vehicles.titanJammedTimer, lead.empCd);
        }

        // Smooth dynamic Chase Vehicle camera (frames Interceptor-GT & looming firing Titans together!)
        if (this.state.chaseCar && this.vehicles.enabled && lead)
        {
            const desiredPos = new THREE.Vector3(lead.pos.x * 0.72 + 2.8, lead.y + 4.8, lead.pos.z + 10.5);
            const desiredTgt = new THREE.Vector3(lead.pos.x * 0.55, lead.y + 2.4, lead.pos.z - 6.5);
            this.camera.position.lerp(desiredPos, Math.min(1, dt * 4.5));
            this.controls.target.lerp(desiredTgt, Math.min(1, dt * 5.5));
        }

        // Update ground footstep shockwave rings (scroll back with floor!)
        for (let i = this.shockwaves.length - 1; i >= 0; i--)
        {
            const sw = this.shockwaves[i];
            sw.age += dt;
            const u = sw.age / sw.maxAge;
            const s = 1.0 + u * 4.2;
            sw.mesh.scale.set(s, s, s);
            if (isWalking) sw.mesh.position.z -= dt * groundSpeed;
            sw.mesh.material.opacity = Math.max(0, 0.65 * (1 - u));
            if (sw.age >= sw.maxAge)
            {
                this.fxGroup.remove(sw.mesh);
                sw.mesh.material.dispose();
                this.shockwaves.splice(i, 1);
            }
        }

        // Smooth camera fly-to
        if (this._camAnim)
        {
            this._camAnim.t += dt / this._camAnim.dur;
            const s = Math.min(1, this._camAnim.t);
            const ease = s < 0.5 ? 4 * s * s * s : 1 - Math.pow(-2 * s + 2, 3) / 2;
            this.camera.position.lerpVectors(this._camAnim.startPos, this._camAnim.endPos, ease);
            this.controls.target.lerpVectors(this._camAnim.startTarget, this._camAnim.endTarget, ease);
            if (s >= 1) this._camAnim = null;
        }

        this.controls.update();
        this.renderer.render(this.scene, this.camera);
    }
}

window.TitanStudio = new TitanMechStudioApp();
