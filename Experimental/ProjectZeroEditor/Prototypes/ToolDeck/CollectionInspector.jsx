//============================================================================================================================================
//                                                          COLLECTIONINSPECTOR.JSX
//============================================================================================================================================
// 🧩 The folder inspector, following the Project Zero editor's collection inspector: breadcrumb, collection heading and notes, trail,
// a contents tally card, visible/hidden status, a composition bar by type, and a searchable/filterable/sortable list of everything
// inside. For a workspace layer it also holds the membership list — the Scene workspace is where pieces are assigned to layers.
//   Mode "layer"  — Subject is a workspace layer; entries are the pieces assigned to it; membership can be edited.
//   Mode "folder" — Subject is an Outliner folder; entries are the rows nested under it.

import React, { useMemo, useState } from "react";
import { Layers, Folder, Check, Eye, EyeOff, Search, ChevronRight, Plus, SlidersHorizontal, Box } from "lucide-react";
import { Thumb } from "./Outliner.jsx";
import { PieceId } from "./Layers.js";
import "./Collection.css";

const Labels = {
  Vehicle: "Vehicles", Sky: "Sky", Light: "Lights", Landscape: "Landscape", Prop: "Props", Camera: "Cameras", Spline: "Splines",
  Foliage: "Foliage", Fluid: "Fluid", "Force field": "Force fields", Folder: "Folders", Collection: "Collections",
  Fill: "Fill", Paint: "Paint", Smart: "Smart", Decal: "Decal", Motif: "Motifs", Repeat: "Repeats", Weave: "Weaves", Text: "Text",
  Svg: "SVG", Image: "Images", Vector: "Vectors", Channel: "Channels", Island: "Islands", Slot: "Materials", Output: "Outputs",
  Body: "Bodies", Constraint: "Constraints", Source: "Sources", Zone: "Zones", Receiver: "Receivers", Field: "Fields",
  Container: "Containers", Obstacle: "Obstacles", Gas: "Gas", Plant: "Plants", Rock: "Rocks", Groom: "Grooms", Tile: "Tiles",
  TerrainLayer: "Terrain layers", Path: "Paths", Level: "Levels", Spec: "Tyre specs", Rim: "Rims", Group: "Groups",
};
const Label = (Type) => Labels[Type] || Type;
const Count = (N) => N.toLocaleString("en");

