//============================================================================================================================================
//                                                                PREVIEW.JSX
//============================================================================================================================================
// 🧩 Standalone preview of the editor around the tool deck. Left dock: the open workspace's own Outliner. Centre: the level switcher
// (Edit · Sim · Play beside it), the Construct row, the heading naming the selected piece, the deck, then the viewport; right-click
// in the viewport opens the current tool's split-view settings panel. Right dock: the Inspector for the Outliner's selection.
//   • Layers — every workspace loads the collections it owns (UV loads UV layers, Texture paint loads paint layers, …). The Scene
//     workspace assigns pieces to those layers in the collection inspector; the Outliner's layer bar loads, filters, edits and
//     isolates them. Several layers can be loaded at once; the full scene is one click away.
//   • Layer stacks — Texture paint, Pattern and Stamp use the Texture Studio's layer-stack design: visible/hidden/locked tallies,
//     add-layer menu, drag to reorder, lock and eye per row.
// Each workspace keeps its own selection, numbers, hidden rows, locks and layer order; the strip at the bottom narrows the dock.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { Pencil, FlaskConical, Play, Box, ChevronDown, Columns2, ChartColumn, LayoutGrid, Command as Cue, PanelsLeftRight, Check, Plus, MousePointerClick, Focus } from "lucide-react";
import { ToolDeck } from "./ToolDeck.jsx";
import { Workspaces } from "./Decks.js";
import { DockOf, Levels } from "./WorkspaceDocks.js";
import { Summary } from "./Levels.js";
import { Outliner } from "./Outliner.jsx";
import { Inspector } from "./Inspector.jsx";
import { ToolOptions } from "./ToolOptions.jsx";
import { LayerDialog } from "./LayerDialog.jsx";
import { LayersFor, PiecesInLayers, SeedLayers, NewLayer as MakeLayer, PieceId, OwnerOf } from "./Layers.js";
import "./TyrePlugin.js";
import "@fontsource/dm-sans/300.css";
import "@fontsource/dm-sans/400.css";
import "@fontsource/dm-sans/500.css";
import "./Preview.css";

const Widths = [
  { Key: "editor", Label: "Editor · side docks", Note: "Outliner 330 · Inspector 390" },
  { Key: "full", Label: "Full width", Note: "Viewport only" },
  { Key: "compact", Label: "Compact", Note: "Narrow dock, 620 px" },
];
const SceneDock = DockOf(Workspaces.find((Each) => Each.Key === "Scene"));
const Load = (Key, Fallback) => { try { const Read = JSON.parse(localStorage.getItem("ToolDeck." + Key)); return Read ?? Fallback; } catch { return Fallback; } };
const Keep = (Key, Payload) => { try { localStorage.setItem("ToolDeck." + Key, JSON.stringify(Payload)); } catch {} };
const SeedStore = () => Object.fromEntries(Levels.map((Level) => [Level.Key, SeedLayers(Level)]));
const LookOf = (Piece) => (Piece.Picture ? { Picture: Piece.Picture } : { Symbol: Piece.Symbol });

// The level dropdown under the scene header: every level with its summary; the open one is ticked.
function LevelSwitcher({ Current, Choose, Close })
{
  const Inside = useRef(null);
  React.useEffect(() =>
  {
    const Press = (Event) => { if (!Inside.current?.contains(Event.target) && !Event.target.closest?.(".pv-level")) Close(); };
    const Key = (Event) => { if (Event.key === "Escape") Close(); };
    addEventListener("pointerdown", Press, true);
    addEventListener("keydown", Key);
    return () => { removeEventListener("pointerdown", Press, true); removeEventListener("keydown", Key); };
  }, []);
  return (
    <div className="pv-levels" ref={Inside} role="listbox" aria-label="Levels">
      <h4>Levels</h4>
      {Levels.map((Level) => (
        <button key={Level.Key} type="button" role="option" aria-selected={Level.Key === Current} className={"pv-level-row" + (Level.Key === Current ? " current" : "")} onClick={() => { Choose(Level.Key); Close(); }}>
          <Box size={14} strokeWidth={1.6} />
          <span><strong>{Level.Name}</strong><small>{Summary(Level)}</small></span>
          {Level.Key === Current && <Check size={13} />}
        </button>
      ))}
      <button type="button" className="pv-level-row pv-level-new" disabled><Plus size={14} /><span><strong>New level</strong><small>Not part of this prototype</small></span></button>
    </div>
  );
}

