<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="import-existing-fiction-and-references" class="project-doc-anchor" aria-hidden="true"></span><span id="import-existing-novels-and-reference-materials" class="project-doc-anchor" aria-hidden="true"></span>Import existing novels and reference materials {#导入已有小说与参考资料}

## <span id="import-with-a-local-agent" class="project-doc-anchor" aria-hidden="true"></span>Import with a local Agent {#让本地agent协助导入}

The [MCP walkthrough](/en/guides/local-agent-mcp) explains authorization, native file selection, chapter/duplicate review and candidate adoption. Original-to-novel, adaptation creation and full-backup restoration use their own entries. After an interruption, query the original operation before retrying; inspect the restored work’s first/last chapters. The unmerged whole-source import proposals mentioned in dated records remain separate development.

## <span id="processing-of-the-current-main-trunk-s-large-text" class="project-doc-anchor" aria-hidden="true"></span>Processing of the current main trunk's large text {#当前主干的大文本处理}

Plain text imports are no longer preemptively blocked by legacy 5 MiB, 512 MiB, or 5,000,000-character software quotas, nor are unknown model capacities defaulted to a 4k window. Full source is retained through bounded file reads. Automatic planning no longer forces splitting solely based on capacity metadata, though manual chunking can still be explicitly selected. Real limits from device memory, storage, and model services may still cause failures.

First verify the original's beginning and end, source range, and original run errors, then decide whether to restore or adjust the current input. Canceling preparation does not start the model call; successfully completed steps are not resubmitted upon restoration; old tasks continue verifying their own frozen scope, and unknown results are not automatically resubmitted. The dates below retain the behavior at that time; the new version's 'prepare the entire original as a candidate' and other unmerged development are in the [Development Log](/en/updates/development-status) and should not be mixed with the current import entry.

## <span id="choose-between-two-import-routes-first" class="project-doc-anchor" aria-hidden="true"></span><span id="two-import-workflows-choose-the-right-one-before-you-begin" class="project-doc-anchor" aria-hidden="true"></span>Two import workflows: choose the right one before you begin {#两条导入路线-先选对再操作}

### <span id="bring-in-your-own-prose-without-ai-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="i-just-want-to-add-my-own-manuscript-text" class="project-doc-anchor" aria-hidden="true"></span>I just want to add my own manuscript text {#只想把自己的正文放进来}

1. Go to “Long fiction → Document import,” select the original file or paste the original text, and wait for local extraction to finish. First check the beginning and end, the chapter titles, and how the text was split. If the preview shows only the beginning, don’t assume the original was truncated.
2. Select “Import body text as-is as new long fiction,” then confirm after checking the chapter and character counts. This option does not use AI to extract story settings. If there are no headings, it will not invent chapters based on an arbitrary character count.
3. If the destination work already exists and you want to add to it, check the work and look for duplicate chapters before confirming “Append new volumes and body text.” Appending keeps the existing content. Importing again manually may create duplicates.
4. Return to the long fiction library and open the result. Check the first and last chapters and the spacing between paragraphs, save a full backup, and save a separate copy of the original file.

### <span id="extract-characters-settings-or-analyze-a-reference-with-ai" class="project-doc-anchor" aria-hidden="true"></span><span id="when-you-need-ai-to-extract-characters-setting-details-or-reference-analysis" class="project-doc-anchor" aria-hidden="true"></span>When you need AI to extract characters, setting details, or reference analysis {#需要-ai-提取人物、设定或参考分析}

1. Finish extracting the source text and checking its scope. Configure an available model before choosing what to analyze.
2. Check the automatic or manual division into chunks. Once analysis starts, review progress and the results for each chunk. Don’t start multiple analyses of the same book at once.
3. On the candidate review page, check character identities, chapter assignments, encyclopedia categories and entries with the same name. Make an explicit selection before confirming; don’t treat every inference as an established fact about the work.
4. If something fails, consult the report to distinguish unprocessed items, confirmed failures and unknown outcomes. Resume the original run using an available recovery option. The originals are kept in the session; the JSON backup does not include copies of them, so download and keep them separately.

For scanned PDFs, complex tables, and multicolumn layouts, check the extraction results manually first. If there is no usable text, do not substitute repeated model calls for OCR.


## <span id="confirming-and-recovering-import-parsing" class="project-doc-anchor" aria-hidden="true"></span>Confirming and recovering import parsing {#导入解析的确认与恢复}

Document parsing first generates a recoverable candidate. Verify the target work, the original file, and the content before confirming adoption. Refreshing the page or opening a failed task restores the original attempt; continuing does not automatically send a new paid request. If the file has been replaced or the source has changed, check it again first. Reference parsing does not automatically merge existing characters, and the original reference text stays local and private. See [Reference Analysis](/en/features/longform/references), based on [#307](https://github.com/yuanbw2025/storyforge/pull/307) and [#386](https://github.com/yuanbw2025/storyforge/pull/386).


First decide what you want to do with the material, then choose where to start. Importing a backup and asking AI to analyze a novel are two different things.

| Materials and goals | Where to go | Might a model be called? |
| --- | --- | --- |
| Restore a StoryForge project | JSON import under Data Backup and Restore | The data import itself does not require AI |
| Turn existing prose into material for long fiction | Long fiction → Document Import | Content analysis and extraction may use AI |
| Study reference works | Long fiction workspace → Project References and Analysis | AI analysis calls a model |
| Adapt a novel into material for a screenplay, comic, or motion comic | Source Work section of the corresponding product | Subsequent adaptation generation calls a model |

## <span id="before-import" class="project-doc-anchor" aria-hidden="true"></span><span id="before-importing" class="project-doc-anchor" aria-hidden="true"></span>Before importing {#导入前}

Save a full backup of the current project. Confirm the target work and world, and check whether the file contains private information, API keys, or content you do not have the right to use.

Refer to the current file picker for supported document formats. The import of source material for a screenplay accepts TXT, Markdown, DOCX, and PDF. Do not assume that the main text can be extracted from a scanned PDF as it could be from a text file.

## <span id="during-import" class="project-doc-anchor" aria-hidden="true"></span>During import {#导入过程中}

Check the extracted text, chapter breaks and source range before starting the steps that require AI. Long materials may be analyzed in stages. Don’t start multiple imports at once just because the wait is longer than expected.

View import progress, candidates, and reports. Before merging, check for characters with the same name, duplicate chapters, and what belongs where. Don’t mistake similar names for the same character.

## <span id="after-import" class="project-doc-anchor" aria-hidden="true"></span>After import {#导入后}

Check the beginning and end of the main text, the chapter order, the key characters, and the generated structured materials. Facts extracted by AI can still be wrong, so read the supporting evidence before confirming them.

When adapting an existing novel, retain the source of the original text. Do not edit the source record directly just to pass the adaptation completion check.

## <span id="older-backups" class="project-doc-anchor" aria-hidden="true"></span><span id="notice-about-old-backups" class="project-doc-anchor" aria-hidden="true"></span>Notice about old backups {#旧备份提示}

Backup import now checks versions and does not accept arbitrary older formats. Keep the original backup and runtime environment, and read the [upgrade and compatibility notes](/en/updates/compatibility). Do not manually change the JSON version number to bypass the check.

## <span id="when-some-analysis-chunks-fail" class="project-doc-anchor" aria-hidden="true"></span><span id="when-some-analysis-blocks-fail" class="project-doc-anchor" aria-hidden="true"></span>When some analysis blocks fail {#某些分析块失败时}

“Retry failed blocks” in the report retries the failed parts and continues with blocks that haven’t been processed yet. Blocks that already succeeded are not written again. An explicit resume starts a new, limited set of attempts for failed blocks that have run out of retries.

Automatic retries occur only when the service returns a 503 busy response that explicitly allows retrying. Each block can be attempted up to 3 times in total. If the JSON is incomplete, there is an authorization issue, or the outcome is unknown, processing stops and retains the failed state. Check the model logs and configuration before deciding whether to retry manually. Do not treat a partial parsing result as a complete success.

## <span id="november-29-large-files-tables-and-original-chapters" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-large-files-tables-and-bringing-source-text-into-chapters" class="project-doc-anchor" aria-hidden="true"></span>November 29: Large files, tables, and bringing source text into chapters {#_11月29日-大文件、表格与原文落章}

Document import now supports TXT and MD files up to 512 MiB. The local index is built in bounded windows, and the interface previews only the beginning. Automatic chunking uses the full request capacity of the current connection; you can also explicitly choose manual chunking. Canceling preparation does not start a paid request. After you switch files or switch to pasting text, old extraction results cannot overwrite the new input. Resuming verifies the same original file, scope, and digest, without splitting the file again or resending tasks whose status is unknown (#721/#724/#737).

Macro-free XLSX files can use the existing import review workflow to extract worksheets, coordinates, hidden status, merged cells, original formulas and cached values, the date system, and number format references. Formulas are not evaluated and external links are not followed. If a file is damaged or encrypted, lacks cached formula results, or contains invalid relationships, the entire file is rejected. Word offers a read-only structural reference for headings, paragraphs, and tables. Canceling a PDF import releases the task without delivering partial source text. Multiple columns, reading order, images, and complex layouts still require manual review. This does not enable OCR (#777/#800/#801).

On the documents page, select “Import text as-is as a new long fiction work”. Confirm the chapter and character counts to create the chapters directly, without using AI to extract worldbuilding details. For the current standalone long fiction work, you can also confirm “Append a new volume and text” to keep the existing chapters and worldbuilding details. Repeating a manual import creates additional copies. If the source text has no headings, the importer does not invent chapters at fixed character intervals. Characters on blank lines are preserved as in the original (#802/#846/#848).

You can select “Download original file” in the report. Closing the completed report or starting over only clears the decoding cache. The originals stay in the original session and are deleted according to the lifecycle only when you explicitly clear the session or workspace. JSON backups do not include copies of these originals, so keep the source files separately. If a download fails, keep the original and check the message rather than reimporting to overwrite it (#854).


## <span id="november-27-follow-up-check-duplicate-project-references" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addendum-check-for-duplicates-before-importing-project-references" class="project-doc-anchor" aria-hidden="true"></span>November 27 addendum: Check for duplicates before importing project references {#_11月27日追加-项目参考导入前核对重复}

When you click “Import Project Reference,” the system flags references in the current work with the same original-file fingerprint or the same name before you confirm. Check the existing material first, then choose whether to continue importing or cancel. The notice does not automatically merge, delete, or overwrite anything, and it does not call a model just to check for matches. After you change the file or target work, an outdated preview will not open the confirmation dialog belatedly.

If existing references cannot be read, you may see no notice but can still confirm. No notice is not proof that there are no duplicates. This change only adds reference checks within the work; it does not add OCR, XLSX support or the ability to include originals in portable backups. Based on #689. For complete materials and services of unknown capacity, follow the checks in [Model configuration](/en/getting-started/model-config).


## <span id="november-25-text-layers-csv-grids-and-same-name-hints" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-text-layer-csv-tables-and-duplicate-name-notices" class="project-doc-anchor" aria-hidden="true"></span>November 25: Text layer, CSV tables, and duplicate-name notices {#_11月25日-文本层、csv-表格与同名提示}

Check extraction status first after uploading. If no copyable text is recognized, the original and incomplete session are retained; no chunking / model parsing occurs. Optionally attach copyable text or enter manually. Current version does not auto-OCR, nor does this enable additional XLSX support. CSV provides a read-only table summary and first-ten-row preview based on comma / quote / newline structure; misaligned rows / columns or incorrect quotes will trigger a warning but will not be rewritten for you. Based on #617/#619/#624.

Before confirmation begins, existing chapters with the same title can be flagged. Check for characters with the same name on the section-by-section review page for candidates that have already been parsed. Flag encyclopedia candidates in the same category and world group. If there are multiple worlds, establish the target group first. If no group has been selected or the group cannot be determined, do not guess where an item belongs. These notices are for verification only. The existing rules for confirming, canceling, deduplicating, and writing still apply; a notice never silently overwrites or deletes anything. Based on #628/#633/#637/#644/#648.

Document parsing input is arranged according to the connection’s verified capacity and a preflight check of the entire request. When capacity is unknown, the old value of 100,000 serves as a reference, not a universal limit. Requests that exceed actual capacity can still be rejected before dispatch, with the original text and frozen range retained. Based on #625/#629.

## <span id="november-23-full-source-entry-extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-extracting-entries-from-complete-sources" class="project-doc-anchor" aria-hidden="true"></span>November 23: Extracting entries from complete sources {#_11月23日-完整来源的词条提取}

Splitting long-form fiction worldbuilding into entries now uses resumable V2 tasks: send the full source text first, and split it into smaller batches along frozen paragraph boundaries only if there is evidence of an actual capacity limit or incomplete output. A single root task aggregates only material that was actually sent and whose provenance can be verified. Field conflicts, material from another task, or fabricated provenance block further processing. Existing formal entries are not overwritten automatically.

The candidate, the author’s edits and the original response remain in the same chain of evidence. Refreshing restores the original paid response without sending another request. New tasks and unsent requests from old templates are verified separately. Old requests with unknown outcomes are not resent, and old originals are not rewritten. If tasks on different pages are mutually exclusive, handle the original task first; only start a new one after explicitly abandoning the original. Based on #567.

The main branch now retains all fragments, assumptions, sources, and review questions for valid long candidates without cutting off the end because of the old shared count cap. Identity, references, blocking, and explicit author adoption are still strictly checked. This change does not mean that count and text limits have been removed for all standalone products. Based on #565/#573.

## <span id="november-21-complete-request-preflight" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-full-request-preflight-check" class="project-doc-anchor" aria-hidden="true"></span>November 21: Full request preflight check {#_11月21日-完整请求预检}

Document parsing checks capacity in advance against the full prompt as actually rendered, the category catalog, the existing context, and the provider options, rather than checking only the length of the source text. If parsing is rejected, the source text and the frozen recovery scope are retained. The new scope planner and the contract-only definitions for the workspace backup root and import review are foundational only: they are not connected to the production import writer and do not provide a new entry point for importing only worlds. Based on #538 and #562.

## <span id="november-19-original-chapters-and-extraction-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-splitting-the-original-work-into-chapters-and-restoring-parsing" class="project-doc-anchor" aria-hidden="true"></span>November 19: Splitting the original work into chapters and restoring parsing {#_11月19日-原作分章与解析恢复}

New imports of original works identify actual chapters by checking headings line by line, preserving the preface and the original character ranges. If there are no headings, the importer continues to split the text into contiguous blocks without rewriting existing works. The limit remains 5 MiB for TXT/MD files and 5,000,000 UTF-16 characters for the original work. Successful extraction or chapter splitting does not mean the model has analyzed the entire work word for word. Reference: #479.

Structured extraction from source material first determines the actual task route, then binds the structure parameters, capacity, and request to the same model. It stops on explicit rejection. If the stream is interrupted or the outcome is unknown, it retains the state and checks the original task first, without automatically resending the request. Temporary parsing during HTML-to-plain-text conversion no longer triggers image or video loading. This is not a full Markdown editor. Based on #503/#496.
