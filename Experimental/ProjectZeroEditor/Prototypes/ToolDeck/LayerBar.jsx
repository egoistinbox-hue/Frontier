//============================================================================================================================================
//                                                               LAYERBAR.JSX
//============================================================================================================================================
// 🧩 The Outliner's layer loader. A workspace only shows the layers it owns: UV shows UV layers, Texture paint shows paint layers…
//   • Load — the main button picks the active layer (the collection this Outliner is working through).
//   • Filter — a checklist of the workspace's layers; tick several to work through more than one at once (there can be many UV layers).
//   • Edit — assign the level's pieces to the active layer. Assignment also lives in the Scene workspace's Collections.
//   • New — make another layer for this workspace. Isolate — show only this layer in the viewport.
//   • Scene Outliner → — swap the dock to the full scene list; ← layers comes back to the workspace's layers.

import React, { useEffect, useRef, useState } from "react";
import { Layers as LayersIcon, ChevronDown, ListFilter, SlidersHorizontal, Plus, Focus, Box, Check, ArrowLeft, X } from "lucide-react";
import { OwnerOf } from "./Layers.js";
import "./LayerBar.css";

function useDismiss(Open, Close)
{
  const Inside = useRef(null);
  useEffect(() =>
  {
    if (!Open) return;
    const Press = (Event) => { if (!Inside.current?.contains(Event.target)) Close(); };
    const Key = (Event) => { if (Event.key === "Escape") Close(); };
    const Timer = setTimeout(() => { addEventListener("pointerdown", Press, true); addEventListener("keydown", Key); });
    return () => { clearTimeout(Timer); removeEventListener("pointerdown", Press, true); removeEventListener("keydown", Key); };
  }, [Open]);
  return Inside;
}

export function LayerBar({ Workspace, Layers, ActiveId, FilterIds, SceneMode, Isolated, OnActive, OnFilter, OnEdit, OnNew, OnSceneMode, OnIsolate })
{
  const [Menu, AssignMenu] = useState(null);
  const Inside = useDismiss(!!Menu, () => AssignMenu(null));
  const Owner = OwnerOf({ Owner: Workspace.Key });
  const Active = Layers.find((Layer) => Layer.Id === ActiveId) || null;
  const Filtered = FilterIds ? FilterIds.length : Layers.length;
  const Toggle = (Key) => AssignMenu((Previous) => (Previous === Key ? null : Key));
  if (SceneMode)
    return (
      <div className="lb">
        <button type="button" className="lb-scene" onClick={() => OnSceneMode(false)}>
          <ArrowLeft size={13} /><span>← {Workspace.Label} layers</span>
        </button>
        <small>Full scene · every piece</small>
      </div>
    );
  return (
    <div className="lb" ref={Inside}>
      <div className="lb-row">
        <button type="button" className={"lb-active" + (Menu === "layers" ? " open" : "")} aria-haspopup="listbox" aria-expanded={Menu === "layers"} onClick={() => Toggle("layers")} title="Load a layer">
          <LayersIcon size={13} />
          <span>{Active ? Active.Name : `All ${Workspace.Label} layers`}</span>
          <ChevronDown size={12} />
        </button>
        <button type="button" className={"lb-icon" + (Menu === "filter" ? " on" : "")} aria-label="Filter layers" aria-pressed={Menu === "filter"} title="Filter which layers are loaded" onClick={() => Toggle("filter")}>
          <ListFilter size={13} />
          {FilterIds && <em>{Filtered}</em>}
        </button>
        <button type="button" className="lb-icon" aria-label="Edit active layer" title="Assign pieces to the active layer" disabled={!Active} onClick={() => { AssignMenu(null); OnEdit(); }}>
          <SlidersHorizontal size={13} />
        </button>
        <button type="button" className="lb-icon" aria-label={`New ${Workspace.Label} layer`} title={`New ${Workspace.Label} layer`} onClick={() => { AssignMenu(null); OnNew(); }}>
          <Plus size={13} />
        </button>
        <button type="button" className={"lb-icon" + (Isolated ? " on" : "")} aria-label="Isolate workspace in viewport" aria-pressed={Isolated} title="Isolate the loaded layers in the viewport" onClick={OnIsolate}>
          <Focus size={13} />
        </button>
        <button type="button" className="lb-icon" aria-label="Scene Outliner" title="Show the full scene in this Outliner" onClick={() => OnSceneMode(true)}>
          <Box size={13} />
        </button>
      </div>
      <div className="lb-meta">
        <span>{Layers.length} {Workspace.Label} layer{Layers.length === 1 ? "" : "s"}</span>
        <span>{Filtered === Layers.length ? "all loaded" : `${Filtered} loaded`}</span>
        {Isolated && <b>Isolated</b>}
      </div>
      {Menu === "layers" && (
        <div className="lb-menu" role="listbox" aria-label={`${Workspace.Label} layers`}>
          <header>Load {Owner.Label} layer</header>
          <button type="button" role="option" aria-selected={!ActiveId} className={!ActiveId ? "on" : ""} onClick={() => { OnActive(null); AssignMenu(null); }}>
            <LayersIcon size={13} /><span>All {Workspace.Label} layers<small>{Layers.length} layers</small></span>{!ActiveId && <Check size={12} />}
          </button>
          {Layers.map((Layer) => (
            <button key={Layer.Id} type="button" role="option" aria-selected={Layer.Id === ActiveId} className={Layer.Id === ActiveId ? "on" : ""} onClick={() => { OnActive(Layer.Id); AssignMenu(null); }}>
              <Owner.Symbol size={13} />
              <span>{Layer.Name}<small>{Layer.Members.length} piece{Layer.Members.length === 1 ? "" : "s"}{Layer.Note ? ` · ${Layer.Note}` : ""}</small></span>
              {Layer.Id === ActiveId && <Check size={12} />}
            </button>
          ))}
          {!Layers.length && <p>No {Workspace.Label} layers yet. Create one, then assign pieces in the Scene workspace.</p>}
          <footer>
            <button type="button" onClick={() => { AssignMenu(null); OnNew(); }}><Plus size={12} />New {Workspace.Label} layer</button>
          </footer>
        </div>
      )}
      {Menu === "filter" && (
        <div className="lb-menu lb-filter" role="group" aria-label="Filter layers">
          <header>Load these layers<button type="button" aria-label="Close filter" onClick={() => AssignMenu(null)}><X size={12} /></button></header>
          {Layers.map((Layer) =>
          {
            const On = !FilterIds || FilterIds.includes(Layer.Id);
            return (
              <button key={Layer.Id} type="button" role="checkbox" aria-checked={On} className={On ? "on" : ""} onClick={() =>
              {
                const Current = FilterIds || Layers.map((Each) => Each.Id);
                const Next = Current.includes(Layer.Id) ? Current.filter((Id) => Id !== Layer.Id) : [...Current, Layer.Id];
                OnFilter(Next.length === Layers.length ? null : Next);
              }}>
                <i className="lb-check">{On && <Check size={10} />}</i>
                <span>{Layer.Name}<small>{Layer.Members.length} pieces</small></span>
              </button>
            );
          })}
          <footer>
            <button type="button" onClick={() => OnFilter(null)}>All layers</button>
            <button type="button" onClick={() => OnFilter(ActiveId ? [ActiveId] : [])}>Only active</button>
          </footer>
        </div>
      )}
    </div>
  );
}