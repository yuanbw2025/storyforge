---
productId: independent.comic
status: released
lastVerified: 2026-12-29
---
<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="novel-to-comic" class="project-doc-anchor" aria-hidden="true"></span><span id="novel-to-comics-adaptation" class="project-doc-anchor" aria-hidden="true"></span>Novel-to-comics adaptation {#小说转漫画}

## <span id="what-to-do-in-each-comic-tab" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-use-each-comics-tab" class="project-doc-anchor" aria-hidden="true"></span>How to use each Comics tab {#每个漫画页签具体怎么用}

| Tabs | Steps in order and results to check |
| --- | --- |
| Source work and goals, source facts, cause and effect | Select passages from the source, the reading direction, and the target length; check the evidence for each fact and verify the characters’ motivations |
| Adaptation plan, decisions on cuts and edits | Specify what to keep, cut, combine, reorder, or add and why; confirm those decisions before storyboarding |
| Comics script, page pacing | First turn events into actions that can be drawn and define what the dialogue should convey; then set each page’s goal, panel count, text budget, and page-turn reveal |
| Page and panel storyboard | For each panel, set the shot size, the subject’s state, the reading order, and what changes in the action; check spatial continuity |
| Dialogue and lettering | Handle dialogue, narration, balloons, and sound effects in editable text layers; don’t try to solve text volume by cramming it into image-generation prompts |
| Visual design, reference images and subjects | Lock down the features of characters, costumes, settings, and props; record where reference images came from and how they may be used |
| Panel art and candidates | Generate or upload art for specific panels; check the characters, props, and composition in each image before selecting a candidate |
| Quality review, reading preview | Check for missing art, obscured text, reading order, and continuity across panels; read from the first page to the last in the intended reading direction |
| Version history | Specify whether this is a storyboard version or a finished-art version; choose a delivery format supported by that version, such as PNG, WebP, CBZ, or PDF |

For your first attempt, aim to finish just one short scene. For example: “A character spots a red umbrella → follows it to the exit → discovers there’s no one underneath.” Give the images these three distinct jobs and make sure readers can follow without the original novel before adding pages. **The storyboard version lets you check the narrative structure. It does not mean the artwork for every panel is finished.**

If a character looks wrong, check the visual design and references first. If the panels are out of order, go back to the page’s panel layout. If the dialogue doesn’t fit, shorten it or change the layout first. There’s no need to regenerate the entire comic. After replacing an image, reread that page and the pages immediately before and after it to make sure the lettering still matches the artwork.


## <span id="find-the-right-design-field-when-two-characters-share-a-label" class="project-doc-anchor" aria-hidden="true"></span>Find the right design field when two characters share a label {#两个人物都有-设计描述-怎样找对输入框}

1. Open “Visual Bible” in the comic navigation and find “Visual subject”. Check the name in each entry to identify the character you want.
2. If Lin Lan is the first entry, open “Appearance design” there. Enter “short-haired traveler” in “Design description” and “narrow shoulders” in “Silhouette”. With a screen reader, listen for the group, first item, appearance and description before typing.
3. Save and reopen the visual bible. Check the descriptions for both characters. If Lin Lan’s appearance changed, review the panels that feature her.

## <span id="from-source-to-readable-comic-pages" class="project-doc-anchor" aria-hidden="true"></span><span id="from-the-original-work-to-a-readable-page-based-comic" class="project-doc-anchor" aria-hidden="true"></span>From the original work to a readable page-based comic {#从原作到可阅读页漫}

1. Create an adaptation from the comics library. Select and lock the scope of the source material, then specify the reading direction, target length, and adaptation constraints. Check the extracted source text before proceeding to script planning.

2. Once you’ve confirmed the comic script, move on to dividing it into pages and panels. Check the amount of information, framing, and reading order on each page. If the pacing feels off, revise the storyboard first without using any of your image generation quota yet.

3. In the Visuals and Assets area, define the features of characters, scenes, and props, and clarify what the selected image connection supports. When a reference image is needed, check that the adapter actually sends it rather than just writing “reference image” in the prompt.

4. Generate or select an image you have the rights to use for the target panel. Review the candidate and the image content that can actually be decoded, then explicitly accept it. Changing only the display name has a different impact from changing a character’s appearance: the latter requires reviewing the affected panels again.

5. Edit dialogue, narration, speech bubbles, and sound effects on the canvas, then read through in the intended reading direction. The text layer is separate: to fix a typo, edit the lettering first. There’s no need to regenerate the entire panel. After saving, check the preview to see how it will actually read.

6. Run the quality review and address obscured text, breaks in the reading order, missing images or authorization issues that block production. Choose whether to freeze the storyboard or the visual version: the former is not finished artwork; the latter requires images and lettering that pass review.

7. Export in PNG, WebP, CBZ, or PDF, depending on the formats available in your version. Open the exported file to check the page order, text, and images. If the export fails, return to the original task or candidate to recover it. Do not clear browser data to free up space used by images that the work still references.

At the end of each step, verify the actual result and save status. Check candidates, finalized content, and published versions separately.


## <span id="after-a-task-fails-or-the-page-reloads" class="project-doc-anchor" aria-hidden="true"></span><span id="after-a-task-fails-or-the-page-is-refreshed" class="project-doc-anchor" aria-hidden="true"></span>After a task fails or the page is refreshed {#任务失败或刷新后}

In the task list, check for runs that have failed, are paused, are resuming, or need verification, and open the evidence for the original task. If a candidate has already been saved, use the resume option and review the candidate before the author confirms whether to adopt it. If the outcome of the original request is unknown, retain the record first. Explicitly starting a new request creates a separate call and may incur charges. If reading the data during recovery fails, retain the error so the original task can be checked again. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## <span id="watch-a-motion-comic-sample" class="project-doc-anchor" aria-hidden="true"></span><span id="start-by-watching-a-motion-comic" class="project-doc-anchor" aria-hidden="true"></span>Start by watching a motion comic {#先看一部动态漫画}

Open “Letter from the Last Train” from “Comics → Library” or “Home → Sample Works → Comics” to watch a 50-second animated preview with sound in a new tab. No model setup is required. You can play, pause, scrub, replay, adjust the volume, switch to full screen, and compare still frames. Landscape orientation and headphones are recommended. When you return to the comic samples, all four original full-length paged comics are still available to read.

This is an independently produced playback demo made with prepared assets. It includes limited movement, camera work, and environmental effects. It does not show that the current Comics product can automatically generate equivalent animation, and it does not create or modify your work. The first viewing requires an internet connection to load the assets. Sound starts when you click Play, and playback pauses when you switch tabs.

## <span id="recommended-sequence" class="project-doc-anchor" aria-hidden="true"></span><span id="recommended-order" class="project-doc-anchor" aria-hidden="true"></span>Recommended order {#推荐顺序}

1. **Source work and plan**: Confirm the scope of the source material, reading direction, length, facts, cause and effect, and decisions about cuts and changes.
2. **Comics script**: Turn narration into visible action and dialogue, and pace the story across pages.
3. **Panels and lettering**: Check the shots, panel count, and reading order, then edit dialogue, captions, speech balloons, and sound effects.
4. **Visuals and assets**: Define the visual features of characters, scenes, and props, and manage reference images and image candidates for specific panels.
5. **Quality review**: Check the narrative, reading flow, text, and completeness of media assets, then revise based on the issues found.
6. **Reading preview**: Read the work from start to finish in the actual reading direction.
7. **Versions and export**: Choose the storyboard or visual version, pass the corresponding checks, then save and export the version.

## <span id="confirm-panels-before-producing-images" class="project-doc-anchor" aria-hidden="true"></span><span id="confirm-the-storyboard-before-creating-the-visuals" class="project-doc-anchor" aria-hidden="true"></span>Confirm the storyboard before creating the visuals {#先确认分镜-再制作画面}

First check whether the page panels tell the story clearly, then spend money on image generation. Dialogue and speech bubbles are kept on a separate lettering layer, so fixing a typo doesn’t require regenerating the entire panel image.

A human still needs to review whether the visuals obscure the text and whether the characters’ movements are continuous.

## <span id="try-one-panel-after-changing-image-services" class="project-doc-anchor" aria-hidden="true"></span>Try one panel after changing image services {#换了图片服务-先试一格}

1. Open “Panel Images & Candidates” in your comic. Select a storyboard panel, review the scene description and check “Image Model”. Changing services or editing a model name alone sends no generation request.
2. With OpenAI selected and its official endpoint in use, the untouched field defaults to `gpt-image-2.6-flare`. The app requests PNG for GPT Image. Third-party compatible services keep their existing settings. Check supported image models with your provider.
3. Switching services preserves a model name you entered manually. If you cleared the field, it stays blank. Enter a model your account can use, check usage rights and the number of candidates, then click “Generate/Restore”.
4. In “Image candidate”, review the characters, composition and space for lettering before picking an image. If the service rejects the request, check the endpoint, model and permissions. The app will not retry with a different model automatically.

## <span id="image-service-limitations" class="project-doc-anchor" aria-hidden="true"></span>Image service limitations {#图片服务的限制}

Configuring a text model does not configure an image service. The built-in generic OpenAI-compatible image adapter currently generates images from text. Writing “reference image” in a prompt does not mean an image was sent to the model.

Features such as reference images, fixed seeds, and inpainting depend on the service adapter in use. If the interface blocks an operation or offers it with reduced functionality, check the capability notice. Where permitted, you can use author-provided material that you have the right to use.

## <span id="two-deliverables" class="project-doc-anchor" aria-hidden="true"></span><span id="two-types-of-delivery" class="project-doc-anchor" aria-hidden="true"></span>Two types of delivery {#两种交付}

- **Storyboard version**: Focus on checking the script, page and panel layout, and reading structure.
- **Visual version**: Also requires valid selected images, lettering, and a media asset check.

The product supports delivery in PNG, WebP, CBZ, and PDF. The formats available depend on the selected version and its completion status. Frozen versions retain their media references. Do not manually clear browser data to free up space used by images.

The comic and the source novel are saved separately. The comic does not offer a way to create a derived world. Read on: [Export and delivery](/en/guides/export) · [Data and privacy](/en/guides/privacy).

## <span id="november-25-workspace-first-layout-and-stage-sources" class="project-doc-anchor" aria-hidden="true"></span><span id="november-25-editor-priority-and-stage-sources" class="project-doc-anchor" aria-hidden="true"></span>November 25: Editor priority and stage sources {#_11月25日-编辑区优先与阶段来源}

The comics library, sources, planning, candidates, canvas, review, and version pages have fewer redundant layers. Known short metadata fields can sit side by side, while narrative text and unknown fields take up a full row. The canvas and editing area appear before the production tools, and on phones the canvas comes before the page list. Zoom, canvas aspect ratio, hit areas, and the existing workflows for saving, images, and adoption remain unchanged. Based on #586.

Size the adaptation-stage input according to the verified capacity of the connection actually bound to it. Use 48k as a conservative reference when capacity is unknown, not as a universal limit. Still check the complete request, the author’s limit, the pagination or storyboard structure, skill output, and recovery of the adoption process. Based on #630.

## <span id="november-19-long-source-titles" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-long-source-title" class="project-doc-anchor" aria-hidden="true"></span>November 19: Long source title {#_11月19日-长来源标题}

Source unit titles take up as much height as they need, with type and character count shown in separate columns. The source list and original text scroll independently and stack vertically on narrow screens. Long titles are no longer squeezed into short rows where they overlap. The sources at the beginning, middle, and end are still read using their frozen identities. Based on [#473](https://github.com/yuanbw2025/storyforge/pull/473).

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

When selected images are imported or published, their actual decodable content and original bytes are verified. Files containing only a header and damaged images cannot be used as finished images. Old damaged images not selected for the version do not block other usable content. The display names of characters and locations can be changed without changing their stable identities. After changes to appearance, bindings, or visual settings, the affected pages and panels must undergo a new image review. Changing only the display name preserves the original review. When switching sources or parsing again, author drafts being saved retain their original association. Based on [#306](https://github.com/yuanbw2025/storyforge/pull/306), [#345](https://github.com/yuanbw2025/storyforge/pull/345), and [#385](https://github.com/yuanbw2025/storyforge/pull/385).


Adapt a novel into comics step by step, from the comics script through page breakdowns and panels to artwork and lettering. Go to “Comics → Work library”, select or create an adaptation, then open the “Comics production desk”.
