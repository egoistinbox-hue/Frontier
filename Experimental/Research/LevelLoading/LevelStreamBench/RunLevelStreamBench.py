#!/usr/bin/env python3
"""Builds the level loading bench for the baseline commit and for this checkout, runs it and writes the result files.

Only the files in SourceFiles.txt and the bench are compiled, not the engine. Needs: g++ with C++20, git, libzstd-dev, a Vulkan driver
(Mesa llvmpipe is enough) and slangc.  Usage: RunLevelStreamBench.py --slangc <path> [--work <directory>] [--only <mode>]
"""

import argparse
import json
import os
import platform
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

Here = Path(__file__).resolve().parent
Root = Path(subprocess.check_output(['git', '-C', str(Here), 'rev-parse', '--show-toplevel'], text=True).strip())
Baseline = 'cc4e4d6d3837f7eb286682f1a480956186fc0c5f'
Packages = ('imgui', 'tomlpp', 'vulkan-headers', 'volk', 'tinybvh')
Includes = ('volk', 'tinybvh', 'vulkan-headers/include', 'tomlpp/include', 'imgui')


def Run(Command, **Options):
    return subprocess.run([str(Part) for Part in Command], check=True, **Options)


def FetchPackages(Work):
    Manifest = json.loads(subprocess.check_output(['git', '-C', str(Root), 'show', Baseline + ':Automation/Dependencies.json'], text=True))
    for Package in Manifest['packages']:
        Target = Work / 'packages' / Package['name']
        if Package['name'] in Packages and not Target.exists():
            Target.mkdir(parents=True)
            Run(['bash', '-c', 'curl -sfL {0} | tar xz -C {1} --strip-components=1'.format(Package['url'], Target)])


def CompileShaders(Tree, Target, Slangc):
    Target.mkdir(parents=True, exist_ok=True)
    Shaders = Tree / 'Engine/Shaders'
    Used = ''.join((Tree / 'Engine/GeometricRaster' / Name).read_text(encoding='utf-8') for Name in ('GlobalIllumination/VulkanWorldRenderSequence.cpp', 'SurfelGi/SurfelGiRasterization.cpp'))
    Folders = [Folder for Folder in Shaders.iterdir() if Folder.is_dir()]
    Commands, Known = [], set()
    for Call in re.finditer(r'^(frontier_compile_\w+)\((\S+\.slang)\s+(\S+)\s+(\w+)\s+(\S+\.spv)([^)]*)\)', (Tree / 'CMakeLists.txt').read_text(encoding='utf-8'), re.M):
        Function, Source, Entry, Kind, Output, Extra = Call.groups()
        Paths = [Folder / Source for Folder in [Shaders, Shaders / 'GeometricRaster', Shaders / 'Atmosphere'] if (Folder / Source).exists()]
        if 'rtx' in Function or Output in Known or Output not in Used or not Paths:
            continue
        Known.add(Output)
        Profile = 'spirv_1_3' if Function == 'frontier_compile_slang_shader' else 'spirv_1_3+spvGroupNonUniformArithmetic+spvInt64Atomics'
        Commands.append([Slangc, Paths[0], '-I', Shaders, '-I', Tree] + [Part for Folder in Folders for Part in ('-I', Folder)] +
                        ['-target', 'spirv', '-profile', Profile, '-emit-spirv-directly', '-fvk-use-entrypoint-name', '-matrix-layout-row-major', '-O3'] + Extra.split() +
                        ['-entry', Entry, '-stage', Kind, '-o', Target / Output])
    Commands.append([Slangc, Here / 'VisibleClusterReadback.slang', '-target', 'spirv', '-profile', 'spirv_1_3', '-emit-spirv-directly', '-fvk-use-entrypoint-name', '-entry', 'ReadbackEntry', '-stage', 'compute', '-o', Target / 'VisibleClusterReadback.comp.spv'])
    with ThreadPoolExecutor(os.cpu_count()) as Pool:
        list(Pool.map(lambda Command: Run(Command, stderr=subprocess.DEVNULL), Commands))


