/*==========================================================================================================================================
                                                     CITYBLOCKSTUDIO.JS
==========================================================================================================================================*/
// Frontier · City Block Studio — the application shell.
//
// Stage 1 (Buildings): generate a batch of distinct, architecturally detailed war-damaged buildings
//   (8 facade systems, real masonry with punched openings, shopfront programmes, cornices, roof
//   plant, interiors) and inspect them in the 3D stage.
// Stage 2 (Fracture): pick a blast model, fracture the selected building into weighted, measured
//   fragments with per-piece velocity/spin/landing data, and scrub the blast on the bottom timeline.
//
// Everything numeric lives in /Engine; this file owns UI state, panels and wiring.

import * as THREE from 'three';
import
{
    BuildingGenerator, DamagePatternLabels
} from './Engine/BuildingGenerator.js';
import { FacadeStyleProfiles, FacadeStyleIds } from './Engine/FacadeKit.js';
import
{
    FractureEngine, FracturePresets
} from './Engine/FractureEngine.js';
import { StageRenderer } from './Engine/StageRenderer.js';
import
{
    ExportBuildingObj, ExportBuildingStl, FragmentTableJson, FragmentCsv, CityBatchJson
} from './Engine/CityExporter.js';
import { MakeEl, MakePropertyGroup, MakeSliderPillRow, MakeSelectRow, ConstructGlyph } from './StudioControls.js';

/*==========================================================================================================================
                                                        STATE
==========================================================================================================================*/
const State = {
    Generator: new BuildingGenerator('frontier-city-01'),
    Fracturer: new FractureEngine('frontier-fracture-01'),
    Batch: [],
    Summary: null,
    SelectedId: null,
    Stage: 'buildings',
    Fractures: new Map(),          // buildingId -> { Result, Preset, BuildingId }
    ActiveFracture: null,
    Config: {
        Count: 8,
        DamageProfile: 0.55,
        Styles: [...FacadeStyleIds],
        Seed: 'frontier-city-01',
        MinWidth: 10,
        MaxWidth: 26,
        MinDepth: 9,
        MaxDepth: 22
    },
    FractureConfig: {
        Preset: 'aerialBomb',
        ChunkTarget: 0,
        MaxEdge: 1.6
    },
    ShowArcs: false,
    ShowGhost: true,
    ShowLanding: true,
    TimelineDrag: false
};

let Stage = null;

/*==========================================================================================================================
                                                         BOOT
==========================================================================================================================*/
document.addEventListener('DOMContentLoaded', () =>
{
    Stage = new StageRenderer(document.getElementById('stage-canvas'));
    Stage.OnTimelineUpdate = (Norm, Time) => SyncTimeline(Norm, Time);
    Stage.OnTimelineComplete = () => SetPlayingUI(false);

    BuildBatchControls();
    WireHeader();
    WireDock();
    WireTools();
    WireTabs();

    document.getElementById('engine-pill-text').textContent = 'READY';

    // First batch: deterministic so the studio always opens on something worth looking at.
    GenerateBatch(true);
});

/*==========================================================================================================================
                                                     BATCH CONTROL PANEL
==========================================================================================================================*/
function BuildBatchControls()
{
    const Host = document.getElementById('batch-controls');
    Host.innerHTML = '';

    const CountRow = MakeSliderPillRow('Buildings', 1, 12, 1, State.Config.Count, 0, '', (V) =>
    {
        State.Config.Count = Math.round(V);
    });
    Host.appendChild(CountRow);

    const DamageRow = MakeSliderPillRow('War damage', 0, 1, 0.01, State.Config.DamageProfile, 2, '', (V) =>
    {
        State.Config.DamageProfile = V;
    });
    Host.appendChild(DamageRow);
    DamageRow.querySelector('.pill-range')?.setAttribute('title', DamagePatternLabels.heavyBlast);

    const WidthRow = MakeSliderPillRow('Width range', 6, 40, 1, State.Config.MaxWidth, 0, 'm', (V) =>
    {
        State.Config.MaxWidth = V;
        State.Config.MinWidth = Math.min(State.Config.MinWidth, V - 2);
    });
    Host.appendChild(WidthRow);

    const DepthRow = MakeSliderPillRow('Depth range', 6, 40, 1, State.Config.MaxDepth, 0, 'm', (V) =>
    {
        State.Config.MaxDepth = V;
        State.Config.MinDepth = Math.min(State.Config.MinDepth, V - 2);
    });
    Host.appendChild(DepthRow);

    // Style toggles
    const StyleGroup = MakePropertyGroup('Architecture mix', 'Layers', `${State.Config.Styles.length}/${FacadeStyleIds.length}`, true,
        'Toggle which facade systems the generator may use.');
    const Body = StyleGroup.Body;
    const Wrap = MakeEl('div', 'style-toggles');
    Wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;padding:2px 0 6px';
    for (const Id of FacadeStyleIds)
    {
        const Btn = MakeEl('button', 'arch-swatch on', FacadeStyleProfiles[Id].label.split('(')[0].trim());
        Btn.type = 'button';
        Btn.dataset.style = Id;
        Btn.title = FacadeStyleProfiles[Id].label;
        Btn.addEventListener('click', () =>
        {
            const On = Btn.classList.toggle('on');
            if (On) State.Config.Styles = [...new Set([...State.Config.Styles, Id])];
            else State.Config.Styles = State.Config.Styles.filter(S => S !== Id);
            if (State.Config.Styles.length === 0)
            {
                State.Config.Styles = [Id];
                Btn.classList.add('on');
            }
        });
        Wrap.appendChild(Btn);
    }
    Body.appendChild(Wrap);
    Host.appendChild(StyleGroup.Group);

    const Generate = MakeEl('button', 'button primary', 'Generate New Batch');
    Generate.type = 'button';
    Generate.style.cssText = 'width:calc(100% - 24px);margin:6px 12px 12px;height:32px';
    Generate.addEventListener('click', () => GenerateBatch(false));
    Host.appendChild(Generate);
}

