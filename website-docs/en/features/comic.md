---
productId: independent.comic
status: released
lastVerified: 2026-12-02
---
# Novel to comic

## What to do in each comic tab

| Tabs | Operation and result to inspect |
| --- | --- |
| Source/goal, source facts, causality | Select passages, reading direction and length; check evidence and motives |
| Adaptation brief and decisions | Confirm what to retain, remove, merge, reorder or add, with reasons |
| Comic script and pagination | Express drawable action/dialogue intent, then assign page goals, panel count, text budget and page-turn reveals |
| Panel layout | Specify framing, subject states, reading order and event changes; inspect spatial continuity |
| Dialogue and lettering | Edit dialogue, narration, balloons and sound effects in text layers instead of solving text overflow through image prompts |
| Visual design and subject references | Fix character, clothing, location and prop features with provenance and allowed uses |
| Panel art and candidates | Generate/upload for specific panels and inspect identity, props and composition before selecting |
| Quality review and reading preview | Check missing art, covered text, reading order and continuity; read the whole sequence in its intended direction |
| Version history | Choose storyboard or visual edition and the formats supported by that version |

Start with one short scene: “A character spots a red umbrella → runs to the exit → finds nobody beneath it.” Assign distinct visual functions before adding pages. A **storyboard edition is not proof that every panel image is finished**.

For wrong appearance inspect visual references; for wrong order inspect layout; for overflowing dialogue shorten text or change layout. After replacing art, reread that page and adjacent pages to check lettering and continuity.


## From source to readable comic pages

1. Create an adaptation in the comic library; freeze source scope and specify reading direction, length and adaptation constraints. Verify extracted text before script planning.

2. After approving the script, inspect page/panel information, shots and reading order. Repair storytelling before spending on image generation.

3. Define characters/scenes/objects in visual assets and verify the image connection. For references check that the adapter actually sends images, not merely the words reference image in a prompt.

4. Generate/select licensed images for a target panel, inspect candidates/decodability and explicitly select. Renaming differs from changing appearance; the latter requires panel re-review.

5. Edit dialogue, captions, balloons and sound lettering on the canvas. Read in order; text is independent, so fix typos in lettering rather than regenerating panels. Save and inspect the reading preview.

6. Run quality review and resolve covered text, broken reading flow, missing images/rights. Freeze storyboard or visual release; a storyboard is not a finished visual comic, which needs approved imagery/lettering.

7. Export the version’s PNG/WebP/CBZ/PDF options and inspect page order/text/images. Recover the original task/candidate on failure; do not clear browser data to remove images still referenced by the work.

After each step, check the actual saved result and distinguish candidates, formal content and release versions.


## After a task fails or the page reloads

Check task-list states such as failed, paused, recovering or requiring verification, and inspect the original task evidence. Recover an available saved candidate, review it and explicitly adopt it. Preserve the record when the original request result is unknown. Explicitly starting a new request creates a separate call that may incur charges. A failed recovery read keeps the error available for another inspection. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## Watch a motion-comic sample

Open **The Last Letter (末班来信)** from Comic → Library or Home → Example works → Comic. The 50-second sample plays with sound in a new tab without model configuration. It supports play, pause, seeking, replay, volume, fullscreen, and a still-frame comparison. Landscape viewing with headphones is recommended. Return to the comic examples to read the existing four complete page comics.

This independently prepared sample combines limited animation, camera movement, and atmospheric effects. It does not mean the current comic product can automatically generate equivalent animation, and viewing creates or changes none of your works. Initial viewing requires a network connection to load assets. Sound starts only after you press play; switching tabs pauses playback.

## Recommended sequence

1. **Source and plan:** confirm source scope, reading direction, length, facts, causality, and alteration decisions.
2. **Comic script:** translate narration into visible action and dialogue; plan page rhythm.
3. **Panels and layout:** check shots, panel count, and reading order, then edit dialogue, captions, balloons, and sound effects.
4. **Visuals and assets:** establish character, location, and prop appearance; manage references and panel-image candidates.
5. **Quality review:** check narrative, reading flow, text, and asset completeness; revise issues.
6. **Reading preview:** read through in the actual direction.
7. **Versions and export:** choose storyboard or visual edition; pass its checks, save a version, and export.

## Confirm panels before producing images

Check that panels tell the story before spending on image generation. Dialogue and balloons live in a separate lettering layer; fixing a typo does not require regenerating an entire panel image.

Human reading is still needed to check obscured text and continuity of character actions.

## Image-service limitations

Configuring a text model does not configure an image service. The built-in generic OpenAI-compatible image adapter currently generates from text. Writing “reference image” in a Prompt does not mean an image was sent to the model.

Reference images, fixed seeds, and inpainting depend on the actual adapter. If the UI blocks or downgrades an operation, read its capability notice. Use author-supplied materials you have rights to at permitted entries.

## Two deliverables

- **Storyboard edition:** validates scripts, panels, and reading structure.
- **Visual edition:** also requires valid selected images, lettering, and asset checks.

PNG, WebP, CBZ, and PDF delivery are supported; availability depends on version type and completion state. Frozen versions retain media references. Do not manually clear browser data to free image storage.

The comic and source novel remain separate. Comics do not offer world derivation. Continue: [Export and delivery](/en/guides/export) · [Data and privacy](/en/guides/privacy).

## November 25: workspace-first layout and stage sources

Comic library, source, planning, candidate, canvas, QA and version pages reduce repeated layers. Known short metadata share rows; narrative/unknown fields keep full width. Canvas/workspace precede production tools, and mobile places canvas before the page directory. Zoom, aspect ratio, hitboxes and existing save/image/adoption paths remain. Based on #586.

Stage input follows evidenced capacity of the actual bound connection, with 48k retained as a conservative unknown-capacity reference rather than a universal ceiling. Full requests, author limits, page/panel structure, Skill output and adoption/recovery remain checked. Based on #630.

## November 19: long source titles

Source titles retain their natural height with type and word count in separate columns. The list and original text scroll independently and stack on narrow screens, preventing long titles from overlapping. Source reads retain frozen identities. Based on [#473](https://github.com/yuanbw2025/storyforge/pull/473).

## November 13: saving, recovery and usage checks

Selected images are checked for actual decoding and original bytes during import/publication; a file header alone or corrupt content is not a usable final image. Unselected old damaged images do not block other valid content. Character/location display names can change while stable identity remains. Appearance, binding or visual-setting edits require reviewing affected panels again; renaming alone keeps existing reviews. Switching/reparsing sources preserves the original ownership of author drafts being saved. Sources: [#306](https://github.com/yuanbw2025/storyforge/pull/306), [#345](https://github.com/yuanbw2025/storyforge/pull/345), [#385](https://github.com/yuanbw2025/storyforge/pull/385).


Turn a novel into a comic script, pagination, panels, images, and lettering. Entry: Comic → Library (漫画 → 作品库); select or create an adaptation, then enter Comic production (漫画制作台).
