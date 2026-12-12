import { ParticleDemoEngine } from './ParticleDemoEngine.js?v=6';

const Canvas = document.getElementById('demo-canvas');
const Engine = new ParticleDemoEngine(Canvas);

const State = {
    autoSphere: true,
    swayCamera: false,
    spherePhase: 0,
    camPhase: 0,
    dragMode: null, // 'orbit' | 'pan' | 'sphere'
    lastX: 0,
    lastY: 0
};

const ArchNames = [
    'Naive Flat 2D (No Parallax · No Hit)',
    '4-Layer 2D Parallax + Depth Occlusion',
    '4-Layer 2D + G-Buffer SDF Hit & Bounce'
];

function SyncHudCounts()
{
    const Count = Engine.archMode === 0 ? Engine.particlesPerLayer : Engine.totalParticles;
    document.getElementById('hud-pcount').textContent = Count.toLocaleString();
    document.getElementById('hud-arch-label').textContent = ArchNames[Engine.archMode];
}

// Architecture tabs
document.querySelectorAll('.mode-tab').forEach(Btn =>
{
    Btn.addEventListener('click', () =>
    {
        document.querySelectorAll('.mode-tab').forEach(B => B.classList.remove('active'));
        Btn.classList.add('active');
        const M = Btn.dataset.arch;
        Engine.archMode = M === 'naive' ? 0 : (M === 'parallax' ? 1 : 2);
        SyncHudCounts();
    });
});

// Weather presets
document.querySelectorAll('.preset-btn').forEach(Btn =>
{
    Btn.addEventListener('click', () =>
    {
        document.querySelectorAll('.preset-btn').forEach(B => B.classList.remove('active'));
        Btn.classList.add('active');
        const W = Btn.dataset.weather;
        Engine.weather = W === 'rain' ? 0 : (W === 'sparks' ? 1 : 2);
        if (W === 'sparks')
        {
            Engine.bounceEnergy = 0.85;
            Engine.windX = 0.45;
            document.getElementById('rng-bounce').value = '0.85';
            document.getElementById('val-bounce').textContent = '0.85';
            document.getElementById('rng-wind').value = '0.45';
            document.getElementById('val-wind').textContent = '+0.45';
        }
        else if (W === 'snow')
        {
            Engine.bounceEnergy = 0.35;
            Engine.windX = 0.22;
            document.getElementById('rng-bounce').value = '0.35';
            document.getElementById('val-bounce').textContent = '0.35';
            document.getElementById('rng-wind').value = '0.22';
            document.getElementById('val-wind').textContent = '+0.22';
        }
        else
        {
            Engine.bounceEnergy = 0.68;
            Engine.windX = 0.35;
            document.getElementById('rng-bounce').value = '0.68';
            document.getElementById('val-bounce').textContent = '0.68';
            document.getElementById('rng-wind').value = '0.35';
            document.getElementById('val-wind').textContent = '+0.35';
        }
    });
});

// Top-right viewport toggles
const DebugBtn = document.getElementById('btn-toggle-debug');
DebugBtn.addEventListener('click', () =>
{
    Engine.debugMode = !Engine.debugMode;
    DebugBtn.classList.toggle('active', Engine.debugMode);
});

const AutoSphereBtn = document.getElementById('btn-auto-sphere');
AutoSphereBtn.addEventListener('click', () =>
{
    State.autoSphere = !State.autoSphere;
    AutoSphereBtn.classList.toggle('active', State.autoSphere);
});

const SwayCamBtn = document.getElementById('btn-sway-cam');
SwayCamBtn.addEventListener('click', () =>
{
    State.swayCamera = !State.swayCamera;
    SwayCamBtn.classList.toggle('active', State.swayCamera);
});

document.getElementById('btn-reset-cam').addEventListener('click', () =>
{
    Engine.target = [0.0, 2.4, 0.0];
    Engine.yaw = 0.42;
    Engine.pitch = 0.24;
    Engine.distance = 14.5;
    Engine.hasPrevCamera = false;
});

// Sliders
document.getElementById('rng-density').addEventListener('input', E =>
{
    const V = Number(E.target.value);
    Engine.setParticlesPerLayer(V);
    document.getElementById('val-density').textContent = V.toLocaleString();
    SyncHudCounts();
});

document.getElementById('rng-reproj').addEventListener('input', E =>
{
    const V = Number(E.target.value);
    Engine.reprojScale = V;
    document.getElementById('val-reproj').textContent = `${V.toFixed(2)}×`;
});

document.getElementById('rng-band').addEventListener('input', E =>
{
    const V = Number(E.target.value);
    Engine.contactBand = V;
    document.getElementById('val-band').textContent = `${V.toFixed(1)} m`;
});

document.getElementById('rng-bounce').addEventListener('input', E =>
{
    const V = Number(E.target.value);
    Engine.bounceEnergy = V;
    document.getElementById('val-bounce').textContent = V.toFixed(2);
});

document.getElementById('rng-wind').addEventListener('input', E =>
{
    const V = Number(E.target.value);
    Engine.windX = V;
    document.getElementById('val-wind').textContent = (V >= 0 ? '+' : '') + V.toFixed(2);
});

const BindSphereSlider = (Id, ValId, AxisIdx) =>
{
    document.getElementById(Id).addEventListener('input', E =>
    {
        State.autoSphere = false;
        AutoSphereBtn.classList.remove('active');
        const V = Number(E.target.value);
        Engine.spherePos[AxisIdx] = V;
        document.getElementById(ValId).textContent = `${V.toFixed(1)} m`;
    });
};
BindSphereSlider('rng-sph-x', 'val-sph-x', 0);
BindSphereSlider('rng-sph-y', 'val-sph-y', 1);
BindSphereSlider('rng-sph-z', 'val-sph-z', 2);

