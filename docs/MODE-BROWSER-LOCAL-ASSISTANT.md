# MODE Browser-Local Intelligent Assistant

## Architecture
The assistant maintains a dedicated IndexedDB index in the browser. Retrieval is deterministic lexical matching over text stored locally. No model API, inference endpoint, edge function, or assistant application server is used.

## Available sources
- Only the approved current Manual version (`current_version_id`) is copied into the assistant index via Sources > Refresh approved Manual index. Stale Manual entries are removed during refresh.
- User-selected local PDF, TXT, Markdown, CSV and HTML files imported via Sources.
- Manual, protocol/workflow and form catalogues may be used for navigation suggestions only; their metadata is never presented as document evidence. Vault metadata is not searched by the assistant.

## Evidence and answer policy
- A document passage must be retrieved before the assistant can return an evidence-backed result.
- Extractive summaries and excerpts display document name, chapter/area locator, nearest Markdown section heading when present, version and status, with a link to the source document where available.
- When no text evidence is retrieved, the response is NO MATCH FOUND. Catalogue suggestions, if any, are explicitly labelled as navigation only and never as evidence.
- User-imported files start as unverified and are excluded from search. A user can attest locally that a file is an approved, current copy; this is not an official approval workflow or cryptographic verification. Users must still confirm issuer, issue date, version and currentness before operational use.

## Offline and privacy boundaries
Imported files and extracted text are held in the current browser profile's IndexedDB and are not uploaded or synchronised by this feature. The existing MODE app authentication and data-sync behaviour is unchanged. The index does not provide access to documents that the signed-in user cannot already access within the app.

## PDF and maintenance
PDF text extraction uses PDF.js in the browser. Scanned/image-only PDFs are not OCRed; supply a searchable PDF or text export. Refresh the Manual index after controlled content updates. Imported sources can be cleared independently.

## Known limitations
- Retrieval is deterministic keyword/lexical ranking, not semantic embedding search or generative summarisation. The assistant produces a deterministic extractive summary by selecting up to three query-relevant sentences verbatim from the retrieved source, alongside the surrounding excerpt. It does not paraphrase policy or invent a summary.
- Word/Excel/PowerPoint imports are not supported directly; export to PDF or text first.
- Private vault storage objects are not downloaded automatically; import an authorised local copy.
- Indexed documents are specific to one browser profile and device. Local imports are not shared with other users or devices.
