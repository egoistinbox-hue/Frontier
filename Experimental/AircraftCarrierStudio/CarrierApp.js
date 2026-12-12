/*==========================================================================================================================================
                                                        CARRIERAPP.JS
==========================================================================================================================================*/
// High-fidelity WebGL2 ACES-Filmic 3D Naval Studio Viewer for USS Gerald R. Ford (CVN-78)
// — 100% Empty Flight Deck (Zero Aircraft / Zero Vehicles) —
// Features: Custom GLSL animated ocean + Kelvin wake, Drydock underwater hull inspection mode,
// 4 Time-of-Day PBR lighting/PMREM presets, animated JBDs & rotating radar scanners,
// 7 camera inspection presets, and one-click .GLB export.

import * as THREE from '../CityBlockStudio/Vendor/three.module.min.js';
import { OrbitControls } from '../CityBlockStudio/Vendor/OrbitControls.js';
import { GLTFExporter } from '../CityBlockStudio/Vendor/GLTFExporter.js';
import { createCarrierMaterials, createNavalEnvironmentMap } from './CarrierMaterials.js';
import { buildCarrierHullAssembly } from './CarrierHullBuilder.js';
import { buildCarrierIslandAndWeapons } from './CarrierIslandBuilder.js';

const LIGHTING_PRESETS = {
    golden: {
        name: 'Golden Hour',
        bg: 0x3b4d63,
        fog: 0x627082,
        sunColor: 0xffd2a1,
        sunInt: 3.1,
        sunPos: [210, 88, 175],
        hemiSky: 0x89a9cc,
        hemiGnd: 0x263544,
        hemiInt: 0.95,
        fillColor: 0x9ec0e8,
        fillInt: 0.65,
        exposure: 1.08,
        emissiveBoost: 0.25,
        oceanDeep: [0.025, 0.085, 0.145],
        oceanShallow: [0.065, 0.175, 0.245],
        skyTop: [0.16, 0.27, 0.43],
        skyHorizon: [0.91, 0.72, 0.57]
    },
    daylight: {
        name: 'Crisp Daylight',
        bg: 0x6b9ed1,
        fog: 0x9bc0e0,
        sunColor: 0xfff8eb,
        sunInt: 3.2,
        sunPos: [180, 220, 140],
        hemiSky: 0xbad9f7,
        hemiGnd: 0x2f4d66,
        hemiInt: 1.15,
        fillColor: 0xb7d5f0,
        fillInt: 0.72,
        exposure: 1.04,
        emissiveBoost: 0.12,
        oceanDeep: [0.020, 0.105, 0.195],
        oceanShallow: [0.055, 0.220, 0.315],
        skyTop: [0.18, 0.38, 0.65],
        skyHorizon: [0.80, 0.89, 0.96]
    },
    overcast: {
        name: 'North Atlantic',
        bg: 0x6a7782,
        fog: 0x7e8a94,
        sunColor: 0xd9e3ec,
        sunInt: 1.85,
        sunPos: [120, 160, 90],
        hemiSky: 0xb6c3cf,
        hemiGnd: 0x2c3942,
        hemiInt: 1.35,
        fillColor: 0xa4b4c2,
        fillInt: 0.85,
        exposure: 1.06,
        emissiveBoost: 0.45,
        oceanDeep: [0.042, 0.072, 0.092],
        oceanShallow: [0.095, 0.135, 0.160],
        skyTop: [0.36, 0.42, 0.48],
        skyHorizon: [0.64, 0.69, 0.74]
    },
    night: {
        name: 'Night Ops',
        bg: 0x070d19,
        fog: 0x0a1324,
        sunColor: 0x89a8d8,
        sunInt: 0.85,
        sunPos: [-160, 140, 120],
        hemiSky: 0x253b60,
        hemiGnd: 0x08101c,
        hemiInt: 0.55,
        fillColor: 0x3b5882,
        fillInt: 0.45,
        exposure: 1.18,
        emissiveBoost: 2.2,
        oceanDeep: [0.006, 0.015, 0.032],
        oceanShallow: [0.015, 0.035, 0.065],
        skyTop: [0.02, 0.04, 0.08],
        skyHorizon: [0.08, 0.13, 0.23]
    }
};

