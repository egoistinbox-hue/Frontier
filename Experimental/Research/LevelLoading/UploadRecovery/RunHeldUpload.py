#!/usr/bin/env python3
"""Checks that no copy is lost when staging memory is refused, on commit 86f8994 and on this checkout.

Only the files under test are compiled, not the engine. Needs git, a Vulkan driver (a CPU driver is enough), the Khronos validation
layer, and g++ or clang++ with C++20 (CXX selects one).
Usage: python3 Experimental/Research/LevelLoading/UploadRecovery/RunHeldUpload.py
"""

import subprocess
import sys
import tempfile
from pathlib import Path

sys.dont_write_bytecode = True
import RunUploadRecovery as Recovery

Baseline = '86f89943a63b1a1c71d4980fcb51a8c43ce39507'
Layer = 'VK_LAYER_KHRONOS_validation'

Checks = [
    ('first', 'A copy arrives although there was no staging block'),
    ('later', 'A copy arrives although no second staging block fits'),
    ('order', 'A later copy to the same bytes wins over a held one'),
    ('reader', 'No reader runs before a held copy'),
]

Sources = [
    'Engine/GeometricRaster/VulkanInterchange.cpp',
    'Engine/GeometricRaster/Compute/DeviceUploadSequence.cpp',
    'Engine/Configuration/HostHardwareProfile.cpp',
]


def BuildCheck(Tree, Work, Label, Packages):
    Program = Work / 'HeldUpload-{0}.exe'.format(Label)
    Recovery.Build([Recovery.Here / 'HeldUploadCheck.cpp'] + [Tree / Name for Name in Sources], Program, [Tree, Packages[0], Packages[1] / 'include'])
    return Program


def Judge(Before, After, AfterText):
    if Before == 2 or After == 2:
        return 'NOT RUN', 'no Vulkan device or no validation layer'
    if After != 0:
        return 'FAIL', 'this checkout loses the copy'
    if 'Validation Error' in AfterText:
        return 'FAIL', 'the validation layer reports an error'
    if Before != 1:
        return 'FAIL', 'the test does not fail on 86f8994'
    return 'PASS', 'fails on 86f8994, passes here'


def Main():
    Lines = []
    with tempfile.TemporaryDirectory() as Folder:
        Work = Path(Folder)
        OldTree = Work / 'Baseline'
        subprocess.run(['git', '-C', str(Recovery.Root), 'worktree', 'add', '--detach', str(OldTree), Baseline], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            Packages = [Recovery.FindPackage('volk', Work), Recovery.FindPackage('vulkan-headers', Work)]
            Old = BuildCheck(OldTree, Work, 'before', Packages)
            New = BuildCheck(Recovery.Root, Work, 'after', Packages)
            # Zero keeps the copies on the main queue; one uses a separate family when the driver offers it
            for Queue in ('1', '0'):
                Extra = {'FRONTIER_TRANSFER_QUEUE': Queue, 'VK_INSTANCE_LAYERS': Layer}
                for Mode, Text in Checks:
                    Before, BeforeText = Recovery.Execute([Old, Mode, Recovery.Root], Extra)
                    After, AfterText = Recovery.Execute([New, Mode, Recovery.Root], Extra)
                    print('== {0}, FRONTIER_TRANSFER_QUEUE={1}\n-- 86f8994\n{2}-- this checkout\n{3}'.format(Text, Queue, BeforeText, AfterText))
                    Lines.append(Judge(Before, After, AfterText) + (Queue, Text))
        finally:
            subprocess.run(['git', '-C', str(Recovery.Root), 'worktree', 'remove', '--force', str(OldTree)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('\nRESULT')
    for Verdict, Reason, Queue, Text in Lines:
        print('{0:<8} queue setting {1}  {2} ({3})'.format(Verdict, Queue, Text, Reason))
    return 0 if all(Line[0] == 'PASS' for Line in Lines) else 1


if __name__ == '__main__':
    sys.exit(Main())
