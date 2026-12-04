<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-fiction-prompts-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span><span id="how-novel-writing-prompts-are-used-in-storyforge" class="project-doc-anchor" aria-hidden="true"></span>How novel-writing prompts are used in StoryForge {#小说-prompt-在-storyforge-中的调用方式}
::: tip Migration source
This page was migrated from the original Word prompt material to Markdown, preserving the original structure, terminology, tables and examples as closely as possible. The prompts here are creative resources and reference material on writing methods, not the sole templates run by the current StoryForge code. For actual product behavior, refer to the current repository and interface.
:::




This guide explains how to use the novel-writing prompt system in your StoryForge workflow. Each stage follows “prepare materials → run the prompt → review the results → choose what to adopt,” so that no single generation overrides all your creative decisions.

## <span id="_1-three-project-parameters" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-define-three-project-parameters-before-you-begin" class="project-doc-anchor" aria-hidden="true"></span>1. Define three project parameters before you begin {#一、开始前确定三个项目参数}

1.  **Length mode**: Long fiction, short fiction, or short-to-medium fiction.

2.  **Delivery format**: a complete manuscript, volume by volume, or an ongoing serial.

3.  **Commit to a primary genre**: Choose one primary genre and use the others as supporting genres. Do not load all the rules at once.

These three parameters determine which prompts to call next, how much context to prepare, and which rules should not be included in the current work.

## <span id="_2-stages-and-workspaces" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-how-stages-map-to-workspaces" class="project-doc-anchor" aria-hidden="true"></span>2. How stages map to workspaces {#二、阶段与工作区对应}

|                 |                                |                                |                                |
|-----------------|--------------------------------|--------------------------------|--------------------------------|
| **Stage** | **Prepare in StoryForge** | **Main prompt outputs** | **Check before adoption** |
| P00 Creative brief | Project idea, length, genre, off-limits topics | Creative assignment brief, questions to decide | Does it accurately express the author's goals? |
| P01 Organizing inspiration | Inspiration notes, reference materials, imagery and fragments | Original inspiration cards, directions for combining ideas | Are the mechanisms retained and distinctive source fingerprints removed? |
| P02 Positioning the work | Genre, target readers, desired experience | Reader promise, mechanisms that set the work apart | Is the promise specific and can it be kept? |
| P03 Story core | Candidate concepts, character ideas, ideas for the world | Central conflict, story premise, thematic question | Can it keep generating choices and consequences? |
| P04 Research for the work | Research questions, world rules, factual requirements | Factual boundaries, usable conditions, plot implications | Are established facts kept separate from creative assumptions? |
| P05 Worldbuilding | Story core, geography, institutions, rules governing abilities | Chains of cause and effect in the world, texture of everyday life, constraints | Does the setting actually affect character choices? |
| P06 Character system | Story core, pressures from the world, character drafts | Character motivations, relationships, arcs and states at each stage | Do the characters' actions support their characterization? |
| P07 Plot engine | Character goals, conditions for conflict, storylines | Escalation ladder, information matrix, intersections between storylines | Does escalation come from choices rather than coincidence? |
| P08 Whole-book structure | Story core, character arcs, direction of the ending | Turning points across the book, climax and path to payoff | Does the structure serve this particular story? |
| P09 Planning by length and format | Whole-book structure, delivery format | Volume outlines for long fiction, compression for short fiction, or a serialization plan | Are only the rules for the corresponding length enabled? |
| P10 Chapter and scene planning | Chapter's purpose, character states, foreshadowing and emotion | Chapter objectives, scene cards, chapter titles | Does every scene produce a clear change? |
| P11 Drafting the text | Chapter outline, detailed outline, continuity information and prose style | Opening chapter, continuation, dialogue, action and narration | Does the writing respect established facts in the text and character states? |
| P12 Maintaining continuity | This chapter's text and established facts | Summary, handoff, state changes, timeline | Is every change supported by evidence in the text? |
| P13 Structural revision | Whole-book outline, summaries, manuscript text and facts | Structural diagnosis, priorities and a plan for restructuring | Are the problems confirmed before rewriting? |
| P14 Language revision | Selected text, revision goals, style rules | Revisions to scenes, dialogue, point of view and pacing | Do the revisions go beyond the permitted scope? |
| P15 Reader validation | Opening chapter, excerpts, genre promise | How understanding evolves, gaps between expectations and delivery, reading risks | Are simulated judgments treated as risks rather than facts? |
| P16 Packaging and delivery | Story core, outline and chapter summaries | Book title, blurb, synopsis, tags | Does the packaging make an accurate promise while limiting spoilers? |
| P17 Prompt management | Prompts, inputs and outputs, adopted drafts and feedback | Run reviews, version comparisons and tests | Do multiple types of examples support the version upgrade? |

## <span id="_3-minimum-prose-context" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-minimum-information-packet-for-drafting-the-main-text" class="project-doc-anchor" aria-hidden="true"></span>III. Minimum information packet for drafting the main text {#三、正文写作需要的最小信息包}

When generating the chapter text, prioritize preparing material directly relevant to this chapter:

1.  This chapter’s objectives and detailed outline.

2.  Reconcile the previous chapter’s ending and the chapter handoff with the previous chapter’s plan.

3.  Summaries of recent chapters and relevant passages from farther away in the manuscript.

4.  Characters who appear, relationships, current status, and confirmed facts.

5.  World rules, locations, items, and ability limits relevant to this chapter.

6.  Foreshadowing and storylines to develop or avoid resolving prematurely.

7.  Position in time, order of actions, and who holds key items.

8.  The author’s writing style requirements and any necessary examples of how the characters speak.

When there’s too much information, rank it by relevance to the current chapter, certainty of the facts, and the consequences of getting them wrong. Don’t just keep the most recent text, and don’t indiscriminately cram the entire work into a single call.

## <span id="_4-four-prompt-types" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-handling-the-four-types-of-prompts" class="project-doc-anchor" aria-hidden="true"></span>4. Handling the four types of prompts {#四、四类-prompt-的处理方式}

### <span id="generation" class="project-doc-anchor" aria-hidden="true"></span><span id="generative" class="project-doc-anchor" aria-hidden="true"></span>Generative {#生成型}

First generate candidates, then check their structure, facts and format. The author decides which to accept. This applies to the story premise, worldbuilding, characters, outlines and prose.

### <span id="extraction" class="project-doc-anchor" aria-hidden="true"></span><span id="extractive-type" class="project-doc-anchor" aria-hidden="true"></span>Extractive type {#抽取型}

Require each result to be traceable to evidence in the main text, and list any conflicts separately. Applies to chapter summaries, character states, items, timelines, and foreshadowing.

### <span id="diagnosis" class="project-doc-anchor" aria-hidden="true"></span><span id="diagnostic-type" class="project-doc-anchor" aria-hidden="true"></span>Diagnostic type {#诊断型}

By default, the output only lists issues, evidence, impact, and suggested fixes. It does not directly change story facts. Use it for structural editing, continuity checks, and reader validation.

### <span id="revision" class="project-doc-anchor" aria-hidden="true"></span><span id="revision-type" class="project-doc-anchor" aria-hidden="true"></span>Revision type {#修订型}

Keep the original draft, define the revision goals and the scope of allowed changes, then compare the before and after versions before confirming that the revision should be written back. Suitable for large-scale restructuring, scene rewrites, and language revisions.

## <span id="_5-recommended-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-recommended-call-sequence" class="project-doc-anchor" aria-hidden="true"></span>5. Recommended call sequence {#五、推荐调用路线}

### <span id="new-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="create-a-long-fiction-project" class="project-doc-anchor" aria-hidden="true"></span>Create a long fiction project {#新建长篇}

P00 → P02 → P03 → P05/P06/P07 loop → P08 → P09L → P10/P11/P12 loop → P13/P14/P15 → P16

### <span id="serial-longform" class="project-doc-anchor" aria-hidden="true"></span><span id="serialized-long-fiction" class="project-doc-anchor" aria-hidden="true"></span>Serialized long fiction {#连载长篇}

Enable P09R in the long fiction workflow. Serialization parameters affect only reader payoffs, installment breaks and production pace. They do not override character logic, world rules or facts established in the main text.

### <span id="short-fiction" class="project-doc-anchor" aria-hidden="true"></span>Short fiction {#短篇}

P00 → P01/P03 → P09S → P10 (streamlined) → P11 → P14/P15 → P16

### <span id="existing-prose-revision" class="project-doc-anchor" aria-hidden="true"></span><span id="revising-existing-manuscript-text" class="project-doc-anchor" aria-hidden="true"></span>Revising existing manuscript text {#已有正文修订}

P13 Big-picture diagnosis → P12 Continuity audit → P14 Targeted revision → P15 Read-through validation → P16 Packaging

## <span id="_6-adoption-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-principles-for-accepting-results" class="project-doc-anchor" aria-hidden="true"></span>6. Principles for accepting results {#六、结果采纳原则}

1.  Confirmed facts in the main text take precedence over older plans and genre conventions.

2.  The author’s explicit decisions take precedence over suggestions from the AI.

3.  Confirm structured results separately for each target, such as characters, relationships, foreshadowing, or timelines, rather than using a single block of free text to modify multiple areas at once.

4.  Conflicting, missing, or uncertain items go to review first; don’t automatically fill them in as facts.

5.  Keep the original versions of the main text and key setting details before writing changes back, so you can compare and revert them.

6.  For works with multiple worlds, timelines, or points of view, you must confirm that the result falls within the correct scope for world, time, and characters.

## <span id="_7-common-mistakes" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-common-errors" class="project-doc-anchor" aria-hidden="true"></span>7. Common errors {#七、常见错误}

- Jumping straight into batch generation of chapters before the story core is stable.

- Indiscriminately cram all worldbuilding, character, and historical material into every call to generate manuscript text.

- Run multiple tasks at the same time that modify the same character or chapter.

- Write diagnostic recommendations directly back into the project as facts.

- The rules for long fiction, short fiction, and serialized fiction are all enabled at the same time.

- Only check whether the copy reads well; do not check causality, continuity, or which records own the fields.

- Failing to update character states, the timeline, and future plans after revising the main text.

## <span id="_8-completion-standard" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-completion-criteria" class="project-doc-anchor" aria-hidden="true"></span>8. Completion criteria {#八、完成标准}

A prompt call is complete only when the input scope is clear, the output format is complete, no facts have been changed without authorization, conflicts are flagged, the result falls within the correct project scope, the author has decided whether to accept or discard it, and the information that later work depends on has been updated to match.
