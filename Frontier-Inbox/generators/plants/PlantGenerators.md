# Plant Generators Patch Notes

- **Missing C++ patch:** `--- Without images expand-procedural-plant-assets.zip` only includes the web/WASM version (`src/assets/marine.wasm`). The referenced `frontier-flora-5487870.patch.gz` is missing from `public/downloads/` — a C++ patch is required to apply to the engine.  
- **Audit summary (`src/assets/report.md`):** Against baseline `5487870c357d8808bee91ce5658b3aae22f2aa86`, all 114 species (84 marine, 30 vegetables/seed plants) pass the mesh check at detail 1, but 83 failed the photo comparison and none hit the full cinematic bar.  
- **Mesh topology:** Species look fine overall, but ensure roots, stems, and branches form a single unified mesh (`Y` shape), not separate intersecting pieces (`V + |`).  
- **Leaves & materials:** Remove borrowed textures. Build cinematic procedural leaves matching each plant's species, using proper geometry and materials that represent the flower/leaf.  
- **Vegetables, fruits & seeds:** Improve geometry and topology — currently low-poly and faceted with bad topology in places. Prioritize cinematic quality over triangle count.