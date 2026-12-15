# Import existing fiction and references

## Import with a local Agent

The [MCP walkthrough](/en/guides/local-agent-mcp) explains authorization, native file selection, chapter/duplicate review and candidate adoption. Original-to-novel, adaptation creation and full-backup restoration use their own entries. After an interruption, query the original operation before retrying; inspect the restored work’s first/last chapters. The unmerged whole-source import proposals mentioned in dated records remain separate development.

## Current mainline handling of large text

Plain-text imports are no longer rejected by the old 5 MiB, 512 MiB or five-million-character software quotas, or by an assumed 4k unknown-model window. Bounded file reads retain the complete source. Automatic planning no longer forces splitting solely from capacity metadata; explicit manual chunking remains available. Actual device memory, storage and model-service limits can still cause failure.

Inspect the original file's beginning/end, source range and run error before resuming or adjusting input. Cancelling preparation makes no model call; completed steps are not resent on recovery. Old runs retain their frozen ranges and unknown outcomes are not automatically resent. Dated sections retain historical behavior. Unmerged whole-source candidate preparation is tracked in [development status](/en/updates/development-status), separately from the current import entry.

## Choose between two import routes first

### Bring in your own prose without AI extraction

1. Open **Longform → Document import**, choose a file or paste text and wait for local extraction. Check the beginning/end, headings and chapter split. A beginning-only preview does not mean the original was truncated.
2. Choose “Import original prose as a new longform work,” review chapter and character counts, then confirm. This route does not invoke AI to extract settings or invent chapters at arbitrary character intervals.
3. To extend an existing longform work, check its identity and possible duplicates before confirming “Append new volumes and prose.” Existing content remains; manually repeating import can create copies.
4. Open the result from the longform library, check first/last chapters and paragraph whitespace, export a full backup and retain the source file separately.

### Extract characters/settings or analyze a reference with AI

1. Complete text extraction and range checks, configure a working model, then select the appropriate analysis purpose.
2. Review automatic or manual chunking and track per-block progress. Do not start parallel parses of the same book.
3. In candidate review, inspect character identity, chapter ownership, encyclopedia categories and matching names, then explicitly confirm your selection. Inferences are not automatically settings for your work.
4. Distinguish unprocessed blocks, known failures and unknown outcomes. Resume the original run through allowed actions. Originals remain in their sessions and are not included in backup JSON; download them separately.

Inspect scanned PDFs, complex tables and multi-column extraction manually. Repeated model calls do not substitute for OCR when usable text is absent.


## Confirming and recovering import parsing