def BuildBench(Tree, Work, Label, Defines):
    Objects = Work / ('objects-' + Label)
    Objects.mkdir(parents=True, exist_ok=True)
    Options = ['-std=c++20', '-O2', '-mavx2', '-mfma', '-pthread', '-ffunction-sections', '-fdata-sections', '-DVK_NO_PROTOTYPES', '-DFRONTIER_REPO_ROOT_DIR="{0}"'.format(Tree),
               '-I' + str(Tree), '-I' + str(Tree / 'Projects/AutoSpace'), '-I' + str(Work / 'generated')] + ['-I' + str(Work / 'packages' / Name) for Name in Includes] + Defines
    Sources = [Name for Name in (Here / 'SourceFiles.txt').read_text().split() if (Tree / Name).exists()]
    Outputs = [Objects / (Name.replace('/', '_') + '.o') for Name in Sources]
    with ThreadPoolExecutor(os.cpu_count()) as Pool:
        # The baseline never changes, so its objects are kept between runs
        Pairs = [Pair for Pair in zip(Sources, Outputs) if Label == 'after' or not Pair[1].exists()]
        list(Pool.map(lambda Pair: Run(['g++'] + Options + ['-c', Tree / Pair[0], '-o', Pair[1]], stderr=subprocess.DEVNULL), Pairs))
    Program = Work / ('bench-' + Label)
    Run(['g++'] + Options + [Here / 'LevelStreamBench.cpp'] + Outputs + ['-o', Program, '-Wl,--gc-sections', '-lzstd', '-ldl'])
    return Program


def DescribeMachine():
    CpuText = Path('/proc/cpuinfo').read_text()
    Memory = int(re.search(r'MemTotal:\s+(\d+)', Path('/proc/meminfo').read_text()).group(1)) / 1000.0
    Disks = subprocess.run(['lsblk', '-dno', 'NAME,ROTA,SIZE'], capture_output=True, text=True).stdout.strip()
    Gpu = subprocess.run(['bash', '-c', 'vulkaninfo --summary 2>/dev/null | grep -m1 deviceName'], capture_output=True, text=True).stdout.split('=')[-1].strip()
    return {'cpu': re.search(r'model name\s*:\s*(.+)', CpuText).group(1), 'threads': os.cpu_count(), 'ram_mb': round(Memory), 'disk': Disks, 'gpu': Gpu, 'os': platform.platform(), 'compiler': subprocess.check_output(['g++', '--version'], text=True).split('\n')[0]}


def Main():
    Parser = argparse.ArgumentParser()
    Parser.add_argument('--slangc', required=True)
    Parser.add_argument('--work', default='/tmp/LevelStreamBench')
    Parser.add_argument('--only', default='')
    Arguments = Parser.parse_args()
    Work = Path(Arguments.work)
    (Work / 'generated').mkdir(parents=True, exist_ok=True)
    FetchPackages(Work)
    BaselineTree = Work / 'baseline'
    if not BaselineTree.exists():
        Run(['git', '-C', Root, 'worktree', 'add', '--detach', BaselineTree, Baseline])
    Programs = {}
    for Label, Tree, Defines in (('before', BaselineTree, []), ('after', Root, ['-DSTREAMING_ENGINE'])):
        Run([Arguments.slangc, Tree / 'Engine/Shaders/Atmosphere/CloudCompute.slang', '-I', Tree / 'Engine/Shaders/Atmosphere', '-entry', 'CloudCaptureEntry', '-target', 'cpp', '-fp-mode', 'precise', '-O2', '-o', Work / 'generated/PlanetaryCloudGenerated.hpp'], stderr=subprocess.DEVNULL)
        CompileShaders(Tree, Work / ('shaders-' + Label), Arguments.slangc)
        Programs[Label] = BuildBench(Tree, Work, Label, Defines)
    Results = Here / 'Results'
    Results.mkdir(exist_ok=True)
    (Results / 'machine.json').write_text(json.dumps(DescribeMachine(), indent=1) + '\n')
    Both, After = ('before', 'after'), ('after',)
    Runs = [('loads', Both, {}), ('switches', Both, {}), ('switches-idle', Both, {}), ('switches-cold', Both, {}), ('uploads', Both, {}), ('raster', Both, {}), ('timeline', Both, {}), ('arrival', After, {}), ('tiers', After, {}), ('profile', After, {})]
    Runs += [('loads', Both, {'FRONTIER_DECODE_THREADS': str(Threads)}) for Threads in (1, 2, 4)]
    Runs.append(('switches', After, {'LEVEL_BENCH_ROUNDS': '30'}))
    for Mode, Labels, Extra in Runs:
        if Arguments.only and Arguments.only != Mode:
            continue
        for Label in Labels:
            Rounds = Extra.get('LEVEL_BENCH_ROUNDS', '')
            Suffix = '-long' if Rounds else '-threads{0}'.format(Extra['FRONTIER_DECODE_THREADS']) if Extra else ''
            Output = Results / '{0}{1}.{2}.json'.format(Mode, Suffix, Label)
            Place = Work / ('run-' + Label)
            Place.mkdir(exist_ok=True)
            Run([Programs[Label], Mode, Work / ('shaders-' + Label), Output] + ([Rounds] if Rounds else []), cwd=Place, env={**os.environ, **Extra}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            json.loads(Output.read_text())
            print('finished', Output.name, flush=True)


if __name__ == '__main__':
    Main()
