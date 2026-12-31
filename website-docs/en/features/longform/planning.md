<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="longform-settings-characters-and-story-design" class="project-doc-anchor" aria-hidden="true"></span><span id="long-fiction-setting-characters-and-story-design" class="project-doc-anchor" aria-hidden="true"></span>Long fiction: Setting, characters, and story design {#长篇-设定、人物与故事设计}

## <span id="fill-in-one-aspect-of-a-character" class="project-doc-anchor" aria-hidden="true"></span>Fill in one aspect of a character {#只补人物的一个维度}

1. Open an existing character under Characters and relationships and read their saved history. If they lost a letter and you only want to add their immediate goal, select just the goal field.
2. To change the writing style, check the active character completion template in the prompt library before starting. In node mode, check the template selected on the node. Editing a template later does not change a running task.
3. Compare the proposal with the record. “Find the letter” is a goal. “Found the letter” changes a fact. Edit and adopt the proposal, then reopen the character card to check both fields. If the source changed while you waited, reload it before deciding whether to generate again.

## <span id="detailed-chapter-outlines-continue-after-confirmation-fails" class="project-doc-anchor" aria-hidden="true"></span>Detailed chapter outlines: continue after confirmation fails {#精细生成章纲-确认失败后继续}

Select the volume under Outlines and chapter plans, open Generate all chapters in this volume → Detailed generation, review the settings and confirm. If the volume summary, work, language or source revision changes during source reading, startup stops while the settings panel and diagnostics remain. Save and reread the current material, check the volume and settings again, then explicitly confirm. The old confirmation is not resent automatically. Canceling, changing volumes or leaving the page prevents late results from starting the old task.

## <span id="a-minimal-preparation-you-can-fill-in" class="project-doc-anchor" aria-hidden="true"></span><span id="minimal-preparation-a-template-to-fill-in" class="project-doc-anchor" aria-hidden="true"></span>Minimal preparation: a template to fill in {#一套可照着填写的最小准备}

Take “the daughter returns to the old platform before the downpour” as an example. First make sure these fields support one another, then expand the world:

1. **Work overview:** Enter the title, synopsis, genre, and target length. First confirm which work is active; this is not the name of the workspace folder.
2. **Inspiration and direction:** Enter the ideas you already have and distinguish what you’re still exploring from what you’ve already settled on. When you use actions such as organizing, comparing, or developing ideas further, ask only for what’s missing at that step. Review the proposed result, then explicitly accept it if you want to adopt it.
3. **Story core:** Write down whom the protagonist must go back to find, why she has to return now, what stands in her way, what she stands to lose if she fails, and what choice she must make in the end.
4. **Writing rules:** Write conditions you can verify, such as “limited third person; present only information available to the daughter; don’t reveal the father’s whereabouts in Chapter 1.” Rules constrain generation; they don’t replace the plot.
5. **Character generation and character pages by category:** Create the characters who appear in the story first, then check their names, motivations, and backstories on the pages for main characters, supporting characters, NPCs, or passersby. When filling in details, select only the fields you want to change this time to avoid overwriting anything already settled.
6. **Relationship map:** Find the right two characters and record the relationship and tension as they actually are, for example, “They don’t contact each other, but both still have the other’s key.” Check the direction and description; don’t use a single “relative” label in place of the whole relationship.
7. **World and setting:** Add only the geographical, social, and historical details this chapter needs: the train service, the time of high tide, the platform location, and the missed appointment. Use the historical timeline for background history and the story timeline for events in the manuscript. Don’t mix them up.
8. **Story and chapter outlines:** Turn the details above into an objective for Chapter 1, then move on to detailed scene outlines and the manuscript. If a setting detail is missing, go back and add that detail; there’s no need to generate the whole encyclopedia first.

After editing each authoritative field, wait for the save to succeed. For AI content, review the candidate before explicitly accepting it. This round of preparation is complete only once you can reopen the relevant character or story core and read the content there. Add power systems, maps, and multiple worlds only if the work really needs them.


## <span id="confirming-that-edits-were-saved" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-check-that-your-edits-were-saved" class="project-doc-anchor" aria-hidden="true"></span>How to check that your edits were saved {#编辑后怎样确认保存}

Fields with save confirmation, such as work details, characters, world settings, and outlines, retain your current input while you edit and show “Saving…”. Finish composing text with your input method before switching. If a save error occurs, don’t close the current page. Keep your input, click “Retry save” for that field, and make sure the error disappears. If an edit elsewhere causes a conflict, check the newer record first instead of repeatedly overwriting it. If a source text field has a problem, its data is retained and editing is paused for that field. Follow the recovery instructions first.

The author still needs to explicitly save or adopt proposed outlines and detailed outlines. The work’s official fields, the candidates, and the original model responses are kept separately. Before refreshing, check the save result, then return to the original work to verify the content. Text appearing in an input field doesn’t mean it has been saved to disk. See [PR #215](https://github.com/yuanbw2025/storyforge/pull/215) for the related fix.


This page corresponds to “Inspiration and References,” “World and Setting,” “Story Design,” and “Characters and Relationships” in the Long fiction workbench.

## <span id="start-with-what-drives-the-story" class="project-doc-anchor" aria-hidden="true"></span><span id="first-decide-what-will-move-the-story-forward" class="project-doc-anchor" aria-hidden="true"></span>First decide what will move the story forward {#先确定推动故事的内容}

In “Story Core,” clearly lay out the protagonist, their goal, what stands in their way, what’s at stake, and the main plot. The worldbuilding serves the story. If you provide only an encyclopedia of background information and no character actions, the generated text may do little more than introduce the setting.

In “Writing Rules,” add the point of view, writing style, tone, prohibitions, and consistency requirements. A specific constraint like “Don’t change the protagonist’s identity” is easier to check than “Make the writing better.”

The source version that includes [PR #141](https://github.com/yuanbw2025/storyforge/pull/141) offers optional elements for system-based fiction. Go to “Story Design → Writing Rules → System Fiction Elements” and fill in the protagonist’s situation and goals, system mechanics, rewards and progression, limits and costs, and opposing forces and relationships. You still select the genre in “Work Overview.” Check the box to enable the feature, click “Save Elements,” and look for the save confirmation. You can leave any field blank. Turning the feature off keeps the original text. Planned rewards do not automatically become acquired items, and they do not replace the prompt template you chose.


## <span id="start-from-an-idea-or-existing-material" class="project-doc-anchor" aria-hidden="true"></span><span id="start-with-inspiration-or-existing-material" class="project-doc-anchor" aria-hidden="true"></span>Start with inspiration or existing material {#从灵感或已有材料开始}

Use “Work Backward from an Idea” for brief ideas, “Document Import” for long source texts, and “Project References and Analysis” for reference works. See [Imports and References](/en/guides/import) for what each option is for.

Review AI-proposed setting details before adopting them. Do not take characters and plots unique to reference works and use them directly as your own original material.

## <span id="worlds-and-locations" class="project-doc-anchor" aria-hidden="true"></span>Worlds and locations {#世界与地点}

Maintain rules for reality and fantasy, the world’s origins, its natural and cultural environments, its system of powers, and its historical timeline as needed. Use the location library and maps to show spatial relationships, and the story timeline to track the order in which plot events actually occur.

For a work set in multiple worlds, also define the scope of each world and how the passages connect them. Placing a record in the wrong world affects which reference material is retrieved later; check the current world before editing.

When multiple story progression or traversal records are still unnamed, they are distinguished by record identity when the data is read. Their contents are not flagged as conflicting merely because they belong to the same category. Existing names are still checked for conflicts under the original rules. If you encounter a genuine duplicate or contradiction, review the corresponding records before continuing generation.

## <span id="where-to-edit-power-systems" class="project-doc-anchor" aria-hidden="true"></span><span id="where-to-edit-the-power-system" class="project-doc-anchor" aria-hidden="true"></span>Where to edit the power system {#力量体系在哪里编辑}

In the Long fiction workspace, go to “World and Setting → World Origins → Power System”. Maintain the system overview, rule details, and rank entries on the same page. The rule details include the system name, description, list of ranks, and cultivation constraints. The World Engine’s “World Setting” also uses this entry point.

The old standalone “Power System” navigation entry has been hidden. Old links now take you to the Powers page under World Origin. Existing overviews, rule details, and record identities are retained and do not automatically overwrite one another. If the overview and details disagree, check them before making changes. For works with multiple worlds, select the current world before editing its rules.

## <span id="characters-and-relationships" class="project-doc-anchor" aria-hidden="true"></span>Characters and relationships {#人物与关系}

Organize characters into main characters, supporting characters, NPCs, and passersby. Fill in motivations, personality traits, goals, weaknesses, past experiences, and relationships that can influence their actions. When filling out a character, check the selected fields and keep what has already been established.

The relationship network helps you understand how characters are connected. When new relationships emerge or what characters know changes in the main text, review the corresponding candidates. Don’t assume that editing a character bio updates the entire history.

## <span id="a-practical-preparation-checklist" class="project-doc-anchor" aria-hidden="true"></span>A practical preparation checklist {#一次可执行的准备清单}

- The chapter has a goal that can be expressed through action.
- The key characters’ goals conflict with or constrain one another.
- The locations and rules needed for the chapter are clear.
- The writing rules do not impose contradictory requirements.
- The AI candidates for this round have been confirmed.

Next: [Outline, Detailed Outline, and Manuscript](/en/features/longform/writing).

## <span id="november-29-history-overview-timeline-and-independent-keyword-drafts" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-historical-overview-timeline-and-standalone-keyword-drafts" class="project-doc-anchor" aria-hidden="true"></span>November 29: Historical overview, timeline, and standalone keyword drafts {#_11月29日-历史总述、时间轴和独立关键词草稿}

In “Worlds and Setting → Historical Timeline”, select the current world and section. The overview is read-only. If there are multiple worlds, make an explicit selection even if there is only one section; the selection from the previous work is not carried over. The historical overview, chronology, finalized event text, event impact, creative notes, and long-form keyword entries support safe Markdown. Edit the source directly; reading view resumes only after a successful save. If saving fails, your input is retained (#698/#739/#803).

You can draft the overview and timeline separately. For either one, expand “Current template” to adjust the approach for this draft. “More history drafting options → Draft the history overview and timeline together” generates two candidates at once. Neither is selected by default, and you can edit or adopt each one independently. Selecting only the overview leaves the timeline unchanged, and the timeline does not automatically convert existing events. Refreshing restores the original candidates. If a source changes, check the candidates again (#808/#811/#837).

You can draft a timeline from scratch or add events to it. Edit events individually and tick the ones you want to add. For “Connect two events,” first specify a distinct start and end event. Only the selected candidates are added; the two original events remain unchanged. “Improve this event with AI” keeps the original entry fixed and writes only to the fields you select. Leave the numeric year blank if it is unspecified; only an explicit 0 marks the origin. Relative and fictional dates stay as text. The system does not infer years or chronology from free text (#812/#817/#839/#842).

In “Recommended keywords,” select multiple suggestions, then add them to “Organize keyword drafts.” The reasons for the recommendations are not automatically entered as your creative notes. For each draft, enter its name, category, period, time, location, entry content, and creative direction separately. Deselecting a draft keeps its text; deletion can be undone. Drafts with the same name are not merged automatically. You can generate entry content in bulk or one field at a time. Once you confirm the selected fields, they go into the drafts first; you then explicitly create the selected keywords as final entries. For existing keywords, you can separately refine the content, creative direction, time range, location, and brainstorming ideas. Unselected fields remain unchanged (#823/#825/#830/#835/#853).

In the candidate window, Tab cycles within the window. Esc saves edits before closing it, but does not close it while you are composing Chinese text. Saving the draft to disk and accepting the candidate into the official setting are shown separately. If saving fails, retry first; do not click Generate repeatedly. For the separate world engine entry point, see [World Engine](/en/features/world-engine). These slices do not automatically constitute full acceptance of the entire history initiative.


## <span id="november-27-follow-up-generate-and-adopt-a-work-cover" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-update-generate-and-accept-a-cover-on-the-work-card" class="project-doc-anchor" aria-hidden="true"></span>November 27 update: Generate and accept a cover on the work card {#_11月27日追加-在作品卡片生成和采用封面}

In Settings, first select the saved official Agnes connection under “Work Cover Image Connection”; the current recipe uses `agnes-image-2.1-flash`. Return to the Long fiction library, expand “AI Cover” on the work’s card, enter a prompt (up to 8,000 characters), review “What data will be sent for generation,” then click “Generate.” Only the current work’s title, synopsis, genre, and this prompt are sent. The manuscript is neither read nor sent. A successful text connection test does not mean you already have image permissions, and generation may incur charges. You can still upload an existing image manually.

Returned images are initially marked “Not adopted.” Review the image, then click “Use as cover” to add it to the current work. “Keep old cover” leaves the original image unchanged. To be eligible for adoption, an image must not exceed 5 MiB or 20 million pixels and must meet the encoding limits. If the operation fails, the old cover and your input remain available. “Stop waiting” does not mean the server has canceled the operation.

If a response or raw response is already available, continue local recovery with “Recover returned image” or “Recover image from saved raw response” instead of generating the image again. If an image from an earlier input arrives late, select “View saved image” before deciding whether to accept it. If the outcome is unknown, “Generate a new image” sends a separate request that may incur a charge. A full backup includes the cover image, candidates, and source evidence. Based on [#685](https://github.com/yuanbw2025/storyforge/pull/685); the evidence reviewed in this round for offline recovery of actual images from previous runs does not demonstrate new online image generation or establish that the artwork passed quality review.

Long text registered for story core, character, and outline candidates can also be read safely as Markdown. Clicking it still opens the original candidate editor for changes. To return to reading mode, wait until the candidate itself has been saved. If saving fails, the source text is retained and you can retry. Sync your input before switching to the raw structure, removing an item, or adopting or rejecting a candidate. Finish composing any Chinese text before proceeding. A candidate in reading mode still has to be explicitly adopted before it is written into the work. Switching back to reading mode does not count as adoption. Based on #696.


## <span id="november-27-save-inspiration-template-versions-per-work" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-save-inspiration-template-versions-for-your-work" class="project-doc-anchor" aria-hidden="true"></span>November 27: Save inspiration template versions for your work {#_11月27日-为作品保存灵感模板版本}

Open Inspiration Reverse Engineering for a single world or multiple worlds, then expand “Current Template,” which is collapsed by default. Under “Template Version,” choose a built-in template or one of your own, then adjust the parameters and “Temperature.” Settings are saved separately for single-world mode, multi-world mode, and each work. Wait for “Saving…” to disappear before generating. The pinned version shown on the page is used in the actual generation request and can still be retrieved after a refresh. Based on #581/#682.

“Follow the latest default template” keeps up with changes to this module’s default. Your first edit pins the version you see. “Save as my version” saves and uses the current content; “Resume following the default” returns to the default selection. Temporary edits to the System and User texts belong to the draft for the current work and module. If you switch templates and see “Text draft from another template version, not yet applied,” review it first, then explicitly select “Apply to the current template” or “Clear the text draft.” This persistence applies to reverse inference for one or multiple worlds. Preparatory actions such as organizing, comparing, and exploring in more depth continue to use their own existing configurations.

If configurations conflict or are corrupted, the original record is retained. First copy any temporary text you want to keep, then use “Reload and discard unsaved configuration” to check the latest record. Do not repeatedly save as a new copy or overwrite it. Renaming, editing or deleting a global template, or reusing its ID during import, does not replace a pinned content version. Resuming an old task still uses the request frozen at the time.

## <span id="november-25-outline-story-core-and-inspiration-capacity" class="project-doc-anchor" aria-hidden="true"></span>November 25: Outline, story core, and inspiration capacity {#_11月25日-大纲、故事核心与灵感容量}

The copilots for outlining, whole-volume planning, replanning, storylines, the story core, inspiration, and writing rules no longer automatically use the old low output estimates as caps when dispatching requests. Explicit limits set by the author or the template and existing skill checks still apply. Batch detailed outlining saves proposals chapter by chapter. On resuming, first verify the completed chapters, then continue with the unfinished ones without resending any completed chapter. The ability to produce longer plans does not mean that writing the full volume is complete or that it has passed literary quality review. Based on #602/#604/#605/#606/#607/#611; see [Usage](/en/guides/token-cost) for specific costs.

## <span id="november-23-complete-plans-and-long-candidates" class="project-doc-anchor" aria-hidden="true"></span><span id="november-23-complete-plan-and-long-candidate" class="project-doc-anchor" aria-hidden="true"></span>November 23: Complete plan and long candidate {#_11月23日-完整计划与长候选}

The new main agent’s plans, dependencies, long instructions, and summaries are no longer cut off at the old fixed limits. Checks for missing dependencies, cycles, authorization, and fields remain in place. For long-form prose candidates already returned in full, the original response and the author’s edits are retained, and the content remains consistent when restored after a refresh or accepted by the author. The old caps of 120,000 and 200,000 characters no longer apply. A longer target length specified in a prompt must still be a positive integer that can be represented reliably; it does not guarantee the service’s actual output capacity or literary quality. Legacy finite budgets and separate review and revision settings continue to follow the original contract. Based on #565/#569/#573.

The sizing buttons inside the input area are still part of the editor. Moving focus to them with Tab does not trigger saving on exit. To finish editing, click a heading or a navigation control outside the area and check the actual save notification. Once in the natural field reading view, use “Edit source” to make further changes. If saving fails, the draft is retained. Explicitly retry first rather than clearing the data. Verify against the current behavior documented in #576/#577.

## <span id="november-21-preparation-actions-and-story-core" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-preparatory-steps-and-the-core-of-the-story" class="project-doc-anchor" aria-hidden="true"></span>November 21: Preparatory steps and the core of the story {#_11月21日-准备动作与故事核心}

When preparing long fiction, choose what you need now: organizing material, comparing directions, or developing selected parts. You can leave the creative direction undecided or define it. There’s no need to do a full reverse analysis every time. Once edited and confirmed, the changes are saved in a preparation version of the same work without automatically rewriting the world, characters, story core, or synopsis. Full reverse analysis still runs in single-world or multi-world mode. Based on #526/#531.

For each of the seven story core fields, preview the method by field and operation. The panel, copilot, and default calls use the same prompt library configuration. Templates activated by the author and the current System/User edits are included in the actual request. Previously edited built-in templates and user templates are retained. The story core no longer uses the old fixed lengths for requirements and candidates, but is still subject to actual service capacity, the author’s output preferences, and source permissions. Budgets have not been removed from every module. Based on #556.

The Culture page no longer duplicates the history link. Use “World and setting → Historical timeline” as the primary route to history. Existing records and manual access in compatibility mode remain available; nothing is deleted automatically. Top-level navigation for Long fiction has been narrowed, while the mobile navigation drawer works as before. Based on #539/#540/#559.

## <span id="november-19-library-setting-layout-and-input-sizes" class="project-doc-anchor" aria-hidden="true"></span><span id="november-19-work-library-worldbuilding-layout-and-input-field-sizes" class="project-doc-anchor" aria-hidden="true"></span>November 19: Work library, worldbuilding layout, and input field sizes {#_11月19日-作品库、设定布局与输入尺寸}

The works library shows the existing cover or a placeholder image, wraps long book titles, and organizes summaries into levels. Secondary actions are under “More actions.” In the cover editor, uploading only previews the image; the current work is updated only when you explicitly save. This iteration does not provide access to full AI cover generation. Based on #480.

In step-by-step long fiction, the World Rules, Origins, Nature, Culture, and History pages use more compact layouts for repeated headings and toolbars, and candidates use the available width. You can resize the setting text, source text, candidates, and raw structure by dragging the corner handle or using the keyboard or size buttons, and restore automatic sizing. Numeric dimensions are recorded locally; narrow screens only constrain the display. When you switch works, the previous layout is kept separate. IME input, retention of input when saving fails, and candidate adoption follow the existing workflow. Based on #504/#505.

When there are many chapter outlines, AI suggestions for writing rules and worldbuilding are no longer incorrectly rejected because of a missing working-state compression declaration. The source and the author’s confirmation are still checked. Based on #485.

## <span id="november-17-deletion-feedback-for-historical-events-and-keywords" class="project-doc-anchor" aria-hidden="true"></span><span id="november-17-feedback-on-deleting-historical-events-and-keywords" class="project-doc-anchor" aria-hidden="true"></span>November 17: Feedback on deleting historical events and keywords {#_11月17日-历史事件与关键词删除反馈}

When deleting a historical event or keyword in “World & Setting → Historical Timeline,” check the record first, then confirm the deletion. If the storage operation fails, the panel displays an error and the original record remains. Read the message, verify that the record is still there, then retry from the same panel. Treat the record as removed only after the deletion succeeds. Do not clear site data to resolve the issue. Based on [PR #463](https://github.com/yuanbw2025/storyforge/pull/463).

## <span id="november-13-saving-recovery-and-usage-checks" class="project-doc-anchor" aria-hidden="true"></span><span id="november-13-checking-saving-restoration-and-use" class="project-doc-anchor" aria-hidden="true"></span>November 13: Checking saving, restoration, and use {#_11月13日-保存、恢复与使用核对}

For multi-volume chapter outlines, first review the actual proposals for each volume and chapter, then accept the ones you select. After rejection or interruption, return to the original proposals and continue working through them; do not treat saved selections as newly generated content. Detailed outline proposals retain the author’s current edits, and the same content is used whether they are accepted immediately or after a refresh. After editing a character or worldbuilding proposal, wait for the save result before accepting it. If saving fails, the input is retained, and concurrent confirmations of characters with the same name allow only one successful write. Based on [#346](https://github.com/yuanbw2025/storyforge/pull/346), [#399](https://github.com/yuanbw2025/storyforge/pull/399), and [#411](https://github.com/yuanbw2025/storyforge/pull/411).
