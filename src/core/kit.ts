/*============================================================================================================================================
                                                                KIT.TS
============================================================================================================================================*/
// 🧱 Procedural mesh kit — the only place primitives are born. Every prop is generated from these calls, never from imported meshes.

import {
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    ConeGeometry,
    CylinderGeometry,
    Euler,
    ExtrudeGeometry,
    Matrix4,
    Quaternion,
    Shape,
    SphereGeometry,
    TorusGeometry,
    Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { BuildResult, MeshKitInternal, Vec3 } from './types';

const WORLD_UP = new Vector3(0, 1, 0);

function quaternionFromBasis(xAxis: Vector3, yAxis: Vector3, zAxis: Vector3): Quaternion {
    const matrix = new Matrix4().makeBasis(xAxis, yAxis, zAxis);
    return new Quaternion().setFromRotationMatrix(matrix);
}

function eulerQuaternion(rotation: Vec3 | undefined): Quaternion {
    if (!rotation) return new Quaternion();
    return new Quaternion().setFromEuler(new Euler(rotation[0], rotation[1], rotation[2], 'XYZ'));
}

function disposeGeometry(geometry: BufferGeometry): void {
    geometry.dispose();
}

export function createMeshKit(): MeshKitInternal {
    const buckets = new Map<string, BufferGeometry[]>();
    let partCount = 0;
    const boundsMin = new Vector3(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY);
    const boundsMax = new Vector3(Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY);

    const track = (geometry: BufferGeometry, slot: string): void => {
        geometry.computeBoundingBox();
        const box = geometry.boundingBox;
        if (box && Number.isFinite(box.min.x)) {
            boundsMin.min(box.min);
            boundsMax.max(box.max);
        }
        const key = slot || 'default';
        const list = buckets.get(key);
        if (list) list.push(geometry);
        else buckets.set(key, [geometry]);
        partCount += 1;
    };

    const kit: MeshKitInternal = {
        box(size, position = [0, 0, 0], options = {}) {
            const geometry = new BoxGeometry(Math.max(size[0], 1e-4), Math.max(size[1], 1e-4), Math.max(size[2], 1e-4));
            geometry.applyMatrix4(
                new Matrix4()
                    .compose(
                        new Vector3(position[0], position[1], position[2]),
                        eulerQuaternion(options.rotation),
                        new Vector3(1, 1, 1),
                    ),
            );
            track(geometry, options.slot ?? 'default');
        },

        cylinder({ radius, radiusTop, height, position = [0, 0, 0], axis = 'y', segments = 20, slot, rotation }) {
            const geometry = new CylinderGeometry(
                radiusTop ?? radius,
                radius,
                Math.max(height, 1e-4),
                Math.max(3, segments),
                1,
                false,
            );
            const quaternion = eulerQuaternion(rotation);
            if (axis === 'x') quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2));
            if (axis === 'z') quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2));
            geometry.applyMatrix4(
                new Matrix4().compose(new Vector3(position[0], position[1], position[2]), quaternion, new Vector3(1, 1, 1)),
            );
            track(geometry, slot ?? 'default');
        },

        sphere({ radius, position = [0, 0, 0], segments = 18, slot }) {
            const geometry = new SphereGeometry(Math.max(radius, 1e-4), Math.max(6, segments), Math.max(4, Math.round(segments * 0.7)));
            geometry.translate(position[0], position[1], position[2]);
            track(geometry, slot ?? 'default');
        },

        dome({ radius, height, position = [0, 0, 0], segments = 26, slot }) {
            const geometry = new SphereGeometry(Math.max(radius, 1e-4), Math.max(8, segments), Math.max(4, Math.round(segments / 2)), 0, Math.PI * 2, 0, Math.PI / 2);
            geometry.scale(1, Math.max(height, 1e-4) / Math.max(radius, 1e-4), 1);
            geometry.translate(position[0], position[1], position[2]);
            track(geometry, slot ?? 'default');
        },

        cone({ radius, height, position = [0, 0, 0], segments = 20, slot, rotation }) {
            const geometry = new ConeGeometry(Math.max(radius, 1e-4), Math.max(height, 1e-4), Math.max(3, segments));
            geometry.applyMatrix4(
                new Matrix4().compose(
                    new Vector3(position[0], position[1], position[2]),
                    eulerQuaternion(rotation),
                    new Vector3(1, 1, 1),
                ),
            );
            track(geometry, slot ?? 'default');
        },

        torus({ radius, tube, position = [0, 0, 0], rotation, slot, arc = Math.PI * 2 }) {
            const geometry = new TorusGeometry(Math.max(radius, 1e-4), Math.max(tube, 1e-4), 10, 36, arc);
            geometry.applyMatrix4(
                new Matrix4().compose(
                    new Vector3(position[0], position[1], position[2]),
                    eulerQuaternion(rotation),
                    new Vector3(1, 1, 1),
                ),
            );
            track(geometry, slot ?? 'default');
        },

        beam(a, b, width, depth, slot) {
            const start = new Vector3(a[0], a[1], a[2]);
            const end = new Vector3(b[0], b[1], b[2]);
            const delta = end.clone().sub(start);
            const length = delta.length();
            if (length < 1e-5) return;

            const zAxis = delta.clone().normalize();
            const reference = Math.abs(zAxis.dot(WORLD_UP)) > 0.999 ? new Vector3(1, 0, 0) : WORLD_UP;
            const xAxis = new Vector3().crossVectors(reference, zAxis).normalize();
            const yAxis = new Vector3().crossVectors(zAxis, xAxis).normalize();

            const geometry = new BoxGeometry(Math.max(width, 1e-4), Math.max(depth, 1e-4), length);
            const midpoint = start.clone().add(end).multiplyScalar(0.5);
            geometry.applyMatrix4(new Matrix4().compose(midpoint, quaternionFromBasis(xAxis, yAxis, zAxis), new Vector3(1, 1, 1)));
            track(geometry, slot ?? 'default');
        },

        panel(a, b, height, thickness, slot) {
            const start = new Vector3(a[0], a[1], a[2]);
            const end = new Vector3(b[0], b[1], b[2]);
            const span = end.clone().sub(start);
            if (span.length() < 1e-5 || height < 1e-4) return;

            const up = new Vector3(0, 1, 0);
            const direction = span.clone().normalize();
            const side = new Vector3().crossVectors(direction, up);
            if (side.length() < 1e-4) return;
            side.normalize().multiplyScalar(Math.max(thickness, 1e-3) / 2);
            const rise = up.clone().multiplyScalar(height);

            const bottomStart = start.clone().sub(side);
            const bottomEnd = end.clone().sub(side);
            const bottomEndOuter = end.clone().add(side);
            const bottomStartOuter = start.clone().add(side);
            const topStart = bottomStart.clone().add(rise);
            const topEnd = bottomEnd.clone().add(rise);
            const topEndOuter = bottomEndOuter.clone().add(rise);
            const topStartOuter = bottomStartOuter.clone().add(rise);

            const vertices: number[] = [];
            const uvs: number[] = [];
            const quad = (p0: Vector3, p1: Vector3, p2: Vector3, p3: Vector3): void => {
                const triangles = [p0, p1, p2, p0, p2, p3];
                for (const point of triangles) {
                    vertices.push(point.x, point.y, point.z);
                    uvs.push(0, 0);
                }
            };

            quad(bottomStart, bottomEnd, topEnd, topStart);            // inner face
            quad(bottomStartOuter, topStartOuter, topEndOuter, bottomEndOuter); // outer face
            quad(bottomStart, topStart, topStartOuter, bottomStartOuter);       // start edge
            quad(bottomEnd, bottomEndOuter, topEndOuter, topEnd);               // end edge
            quad(topStart, topEnd, topEndOuter, topStartOuter);                 // top edge
            quad(bottomStart, bottomStartOuter, bottomEndOuter, bottomEnd);     // bottom edge

            const geometry = new BufferGeometry();
            geometry.setAttribute('position', new BufferAttribute(new Float32Array(vertices), 3));
            geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
            geometry.computeVertexNormals();
            track(geometry, slot ?? 'default');
        },

        extrude(points, depth, position = [0, 0, 0], rotation, slot) {
            if (points.length < 3) return;
            const shape = new Shape();
            shape.moveTo(points[0][0], points[0][1]);
            for (let index = 1; index < points.length; index += 1) shape.lineTo(points[index][0], points[index][1]);
            shape.closePath();
            const geometry = new ExtrudeGeometry(shape, { depth: Math.max(depth, 1e-4), bevelEnabled: false, curveSegments: 12 });
            geometry.translate(0, 0, -depth / 2);
            geometry.applyMatrix4(
                new Matrix4().compose(
                    new Vector3(position[0], position[1], position[2]),
                    eulerQuaternion(rotation),
                    new Vector3(1, 1, 1),
                ),
            );
            track(geometry, slot ?? 'default');
        },

        extrudeWithHole(outer, hole, depth, position = [0, 0, 0], rotation, slot) {
            if (outer.length < 3 || hole.length < 3) return;
            const shape = new Shape();
            shape.moveTo(outer[0][0], outer[0][1]);
            for (let index = 1; index < outer.length; index += 1) shape.lineTo(outer[index][0], outer[index][1]);
            shape.closePath();
            const path = new Shape();
            path.moveTo(hole[0][0], hole[0][1]);
            for (let index = 1; index < hole.length; index += 1) path.lineTo(hole[index][0], hole[index][1]);
            path.closePath();
            shape.holes.push(path);
            const geometry = new ExtrudeGeometry(shape, { depth: Math.max(depth, 1e-4), bevelEnabled: false, curveSegments: 12 });
            geometry.translate(0, 0, -depth / 2);
            geometry.applyMatrix4(
                new Matrix4().compose(
                    new Vector3(position[0], position[1], position[2]),
                    eulerQuaternion(rotation),
                    new Vector3(1, 1, 1),
                ),
            );
            track(geometry, slot ?? 'default');
        },

        finish(): BuildResult {
            const geometries = new Map<string, BufferGeometry>();
            let triangleCount = 0;

            for (const [slot, list] of buckets) {
                const prepared = list.map((source) => {
                    const geometry = source.index ? source.toNonIndexed() : source;
                    if (geometry !== source) source.dispose();
                    // Normalise attributes so unlike primitives merge without conflict.
                    for (const attribute of Object.keys(geometry.attributes)) {
                        if (attribute !== 'position' && attribute !== 'normal' && attribute !== 'uv') {
                            geometry.deleteAttribute(attribute);
                        }
                    }
                    if (!geometry.getAttribute('normal')) geometry.computeVertexNormals();
                    if (!geometry.getAttribute('uv')) {
                        const count = geometry.getAttribute('position').count;
                        geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
                    }
                    return geometry;
                });

                const merged = mergeGeometries(prepared, false);
                for (const geometry of prepared) disposeGeometry(geometry);
                if (merged) {
                    merged.computeBoundingBox();
                    merged.computeBoundingSphere();
                    geometries.set(slot, merged);
                    triangleCount += merged.getAttribute('position').count / 3;
                }
            }

            const hasBounds = Number.isFinite(boundsMin.x);
            return {
                geometries,
                bounds: {
                    min: hasBounds ? [boundsMin.x, boundsMin.y, boundsMin.z] : [0, 0, 0],
                    max: hasBounds ? [boundsMax.x, boundsMax.y, boundsMax.z] : [0, 0, 0],
                },
                triangleCount: Math.round(triangleCount),
                partCount,
            };
        },
    };

    return kit;
}