/*==========================================================================================================================
                                                    HEADER / TABS / TOOLS
==========================================================================================================================*/
function WireHeader()
{
    document.getElementById('generate-btn').addEventListener('click', () => GenerateBatch(false));
    document.getElementById('export-btn').addEventListener('click', OpenExportMenu);
    document.getElementById('batch-settings-btn').addEventListener('click', () =>
    {
        const Group = document.getElementById('batch-group');
        Group.hidden = !Group.hidden;
    });
    document.getElementById('compact-outliner').addEventListener('click', (E) =>
    {
        const Panel = document.getElementById('left-panel');
        const On = Panel.classList.toggle('compact');
        E.currentTarget.setAttribute('aria-pressed', String(On));
    });
}

function WireTabs()
{
    for (const Btn of document.querySelectorAll('.document-tab'))
    {
        Btn.addEventListener('click', () => SetStage(Btn.dataset.stage));
    }
    document.getElementById('nav-batch').addEventListener('click', () => SetStage('buildings'));
    document.getElementById('nav-isolate').addEventListener('click', () => FocusSelected(true));
    document.getElementById('nav-explode').addEventListener('click', () => SetStage('fracture'));
}

function WireTools()
{
    const ToolRail = document.querySelector('.stage-toolrail');
    const Btns = {
        orbit: document.getElementById('tool-orbit'),
        focus: document.getElementById('tool-focus'),
        grid: document.getElementById('tool-grid'),
        wire: document.getElementById('tool-wire'),
        shot: document.getElementById('tool-shot')
    };
    SetGlyph(Btns.orbit, 'Move');
    SetGlyph(Btns.focus, 'Focus');
    SetGlyph(Btns.grid, 'Columns');
    SetGlyph(Btns.wire, 'Polygon');
    SetGlyph(Btns.shot, 'Download');
    void ToolRail;

    Btns.focus.addEventListener('click', () => FocusSelected(false));
    Btns.grid.addEventListener('click', () =>
    {
        const On = Btns.grid.getAttribute('aria-pressed') !== 'true';
        Btns.grid.setAttribute('aria-pressed', String(On));
        Stage.SetGridVisible(On);
    });
    Btns.wire.addEventListener('click', () =>
    {
        const On = Btns.wire.getAttribute('aria-pressed') !== 'true';
        Btns.wire.setAttribute('aria-pressed', String(On));
        Stage.SetWireframe(On);
    });
    Btns.shot.addEventListener('click', () =>
    {
        const Url = Stage.Screenshot();
        const A = document.createElement('a');
        A.href = Url;
        A.download = `cityblock-${Date.now()}.png`;
        A.click();
        Toast('Stage screenshot saved');
    });

    // keyboard
    window.addEventListener('keydown', (E) =>
    {
        if (E.target instanceof HTMLInputElement || E.target instanceof HTMLSelectElement) return;
        if (E.code === 'KeyG') GenerateBatch(false);
        if (E.code === 'KeyF') FocusSelected(false);
        if (E.code === 'KeyX') FractureSelected();
        if (E.code === 'Space')
        {
            E.preventDefault();
            TogglePlay();
        }
    });
}

function WireDock()
{
    document.getElementById('fracture-btn').addEventListener('click', () => FractureSelected());
    document.getElementById('fracture-all-btn').addEventListener('click', () => FractureBatch());
    document.getElementById('fracture-preset').addEventListener('change', (E) =>
    {
        State.FractureConfig.Preset = E.target.value;
        if (State.ActiveFracture) FractureSelected(true);
    });
    document.getElementById('play-btn').addEventListener('click', () => TogglePlay());
    const Timeline = document.getElementById('timeline');
    Timeline.addEventListener('input', (E) =>
    {
        if (!Stage.FractureState) return;
        State.TimelineDrag = true;
        Stage.FractureState.Playing = false;
        SetPlayingUI(false);
        const T = (E.target.value / 1000) * Stage.FractureState.Duration;
        Stage.UpdateFractureAt(T);
        SyncTimeline(E.target.value / 1000, T);
    });
    Timeline.addEventListener('change', () => { State.TimelineDrag = false; });
    document.getElementById('toggle-trails').addEventListener('change', (E) =>
    {
        State.ShowArcs = E.target.checked;
        RefreshFractureProps();
    });
    document.getElementById('toggle-ghost').addEventListener('change', (E) =>
    {
        State.ShowGhost = E.target.checked;
        if (Stage.GhostShell) Stage.GhostShell.visible = State.ShowGhost;
    });
    document.getElementById('toggle-debris').addEventListener('change', (E) =>
    {
        State.ShowLanding = E.target.checked;
        if (Stage.LandingMarks) Stage.LandingMarks.visible = State.ShowLanding;
    });
}

function SetGlyph(Btn, GlyphName)
{
    if (!Btn) return;
    Btn.innerHTML = '';
    Btn.appendChild(ConstructGlyph(GlyphName));
}

