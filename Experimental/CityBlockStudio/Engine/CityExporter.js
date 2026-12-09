/*==========================================================================================================================================
                                                       CITYEXPORTER.JS
==========================================================================================================================================*/
// Export paths for the City Block Studio: the generated *architecture* and the *fractured pieces*
// must both survive the trip into a game engine with their material tags, per-piece physics data and
// blast metadata intact.
//
//   Architecture  :  .obj  (+ companion .json material table)
//                    .stl  (binary, manifold-friendly)
//                    .glb  (GLTF with per-bucket materials + per-building hierarchy)
//                    .json (the City Block spec: every building's parameters & damage plan)
//   Fractured      :  .glb  (one node per fragment, so the engine can attach rigid bodies)
//                    .json (fragment table: centroid, volume, mass, velocity, spin, landing, material)
//                    .obj  (single merged mesh + a '' group per fragment)
//
// Everything is authored here rather than in the UI module so headless proofs and the browser
// produce byte-identical files.

import { PartNames } from './MeshBuilder.js';

/*==========================================================================================================================
                                                       OBJ / STL
==========================================================================================================================*/
function ObjHeader(Title, Notes)
{
    let Out = `# Frontier City Block Studio — ${Title}\n`;
    for (const N of Notes) Out += `# ${N}\n`;
    return Out;
}

/** Wavefront OBJ with one `o`/`g` block per material bucket. */
export function ExportBuildingObj(Builder, Name, Notes = [])
{
    let Out = ObjHeader(Name, Notes);
    let Base = 1;
    const Buckets = new Map();
    for (let T = 0; T < Builder.Indices.length / 3; ++T)
    {
        const P = Builder.Parts[Builder.Indices[T * 3]];
        let List = Buckets.get(P);
        if (!List) { List = []; Buckets.set(P, List); }
        List.push(T);
    }
    for (const [PartId, Tris] of Buckets)
    {
        Out += `o ${Name}_${PartNames[PartId]}\ng ${PartNames[PartId]}\nusemtl ${PartNames[PartId]}\n`;
        const Written = new Set();
        for (const T of Tris)
        {
            for (let K = 0; K < 3; ++K)
            {
                const V = Builder.Indices[T * 3 + K];
                if (Written.has(V)) continue;
                Written.add(V);
                Out += `v ${Builder.Positions[V * 3].toFixed(5)} ${Builder.Positions[V * 3 + 1].toFixed(5)} ${Builder.Positions[V * 3 + 2].toFixed(5)}\n`;
            }
        }
        for (const V of Written) Out += `vt ${Builder.Uvs[V * 2].toFixed(5)} ${Builder.Uvs[V * 2 + 1].toFixed(5)}\n`;
        for (const V of Written) Out += `vn ${Builder.Normals[V * 3].toFixed(4)} ${Builder.Normals[V * 3 + 1].toFixed(4)} ${Builder.Normals[V * 3 + 2].toFixed(4)}\n`;
        for (const T of Tris)
        {
            const A = Builder.Indices[T * 3], B = Builder.Indices[T * 3 + 1], C = Builder.Indices[T * 3 + 2];
            Out += `f ${A + Base}/${A + Base}/${A + Base} ${B + Base}/${B + Base}/${B + Base} ${C + Base}/${C + Base}/${C + Base}\n`;
        }
        Base += Builder.Positions.length / 3;
    }
    return Out;
}

/** Binary STL (80-byte header + uint32 count + 50-byte triangles). */
export function ExportBuildingStl(Builder, Name)
{
    const TriCount = Builder.Indices.length / 3;
    const Buf = new ArrayBuffer(84 + TriCount * 50);
    const View = new DataView(Buf);
    const Enc = new TextEncoder();
    const Header = Enc.encode(`Frontier City Block Studio ${Name}`.slice(0, 79));
    new Uint8Array(Buf, 0, 80).set(Header);
    View.setUint32(80, TriCount, true);
    let Off = 84;
    const P = Builder.Positions, N = Builder.Normals, I = Builder.Indices;
    for (let T = 0; T < TriCount; ++T)
    {
        const A = I[T * 3], B = I[T * 3 + 1], C = I[T * 3 + 2];
        const Nx = (N[A * 3] + N[B * 3] + N[C * 3]) / 3;
        const Ny = (N[A * 3 + 1] + N[B * 3 + 1] + N[C * 3 + 1]) / 3;
        const Nz = (N[A * 3 + 2] + N[B * 3 + 2] + N[C * 3 + 2]) / 3;
        View.setFloat32(Off, Nx, true); View.setFloat32(Off + 4, Ny, true); View.setFloat32(Off + 8, Nz, true);
        Off += 12;
        for (const V of [A, B, C])
        {
            View.setFloat32(Off, P[V * 3], true);
            View.setFloat32(Off + 4, P[V * 3 + 1], true);
            View.setFloat32(Off + 8, P[V * 3 + 2], true);
            Off += 12;
        }
        View.setUint16(Off, 0, true);
        Off += 2;
    }
    return Buf;
}