const CAMERA_PRESETS = {
    hero:     { pos: [210, 68, 255],   target: [0, 14, -8],    label: 'Hero 3/4 Bow' },
    island:   { pos: [-16, 40, -18],   target: [28, 39, -74],  label: 'Island & Radars' },
    bridge:   { pos: [-4, 48, -46],    target: [28, 49, -74],  label: 'Bridge & Mast' },
    deck:     { pos: [-55, 86, -210],  target: [-4, 18, 25],   label: 'Empty Flight Deck' },
    brackets: { pos: [-64, 15, 18],    target: [-32, 16, 0],   label: 'Brackets & Bolts' },
    weapons:  { pos: [56, 24, -124],   target: [35, 17, -104], label: 'Phalanx CIWS' },
    props:    { pos: [48, -11, -186],  target: [0, -9, -142],  label: 'Underwater Props' }
};

/**
 * Creates a smooth sky dome matching the current naval lighting preset.
 */
function createSkyDome()
{
    const geo = new THREE.SphereGeometry(2800, 32, 18);
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            uTop: { value: new THREE.Color(0.16, 0.27, 0.43) },
            uHorizon: { value: new THREE.Color(0.91, 0.72, 0.57) },
            uSunDir: { value: new THREE.Vector3(0.65, 0.28, 0.55).normalize() },
            uSunColor: { value: new THREE.Color(1.0, 0.85, 0.65) }
        },
        vertexShader: `
            varying vec3 vDir;
            void main() {
                vDir = normalize(position);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uTop;
            uniform vec3 uHorizon;
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            varying vec3 vDir;
            void main() {
                vec3 d = normalize(vDir);
                float h = clamp(d.y * 1.6, 0.0, 1.0);
                vec3 col = mix(uHorizon, uTop, pow(h, 0.65));
                float sunAmt = max(0.0, dot(d, uSunDir));
                col += uSunColor * pow(sunAmt, 42.0) * 0.55;
                col += uSunColor * pow(sunAmt, 380.0) * 1.4;
                gl_FragColor = vec4(col, 1.0);
            }
        `
    });
    return new THREE.Mesh(geo, mat);
}

/**
 * Creates an animated custom GLSL realistic naval ocean surface with multi-wave normals,
 * Fresnel sky reflection, sun specular glitter, and realistic Kelvin bow & stern wake foam!
 */
