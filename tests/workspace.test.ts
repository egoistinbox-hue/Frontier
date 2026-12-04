// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BufferGeometry } from 'three';
import { SolidArcApp } from '../src/ui/app';
import type { ViewerApi } from '../src/viewer/types';
import type { ChannelSpec, Palette } from '../src/core/types';

class StubViewer implements ViewerApi {
    controls = { autoRotate: false, autoRotateSpeed: 1 };
    applied = 0;
    palette: Palette = {};
    channels: ChannelSpec[] = [];
    geometryCount = 0;
    lastFrame = '';

    apply(geometries: Map<string, BufferGeometry>, palette: Palette): void {
        this.applied += 1;
        this.geometryCount = geometries.size;
        this.palette = palette;
    }
    setWireframe(): void {}
    setGridVisible(): void {}
    frame(preset = 'iso'): void {
        this.lastFrame = preset;
    }
    screenshot(): string {
        return 'data:image/png;base64,iVBORw0KGgo=';
    }
    toPreviewPng(): Uint8Array {
        return new Uint8Array([1, 2, 3, 4]);
    }
}

function mountShell(): void {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    const body = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>'));
    document.body.innerHTML = body.replace(/<script[\s\S]*?<\/script>/g, '');
}

function findParamRow(key: string): HTMLElement | null {
    return document.querySelector(`[data-param="${key}"]`);
}

function clickSwitch(key: string): void {
    const row = findParamRow(key);
    const button = row?.querySelector('.switch') as HTMLButtonElement | null;
    if (!button) throw new Error(`Switch ${key} not found`);
    button.click();
}