// Pointer Camera & Sphere Controls
Canvas.addEventListener('contextmenu', E => E.preventDefault());
Canvas.addEventListener('pointerdown', E =>
{
    Canvas.setPointerCapture(E.pointerId);
    State.lastX = E.clientX;
    State.lastY = E.clientY;
    if (E.altKey) State.dragMode = 'sphere';
    else if (E.button === 2 || E.shiftKey) State.dragMode = 'pan';
    else State.dragMode = 'orbit';
});

Canvas.addEventListener('pointermove', E =>
{
    if (!State.dragMode) return;
    const Dx = E.clientX - State.lastX;
    const Dy = E.clientY - State.lastY;
    State.lastX = E.clientX;
    State.lastY = E.clientY;

    if (State.dragMode === 'orbit')
    {
        Engine.yaw -= Dx * 0.0065;
        Engine.pitch = Math.max(-0.15, Math.min(1.25, Engine.pitch + Dy * 0.0055));
    }
    else if (State.dragMode === 'pan')
    {
        const CosY = Math.cos(Engine.yaw), SinY = Math.sin(Engine.yaw);
        const PanScale = Engine.distance * 0.0014;
        Engine.target[0] -= (Dx * CosY) * PanScale;
        Engine.target[2] += (Dx * SinY) * PanScale;
        Engine.target[1] = Math.max(0.5, Math.min(12.0, Engine.target[1] + Dy * PanScale));
    }
    else if (State.dragMode === 'sphere')
    {
        State.autoSphere = false;
        AutoSphereBtn.classList.remove('active');
        const CosY = Math.cos(Engine.yaw), SinY = Math.sin(Engine.yaw);
        Engine.spherePos[0] = Math.max(-9, Math.min(9, Engine.spherePos[0] + Dx * 0.022 * CosY));
        Engine.spherePos[2] = Math.max(-8, Math.min(8, Engine.spherePos[2] - Dx * 0.022 * SinY));
        Engine.spherePos[1] = Math.max(1.2, Math.min(8.0, Engine.spherePos[1] - Dy * 0.022));
        document.getElementById('rng-sph-x').value = Engine.spherePos[0].toFixed(1);
        document.getElementById('val-sph-x').textContent = `${Engine.spherePos[0].toFixed(1)} m`;
        document.getElementById('rng-sph-y').value = Engine.spherePos[1].toFixed(1);
        document.getElementById('val-sph-y').textContent = `${Engine.spherePos[1].toFixed(1)} m`;
        document.getElementById('rng-sph-z').value = Engine.spherePos[2].toFixed(1);
        document.getElementById('val-sph-z').textContent = `${Engine.spherePos[2].toFixed(1)} m`;
    }
});

Canvas.addEventListener('pointerup', E =>
{
    State.dragMode = null;
    try { Canvas.releasePointerCapture(E.pointerId); } catch {}
});

Canvas.addEventListener('wheel', E =>
{
    E.preventDefault();
    const Scale = Math.exp(E.deltaY * 0.0011);
    Engine.distance = Math.max(4.5, Math.min(34.0, Engine.distance * Scale));
}, { passive: false });

// Main Loop
SyncHudCounts();
let LastT = performance.now();
let FpsFrames = 0;
let LastFpsT = LastT;

function Tick(Now)
{
    const Dt = Math.min(0.04, Math.max(0.001, (Now - LastT) * 0.001));
    LastT = Now;

    if (State.autoSphere)
    {
        State.spherePhase += Dt * 0.95;
        Engine.spherePos[0] = Math.sin(State.spherePhase) * 3.8;
        Engine.spherePos[1] = 3.3 + Math.sin(State.spherePhase * 1.7) * 0.95;
        Engine.spherePos[2] = 1.6 + Math.cos(State.spherePhase * 0.8) * 2.2;
        document.getElementById('rng-sph-x').value = Engine.spherePos[0].toFixed(1);
        document.getElementById('val-sph-x').textContent = `${Engine.spherePos[0].toFixed(1)} m`;
        document.getElementById('rng-sph-y').value = Engine.spherePos[1].toFixed(1);
        document.getElementById('val-sph-y').textContent = `${Engine.spherePos[1].toFixed(1)} m`;
        document.getElementById('rng-sph-z').value = Engine.spherePos[2].toFixed(1);
        document.getElementById('val-sph-z').textContent = `${Engine.spherePos[2].toFixed(1)} m`;
    }

    if (State.swayCamera && !State.dragMode)
    {
        State.camPhase += Dt * 0.65;
        Engine.yaw = 0.42 + Math.sin(State.camPhase) * 0.36;
        Engine.pitch = 0.24 + Math.sin(State.camPhase * 0.7) * 0.08;
        Engine.distance = 14.5 + Math.cos(State.camPhase * 1.1) * 2.4;
    }

    Engine.stepAndRender(Dt);

    FpsFrames++;
    if (Now - LastFpsT >= 450)
    {
        const Fps = Math.round((FpsFrames * 1000) / (Now - LastFpsT));
        FpsFrames = 0;
        LastFpsT = Now;
        document.getElementById('fps-pill').textContent =
            Engine.archMode === 0 ? `${Fps} FPS · 1 × Flat 2D` : `${Fps} FPS · 4 × 2D Layers`;
        document.getElementById('hud-impacts').textContent =
            Engine.archMode === 2 ? Engine.activeImpactsEstimate.toLocaleString() : '0';
    }

    if (Engine.isSoftwareGl) setTimeout(() => requestAnimationFrame(Tick), 24);
    else requestAnimationFrame(Tick);
}
requestAnimationFrame(Tick);

window.MultiLayerParticleDemo = { Engine, State };
