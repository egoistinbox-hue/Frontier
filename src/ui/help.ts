/*============================================================================================================================================
                                                                HELP.TS
============================================================================================================================================*/
// 📖 In-app reference for the .solidarc container, conditional controls, colour channels and shortcuts.

import { el, svg, icons } from './dom';

const SHORTCUTS: Array<[string, string]> = [
    ['S / Ctrl+S', 'Save a .solidarc file'],
    ['O', 'Open a .solidarc file'],
    ['F', 'Frame the prop'],
    ['W', 'Toggle wireframe'],
    ['G', 'Toggle grid'],
    ['R', 'Reset parameters'],
    ['?', 'This reference'],
];

const SECTIONS: Array<[string, string]> = [
    ['AuthoringDocument', 'JSON document — component id, parameter values, palette, nested instances, metadata'],
    ['ComponentSchema', 'Parameter specs, conditional gates, colour channels and slots (the saved control panel)'],
    ['EmbeddedGeometry', 'Optional baked meshes per colour channel (u16 slot table + f32 positions + f32 normals)'],
    ['PreviewImage', 'Optional PNG captured from the viewport when you hit Save'],
];

const SNIPPET = `{
  id: 'stair',
  params: [
    f('stepCount', 'Number of steps', 'Dimensions', 12, 3, 40),
    b('railing', 'Guard railing', 'Railing', true),
    f('railHeight', 'Railing height', 'Railing', 1.0, 0.8, 1.3, 0.02,
      { unit: 'm', visibleWhen: when('railing', 'truthy') }),
    c('treadColor', 'Tread', 'Colour', '#c9b28b', 'matte'),
  ],
  build: (ctx) => { /* procedural geometry */ },
}`;

export function openHelp(): void {
    document.querySelector('.modal-backdrop')?.remove();

    const close = (): void => backdrop.remove();

    const panel = el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'SolidArc format reference' }, [
        el('div', { class: 'modal__head' }, [
            el('div', {}, [
                el('div', { class: 'modal__eyebrow', text: 'SolidArc · file format' }),
                el('h2', { class: 'modal__title', text: 'Modular components as .solidarc' }),
            ]),
            el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close' }, [svg(icons.plus)]),
        ]),
    ]);
    (panel.querySelector('.icon-btn') as HTMLButtonElement).addEventListener('click', close);
    (panel.querySelector('.icon-btn') as HTMLButtonElement).style.transform = 'rotate(45deg)';

    const body = el('div', { class: 'modal__body' });

    body.append(
        el('p', { class: 'modal__lead' }, [
            'A ',
            el('code', { text: '.solidarc' }),
            ' file stores a complete parametric component: its controls, the current parameter values, colour-channel palette, nested modular components and (optionally) baked geometry. Opening the file restores the exact control panel — booleans that reveal further controls included.',
        ]),
    );

    const sectionList = el('ul', { class: 'modal__list' });
    for (const [name, description] of SECTIONS) {
        sectionList.append(el('li', {}, [el('code', { text: name }), el('span', { text: description })]));
    }
    body.append(el('h3', { class: 'modal__heading', text: 'Container sections' }), sectionList);

    body.append(
        el('h3', { class: 'modal__heading', text: 'Header' }),
        el('p', {
            class: 'modal__note',
            text: "Canonical PascalCase TOML header (Format, FormatVersion, ['.DocumentHeader'], [Appearance.ColourChannels], [Parameters], [['.SectionDirectory']], SolidArcCompiledSummary), then a FRONTIER_BINARY_BOUNDARY marker and 64-byte aligned sections with CRC-32 checksums.",
        }),
    );

    body.append(
        el('h3', { class: 'modal__heading', text: 'Conditional controls' }),
        el('p', {
            class: 'modal__note',
            text: 'A parameter or colour channel with visibleWhen stays hidden and inert until its gate is satisfied — e.g. railing = true unlocks height, infill style, post spacing and the railing colour channels.',
        }),
    );

    body.append(el('h3', { class: 'modal__heading', text: 'Add a procedural component' }));
    body.append(el('pre', { class: 'modal__code' }, [el('code', { text: SNIPPET })]));
    body.append(
        el('p', {
            class: 'modal__note',
            text: 'Register it in src/props, then run npm run library:build to bake it into Content/SolidArc/Props. Components can also be pure data — a recipe of primitives with expression-bound dimensions — which is what imported custom components use.',
        }),
    );

    const shortcutList = el('dl', { class: 'modal__shortcuts' });
    for (const [keys, description] of SHORTCUTS) {
        shortcutList.append(el('dt', {}, [el('kbd', { text: keys })]), el('dd', { text: description }));
    }
    body.append(el('h3', { class: 'modal__heading', text: 'Shortcuts' }), shortcutList);

    const backdrop = el('div', { class: 'modal-backdrop' }, [panel]);
    backdrop.addEventListener('click', (event) => {
        if (event.target === backdrop) close();
    });
    document.addEventListener('keydown', function onKey(event) {
        if (event.key === 'Escape') {
            close();
            document.removeEventListener('keydown', onKey);
        }
    });

    panel.append(body);
    document.body.append(backdrop);
}
