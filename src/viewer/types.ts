/*============================================================================================================================================
                                                           VIEWER/TYPES.TS
============================================================================================================================================*/
// 🎥 Minimal contract the workspace needs from a viewport (lets tests swap in a headless stub).

import type { BufferGeometry } from 'three';
import type { ChannelSpec, Palette } from '../core/types';
import type { ViewPreset } from './viewer';

export interface ViewerApi {
    apply(geometries: Map<string, BufferGeometry>, palette: Palette, channels: ChannelSpec[]): void;
    setWireframe(enabled: boolean): void;
    setGridVisible(visible: boolean): void;
    frame(preset?: ViewPreset, instant?: boolean): void;
    screenshot(): string;
    toPreviewPng(): Uint8Array | undefined;
    controls: { autoRotate: boolean; autoRotateSpeed: number };
}