Document parsing first creates a recoverable candidate. Review its target work, original file and content before adopting it. Reloading/opening failed tasks restores the original attempt rather than automatically making another paid send. Replaced files or changed sources require another check. Reference parsing does not automatically merge existing characters; source reference text remains private and local. See [reference analysis](/en/features/longform/references), based on [#307](https://github.com/yuanbw2025/storyforge/pull/307) and [#386](https://github.com/yuanbw2025/storyforge/pull/386).


Choose the entry by the material's purpose. Restoring a backup and asking AI to analyze a novel are different operations.

| Material and goal | Entry | Model calls? |
| --- | --- | --- |
| Restore a StoryForge project | JSON import in data backup/recovery | Data import itself needs no AI |
| Turn existing prose into longform material | Longform → Document import | Analysis and extraction may call AI |
| Study a reference work | Longform workbench → Project references and analysis | AI analysis calls a model |
| Adapt fiction into screenplay, comic, or motion-comic materials | Source entry in that product | Later adaptation generation calls models |

## Before import

Save a complete backup of the current project. Confirm the target work and world, and check for private data, API keys, or material you lack rights to use.

Accepted document formats are shown by the current file picker. Screenplay sources accept TXT, Markdown, DOCX, and PDF. A scanned PDF is not necessarily a text file from which prose can be extracted.

## During import

Inspect extracted text, chapter splitting, and source scope before starting AI steps. Long materials may be analyzed in stages; do not launch concurrent imports merely because one takes time.

Inspect progress, candidates, and reports. Before merging, check same-name characters, duplicate chapters, and ownership; similar names do not necessarily identify the same character.

## After import

Check opening/ending prose, chapter order, key characters, and generated structured material. AI-extracted facts may be wrong; read their evidence before confirming.

For adaptation, preserve source provenance. Do not modify source records merely to pass completion checks.

## Older backups

Import validates backup versions and does not accept arbitrary old formats. Preserve the original backup and runtime environment; read [upgrade and compatibility](/en/updates/compatibility). Do not manually change JSON version numbers to bypass validation.

## When some analysis chunks fail

Retry failed chunks (重试失败块) retries failures and continues unprocessed chunks without writing successful chunks again. Explicit recovery renews the bounded attempt allowance for failed chunks that exhausted it.

Only a clearly retryable HTTP 503 busy-service response is retried automatically, with at most three attempts per chunk. Incomplete JSON, authorization problems, and unknown outcomes stop processing and preserve the failure state. Check model logs and configuration before choosing a manual retry. Partial extraction is not complete success.

## November 29: Large files, tables and original chapters

TXT/MD document import now accepts up to 512 MiB using bounded local indexing and an opening preview. Automatic chunking checks the current connection's complete request capacity; manual chunking remains explicit. Cancelling preparation starts no paid request. Replacing a file or pasting new text prevents late extraction from overwriting new input. Recovery verifies the same original, ranges and digest without replanning or resending unknown tasks (#721/#724/#737).

Macro-free XLSX follows the existing review flow, retaining sheets, cell coordinates, hidden state, merged cells, formula source/cached values, date base and number-format references. Formulas/external links do not execute. Corrupt, encrypted, missing-cache or invalid-relation files are rejected as a whole. Word offers read-only heading/paragraph/table structure comparison. PDF cancellation releases tasks without returning partial text; columns, reading order, images and complex layout still require review. This does not add OCR (#777/#800/#801).

Choose Import original prose as a new longform work on the document page and confirm chapter/character counts to write chapters without AI setting extraction. In an existing independent longform work, Append new volume and prose retains old chapters/settings. Repeated manual imports create copies. Unheaded prose is not split into invented chapters by a fixed character count; original whitespace-only line characters are retained (#802/#846/#848).

Use Download original file in the report. Closing a completed report or starting again only releases decoded caches. Originals remain with the session until explicit session/workspace cleanup. JSON backups exclude these original-file copies: keep source files separately. Failed downloads retain the original; inspect the error rather than reimporting over it (#854).


## November 27 follow-up: check duplicate project references

Before confirming Import project reference, a hint checks the current work for a matching original-file fingerprint or reference name. Inspect existing materials, then continue importing or cancel. The hint does not automatically merge, delete or overwrite, and detection alone does not call a model. After changing the file or target work, a late old preview cannot open the confirmation window.

If existing references cannot be read, the hint may be absent while confirmation remains available; no hint is not proof of no duplicate. This adds only within-work reference checks, not OCR, XLSX or original files carried in portable backups. Based on #689. See [model configuration](/en/getting-started/model-config) for complete materials and unknown service capacity.


## November 25: text layers, CSV grids and same-name hints

Check extraction status after upload. If no copyable text is found, retain the original and unfinished session without chunking/model parsing; provide copyable text or enter it manually. This adds neither automatic OCR nor XLSX support. CSV provides a read-only row/column summary and first-ten-row preview using comma/quote/newline structure. Ragged rows/quote errors are reported without rewriting cells. Based on #617/#619/#624.

Pre-start confirmation can flag existing chapter titles; character names are checked in chunk review after candidates exist. Codex candidates match within the same category/world group. Select a target group in multiworld work; unresolved targets are not guessed. Hints support review; existing confirm/cancel/dedup/write rules remain without silent overwrite/deletion. Based on #628/#633/#637/#644/#648.

Parsing input follows evidenced connection capacity and full-request admission. The old 100k reference remains for unknown capacity rather than a universal ceiling. Requests exceeding real capacity may still reject before dispatch while retaining originals/frozen ranges. Based on #625/#629.

## November 23: full-source entry extraction

Longform setting-to-entry extraction uses recoverable V2 runs: send complete source first, splitting frozen paragraph units only on actual capacity/incomplete-output evidence. A root aggregates only genuinely dispatched, verifiable sources. Field conflicts, cross-run or forged sources block progress; established Canon is not automatically overwritten.

Candidates, author edits and raw responses share one evidence chain. Reload recovery of paid responses does not resend. New tasks and unsent legacy-template requests are checked separately; old unknown requests are not resent and originals remain unchanged. Resolve cross-page task exclusion before explicitly abandoning/restarting. Based on #567.

Shared candidate paths retain valid long fragments, assumptions, references and review issues without old count caps losing tails. Identity/reference/blocking/adoption checks remain. Independent product limits are not universally removed. Based on #565/#573.

## November 21: complete-request preflight

Document parsing checks the rendered prompt, category catalog, prior context and provider options against capacity, not only source length. Rejection retains original text and frozen recovery ranges. New range-planning/workspace-backup-root/import-review pure contracts are foundations without a production import writer, not a new World-only import entry. Based on #538/#562.

## November 19: original chapters and extraction recovery

New original-work imports detect chapter headings line by line and retain prefaces and original character ranges. Without headings, continuous chunks remain the fallback; existing works are not rewritten. TXT/MD files remain limited to 5 MiB and originals to 5,000,000 UTF-16 characters. Successful extraction/chapter detection does not prove complete model analysis. Based on #479.

Structured extraction resolves the actual task route before binding that model's typed parameters, capacity and request. Explicit rejection stops; disconnected or unknown outcomes remain available for review without automatic resend. HTML-to-text extraction no longer loads image/video resources from temporary markup. This is not a complete Markdown editor. Based on #503/#496.
