/*==========================================================================================================================================
                                        DESERT CANYON — ROCK 2.0 QEF BAKE & EROSION WORKER
   Compiles a real Rock Formation 2.0 document, optionally runs real Rock2RealtimeSimulator sparse-SDF wind/rain erosion, extracts a sharp
   QEF Dual Contouring mesh, and transfers typed arrays back to the main thread with zero UI blocking.
==========================================================================================================================================*/

import { compileRock2Stack, bakeRock2StackQefMesh } from '../RockCliff/RockFormationStackEngine.js?v=20261218j';
import { Rock2RealtimeSimulator } from '../RockCliff/RockSimulationStackEngine.js?v=20261218j';
import { buildDesertRock2Document, DESERT_ROCK2_MAP } from './DesertRock2Presets.js?v=20261218j';

export function bakeDesertRock2Sync(req)
{
    const {
        presetId,
        seed = 1042,
        weatheringMode = 'basic',
        resolution = null,
        windSteps = 8,
        rainSteps = 4
    } = req;
    const spec = DESERT_ROCK2_MAP[presetId] || DESERT_ROCK2_MAP['r2-red-canyon-wall'];
    const doc = buildDesertRock2Document(spec.id, seed, weatheringMode);
    const compiled = compileRock2Stack(doc);

    let simulator = null;
    if ((windSteps > 0 || rainSteps > 0) && doc.simulationStack?.length)
    {
        simulator = new Rock2RealtimeSimulator({
            resolution: Math.min(58, Math.max(46, (resolution || spec.defaultRes || 60) - 4)),
            particleCount: 1000,
            rainParticleCount: 1100,
            particlesPerStep: 130
        });
        simulator.initializeFromCompiledStack(compiled, doc.simulationStack, doc);
        if (windSteps > 0)
        {
            simulator.startSeason('wind', compiled, doc.simulationStack, doc);
            simulator.stepSimulation(windSteps, { processId: 'wind', forceMetrics: false });
        }
        if (rainSteps > 0)
        {
            simulator.startSeason('hydraulic', compiled, doc.simulationStack, doc);
            simulator.stepSimulation(rainSteps, { processId: 'hydraulic', forceMetrics: false });
        }
        simulator.pauseSeason('Baked');
    }

    const res = resolution || spec.defaultRes || 72;
    const { mesh, sdfStats } = bakeRock2StackQefMesh(compiled, {
        resolution: res,
        simulator,
        taubinPasses: 1
    });

    const positions = mesh.positions instanceof Float32Array ? mesh.positions : new Float32Array(mesh.positions);
    const normals = mesh.normals instanceof Float32Array ? mesh.normals : new Float32Array(mesh.normals);
    const rawCol = mesh.albedos || mesh.colors;
    const colors = rawCol instanceof Float32Array ? rawCol : new Float32Array(rawCol);
    const indices = mesh.indices instanceof Uint32Array ? mesh.indices : new Uint32Array(mesh.indices);

    // Compute exact mesh minY so instances embed cleanly without floating
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3)
    {
        const x = positions[i], y = positions[i + 1], z = positions[i + 2];
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
        if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    if (!Number.isFinite(minY)) { minX = minY = minZ = 0; maxX = maxY = maxZ = 1; }

    return {
        presetId: spec.id,
        seed,
        positions,
        normals,
        colors,
        indices,
        bounds: { minX, minY, minZ, maxX, maxY, maxZ },
        stats: {
            ...sdfStats,
            windSteps,
            rainSteps,
            erodedVolumeM3: simulator?.metrics?.erodedVolumeM3 || 0
        }
    };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined')
{
    self.onmessage = (ev) =>
    {
        const req = ev.data || {};
        try
        {
            const out = bakeDesertRock2Sync(req);
            self.postMessage(
                { jobId: req.jobId, ok: true, result: out },
                [out.positions.buffer, out.normals.buffer, out.colors.buffer, out.indices.buffer]
            );
        }
        catch (err)
        {
            self.postMessage({
                jobId: req.jobId,
                ok: false,
                error: err?.message || String(err)
            });
        }
    };
}
