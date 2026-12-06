/*============================================================================================================================================
                                                          EPICLOGINCODEC.H
============================================================================================================================================*/
// 🧩 Local Epic sign-in document codec: reads the Git-ignored identity file and produces sanitized runtime credentials

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/NetworkingSpace/Transports/EpicOnlineTransport.h"

#include <cstdint>
#include <filesystem>
#include <string>
#include <string_view>
#include <vector>

namespace Frontier::Codecs
{

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct EpicLoginDocumentOutcome
{
    bool                          DocumentAccepted       = false; // [-] - The file existed and every required key parsed
    bool                          SecretAccepted         = true;  // [-] - False when a placeholder or over-long secret was refused
    NetworkingSpace::EpicSessionCredentials Credentials   {};     // [-] - Sanitized runtime credentials (secret scrubbed later)
    std::vector<std::string>      MissingKeys            {};     // [-] - Keys that were absent from the document
    std::string                   DiagnosticNote         {};     // [-] - Redacted operator note; never carries secret text
};

// 📝 Accepted keys (flat `Key = "Value"` lines, optional leading `[Table]` headers are ignored):
//    ProductId, SandboxId, DeploymentId, ClientId, ClientSecret, EncryptionKey,
//    LoginMethod (saved_profile | account_portal | developer), Overlay (0|1),
//    DeveloperHost, DeveloperName
[[nodiscard]] EpicLoginDocumentOutcome DecodeEpicLoginDocument(std::string_view DocumentText);

[[nodiscard]] EpicLoginDocumentOutcome LoadEpicLoginDocument(const std::filesystem::path& DocumentPath);

[[nodiscard]] std::filesystem::path ResolveDefaultEpicLoginDocumentPath(const std::filesystem::path& RepositoryRootPath);

// 🔴 Placeholder values are refused so a template copy can never be mistaken for a real deployment
[[nodiscard]] bool VerifyPlaceholderSecretRefused(std::string_view CandidateSecret) noexcept;

} // namespace Frontier::Codecs