/*==========================================================================================================================
                                                    GENERATION
==========================================================================================================================*/
function GenerateBatch(First = false)
{
    const Pill = document.getElementById('engine-pill-text');
    Pill.textContent = 'GENERATING';

    // clear old fracture state
    State.Fractures.clear();
    State.ActiveFracture = null;
    if (State.SelectedId) Stage.ExitFractureView(State.Batch.find(B => B.Id === State.SelectedId));
    document.getElementById('fragment-list').hidden = true;
    document.getElementById('fragment-heading').hidden = true;
    document.getElementById('tab-fragment-count').textContent = '0';

    const Config = {
        ...State.Config,
        Seed: State.Config.Seed,
        Styles: State.Config.Styles.length ? State.Config.Styles : FacadeStyleIds,
        MinFloors: 0,
        MaxFloors: 0
    };

    const T0 = performance.now();
    const Result = State.Generator.GenerateBatch(Config);
    State.Batch = Result.Buildings;
    State.Summary = Result.Summary;
    const GenMs = performance.now() - T0;

    Stage.SetBatch(State.Batch);
    RenderBuildingList();
    document.getElementById('tab-building-count').textContent = String(State.Batch.length);
    document.getElementById('engine-pill-text').textContent = `READY · ${GenMs.toFixed(0)} MS`;

    const Select = State.SelectedId && State.Batch.some(B => B.Id === State.SelectedId)
        ? State.Batch.find(B => B.Id === State.SelectedId)
        : State.Batch[0];
    if (Select) SelectBuilding(Select.Id, First || true);
    else if (State.Batch[0]) SelectBuilding(State.Batch[0].Id, true);

    UpdateFooter();
    document.getElementById('outliner-subtitle').textContent =
        `${State.Batch.length} buildings · ${(State.Summary.TotalTriangles / 1000).toFixed(0)}k tris`;
}

function RenderBuildingList()
{
    const List = document.getElementById('building-list');
    List.innerHTML = '';
    document.getElementById('building-list-count').textContent = String(State.Batch.length);
    if (State.Batch.length === 0)
    {
        List.innerHTML = '<div class="empty-state">No buildings yet.<br />Press <strong>Generate Batch</strong>.</div>';
        return;
    }
    for (const B of State.Batch)
    {
        const Row = MakeEl('div', 'building-row');
        Row.dataset.id = B.Id;
        Row.setAttribute('role', 'option');
        Row.tabIndex = 0;

        const Thumb = MakeEl('div', 'building-thumb');
        const Cv = document.createElement('canvas');
        Cv.width = 104;
        Cv.height = 112;
        Thumb.appendChild(Cv);
        DrawBuildingThumb(Cv, B);

        const Meta = MakeEl('div', 'building-meta');
        const Name = MakeEl('div', 'building-name', B.Name);
        const Sub = MakeEl('div', 'building-sub');
        Sub.appendChild(MakeEl('span', '', `${B.Storeys}F`));
        Sub.appendChild(MakeEl('span', '', `${B.Height.toFixed(0)} m`));
        Sub.appendChild(MakeEl('span', '', B.Archetype));
        Sub.appendChild(MakeEl('span', '', `${(B.Stats.Triangles / 1000).toFixed(1)}k`));
        Meta.appendChild(Name);
        Meta.appendChild(Sub);

        Row.appendChild(Thumb);
        Row.appendChild(Meta);
        Row.addEventListener('click', () => SelectBuilding(B.Id, false));
        Row.addEventListener('dblclick', () => { SelectBuilding(B.Id, true); });
        List.appendChild(Row);
    }
}

/** Tiny orthographic silhouette thumbnail (cheap CPU projection of the shell bounds). */
function DrawBuildingThumb(Canvas, B)
{
    const X = Canvas.getContext('2d');
    const W = Canvas.width, H = Canvas.height;
    X.clearRect(0, 0, W, H);
    const Grad = X.createLinearGradient(0, 0, 0, H);
    Grad.addColorStop(0, '#1b2027');
    Grad.addColorStop(1, '#0d0f12');
    X.fillStyle = Grad;
    X.fillRect(0, 0, W, H);

    const Scale = Math.min((W - 16) / Math.max(4, B.FootprintWidth + B.FootprintDepth * 0.5),
        (H - 16) / Math.max(4, B.Height)) * 0.92;
    const BaseX = W / 2;
    const BaseY = H - 10;
    const Iso = (U, V, Wd) => [BaseX + (U - Wd * 0.5) * Scale, BaseY - V * Scale - (U * 0.0 + Wd) * Scale * 0.18];

    // sun side face + shadow side face of each volume
    const sortKey = (V) => V.BaseY;
    const Vols = [...B.Volumes].sort((A, Bv) => sortKey(A) - sortKey(Bv));
    for (const V of Vols)
    {
        const Half = Math.hypot(
            (Math.max(...V.Poly.map(P => P[0])) - Math.min(...V.Poly.map(P => P[0]))) / 2,
            (Math.max(...V.Poly.map(P => P[1])) - Math.min(...V.Poly.map(P => P[1]))) / 2);
        const Wd = (Math.max(...V.Poly.map(P => P[0])) - Math.min(...V.Poly.map(P => P[0])));
        const Dd = (Math.max(...V.Poly.map(P => P[1])) - Math.min(...V.Poly.map(P => P[1])));
        const P0 = Iso(-Wd / 2, V.BaseY, 0), P1 = Iso(Wd / 2, V.BaseY, 0);
        const P2 = Iso(Wd / 2, V.TopY, 0), P3 = Iso(-Wd / 2, V.TopY, 0);
        X.fillStyle = '#6b6560';
        X.beginPath();
        X.moveTo(P0[0], P0[1]); X.lineTo(P1[0], P1[1]); X.lineTo(P2[0], P2[1]); X.lineTo(P3[0], P3[1]);
        X.closePath();
        X.fill();
        // side face
        X.fillStyle = '#4a4642';
        X.beginPath();
        X.moveTo(P1[0], P1[1]);
        X.lineTo(P1[0] + Dd * Scale * 0.42, P1[1] - Dd * Scale * 0.22);
        X.lineTo(P2[0] + Dd * Scale * 0.42, P2[1] - Dd * Scale * 0.22);
        X.lineTo(P2[0], P2[1]);
        X.closePath();
        X.fill();
        // roof
        X.fillStyle = '#8a8378';
        X.beginPath();
        X.moveTo(P3[0], P3[1]);
        X.lineTo(P2[0], P2[1]);
        X.lineTo(P2[0] + Dd * Scale * 0.42, P2[1] - Dd * Scale * 0.22);
        X.lineTo(P3[0] + Dd * Scale * 0.42, P3[1] - Dd * Scale * 0.22);
        X.closePath();
        X.fill();
        void Half;
        // window rhythm
        const Floors = Math.max(2, Math.round((V.TopY - V.BaseY) / 3.6));
        const Bays = Math.max(2, Math.round(Wd / 3.2));
        X.strokeStyle = 'rgba(18,20,24,0.55)';
        X.lineWidth = 1;
        for (let F = 1; F < Floors; ++F)
        {
            const T = F / Floors;
            const Y = P3[1] + (P0[1] - P3[1]) * T;
            X.beginPath();
            X.moveTo(P0[0] + 1, Y);
            X.lineTo(P1[0] - 1, Y);
            X.stroke();
        }
        for (let Bi = 1; Bi < Bays; ++Bi)
        {
            const T = Bi / Bays;
            const Xx = P0[0] + (P1[0] - P0[0]) * T;
            X.beginPath();
            X.moveTo(Xx, P3[1]);
            X.lineTo(Xx, P0[1]);
            X.stroke();
        }
    }
}

