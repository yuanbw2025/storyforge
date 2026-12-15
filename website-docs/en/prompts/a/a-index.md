<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="fiction-prompt-system-index-and-invocation-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="novel-prompt-system-master-index-and-invocation-workflow" class="project-doc-anchor" aria-hidden="true"></span>Novel prompt system: master index and invocation workflow {#小说-prompt-体系总目录与调用路线}
::: tip Migration source
This page was migrated from the original Word prompt assets to Markdown, preserving the original structure, terminology, tables, and examples as closely as possible. These prompts are creative assets and methodological references, not the sole runtime templates in the current StoryForge code. For actual product behavior, refer to the current repository and interface.
:::




This directory brings together ready-to-use prompts for every stage of fiction writing and offers guides on how to use them for long fiction, short fiction, serialized fiction, and works of different genres. The core collection includes 3 methodology documents, 30 prompt documents organized by stage and genre, and 118 ready-to-use prompt units.

## <span id="forge-writing-workshop-start-with-one-concrete-problem" class="project-doc-anchor" aria-hidden="true"></span><span id="storyforge-writing-workshop-start-with-a-specific-problem" class="project-doc-anchor" aria-hidden="true"></span>StoryForge Writing Workshop: Start with a specific problem {#熔炉写作工坊-从一个具体问题开始}

There are 28 additional original workshop templates in-app to supplement main-text drafting, partial revisions, and reducing AI flavor. Open 'Prompt Library', select 'Furnace Writing Workshop' in the scope field, or search for 'continuation', 'dialogue', or 'remove-AI-flavor'. New templates are inactive by default and do not affect existing selections.

- Just an idea: Choose “Start with one sentence.” You don’t need to fill in complete character profiles or worldbuilding details.
- Ready to write the draft: Choose “Scene card” or “Draft scene by scene,” and specify the goal and where to stop writing.
- Mechanical prose: Start with “AI-style checkup” to pinpoint the problems, then choose a light edit faithful to the original, work on groups of sentences, details, or dialogue as needed. You don’t have to run them all.
- Finished a chapter: Choose “Accurate handoff,” check what the characters know against what actually happened, then move on to the next chapter.
- Ready to publish: Use the blind-reading check and the title and synopsis tools to see whether you’re promising more than the story delivers.

In the workflow node, select the corresponding prompt module, specify the name under “Template for this node,” and enter the material. When connecting upstream output, set the target variable to `text`. These Workshop templates process the material you explicitly provide; they don’t automatically read the entire work. Use the node’s “Instructions for AI” to specify the writing style, facts that must not change, and the character count.

Once activated in the library, the four “Make prose sound less AI-like ·” templates can also be used with the tool for making prose sound less AI-like. They return only the revised prose. Templates for diagnostics, style analysis, and similar tasks return reports and should be run separately in the workflow. You can clone the templates into “My templates” and then rewrite their requirements. Making prose sound less AI-like means improving the writing, not evading AI detection or replacing the author’s own style.

## <span id="_1-read-first" class="project-doc-anchor" aria-hidden="true"></span><span id="_1-read-before-use" class="project-doc-anchor" aria-hidden="true"></span>1. Read before use {#一、使用前先读}