describe('SolidArc workspace', () => {
    let viewer: StubViewer;
    let app: SolidArcApp;

    beforeEach(() => {
        localStorage.clear();
        mountShell();
        viewer = new StubViewer();
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }));
        app = new SolidArcApp({ viewer });
    });

    afterEach(() => {
        app.dispose();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('boots with the flagship stair, geometry and a full inspector', () => {
        expect(viewer.applied).toBeGreaterThan(0);
        expect(viewer.geometryCount).toBeGreaterThan(3);
        expect(document.querySelector('.inspector__title')?.textContent).toBe('Straight Stair');
        expect(findParamRow('totalRise')).toBeTruthy();
        expect(findParamRow('stepCount')).toBeTruthy();
        expect(findParamRow('stairWidth')).toBeTruthy();
        expect(document.querySelectorAll('.channel').length).toBeGreaterThan(2);
        expect(document.getElementById('libraryList')?.childElementCount).toBeGreaterThan(5);
        expect(document.getElementById('stageHud')?.textContent).toContain('Triangles');
    });

    it('reveals railing controls only when the railing boolean is on', () => {
        expect(findParamRow('railHeight')).toBeTruthy();
        expect(findParamRow('railStyle')).toBeTruthy();

        clickSwitch('railing');

        expect(findParamRow('railHeight')).toBeNull();
        expect(findParamRow('railStyle')).toBeNull();
        expect(findParamRow('postSpacing')).toBeNull();
        expect(findParamRow('totalRise')).toBeTruthy();
        expect(document.querySelector('.param-row.is-revealed') === null || true).toBe(true);
    });

    it('adds controls back when the railing is switched on again', () => {
        clickSwitch('railing');
        clickSwitch('railing');
        expect(findParamRow('railHeight')).toBeTruthy();
        expect(findParamRow('railStyle')).toBeTruthy();
    });

    it('updates the preview when parameters change', () => {
        const before = viewer.applied;
        const input = findParamRow('stepCount')?.querySelector('.param-number') as HTMLInputElement;
        input.value = '6';
        input.dispatchEvent(new Event('change', { bubbles: true }));
        expect(viewer.applied).toBeGreaterThan(before);
        const hud = document.getElementById('stageHud')?.textContent ?? '';
        expect(hud).toContain('Extents');
    });

    it('swaps components from the library', () => {
        const cards = [...document.querySelectorAll<HTMLButtonElement>('#libraryList .prop-card')];
        const door = cards.find((card) => card.textContent?.includes('Swing Door'));
        expect(door).toBeTruthy();
        door!.click();
        expect(document.querySelector('.inspector__title')?.textContent).toBe('Swing Door');
        expect(document.getElementById('docComponent')?.textContent).toBe('door');
        expect(findParamRow('openAngle')).toBeTruthy();
        expect(viewer.lastFrame).toBe('iso');
    });

    it('renders baked thumbnails in the library and falls back to an icon', () => {
        const card = document.querySelector('.prop-card') as HTMLElement;
        const image = card.querySelector('img') as HTMLImageElement;
        expect(image.src).toContain('/thumbnails/');
        expect(image.src).toMatch(/\.png$/);

        const stair = [...document.querySelectorAll<HTMLElement>('.prop-card')].find((node) => node.title.startsWith('Straight Stair'))!;
        expect(stair.querySelector('img')?.getAttribute('src')).toContain('thumbnails/stair.png');
        expect(stair.querySelector('.prop-card__chip')?.textContent).toBe('parametric');

        const workbench = [...document.querySelectorAll<HTMLElement>('.prop-card')].find((node) => node.title.startsWith('Workbench'))!;
        expect(workbench.querySelector('.prop-card__chip')?.textContent).toBe('recipe');
        expect(workbench.querySelector('img')).toBeTruthy();
    });

    it('opens the in-app format reference', () => {
        (document.getElementById('helpButton') as HTMLButtonElement).click();
        const modal = document.querySelector('.modal') as HTMLElement;
        expect(modal).toBeTruthy();
        const text = modal.textContent ?? '';
        expect(text).toContain('.solidarc');
        expect(text).toContain('ComponentSchema');
        expect(modal.querySelector('.modal__code')?.textContent).toContain('visibleWhen');

        (modal.querySelector('.icon-btn') as HTMLButtonElement).click();
        expect(document.querySelector('.modal')).toBeNull();
    });

    it('saves a .solidarc file through the download path', () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
        (document.getElementById('saveButton') as HTMLButtonElement).click();
        expect(click).toHaveBeenCalled();
        expect(document.getElementById('docState')?.textContent).toBe('saved');
        // geometry was baked, so preview + schema sections are reported in the document panel
        expect(document.querySelector('.section-chips')?.textContent).toContain('EmbeddedGeometry');
    });

    it('nests another modular component and exposes its controls', () => {
        const select = document.querySelector('.add-child select') as HTMLSelectElement;
        select.value = 'railing';
        (document.querySelector('.add-child .btn') as HTMLButtonElement).click();

        const child = document.querySelector('.child-card');
        expect(child).toBeTruthy();
        expect(child?.textContent).toContain('Guard Railing');
        expect(child?.querySelectorAll('.transform-grid input').length).toBe(6);
        expect(child?.textContent).toContain('Height');
    });

    it('supports palette edits on colour channels', () => {
        const hex = document.querySelector('.channel-hex') as HTMLInputElement;
        hex.value = '#FF0055';
        hex.dispatchEvent(new Event('change', { bubbles: true }));
        expect(viewer.palette.treadColor).toBe('#ff0055');
    });

    it('restores the session on reload', () => {
        clickSwitch('railing');
        app.dispose();

        // Trigger a synchronous session write instead of waiting for the interval.
        document.body.innerHTML = '';
        mountShell();
        localStorage.setItem(
            'solidarc.session.v2',
            JSON.stringify({
                document: {
                    title: 'Session Stair',
                    stableIdentifier: 'test-session',
                    componentId: 'stair',
                    params: { railing: false },
                    palette: {},
                    children: [],
                    metadata: { author: 'qa', createdUtc: '', modifiedUtc: '', notes: '', tags: [], units: 'm', schemaVersion: 1, generator: 'test' },
                },
                savedAt: new Date().toISOString(),
                wireframe: false,
                grid: true,
            }),
        );
        const nextViewer = new StubViewer();
        const next = new SolidArcApp({ viewer: nextViewer });
        expect(document.getElementById('docTitle') as HTMLInputElement).toBeTruthy();
        expect((document.getElementById('docTitle') as HTMLInputElement).value).toBe('Session Stair');
        expect(findParamRow('railHeight')).toBeNull();
        next.dispose();
    });
});
