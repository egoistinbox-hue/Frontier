#!/usr/bin/env python3
"""Checks the level load, upload, streaming and ray tracing fixes on commit 13b09e1 and on this checkout.

Only the files under test are compiled, not the engine. Needs git, a Vulkan driver, and g++ or clang++ with C++20 (CXX selects one).
Usage: python3 Experimental/Research/LevelLoading/UploadRecovery/RunUploadRecovery.py
"""

import hashlib
import io
import json
import os
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

Here = Path(__file__).resolve().parent
Root = Path(subprocess.check_output(['git', '-C', str(Here), 'rev-parse', '--show-toplevel'], text=True).strip())
Baseline = '13b09e1931b531ace77ec281ea8e9be5c7370770'
Compiler = os.environ.get('CXX', 'g++')

NotCovered = [
    ('1', 'AutoSpace level switch off the main thread', 'not implemented'),
    ('3', 'Unflagged light changes as fast as flagged ones', 'not implemented'),
    ('4', 'Flicker after a LOD split or merge', 'surfel code not changed, swap test not run here'),
    ('6', 'Upload limits during surfel GI warm-up', 'not implemented'),
    ('8', 'Texture streaming', 'not implemented'),
    ('9', 'Materials and objects with their geometry', 'not implemented'),
    ('10', 'Usable level no later than a blocking load', 'not implemented'),
    ('12', 'FrontierFullBuild on Linux and Windows', 'run your workflow'),
    ('-', 'Surfel GI time and image error against 504f5db', 'no check written'),
    ('-', 'Level switch in the editor on a real disk', 'no check written'),
    ('-', 'Hardware tier and TierVerified', 'no check written'),
    ('-', '"Not verified" table of REPORT.md', 'no check written'),
]

HarvestHead = r'''
#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>
#include <utility>

struct ProjectEditorSceneRequest
{
    std::string ProjectSpacePath {};
    uint32_t ViewportWidthPx = 0u, ViewportHeightPx = 0u, SceneVariantIndex = 0u;
};
struct LoadedProjectScene
{
    ProjectEditorSceneRequest Request {};
    std::string Diagnostic {};
    bool Succeeded = false;
};
enum class NotificationSeverity { Success, Warning };
struct NotificationRecord
{
    int Count = 0;
    std::string Text {};
    void Broadcast(NotificationSeverity, std::string, std::string Body) { ++Count; Text = std::move(Body); }
};
struct ControlCentreRecord
{
    NotificationRecord Stream {};
    NotificationRecord& AccessNotificationStream() { return Stream; }
};
struct SceneLoaderRecord
{
    std::unique_ptr<LoadedProjectScene> Next {};
    std::unique_ptr<LoadedProjectScene> TakeFinished() { return std::move(Next); }
};
class EditorLifecycle
{
public:
    void HarvestLoadedScene();
    void OpenProjectSpaceSession(const std::string&, uint32_t, uint32_t, uint32_t) { ++OpenCount; }
    SceneLoaderRecord SceneLoader {};
    ControlCentreRecord ControlCentre {};
    std::unique_ptr<LoadedProjectScene> PreparedScene {};
    int OpenCount = 0;
};
'''

HarvestTail = r'''
int main()
{
    EditorLifecycle Editor {};
    Editor.SceneLoader.Next = std::make_unique<LoadedProjectScene>();
    Editor.SceneLoader.Next->Diagnostic = "missing file";
    Editor.HarvestLoadedScene();
    std::printf("failed load: sessions opened on the main thread %d, reports %d, reason '%s'\n", Editor.OpenCount, Editor.ControlCentre.Stream.Count, Editor.ControlCentre.Stream.Text.c_str());
    const bool FailureHandled = Editor.OpenCount == 0 && Editor.ControlCentre.Stream.Count == 1 && Editor.ControlCentre.Stream.Text == "missing file" && Editor.PreparedScene == nullptr;
    Editor.SceneLoader.Next = std::make_unique<LoadedProjectScene>();
    Editor.SceneLoader.Next->Succeeded = true;
    Editor.OpenCount = 0;
    Editor.HarvestLoadedScene();
    std::printf("finished load: sessions opened %d\n", Editor.OpenCount);
    return (FailureHandled && Editor.OpenCount == 1) ? 0 : 1;
}
'''

