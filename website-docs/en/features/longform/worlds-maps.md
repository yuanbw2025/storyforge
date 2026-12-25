<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="multiple-worlds-locations-and-maps" class="project-doc-anchor" aria-hidden="true"></span>Multiple Worlds, Locations, and Maps {#多世界、地点与地图}

## <span id="walkthrough-define-places-before-checking-a-map" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-along-create-a-location-first-then-check-the-map" class="project-doc-anchor" aria-hidden="true"></span>Follow along: Create a location first, then check the map {#跟着做-先建地点-再核对地图}

1. Confirm the current world under “Work Overview → Multi-World Settings.” If your work has only one world, you don’t need to add more just to make a map.
2. In “Locations and Maps,” keep the locations you’ll actually use in this chapter up to date. Describe the terrain, what’s nearby, and what determines the route separately. For example: “The old port is on the eastern bank at the river mouth, with salt flats to the north. To reach the lighthouse on foot, you have to cross the causeway.” Don’t just write “grand, mysterious.”
3. Check which world each location belongs to and whether its name matches the manuscript. If a location with the same name already exists, check the actual records so you don’t mistake cities with the same name on different planes for the same place.
4. Save your worldbuilding details before opening the map tool. If generating images requires an image connection, set it up in the model configuration first. Once you see the map preview, check the rivers, roads, nearby locations, and scale. Don’t approve a map with incorrect labels just because it looks good.
5. The map is a visual reference for the work. Changing a map image won’t automatically update location entries, routes in the manuscript, or the frozen world. Update the affected content separately, then save and back it up.

To create a shareable version of the world, continue with “Derive world → Check with the world engine → Seal”. Map images do not replace a world version, and sharing a world does not imply that all images in the product are included.


## <span id="expand-one-worldbuilding-field-after-import" class="project-doc-anchor" aria-hidden="true"></span>Expand one worldbuilding field after import {#导入后只扩写一项世界观设定}

1. Open the imported novel, select the correct world group under Worldbuilding and open Natural environment. Check the original field. Nonblank text such as literal `[]`, `{}` or `null` is read as written. You need not edit those symbols to pass the check.
2. Save, request expansion for this field alone and compare the candidate with the original before adopting. Reopen that field to verify the result.
3. If a required source is disabled, check its read settings. If the setting changed while waiting, keep the latest draft and compare sources again before using any older candidate.

## <span id="when-multiple-worlds-help" class="project-doc-anchor" aria-hidden="true"></span><span id="when-are-multiple-worlds-useful" class="project-doc-anchor" aria-hidden="true"></span>When are multiple worlds useful? {#多世界什么时候有用}

When worlds, planes, or eras have different rules, locations, and character affiliations, you can manage world scopes and passages under “Work overview → Multi-world settings.”

Confirm the current world before editing a specific module. Characters with the same name are not necessarily the same entity, and rules governing powers should not be automatically mixed between worlds. A passage between worlds signals an explicit connection; it does not mean all content can pass freely between them.

## <span id="location-library-geography-and-maps" class="project-doc-anchor" aria-hidden="true"></span>Location library, geography, and maps {#地点库、地理设定与地图}

In “World & Setting → Locations & Maps”, switch between the location library, geographic setting, world map, city entries, and the data links preview. Old geography or map links still open the corresponding view. Location entities, the geography tree, and map layouts retain their own data; matching names do not trigger an automatic merge. In a city entry, you can select an existing location to explicitly link the two. The links preview helps you check existing references and unmapped data.

| Section | Main content |
| --- | --- |
| Location library | Identifiable places in the story and their narrative uses |
| Geography | Environments, regions and spatial relationships |
| World map | Visual representation of the world's geography and the locations of entities |

A map cannot replace a description of a location. To judge whether a character’s movement makes sense, also consider distance, transportation, rules, and story time.

## <span id="after-generating-a-map" class="project-doc-anchor" aria-hidden="true"></span><span id="what-happens-after-you-generate-the-map" class="project-doc-anchor" aria-hidden="true"></span>What happens after you generate the map {#生成地图后发生什么}

Map generation first creates a candidate. You can preview its configuration, named entities, and spatial relationships on the candidate page. The official map is replaced only after you select “Confirm use of this map.” If you discard the candidate, the original map is kept.

Check the geographic data before generating the map. Afterward, check key locations, which areas are adjacent, and how easily they can be reached, not just how good the map looks. The 3D map is still a Labs feature and is marked as unavailable in the interface.

## <span id="when-to-derive-a-world" class="project-doc-anchor" aria-hidden="true"></span><span id="when-to-derive-content-into-the-world-engine" class="project-doc-anchor" aria-hidden="true"></span>When to derive content into the world engine {#何时派生到世界引擎}

When you want to make established setting details from a novel available to other products, use “Derive World,” define the scope, and review the result. After derivation, the two are maintained separately. Changes to maps, characters, or rules do not automatically sync back to the original work.

Related: [World Engine](/en/features/world-engine) · [Archiving and referencing](/en/concepts/versions).

## <span id="december-1-markdown-reading-for-resource-overviews" class="project-doc-anchor" aria-hidden="true"></span><span id="december-1-reading-an-overview-of-natural-resources-in-markdown" class="project-doc-anchor" aria-hidden="true"></span>December 1: Reading an Overview of Natural Resources in Markdown {#_12月1日-自然资源概述的-markdown-阅读}

The saved overview under “Natural environment → Natural resources” now renders safe Markdown, like the other long fields in the same panel. Make changes via “Edit source”, submit them using the existing save control, then return to reading. Reading does not alter the source text, line breaks, or other categories, or call the model (#904).


## <span id="november-29-targeted-power-rules-and-growth-path-creation" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-focused-writing-on-power-rules-and-progression-paths" class="project-doc-anchor" aria-hidden="true"></span>November 29: Focused writing on power rules and progression paths {#_11月29日-力量规则与成长路径的定点创作}

Go to “World Origins → Power System” and select “Rule Detail Record” first. If records share a name, the first one won’t be opened for editing by default. The overview, rule details, advancement paths, and legacy tier text each retain their own source. Paths do not belong to the currently selected rule record. The stage diagram uses the original stable stage identities and prerequisite relationships, preserving branches and merges (#751/#754/#798).

Use “AI” beside a field to draft or refine the designated target. A plan for the entire path also starts as an editable candidate. Save the candidate to recover it after a refresh, then explicitly accept it. Only authorized fields change. Changing the selection on the page won’t apply the old candidate to the new record. If the source changes, the target is deleted or saving fails, the candidate is retained and the overwrite is refused. Before deleting a path, review the impact on references and confirm the deletion. Don’t rebuild the path to fix errors (#784/#792/#798).

The new V2 “Expand” adds text at line anchors in the frozen source, preserving existing paragraphs, whitespace, CRLF line endings, and object toggles. Review the full candidate before explicitly adopting it. You can still revise the draft yourself, and older tasks are restored using their original codec (#706). For geography, locations, multi-world groups and relationships, rules, and individual deity and resource entries, the save status reflects what is actually submitted and read back for each field. If a save fails, you can retry it in place. Errors in world rule fields are no longer covered up by unrelated notices (#707/#709/#745/#749/#756/#763/#809). After a routine write to the worldbuilding data (such as toggling a deity), the actual field credentials are fetched again. You can then keep editing subfields through the existing save flow, with the original conflict and cross-world safeguards intact (#738).


## <span id="november-27-follow-up-markdown-for-more-setting-descriptions" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-update-more-setting-descriptions-support-markdown" class="project-doc-anchor" aria-hidden="true"></span>November 27 update: More setting descriptions support Markdown {#_11月27日追加-更多设定说明支持-markdown}

The long fields for the world’s origins, cultures and world engine, as well as resources, the story’s core, explanations of power and cultivation systems, character relationships and key reference points, now support safe Markdown viewing and an explicit source-editing mode. You can also view or edit the source of detailed encyclopedia entry descriptions and custom fields declared as `longtext`. Names, single-line summaries, numbers, enumerations and JSON keep their existing input methods. Viewing content or switching to source mode does not itself call AI. Based on #688/#693/#694.

If saving reference material fails, keep the editing state. Do not report a successful save if the record has been deleted or the user has switched to another work. When saving the world setting and story core for the first time, preserve the full original text, including whitespace, and roll back the entire operation if it fails. For existing saved states, show only what can actually be written. Do not claim that all connected fields have the same “Saved” confirmation. Finish any ongoing Chinese IME composition before exiting. If saving fails, retry first and do not clear the work.

When you return to the editor from the exact comparison, you can immediately select all and replace the text. A delayed restoration of the old selection no longer overrides the author’s new selection. If no new action is taken, the original cursor and scroll positions are still restored. Full-text copying, the original text, and the adoption rules remain unchanged. This does not certify long-text performance on all devices or validate physical input methods. Based on #692.


## <span id="november-27-maps-admit-verified-empty-sources" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-maps-allow-confirmed-empty-sources" class="project-doc-anchor" aria-hidden="true"></span>November 27: Maps allow confirmed empty sources {#_11月27日-地图允许已确认的空来源}

When no geography, entry, or location records have been created yet, empty sources that the registration assembler explicitly confirms contain zero characters can be omitted. They are no longer mistaken for truncation and do not block map generation. Missing sources that contain content, lack of evidence that a source is empty, and actual truncation are still rejected before the model request. Check the materials and error message first; there is no need to enter fictitious geography or entries to get past the message. The workflows for saving sources, candidates, and maps remain unchanged. Based on #670.

## <span id="november-25-exact-comparison-and-complete-map-sources" class="project-doc-anchor" aria-hidden="true"></span>November 25: Exact comparison and complete map sources {#_11月25日-精确对照与完整地图来源}

To review changes in a proposed worldbuilding expansion or polish, use “Previous change” or “Next change,” “Copy original” or “Copy candidate text,” and “Locate in candidate.” Expand collapsed sections first, or copy an entire side. The exact comparison is tied to the frozen original used for adoption. If the source is invalid, exceeds the display limits, or the comparison fails to compute, the full draft is kept and a fallback notice is shown; the official content is not truncated. Text differences do not replace fact-checking. See the development log for itemized performance evidence; merge status does not establish long-text performance on every device. Based on #525.

World expansion and map assembly use the verified capacity of the model bound to the actual authoring route, and freeze the budget in the task so it can be rechecked on resume. Older reference values do not inflate a verified small window. If any registered map source is missing or truncation occurs, explicitly stop before requesting the model. Map output set to “Automatic” stays automatic; check any explicit limit set by the author against the contract. Retain the original setting, candidates, and checkpoints, then recover according to the error. Based on #610/#647/#649/#650.

## <span id="november-23-setting-field-length-and-recovery" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-length-and-recovery-of-individual-setting-fields" class="project-doc-anchor" aria-hidden="true"></span>November 23: Length and recovery of individual setting fields {#_11月23日-设定单字段篇幅与恢复}

Individual worldbuilding fields integrated with V2 use the full registered source. Specify the requirement as “Automatic, based on the task,” “Approximate character count,” “Exact character count,” or “Character count range.” When expanding the text, select an available counting scope in the panel. Verify the count against the actual content in the panel rather than relying on the model’s reported count.

When explicit requirements aren’t met, internal revisions must keep closing the gap. The interface keeps each round in full and the best draft available, shows the actual round and character counts, and does not use a fixed number of revision rounds. If there is no progress or the request is unknown, keep the existing content available; do not automatically resend an unknown request. Review and edit a draft that falls short before explicitly accepting or rejecting it. On recovery, use the originally configured task identity and leave the original response unchanged. Received content that did not pass candidate validation is available for viewing only and is not eligible for acceptance. Based on #578.

This scope covers individual setting fields. It does not mean that the update is complete for the main text, post-chapter organization, all products, or all source restrictions. Older runs and nodes can still be read for compatibility, and author confirmation and scope, version, and expiration checks still apply.

## <span id="november-21-saving-and-reading-five-natural-world-fields" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-saving-and-reading-the-five-natural-language-fields" class="project-doc-anchor" aria-hidden="true"></span>November 21: Saving and reading the five natural-language fields {#_11月21日-五项自然字段保存与阅读}

In the natural environment section for long fiction, “World structure,” “Territory dimensions,” “Landform distribution,” “Mountains and waterways,” and “Climate and environment” show the actual local save status. “Saved locally” appears only after the database write is committed and the data read back matches. A new draft being typed, a trailing input method event, or a late acknowledgment cannot trigger a false success indication. If saving fails, the content remains available and you can retry. Based on #511.

These five items support safe Markdown reading. You can choose “View source” or “Copy source”, or explicitly switch to editing the source. Selecting text, double-clicking, following links, and scrolling horizontally leave you in reading mode. Raw HTML appears as text, images do not load automatically, and code blocks and tables scroll within the panel. Return to reading only after receiving the matching save confirmation. Other fields, full chapter text, and a full Markdown editor are outside the scope of this delivery. Based on #515.

Even if a state field is changed back to its original text, keep the conflict decision for the session in which it was edited. If an external change occurs, explicitly choose whether to reload, replace, save without conflicts, or discard. Do not close the editor automatically after a single metadata refresh. Based on #510.

## <span id="november-19-2d-atlas-and-three-visual-styles" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-2d-atlas-and-three-art-styles" class="project-doc-anchor" aria-hidden="true"></span>November 19: 2D atlas and three art styles {#_11月19日-二维图集与三种画风}

On the world map, choose “Sketch map,” “Picture-book map,” or “Continuous painting.” Sketch maps use a paper background and line-drawn symbols. For picture-book maps, choose Chinese- or European-style assets. The map offers a limited set of geometric layouts based on the existing setting. Check the locations and their relationships before confirming which layout to use. All three art styles share the same layout and introduce no new geographic facts. Based on #493/#495/#501.

You can filter 18 layers, zoom and pan, return to the full map, adjust text size, and export a PNG in the current visual style. Lake cutouts, islands within lakes, shared coastlines of adjacent landmasses, and roads that cross water are drawn using the same geometry. The author still needs to review the finished map.

All three art styles offer a choice between “Procedural rendering” and “AI art enhancement.” Procedural rendering does not require an image generation API. Enhancement shows the original and the candidates first, and is applied only after you click “Use this base map.” Mountains and forests are composited within their original boundaries. Coastlines, bodies of water, roads, rivers, towns, and text remain under procedural control. Mountains and forests can still be filtered separately. Details produced within the model still need to be checked.

In “Image Connection and Enhancement Candidates,” select a saved API preset, enter the image model, and select the corresponding image interface and capabilities. The image connection can differ from the writing connection. Connections that only support chat, image viewing, or text-to-image generation won’t enable redrawing from a reference image. Currently supported are Agnes reference images, OpenAI-compatible image editing, and native Gemini Interactions. Actual availability depends on the service and account permissions. One candidate is generated at a time, which may use some of your service quota. If the request fails or you stop waiting, it won’t be resent automatically, and the current map won’t be cleared.

### <span id="redraw-a-reference-image-with-gemini" class="project-doc-anchor" aria-hidden="true"></span>Redraw a reference image with Gemini {#用-gemini-重绘参考图}

1. In AI art enhancement, open “Image linking and enhancement candidates”. Choose your saved Gemini preset, select “Gemini native Interactions” and enter an image model that accepts reference images.
2. With a built-in direct connection or local proxy, keep the chat URL. StoryForge uses the selected route to find the image endpoint. Do not append `/interactions` to `/openai`. For a custom relay, verify its native endpoint and forwarding of the `Api-Revision` header.
3. Click “Generate an enhancement candidate” and compare mountains, forests and coastlines with the original. Click “Use this base map” only when satisfied. If chat works but redrawing fails, keep the original and check image permissions and the endpoint path.

After accepting the enhanced image, you can save it to the local viewing cache. It will be restored when you refresh or return to the same map, with no need to generate it again. You can switch back to the procedural version in the creation mode settings without losing the saved enhanced image. Changing terrain, such as land and sea or mountains and forests, or changing the seed will suspend use of the existing enhanced image. You can still export the old package or generate a new image. Changing only place names, towns, or roads does not require redrawing the map.

**The local viewing cache is not included in a full project backup. Export the base map pack before switching devices or clearing browser data.** If saving fails, the current preview remains available and you’ll be prompted to export it. Importing a base map pack checks the terrain, art style, image format, and dimensions. Older full-image packs can still be imported in continuous painting mode, but mountains and forests are combined in the images and can’t be filtered separately. This feature is not for 3D or game publishing.

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

Before switching worlds, works, or groups, wait for the current worldbuilding or geography draft to finish saving. If saving fails, the original draft is retained and you can retry. Successfully saving another group does not clear the current draft’s save error, and an empty group does not show the previous group’s locations. If the concept map preview fails, you can retry local decoding; the original image remains intact. If saving the world rules fails, the current draft is retained. Based on [#332](https://github.com/yuanbw2025/storyforge/pull/332) and [#367](https://github.com/yuanbw2025/storyforge/pull/367).


The worldbuilding in a long fiction work serves that work. Standalone worlds in the World Engine are for archiving and reuse. You don’t need to turn a novel into a standalone world before editing its setting.
