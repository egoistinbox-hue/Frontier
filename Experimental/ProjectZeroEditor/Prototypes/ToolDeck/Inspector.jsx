//============================================================================================================================================
//                                                               INSPECTOR.JSX
//============================================================================================================================================
// 🧩 The Inspector for whatever is selected in the workspace's Outliner. Three presentations, all in the Project Zero editor look:
//   • Piece / tool inspectors — breadcrumb, name, one-line summary, hero picture, tally tiles, then titled sections of fields.
//   • Layer inspectors (Texture paint, Pattern, Stamp) — the Texture Studio's layer inspector: trail, identity with thumbnail, status
//     pills, then property cards for the layer's settings.
//   • Folder / collection inspectors — the Project Zero editor's collection inspector: contents tally, visible/hidden, composition,
//     membership and a browsable list. The Scene workspace assigns pieces to workspace layers here.
// Reset puts the selection's numbers back to where they started.

import React from "react";
import { RotateCcw, MousePointerClick, Layers3, Eye, EyeOff, Lock, LockOpen, Layers, Folder as FolderIcon } from "lucide-react";
import { Fields } from "./Fields.jsx";
import { Thumb } from "./Outliner.jsx";
import { PlantPreview } from "./PlantPreview.jsx";
import { CollectionInspector } from "./CollectionInspector.jsx";
import { OwnerOf, PieceId } from "./Layers.js";
import "./Inspector.css";

function Hero({ Spec, Chosen, Read })
{
  if (!Spec) return null;
  if (Spec.Plant)
    return (
      <div className="in-hero plant">
        <PlantPreview Form={Spec.Plant} Read={Read} Start={Chosen.Start} />
        <span className="in-hero-caption"><strong>{Chosen.Name}</strong><small>Live preview · drag any growth number</small></span>
      </div>
    );
  return (
    <div className={"in-hero" + (Spec.Swatch ? " swatch" : "") + (Spec.Sphere ? " sphere" : "") + (Spec.Small ? " small" : "")}>
      <Thumb Look={Spec} Read={Read} Start={Chosen.Start} Size={Spec.Swatch ? 420 : Spec.Sphere ? 118 : Spec.Small ? 72 : 150} />
      {(Spec.Caption || Spec.Swatch) && <span className="in-hero-caption"><strong>{Spec.Caption || Chosen.Name}</strong></span>}
    </div>
  );
}

// The Texture Studio's layer inspector: trail, identity, status pills and property cards.
function StudioInspector({ Workspace, Dock, Chosen, Type, Sections, Tallies, Read, Write, Reset })
{
  const Visible = Read("visible", Chosen.Start.visible ?? true);
  const Locked = Read("locked", Chosen.Start.locked ?? false);
  const HeroSpec = Type.Hero ? Type.Hero(Chosen, Read) : null;
  const Look = HeroSpec && (HeroSpec.Swatch || HeroSpec.Picture || HeroSpec.Sphere) ? HeroSpec : Chosen;
  return (
    <div className="in studio">
      <div className="in-scroll">
        <div className="st-trail"><Layers3 size={11} /><span>{Workspace.Label}</span><span>/</span><span>{Type.Label}</span></div>
        <div className="st-identity">
          <div className="st-identity-icon"><Thumb Look={Look} Read={Read} Start={Chosen.Start} Size={42} /></div>
          <div>
            <small>{Type.Label.toUpperCase()} LAYER</small>
            <h1>{Chosen.Name}</h1>
            <p>{Chosen.Meta} · top to bottom</p>
          </div>
        </div>
        <div className="st-status">
          <button type="button" className={"st-pill" + (Visible ? "" : " off")} aria-pressed={!!Visible} onClick={() => Write("visible", !Visible)}>
            {Visible ? <Eye size={12} /> : <EyeOff size={12} />}{Visible ? "Visible" : "Hidden"}
          </button>
          <button type="button" className={"st-pill" + (Locked ? " on" : "")} aria-pressed={!!Locked} onClick={() => Write("locked", !Locked)}>
            {Locked ? <Lock size={12} /> : <LockOpen size={12} />}{Locked ? "Locked" : "Unlocked"}
          </button>
        </div>
        {Tallies.length > 0 && (
          <div className="in-tallies">
            {Tallies.map((Tally) => (
              <div key={Tally.Label} className="in-tally">
                <strong>{Tally.Text}{Tally.Unit && <em>{Tally.Unit}</em>}</strong>
                <small>{Tally.Label}</small>
              </div>
            ))}
          </div>
        )}
        {Sections.map((Section) => (
          <section key={Section.Label} className="st-card">
            <h2><i />{Section.Label}{Section.Note && <small>{Section.Note}</small>}</h2>
            <Fields List={Section.Fields} Read={Read} Write={Write} />
          </section>
        ))}
      </div>
      <footer className="in-footer"><span><i className="st-dot" />Layer sources</span><span>{Workspace.Label} workspace</span></footer>
    </div>
  );
}