/*==========================================================================================================================
                                                  FRAGMENT TABLES
==========================================================================================================================*/
export function FragmentTableJson(Result, BuildingInfo, Preset)
{
    return {
        schema: 'frontier.cityblock.fracture/1',
        building: BuildingInfo,
        preset: Preset,
        stats: Result.Stats,
        units: { length: 'm', mass: 'kg', velocity: 'm/s', volume: 'm3' },
        fragments: Result.Fragments.map(F => ({
            id: F.Id,
            kind: F.Kind,
            role: F.Role,
            zone: F.Zone,
            triangles: F.TriangleCount,
            indexStart: F.IndexStart,
            indexCount: F.IndexCount,
            centroid: F.Centroid.map(Round4),
            bounds: { min: F.Bounds.Min.map(Round4), max: F.Bounds.Max.map(Round4) },
            volume: Round4(F.Volume),
            area: Round4(F.Area),
            thickness: Round4(F.Thickness),
            mass: Round3(F.Mass),
            density: F.Density,
            materials: Object.fromEntries(Object.entries(F.Materials).filter(([, V]) => V > 0.005).map(([K, V]) => [K, Round3(V)])),
            velocity: F.Velocity.map(Round3),
            speed: Round3(F.Speed),
            spin: F.Spin.map(Round3),
            blastDistance: Round3(F.BlastDistance),
            landing: F.Landing.map(Round4),
            flightTime: Round3(F.FlightTime)
        }))
    };
}

/** Flat table for engine-side rigid-body setup (one object per fragment). */
export function FragmentCsv(Result)
{
    const Rows = ['id,kind,role,zone,mass_kg,volume_m3,cx,cy,cz,vx,vy,vz,spin_x,spin_y,spin_z,land_x,land_z,triangles'];
    for (const F of Result.Fragments)
    {
        Rows.push([
            F.Id, F.Kind, F.Role, F.Zone, Round3(F.Mass), Round4(F.Volume),
            Round3(F.Centroid[0]), Round3(F.Centroid[1]), Round3(F.Centroid[2]),
            Round3(F.Velocity[0]), Round3(F.Velocity[1]), Round3(F.Velocity[2]),
            Round3(F.Spin[0]), Round3(F.Spin[1]), Round3(F.Spin[2]),
            Round3(F.Landing[0]), Round3(F.Landing[2]), F.TriangleCount
        ].join(','));
    }
    return Rows.join('\n');
}

/** Building spec JSON — enough to regenerate this exact batch in another engine or tool. */
export function CityBatchJson(Buildings, Config)
{
    return {
        schema: 'frontier.cityblock.batch/1',
        generated: new Date().toISOString(),
        config: Config,
        summary: {
            count: Buildings.length,
            triangles: Buildings.reduce((S, B) => S + B.Stats.Triangles, 0),
            windows: Buildings.reduce((S, B) => S + B.Stats.Windows, 0),
            styles: [...new Set(Buildings.map(B => B.StyleId))]
        },
        buildings: Buildings.map(B => ({
            id: B.Id,
            name: B.Name,
            style: B.StyleId,
            styleLabel: B.StyleLabel,
            archetype: B.Archetype,
            seed: B.Seed,
            footprint: { width: Round3(B.FootprintWidth), depth: Round3(B.FootprintDepth) },
            storeys: B.Storeys,
            height: Round3(B.Height),
            damageProfile: B.DamageProfile,
            stats: B.Stats,
            volumes: B.Volumes.map(V => ({ name: V.Name, role: V.Role, baseY: Round3(V.BaseY), topY: Round3(V.TopY), footprint: V.Poly.map(P => [Round3(P[0]), Round3(P[1])]) })),
            damage: {
                blasts: B.DamageMap.Blasts.map(X => ({ face: X.Face, u: Round3(X.U), v: Round3(X.V), rx: Round3(X.Rx), ry: Round3(X.Ry) })),
                collapseBand: B.DamageMap.CollapseBand,
                roofCraters: B.DamageMap.RoofCraters.map(C => ({ x: Round3(C.X), z: Round3(C.Z), rx: Round3(C.Rx), rz: Round3(C.Rz) }))
            }
        }))
    };
}

const Round3 = (V) => Math.round(V * 1000) / 1000;
const Round4 = (V) => Math.round(V * 10000) / 10000;

export const ExporterMeta = { ObjHeader, PartNames };
