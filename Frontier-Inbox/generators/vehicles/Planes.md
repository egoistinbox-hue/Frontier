# Planes Patch Notes

- **Consolidate & replace:** Merge `planes.zip` (19 procedural aircraft \+ `aircraft-catalogue.patch`) and `wwii-propeller-transport-aircraft (1).zip` into one package. Replace `HT-44 Stratohauler` (old WWII-style design) with the aircraft from `wwii-propeller-transport-aircraft (1).zip`.  
- **C++ patch:** Update the C++ code and include a C++ patch reflecting these changes (do not leave fixes only in the web/Three.js version).  
- **WWII transport aircraft fixes (`wwii-propeller-transport-aircraft (1).zip`):**  
  - Fix open gaps and intersecting geometry.  
  - **Rear cargo door / fuselage tail:** Fix the shape of the rear where the cargo bay opens (it currently looks awkward) and eliminate pieces overlapping/intersecting when the door closes.  
  - Improve cockpit/cabin windows (currently a single transparent material `0x123346`, opacity `0.48`, `depthWrite: false` in `src/aircraft.ts`).  
  - Landing gear: Keep tricycle layout (1 front nose leg `leg(0, 19, 0.78)` \+ 2 rear side sponson assemblies, 3 struts per side with dual tires). Make sure wheel sizes are large and proportional to the aircraft (not undersized).  
- **Windows (catalogue-wide):** Fix windows across the consolidated aircraft catalogue.  
- **Landing gear status in `planes.zip` (tricycle check: 1 front \+ 2 rear groups):**  
  - **Heavy transport (`HT-17 Globelifter`):** Already tricycle (`nose` \+ `mainL` \+ `mainR`).  
  - **Commercial airliners (`CA-72`, `CA-90`, `CA-180`, `CA-290`, `CA-298`, `CA-555`, `CA-100`):** Already tricycle (`nose` \+ 2 main wing gear legs, plus body/center rear gear on `CA-555` and `CA-298`).  
  - **WWII fighters / dive bomber:** Taildraggers (2 main \+ 1 tailwheel), except `Me 262 A-1a` (tricycle).