/*============================================================================================================================================
                                                         VEHICLEPLUMECOMMON.SLANG
============================================================================================================================================*/
// 1:1 Frontier Z-Up Slang port of Experimental/VehicleHmiPrototype PlumeRecords.wgsl.
// Dual toroidal cell lattices (coarse 2h velocity/pressure/vorticity/light + fine h thermo [smoke, heat, flame, soot])
// that follow the vehicle by zero-copy toroidal relabelling: world cell c lives at texel ((c.xy % N.xy) + N.xy) % N.xy, c.z.

module VehiclePlumeCommon;

public static const float kPlumeSpeedCeiling = 40.0; // [m/s]
public static const float kPlumeInversePi    = 0.31830988618;

// 320 bytes (20 x 16B vectors), matched byte-for-byte in C++ VehiclePlumeUniformRecord
public struct VehiclePlumeRecord
{
    public int4   VelocityOrigin;      // [cell] xyz world coarse cell of window min corner (z = 0), w step ordinal
    public int4   PriorVelocityOrigin; // [cell] xyz prior window coarse origin, w source count
    public uint4  VelocityExtent;      // [cell] xyz coarse lattice extent, w unused
    public uint4  ThermoExtent;        // [cell] xyz fine lattice extent, w debug cell view flag
    public float4 Lattice;             // x fine edge h [m], y coarse edge 2h [m], z floor height [m], w step duration dt [s]
    public float4 Forces;              // x buoyancy [m/s^2/K], y smoke weight [m/s^2], z vorticity confinement, w curl turbulence [m/s]
    public float4 Retention;           // x smoke, y heat, z flame, w velocity retention multipliers for this step
    public float4 Wind;                // xyz ambient flow [m/s], w elapsed seconds [s]
    public float4 SourceMinimum;       // xyz bounds of active sources [m], w frame duration [s]
    public float4 SourceMaximum;       // xyz bounds of active sources [m], w flame emission scale
    public float4 Optical;             // x smoke extinction [1/m], y smoke albedo, z soot extinction [1/m], w max march samples
    public float4 Sun;                 // xyz unit direction toward sun (Z-Up), w soot albedo
    public float4 Combustion;          // x soot shed per flame per s [1/s], y heat released per flame per s [K/s], z soot retention, w unused
    public float4 Scattering;          // x multiple-scattering strength, y phase anisotropy g, z ambient scale, w fire-light scale
    public float4 Detail;              // x sub-cell detail strength, y detail freq [1/m], z turbulence freq [1/m], w unused
    public float4 Flame;               // x core temp [K], y tip temp [K], z heat half-saturation [K], w unused
    // Moving vehicle chassis OBB collider in Frontier Z-Up (parts & drags smoke around fenders and rear deck)
    public float4 VehicleCenterYaw;    // xyz world center [m], w yaw [rad]
    public float4 VehicleHalfExtents;  // xyz OBB half-extents [m], w collider enabled (1.0 or 0.0)
    public float4 VehicleVelocity;     // xyz linear velocity [m/s], w yaw angular rate [rad/s]
    public float4 SunRadianceExposure; // xyz linear sun illuminance, w display exposure
};

// 48 bytes (3 x float4), matched byte-for-byte in C++ VehiclePlumeSourceRecord
public struct VehiclePlumeSource
{
    public float4 PositionRadius; // xyz world centre [m], w Gaussian radius [m]
    public float4 Velocity;       // xyz injected momentum [m/s], w unused
    public float4 Rates;          // x smoke [1/s], y heat [K/s], z flame [1/s], w soot [1/s]
};

// 144 bytes (9 x 16B), matched byte-for-byte in C++ VehiclePlumeFireLightRecord
public struct VehiclePlumeFireLights
{
    public uint4  Count;             // x lights in use (0..4)
    public float4 PositionRadius[4]; // xyz world [m], w softening radius [m]
    public float4 Radiance[4];       // rgb intensity, w unused
};

//------------------------------------------------------------------------------------------------------------------------
//                                                 TOROIDAL ADDRESSING
//------------------------------------------------------------------------------------------------------------------------