export function CollectionInspector({ Mode = "layer", Subject, Rows = [], Level, Hidden = {}, Values = {}, Change, Select, ToggleHidden, ToggleMember, NewLayer, EditLayer })
{
  const [Query, Search] = useState("");
  const [Type, ChooseType] = useState("all");
  const [Visibility, ChooseVisibility] = useState("all");
  const [Sort, ChooseSort] = useState("name");
  const Layer = Subject.Layer;
  const Inventory = useMemo(() =>
  {
    let Entries = [];
    if (Mode === "layer" && Layer)
    {
      const Wanted = new Set(Layer.Members);
      Entries = Level.Pieces.filter((Piece) => Wanted.has(PieceId(Piece.Name))).map((Piece) => ({
        Row: { Id: PieceId(Piece.Name), Name: Piece.Name, Meta: Piece.Meta, Panel: Piece.Category, Look: Piece.Picture ? { Picture: Piece.Picture } : { Symbol: Piece.Symbol } },
        Depth: 1, Visible: !Hidden[PieceId(Piece.Name)],
      }));
    }
    else
    {
      const At = Rows.findIndex((Row) => Row.Id === Subject.Id);
      for (let Next = At + 1; Next < Rows.length && At >= 0; Next++)
      {
        const Row = Rows[Next];
        if (Row.Folder && Row.Depth <= (Rows[At].Depth || 0)) break;
        if (Row.Folder && Row.Depth === 0) break;
        Entries.push({ Row: { Id: Row.Id, Name: Row.Name, Meta: Row.Meta, Panel: Row.Type, Look: Row }, Depth: Row.Depth, Visible: !Hidden[Row.Id] });
        if (Row.Depth === 0 && Next > At + 1) break;
      }
    }
    const Types = new Map();
    for (const { Row } of Entries) Types.set(Row.Panel, (Types.get(Row.Panel) || 0) + 1);
    return {
      Entries,
      Types: [...Types].sort((A, B) => B[1] - A[1] || A[0].localeCompare(B[0])),
      Direct: Entries.filter((Entry) => Entry.Depth <= 1).length,
      Folders: Entries.filter((Entry) => Entry.Row.Panel === "Folder").length,
      Depth: Entries.reduce((Max, Entry) => Math.max(Max, Entry.Depth), 0),
      Visible: Entries.filter((Entry) => Entry.Visible).length,
    };
  }, [Mode, Layer, Level, Rows, Subject.Id, Hidden]);
  const Items = useMemo(() => Inventory.Entries.filter(({ Row, Visible }) =>
    (Type === "all" || Row.Panel === Type) &&
    (Visibility === "all" || Visible === (Visibility === "visible")) &&
    `${Row.Name} ${Row.Id} ${Row.Meta || ""}`.toLowerCase().includes(Query.toLowerCase()),
  ).sort((A, B) => Sort === "type"
    ? A.Row.Panel.localeCompare(B.Row.Panel) || A.Row.Name.localeCompare(B.Row.Name)
    : Sort === "depth" ? A.Depth - B.Depth || A.Row.Name.localeCompare(B.Row.Name)
      : A.Row.Name.localeCompare(B.Row.Name, undefined, { numeric: true })), [Inventory, Type, Visibility, Query, Sort]);
  const Total = Inventory.Entries.length;
  const Filter = (Set, Value) => Set(Value);
  const Symbol = Subject.Icon || (Mode === "layer" ? Layers : Folder);
  const Categories = useMemo(() => [...new Set(Level.Pieces.map((Piece) => Piece.Category))], [Level]);
  return (
    <div className="folder-inspector" data-panel={Mode} style={{ "--collection-tint": Values.Tint || "#3b82f6" }}>
      <header className="collection-heading">
        <div className="breadcrumbs">Inspector / Scene{Mode === "layer" ? " / Collections" : ""}</div>
        <span className="workspace-eyebrow">{Mode === "layer" ? `${(Subject.OwnerLabel || "WORKSPACE").toUpperCase()} LAYER` : "COLLECTION / SCENE INVENTORY"}</span>
        <div>
          <span className="collection-glyph"><Symbol size={24} strokeWidth={1.5} /></span>
          <h1 title={Subject.Name}>{Subject.Name}</h1>
        </div>
        <p>{Subject.Description || (Mode === "layer" ? "Workspace layer" : "Scene folder")} · {Mode === "layer" ? "references pieces in the scene" : "indexed from the current outliner"}</p>
        <label className="collection-notes">
          <span>Notes</span>
          <textarea aria-label="Collection notes" value={Values.Notes || ""} placeholder="Add a note about this collection…" onChange={(Event) => Change?.("Notes", Event.target.value)} />
        </label>
      </header>
      <nav className="collection-trail" aria-label="Collection path">
        <button type="button" onClick={() => Select?.("folder:collections")}>Scene</button>
        <ChevronRight size={10} />
        <button type="button" aria-current="page">{Subject.Name}</button>
      </nav>
      <section className="workspace-card collection-total">
        <h2><i />Collection contents</h2>
        <div className="workspace-number" data-collection-total={Total}>{Count(Total)}<small>entries</small></div>
        <p>{Mode === "layer" ? "Pieces assigned to this layer" : "All descendants, including nested rows"}</p>
        <div className="collection-facts">
          <div><b>{Count(Inventory.Direct)}</b><span>Direct children</span></div>
          <div><b>{Count(Inventory.Folders)}</b><span>Nested folders</span></div>
          <div><b>{Inventory.Depth}</b><span>Levels below</span></div>
        </div>
      </section>
      <div className="collection-status">
        <button type="button" className={"workspace-card" + (Visibility === "visible" ? " selected" : "")} aria-pressed={Visibility === "visible"} onClick={() => Filter(ChooseVisibility, Visibility === "visible" ? "all" : "visible")}>
          <i className="status-dot" />Visible<strong>{Count(Inventory.Visible)}</strong>
        </button>
        <button type="button" className={"workspace-card" + (Visibility === "hidden" ? " selected" : "")} aria-pressed={Visibility === "hidden"} onClick={() => Filter(ChooseVisibility, Visibility === "hidden" ? "all" : "hidden")}>
          <i className="status-dot muted" />Hidden<strong>{Count(Total - Inventory.Visible)}</strong>
        </button>
      </div>
      {Mode === "layer" && Layer && (
        <section className="workspace-card collection-membership">
          <h2><i className="warm" />Layer membership <small>{Layer.Members.length} assigned</small></h2>
          <p>Tick the pieces this {Subject.OwnerLabel || "workspace"} layer loads. Assignment is kept in the Scene workspace.</p>
          {Categories.map((Category) =>
          {
            const Pieces = Level.Pieces.filter((Piece) => Piece.Category === Category);
            if (!Pieces.length) return null;
            return (
              <div key={Category} className="collection-member-group">
                <h3>{Label(Category)}<small>{Pieces.length}</small></h3>
                {Pieces.map((Piece) =>
                {
                  const Id = PieceId(Piece.Name);
                  const On = Layer.Members.includes(Id);
                  return (
                    <button key={Id} type="button" role="checkbox" aria-checked={On} className={On ? "on" : ""} onClick={() => ToggleMember?.(Piece.Name)}>
                      <i className="lb-check">{On && <Check size={10} />}</i>
                      <span>{Piece.Name}<small>{Piece.Meta}</small></span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </section>
      )}
      <section className="workspace-card collection-composition">
        <h2><i className="warm" />Composition <small>{Inventory.Types.length} types</small></h2>
        {Inventory.Types.length > 0 && (
          <div className="collection-stack" aria-label="Collection type distribution">
            {Inventory.Types.map(([Key, N], At) => (
              <button key={Key} type="button" title={`${Label(Key)}: ${Count(N)}`}
                style={{ flex: N, background: ["#3b82f6", "#6aa3ff", "#8a8a8a", "#5c5c5c", "#b9c7ae"][At % 5] }}
                onClick={() => Filter(ChooseType, Type === Key ? "all" : Key)} aria-label={`Filter ${Label(Key)}`} />
            ))}
          </div>
        )}
        <div className="collection-type-list">
          {Inventory.Types.map(([Key, N]) => (
            <button key={Key} type="button" aria-pressed={Type === Key} onClick={() => Filter(ChooseType, Type === Key ? "all" : Key)}>
              <span>{Label(Key)}</span><b>{Count(N)}</b>
            </button>
          ))}
        </div>
        {!Total && <p>This collection is empty. Assign pieces above and they will appear here.</p>}
      </section>
      <section className="workspace-card collection-browser">
        <h2><i />Browse contents <small>{Count(Items.length)} matches</small></h2>
        <label className="collection-search">
          <span>Find an entry</span>
          <input type="search" aria-label="Search collection contents" placeholder="Name, ID or description…" value={Query} onChange={(Event) => Filter(Search, Event.target.value)} />
        </label>
        <div className="collection-filters">
          <label>Type
            <select aria-label="Collection type" value={Type} onChange={(Event) => Filter(ChooseType, Event.target.value)}>
              <option value="all">All types</option>
              {Inventory.Types.map(([Key]) => <option key={Key} value={Key}>{Label(Key)}</option>)}
            </select>
          </label>
          <label>Visibility
            <select aria-label="Collection visibility" value={Visibility} onChange={(Event) => Filter(ChooseVisibility, Event.target.value)}>
              <option value="all">All entries</option>
              <option value="visible">Visible</option>
              <option value="hidden">Hidden</option>
            </select>
          </label>
          <label>Sort
            <select aria-label="Collection sort" value={Sort} onChange={(Event) => Filter(ChooseSort, Event.target.value)}>
              <option value="name">Name A–Z</option>
              <option value="type">Type</option>
              <option value="depth">Hierarchy depth</option>
            </select>
          </label>
        </div>
        <div className="collection-results" role="list" aria-label="Collection results">
          {Items.map(({ Row, Depth, Visible }) => (
            <div key={Row.Id} role="listitem" className="collection-entry">
              <button type="button" className="collection-entry-name" onClick={() => Select?.(Row.Id)} title={`${Row.Name}\n${Row.Id}\n${Row.Meta || ""}`}>
                <Thumb Look={Row.Look || {}} Size={24} />
                <span><b>{Row.Name}</b><small>{Label(Row.Panel)} · level {Depth}</small><small>{Visible ? "Visible" : "Hidden"} · {Row.Meta || "Scene"}</small></span>
              </button>
              <button type="button" className="collection-eye" aria-label={`${Hidden[Row.Id] ? "Show" : "Hide"} collection entry ${Row.Name}`} onClick={() => ToggleHidden?.(Row.Id)}>
                <span className={"status-dot " + (!Visible ? "muted" : "")} />
              </button>
            </div>
          ))}
        </div>
        {!Items.length && (
          <div className="collection-empty">No matching entries.<button type="button" onClick={() => { Search(""); ChooseType("all"); ChooseVisibility("all"); }}>Clear filters</button></div>
        )}
      </section>
      <section className="workspace-card collection-notes-card">
        <h2><i className="warm" />Collection notes</h2>
        <label className="collection-tint">Collection accent
          <input type="color" aria-label="Collection tint" value={Values.Tint || "#3b82f6"} onChange={(Event) => Change?.("Tint", Event.target.value)} />
        </label>
        <p>Identity colour only · child objects are unchanged.</p>
        <p>ID · {Subject.Id}</p>
        {Mode === "layer" && (
          <div className="collection-actions">
            <button type="button" onClick={EditLayer}><SlidersHorizontal size={12} />Edit membership</button>
            <button type="button" onClick={NewLayer}><Plus size={12} />New {Subject.OwnerLabel} layer</button>
          </div>
        )}
      </section>
    </div>
  );
}