/*==========================================================================================================================
                                                  SELECTION / INSPECTOR
==========================================================================================================================*/
function SelectBuilding(Id, Frame = false)
{
    State.SelectedId = Id;
    for (const Row of document.querySelectorAll('.building-row'))
        Row.classList.toggle('selected', Row.dataset.id === Id);

    const B = State.Batch.find(X => X.Id === Id);
    if (!B) return;

    Stage.SetSelected(Id);
    if (Frame) Stage.FrameBuilding(B, false);
    RenderInspector(B);
    UpdateStageHud(B);
}

function UpdateStageHud(B)
{
    document.getElementById('hud-title').textContent = B.Name;
    document.getElementById('hud-subtitle').textContent =
        `${B.StyleLabel} · ${B.Archetype} · ${B.Storeys} storeys · ${B.Height.toFixed(1)} m · ${B.Stats.Windows} openings`;
}

function RenderInspector(B)
{
    const Scroll = document.getElementById('inspector-scroll');
    Scroll.innerHTML = '';
    document.getElementById('inspector-title').textContent = B.Name;
    document.getElementById('inspector-subtitle').textContent = B.StyleLabel;

    // KPI trio
    const Kpis = MakeEl('div', 'kpi-trio');
    const Kpi = (Label, Value, Sub, Highlight) =>
    {
        const Card = MakeEl('div', 'kpi-card' + (Highlight ? ' highlight' : ''));
        Card.appendChild(MakeEl('span', 'kpi-label', Label));
        Card.appendChild(MakeEl('span', 'kpi-val', Value));
        Card.appendChild(MakeEl('span', 'kpi-sub', Sub));
        return Card;
    };
    Kpis.appendChild(Kpi('Storeys', String(B.Storeys), `${B.Height.toFixed(1)} m`, true));
    Kpis.appendChild(Kpi('Openings', String(B.Stats.Windows), `${B.Stats.Volumes} volumes`));
    Kpis.appendChild(Kpi('Triangles', `${(B.Stats.Triangles / 1000).toFixed(1)}k`, `${B.Stats.Floors} floors`));
    Scroll.appendChild(Kpis);

    // style + archetype chips
    const Chips = MakeEl('div', 'arch-swatches');
    Chips.appendChild(MakeEl('span', 'arch-swatch on', B.StyleId));
    Chips.appendChild(MakeEl('span', 'arch-swatch', B.Archetype));
    Chips.appendChild(MakeEl('span', 'arch-swatch', B.DamageProfile > 0.6 ? 'severe damage' : B.DamageProfile > 0.3 ? 'damaged' : 'light damage'));
    Scroll.appendChild(Chips);

    // geometry group
    const GeoGroup = MakePropertyGroup('Architecture', 'Columns', '', true);
    const GeoBody = GeoGroup.Body;
    const DL = MakeEl('dl', 'detail-grid');
    const Detail = (K, V) =>
    {
        DL.appendChild(MakeEl('dt', '', K));
        DL.appendChild(MakeEl('dd', '', V));
    };
    Detail('Footprint', `${B.FootprintWidth.toFixed(1)} × ${B.FootprintDepth.toFixed(1)} m`);
    Detail('Floor-to-floor', `${(B.Spec.floorHeight[0]).toFixed(2)}–${(B.Spec.floorHeight[1]).toFixed(2)} m`);
    Detail('Bay width', `${B.Spec.BayWidth.toFixed(2)} m`);
    Detail('Ground floor', `${B.Spec.GroundHeight.toFixed(2)} m · ${B.Spec.ground}`);
    Detail('Roof', B.Spec.roof);
    Detail('Wall thickness', `${B.Spec.wallThickness.toFixed(2)} m`);
    Detail('Shell tris', String(B.Stats.ShellTriangles));
    Detail('Interior tris', String(B.Stats.InteriorTriangles));
    Detail('Roof tris', String(B.Stats.RoofTriangles));
    GeoBody.appendChild(DL);
    Scroll.appendChild(GeoGroup.Group);

    // damage / openings group
    const DmgGroup = MakePropertyGroup('Damage plan', 'Activity', `${B.DamageMap.Blasts.length} blasts`, true);
    const DmgBody = DmgGroup.Body;
    const DL2 = MakeEl('dl', 'detail-grid');
    const Detail2 = (K, V) =>
    {
        DL2.appendChild(MakeEl('dt', '', K));
        DL2.appendChild(MakeEl('dd', '', V));
    };
    Detail2('Damage profile', `${(B.DamageProfile * 100).toFixed(0)} %`);
    Detail2('Blast craters', String(B.DamageMap.Blasts.length));
    Detail2('Roof craters', String(B.DamageMap.RoofCraters.length));
    Detail2('Collapse band', B.DamageMap.CollapseBand
        ? `${B.DamageMap.CollapseBand.Y0.toFixed(1)}–${B.DamageMap.CollapseBand.Y1.toFixed(1)} m · ${B.DamageMap.CollapseBand.Side}`
        : 'none');
    DmgBody.appendChild(DL2);

    const Bar = MakeEl('div', 'window-legend');
    const Counts = { intact: 0, shattered: 0, missing: 0 };
    for (const W of B.Windows)
    {
        if (W.State === 0) Counts.intact++;
        else if (W.State === 1) Counts.shattered++;
        else Counts.missing++;
    }
    Bar.innerHTML = `<span><i style="background:#7ec8ff"></i>${Counts.intact} intact</span>
        <span><i style="background:#e8c27a"></i>${Counts.shattered} shattered</span>
        <span><i style="background:#ff5c5c"></i>${Counts.missing}</span>`;
    DmgBody.appendChild(Bar);
    Scroll.appendChild(DmgGroup.Group);

    // fracture group
    const FGroup = MakePropertyGroup('Fracture', 'SplitFault', State.Fractures.has(B.Id) ? 'ready' : '', true);
    const FBody = FGroup.Body;
    const Frac = State.Fractures.get(B.Id);
    if (Frac)
    {
        const DL3 = MakeEl('dl', 'detail-grid');
        const D3 = (K, V) => { DL3.appendChild(MakeEl('dt', '', K)); DL3.appendChild(MakeEl('dd', '', V)); };
        D3('Preset', FracturePresets[Frac.Preset].label);
        D3('Fragments', String(Frac.Result.Stats.Fragments));
        D3('Debris / shards', String(Frac.Result.Stats.DebrisCount));
        D3('Total mass', `${(Frac.Result.Stats.Mass / 1000).toFixed(1)} t`);
        D3('Largest piece', `${Frac.Result.Stats.LargestFragment.toFixed(1)} m³`);
        D3('Max velocity', `${Frac.Result.Stats.MaxVelocity.toFixed(1)} m/s`);
        FBody.appendChild(DL3);
        const ViewBtn = MakeEl('button', 'button primary small', 'View blast');
        ViewBtn.type = 'button';
        ViewBtn.style.cssText = 'margin:2px 12px 10px;width:calc(100% - 24px)';
        ViewBtn.addEventListener('click', () => { SetStage('fracture'); ShowFracture(B); });
        FBody.appendChild(ViewBtn);
    }
    else
    {
        FBody.appendChild(MakeEl('div', 'empty-state', 'Not fractured yet — press <strong>Fracture Selected</strong> to shatter this building with the current blast model.'));
    }
    Scroll.appendChild(FGroup.Group);

    // actions
    const Actions = MakeEl('div', 'arch-swatches');
    const FractureBtn = MakeEl('button', 'button primary small', 'Fracture');
    FractureBtn.type = 'button';
    FractureBtn.addEventListener('click', () => FractureSelected());
    const ExportBtn = MakeEl('button', 'button small', 'Export building');
    ExportBtn.type = 'button';
    ExportBtn.addEventListener('click', () => ExportBuilding(B));
    Actions.appendChild(FractureBtn);
    Actions.appendChild(ExportBtn);
    Scroll.appendChild(Actions);
}