function Viewport({ Echo, Workspace, Debug, Piece, Picked, Isolated, LayerName, Open })
{
  const Symbol = Echo?.Symbol || Workspace.Symbol;
  return (
    <div className="pv-viewport" onContextMenu={(Event) => { Event.preventDefault(); Open({ X: Event.clientX, Y: Event.clientY }); }}>
      <div className="pv-floor" />
      <div className="pv-echo" key={(Echo?.Workspace || Workspace.Key) + (Echo?.Tool || "") + (Echo?.Count || 0)}>
        <Symbol size={46} strokeWidth={1.1} />
        <strong>{Echo ? Echo.Label : Workspace.Label}</strong>
        <span>{Echo ? `${Echo.Mode === "Command" ? "Ran" : Echo.Mode === "Toggle" ? "Switched" : "Active tool"} · ${Workspace.Label}` : Workspace.Note}</span>
      </div>
      <div className="pv-corner">Perspective · {Piece ? Piece.Name : "Nothing selected"}{Picked && Workspace.Key !== "Scene" ? ` · ${Picked.Name}` : ""}</div>
      {Debug && <div className="pv-debug"><i />Debug · {Debug}</div>}
      {Isolated && <div className="pv-isolated"><Focus size={10} />Isolated · {LayerName || Workspace.Label}</div>}
      <div className="pv-right-hint"><MousePointerClick size={12} />Right-click for {Echo?.Mode === "Tool" || !Echo ? "the tool's settings" : "tool settings"}</div>
    </div>
  );
}

