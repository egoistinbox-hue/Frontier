//============================================================================================================================================
//                                                              LAYERDIALOG.JSX
//============================================================================================================================================
// 🧩 Edit a workspace layer: its name and which of the level's pieces it loads. The same assignment is available in the Scene
// workspace's collection inspector; both write to the layer's Members list.

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Layers, Search, X, Check } from "lucide-react";
import { OwnerOf, PieceId } from "./Layers.js";
import "./LayerDialog.css";

export function LayerDialog({ Layer, Level, OnClose, OnRename, ToggleMember })
{
  const [Query, Search_] = useState("");
  const Owner = OwnerOf(Layer);
  const Needle = Query.trim().toLowerCase();
  const Categories = useMemo(() => [...new Set(Level.Pieces.map((Piece) => Piece.Category))], [Level]);
  return createPortal(
    <div className="ld-backdrop" onPointerDown={(Event) => { if (Event.target === Event.currentTarget) OnClose(); }}>
      <section className="ld" role="dialog" aria-modal="true" aria-label={`Edit ${Layer.Name} objects`}>
        <header className="ld-head">
          <span className="ld-glyph"><Layers size={16} /></span>
          <span><strong>Edit {Layer.Name}</strong><small>{Owner.Label} layer · tick the pieces it loads</small></span>
          <button type="button" aria-label="Close" onClick={OnClose}><X size={14} /></button>
        </header>
        <label className="ld-name"><span>Layer name</span><input aria-label="Layer name" value={Layer.Name} onChange={(Event) => OnRename(Event.target.value)} /></label>
        <label className="ld-search"><Search size={13} /><input aria-label="Search pieces" placeholder="Find a piece…" value={Query} onChange={(Event) => Search_(Event.target.value)} /></label>
        <div className="ld-list">
          {Categories.map((Category) =>
          {
            const Pieces = Level.Pieces.filter((Piece) => Piece.Category === Category && (!Needle || `${Piece.Name} ${Piece.Meta}`.toLowerCase().includes(Needle)));
            if (!Pieces.length) return null;
            return (
              <div key={Category} className="ld-group">
                <h3>{Category}<small>{Pieces.length}</small></h3>
                {Pieces.map((Piece) =>
                {
                  const Id = PieceId(Piece.Name);
                  const On = Layer.Members.includes(Id);
                  return (
                    <button key={Id} type="button" role="checkbox" aria-checked={On} className={On ? "on" : ""} onClick={() => ToggleMember(Piece.Name)}>
                      <i className="lb-check">{On && <Check size={10} />}</i>
                      <span>{Piece.Name}<small>{Piece.Meta}</small></span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
        <footer className="ld-foot"><span>{Layer.Members.length} of {Level.Pieces.length} pieces</span><button type="button" onClick={OnClose}>Done</button></footer>
      </section>
    </div>,
    document.body,
  );
}