/*==========================================================================================================================
                                                       FRACTURE
==========================================================================================================================*/
function FractureSelected(ReFracture = false)
{
    const B = State.Batch.find(X => X.Id === State.SelectedId);
    if (!B) return Toast('Select a building first');
    if (State.Fractures.has(B.Id) && !ReFracture)
    {
        SetStage('fracture');
        ShowFracture(B);
        return;
    }
    document.getElementById('engine-pill-text').textContent = 'FRACTURING';
    setTimeout(() =>
    {
        const T0 = performance.now();
        const Blasts = BlastPointsForBuilding(B);
        const Result = State.Fracturer.Fracture(B.Builder, {
            PresetName: State.FractureConfig.Preset,
            BlastPoints: Blasts,
            SeedSalt: B.Name,
            MaxEdge: State.FractureConfig.MaxEdge,
            ChunkTarget: State.FractureConfig.ChunkTarget || undefined,
            Lean: B.DamageMap.Leans?.[0] || null
        });
        const Ms = performance.now() - T0;
        State.Fractures.set(B.Id, { Result, Preset: State.FractureConfig.Preset, BuildingId: B.Id, Ms });
        document.getElementById('engine-pill-text').textContent = `READY · ${Ms.toFixed(0)} MS`;
        Toast(`${Result.Stats.Fragments} fragments (${Result.Stats.DebrisCount} debris) in ${Ms.toFixed(0)} ms`);
        RenderInspector(B);
        SetStage('fracture');
        ShowFracture(B);
        UpdateTabCounts();
    }, 30);
}

