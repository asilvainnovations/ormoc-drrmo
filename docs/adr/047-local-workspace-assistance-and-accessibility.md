# ADR-047: Browser-Local MODE Intelligent Assistant

- Status: Proposed
- Date: 30 November 2026
- Scope: Authenticated MODE workspace

## Context and Purpose
Staff need plain-language help. The assistant shall provide intelligent, natural-language access to organizational knowledge by searching and retrieving information exclusively from the locally available document vault, including but not limited to:


## Decision
Design and implement a browser-local MODE Intelligent Assistant that operates entirely within the local workspace and requires no external AI services.

Manual of Operations (Chapters 1-10)
Consolidated Manual of Operations
Standard Operating Procedures (SOPs)
Protocols and workflows
Forms and templates
Catalogues and inventories
User guides
Frequently Asked Questions (FAQ)
Policies and issuances
About and reference documents
National and international guidelines
Local government orders, memoranda, and administrative issuances
All other approved documents stored in the vault
Functional Requirements
Knowledge Retrieval
Search only within indexed local workspace documents.
Use deterministic document search as the primary retrieval mechanism.
Support natural-language questions and conversational interactions.
Generate answers strictly from retrieved content.
Cite the source document, section, chapter, or reference whenever possible.
Response Behavior

If relevant information is found, provide:

A concise answer.
Supporting explanation.
Source citation(s).
Suggested related documents when applicable.

If no matching information exists:

Return a clear "No Match Found" response.
Do not generate speculative or fabricated answers.
Refer the user to the appropriate responsible City Office, division, or unit for further assistance.

## Intelligence Layer
The intelligence layer shall:

Interpret natural-language queries.
Identify user intent.
Improve document discovery.
Summarize retrieved information.
Explain policies, procedures, and workflows in plain language.

The intelligence layer shall not replace deterministic search or invent information outside the approved knowledge base.

## Deliverables
1. Fully Local Architecture
No paid AI APIs shall be used.
No external application servers shall be required.
No edge functions shall be introduced.
No new operational-data transfers outside the browser or approved local workspace shall occur.
2. Governance and Maintenance
Guidance mappings, routing rules, office referrals, and document indexes shall be reviewed and updated whenever the workspace content changes.
Knowledge coverage shall remain aligned with the latest approved documents.
3. Search and Intelligence Separation
Deterministic document search remains the authoritative retrieval mechanism.
The intelligent assistant serves only as a natural-language interpretation, explanation, and navigation layer.
Retrieved answers must always remain traceable to source documents.

## Success Criteria

The solution is considered successful when users can:

Ask questions in natural language.
Receive accurate answers derived exclusively from local documents.
View the originating source documents or references.
Receive appropriate office referrals when no relevant information exists.
Use the system entirely offline or within the local browser environment without reliance on external AI services.

## Consequences
- No paid AI API, application server, edge function or new operational-data transfer is introduced.
- Guidance and route mappings need review when the workspace changes.
- Deterministic search remains the catalogue search; Intelligence adds natural-language help and explanations.
- No independent formal accessibility audit has been completed.
- Make the accessibility toolbar a compact, dismissible icon separate from the assistant. Provide direct access to existing text-size, contrast, plain-font and reduced-motion settings, language preferences (English, Filipino and Ormocanon) and in-app notification preferences. Language selection applies to selected interface chrome; controlled Manual text, legal citations and tooltips remain in English.
