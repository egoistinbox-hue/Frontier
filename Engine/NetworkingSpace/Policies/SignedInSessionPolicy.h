/*============================================================================================================================================
                                                         SIGNEDINSESSIONPOLICY.H
============================================================================================================================================*/
// 🧩 Signed-in session readiness evaluation: identity, product user, consent, and transport link gating

#pragma once

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include <cstdint>
#include <string>
#include <string_view>

namespace Frontier::NetworkingSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                      ENUMERATIONS
//------------------------------------------------------------------------------------------------------------------------

enum class SignedInSessionReadiness : uint8_t
{
    PlatformNotCompiled  = 0, // [-] - This build carries the no-SDK identity stub
    CredentialsMissing   = 1, // [-] - Product/sandbox/deployment configuration absent or rejected
    SignInRequired       = 2, // [-] - Credentials accepted; no Epic identity yet
    SignInInFlight       = 3, // [-] - Portal, saved-profile, or developer sign-in still completing
    ConsentRequired      = 4, // [-] - Epic sign-in done; explicit product-user creation decision pending
    SignInRefused        = 5, // [-] - Sign-in failed, cancelled, or timed out; no automatic retry
    ProductUserPending   = 6, // [-] - Identity accepted; product-user exchange still completing
    TransportNotLinked   = 7, // [-] - Identity established; no transport channel open or compiled
    SessionReady         = 8, // [-] - Identity, product user, and a transport link are all live
};

//------------------------------------------------------------------------------------------------------------------------
//                                                       STRUCTURES
//------------------------------------------------------------------------------------------------------------------------

struct SignedInSessionInputs
{
    bool PlatformCompiled      = false; // [-] - The EOS-backed transport translation unit is linked
    bool CredentialsAccepted   = false; // [-] - Product, sandbox, deployment and scopes passed validation
    bool SignInInFlight        = false; // [-] - An Auth or Connect operation is currently outstanding
    bool ConsentPending        = false; // [-] - Continuance token awaiting the explicit creation decision
    bool SignInRefused         = false; // [-] - Auth failed, cancelled, or exceeded the portal window
    bool IdentityEstablished   = false; // [-] - Epic account resolved and identity token copied
    bool ProductUserEstablished = false;// [-] - EOS Connect produced a valid product user
    bool TransportLinkLive     = false; // [-] - A packet channel is open and operational
};

struct SignedInSessionReading
{
    SignedInSessionReadiness Readiness           = SignedInSessionReadiness::SignInRequired; // [-] - Evaluated readiness
    bool                     SignInControlVisible = false;                                  // [-] - A sign-in control may open the portal
    bool                     ConsentPromptVisible = false;                                  // [-] - The creation decision must be shown
    std::string              NextStepDirective   {};                                        // [-] - One concrete next step for UI or operator
};

// 📝 Single pure rule: identical for SDK, stub, and headless builds, with no EOS header dependency
[[nodiscard]] SignedInSessionReading EvaluateSignedInSession(const SignedInSessionInputs& Inputs) noexcept;

[[nodiscard]] std::string_view InspectSignedInSessionTitle(SignedInSessionReadiness Readiness) noexcept;

} // namespace Frontier::NetworkingSpace
