/*============================================================================================================================================
                                                           REGIONMANIFESTTOML.H
============================================================================================================================================*/
// 🧩 Native TOML serializer & parser for single-world multi-region manifests (zero third-party dependency inside Engine/WorldPartition/)

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/WorldPartition/WorldPartitionDivision.h"

#include <string>
#include <string_view>

namespace Frontier::WorldPartition
{

//------------------------------------------------------------------------------------------------------------------------
//                                                  FUNCTION PROTOTYPES
//------------------------------------------------------------------------------------------------------------------------

// Encodes all live regions inside one WorldPartitionDivision into canonical TOML text
[[nodiscard]] std::string EncodeWorldManifestToml(const WorldPartitionDivision& Division);

// Parses canonical TOML world manifest text back into a WorldPartitionDivision with exact tokens, seeds & sparse edits
[[nodiscard]] bool        DecodeWorldManifestToml(
    std::string_view        TomlText,
    WorldPartitionDivision& OutDivision,
    std::string&            OutDiagnostic);

} // namespace Frontier::WorldPartition