StreamHead = r'''
#include "Engine/SpatialAcceleration/GeometryStreamSchedule.h"
#include <cmath>
#include <cstdio>
#include <cstring>
#include <span>
#include <vector>
using namespace Frontier;
using DeviceBytes = std::vector<uint8_t>;
struct StreamedCopy
{
    DeviceBytes* Target = nullptr;
    uint64_t TargetOffset = 0ull;
    const uint8_t* Source = nullptr;
    uint64_t ByteCount = 0ull;
};
int RefusedWrite = -1, WriteCount = 0;
bool WriteDeviceBuffer(DeviceBytes& Target, uint64_t Offset, const uint8_t* Source, uint64_t Size)
{
    if (WriteCount++ == RefusedWrite)
    {
        return false;
    }
    std::memcpy(Target.data() + Offset, Source, static_cast<std::size_t>(Size));
    return true;
}
bool RunStream()
{
    std::vector<SpatialAcceleration::GeometrySection> Sections {};
    std::vector<DeviceBytes> Sources {}, Targets {};
    for (uint32_t Object = 0u; Object < 4u; ++Object)
    {
        for (uint32_t Level = 0u; Level < 3u; ++Level)
        {
            const uint64_t Size = 40000ull + 90000ull * Level + 1000ull * Object;
            Sections.push_back({ Object, Level, 0ull, static_cast<double>(Size) * 1.0e-6, 0.1 / (1.0 + Level) });
            Sources.emplace_back(static_cast<std::size_t>(Size), static_cast<uint8_t>(17u + Sources.size()));
            Targets.emplace_back(static_cast<std::size_t>(Size), static_cast<uint8_t>(0u));
        }
    }
    std::vector<std::vector<StreamedCopy>> StreamCopies(Sections.size());
    for (std::size_t Index = 0u; Index < Sections.size(); ++Index)
    {
        const uint64_t Half = Sources[Index].size() / 2u;
        StreamCopies[Index].push_back({ &Targets[Index], 0ull, Sources[Index].data(), Half });
        StreamCopies[Index].push_back({ &Targets[Index], Half, Sources[Index].data() + Half, Sources[Index].size() - Half });
    }
    Configuration::HardwareAdaptiveLimits Limits {};
    Limits.UploadLimitPerTick = 0.25;
    Limits.ReadQueueDepth     = 64u;
    SpatialAcceleration::GeometryStreamSchedule StreamSchedule {};
    StreamSchedule.Initialize(Sections, Limits);
    for (const uint32_t Index : StreamSchedule.SelectReads())
    {
        StreamSchedule.NotifyReadFinished(Index);
    }
    for (int Tick = 0; Tick < 500 && !StreamSchedule.QueryDetailComplete(); ++Tick)
    {
'''

StreamTail = r'''
        (void)TickSize;
        for (std::size_t Index = 0u; Index < Sections.size(); ++Index)
        {
            if (StreamSchedule.QueryLocation(static_cast<uint32_t>(Index)) == SpatialAcceleration::SectionLocation::VideoMemory && Targets[Index] != Sources[Index])
            {
                std::printf("refused write %d: section %zu is shown but its bytes are missing\n", RefusedWrite, Index);
                return false;
            }
        }
    }
    return StreamSchedule.QueryDetailComplete();
}
int main()
{
    int Failures = 0;
    for (RefusedWrite = 0; RefusedWrite < 24; ++RefusedWrite)
    {
        WriteCount = 0;
        Failures += RunStream() ? 0 : 1;
    }
    std::printf("%d of 24 refused writes lost geometry\n", Failures);
    return (Failures == 0) ? 0 : 1;
}
'''

