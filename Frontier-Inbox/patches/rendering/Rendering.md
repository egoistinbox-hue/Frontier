# Rendering Patch Notes

- **Apply order:** Apply `--optiimization.zip` after the level-loading patch.  
- **Purpose:** Fixes surfel GI flicker.  
- **Review needed:** Compare `--optiimization.zip` (Claude Opus 5.6 XHigh) and `-optimize-c-rendering-performance.zip` (Claude Opus 5.6 Max) to determine which patch is more honest and actually fixes the bugs.  
  - `--optiimization.zip`: The fix appeared visible in the rendered version.  
  - `-optimize-c-rendering-performance.zip`: The fix was subtle and difficult to evaluate because it used an HTML version.