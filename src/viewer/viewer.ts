/*============================================================================================================================================
                                                              VIEWER.TS
============================================================================================================================================*/
// 🎥 Three.js viewport: studio lighting, orbit controls, colour-channel materials and contact shadows.

import {
    ACESFilmicToneMapping,
    Box3,
    Color,
    DirectionalLight,
    Group,
    HemisphereLight,
    Mesh,
    MeshPhysicalMaterial,
    MeshStandardMaterial,
    PCFSoftShadowMap,
    PerspectiveCamera,
    PlaneGeometry,
    PMREMGenerator,
    Scene,
    SRGBColorSpace,
    ShadowMaterial,
    DoubleSide,
    Vector3,
    WebGLRenderer,
    GridHelper,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { BufferGeometry } from 'three';
import type { ChannelSpec, Palette, Vec3 } from '../core/types';

const FINISH_PRESETS: Record<string, { roughness: number; metalness: number }> = {
    matte: { roughness: 0.92, metalness: 0.02 },
    satin: { roughness: 0.62, metalness: 0.05 },
    metal: { roughness: 0.34, metalness: 0.92 },
    polished: { roughness: 0.12, metalness: 1 },
    rubber: { roughness: 0.98, metalness: 0 },
};

export type ViewPreset = 'iso' | 'front' | 'side' | 'top';

export class PropViewer {
    readonly renderer: WebGLRenderer;
    readonly scene: Scene;
    readonly camera: PerspectiveCamera;
    readonly controls: OrbitControls;

    private readonly container: HTMLElement;
    private readonly environment: PMREMGenerator;
    private readonly root = new Group();
    private materials: Array<MeshStandardMaterial | MeshPhysicalMaterial> = [];
    private floor: Mesh;
    private grid: GridHelper;
    private bounds = new Box3(new Vector3(-1, 0, -1), new Vector3(1, 1, 1));
    private frameHandle = 0;
    private wireframe = false;

    constructor(container: HTMLElement) {
        this.container = container;
        this.renderer = new WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.outputColorSpace = SRGBColorSpace;
        this.renderer.toneMapping = ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.05;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = PCFSoftShadowMap;
        container.appendChild(this.renderer.domElement);

        this.scene = new Scene();
        this.scene.background = new Color('#0b0e13');

        this.camera = new PerspectiveCamera(38, 1, 0.05, 300);
        this.camera.position.set(3.6, 3.1, 4.4);

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.075;
        this.controls.minDistance = 0.4;
        this.controls.maxDistance = 90;
        this.controls.maxPolarAngle = Math.PI * 0.495;
        this.controls.target.set(0, 0.6, 0);

        this.environment = new PMREMGenerator(this.renderer);
        this.scene.environment = this.environment.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environmentIntensity = 0.55;

        const hemisphere = new HemisphereLight('#b9d3ea', '#1a1d22', 0.85);
        this.scene.add(hemisphere);

        const key = new DirectionalLight('#fff5e6', 2.4);
        key.position.set(5.5, 8.5, 4.5);
        key.castShadow = true;
        key.shadow.mapSize.set(2048, 2048);
        key.shadow.camera.near = 1;
        key.shadow.camera.far = 40;
        key.shadow.camera.left = -8;
        key.shadow.camera.right = 8;
        key.shadow.camera.top = 8;
        key.shadow.camera.bottom = -8;
        key.shadow.bias = -0.0006;
        key.shadow.normalBias = 0.02;
        this.scene.add(key);

        const fill = new DirectionalLight('#8ab4d8', 0.75);
        fill.position.set(-6, 4, -3.5);
        this.scene.add(fill);

        const rim = new DirectionalLight('#ffe2b0', 0.9);
        rim.position.set(-2.5, 3.5, -6);
        this.scene.add(rim);

        this.floor = new Mesh(
            new PlaneGeometry(60, 60),
            new ShadowMaterial({ color: '#000000', opacity: 0.42, transparent: true }),
        );
        this.floor.rotation.x = -Math.PI / 2;
        this.floor.position.y = -0.001;
        this.floor.receiveShadow = true;
        this.scene.add(this.floor);

        this.grid = new GridHelper(40, 80, '#2a3542', '#1a222c');
        const gridMaterial = this.grid.material as unknown as { transparent: boolean; opacity: number };
        gridMaterial.transparent = true;
        gridMaterial.opacity = 0.85;
        this.grid.position.y = 0;
        this.scene.add(this.grid);

        this.scene.add(this.root);

        const resize = new ResizeObserver(() => this.resize());
        resize.observe(container);
        this.resize();
        this.animate();
    }

    private resize(): void {
        const { clientWidth, clientHeight } = this.container;
        if (!clientWidth || !clientHeight) return;
        this.renderer.setSize(clientWidth, clientHeight, false);
        this.renderer.domElement.style.width = '100%';
        this.renderer.domElement.style.height = '100%';
        this.camera.aspect = clientWidth / clientHeight;
        this.camera.updateProjectionMatrix();
    }

    private animate = (): void => {
        this.controls.update();
        this.renderer.render(this.scene, this.camera);
        requestAnimationFrame(this.animate);
    };

    private materialFor(channel: ChannelSpec | undefined, color: string): MeshStandardMaterial | MeshPhysicalMaterial {
        const finish = channel?.finish ?? 'satin';
        if (finish === 'glass') {
            return new MeshPhysicalMaterial({
                color: new Color(color),
                metalness: 0,
                roughness: 0.06,
                transmission: 0.92,
                thickness: 0.06,
                ior: 1.45,
                transparent: true,
                opacity: 0.55,
                envMapIntensity: 1.4,
                side: DoubleSide,
            });
        }
        const preset = FINISH_PRESETS[finish] ?? FINISH_PRESETS.satin;
        const material = new MeshStandardMaterial({
            color: new Color(color),
            roughness: preset.roughness,
            metalness: preset.metalness,
            envMapIntensity: 1.1,
        });
        if (finish === 'emissive') {
            material.emissive = new Color(color);
            material.emissiveIntensity = 1.35;
        }
        return material;
    }

    /** Swaps in freshly generated geometry, reusing the scene graph. */
    apply(geometries: Map<string, BufferGeometry>, palette: Palette, channels: ChannelSpec[]): void {
        for (const material of this.materials) material.dispose();
        this.materials = [];

        for (const child of [...this.root.children]) {
            this.root.remove(child);
            const mesh = child as Mesh;
            if (mesh.geometry) mesh.geometry.dispose();
        }

        const channelMap = new Map(channels.map((channel) => [channel.key, channel]));
        const combined = new Box3();

        for (const [slot, geometry] of geometries) {
            const channel = channelMap.get(slot);
            const color = palette[slot] ?? channel?.default ?? '#9aa3ad';
            const material = this.materialFor(channel, color);
            material.wireframe = this.wireframe;
            const mesh = new Mesh(geometry, material);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            this.root.add(mesh);
            this.materials.push(material);
            geometry.computeBoundingBox();
            if (geometry.boundingBox) combined.union(geometry.boundingBox);
        }

        this.bounds = combined;
        const center = combined.getCenter(new Vector3());
        this.controls.target.set(center.x, center.y, center.z);
        this.root.position.set(-center.x * 0, 0, 0);
        this.controls.update();
    }

    setWireframe(enabled: boolean): void {
        this.wireframe = enabled;
        for (const material of this.materials) material.wireframe = enabled;
    }

    setGridVisible(visible: boolean): void {
        this.grid.visible = visible;
    }

    getBounds(): Box3 {
        return this.bounds;
    }

    /** Frames the current prop, optionally from a fixed viewpoint. */
    frame(preset: ViewPreset = 'iso', instant = false): void {
        const size = this.bounds.getSize(new Vector3());
        const center = this.bounds.getCenter(new Vector3());
        const maxSize = Math.max(size.x, size.y, size.z, 0.4);
        const distance = maxSize * 1.55 + 1.2;

        const direction = new Vector3(1, 0.72, 1);
        if (preset === 'front') direction.set(0, 0.12, 1.35);
        if (preset === 'side') direction.set(1.35, 0.12, 0);
        if (preset === 'top') direction.set(0.001, 1.6, 0.001);
        const target = new Vector3(center.x, Math.max(center.y, 0.15), center.z);

        const end = target.clone().add(direction.normalize().multiplyScalar(distance));
        this.controls.target.copy(target);

        if (instant) {
            this.camera.position.copy(end);
            this.controls.update();
            this.renderer.render(this.scene, this.camera);
            return;
        }

        const start = this.camera.position.clone();
        const startTarget = new Vector3().copy(this.controls.target);
        const startedAt = performance.now();
        const duration = 480;
        cancelAnimationFrame(this.frameHandle);

        const step = (): void => {
            const progress = Math.min(1, (performance.now() - startedAt) / duration);
            const eased = 1 - (1 - progress) ** 3;
            this.camera.position.lerpVectors(start, end, eased);
            this.controls.target.lerpVectors(startTarget, target, eased);
            this.controls.update();
            if (progress < 1) this.frameHandle = requestAnimationFrame(step);
        };
        this.frameHandle = requestAnimationFrame(step);
    }

    /** PNG data URL of the current frame, used for library thumbnails and .solidarc previews. */
    screenshot(): string {
        this.renderer.render(this.scene, this.camera);
        return this.renderer.domElement.toDataURL('image/png');
    }

    toPreviewPng(): Uint8Array | undefined {
        const dataUrl = this.screenshot();
        const base64 = dataUrl.split(',')[1];
        if (!base64) return undefined;
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
        return bytes;
    }

    setBoundsZoom(size: Vec3): void {
        const distance = Math.max(size[0], size[1], size[2]) * 1.8 + 1;
        this.camera.position.set(distance, distance * 0.75, distance);
    }
}