function FractureBatch()
{
    const Todo = State.Batch.filter(B => !State.Fractures.has(B.Id));
    if (Todo.length === 0) return Toast('Every building is already fractured');
    let Index = 0;
    const Step = () =>
    {
        if (Index >= Todo.length) return;
        const B = Todo[Index++];
        const Blasts = BlastPointsForBuilding(B);
        const Result = State.Fracturer.Fracture(B.Builder, {
            PresetName: State.FractureConfig.Preset,
            BlastPoints: Blasts,
            SeedSalt: B.Name,
            MaxEdge: State.FractureConfig.MaxEdge
        });
        State.Fractures.set(B.Id, { Result, Preset: State.FractureConfig.Preset, BuildingId: B.Id });
        document.getElementById('engine-pill-text').textContent = `FRACTURING ${Index}/${Todo.length}`;
        setTimeout(Step, 0);
    };
    Step();
    setTimeout(() =>
    {
        document.getElementById('engine-pill-text').textContent = 'READY';
        UpdateTabCounts();
        const B = State.Batch.find(X => X.Id === State.SelectedId);
        if (B) RenderInspector(B);
        Toast(`Fractured ${Todo.length} buildings`);
    }, 60);
}

/** Convert the generator's per-face blast plan into world-space blast points for the fracturer. */
function BlastPointsForBuilding(B)
{
    const Out = [];
    const W = B.FootprintWidth / 2, D = B.FootprintDepth / 2;
    for (const Blast of B.DamageMap.Blasts)
    {
        let P;
        // Rebuild the entry point from the face space (u along the face, v height).
        if (Blast.Face === 'front') P = [Blast.U - W, Blast.V, D + 1.4];
        else if (Blast.Face === 'back') P = [W - Blast.U, Blast.V, -(D + 1.4)];
        else if (Blast.Face === 'right') P = [W + 1.4, Blast.V, W - Blast.U];
        else P = [-(W + 1.4), Blast.V, Blast.U - D];
        Out.push({ P, Radius: Math.max(4, Blast.Rx * 2.6), Strength: 1 });
    }
    if (Out.length === 0) Out.push({ P: [0, B.Height * 0.5, D + 2], Radius: 7, Strength: 1 });
    return Out;
}

function ShowFracture(B)
{
    const Frac = State.Fractures.get(B.Id);
    if (!Frac) return;
    if (Stage.GhostShell) { Stage.PropRoot.remove(Stage.GhostShell); Stage.GhostShell = null; }
    const St = Stage.EnterFractureView(B, Frac.Result, { Duration: DurationForPreset(Frac.Preset) });
    if (!St) return;
    State.ActiveFracture = { BuildingId: B.Id, State: St };
    if (Stage.GhostShell) Stage.GhostShell.visible = State.ShowGhost;
    RefreshFractureProps();
    RenderFragmentList(Frac.Result);
    Stage.FrameBuilding(B, false);
    document.getElementById('timeline').value = '0';
    SyncTimeline(0, 0);
    document.getElementById('hud-title').textContent = `${B.Name} — fractured`;
    document.getElementById('hud-subtitle').textContent =
        `${Frac.Result.Stats.Fragments} pieces · ${(Frac.Result.Stats.Mass / 1000).toFixed(0)} t · ${FracturePresets[Frac.Preset].label}`;
}

function DurationForPreset(Preset)
{
    return Preset === 'shatter' ? 3.4 : Preset === 'demolition' ? 3.0 : 2.8;
}

function RefreshFractureProps()
{
    const Frac = State.ActiveFracture ? State.Fractures.get(State.ActiveFracture.BuildingId) : null;
    if (!Frac) return;
    if (State.ShowArcs) Stage.SetArcs(Frac.Result.Fragments);
    else Stage.ClearArcs();
    if (State.ShowLanding) Stage.SetLandingMarks(Frac.Result.Fragments);
    else Stage.ClearLandingMarks();
    if (Stage.LandingMarks) Stage.LandingMarks.visible = State.ShowLanding;
}

function RenderFragmentList(Result)
{
    const List = document.getElementById('fragment-list');
    List.hidden = false;
    document.getElementById('fragment-heading').hidden = false;
    document.getElementById('fragment-list-count').textContent = String(Result.Fragments.length);
    List.innerHTML = '';
    const Top = [...Result.Fragments].sort((A, B) => B.Volume - A.Volume).slice(0, 40);
    for (const F of Top)
    {
        const Row = MakeEl('div', 'fragment-row');
        Row.appendChild(MakeEl('span', 'frag-kind', F.Kind.slice(0, 4)));
        Row.appendChild(MakeEl('span', 'frag-vol', `#${F.Id} · ${F.Zone} · ${(F.Mass / 1000).toFixed(1)} t`));
        Row.appendChild(MakeEl('span', 'frag-vol', `${F.Volume.toFixed(2)} m³`));
        List.appendChild(Row);
    }
}

function UpdateTabCounts()
{
    const Total = [...State.Fractures.values()].reduce((S, F) => S + F.Result.Stats.Fragments, 0);
    document.getElementById('tab-fragment-count').textContent = Total > 0 ? String(Total) : '0';
}

/*==========================================================================================================================
                                                TIMELINE / PLAYBACK
==========================================================================================================================*/
function TogglePlay()
{
    if (!Stage.FractureState) return Toast('Fracture a building first');
    const S = Stage.FractureState;
    if (!S.Playing && S.Time >= S.Duration - 0.001) S.Time = 0;
    S.Playing = !S.Playing;
    SetPlayingUI(S.Playing);
}

function SetPlayingUI(Playing)
{
    const Btn = document.getElementById('play-btn');
    Btn.setAttribute('aria-pressed', String(Playing));
    Btn.innerHTML = '';
    Btn.appendChild(ConstructGlyph(Playing ? 'Columns' : 'Activity'));
    Btn.title = Playing ? 'Pause blast preview (Space)' : 'Play blast preview (Space)';
}