RayHead = r'''
#include <cstdio>
bool Capable = true, Allowed = true;
int  EntryPoint = 0;
int* vkCreateAccelerationStructureKHR           = &EntryPoint;
int* vkDestroyAccelerationStructureKHR          = &EntryPoint;
int* vkGetAccelerationStructureBuildSizesKHR    = &EntryPoint;
int* vkCmdBuildAccelerationStructuresKHR        = &EntryPoint;
int* vkGetAccelerationStructureDeviceAddressKHR = &EntryPoint;
namespace GeometricRaster { struct VulkanInterchange { bool Ready() const { return true; } }; }
namespace Configuration
{
struct LimitRecord { bool HardwareRayTracingEnabled = false; };
struct HostHardwareProfile
{
    bool TrueHardwareRayQuery = false;
    LimitRecord Limits {};
    static HostHardwareProfile Detect(GeometricRaster::VulkanInterchange*) { return { Capable, { Allowed } }; }
};
}
class WorldHardwareRtAccelerator
{
public:
    bool Initialize(GeometricRaster::VulkanInterchange& Device) noexcept;
    void Teardown() noexcept {}
    GeometricRaster::VulkanInterchange* BoundDevice = nullptr;
    bool EnabledForTrueRtx = false;
};
'''

RayTail = r'''
int main()
{
    GeometricRaster::VulkanInterchange Device {};
    WorldHardwareRtAccelerator Accelerator {};
    const bool Enabled = Accelerator.Initialize(Device);
    Allowed = false;
    const bool Refused = !Accelerator.Initialize(Device);
    std::printf("limit on: %s, limit off: %s\n", Enabled ? "used" : "not used", Refused ? "not used" : "still used");
    return (Enabled && Refused) ? 0 : 1;
}
'''


def Cut(Tree, Name, First, Last):
    Text = (Tree / Name).read_text(encoding='utf-8')
    Start = Text.index(First)
    return Text[Start:Text.index(Last, Start)]


def FindPackage(Name, Work):
    Entry = next(Item for Item in json.loads((Root / 'Automation/Dependencies.json').read_text(encoding='utf-8'))['packages'] if Item['name'] == Name)
    Present = Root / 'ExternalPackages' / Name
    if (Present / Entry['witness']).exists():
        return Present
    Data = urllib.request.urlopen(Entry['url']).read()
    if hashlib.sha256(Data).hexdigest() != Entry['sha256']:
        raise RuntimeError('wrong checksum for ' + Name)
    Target = Work / 'packages' / Name
    Target.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(Data), mode='r:gz') as Archive:
        for Member in Archive.getmembers():
            Relative = Member.name.partition('/')[2]
            if Member.isfile() and Relative and '..' not in Relative.split('/'):
                (Target / Relative).parent.mkdir(parents=True, exist_ok=True)
                (Target / Relative).write_bytes(Archive.extractfile(Member).read())
    return Target


