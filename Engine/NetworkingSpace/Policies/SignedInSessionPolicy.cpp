/*============================================================================================================================================
                                                        SIGNEDINSESSIONPOLICY.CPP
============================================================================================================================================*/
// 🧩 Pure signed-in session readiness evaluation with one explicit next-step directive per readiness outcome

//------------------------------------------------------------------------------------------------------------------------
//                                                        INCLUDES
//------------------------------------------------------------------------------------------------------------------------

#include "Engine/NetworkingSpace/Policies/SignedInSessionPolicy.h"

namespace Frontier::NetworkingSpace
{

//------------------------------------------------------------------------------------------------------------------------
//                                                    READINESS EVALUATION
//------------------------------------------------------------------------------------------------------------------------

SignedInSessionReading EvaluateSignedInSession(const SignedInSessionInputs& Inputs) noexcept
{
    SignedInSessionReading Reading{};
    if (!Inputs.PlatformCompiled)
    {
        Reading.Readiness = SignedInSessionReadiness::PlatformNotCompiled;
        Reading.NextStepDirective = "rebuild_with_eos_sdk_enabled";
        return Reading;
    }
    if (!Inputs.CredentialsAccepted)
    {
        Reading.Readiness = SignedInSessionReadiness::CredentialsMissing;
        Reading.NextStepDirective = "supply_product_sandbox_deployment_and_client_credentials";
        return Reading;
    }
    if (Inputs.SignInRefused)
    {
        Reading.Readiness = SignedInSessionReadiness::SignInRefused;
        Reading.SignInControlVisible = true;
        Reading.NextStepDirective = "retry_sign_in_only_after_player_input";
        return Reading;
    }
    if (Inputs.ConsentPending)
    {
        Reading.Readiness = SignedInSessionReadiness::ConsentRequired;
        Reading.ConsentPromptVisible = true;
        Reading.NextStepDirective = "ask_player_to_create_or_decline_product_user";
        return Reading;
    }
    if (Inputs.SignInInFlight)
    {
        Reading.Readiness = SignedInSessionReadiness::SignInInFlight;
        Reading.NextStepDirective = "wait_for_portal_or_saved_profile_completion";
        return Reading;
    }
    if (!Inputs.IdentityEstablished)
    {
        Reading.Readiness = SignedInSessionReadiness::SignInRequired;
        Reading.SignInControlVisible = true;
        Reading.NextStepDirective = "begin_saved_profile_or_portal_sign_in";
        return Reading;
    }
    if (!Inputs.ProductUserEstablished)
    {
        Reading.Readiness = SignedInSessionReadiness::ProductUserPending;
        Reading.NextStepDirective = "wait_for_connect_product_user_exchange";
        return Reading;
    }
    if (!Inputs.TransportLinkLive)
    {
        Reading.Readiness = SignedInSessionReadiness::TransportNotLinked;
        Reading.NextStepDirective = "open_epic_photon_or_socket_packet_channel";
        return Reading;
    }
    Reading.Readiness = SignedInSessionReadiness::SessionReady;
    Reading.NextStepDirective = "session_ready";
    return Reading;
}

//------------------------------------------------------------------------------------------------------------------------
//                                                       TITLES
//------------------------------------------------------------------------------------------------------------------------

std::string_view InspectSignedInSessionTitle(SignedInSessionReadiness Readiness) noexcept
{
    switch (Readiness)
    {
    case SignedInSessionReadiness::PlatformNotCompiled: return "identity_sdk_not_compiled";
    case SignedInSessionReadiness::CredentialsMissing:  return "identity_configuration_missing";
    case SignedInSessionReadiness::SignInRequired:      return "sign_in_required";
    case SignedInSessionReadiness::SignInInFlight:      return "sign_in_in_flight";
    case SignedInSessionReadiness::ConsentRequired:     return "product_user_consent_required";
    case SignedInSessionReadiness::SignInRefused:       return "sign_in_refused";
    case SignedInSessionReadiness::ProductUserPending:  return "product_user_exchange_pending";
    case SignedInSessionReadiness::TransportNotLinked:  return "transport_link_not_open";
    case SignedInSessionReadiness::SessionReady:        return "session_ready";
    }
    return "unknown";
}

} // namespace Frontier::NetworkingSpace
