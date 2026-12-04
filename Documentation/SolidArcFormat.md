# `.solidarc` — modular component container

`.solidarc` is a **sectioned document container**: a canonical PascalCase TOML header for humans and
tooling, followed by a marked binary region holding CRC-checked UTF-8 JSON sections. A file carries
everything needed to re-open a prop — the component schema (its controls), the current parameter values, the
colour palette, nested child components, and optionally the baked meshes and a viewport preview.

The container is deliberately lossless and self-describing: a machine that has never seen the component can
reconstruct its control panel from `ComponentSchema`, or draw it straight from `EmbeddedGeometry`.

---

## 1. Header

```toml
# Frontier Sectioned Document Container (Canonical PascalCase TOML Header)
Description = 'Straight run stair with open or closed risers …'
Format = 'SolidArc'
FormatVersion = 1
Title = 'Straight Stair'
Instances = []

['.DocumentHeader']
AuthoringWorkspace = 'Frontier.SolidArc'
BinaryAlignmentBytes = 64
ContainerSuffix = '.solidarc'
DocumentTitle = 'Straight Stair'
SchemaVersion = 1
StableIdentifier = 'b8733e66-77c4-4ce6-aad6-2c993d19a860'
ComponentIdentifier = 'stair'
Generator = 'SolidArc Prop Studio 1.0'
UnitSystem = 'Metres'
Author = 'SolidArc Studio'
CreatedUtc = '2026-12-04T20:49:42.593Z'
ModifiedUtc = '2026-12-04T20:49:42.593Z'
Tags = [ 'stair', 'steps', 'access', 'circulation' ]

[Appearance.ColourChannels]
treadColor = '#c9b28b'
railingColor = '#1d2227'
glassColor = '#9fc6d6'

[Appearance.FinishOverrides]
treadColor = 'matte'
railingColor = 'metal'
glassColor = 'glass'

[Parameters]
totalRise = 2.6
stepCount = 12
railing = true
railStyle = 'glass'
```

Rules:

- `Format` **must** be `SolidArc`; `FormatVersion` is `1`.
- Table headers with quoted keys use single quotes (`['.DocumentHeader']`), matching the engine's TOML writer.
- `StableIdentifier` is a UUID regenerated on each save; `ComponentIdentifier` links the document to the
  component it was authored from.
- `[Parameters]` stores resolved values only (no expressions, no defaults) so a reader can render without
  evaluating anything. Missing keys are filled from the schema on open and reported to the user.
- `[Appearance.FinishOverrides]` is optional; unknown channels are ignored.
- `Instances = []` is reserved for future instancing.

## 2. Section directory

```toml
[['.SectionDirectory']]
SectionIdentifier = 'AuthoringDocument'
Encoding = 'utf-8+json'
ByteOffset = '000000000123'
ByteLength = '000000004512'
ChecksumCrc32 = '9f2c1a44'
```

- `ByteOffset` is a **12-digit zero-padded** decimal string, relative to the start of the binary payload
  (the first byte after `SOLIDARCBIN1\n`).
- Offsets and lengths are 64-byte aligned per `BinaryAlignmentBytes`.
- `ChecksumCrc32` is the CRC-32 (IEEE) of the section bytes, lowercase hex without prefix.
- Unknown sections are skipped, so the format is forward compatible.

Sections written today:

| Section | Content |
| --- | --- |
| `AuthoringDocument` | Document JSON: `componentId`, `name`, `title`, `params`, `palette`, `children[]`, `theme`, `metadata` |
| `ComponentSchema` | `ComponentDefinition` JSON — parameters, `visibleWhen` gates, channels, slots, `parts` |
| `EmbeddedGeometry` | Baked meshes per colour channel (see below) |
| `PreviewImage` | PNG bytes captured from the viewport (optional) |

## 3. Binary region

```
\n# === FRONTIER_BINARY_BOUNDARY ===\n
SOLIDARCBIN1\n
<section 0 bytes> <pad to 64> <section 1 bytes> <pad to 64> …
```

`EmbeddedGeometry` layout:

```
u16  slotCount
per slot:
  u16  nameLength, name bytes (utf-8, e.g. "treadColor")
  u32  vertexCount
  f32[vertexCount * 3] positions
  f32[vertexCount * 3] normals
```

Non-indexed triangles, metres, Y-up, right-handed. Slots are merged by name across nested components;
a reader that only wants to draw the prop can ignore everything except this section.

## 4. Decoder guarantees

A decoder raises `SolidArcDecodeError` when:

- the banner or `Format = 'SolidArc'` is missing;
- a required header field is absent (`FormatVersion`, `.DocumentHeader`, …);
- a section's CRC-32 does not match, or its offset/length falls outside the payload;
- the payload does not start with `SOLIDARCBIN1`;
- a geometry section is truncated mid-slot.

Malformed parameters never throw: unknown keys, out-of-range values and unsatisfied `visibleWhen` gates are
clamped to schema defaults and reported as issues (`"stepCount 999 → 40"`).

## 5. Opening a file in another studio

1. Decode the container.
2. If `ComponentIdentifier` is unknown, register `ComponentSchema` (it is a complete definition; recipe-style
   components have `parts` and no `build` function).
3. Resolve parameters against the schema, apply `palette`, rebuild children as nested instances.
4. Rebuild geometry procedurally — `EmbeddedGeometry` is a cache, not the source of truth.

That is exactly what the studio does when you open a file authored elsewhere; custom components become
available in the library for the rest of the session.

## 6. Component schema essentials

```jsonc
{
  "params": [
    { "kind": "float", "key": "totalRise", "label": "Total rise", "group": "Dimensions",
      "default": 2.6, "min": 1, "max": 5, "step": 0.05, "unit": "m" },
    { "kind": "switch", "key": "railing", "label": "Guard railing", "default": true },
    { "kind": "enum", "key": "railStyle", "options": ["glass", "cable", "baluster"], "default": "glass" },
    { "kind": "colour", "key": "glassColor", "default": "#a7cddd", "finish": "glass",
      "visibleWhen": { "key": "railing", "mode": "truthy" } }
  ],
  "channels": [{ "key": "glassColor", "label": "Glass", "default": "#a7cddd", "finish": "glass" }]
}
```

`visibleWhen` modes: `truthy`, `falsy`, `eq` (with `value`). Gates may reference any earlier parameter; a
dependent whose gate is unsatisfied is hidden, inert and cannot affect geometry.
