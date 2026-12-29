# Phase 1 Instructions — Level Loading & Rendering (Combined Patch)

## Goal

Apply the instructions from both:

- `patches/level-loading/LevelLoading.md`  
- `patches/rendering/Rendering.md`

Combine both into **one unified patch** that can be applied directly to the **Frontier** engine.

## Required Deliverables

1. **Single combined patch** covering both level loading and rendering changes.  
2. **Web demo / summary app** showing:  
   - What was changed, which patch/code was chosen, and why.  
   - Explicit status on whether **level loading** is complete and ready to close (and same for **rendering**).  
   - Summary of each target item below (what is done vs. still open).

## Target Checklist to Verify & Summarize

- Optimize level loading  
- Fix surfel GI flicker  
- Check and measure surfel GI improvements  
- Investigate batch loading to the GPU  
- Geometry streaming, and how textures, materials, and objects load to GPU/CPU  
- Set loading limits and features from detected hardware