function createOceanSurface()
{
    const geo = new THREE.PlaneGeometry(4600, 4600, 160, 160);
    geo.rotateX(-Math.PI * 0.5);

    const mat = new THREE.ShaderMaterial({
        transparent: true,
        uniforms: {
            uTime: { value: 0 },
            uSunDir: { value: new THREE.Vector3(0.65, 0.28, 0.55).normalize() },
            uSunColor: { value: new THREE.Color(1.0, 0.84, 0.64) },
            uDeepColor: { value: new THREE.Color(0.025, 0.085, 0.145) },
            uShallowColor: { value: new THREE.Color(0.065, 0.175, 0.245) },
            uSkyColor: { value: new THREE.Color(0.75, 0.68, 0.62) }
        },
        vertexShader: `
            uniform float uTime;
            varying vec3 vWorld;
            varying float vWaveH;
            void main() {
                vec3 p = position;
                float d = length(p.xz);
                float atten = 1.0 - smoothstep(450.0, 2100.0, d);
                float w = sin(p.x * 0.045 + uTime * 1.1) * cos(p.z * 0.038 - uTime * 0.85) * 0.42
                        + sin((p.x * 0.09 - p.z * 0.07) + uTime * 1.7) * 0.18;
                p.y += w * atten;
                vWaveH = w * atten;
                vec4 wp = modelMatrix * vec4(p, 1.0);
                vWorld = wp.xyz;
                gl_Position = projectionMatrix * viewMatrix * wp;
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uSunDir;
            uniform vec3 uSunColor;
            uniform vec3 uDeepColor;
            uniform vec3 uShallowColor;
            uniform vec3 uSkyColor;
            varying vec3 vWorld;
            varying float vWaveH;

            float waveNoise(vec2 p) {
                float a = sin(p.x * 0.18 + uTime * 1.4) * cos(p.y * 0.16 - uTime * 1.1);
                float b = sin((p.x * 0.37 - p.y * 0.29) + uTime * 2.2) * 0.5;
                float c = cos((p.x * 0.82 + p.y * 0.74) - uTime * 2.9) * 0.25;
                return a + b + c;
            }

            void main() {
                vec2 p = vWorld.xz;
                float eps = 0.35;
                float h0 = waveNoise(p);
                float hx = waveNoise(p + vec2(eps, 0.0)) - h0;
                float hz = waveNoise(p + vec2(0.0, eps)) - h0;
                vec3 N = normalize(vec3(-hx * 0.34, 1.0, -hz * 0.34));
                vec3 V = normalize(cameraPosition - vWorld);

                float fres = pow(1.0 - max(0.0, dot(N, V)), 4.2);
                vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(0.45 + vWaveH * 0.65, 0.0, 1.0));
                vec3 col = mix(baseCol, uSkyColor, clamp(fres * 0.82, 0.0, 0.88));

                vec3 H = normalize(uSunDir + V);
                float spec = pow(max(0.0, dot(N, H)), 140.0) * 1.8 + pow(max(0.0, dot(N, H)), 24.0) * 0.22;
                col += uSunColor * spec;

                // Subtle Kelvin bow wave & stern propeller wake foam around CVN-78 hull (z: -168..+168, x: -21..+21)
                float foam = 0.0;
                // Bow V-wake starting near z = +165
                if (p.y < 168.0) {
                    float behindBow = 168.0 - p.y;
                    float wakeX = 16.0 + behindBow * 0.22;
                    float dEdge = abs(abs(p.x) - wakeX);
                    float vBand = exp(-dEdge * dEdge * 0.025) * smoothstep(0.0, 20.0, behindBow) * exp(-behindBow * 0.0028);
                    foam += vBand * (0.45 + 0.45 * sin(p.y * 0.32 - uTime * 3.8));
                }
                // Stern turbulent propeller churn trail (z < -160)
                if (p.y < -156.0) {
                    float aft = -156.0 - p.y;
                    float core = exp(-p.x * p.x / (180.0 + aft * 1.8)) * exp(-aft * 0.0055);
                    float streak = 0.55 + 0.45 * sin(p.x * 0.55) * cos(p.y * 0.25 + uTime * 4.5);
                    foam += core * streak * 0.85;
                }
                // Hull-side waterline foam collar
                if (p.y > -166.0 && p.y < 166.0) {
                    float hullW = 20.8 * (1.0 - smoothstep(105.0, 168.0, p.y));
                    float collar = exp(-abs(abs(p.x) - hullW) * 0.55) * 0.42;
                    foam += collar;
                }

                foam = clamp(foam, 0.0, 0.92);
                col = mix(col, vec3(0.86, 0.91, 0.95) * (0.55 + 0.45 * max(0.2, uSunDir.y)), foam);

                // Smooth horizon atmospheric blend
                float dist = length(vWorld.xz);
                float fogF = smoothstep(520.0, 2250.0, dist);
                col = mix(col, uSkyColor, fogF);

                gl_FragColor = vec4(col, 0.96);
            }
        `
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.0;
    return mesh;
}

class AircraftCarrierStudioApp
{
    constructor()
    {
        this.canvas = document.getElementById('CarrierCanvas');
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.08;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.4, 5200);
        this.camera.position.set(...CAMERA_PRESETS.hero.pos);

        this.controls = new OrbitControls(this.camera, this.canvas);
        this.controls.target.set(...CAMERA_PRESETS.hero.target);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.06;
        this.controls.maxDistance = 950;
        this.controls.minDistance = 4.5;
        this.controls.maxPolarAngle = Math.PI * 0.92;
        this.controls.update();

        // Lights
        this.sunLight = new THREE.DirectionalLight(0xffd2a1, 3.1);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.camera.near = 20;
        this.sunLight.shadow.camera.far = 750;
        const d = 210;
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;
        this.sunLight.shadow.bias = -0.0004;
        this.scene.add(this.sunLight);

        this.hemiLight = new THREE.HemisphereLight(0x89a9cc, 0x263544, 0.95);
        this.scene.add(this.hemiLight);

        this.fillLight = new THREE.DirectionalLight(0x9ec0e8, 0.65);
        this.fillLight.position.set(-180, 75, -140);
        this.scene.add(this.fillLight);

        // Sky & Ocean
        this.skyDome = createSkyDome();
        this.scene.add(this.skyDome);
        this.ocean = createOceanSurface();
        this.scene.add(this.ocean);

        // Build CVN-78 Aircraft Carrier (Empty Flight Deck — Zero Aircraft / Zero Vehicles!)
        this.mats = createCarrierMaterials();
        this.carrierRoot = new THREE.Group();
        this.carrierRoot.name = 'USS_Gerald_R_Ford_CVN78';

        const hullRes = buildCarrierHullAssembly(this.mats);
        const islandRes = buildCarrierIslandAndWeapons(this.mats);
        this.carrierRoot.add(hullRes.group, islandRes.group);
        this.scene.add(this.carrierRoot);

        this.propellers = hullRes.propellers;
        this.jbdPivots = hullRes.jbdPivots;
        this.rotatingRadars = islandRes.rotatingRadars;
        this.flagMeshes = islandRes.flagMeshes || [];

        // State
        this.state = {
            lighting: 'golden',
            drydock: false,
            jbdsRaised: false,
            jbdAngle: 0,
            animateRadars: true,
            wireframe: false
        };

        this._camAnim = null;
        this._clock = new THREE.Clock();

        this.applyLightingPreset('golden');
        this._populateTelemetry(hullRes.counts, islandRes.radarBoltCount);
        this._bindUi();

        window.addEventListener('resize', () => this._onResize());
        this._animate();
    }

    _populateTelemetry(hullCounts, radarBolts)
    {
        let tris = 0;
        this.carrierRoot.traverse(obj =>
        {
            if (obj.isMesh && obj.geometry)
            {
                const g = obj.geometry;
                const count = obj.isInstancedMesh ? obj.count : 1;
                const t = g.index ? (g.index.count / 3) : (g.attributes.position.count / 3);
                tris += Math.round(t * count);
            }
        });
        const totalBolts = (hullCounts.bolts || 0) + (radarBolts || 0);
        const setEl = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
        setEl('stat-tris', `${(tris / 1000).toFixed(1)}k`);
        setEl('stat-brackets', String(hullCounts.brackets || 0));
        setEl('stat-bolts', totalBolts.toLocaleString());
    }

    applyLightingPreset(id)
    {
        const p = LIGHTING_PRESETS[id] || LIGHTING_PRESETS.golden;
        this.state.lighting = id;

        this.scene.background = new THREE.Color(p.bg);
        this.scene.fog = new THREE.FogExp2(p.fog, id === 'overcast' ? 0.00055 : 0.00032);
        this.scene.environment = createNavalEnvironmentMap(this.renderer, id);

        this.sunLight.color.setHex(p.sunColor);
        this.sunLight.intensity = p.sunInt;
        this.sunLight.position.set(...p.sunPos);

        this.hemiLight.color.setHex(p.hemiSky);
        this.hemiLight.groundColor.setHex(p.hemiGnd);
        this.hemiLight.intensity = p.hemiInt;

        this.fillLight.color.setHex(p.fillColor);
        this.fillLight.intensity = p.fillInt;
        this.renderer.toneMappingExposure = p.exposure;

        // Adjust emissive ship illumination for Night Ops vs Daylight
        this.mats.island78Plate.emissiveIntensity = id === 'night' ? 1.55 : 0.18;
        this.mats.bridgeGlass.emissiveIntensity = id === 'night' ? 0.85 : 0.15;
        this.mats.floodLightWarm.emissiveIntensity = p.emissiveBoost * 1.4;
        this.mats.navLightGreen.emissiveIntensity = p.emissiveBoost * 1.8;
        this.mats.navLightRed.emissiveIntensity = p.emissiveBoost * 1.8;

        const sDir = new THREE.Vector3(...p.sunPos).normalize();
        this.skyDome.material.uniforms.uTop.value.setRGB(...p.skyTop);
        this.skyDome.material.uniforms.uHorizon.value.setRGB(...p.skyHorizon);
        this.skyDome.material.uniforms.uSunDir.value.copy(sDir);
        this.skyDome.material.uniforms.uSunColor.value.setHex(p.sunColor);

        const ou = this.ocean.material.uniforms;
        ou.uSunDir.value.copy(sDir);
        ou.uSunColor.value.setHex(p.sunColor);
        ou.uDeepColor.value.setRGB(...p.oceanDeep);
        ou.uShallowColor.value.setRGB(...p.oceanShallow);
        ou.uSkyColor.value.setRGB(...p.skyHorizon);

        document.querySelectorAll('[data-light]').forEach(btn =>
        {
            btn.classList.toggle('active', btn.dataset.light === id);
        });
    }

    flyToPreset(key)
    {
        const preset = CAMERA_PRESETS[key];
        if (!preset) return;
        // Automatically enable Drydock mode when inspecting underwater propellers!
        if (key === 'props' && !this.state.drydock)
        {
            this.setDrydock(true);
        }
        this._camAnim = {
            t: 0,
            dur: 0.95,
            startPos: this.camera.position.clone(),
            endPos: new THREE.Vector3(...preset.pos),
            startTarget: this.controls.target.clone(),
            endTarget: new THREE.Vector3(...preset.target)
        };
        document.querySelectorAll('[data-cam]').forEach(btn =>
        {
            btn.classList.toggle('active', btn.dataset.cam === key);
        });
    }

    setDrydock(on)
    {
        this.state.drydock = !!on;
        this.ocean.visible = !this.state.drydock;
        const btn = document.getElementById('btn-drydock');
        if (btn)
        {
            btn.classList.toggle('active', this.state.drydock);
            btn.textContent = this.state.drydock ? 'Waterline: Drydock' : 'Waterline: Ocean';
        }
    }

    setWireframe(on)
    {
        this.state.wireframe = !!on;
        Object.values(this.mats).forEach(m => { if (m && 'wireframe' in m) m.wireframe = this.state.wireframe; });
        const btn = document.getElementById('btn-wire');
        if (btn) btn.classList.toggle('active', this.state.wireframe);
    }

    exportGlb()
    {
        const exporter = new GLTFExporter();
        exporter.parse(
            this.carrierRoot,
            (res) =>
            {
                const blob = new Blob([res], { type: 'model/gltf-binary' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'USS-Gerald-R-Ford-CVN78-EmptyDeck.glb';
                a.click();
                setTimeout(() => URL.revokeObjectURL(a.href), 3000);
            },
            (err) => console.error('[CVN-78 Export Error]', err),
            { binary: true }
        );
    }

    _bindUi()
    {
        document.querySelectorAll('[data-cam]').forEach(btn =>
        {
            btn.addEventListener('click', () => this.flyToPreset(btn.dataset.cam));
        });
        document.querySelectorAll('[data-light]').forEach(btn =>
        {
            btn.addEventListener('click', () => this.applyLightingPreset(btn.dataset.light));
        });
        document.getElementById('btn-drydock')?.addEventListener('click', () => this.setDrydock(!this.state.drydock));
        document.getElementById('btn-jbd')?.addEventListener('click', (e) =>
        {
            this.state.jbdsRaised = !this.state.jbdsRaised;
            e.currentTarget.classList.toggle('active', this.state.jbdsRaised);
            e.currentTarget.textContent = this.state.jbdsRaised ? 'JBDs: Raised (48°)' : 'JBDs: Stowed';
        });
        document.getElementById('btn-wire')?.addEventListener('click', () => this.setWireframe(!this.state.wireframe));
        document.getElementById('btn-glb')?.addEventListener('click', () => this.exportGlb());
        document.getElementById('btn-toggle-hud')?.addEventListener('click', () =>
        {
            document.getElementById('hud-panel')?.classList.toggle('collapsed');
        });
        // Cancel camera fly animation if user drags manually
        this.controls.addEventListener('start', () => { this._camAnim = null; });
    }

    _onResize()
    {
        const w = window.innerWidth, h = window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    }

    _animate()
    {
        requestAnimationFrame(() => this._animate());
        const dt = Math.min(0.05, this._clock.getDelta());
        const elapsed = this._clock.elapsedTime;

        // Ocean wave & wake animation
        this.ocean.material.uniforms.uTime.value = elapsed;

        // Subtle realistic carrier heave & roll when in open ocean (rock-solid in Drydock)
        if (!this.state.drydock)
        {
            this.carrierRoot.position.y = Math.sin(elapsed * 0.55) * 0.14;
            this.carrierRoot.rotation.z = Math.sin(elapsed * 0.42) * 0.0045;
            this.carrierRoot.rotation.x = Math.cos(elapsed * 0.36) * 0.0022;
        }
        else
        {
            this.carrierRoot.position.y *= 0.9;
            this.carrierRoot.rotation.z *= 0.9;
            this.carrierRoot.rotation.x *= 0.9;
        }

        // Rotate navigation radar scanner bars & underwater bronze propellers
        if (this.state.animateRadars)
        {
            for (const r of this.rotatingRadars) r.obj.rotation.y += dt * r.speed;
            for (let i = 0; i < this.propellers.length; i++)
            {
                this.propellers[i].rotation.z += dt * (i % 2 === 0 ? 1.8 : -1.8);
            }
        }

        // Gentle sea-breeze cloth ripple on the U.S. Navy Ensign & signal flags rigged on the watchtower mast
        for (const fm of this.flagMeshes)
        {
            const posAttr = fm.geometry.attributes.position;
            const base = fm.userData.basePos;
            const ph = fm.userData.phase || 0;
            for (let i = 0; i < posAttr.count; i++)
            {
                const bx = base[i * 3];
                const by = base[i * 3 + 1];
                const wave = Math.sin(bx * 2.4 - elapsed * 5.2 + ph) * 0.14 * Math.min(1, bx / 1.4)
                           + Math.sin(bx * 4.8 - elapsed * 8.1 + by * 1.5 + ph) * 0.04 * Math.min(1, bx / 1.4);
                posAttr.setZ(i, wave);
            }
            posAttr.needsUpdate = true;
        }

        // Smooth hydraulic JBD raise/lower animation
        const targetJbd = this.state.jbdsRaised ? 0.84 : 0.0;
        this.state.jbdAngle += (targetJbd - this.state.jbdAngle) * Math.min(1, dt * 4.5);
        for (const piv of this.jbdPivots) piv.rotation.x = this.state.jbdAngle;

        // Smooth camera preset fly-to interpolation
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

window.CarrierStudio = new AircraftCarrierStudioApp();