1.  [Master blueprint: Novel-writing stages and prompt system](https://www.kdocs.cn/wiki/l/0lcaOQZ5TDCnm7)

2.  [Methodological foundations: Principles of prompt design for novel writing](https://www.kdocs.cn/wiki/l/0lcnWdWlcvxF0Y)

3.  [Quality standards: prompt asset structure, quality gates, and testing](https://www.kdocs.cn/wiki/l/0lcjNuozzqZhuT)

4.  [User guide: How to run novel-writing prompts in StoryForge](https://www.kdocs.cn/wiki/l/0lci69zHlY9GkZ)

## <span id="_2-project-definition-and-story-core" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-project-kickoff-and-the-core-of-the-story" class="project-doc-anchor" aria-hidden="true"></span>2. Project kickoff and the core of the story {#二、立项与故事核心}

|          |                                                                        |                                   |                                |
|----------|------------------------------------------------------------------------|-----------------------------------|--------------------------------|
| **Phase** | **Document** | **When to use it** | **Main outputs** |
| P00 | [Creative Brief and Gap Assessment](https://www.kdocs.cn/wiki/l/0lcvKwfPJwKHzX) | You have only scattered ideas or conflicting requirements | Creative brief, key constraints, and open decisions |
| P01 | [Sorting Mixed Materials and Creating Original Inspiration Cards](https://www.kdocs.cn/wiki/l/0lce4t4aMBDEXR) | You have gathered a large volume of inspiration, reference material, or raw prompts | Original inspiration units, clusters, and ways to combine them |
| P02 | [Subject Matter, Reader Promise, and Differentiation](https://www.kdocs.cn/wiki/l/0lckAt1Kt5Lcju) | You need to determine who the work is for and what experience it offers | Primary promise, genre boundaries, and ways to set the work apart |
| P03 | [Concept Selection and Premise Stress Testing](https://www.kdocs.cn/wiki/l/0lcv5vujtgLxtN) | You have several story ideas or the story’s core is still unsettled | Comparison of options, stress testing, and the story’s core |
| P08 | [Choosing a Structural Model and Planning Turning Points Across the Book](https://www.kdocs.cn/wiki/l/0lcgOj5DpfxyOR) | The story’s core is set and you are ready to plan the whole book | Choice of structure, major turning points, and a retrospective check of the ending |

Recommended call sequence: P00 → P01 (if materials are available) → P02 → P03 → P08. If you find at any stage that an assumption has changed, you can go back and make revisions. You do not have to finalize everything in one pass.

## <span id="_3-research-world-character-and-plot-engine" class="project-doc-anchor" aria-hidden="true"></span><span id="iii-research-world-characters-and-plot-engine" class="project-doc-anchor" aria-hidden="true"></span>III. Research, world, characters, and plot engine {#三、研究、世界、人物与剧情发动机}

| | | | |
|---|---|---|---|
| **Stage** | **Document** | **Prompt count** | **Main uses** |
| P04 | [Toolkit for Factual Boundaries and Fiction Research](https://www.kdocs.cn/wiki/l/0lcsPjwj2jXbUp) | 3 | Research questions, factual determinations, turning facts into plot |
| P05 | [Toolkit for Causal Worldbuilding and Consistency](https://www.kdocs.cn/wiki/l/0lciJZgiDGrjSI) | 4 | Minimal world, causal chains, texture of everyday life, checks for gaps |
| P06 | [Toolkit for Character Motivation, Relationships, and Arcs](https://www.kdocs.cn/wiki/l/0lcnVCh5mVZq2l) | 4 | Character motivation, adversarial relationships, supporting character networks, status at each stage |
| P07 | [Toolkit for Conflict Escalation, Information Reveals, and Interwoven Plotlines](https://www.kdocs.cn/wiki/l/0lchvAc71vXh2t) | 4 | Plot engine, escalation, information matrix, collisions between plotlines |

Worlds, characters, and plots can work in a cycle: conditions in the world change what characters choose, those choices change the consequences of events, and the new consequences in turn lead to revisions to the world and the plan.

## <span id="_4-length-and-delivery-branches" class="project-doc-anchor" aria-hidden="true"></span><span id="iv-length-and-delivery-branches" class="project-doc-anchor" aria-hidden="true"></span>IV. Length and delivery branches {#四、篇幅与交付分支}

- Long fiction: [Volume-level promises, multiple plotlines, and the middle](https://www.kdocs.cn/wiki/l/0lclzQxBupSgH2), 4 prompts.

- Short fiction: [Unity of effect, compression, and endings](https://www.kdocs.cn/wiki/l/0lcaficbEhnJ0q), 4 prompts.

- Add-on layer for serialized fiction: [Reader payoff, breakpoints, and production](https://www.kdocs.cn/wiki/l/0lcuWWvLPvKY5r), 4 prompts, enabled only for serialized fiction.

Choose either long fiction or short fiction as the main structure; serialization is an additional production layer, not a third story structure.

## <span id="_5-chapters-prose-and-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-chapters-scenes-prose-and-continuity" class="project-doc-anchor" aria-hidden="true"></span>5. Chapters, Scenes, Prose, and Continuity {#五、章场、正文与连续性}

1.  [P10 Chapter function, scene turns, and emotion](https://www.kdocs.cn/wiki/l/0lco2UQN2VkW8B): 5 prompts, including chapter title design.

2.  [P11 First Chapter, Continuation, Dialogue, Action, and Narration](https://www.kdocs.cn/wiki/l/0lcowtLGm5Uaiw): 6 prompts.

3.  [P12 Chapter memory, facts, state, timeline, and foreshadowing](https://www.kdocs.cn/wiki/l/0lcb9Pb2ZYmLZG): 6 prompts.

Recommended cycle: chapter task → scene cards → manuscript text → chapter memory and state changes → plan reconciliation → next chapter. Update continuity information after confirming each chapter rather than waiting until the entire book is finished to catch up.

## <span id="_6-revision-and-reader-validation" class="project-doc-anchor" aria-hidden="true"></span>6. Revision and reader validation {#六、修订与读者验证}

|          |                                                                                |               |                                      |
|----------|--------------------------------------------------------------------------------|---------------|--------------------------------------|
| **Stage** | **Document** | **Prompt count** | **Usage guidelines** |
| P13 | [Developmental editing, causality, characters and endings](https://www.kdocs.cn/wiki/l/0lcrcINW2KGfVl) | 5 | Address story-level issues first; diagnose before rewriting |
| P14 | [Scenes, dialogue, point of view, pacing and targeted rewriting](https://www.kdocs.cn/wiki/l/0lcoTlvRqcNpQc) | 6 | Specify what may be changed |
| P15 | [Blind reading of the first chapter, delivering on expectations and simulated beta reading](https://www.kdocs.cn/wiki/l/0lcn1jW5gNO3Zj) | 5 | Use to spot potential problems for readers, not to replace feedback from real readers |

Recommended order: P13 → restructure according to the chosen route → P14 → P15 → make targeted revisions to address confirmed issues.

## <span id="_7-packaging-and-prompt-management" class="project-doc-anchor" aria-hidden="true"></span>7. Packaging and prompt management {#七、包装与-prompt-管理}

- [P16 Book titles, blurbs, synopses, tags, and submissions](https://www.kdocs.cn/wiki/l/0lcoiRJH3ih5wT): 5 prompts.

- [P17 Run Review, Version Evaluation & Prompt Generation](https://www.kdocs.cn/wiki/l/0lchNxFtsnUcEG): 5 prompts.

A spoiler-free introduction and a full plot synopsis serve different purposes and cannot replace each other. Prompt version upgrades should be validated on several types of examples.

## <span id="_8-genre-specialties" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-type-specific-topics" class="project-doc-anchor" aria-hidden="true"></span>8. Type-specific topics {#八、类型专项}

| | | | |
|---|---|---|---|
| **Type** | **Document** | **Prompt count** | **Key points for use** |
| Fair-play mystery | [Solution, clues, misdirection, and reveal](https://www.kdocs.cn/wiki/l/0lcnEVcYBznb7n) | 5 | Readers have access to the key evidence |
| Romance | [Relationships, attraction, obstacles, intimacy, and resolution](https://www.kdocs.cn/wiki/l/0lcfRKxjIgrIrX) | 5 | Distinguish genre romance, stories about love, and romantic subplots |
| Progression | [Abilities, resources, challenges, and costs](https://www.kdocs.cn/wiki/l/0lcv0YybfYKSHC) | 5 | Make progress perceptible, show how gains are earned, and introduce new constraints |
| Historical fiction | [Historical anchors, period texture, and invented history](https://www.kdocs.cn/wiki/l/0lccHlCMH3NYnz) | 4 | Distinguish established facts, disputed points, gaps in the record, and fiction |
| Science fiction | [New premises, technological constraints, and human consequences](https://www.kdocs.cn/wiki/l/0lcm1MJQ5bLb8g) | 4 | Extrapolate institutions and character choices from the premise |
| Fantasy | [Rules of magic, myth and culture, and spectacle](https://www.kdocs.cn/wiki/l/0lchpKyA82DFlc) | 4 | A sense of mystery does not mean consequences can change arbitrarily |
| Ensemble | [Multiple viewpoints, character prominence, and the information puzzle](https://www.kdocs.cn/wiki/l/0lcn9SOEsHgbLD) | 4 | Key viewpoints must be irreplaceable; do not give everyone equal time |
| Realist and literary fiction | [Everyday pressures, understated plots, and open-ended meaning](https://www.kdocs.cn/wiki/l/0lcvFd9VoYW491) | 4 | Even an understated plot needs change; characters are not just vehicles for issues |
| Horror | [Threat, the unknown, escalation, and lingering dread](https://www.kdocs.cn/wiki/l/0lcsscDZtivhaA) | 4 | The unknown has limits; escalation is not just about adding gore |
| Comedy | [Contrast, misunderstandings, timing, and character dignity](https://www.kdocs.cn/wiki/l/0lcosuQedGg5Ew) | 4 | Characters act according to their own logic; do not make them less intelligent for a joke |

Genre-specific guidance covers only the writing rules for that genre. The author’s project rules always take precedence. For a work spanning multiple genres, specify one primary promise and load a small number of supporting genres as needed.

## <span id="_9-shortest-usable-routes" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-shortest-viable-route" class="project-doc-anchor" aria-hidden="true"></span>9. Shortest viable route {#九、最短可用路线}

- Complete long fiction draft: P00 → P02 → P03 → P05/P06/P07 → P08 → P09L → P10/P11/P12 loop → P13/P14/P15 → P16.

- Serialized long fiction: follow the route above plus P09R. Organize and assess reader feedback before deciding whether to revise the outline.

- Short fiction: P00 → P01/P03 → P09S → P10 (streamlined) → P11 → P14/P15 → P16.

- Existing full-manuscript revision: P13 → P12 continuity audit → P14 → P15 → P16.

## <span id="_10-usage-principles" class="project-doc-anchor" aria-hidden="true"></span><span id="_10-principles-of-use" class="project-doc-anchor" aria-hidden="true"></span>10. Principles of use {#十、使用原则}

1.  Do not run multiple generation prompts at the same time if they would modify the same target fact.

2.  The author must confirm the diagnostic output before it is included in the revision prompt.

3.  Genre rules and serialization strategies must not override facts already written or the author’s explicit choices.

4.  Use reference material only to identify creative techniques. Do not carry over proper names or distinctive turns of phrase into the finished work.

5.  Before each write, retain the original draft, the prompt version, an input snapshot, and the adoption record.