function SyncTimeline(Norm, Time)
{
    const Slider = document.getElementById('timeline');
    if (!State.TimelineDrag) Slider.value = String(Math.round(Norm * 1000));
    document.getElementById('timeline-readout').textContent = `t = ${Time.toFixed(2)} s`;
}

/*==========================================================================================================================
                                                       STAGES
==========================================================================================================================*/
function SetStage(StageName)
{
    State.Stage = StageName;
    for (const Btn of document.querySelectorAll('.document-tab'))
    {
        const On = Btn.dataset.stage === StageName;
        Btn.classList.toggle('active', On);
        Btn.setAttribute('aria-selected', String(On));
    }
    for (const Btn of document.querySelectorAll('.top-nav .nav-button'))
        Btn.classList.toggle('active', Btn.id === (StageName === 'buildings' ? 'nav-batch' : 'nav-explode'));

    if (StageName === 'buildings')
    {
        if (State.ActiveFracture)
        {
            const B = State.Batch.find(X => X.Id === State.ActiveFracture.BuildingId);
            Stage.ExitFractureView(B);
            State.ActiveFracture = null;
            if (B) { SelectBuilding(B.Id, false); }
        }
        document.getElementById('fragment-list').hidden = true;
        document.getElementById('fragment-heading').hidden = true;
        if (State.Batch.length) Stage.FrameBatch(State.Batch, false);
    }
    else
    {
        const B = State.Batch.find(X => X.Id === State.SelectedId);
        if (B && State.Fractures.has(B.Id)) ShowFracture(B);
        else if (B) FractureSelected();
    }
    UpdateFooter();
}

function UpdateFooter()
{
    const Parts = [];
    if (State.Stage === 'buildings')
    {
        Parts.push(`${State.Batch.length} buildings`);
        Parts.push(`${(State.Summary?.TotalTriangles ?? 0).toLocaleString()} triangles`);
        Parts.push(`${State.Summary?.TotalWindows ?? 0} openings`);
    }
    else
    {
        const F = State.ActiveFracture ? State.Fractures.get(State.ActiveFracture.BuildingId) : null;
        if (F)
        {
            Parts.push(`${F.Result.Stats.Fragments} fragments`);
            Parts.push(`${F.Result.Stats.Shards} shards`);
            Parts.push(`${(F.Result.Stats.Mass / 1000).toFixed(1)} t`);
        }
        else Parts.push('No fracture');
    }
    document.getElementById('footer-stats').textContent = Parts.join('  ·  ');
}

function FocusSelected(Immediate)
{
    const B = State.Batch.find(X => X.Id === State.SelectedId);
    if (!B) return;
    if (State.Stage === 'fracture' && State.Fractures.has(B.Id)) Stage.FrameBuilding(B, Immediate);
    else
    {
        // shift the orbit target onto the building for a close inspection
        Stage.FrameBuilding(B, Immediate);
    }
}

/*==========================================================================================================================
                                                       EXPORT
==========================================================================================================================*/
function OpenExportMenu()
{
    const B = State.Batch.find(X => X.Id === State.SelectedId);
    if (!B) return Toast('Nothing to export');
    const Item = window.prompt(
        'Export what?\n\n1 — Building .OBJ (architecture, material groups)\n2 — Building .STL (binary)\n3 — Building .GLB (three.js materials)\n4 — Fracture table .JSON + .CSV\n5 — Whole batch .JSON (regenerate anywhere)\n\nEnter a number:',
        State.Stage === 'fracture' ? '4' : '1');
    if (!Item) return;
    switch (Item.trim())
    {
        case '1': ExportBuilding(B, 'obj'); break;
        case '2': ExportBuilding(B, 'stl'); break;
        case '3': ExportBuilding(B, 'glb'); break;
        case '4': ExportFracture(B); break;
        case '5': DownloadJson(CityBatchJson(State.Batch, State.Config), `frontier-city-batch-${State.Batch.length}.json`); break;
        default: Toast('Unknown export option');
    }
}

function ExportBuilding(B, Format = null)
{
    const Fmt = Format || window.prompt('Format: obj / stl / json', 'obj') || 'obj';
    const Safe = B.Name.replace(/[^\w-]+/g, '_');
    if (Fmt === 'obj')
    {
        const Text = ExportBuildingObj(B.Builder, Safe, [
            `style: ${B.StyleId}`,
            `archetype: ${B.Archetype}`,
            `storeys: ${B.Storeys}  height: ${B.Height.toFixed(2)} m`,
            `damage profile: ${B.DamageProfile.toFixed(2)}`
        ]);
        DownloadText(Text, `${Safe}.obj`, 'text/plain');
        // interior + roof as companions so nothing is lost
        DownloadText(ExportBuildingObj(B.Interior, `${Safe}_interior`), `${Safe}_interior.obj`, 'text/plain');
        DownloadText(ExportBuildingObj(B.Roof, `${Safe}_roof`), `${Safe}_roof.obj`, 'text/plain');
    }
    else if (Fmt === 'stl')
    {
        DownloadBlob(new Blob([ExportBuildingStl(B.Builder, Safe)], { type: 'model/stl' }), `${Safe}.stl`);
    }
    else if (Fmt === 'glb')
    {
        ExportGlb(B).catch(E => Toast(`GLB export failed: ${E.message}`));
    }
    else if (Fmt === 'json')
    {
        DownloadJson(CityBatchJson([B], State.Config), `${Safe}.json`);
    }
    Toast(`Exported ${B.Name}`);
}

