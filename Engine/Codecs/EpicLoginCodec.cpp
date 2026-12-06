/*============================================================================================================================================
                                                          EPICLOGINCODEC.CPP
============================================================================================================================================*/
// 🧩 Flat key-value Epic sign-in document decoding with placeholder refusal and zero secret diagnostics

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/Codecs/EpicLoginCodec.h"

#include <algorithm>
#include <cctype>
#include <fstream>
#include <sstream>

namespace Frontier::Codecs
{
namespace
{

std::string_view TrimView(std::string_view Text) noexcept
{
    while (!Text.empty() && (Text.front() == ' ' || Text.front() == '\t' || Text.front() == '\r'))
        Text.remove_prefix(1u);
    while (!Text.empty() && (Text.back() == ' ' || Text.back() == '\t' || Text.back() == '\r'))
        Text.remove_suffix(1u);
    return Text;
}

std::string_view UnquoteView(std::string_view Text) noexcept
{
    if (Text.size() >= 2u)
    {
        const char First = Text.front();
        const char Last = Text.back();
        if ((First == '"' && Last == '"') || (First == '\'' && Last == '\''))
            return Text.substr(1u, Text.size() - 2u);
    }
    return Text;
}

bool EqualsIgnoringCase(std::string_view Left, std::string_view Right) noexcept
{
    if (Left.size() != Right.size())
        return false;
    for (std::size_t Index = 0u; Index < Left.size(); ++Index)
    {
        if (std::tolower(static_cast<unsigned char>(Left[Index])) != std::tolower(static_cast<unsigned char>(Right[Index])))
            return false;
    }
    return true;
}

NetworkingSpace::EpicLoginMethod ResolveLoginMethod(std::string_view Text) noexcept
{
    if (EqualsIgnoringCase(Text, "account_portal") || EqualsIgnoringCase(Text, "portal"))
        return NetworkingSpace::EpicLoginMethod::AccountPortalAlways;
    if (EqualsIgnoringCase(Text, "developer"))
        return NetworkingSpace::EpicLoginMethod::DeveloperCredential;
    return NetworkingSpace::EpicLoginMethod::AutomaticSavedProfile;
}

} // namespace

//------------------------------------------------------------------------------------------------------------------------
//                                               PLACEHOLDER REFUSAL
//------------------------------------------------------------------------------------------------------------------------

bool VerifyPlaceholderSecretRefused(std::string_view CandidateSecret) noexcept
{
    if (CandidateSecret.empty() || CandidateSecret.size() > 64u)
        return CandidateSecret.empty();
    // 🔴 Angle-bracket templates, obvious filler words, and whitespace are never real client secrets
    if (CandidateSecret.front() == '<' || CandidateSecret.find(' ') != std::string_view::npos)
        return false;
    for (std::string_view Placeholder : {"changeme", "your_client_secret", "placeholder", "todo", "xxxx"})
    {
        if (CandidateSecret.size() == Placeholder.size() &&
            std::equal(Placeholder.begin(), Placeholder.end(), CandidateSecret.begin(),
                       [](char Left, char Right)
                       { return std::tolower(static_cast<unsigned char>(Left)) == std::tolower(static_cast<unsigned char>(Right)); }))
            return false;
    }
    return true;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                  DOCUMENT DECODING
//------------------------------------------------------------------------------------------------------------------------

EpicLoginDocumentOutcome DecodeEpicLoginDocument(std::string_view DocumentText)
{
    EpicLoginDocumentOutcome Outcome{};
    NetworkingSpace::EpicSessionCredentials& Credentials = Outcome.Credentials;
    bool ProductFound = false;
    bool SandboxFound = false;
    bool DeploymentFound = false;
    bool ClientFound = false;

    std::size_t Cursor = 0u;
    while (Cursor <= DocumentText.size())
    {
        const std::size_t LineEnd = DocumentText.find('\n', Cursor);
        const std::string_view Line = DocumentText.substr(
            Cursor, LineEnd == std::string_view::npos ? std::string_view::npos : LineEnd - Cursor);
        Cursor = LineEnd == std::string_view::npos ? DocumentText.size() + 1u : LineEnd + 1u;

        std::string_view Body = TrimView(Line);
        if (Body.empty() || Body.front() == '#' || Body.front() == ';' || Body.front() == '[')
            continue;
        const std::size_t Assign = Body.find('=');
        if (Assign == std::string_view::npos)
            continue;
        const std::string_view Key = TrimView(Body.substr(0u, Assign));
        const std::string_view RawValue = TrimView(Body.substr(Assign + 1u));
        const std::string_view Value = UnquoteView(RawValue);

        if (Key == "ProductId" || Key == "ProductIdentifier")
        {
            Credentials.ProductIdentifier.assign(Value);
            ProductFound = !Value.empty();
        }
        else if (Key == "SandboxId" || Key == "SandboxIdentifier")
        {
            Credentials.SandboxIdentifier.assign(Value);
            SandboxFound = !Value.empty();
        }
        else if (Key == "DeploymentId" || Key == "DeploymentIdentifier")
        {
            Credentials.DeploymentIdentifier.assign(Value);
            DeploymentFound = !Value.empty();
        }
        else if (Key == "ClientId" || Key == "ClientIdentifier")
        {
            Credentials.ClientIdentifier.assign(Value);
            ClientFound = !Value.empty();
        }
        else if (Key == "ClientSecret")
        {
            if (VerifyPlaceholderSecretRefused(Value))
                Credentials.ClientSecret.assign(Value);
            else
            {
                // 📝 The diagnostic names the key only; the refused text never enters a string
                Outcome.SecretAccepted = false;
                Outcome.DiagnosticNote = "client_secret_refused_placeholder_or_bounds";
            }
        }
        else if (Key == "EncryptionKey" || Key == "EncryptionHexKey")
            Credentials.EncryptionHexKey.assign(Value);
        else if (Key == "LoginMethod")
            Credentials.LoginMethod = ResolveLoginMethod(Value);
        else if (Key == "Overlay")
            Credentials.EnableEpicOverlay = !(Value == "0" || EqualsIgnoringCase(Value, "false") || EqualsIgnoringCase(Value, "no"));
        else if (Key == "DeveloperHost")
            Credentials.DeveloperHost.assign(Value);
        else if (Key == "DeveloperName")
            Credentials.DeveloperName.assign(Value);
    }

    if (!ProductFound)
        Outcome.MissingKeys.emplace_back("ProductId");
    if (!SandboxFound)
        Outcome.MissingKeys.emplace_back("SandboxId");
    if (!DeploymentFound)
        Outcome.MissingKeys.emplace_back("DeploymentId");
    if (!ClientFound)
        Outcome.MissingKeys.emplace_back("ClientId");

    Outcome.DocumentAccepted = Outcome.MissingKeys.empty() && Credentials.ClientSecret.empty() == false;
    if (!Outcome.DocumentAccepted && Outcome.DiagnosticNote.empty())
        Outcome.DiagnosticNote = Outcome.MissingKeys.empty() ? "client_secret_missing" : "required_keys_missing";
    if (Outcome.SecretAccepted && Outcome.DocumentAccepted)
        Outcome.DiagnosticNote = "epic_login_document_accepted; secret_loaded_and_never_logged";
    return Outcome;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    FILE LOADING
//------------------------------------------------------------------------------------------------------------------------

EpicLoginDocumentOutcome LoadEpicLoginDocument(const std::filesystem::path& DocumentPath)
{
    std::error_code FileError{};
    if (DocumentPath.empty() || !std::filesystem::exists(DocumentPath, FileError))
    {
        EpicLoginDocumentOutcome Missing{};
        Missing.DiagnosticNote = "epic_login_document_absent";
        Missing.MissingKeys.emplace_back("document");
        return Missing;
    }
    std::ifstream Stream(DocumentPath, std::ios::binary);
    if (!Stream)
    {
        EpicLoginDocumentOutcome Unreadable{};
        Unreadable.DiagnosticNote = "epic_login_document_unreadable";
        return Unreadable;
    }
    std::ostringstream Buffer;
    Buffer << Stream.rdbuf();
    return DecodeEpicLoginDocument(Buffer.str());
}

//------------------------------------------------------------------------------------------------------------------------
//                                                    PATH RESOLUTION
//------------------------------------------------------------------------------------------------------------------------

std::filesystem::path ResolveDefaultEpicLoginDocumentPath(const std::filesystem::path& RepositoryRootPath)
{
    // 📝 The only accepted location: Git-ignored via the `**/*.secrets.toml` rule in .gitignore
    return RepositoryRootPath / "Configuration" / "EpicLogin.secrets.toml";
}

} // namespace Frontier::Codecs
