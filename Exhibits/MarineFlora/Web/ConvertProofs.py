#============================================================================================================================================
#                                                             CONVERTPROOFS.PY
#============================================================================================================================================
# 🧩 Shrinks the proof renders to the .webp pictures that the web preview embeds. Needs Pillow.

import pathlib
import sys

from PIL import Image

Origin, Target = (pathlib.Path(Argument) for Argument in sys.argv[1:3])
Target.mkdir(parents=True, exist_ok=True)
for Picture in sorted(Origin.glob("*.jpg")):
    Opened = Image.open(Picture)
    Wide = Opened.width > Opened.height
    Opened.resize((1600, 900) if Wide else (448, 560), Image.LANCZOS).save(Target / (Picture.stem + ".webp"), quality=74 if Wide else 70, method=6)