function ExportFracture(B)
{
    const Frac = State.Fractures.get(B.Id);
    if (!Frac) return Toast('Fracture this building first');
    const Safe = B.Name.replace(/[^\w-]+/g, '_');
    DownloadJson(FragmentTableJson(Frac.Result, {
        id: B.Id, name: B.Name, style: B.StyleId, archetype: B.Archetype,
        height: B.Height, storeys: B.Storeys
    }, Frac.Preset), `${Safe}_fracture.json`);
    DownloadText(FragmentCsv(Frac.Result), `${Safe}_fragments.csv`, 'text/csv');
    Toast(`${Frac.Result.Stats.Fragments} fragments exported`);
}

/*==========================================================================================================================
                                                         UTIL
==========================================================================================================================*/
function DownloadText(Text, Name, Mime)
{
    DownloadBlob(new Blob([Text], { type: Mime }), Name);
}

function DownloadJson(Obj, Name)
{
    DownloadBlob(new Blob([JSON.stringify(Obj, null, 2)], { type: 'application/json' }), Name);
}

function DownloadBlob(BlobData, Name)
{
    const Url = URL.createObjectURL(BlobData);
    const A = document.createElement('a');
    A.href = Url;
    A.download = Name;
    A.click();
    setTimeout(() => URL.revokeObjectURL(Url), 4000);
}

let ToastTimer = null;
function Toast(Message)
{
    const El = document.getElementById('toast');
    El.textContent = Message;
    El.classList.add('shown');
    clearTimeout(ToastTimer);
    ToastTimer = setTimeout(() => El.classList.remove('shown'), 2600);
}

/*==========================================================================================================================
                                                    GLB EXPORT
==========================================================================================================================*/
async function ExportGlb(B)
{
    const { GLTFExporter } = await import('./Vendor/GLTFExporter.js');
    const Root = new THREE.Group();
    Root.name = B.Name;
    for (const [Key, Builder] of [['shell', B.Builder], ['interior', B.Interior], ['roof', B.Roof], ['ground', B.Ground]])
    {
        const Group = new THREE.Group();
        Group.name = Key;
        const Meshes = BuildExportMeshes(Builder, Key);
        for (const M of Meshes) Group.add(M);
        Root.add(Group);
    }
    const Exporter = new GLTFExporter();
    const Glb = await Exporter.parseAsync(Root, { binary: true, onlyVisible: false });
    DownloadBlob(new Blob([Glb], { type: 'model/gltf-binary' }), `${B.Name.replace(/[^\w-]+/g, '_')}.glb`);
    Toast('GLB exported');
}

function BuildExportMeshes(Builder, Name)
{
    const Materials = {
        0: new THREE.MeshStandardMaterial({ name: 'concrete', color: 0x8d8a83, roughness: 0.92 }),
        1: new THREE.MeshStandardMaterial({ name: 'wall', color: 0x8a6a55, roughness: 0.88 }),
        2: new THREE.MeshStandardMaterial({ name: 'stone', color: 0x7a766c, roughness: 0.86 }),
        3: new THREE.MeshStandardMaterial({ name: 'glass', color: 0x2b3844, roughness: 0.14, metalness: 0.5, transparent: true, opacity: 0.86 }),
        4: new THREE.MeshStandardMaterial({ name: 'metal', color: 0x6b6d70, roughness: 0.46, metalness: 0.8 }),
        5: new THREE.MeshStandardMaterial({ name: 'roof', color: 0x3b3b3c, roughness: 0.95 }),
        6: new THREE.MeshStandardMaterial({ name: 'trim', color: 0xdedad0, roughness: 0.8 }),
        7: new THREE.MeshStandardMaterial({ name: 'wood', color: 0x6b4e33, roughness: 0.85 }),
        8: new THREE.MeshStandardMaterial({ name: 'asphalt', color: 0x2a2a2c, roughness: 0.95 }),
        9: new THREE.MeshStandardMaterial({ name: 'rubble', color: 0x6a655c, roughness: 0.98 })
    };
    void Name;
    const Out = [];
    for (let P = 0; P < 10; ++P)
    {
        const Tris = [];
        for (let T = 0; T < Builder.Indices.length / 3; ++T)
            if (Builder.Parts[Builder.Indices[T * 3]] === P) Tris.push(T);
        if (Tris.length === 0) continue;
        const Pos = new Float32Array(Tris.length * 9);
        const Nrm = new Float32Array(Tris.length * 9);
        const Uvs = new Float32Array(Tris.length * 6);
        let W = 0, U = 0;
        for (const T of Tris)
        {
            for (let K = 0; K < 3; ++K)
            {
                const V = Builder.Indices[T * 3 + K];
                Pos[W] = Builder.Positions[V * 3]; Pos[W + 1] = Builder.Positions[V * 3 + 1]; Pos[W + 2] = Builder.Positions[V * 3 + 2];
                Nrm[W] = Builder.Normals[V * 3]; Nrm[W + 1] = Builder.Normals[V * 3 + 1]; Nrm[W + 2] = Builder.Normals[V * 3 + 2];
                W += 3;
                Uvs[U++] = Builder.Uvs[V * 2]; Uvs[U++] = Builder.Uvs[V * 2 + 1];
            }
        }
        const Geo = new THREE.BufferGeometry();
        Geo.setAttribute('position', new THREE.BufferAttribute(Pos, 3));
        Geo.setAttribute('normal', new THREE.BufferAttribute(Nrm, 3));
        Geo.setAttribute('uv', new THREE.BufferAttribute(Uvs, 2));
        const Mesh = new THREE.Mesh(Geo, Materials[P]);
        Mesh.name = ['concrete', 'wall', 'stone', 'glass', 'metal', 'roof', 'trim', 'wood', 'asphalt', 'rubble'][P];
        Out.push(Mesh);
    }
    return Out;
}

// expose for the headless validation harness
window.CityBlockStudio = { State, Stage: () => Stage, GenerateBatch, FractureSelected };
