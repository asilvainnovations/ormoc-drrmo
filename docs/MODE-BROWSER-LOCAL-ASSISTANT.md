# MODE Browser-Local Intelligent Assistant

## Architecture
The assistant maintains a dedicated IndexedDB index in the browser. Retrieval is deterministic lexical matching over text stored locally. No model API, inference endpoint, edge function, or assistant application server is used.

## Available sources
- Manual versions copied into the app's local IndexedDB via Sources > Refresh Manual index.
- User-selected local PDF, TXT, Markdown, CSV and HTML files imported via Sources.
- The existing Manual/protocol/form/vault catalogue is used only for navigation suggestions, never as evidence of document contents.

## Evidence and answer policy
- A document passage must be retrieved before the assistant can return an evidence-backed result.
- Excerpts display document name, locator/version and status, with a link to the source document where available.
- When no text evidence is retrieved, the response is NO MATCH FOUND. Catalogue suggestions are explicitly labelled as navigation only.
- Users must confirm approval status, issue date and currentness before operational use.

## Offline and privacy boundaries
Imported files and extracted text are held in the current browser profile's IndexedDB and are not uploaded or synchronised by this feature. The existing MODE app authentication and data-sync behaviour is unchanged. The index does not provide access to documents that the signed-in user cannot already access within the app.

## PDF and maintenance
PDF text extraction uses PDF.js in the browser. Scanned/image-only PDFs are not OCRed; supply a searchable PDF or text export. Refresh the Manual index after controlled content updates. Imported sources can be cleared independently.

## Known limitations
- Retrieval is deterministic keyword/lexical ranking, not semantic embedding search or generative summarisation.
- Word/Excel/PowerPoint imports are not supported directly; export to PDF or text first.
- Private vault storage objects are not downloaded automatically; import an authorised local copy.
- Indexed documents are specific to one browser profile and device.