export function Inspector({ Workspace, Dock, Chosen, Read, Write, Reset, Layers = [], Level, Hidden = {}, ToggleHidden, OpenLayer, ToggleMember, NewLayer, EditLayer, ChangeLayer, PieceTypes = {} })
{
  if (!Chosen)
    return (
      <div className="in in-empty">
        <MousePointerClick size={26} strokeWidth={1.3} />
        <strong>Nothing selected</strong>
        <small>Pick something in the {Dock.Title} list to inspect it</small>
      </div>
    );
  // Scene collections: a workspace layer, or an ordinary folder. Both use the Project Zero editor's collection inspector.
  if (Chosen.Type === "Collection")
  {
    const Layer = Layers.find((Each) => Each.Id === Chosen.Start?.layerId);
    if (Layer)
    {
      const Owner = OwnerOf(Layer);
      return (
        <div className="in">
          <div className="in-scroll">
            <CollectionInspector Mode="layer" Subject={{ Id: Layer.Id, Name: Layer.Name, Icon: Owner.Symbol, Description: Layer.Note, OwnerLabel: Owner.Label, Layer }} Level={Level} Hidden={Hidden}
              Values={{ Notes: Layer.Notes, Tint: Layer.Tint }} Change={(Key, Value) => ChangeLayer?.(Layer.Id, Key, Value)} Select={OpenLayer} ToggleHidden={ToggleHidden}
              ToggleMember={(Name) => ToggleMember?.(Layer.Id, Name)} NewLayer={() => NewLayer?.(Layer.Owner)} EditLayer={() => EditLayer?.(Layer.Id)} />
          </div>
          <footer className="in-footer"><span>{Owner.Label} layer</span><span>{Layer.Members.length} pieces</span></footer>
        </div>
      );
    }
  }
  if (Chosen.Folder)
    return (
      <div className="in">
        <div className="in-scroll">
          <CollectionInspector Mode="folder" Subject={{ Id: Chosen.Id, Name: Chosen.Name, Icon: FolderIcon, Description: Chosen.Meta }} Rows={Dock.Rows({ Level, Selection: null, Layers })} Level={Level} Hidden={Hidden}
            Values={{ Notes: Read("notes", ""), Tint: Read("tint", "") }} Change={(Key, Value) => Write(Key.toLowerCase(), Value)} Select={OpenLayer} ToggleHidden={ToggleHidden} />
        </div>
        <footer className="in-footer"><span>Folder</span><span>{Workspace.Label} workspace</span></footer>
      </div>
    );
  const Type = Dock.Types[Chosen.Type] || PieceTypes[Chosen.Type] || { Label: Chosen.Type, Sections: [] };
  const Sections = Type.SectionsOf ? Type.SectionsOf(Chosen) : Type.Sections;
  const Tallies = Type.Tallies ? Type.Tallies(Chosen, Read) : [];
  if (Dock.Studio && Dock.Types[Chosen.Type])
    return <StudioInspector Workspace={Workspace} Dock={Dock} Chosen={Chosen} Type={Type} Sections={Sections} Tallies={Tallies} Read={Read} Write={Write} Reset={Reset} />;
  const MyLayers = Workspace.Key === "Scene" ? Layers.filter((Layer) => Layer.Members.includes(PieceId(Chosen.Name))) : [];
  return (
    <div className="in">
      <div className="in-scroll">
        <header className="in-heading">
          <div className="in-breadcrumb"><span>Inspector / {Workspace.Label}</span><button type="button" onClick={Reset} title="Back to the starting numbers"><RotateCcw size={11} />Reset</button></div>
          <h1>{Chosen.Name}</h1>
          <p>{Type.Label}{Chosen.Meta ? " · " + Chosen.Meta : ""}</p>
        </header>
        <Hero Spec={Type.Hero ? Type.Hero(Chosen, Read) : null} Chosen={Chosen} Read={Read} />
        {Tallies.length > 0 && (
          <div className="in-tallies">
            {Tallies.map((Tally) => (
              <div key={Tally.Label} className="in-tally">
                <strong>{Tally.Text}{Tally.Unit && <em>{Tally.Unit}</em>}</strong>
                <small>{Tally.Label}</small>
              </div>
            ))}
          </div>
        )}
        {Sections.map((Section) => (
          <section key={Section.Label} className="in-section">
            <h2><span>{Section.Label}</span>{Section.Note && <small>{Section.Note}</small>}</h2>
            <Fields List={Section.Fields} Read={Read} Write={Write} />
          </section>
        ))}
        {Workspace.Key === "Scene" && (
          <section className="in-section in-layers">
            <h2><span>Collections</span><small>{MyLayers.length} layer{MyLayers.length === 1 ? "" : "s"}</small></h2>
            <div className="in-layer-chips">
              {MyLayers.map((Layer) =>
              {
                const Owner = OwnerOf(Layer);
                return (
                  <button key={Layer.Id} type="button" onClick={() => OpenLayer?.(Layer.Id)} title={`${Owner.Label} layer`}>
                    <Owner.Symbol size={11} /><span>{Layer.Name}</span><small>{Owner.Label}</small>
                  </button>
                );
              })}
              {!MyLayers.length && <p>Not in a layer yet. Open a collection in the Scene outliner to assign this piece.</p>}
            </div>
          </section>
        )}
      </div>
      <footer className="in-footer"><span>{Type.Label}</span><span>{Workspace.Label} workspace</span></footer>
    </div>
  );
}

// Small helper used by the collection inspector's folder mode.
