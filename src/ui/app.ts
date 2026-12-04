/*============================================================================================================================================
                                                                APP.TS
============================================================================================================================================*/
// 🧠 SolidArc workspace: library, inspector, viewport and the .solidarc save / open pipeline.

import { PropViewer } from '../viewer/viewer';
import type { ViewerApi } from '../viewer/types';
import { registry } from '../core/registry';
import {
    addChild,
    buildDocument,
    cloneDocument,
    createDocument,
    createInstance,
    normalizeDocument,
    removeChild,
    snapshotDefinition,
    updateChild,
    withPalette,
    withParams,
} from '../core/document';
import { decodeSolidArc, downloadSolidArc, encodeSolidArc, readSolidArcFile, solidArcFileName } from '../core/container';
import { channelSpecsVisible, evaluateCondition, isParamVisible, resolvePalette, resolveParams } from '../core/runtime';
import { PropLibrary } from './library';
import { openHelp } from './help';
import { clear, el, formatMeters, iconButton, icons, relativeTime, svg, toast } from './dom';
import { paletteSwatches, renderChannelCard, renderParamRow, type ControlContext } from './controls';
import type {
    ChannelSpec,
    ComponentDefinition,
    NestedInstance,
    Palette,
    ParamValue,
    Params,
    PropDocument,
} from '../core/types';
import type { BuildStats } from '../core/runtime';

const EMPTY_STATS: BuildStats = {
    triangleCount: 0,
    partCount: 0,
    instanceCount: 0,
    slots: 0,
    bounds: { min: [0, 0, 0], max: [0, 0, 0] },
    size: [0, 0, 0],
};

export class SolidArcApp {
    private readonly viewer: ViewerApi;
    private readonly library = new PropLibrary();
    private document!: PropDocument;
    private stats: BuildStats = EMPTY_STATS;
    private issues: string[] = [];
    private loadedSections: string[] = [];
    private palette: Palette = {};
    private channels: ChannelSpec[] = [];
    private wireframe = false;
    private grid = true;
    private spinning = false;
    private search = '';
    private category = 'All';
    private activeEntryId: string | undefined;
    private dirty = false;
    private savedAt: string | undefined;
    private readonly openSections = new Set<string>();
    private previousVisible = new Set<string>();
    private revealKeys = new Set<string>();
    private sessionTimer = 0;

