# ADR-048: Consent-gated public analytics

- Status: Proposed; disabled by default
- Date: 30 November 2026
- Scope: Public informational pages only

## Context
The requested GA4 and Google Tag Manager identifiers differ from the legacy container embedded in the global HTML shell. The published cookie notice says analytics and tracking are not used. Operational records and staff activity are subject to City privacy controls.

## Decision
Remove the unconditional legacy tag. Prepare a loader for the requested GTM container and GA4 identifiers, but require both deployment flags `VITE_ANALYTICS_ENABLED=true` and `VITE_ANALYTICS_NOTICE_APPROVED=true`, followed by a visitor's explicit opt-in. Defaults are false. Mount the loader only on public pages, never within the signed-in workspace. Do not send query strings, account identifiers, search terms, Manual comments, EOC records or operational data. Advertising storage and ad personalisation remain denied.

The City Legal Office and Data Protection Officer must approve the revised notice and configuration before enabling either flag. Visitors can decline and later change their choice through the public footer.

## Consequences
- Production remains analytics-free until approval and visitor consent.
- The GTM container must be configured for public-page events only and reviewed before activation.
- Activation requires a policy review and deployment change; it is not a code-only switch.
