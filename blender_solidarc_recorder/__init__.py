"""Blender → SolidArc recorder.

Install the ``blender_solidarc_recorder`` folder as a Blender add-on.  The
recorder checkpoints evaluated meshes; it deliberately does not inspect or
replay Blender's undo stack.
"""

bl_info = {
    "name": "SolidArc Recorder",
    "author": "Frontier",
    "version": (0, 1, 0),
    "blender": (4, 2, 0),
    "location": "View3D > Sidebar > SolidArc",
    "description": "Record evaluated model checkpoints and save SolidArc files beside the .blend",
    "category": "Import-Export",
}

def register():
    from . import addon
    addon.register()


def unregister():
    from . import addon
    addon.unregister()