    constructor(options: { viewer?: ViewerApi } = {}) {
        if (options.viewer) {
            this.viewer = options.viewer;
        } else {
            const viewport = document.getElementById('viewport');
            if (!viewport) throw new Error('Viewport missing');
            this.viewer = new PropViewer(viewport);
        }

        this.bootstrapDocument();
        this.bindChrome();
        this.bindFiles();
        this.bindKeyboard();
        this.applyDocument(this.document, { frame: true, instant: true });
        this.renderLibrary();
        this.updateChrome();
        this.startSessionAutosave();
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                     BOOTSTRAP
    //--------------------------------------------------------------------------------------------------------------------

    private bootstrapDocument(): void {
        const fallback = registry.get('stair') ?? registry.list()[0];
        if (!fallback) throw new Error('No components registered');

        const session = this.library.loadSession();
        if (session) {
            this.ensureComponentAvailable(session.document);
            const definition = registry.get(session.document.componentId);
            if (definition) {
                const normalised = normalizeDocument(session.document, definition);
                this.document = normalised.document;
                this.issues = normalised.issues;
                this.wireframe = Boolean(session.wireframe);
                this.grid = session.grid !== false;
                this.viewer.setWireframe(this.wireframe);
                this.viewer.setGridVisible(this.grid);
                this.savedAt = session.savedAt;
                window.setTimeout(() => toast('Restored your previous session', 'info'), 500);
                return;
            }
        }

        this.document = createDocument(fallback);
        this.applyThemeDefaults();
    }

    private applyThemeDefaults(): void {
        // Sensible studio defaults for the flagship stair so first load looks composed, not random.
        if (this.document.componentId === 'stair') {
            this.document.params = resolveParams(registry.get('stair')!, {
                ...this.document.params,
                totalRise: 2.55,
                stepCount: 12,
                treadDepth: 0.28,
                stairWidth: 1.15,
                railing: true,
                railStyle: 'glass',
                landing: false,
            });
            this.document.palette = {
                ...this.document.palette,
                treadColor: '#c9a87a',
                structureColor: '#252b31',
                railingColor: '#1c2126',
                glassColor: '#a7cddd',
            };
            this.document.title = 'Stair · Type A';
        }
    }

    private get definition(): ComponentDefinition {
        const definition = registry.get(this.document.componentId);
        if (!definition) throw new Error(`Component "${this.document.componentId}" is not registered`);
        return definition;
    }

    private ensureComponentAvailable(document_: PropDocument): ComponentDefinition | undefined {
        const existing = registry.get(document_.componentId);
        if (existing) return existing;
        if (document_.definition?.parts?.length || document_.definition?.build) {
            registry.register({ ...document_.definition, custom: true, build: undefined }, { replace: true });
            return registry.get(document_.componentId);
        }
        if (document_.definition) {
            registry.register({ ...document_.definition, custom: true }, { replace: true });
            return registry.get(document_.componentId);
        }
        return undefined;
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                   DOCUMENT PIPELINE
    //--------------------------------------------------------------------------------------------------------------------

    private applyDocument(document_: PropDocument, options: { frame?: boolean; instant?: boolean; markDirty?: boolean } = {}): void {
        this.document = document_;
        if (options.markDirty !== false) this.markDirty();
        this.rebuild(options.frame ?? false, options.instant ?? false);
        this.renderInspector();
        this.renderHud();
        this.updateChrome();
    }

    private rebuild(frame = false, instant = false): void {
        const build = buildDocument(this.document, (id) => registry.get(id));
        this.stats = build.stats;
        this.issues = build.issues;
        this.palette = build.palette;
        this.channels = build.channels;
        this.viewer.apply(build.geometries, build.palette, build.channels);
        this.viewer.setWireframe(this.wireframe);
        this.viewer.setGridVisible(this.grid);
        if (frame) this.viewer.frame('iso', instant);
    }

    private updateChrome(): void {
        const titleInput = document.getElementById('docTitle') as HTMLInputElement | null;
        if (titleInput && document.activeElement !== titleInput) titleInput.value = this.document.title;
        const componentChip = document.getElementById('docComponent');
        if (componentChip) componentChip.textContent = this.document.componentId;
        const state = document.getElementById('docState');
        if (state) {
            state.textContent = this.dirty ? 'edited' : this.savedAt ? 'saved' : 'live';
            state.dataset.tone = this.dirty ? 'dirty' : 'saved';
        }
        const count = document.getElementById('libraryCount');
        if (count) count.textContent = String(registry.list().length);
        const foot = document.getElementById('libraryFoot');
        if (foot) {
            foot.textContent = `${this.library.count()} saved local · ${registry.list().filter((definition) => definition.custom).length} custom`;
        }
    }

    private markDirty(): void {
        this.dirty = true;
        const state = document.getElementById('docState');
        if (state) {
            state.textContent = 'edited';
            state.dataset.tone = 'dirty';
        }
    }

    private markSaved(): void {
        this.dirty = false;
        this.savedAt = new Date().toISOString();
        this.updateChrome();
    }

    private startSessionAutosave(): void {
        window.clearInterval(this.sessionTimer);
        this.sessionTimer = window.setInterval(() => {
            this.library.saveSession({
                document: this.document,
                savedAt: this.savedAt ?? new Date().toISOString(),
                wireframe: this.wireframe,
                grid: this.grid,
            });
        }, 1500);
    }

    private setParams(patch: Params, commit: boolean): void {
        this.previousVisible = this.visibleParamKeys();
        const next = withParams(this.document, this.definition, patch);
        this.document = next;
        this.markDirty();
        this.rebuild(false);
        this.renderHud();
        if (commit) this.renderInspector();
    }

    private setPalette(patch: Palette, commit: boolean): void {
        this.document = withPalette(this.document, this.definition, patch);
        this.markDirty();
        this.rebuild(false);
        this.renderHud();
        if (commit) this.renderInspector();
    }

    private visibleParamKeys(): Set<string> {
        return new Set(
            this.definition.params
                .filter((spec) => spec.kind !== 'color' && isParamVisible(spec, this.document.params))
                .map((spec) => spec.key),
        );
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                      LIBRARY UI
    //--------------------------------------------------------------------------------------------------------------------

    private renderLibrary(): void {
        const list = document.getElementById('libraryList');
        const chips = document.getElementById('categoryChips');
        if (!list || !chips) return;

        clear(chips);
        const categories = ['All', ...new Set(registry.list().map((definition) => definition.category)), 'Saved', 'Custom'];
        for (const category of categories) {
            const node = el('button', {
                class: `chip-toggle ${this.category === category ? 'is-active' : ''}`,
                type: 'button',
                text: category,
            });
            node.addEventListener('click', () => {
                this.category = category;
                this.renderLibrary();
            });
            chips.append(node);
        }

        clear(list);
        const search = this.search.trim().toLowerCase();
        const matches = (definition: ComponentDefinition): boolean => {
            if (!search) return true;
            return [definition.name, definition.id, definition.description, definition.category, ...definition.tags]
                .join(' ')
                .toLowerCase()
                .includes(search);
        };

        const saved = this.library.list();
        if (this.category === 'Saved' || (this.category === 'All' && saved.length)) {
            const visibleSaved = saved.filter((entry) => !search || entry.title.toLowerCase().includes(search));
            if (visibleSaved.length) {
                list.append(el('div', { class: 'library__section', text: 'Saved .solidarc' }));
                for (const entry of visibleSaved) {
                    list.append(this.renderSavedCard(entry));
                }
            }
        }

        if (this.category !== 'Saved') {
            for (const [category, definitions] of registry.byCategory()) {
                if (this.category !== 'All' && this.category !== 'Custom' && category !== this.category) continue;
                if (this.category === 'Custom' && !definitions.some((definition) => definition.custom)) continue;
                const filtered = definitions.filter(matches);
                if (!filtered.length) continue;
                list.append(el('div', { class: 'library__section', text: category }));
                for (const definition of filtered) {
                    list.append(this.renderLibraryCard(definition));
                }
            }
        }

        if (!list.childElementCount) {
            list.append(el('div', { class: 'empty-state', text: 'No props match that search.' }));
        }
        this.updateChrome();
    }

    private renderLibraryCard(definition: ComponentDefinition): HTMLElement {
        const active = definition.id === this.document.componentId && !this.activeEntryId;
        const thumb = el('span', { class: 'prop-card__thumb' });
        const preview = el('img', {
            src: `${import.meta.env.BASE_URL}thumbnails/${definition.id}.png`,
            alt: '',
            loading: 'lazy',
        }) as HTMLImageElement;
        preview.addEventListener('error', () => {
            clear(thumb);
            thumb.append(svg(icons.cube));
        });
        thumb.append(preview);

        const card = el('button', {
            class: `prop-card ${active ? 'is-active' : ''}`,
            type: 'button',
            title: `${definition.name} — ${definition.description}`,
        }, [
            thumb,
            el('span', { class: 'prop-card__body' }, [
                el('span', { class: 'prop-card__title', text: definition.name }),
                el('span', { class: 'prop-card__meta' }, [
                    el('span', { text: definition.signature ?? `${definition.params.length} parameters` }),
                    el('span', {
                        class: 'prop-card__chip',
                        text: definition.custom ? 'custom' : definition.parts?.length ? 'recipe' : 'parametric',
                    }),
                ]),
                paletteSwatches(resolvePalette(definition), definition.channels),
            ]),
            el('span', { class: 'prop-card__meta', text: String(definition.params.length) }),
        ]);
        card.addEventListener('click', () => this.loadComponent(definition));
        return card;
    }

    private renderSavedCard(entry: ReturnType<PropLibrary['list']>[number]): HTMLElement {
        const active = entry.id === this.activeEntryId;
        const card = el('button', { class: `prop-card ${active ? 'is-active' : ''}`, type: 'button' }, [
            el('span', { class: 'prop-card__thumb' }, [
                entry.thumbnail ? el('img', { src: entry.thumbnail, alt: '' }) : svg(icons.layers),
            ]),
            el('span', { class: 'prop-card__body' }, [
                el('span', { class: 'prop-card__title', text: entry.title }),
                el('span', { class: 'prop-card__meta' }, [
                    el('span', { text: entry.componentId }),
                    el('span', { class: 'dot-sep', text: relativeTime(entry.createdAt) }),
                ]),
            ]),
        ]);

        const remove = iconButton('trash', {
            title: 'Remove from library',
            onclick: () => {
                this.library.remove(entry.id);
                if (this.activeEntryId === entry.id) this.activeEntryId = undefined;
                this.renderLibrary();
                toast('Removed from library', 'info');
            },
        }) as HTMLButtonElement;
        remove.classList.add('prop-card__remove');

        card.append(remove);
        card.addEventListener('click', (event) => {
            if ((event.target as HTMLElement).closest('.icon-btn')) return;
            this.openLibraryEntry(entry);
        });
        return card;
    }

    private loadComponent(definition: ComponentDefinition): void {
        this.activeEntryId = undefined;
        const document_ = createDocument(definition);
        this.applyDocument(document_, { frame: true });
        this.renderLibrary();
        this.renderInspector();
        toast(`${definition.name} loaded · ${definition.params.length} parameters`, 'info');
    }

    private openLibraryEntry(entry: ReturnType<PropLibrary['list']>[number]): void {
        this.ensureComponentAvailable(entry.document);
        const definition = registry.get(entry.document.componentId);
        if (!definition) {
            toast(`Component "${entry.document.componentId}" is missing from this build`, 'error');
            return;
        }
        const normalised = normalizeDocument(entry.document, definition);
        this.issues = normalised.issues;
        this.loadedSections = [];
        this.activeEntryId = entry.id;
        this.applyDocument(normalised.document, { frame: true });
        this.renderLibrary();
        toast(`Opened "${entry.title}" from the library`, 'success');
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                     INSPECTOR UI
    //--------------------------------------------------------------------------------------------------------------------

    private section(
        key: string,
        title: string,
        count: number | undefined,
        body: HTMLElement,
        options: { open?: boolean } = {},
    ): HTMLElement {
        const isOpen = options.open ?? this.openSections.has(key);
        if (isOpen) this.openSections.add(key);
        const wrapper = el('section', { class: `section ${isOpen ? 'is-open' : ''}` });
        const head = el('button', { class: 'section__head', type: 'button', 'aria-expanded': String(isOpen) }, [
            el('h3', { text: title }),
            count !== undefined ? el('span', { class: 'section__count', text: String(count) }) : null,
            svg(icons.chevron, '0 0 24 24'),
        ]);
        (head.lastElementChild as SVGSVGElement).classList.add('section__chevron');
        head.addEventListener('click', () => {
            const nextOpen = !wrapper.classList.contains('is-open');
            wrapper.classList.toggle('is-open', nextOpen);
            head.setAttribute('aria-expanded', String(nextOpen));
            if (nextOpen) this.openSections.add(key);
            else this.openSections.delete(key);
        });
        const bodyNode = el('div', { class: 'section__body' }, [body]);
        wrapper.append(head, bodyNode);
        return wrapper;
    }

    private controlContext(
        params: Params,
        palette: Palette,
        definition: ComponentDefinition,
        onChange: (key: string, value: ParamValue, commit: boolean) => void,
        onPalette: (key: string, value: string, commit: boolean) => void,
    ): ControlContext {
        return {
            params,
            palette,
            onParam: onChange,
            onPalette,
            revealCount: (key) => {
                let count = 0;
                for (const spec of definition.params) {
                    if (spec.visibleWhen?.param === key && !isParamVisible(spec, params)) count += 1;
                }
                for (const channel of definition.channels) {
                    if (channel.visibleWhen?.param === key && !evaluateCondition(channel.visibleWhen, params)) count += 1;
                }
                return count;
            },
        };
    }

    private renderParamGroups(
        definition: ComponentDefinition,
        params: Params,
        palette: Palette,
        onChange: (key: string, value: ParamValue, commit: boolean) => void,
        onPalette: (key: string, value: string, commit: boolean) => void,
        compact = false,
    ): HTMLElement[] {
        const groups: string[] = [];
        for (const spec of definition.params) {
            if (spec.kind === 'color') continue;
            if (!groups.includes(spec.group)) groups.push(spec.group);
        }

        const context = this.controlContext(params, palette, definition, onChange, onPalette);
        const sections: HTMLElement[] = [];
        const visibleNow = new Set(
            definition.params.filter((spec) => spec.kind !== 'color' && isParamVisible(spec, params)).map((spec) => spec.key),
        );

        for (const group of groups) {
            const visibleSpecs = definition.params.filter(
                (spec) => spec.group === group && spec.kind !== 'color' && isParamVisible(spec, params),
            );
            if (!visibleSpecs.length) continue;

            const body = el('div');
            for (const spec of visibleSpecs) {
                const row = renderParamRow(spec, context);
                if (!row) continue;
                if (this.revealKeys.has(spec.key) && !this.previousVisible.has(spec.key)) row.classList.add('is-revealed');
                if (compact) row.classList.add('is-compact');
                body.append(row);
            }

            if (compact) {
                sections.push(el('div', {}, [el('div', { class: 'nested-group-title', text: group }), body]));
            } else {
                sections.push(this.section(`group:${definition.id}:${group}`, group, visibleSpecs.length, body, { open: true }));
            }
        }

        this.previousVisible = visibleNow;
        return sections;
    }

    private renderColourSection(
        definition: ComponentDefinition,
        params: Params,
        palette: Palette,
        onChange: (key: string, value: ParamValue, commit: boolean) => void,
        onPalette: (key: string, value: string, commit: boolean) => void,
        compact = false,
    ): HTMLElement | null {
        const channels = channelSpecsVisible(definition, params);
        if (!channels.length) return null;
        const context = this.controlContext(params, palette, definition, onChange, onPalette);
        const grid = el('div', { class: 'channel-grid' });
        for (const channel of channels) {
            grid.append(renderChannelCard(channel, palette, context));
        }
        if (compact) {
            return el('div', {}, [el('div', { class: 'nested-group-title', text: 'Colour channels' }), grid]);
        }
        return this.section('colours', 'Colour channels', channels.length, grid, { open: true });
    }

    private renderInspector(): void {
        const host = document.getElementById('inspectorPanel');
        if (!host) return;
        clear(host);

        const definition = this.definition;
        const header = el('div', { class: 'inspector__header' }, [
            el('div', { class: 'inspector__eyebrow' }, [
                el('span', { class: 'inspector__category', text: definition.category }),
                el('span', {
                    class: 'chip',
                    text: definition.custom ? 'custom' : definition.parts?.length ? 'recipe' : 'parametric',
                }),
            ]),
            el('h1', { class: 'inspector__title', text: definition.name }),
            el('p', { class: 'inspector__description', text: definition.description }),
            el('div', { class: 'inspector__tags' }, definition.tags.slice(0, 5).map((tag) => el('span', { class: 'tag', text: tag }))),
        ]);

        const actions = el('div', { class: 'inspector__actions' }, [
            iconButton('spark', { title: 'Randomise visible parameters', onclick: () => this.randomise() }),
            iconButton('reset', { title: 'Reset parameters to defaults', onclick: () => this.resetDocument() }),
            iconButton('copy', { title: 'Duplicate this prop', onclick: () => this.duplicateDocument() }),
        ]);
        const eyebrow = header.querySelector('.inspector__eyebrow');
        eyebrow?.insertBefore(actions, eyebrow.lastElementChild);

        host.append(header);

        for (const section of this.renderParamGroups(definition, this.document.params, this.palette, (key, value, commit) => this.setParams({ [key]: value }, commit), (key, value, commit) => this.setPalette({ [key]: value }, commit))) {
            host.append(section);
        }

        const colourSection = this.renderColourSection(definition, this.document.params, this.palette, (key, value, commit) => this.setParams({ [key]: value }, commit), (key, value, commit) => this.setPalette({ [key]: value }, commit));
        if (colourSection) host.append(colourSection);

        host.append(this.renderComponentsSection());
        host.append(this.renderDocumentSection());
        this.revealKeys.clear();
    }

    private renderComponentsSection(): HTMLElement {
        const body = el('div');
        const children = this.document.children ?? [];

        if (!children.length) {
            body.append(
                el('p', {
                    class: 'param-label__help',
                    text: 'Compose this prop with other components — a railing on a platform, a luminaire on a pole, a bench on a deck. Nested components keep their own controls and colours.',
                }),
            );
        }

        children.forEach((child, index) => {
            const childDefinition = registry.get(child.componentId);
            const card = el('div', { class: 'child-card is-open' });
            const head = el('div', { class: 'child-card__head' });

            const toggle = el('button', { class: 'child-card__toggle', type: 'button' }, [
                svg(icons.chevron),
                el('span', { class: 'child-card__name', text: childDefinition?.name ?? child.componentId }),
                el('span', { class: 'child-card__slot', text: child.slot }),
            ]);
            (toggle.firstElementChild as SVGSVGElement).classList.add('section__chevron');
            toggle.addEventListener('click', () => card.classList.toggle('is-open'));

            const remove = iconButton('trash', {
                title: 'Remove nested component',
                onclick: () => {
                    this.document = removeChild(this.document, index);
                    this.markDirty();
                    this.rebuild(false);
                    this.renderHud();
                    this.renderInspector();
                    toast('Nested component removed', 'info');
                },
            });
            head.append(toggle, remove);

            const inner = el('div', { class: 'child-card__body' });
            if (!childDefinition) {
                inner.append(el('div', { class: 'notice notice--error', text: `Component "${child.componentId}" is not available.` }));
            } else {
                const transform = child.transform;
                const positionGrid = el('div', { class: 'transform-grid' });
                (['X', 'Y', 'Z'] as const).forEach((axis, axisIndex) => {
                    const input = el('input', {
                        type: 'number',
                        step: '0.05',
                        value: String(transform.position[axisIndex]),
                        'aria-label': `Position ${axis}`,
                    }) as HTMLInputElement;
                    input.addEventListener('change', () => {
                        const next = [...transform.position] as [number, number, number];
                        next[axisIndex] = Number(input.value) || 0;
                        this.updateChildTransform(index, { position: next });
                    });
                    positionGrid.append(el('label', {}, [el('span', { text: `Pos ${axis}` }), input]));
                });
                inner.append(positionGrid);

                const rotationGrid = el('div', { class: 'transform-grid' });
                (['X', 'Y', 'Z'] as const).forEach((axis, axisIndex) => {
                    const input = el('input', {
                        type: 'number',
                        step: '5',
                        value: String(Math.round((transform.rotation[axisIndex] * 180) / Math.PI)),
                        'aria-label': `Rotation ${axis}`,
                    }) as HTMLInputElement;
                    input.addEventListener('change', () => {
                        const next = [...transform.rotation] as [number, number, number];
                        next[axisIndex] = ((Number(input.value) || 0) * Math.PI) / 180;
                        this.updateChildTransform(index, { rotation: next });
                    });
                    rotationGrid.append(el('label', {}, [el('span', { text: `Rot ${axis}°` }), input]));
                });
                inner.append(rotationGrid);

                const childParams = resolveParams(childDefinition, child.params, { ...this.palette, ...child.palette });
                const childPalette = resolvePalette(childDefinition, { ...this.palette, ...child.palette });
                for (const group of this.renderParamGroups(
                    childDefinition,
                    childParams,
                    childPalette,
                    (key, value, commit) => this.updateChildParam(index, key, value, commit),
                    (key, value, commit) => this.updateChildPalette(index, key, value, commit),
                    true,
                )) {
                    inner.append(group);
                }
                const nestedColours = this.renderColourSection(
                    childDefinition,
                    childParams,
                    childPalette,
                    (key, value, commit) => this.updateChildParam(index, key, value, commit),
                    (key, value, commit) => this.updateChildPalette(index, key, value, commit),
                    true,
                );
                if (nestedColours) inner.append(nestedColours);
            }

            card.append(head, inner);
            body.append(card);
        });

        const options = registry.nestable();
        const select = el('select', { 'aria-label': 'Component to nest' }) as HTMLSelectElement;
        for (const option of options) {
            select.append(el('option', { value: option.id, text: `${option.name} · ${option.category}` }) as HTMLOptionElement);
        }
        const addButton = el('button', { class: 'btn btn--small', type: 'button' }, [svg(icons.plus), el('span', { text: 'Add' })]);
        addButton.addEventListener('click', () => {
            this.document = addChild(this.document, select.value, 'attachment');
            this.markDirty();
            this.rebuild(false);
            this.renderHud();
            this.renderInspector();
            toast(`Nested ${registry.get(select.value)?.name ?? select.value}`, 'success');
        });
        body.append(el('div', { class: 'add-child' }, [select, addButton]));

        return this.section('components', 'Modular components', children.length, body, { open: true });
    }

    private updateChildTransform(index: number, patch: Partial<NestedInstance['transform']>): void {
        const child = this.document.children[index];
        if (!child) return;
        this.document = updateChild(this.document, index, { transform: { ...child.transform, ...patch } });
        this.markDirty();
        this.rebuild(false);
        this.renderHud();
    }

    private updateChildParam(index: number, key: string, value: ParamValue, commit: boolean): void {
        const child = this.document.children[index];
        if (!child) return;
        const definition = registry.get(child.componentId);
        if (!definition) return;
        const params = resolveParams(definition, { ...child.params, [key]: value }, { ...this.palette, ...child.palette });
        this.document = updateChild(this.document, index, { params });
        this.markDirty();
        this.rebuild(false);
        this.renderHud();
        if (commit) this.renderInspector();
    }

    private updateChildPalette(index: number, channel: string, value: string, commit: boolean): void {
        const child = this.document.children[index];
        if (!child) return;
        this.document = updateChild(this.document, index, { palette: { ...child.palette, [channel]: value } });
        this.markDirty();
        this.rebuild(false);
        this.renderHud();
        if (commit) this.renderInspector();
    }

    private renderDocumentSection(): HTMLElement {
        const body = el('div');
        const field = (label: string, input: HTMLElement): HTMLElement => el('label', { class: 'field' }, [el('span', { text: label }), input]);

        const title = el('input', { type: 'text', value: this.document.title, spellcheck: 'false' }) as HTMLInputElement;
        title.addEventListener('change', () => {
            this.document = { ...this.document, title: title.value.trim() || this.definition.name };
            this.markDirty();
            this.updateChrome();
            this.renderLibrary();
        });

        const author = el('input', { type: 'text', value: this.document.metadata.author, spellcheck: 'false' }) as HTMLInputElement;
        author.addEventListener('change', () => {
            this.document = { ...this.document, metadata: { ...this.document.metadata, author: author.value.trim() } };
            this.markDirty();
        });

        const notes = el('textarea', { rows: '3', spellcheck: 'true' }) as HTMLTextAreaElement;
        notes.value = this.document.metadata.notes;
        notes.addEventListener('change', () => {
            this.document = { ...this.document, metadata: { ...this.document.metadata, notes: notes.value } };
            this.markDirty();
        });

        const tags = el('input', { type: 'text', value: this.document.metadata.tags.join(', '), spellcheck: 'false' }) as HTMLInputElement;
        tags.addEventListener('change', () => {
            const parsed = tags.value.split(',').map((tag) => tag.trim()).filter(Boolean);
            this.document = { ...this.document, metadata: { ...this.document.metadata, tags: parsed } };
            this.markDirty();
        });

        body.append(
            field('Title', title),
            field('Author', author),
            field('Notes', notes),
            field('Tags', tags),
        );

        const schema = snapshotDefinition(this.definition);
        const info = el('dl', { class: 'info-grid' }, [
            el('dt', { text: 'Component' }),
            el('dd', { text: this.document.componentId }),
            el('dt', { text: 'Stable ID' }),
            el('dd', { text: this.document.stableIdentifier.slice(0, 8), title: this.document.stableIdentifier }),
            el('dt', { text: 'Controls' }),
            el('dd', { text: `${schema.params.length} parameters · ${schema.channels.length} channels` }),
            el('dt', { text: 'Schema' }),
            el('dd', { text: `v${schema.version ?? 1} · ${this.document.metadata.schemaVersion}` }),
            el('dt', { text: 'Geometry' }),
            el('dd', { text: `${this.stats.triangleCount.toLocaleString()} tris · ${this.stats.partCount} parts` }),
        ]);
        body.append(info);

        const sections = this.loadedSections.length ? this.loadedSections : ['AuthoringDocument', 'ComponentSchema'];
        body.append(
            el('div', { class: 'section-chips' }, sections.map((section) => el('span', { class: 'section-chip', text: section }))),
        );

        if (this.issues.length) {
            body.append(el('div', { class: 'notice notice--warn', text: this.issues.slice(0, 3).join(' · ') }));
        }

        return this.section('document', 'Document & metadata', undefined, body, { open: true });
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                         HUD
    //--------------------------------------------------------------------------------------------------------------------

    private renderHud(): void {
        const hud = document.getElementById('stageHud');
        if (!hud) return;
        clear(hud);
        const [width, height, depth] = this.stats.size;

        const chip = (label: string, value: string, modifier = ''): HTMLElement =>
            el('div', { class: `hud-chip ${modifier}` }, [
                el('span', { class: 'hud-chip__label', text: label }),
                el('span', { class: 'hud-chip__value', text: value }),
            ]);

        hud.append(
            chip('Extents', `${formatMeters(width)} × ${formatMeters(height)} × ${formatMeters(depth)} m`, 'hud-chip--accent'),
            chip('Triangles', this.stats.triangleCount.toLocaleString()),
            chip('Parts', String(this.stats.partCount)),
            chip('Colour channels', String(this.channels.length)),
        );
        if (this.stats.instanceCount > 1) hud.append(chip('Nested', `${this.stats.instanceCount - 1} component${this.stats.instanceCount > 2 ? 's' : ''}`));
        if (this.issues.length) hud.append(chip('Notice', this.issues[0], 'hud-chip--issue'));
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                        ACTIONS
    //--------------------------------------------------------------------------------------------------------------------

    private randomise(): void {
        const patch: Params = {};
        for (const spec of this.definition.params) {
            if (spec.kind === 'bool' || spec.kind === 'enum' || spec.kind === 'color') continue;
            if (!isParamVisible(spec, this.document.params)) continue;
            const steps = Math.floor((spec.max - spec.min) / spec.step);
            const value = spec.min + Math.floor(Math.random() * (steps + 1)) * spec.step;
            patch[spec.key] = spec.kind === 'int' ? Math.round(value) : Number(value.toFixed(3));
        }
        this.revealKeys = new Set();
        this.setParams(patch, true);
        toast('Parameters randomised', 'info');
    }

    private resetDocument(): void {
        const fresh = createDocument(this.definition, {
            title: this.document.title,
            author: this.document.metadata.author,
            notes: this.document.metadata.notes,
            tags: this.document.metadata.tags,
        });
        this.issues = [];
        this.loadedSections = [];
        this.applyDocument(fresh, { frame: false });
        toast('Parameters reset to defaults', 'info');
    }

    private duplicateDocument(): void {
        const copy = cloneDocument(this.document);
        this.activeEntryId = undefined;
        this.applyDocument(copy, { frame: false });
        this.renderLibrary();
        toast('Duplicated this prop', 'success');
    }

    private saveFile(): void {
        const build = buildDocument(this.document, (id) => registry.get(id));
        const preview = this.viewer.toPreviewPng();
        const bytes = encodeSolidArc(
            { document: this.document, definition: this.definition },
            {
                bakedGeometry: build.geometries,
                previewPng: preview,
                metrics: {
                    partCount: build.stats.partCount,
                    triangleCount: build.stats.triangleCount,
                    instanceCount: build.stats.instanceCount,
                    boundsMin: build.stats.bounds.min,
                    boundsMax: build.stats.bounds.max,
                    compileMilliseconds: 0,
                },
            },
        );
        const fileName = solidArcFileName(this.document.title);
        downloadSolidArc(bytes, fileName);
        this.loadedSections = ['AuthoringDocument', 'ComponentSchema', 'EmbeddedGeometry', ...(preview ? ['PreviewImage'] : [])];
        this.markSaved();
        this.renderInspector();
        toast(`Saved ${fileName} · ${(bytes.length / 1024).toFixed(0)} KB`, 'success');
    }

    private async saveToLibrary(): Promise<void> {
        const thumbnail = await this.makeThumbnail();
        this.library.save(this.document, thumbnail);
        this.activeEntryId = this.document.stableIdentifier;
        this.markSaved();
        this.renderLibrary();
        this.renderInspector();
        toast('Saved to the component library', 'success');
    }

    private makeThumbnail(): Promise<string | undefined> {
        const fallback = new Promise<string | undefined>((resolve) => window.setTimeout(() => resolve(undefined), 1500));
        return Promise.race([this.makeThumbnailInner(), fallback]);
    }

    private makeThumbnailInner(): Promise<string | undefined> {
        return new Promise((resolve) => {
            const source = this.viewer.screenshot();
            const image = new Image();
            image.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = 240;
                canvas.height = 160;
                const context = canvas.getContext('2d');
                if (!context) return resolve(undefined);
                const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
                const width = image.width * scale;
                const height = image.height * scale;
                context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
                resolve(canvas.toDataURL('image/jpeg', 0.72));
            };
            image.onerror = () => resolve(undefined);
            image.src = source;
        });
    }

    private async openFile(file: File): Promise<void> {
        try {
            const bytes = await readSolidArcFile(file);
            const bundle = decodeSolidArc(bytes);
            this.ensureComponentAvailable(bundle.document);
            const definition = registry.get(bundle.document.componentId);
            if (!definition) {
                toast(`This file needs component "${bundle.document.componentId}", which is not available`, 'error');
                return;
            }
            const normalised = normalizeDocument(bundle.document, definition);
            this.issues = normalised.issues;
            this.loadedSections = bundle.sections;
            this.activeEntryId = undefined;
            this.applyDocument(normalised.document, { frame: true });
            this.renderLibrary();
            this.renderLibrary();
            this.markSaved();
            toast(`Loaded ${file.name} · ${bundle.sections.length} sections`, 'success');
        } catch (error) {
            toast(`Could not open ${file.name}: ${(error as Error).message}`, 'error');
        }
    }

    /** Releases the autosave interval (used by tests and when the workspace is torn down). */
    dispose(): void {
        window.clearInterval(this.sessionTimer);
    }

    //--------------------------------------------------------------------------------------------------------------------
    //                                                       CHROME
    //--------------------------------------------------------------------------------------------------------------------

    private bindChrome(): void {
        const titleInput = document.getElementById('docTitle') as HTMLInputElement | null;
        titleInput?.addEventListener('change', () => {
            if (!titleInput) return;
            this.document = { ...this.document, title: titleInput.value.trim() || this.definition.name };
            this.markDirty();
            this.renderLibrary();
            this.renderInspector();
        });

        document.getElementById('helpButton')?.addEventListener('click', () => openHelp());
        document.getElementById('saveButton')?.addEventListener('click', () => this.saveFile());
        document.getElementById('libraryButton')?.addEventListener('click', () => void this.saveToLibrary());
        document.getElementById('openButton')?.addEventListener('click', () => {
            (document.getElementById('fileInput') as HTMLInputElement | null)?.click();
        });

        const searchInput = document.getElementById('searchInput') as HTMLInputElement | null;
        searchInput?.addEventListener('input', () => {
            this.search = searchInput.value;
            this.renderLibrary();
        });

        document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((node) => {
            node.addEventListener('click', () => {
                document.querySelectorAll('[data-view]').forEach((other) => other.classList.remove('is-active'));
                node.classList.add('is-active');
                this.viewer.frame(node.dataset.view as 'iso' | 'front' | 'side' | 'top');
                this.setSpinning(false);
            });
        });

        document.getElementById('frameButton')?.addEventListener('click', () => this.viewer.frame('iso'));
        document.getElementById('wireButton')?.addEventListener('click', () => {
            this.wireframe = !this.wireframe;
            this.viewer.setWireframe(this.wireframe);
            document.getElementById('wireButton')?.classList.toggle('is-active', this.wireframe);
        });
        document.getElementById('gridButton')?.addEventListener('click', () => {
            this.grid = !this.grid;
            this.viewer.setGridVisible(this.grid);
            document.getElementById('gridButton')?.classList.toggle('is-active', this.grid);
        });
        document.getElementById('spinButton')?.addEventListener('click', () => this.setSpinning(!this.spinning));
        document.getElementById('shotButton')?.addEventListener('click', () => {
            const dataUrl = this.viewer.screenshot();
            const anchor = document.createElement('a');
            anchor.href = dataUrl;
            anchor.download = `${solidArcFileName(this.document.title).replace('.solidarc', '')}.png`;
            anchor.click();
            toast('Snapshot downloaded', 'success');
        });

        document.getElementById('libraryToggle')?.addEventListener('click', () => {
            document.getElementById('libraryPanel')?.classList.toggle('is-open');
        });
        document.getElementById('inspectorToggle')?.addEventListener('click', () => {
            document.getElementById('inspectorPanel')?.classList.toggle('is-open');
        });

        this.initialiseToolbarState();
    }

    private initialiseToolbarState(): void {
        document.getElementById('wireButton')?.classList.toggle('is-active', this.wireframe);
        document.getElementById('gridButton')?.classList.toggle('is-active', this.grid);
        document.getElementById('spinButton')?.classList.toggle('is-active', this.spinning);
        this.viewer.setGridVisible(this.grid);
        this.viewer.setWireframe(this.wireframe);
    }

    private setSpinning(spinning: boolean): void {
        this.spinning = spinning;
        this.viewer.controls.autoRotate = spinning;
        this.viewer.controls.autoRotateSpeed = 0.85;
        document.getElementById('spinButton')?.classList.toggle('is-active', spinning);
    }

    private bindFiles(): void {
        const input = document.getElementById('fileInput') as HTMLInputElement | null;
        input?.addEventListener('change', () => {
            const file = input.files?.[0];
            if (file) void this.openFile(file);
            input.value = '';
        });

        const stage = document.querySelector('.stage');
        if (!stage) return;
        let depth = 0;
        stage.addEventListener('dragenter', (event) => {
            event.preventDefault();
            depth += 1;
            stage.classList.add('is-dragging');
        });
        stage.addEventListener('dragover', (event) => event.preventDefault());
        stage.addEventListener('dragleave', () => {
            depth = Math.max(0, depth - 1);
            if (!depth) stage.classList.remove('is-dragging');
        });
        stage.addEventListener('drop', (event) => {
            event.preventDefault();
            depth = 0;
            stage.classList.remove('is-dragging');
            const file = (event as DragEvent).dataTransfer?.files?.[0];
            if (file) void this.openFile(file);
        });
    }

    private bindKeyboard(): void {
        window.addEventListener('keydown', (event) => {
            const target = event.target as HTMLElement | null;
            if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
            if (target?.isContentEditable) return;

            const key = event.key.toLowerCase();
            if ((event.metaKey || event.ctrlKey) && key === 's') {
                event.preventDefault();
                this.saveFile();
                return;
            }
            if (key === 's') this.saveFile();
            if (key === 'o') (document.getElementById('fileInput') as HTMLInputElement | null)?.click();
            if (key === 'f') this.viewer.frame('iso');
            if (key === 'g') {
                this.grid = !this.grid;
                this.viewer.setGridVisible(this.grid);
                document.getElementById('gridButton')?.classList.toggle('is-active', this.grid);
            }
            if (key === 'w') {
                this.wireframe = !this.wireframe;
                this.viewer.setWireframe(this.wireframe);
                document.getElementById('wireButton')?.classList.toggle('is-active', this.wireframe);
            }
            if (key === 'r') this.resetDocument();
            if (key === '?' || (key === '/' && event.shiftKey)) openHelp();
            if (key === 'escape') document.querySelector('.modal-backdrop')?.remove();
        });
    }
}

// Convenience export for automated checks.
export { createInstance };