public int3 WrapLattice(int3 cell, uint3 extent)
{
    int3 edge = int3(extent);
    int2 wrappedXY = ((cell.xy % edge.xy) + edge.xy) % edge.xy;
    return int3(wrappedXY.x, wrappedXY.y, clamp(cell.z, 0, edge.z - 1));
}

public int3 ResolveVelocityTexel(VehiclePlumeRecord plume, int3 localCell)
{
    return WrapLattice(plume.VelocityOrigin.xyz + localCell, plume.VelocityExtent.xyz);
}

public int3 ResolveThermoTexel(VehiclePlumeRecord plume, int3 localCell)
{
    return WrapLattice(int3(2 * plume.VelocityOrigin.x, 2 * plume.VelocityOrigin.y, 0) + localCell, plume.ThermoExtent.xyz);
}

public float3 ProjectVelocityWorld(VehiclePlumeRecord plume, uint3 localCell)
{
    float3 cell = float3(plume.VelocityOrigin.xyz + int3(localCell)) + 0.5;
    return float3(cell.x * plume.Lattice.y, cell.y * plume.Lattice.y, plume.Lattice.z + cell.z * plume.Lattice.y);
}

public float3 ProjectThermoWorld(VehiclePlumeRecord plume, uint3 localCell)
{
    float3 cell = float3(int3(2 * plume.VelocityOrigin.x, 2 * plume.VelocityOrigin.y, 0) + int3(localCell)) + 0.5;
    return float3(cell.x * plume.Lattice.x, cell.y * plume.Lattice.x, plume.Lattice.z + cell.z * plume.Lattice.x);
}

// Sampling coordinates: REPEAT on U/V performs toroidal wrap; CLAMP_TO_EDGE on W clamps floor/ceiling
public float3 ProjectVelocityCoordinates(VehiclePlumeRecord plume, float3 position)
{
    float3 span = float3(plume.VelocityExtent.xyz) * plume.Lattice.y;
    return float3(position.x / span.x, position.y / span.y, (position.z - plume.Lattice.z) / span.z);
}

public float3 ProjectThermoCoordinates(VehiclePlumeRecord plume, float3 position)
{
    float3 span = float3(plume.ThermoExtent.xyz) * plume.Lattice.x;
    return float3(position.x / span.x, position.y / span.y, (position.z - plume.Lattice.z) / span.z);
}

public bool ClassifyWindowInterior(float3 position, int3 origin, uint3 extent, float edge, float floorHeight)
{
    float3 localPos = float3(
        position.x / edge - float(origin.x),
        position.y / edge - float(origin.y),
        (position.z - floorHeight) / edge);
    float3 extF = float3(extent);
    return (localPos.x >= 0.5 && localPos.y >= 0.5 && localPos.z >= 0.5) &&
           (localPos.x <= extF.x - 0.5 && localPos.y <= extF.y - 0.5 && localPos.z <= extF.z - 0.5);
}

public bool ClassifyPriorVelocity(VehiclePlumeRecord plume, float3 position)
{
    return ClassifyWindowInterior(position, plume.PriorVelocityOrigin.xyz, plume.VelocityExtent.xyz, plume.Lattice.y, plume.Lattice.z);
}

public bool ClassifyPriorThermo(VehiclePlumeRecord plume, float3 position)
{
    return ClassifyWindowInterior(
        position,
        int3(2 * plume.PriorVelocityOrigin.x, 2 * plume.PriorVelocityOrigin.y, 0),
        plume.ThermoExtent.xyz,
        plume.Lattice.x,
        plume.Lattice.z);
}

public bool ClassifySourceBounds(VehiclePlumeRecord plume, float3 position)
{
    if (plume.PriorVelocityOrigin.w <= 0) return false;
    return (position.x >= plume.SourceMinimum.x && position.y >= plume.SourceMinimum.y && position.z >= plume.SourceMinimum.z) &&
           (position.x <= plume.SourceMaximum.x && position.y <= plume.SourceMaximum.y && position.z <= plume.SourceMaximum.z);
}