def Execute(Command, Extra=None):
    Done = subprocess.run([str(Part) for Part in Command], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace', env={**os.environ, **(Extra or {})})
    return Done.returncode, Done.stdout


def Build(Sources, Program, Includes):
    Command = [Compiler, '-std=c++20', '-O2', '-pthread', '-DVK_NO_PROTOTYPES'] + ['-I' + str(Path_) for Path_ in Includes] + Sources + ['-o', Program]
    Code, Text = Execute(Command + ([] if os.name == 'nt' else ['-ldl']))
    if Code != 0:
        raise RuntimeError('compiler error:\n' + Text[-4000:])


def BuildCut(Tree, Work, Label, Name, Source):
    File = Work / '{0}-{1}.cpp'.format(Name, Label)
    File.write_text(Source, encoding='utf-8')
    Program = Work / '{0}-{1}.exe'.format(Name, Label)
    Build([File], Program, [Tree])
    return Program


def BuildAll(Tree, Work, Label, Packages):
    Harvest = Cut(Tree, 'Engine/Lifecycle/EditorLifecycle.cpp', 'void EditorLifecycle::HarvestLoadedScene()', '\n}\n') + '\n}\n'
    Stream = Cut(Tree, 'Engine/GeometricRaster/GlobalIllumination/VulkanWorldRenderSequence.cpp', '    uint64_t TickSize = 0ull; // [B]', '    StreamReading.CopiedSize += TickSize;')
    Ray = Cut(Tree, 'Engine/SpatialAcceleration/WorldHardwareRtAccelerator.cpp', 'bool WorldHardwareRtAccelerator::Initialize(', '\n}\n') + '\n}\n'
    Upload = Work / 'Upload-{0}.exe'.format(Label)
    Build([Here / 'UploadQueueCheck.cpp', Tree / 'Engine/GeometricRaster/VulkanInterchange.cpp', Tree / 'Engine/GeometricRaster/Compute/DeviceUploadSequence.cpp', Tree / 'Engine/Configuration/HostHardwareProfile.cpp'],
          Upload, [Tree, Packages[0], Packages[1] / 'include'])
    return {
        'Harvest': BuildCut(Tree, Work, Label, 'Harvest', HarvestHead + Harvest + HarvestTail),
        'Stream': BuildCut(Tree, Work, Label, 'Stream', StreamHead + Stream + StreamTail),
        'Ray': BuildCut(Tree, Work, Label, 'Ray', RayHead + Ray + RayTail),
        'Upload': Upload,
    }


def Main():
    # Item, text, program, arguments, environment, whether the old commit has to fail
    Checks = [
        ('2', 'A failed background load is reported and not repeated', 'Harvest', [], {}, True),
        ('5', 'Copies use the separate transfer queue', 'Upload', ['queue'], {}, True),
        ('5', 'Copies work on the main queue alone', 'Upload', ['bytes'], {'FRONTIER_TRANSFER_QUEUE': '0'}, False),
        ('5', 'Every byte arrives with the default queue', 'Upload', ['bytes'], {}, False),
        ('7', 'A refused submission loses no upload', 'Upload', ['refusal'], {}, True),
        ('7', 'A refused section stays hidden and is copied again', 'Stream', [], {}, True),
        ('11', 'HardwareRayTracingEnabled switches hardware rays off', 'Ray', [], {}, True),
    ]
    Lines, Failed = [], 0
    with tempfile.TemporaryDirectory() as Folder:
        Work = Path(Folder)
        OldTree = Work / 'Baseline'
        subprocess.run(['git', '-C', str(Root), 'worktree', 'add', '--detach', str(OldTree), Baseline], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            Packages = [FindPackage('volk', Work), FindPackage('vulkan-headers', Work)]
            Old = BuildAll(OldTree, Work, 'before', Packages)
            New = BuildAll(Root, Work, 'after', Packages)
            for Item, Text, Name, Arguments, Extra, MustFail in Checks:
                Before, BeforeText = Execute([Old[Name]] + Arguments + ([str(Root)] if Name == 'Upload' else []), Extra)
                After, AfterText = Execute([New[Name]] + Arguments + ([str(Root)] if Name == 'Upload' else []), Extra)
                print('== item {0}: {1}\n-- 13b09e1\n{2}-- this checkout\n{3}'.format(Item, Text, BeforeText, AfterText))
                if After == 3:
                    Lines.append(('NOT PROVEN', Item, Text + ' (needs a real GPU with a separate family)'))
                elif After != 0:
                    Lines.append(('FAIL', Item, Text))
                    Failed += 1
                elif MustFail and Before == 0:
                    Lines.append(('FAIL', Item, Text + ' (the test does not fail on 13b09e1)'))
                    Failed += 1
                else:
                    Lines.append(('PASS', Item, Text))
        finally:
            subprocess.run(['git', '-C', str(Root), 'worktree', 'remove', '--force', str(OldTree)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print('\nRESULT')
    for State, Item, Text in Lines:
        print('{0:<11} item {1:<3} {2}'.format(State, Item, Text))
    for Item, Text, Reason in NotCovered:
        print('{0:<11} item {1:<3} {2}: {3}'.format('NOT COVERED', Item, Text, Reason))
    return 1 if Failed else 0


if __name__ == '__main__':
    sys.exit(Main())