function Preview()
{
  const Deck = useRef(null);
  const [Width, AssignWidth] = useState("editor");
  const [Current, AssignCurrent] = useState("Scene");
  const [Debug, AssignDebug] = useState(null);
  const [Echo, AssignEcho] = useState(null);
  const [Lasts, AssignLasts] = useState({});
  const [LevelKey, AssignLevelKey] = useState("original");
  const [ScenePicks, AssignScenePicks] = useState({ original: "piece:Atmosphere" });
  const [Picks, AssignPicks] = useState({});
  const [Numbers, AssignNumbers] = useState({});
  const [ToolNumbers, AssignToolNumbers] = useState({});
  const [Hidden, AssignHidden] = useState({});
  const [Locked, AssignLocked] = useState({});
  const [Orders, AssignOrders] = useState({});
  const [CustomRows, AssignCustomRows] = useState({});
  const [Switching, AssignSwitching] = useState(false);
  const [Panel, AssignPanel] = useState(null);
  const [LayerStore, AssignLayerStore] = useState(() => Load("Layers", null) || SeedStore());
  const [ActiveLayers, AssignActiveLayers] = useState(() => Load("ActiveLayers", {}));
  const [LayerFilters, AssignLayerFilters] = useState(() => Load("LayerFilters", {}));
  const [SceneModes, AssignSceneModes] = useState({});
  const [Isolated, AssignIsolated] = useState({});
  const [LayerEdit, AssignLayerEdit] = useState(null);
  const Workspace = Workspaces.find((Each) => Each.Key === Current) || Workspaces[0];
  const Level = Levels.find((Each) => Each.Key === LevelKey);
  const LevelLayers = LayerStore[LevelKey] || SeedLayers(Level);
  const OwnerLayers = LayersFor(LevelLayers, Workspace.Key);
  const ActiveLayerId = OwnerLayers.some((Layer) => Layer.Id === ActiveLayers[Workspace.Key]) ? ActiveLayers[Workspace.Key] : OwnerLayers[0]?.Id ?? null;
  const ActiveLayer = OwnerLayers.find((Layer) => Layer.Id === ActiveLayerId) || null;
  const FilterIds = LayerFilters[Workspace.Key] ?? null;
  const LoadedLayers = FilterIds ? OwnerLayers.filter((Layer) => FilterIds.includes(Layer.Id)) : OwnerLayers;
  const LayerPieces = useMemo(() => PiecesInLayers(LoadedLayers, Level), [LevelLayers, FilterIds, LevelKey, Workspace.Key]);
  const SceneMode = Workspace.Key !== "Scene" && !!SceneModes[Workspace.Key];
  const ShownDock = SceneMode ? SceneDock : DockOf(Workspace);
  const PieceIdNow = ScenePicks[LevelKey];
  const Piece = PieceIdNow?.startsWith("piece:") ? Level.Pieces.find((Each) => PieceId(Each.Name) === PieceIdNow) : null;
  const Ctx = { Level, Selection: Piece, Pieces: LayerPieces, Layers: LevelLayers, Layer: ActiveLayer, LoadedLayers, SceneMode };
  useEffect(() => { Keep("Layers", LayerStore); }, [LayerStore]);
  useEffect(() => { Keep("ActiveLayers", ActiveLayers); }, [ActiveLayers]);
  useEffect(() => { Keep("LayerFilters", LayerFilters); }, [LayerFilters]);
  // Rows: the workspace's own list, with the loaded layer's pieces in front (outside Scene). Saved drag order and added layers follow.
  const Rows = useMemo(() =>
  {
    const Base = ShownDock.Rows(Ctx);
    // Layer-stack workspaces (Texture Studio pattern) keep the stack itself on top; their layer bar loads the pieces it affects.
    const Fresh = Workspace.Key === "Scene" || SceneMode || !OwnerLayers.length || ShownDock.Studio ? Base : [
      { Id: "folder:loaded", Name: ActiveLayer && !FilterIds ? ActiveLayer.Name : "Loaded pieces", Meta: `${LayerPieces.length} piece${LayerPieces.length === 1 ? "" : "s"} · ${LoadedLayers.length} layer${LoadedLayers.length === 1 ? "" : "s"}`, Type: "Folder", Depth: 0, Folder: true },
      ...LayerPieces.map((Each) => ({ Id: PieceId(Each.Name), Name: Each.Name, Meta: Each.Meta, Type: Each.Category, Depth: 1, Start: Each.Start, ...LookOf(Each) })),
      ...Base,
    ];
    const Added = !SceneMode ? CustomRows[Workspace.Key] || [] : [];
    const All = [...Fresh, ...Added];
    const Order = Orders[Workspace.Key];
    if (!Order) return All;
    const Placed = Order.map((Saved) => { const Each = All.find((Row) => Row.Id === Saved.Id); return Each && { ...Each, Depth: Saved.Depth }; }).filter(Boolean);
    return [...Placed, ...All.filter((Row) => !Order.some((Saved) => Saved.Id === Row.Id))];
  }, [ShownDock, LevelKey, Orders, Workspace.Key, SceneMode, LevelLayers, FilterIds, ActiveLayerId, Piece?.Name, CustomRows, LoadedLayers.length]);
  const Scope = (RowId) => (Workspace.Key === "Scene" ? LevelKey + "/" : "") + RowId;
  const SelectedId = Workspace.Key === "Scene" || SceneMode ? PieceIdNow ?? null : Picks[Workspace.Key] ?? Rows.find((Each) => !Each.Folder)?.Id;
  const Selected = Rows.find((Each) => Each.Id === SelectedId) || null;
  const Select = (RowId) =>
  {
    if (Workspace.Key === "Scene" || SceneMode)
    {
      AssignScenePicks((Previous) => ({ ...Previous, [LevelKey]: RowId }));
      return;
    }
    if (RowId.startsWith("piece:")) AssignScenePicks((Previous) => ({ ...Previous, [LevelKey]: RowId }));
    AssignPicks((Previous) => ({ ...Previous, [Workspace.Key]: RowId }));
  };
  const ReadRow = (RowId, Key, Start) =>
  {
    const Saved = Numbers[`${Workspace.Key}|${Scope(RowId)}|${Key}`];
    if (Saved !== undefined) return Saved;
    const Each = Rows.find((Row) => Row.Id === RowId);
    return Each?.Start?.[Key] ?? Start;
  };
  const WriteRow = (RowId, Key, Next) => AssignNumbers((Previous) => ({ ...Previous, [`${Workspace.Key}|${Scope(RowId)}|${Key}`]: Next }));
  const ResetRow = (RowId) => AssignNumbers((Previous) => Object.fromEntries(Object.entries(Previous).filter(([Key]) => !Key.startsWith(`${Workspace.Key}|${Scope(RowId)}|`))));
  const HiddenHere = useMemo(() => Object.fromEntries(Rows.map((Each) => [Each.Id, !!Hidden[`${Workspace.Key}|${Scope(Each.Id)}`]])), [Rows, Hidden, Workspace.Key, LevelKey]);
  const LockedHere = useMemo(() => Object.fromEntries(Rows.map((Each) => [Each.Id, !!Locked[`${Workspace.Key}|${Scope(Each.Id)}`]])), [Rows, Locked, Workspace.Key, LevelKey]);
  const ToggleHidden = (RowId) => AssignHidden((Previous) => ({ ...Previous, [`${Workspace.Key}|${Scope(RowId)}`]: !Previous[`${Workspace.Key}|${Scope(RowId)}`] }));
  const ToggleLocked = (RowId) => AssignLocked((Previous) => ({ ...Previous, [`${Workspace.Key}|${Scope(RowId)}`]: !Previous[`${Workspace.Key}|${Scope(RowId)}`] }));
  const Move = (Dragged, Target) =>
  {
    const List = Rows.map((Each) => ({ Id: Each.Id, Depth: Each.Depth }));
    const From = List.findIndex((Each) => Each.Id === Dragged);
    const [Taken] = List.splice(From, 1);
    const To = List.findIndex((Each) => Each.Id === Target);
    List.splice(To, 0, { ...Taken, Depth: List[To].Depth });
    AssignOrders((Previous) => ({ ...Previous, [Workspace.Key]: List }));
  };
  // ---------------------------------------------------------------------------------------------------- layer actions
  const UpdateLayers = (Change) => AssignLayerStore((Previous) => ({ ...Previous, [LevelKey]: Change(LevelLayers) }));
  const ToggleMember = (LayerId, Name) => UpdateLayers((Layers) => Layers.map((Layer) =>
  {
    if (Layer.Id !== LayerId) return Layer;
    const Id = PieceId(Name);
    return { ...Layer, Members: Layer.Members.includes(Id) ? Layer.Members.filter((Each) => Each !== Id) : [...Layer.Members, Id] };
  }));
  const ChangeLayer = (LayerId, Key, Value) => UpdateLayers((Layers) => Layers.map((Layer) => (Layer.Id === LayerId ? { ...Layer, [Key]: Value } : Layer)));
  const RenameLayer = (LayerId, Name) => ChangeLayer(LayerId, "Name", Name);
  const CreateLayer = (Owner) =>
  {
    const Label = OwnerOf({ Owner }).Label;
    const Layer = MakeLayer(Owner, `${Label} layer ${LayersFor(LevelLayers, Owner).length + 1}`, Level);
    UpdateLayers((Layers) => [...Layers, Layer]);
    AssignActiveLayers((Previous) => ({ ...Previous, [Owner]: Layer.Id }));
    AssignLayerFilters((Previous) => ({ ...Previous, [Owner]: null }));
    AssignLayerEdit(Layer.Id);
    if (Owner !== Workspace.Key) Deck.current?.Open(Owner);
  };
  const OpenLayer = (RowId) =>
  {
    if (!RowId || RowId === "folder:collections") return;
    if (RowId.startsWith("piece:")) { AssignScenePicks((Previous) => ({ ...Previous, [LevelKey]: RowId })); return; }
    const Layer = LevelLayers.find((Each) => Each.Id === RowId || `layer:${Each.Id}` === RowId);
    if (!Layer) return;
    AssignActiveLayers((Previous) => ({ ...Previous, [Layer.Owner]: Layer.Id }));
    AssignLayerFilters((Previous) => ({ ...Previous, [Layer.Owner]: null }));
    if (Layer.Owner !== Workspace.Key) Deck.current?.Open(Layer.Owner);
    else if (Workspace.Key === "Scene") AssignScenePicks((Previous) => ({ ...Previous, [LevelKey]: `layer:${Layer.Id}` }));
  };
  const SetFilter = (Ids) =>
  {
    AssignLayerFilters((Previous) => ({ ...Previous, [Workspace.Key]: Ids }));
    if (Ids && ActiveLayerId && !Ids.includes(ActiveLayerId)) AssignActiveLayers((Previous) => ({ ...Previous, [Workspace.Key]: Ids[0] || null }));
  };
  const AddLayer = (Type, Label) =>
  {
    const Id = `custom:${Workspace.Key}:${Date.now()}`;
    const Row = Type === "Folder"
      ? { Id, Name: "New folder", Meta: "0 layers", Type: "Folder", Depth: 0, Folder: true }
      : { Id, Name: `New ${Label.toLowerCase()}`, Meta: `${Type} · new`, Type, Depth: 0, Start: { colour: "#1d3c78", opacity: 100 }, Swatch: { Pattern: Type === "Smart" ? "Patches" : Type === "Decal" || Type === "Repeat" ? "Stripes" : "Plain", Accent: "#d8d8d8", Seed: 4 } };
    AssignCustomRows((Previous) => ({ ...Previous, [Workspace.Key]: [...(Previous[Workspace.Key] || []), Row] }));
    AssignPicks((Previous) => ({ ...Previous, [Workspace.Key]: Id }));
  };
  // Tool settings for the right-click panel, kept per workspace and tool.
  const [ActiveTool, AssignActiveTool] = useState(null);
  const ToolScope = ActiveTool ? `${Workspace.Key}/${ActiveTool.Group}/${ActiveTool.Tool}` : "";
  const ReadTool = (Key, Start) => ToolNumbers[`${ToolScope}/${Key}`] ?? Start;
  const WriteTool = (Key, Next) => AssignToolNumbers((Previous) => ({ ...Previous, [`${ToolScope}/${Key}`]: Next }));
  const ResetTool = () => AssignToolNumbers((Previous) => Object.fromEntries(Object.entries(Previous).filter(([Key]) => !Key.startsWith(ToolScope + "/"))));
  const Report = (Event) =>
  {
    if (Event.Topic === "Workspace") { AssignCurrent(Event.Workspace); AssignDebug(Event.Debug); AssignActiveTool(Event.Active); AssignEcho(null); AssignPanel(null); return; }
    if (Event.Topic === "Debug") { AssignDebug(Event.Debug); return; }
    const Owner = Workspaces.find((Each) => Each.Key === Event.Workspace);
    const Tool = Owner?.Groups.find((Each) => Each.Key === Event.Group)?.Tools.find((Each) => Each.Key === Event.Tool);
    if (Event.Mode === "Tool") AssignActiveTool({ Group: Event.Group, Tool: Event.Tool });
    if (Event.Mode === "Command") AssignLasts((Previous) => ({ ...Previous, [Event.Workspace]: { Group: Event.Group, Tool: Event.Tool, Label: Event.Label, Shortcut: Tool?.Shortcut } }));
    AssignEcho((Previous) => ({ ...Event, Symbol: Tool?.Symbol, Count: (Previous?.Count || 0) + 1 }));
  };
  const OpenPanel = (Spot) => { AssignActiveTool(Deck.current?.Active() ?? ActiveTool); AssignPanel(Spot); };
  const Docked = Width === "editor";
  const LayerProps = Workspace.Key === "Scene" ? null : {
    Workspace, Layers: OwnerLayers, ActiveId: ActiveLayerId, FilterIds, SceneMode, Isolated: !!Isolated[Workspace.Key],
    OnActive: (Id) =>
    {
      AssignActiveLayers((Previous) => ({ ...Previous, [Workspace.Key]: Id }));
      if (Id && FilterIds && !FilterIds.includes(Id)) AssignLayerFilters((Previous) => ({ ...Previous, [Workspace.Key]: [...FilterIds, Id] }));
    },
    OnFilter: SetFilter,
    OnEdit: () => ActiveLayer && AssignLayerEdit(ActiveLayer.Id),
    OnNew: () => CreateLayer(Workspace.Key),
    OnSceneMode: (On) => AssignSceneModes((Previous) => ({ ...Previous, [Workspace.Key]: On })),
    OnIsolate: () => AssignIsolated((Previous) => ({ ...Previous, [Workspace.Key]: !Previous[Workspace.Key] })),
  };
  const EditedLayer = LayerEdit ? LevelLayers.find((Layer) => Layer.Id === LayerEdit) : null;
  return (
    <div className={"pv-page pv-" + Width}>
      <div className="pv-editor">
        {Docked && (
          <aside className="pv-dock pv-left">
            <div className="pv-tab">Outliner</div>
            <Outliner key={Workspace.Key + LevelKey + (SceneMode ? ":scene" : ":layers")} Dock={ShownDock} Ctx={Ctx} Rows={Rows} Selected={SelectedId} Select={Select} ReadRow={ReadRow} Hidden={HiddenHere} ToggleHidden={ToggleHidden} Move={Move}
              LayerBar={LayerProps} Locked={LockedHere} ToggleLocked={ToggleLocked} AddLayer={AddLayer} />
          </aside>
        )}
        <section className="pv-dock pv-centre">
          <div className="pv-tab">Viewport</div>
          <header className="pv-scene">
            <button type="button" className={"pv-level" + (Switching ? " open" : "")} aria-haspopup="listbox" aria-expanded={Switching} onClick={() => AssignSwitching(!Switching)} title="Switch level">
              <span className="pv-scene-symbol"><Box size={16} strokeWidth={1.6} /></span>
              <span className="pv-level-text"><strong>{Level.Name}</strong><small>{Summary(Level)}</small></span>
              <ChevronDown size={13} className="pv-dim" />
            </button>
            {Switching && <LevelSwitcher Current={LevelKey} Choose={AssignLevelKey} Close={() => AssignSwitching(false)} />}
            <div className="pv-modes">
              <button type="button" className="on"><Pencil size={12} />Edit</button>
              <button type="button"><FlaskConical size={12} />Sim</button>
              <button type="button" className="pv-play"><Play size={12} />Play</button>
            </div>
          </header>
          <div className="pv-construct">
            <button type="button" className="pv-construct-button"><span className="pv-blob" />Construct<small>Ctrl+A</small></button>
            <button type="button" className="pv-square" aria-label="Fit"><LayoutGrid size={13} /></button>
            <button type="button" className="pv-perspective"><Cue size={12} />Perspective<ChevronDown size={13} /></button>
            <span className="pv-spacer" />
            <button type="button" className="pv-round" aria-label="Split"><Columns2 size={13} /></button>
            <button type="button" className="pv-round" aria-label="Statistics"><ChartColumn size={13} /></button>
            <button type="button" className="pv-round" aria-label="Layout"><PanelsLeftRight size={13} /></button>
          </div>
          <div className={"pv-heading" + (Piece ? "" : " empty")}>
            <small>{Piece ? Piece.Category.toUpperCase() : "NOTHING SELECTED"}</small>
            <strong>{Piece ? Piece.Name : Level.Name}</strong>
          </div>
          <ToolDeck ref={Deck} Report={Report} />
          <Viewport Echo={Echo && Echo.Workspace === Workspace.Key ? Echo : null} Workspace={Workspace} Debug={Debug} Piece={Piece} Picked={Selected && !Selected.Folder ? Selected : null}
            Isolated={Workspace.Key !== "Scene" && !!Isolated[Workspace.Key]} LayerName={ActiveLayer?.Name} Open={OpenPanel} />
        </section>
        {Docked && (
          <aside className="pv-dock pv-right">
            <div className="pv-tab">Inspector</div>
            <Inspector Workspace={Workspace} Dock={ShownDock} Chosen={Selected} Read={(Key, Start) => ReadRow(Selected.Id, Key, Start)} Write={(Key, Next) => WriteRow(Selected.Id, Key, Next)} Reset={() => ResetRow(Selected.Id)}
              Layers={LevelLayers} Level={Level} Hidden={HiddenHere} ToggleHidden={ToggleHidden} OpenLayer={OpenLayer} ToggleMember={ToggleMember} NewLayer={CreateLayer} EditLayer={(Id) => AssignLayerEdit(Id)} ChangeLayer={ChangeLayer} PieceTypes={SceneDock.Types} />
          </aside>
        )}
      </div>
      {Panel && (
        <ToolOptions key={ToolScope} Spot={Panel} Workspace={Workspace} Active={ActiveTool} Read={ReadTool} Write={WriteTool} Reset={ResetTool} Last={Lasts[Workspace.Key]}
          Run={(GroupKey, ToolKey) => Deck.current?.Run(GroupKey, ToolKey)} Close={() => AssignPanel(null)} />
      )}
      {EditedLayer && (
        <LayerDialog Layer={EditedLayer} Level={Level} OnClose={() => AssignLayerEdit(null)} OnRename={(Name) => RenameLayer(EditedLayer.Id, Name)} ToggleMember={(Name) => ToggleMember(EditedLayer.Id, Name)} />
      )}
      <footer className="pv-controls">
        <span className="pv-label"><i />Prototype · Tool deck · awaiting approval</span>
        <div className="pv-widths" role="group" aria-label="Dock width">
          {Widths.map((Entry) => (
            <button key={Entry.Key} type="button" className={Width === Entry.Key ? "on" : ""} aria-pressed={Width === Entry.Key} onClick={() => AssignWidth(Entry.Key)} title={Entry.Note}>{Entry.Label}</button>
          ))}
        </div>
        <span className="pv-tip">Right-click the viewport for split-view tool settings · load and filter workspace layers in the Outliner · Scene collections assign pieces · drag layers to reorder</span>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("Preview")).render(<Preview />);