// Gaussian source weight exp(-1.7 * d^2 / r^2), lifted +0.55 cell above ground contact patch, zero past 3.5 radii
public float ResolveSourceWeight(VehiclePlumeSource source, float3 position, float edge)
{
    float radius = max(source.PositionRadius.w, 0.75 * edge);
    float3 offset = (position - source.PositionRadius.xyz - float3(0.0, 0.0, 0.55 * edge)) / radius;
    float sq = dot(offset, offset);
    return (sq > 12.25) ? 0.0 : exp(-1.7 * sq);
}

//------------------------------------------------------------------------------------------------------------------------
//                                           SCENE & MOVING VEHICLE OBSTRUCTION
//------------------------------------------------------------------------------------------------------------------------

// Signed distance to ground plane (z = 0) and moving hero chassis OBB; negative inside solid
public float SampleVehicleSceneSdf(VehiclePlumeRecord plume, float3 position, out bool hitVehicle)
{
    hitVehicle = false;
    float dGround = position.z;
    float dBest   = dGround;

    if (plume.VehicleHalfExtents.w > 0.5)
    {
        float3 rel = position - plume.VehicleCenterYaw.xyz;
        float yaw  = plume.VehicleCenterYaw.w;
        float c    = cos(yaw);
        float s    = sin(yaw);
        float3 localP = float3(rel.x * c + rel.y * s, -rel.x * s + rel.y * c, rel.z);
        float3 q      = abs(localP) - plume.VehicleHalfExtents.xyz;
        float dBox    = length(max(q, float3(0.0, 0.0, 0.0))) + min(max(q.x, max(q.y, q.z)), 0.0);
        if (dBox < dBest)
        {
            dBest      = dBox;
            hitVehicle = true;
        }
    }
    return dBest;
}

// Returns float4(solidVelocity, 1.0) inside solid or float4(0, 0, 0, 0) in open air
public float4 ResolvePlumeSolid(VehiclePlumeRecord plume, float3 position, float edge, float solidReachCells)
{
    bool hitVehicle = false;
    float sdf = SampleVehicleSceneSdf(plume, position, hitVehicle);
    if (sdf >= solidReachCells * edge)
    {
        return float4(0.0, 0.0, 0.0, 0.0);
    }

    float3 vel = float3(0.0, 0.0, 0.0);
    if (hitVehicle)
    {
        float3 arm = position - plume.VehicleCenterYaw.xyz;
        float3 rotVel = float3(-plume.VehicleVelocity.w * arm.y, plume.VehicleVelocity.w * arm.x, 0.0);
        vel = plume.VehicleVelocity.xyz + rotVel;
        float spd = length(vel);
        if (spd > kPlumeSpeedCeiling)
        {
            vel *= (kPlumeSpeedCeiling / spd);
        }
    }
    return float4(vel, 1.0);
}

//------------------------------------------------------------------------------------------------------------------------
//                                                   FLAME COLOUR
//------------------------------------------------------------------------------------------------------------------------

// Helland's Planckian locus fit decoded to linear Rec.709 (1000-6600 K)
public float3 ResolveBlackbodyColour(float temperatureK)
{
    float hecto = clamp(temperatureK, 1000.0, 6600.0) * 0.01;
    float green = clamp((99.4708025861 * log(hecto) - 161.1195681661) / 255.0, 0.0, 1.0);
    float blue  = (hecto <= 19.0)
        ? 0.0
        : clamp((138.5177312231 * log(max(hecto - 10.0, 1.0)) - 305.0447927307) / 255.0, 0.0, 1.0);
    return pow(float3(1.0, green, blue), float3(2.2, 2.2, 2.2));
}

// Stefan-Boltzmann relative radiance (T / 1500 K)^4
public float3 ResolveBlackbodyRadiance(float temperatureK)
{
    float r  = temperatureK / 1500.0;
    float r2 = r * r;
    return ResolveBlackbodyColour(temperatureK) * (r2 * r2);
}
