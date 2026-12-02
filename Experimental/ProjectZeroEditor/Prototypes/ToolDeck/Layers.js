//============================================================================================================================================
//                                                                 LAYERS.JS
//============================================================================================================================================
// 🧩 Workspace layers: named collections of the level's pieces. A layer belongs to one workspace (its owner) and references pieces
// without moving them out of the Scene outliner. The Scene workspace assigns pieces to layers; every other workspace loads the layers
// it owns in its own Outliner (UV loads UV layers, Texture paint loads paint layers, …). Several layers can be filtered at once.
//   Layer = { Id, Name, Owner, Members: ["piece:<name>"], Note, Tint, Notes }
// The store is { [levelKey]: Layer[] } and persists in localStorage under ToolDeck.Layers.

import {
  Box, LayoutGrid, Paintbrush, Shapes, Stamp, Droplet, Flame, Sprout, Waves, Mountain, Spline, Weight, Speaker, Wind, Droplets, Layers as Stack,
} from "lucide-react";

export const Owners = {
  UV: { Label: "UV", Symbol: LayoutGrid, Note: "Unwrap, cut seams, pack islands" },
  Material: { Label: "Material", Symbol: Droplet, Note: "Assign materials and edit them" },
  Paint: { Label: "Texture paint", Symbol: Paintbrush, Note: "Paint the piece's surface" },
  Pattern: { Label: "Pattern", Symbol: Shapes, Note: "Weave, tile and repeat artwork" },
  Stamp: { Label: "Stamp", Symbol: Stamp, Note: "Press text, SVG and image stamps" },
  Bake: { Label: "Texture baking", Symbol: Flame, Note: "Bake high to low maps" },
  Physics: { Label: "Physics", Symbol: Weight, Note: "Bodies and constraints" },
  Audio: { Label: "Audio", Symbol: Speaker, Note: "Sources, zones, receiver" },
  Forces: { Label: "Forces", Symbol: Wind, Note: "Force fields" },
  Fluid: { Label: "Fluid", Symbol: Droplets, Note: "Liquid, smoke and fire" },
  Foliage: { Label: "Foliage", Symbol: Sprout, Note: "Scatter plants over the ground" },
  Hair: { Label: "Hair & fur", Symbol: Waves, Note: "Groom strands and guides" },
  Landscape: { Label: "Landscape", Symbol: Mountain, Note: "Sculpt and paint terrain" },
  Spline: { Label: "Spline", Symbol: Spline, Note: "Curves, paths and profiles" },
  LOD: { Label: "LOD", Symbol: Stack, Note: "Clusters, levels and screen error" },
};

export const PieceId = (Name) => "piece:" + Name;
export const LayerId = (Owner, Name, Level) => `layer:${Owner}:${Level}:${Name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

const ByCategory = (Level, Categories) => Level.Pieces.filter((Piece) => Categories.includes(Piece.Category)).map((Piece) => PieceId(Piece.Name));

// Starting layers for a level. Only owners with at least one member get a layer, so a level without vehicles has no UV Vehicles.
export function SeedLayers(Level)
{
  const Vehicles = ByCategory(Level, ["Vehicle"]);
  const Props = ByCategory(Level, ["Prop"]);
  const World = ByCategory(Level, ["Landscape", "Spline", "Foliage", "Fluid", "Force field"]);
  const Cameras = ByCategory(Level, ["Camera"]);
  const Definitions = [
    ["UV", "UV Vehicles", Vehicles, "Vehicles unwrapped together"],
    ["UV", "UV Props", Props, "Props and set dressing"],
    ["UV", "UV World", World, "Terrain, splines and volumes"],
    ["Paint", "Paint Vehicles", Vehicles, "Vehicle livery paint"],
    ["Paint", "Paint Props", Props, "Prop surface paint"],
    ["Pattern", "Pattern Vehicles", Vehicles, "Vehicle patterns and trim"],
    ["Stamp", "Stamp Vehicles", Vehicles, "Vehicle decals and marks"],
    ["Material", "Material Vehicles", Vehicles, "Vehicle material slots"],
    ["Material", "Material Props", Props, "Prop material slots"],
    ["Bake", "Bake Vehicles", Vehicles, "High to low vehicle bakes"],
    ["Physics", "Physics Vehicles", Vehicles, "Vehicle bodies and constraints"],
    ["Audio", "Audio Vehicles", Vehicles, "Vehicle sound sources"],
    ["Foliage", "Foliage Scatter", ByCategory(Level, ["Foliage"]), "Procedural scatter"],
    ["Hair", "Hair Subjects", Vehicles, "Drivers and grooms"],
    ["Landscape", "Terrain", ByCategory(Level, ["Landscape"]), "Terrain tiles and paint layers"],
    ["Spline", "Splines", ByCategory(Level, ["Spline"]), "Roads, barriers and cables"],
    ["Forces", "Force Fields", ByCategory(Level, ["Force field"]), "Wind and attraction"],
    ["Fluid", "Fluid Volumes", ByCategory(Level, ["Fluid"]), "Liquid, smoke and fire"],
    ["LOD", "LOD Vehicles", Vehicles, "Vehicle levels of detail"],
    ["UV", "UV Cameras", Cameras, "Camera bodies and lenses"],
  ];
  return Definitions.filter(([, , Members]) => Members.length).map(([Owner, Name, Members, Note]) => ({
    Id: LayerId(Owner, Name, Level.Key), Name, Owner, Members, Note, Tint: "", Notes: "",
  }));
}

export function LayersFor(Layers, Owner)
{
  return (Layers || []).filter((Layer) => Layer.Owner === Owner);
}

export function LayerPieces(Layer, Level)
{
  if (!Layer) return [];
  const Wanted = new Set(Layer.Members);
  return Level.Pieces.filter((Piece) => Wanted.has(PieceId(Piece.Name)));
}

// Union of the pieces of several layers, in level order.
export function PiecesInLayers(Layers, Level)
{
  const Wanted = new Set((Layers || []).flatMap((Layer) => Layer.Members));
  return Level.Pieces.filter((Piece) => Wanted.has(PieceId(Piece.Name)));
}

export function NewLayer(Owner, Name, Level, Members = [])
{
  return { Id: LayerId(Owner, Name + " " + Math.random().toString(36).slice(2, 6), Level.Key), Name, Owner, Members, Note: "New " + (Owners[Owner]?.Label || Owner) + " layer", Tint: "", Notes: "" };
}

export const OwnerOf = (Layer) => Owners[Layer?.Owner] || { Label: Layer?.Owner || "Layer", Symbol: Box, Note: "" };