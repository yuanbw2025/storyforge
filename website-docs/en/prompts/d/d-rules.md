<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="motion-comic-prompt-engineering-and-quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="methodology-prompt-engineering-and-quality-rules-for-motion-comics" class="project-doc-anchor" aria-hidden="true"></span>Methodology: Prompt Engineering and Quality Rules for Motion Comics {#方法论-漫剧prompt工程与质量规则}
::: tip Migration source
This page was migrated from the original Word prompt materials to Markdown, preserving the original structure, terminology, tables, and examples as much as possible. The prompts here are creative assets and methodological references; they do not constitute the sole runtime template in the current StoryForge code. For actual product behavior, refer to the current repository and interface.
:::




## <span id="purpose-of-this-document" class="project-doc-anchor" aria-hidden="true"></span>Purpose of this document {#文档定位}

This methodology focuses on designing prompts for comic dramas in stages, maintaining factual fidelity, ensuring audiovisual feasibility, reviewing quality, and connecting workflows. Its main goal is to establish a prompt engineering method that supports generation, review, and iteration and can be integrated into the creative process.

## <span id="five-core-conclusions" class="project-doc-anchor" aria-hidden="true"></span><span id="i-the-most-important-conclusion" class="project-doc-anchor" aria-hidden="true"></span>I. The most important conclusion {#一、最重要的结论}

1.  Screenwriting and storyboarding must be separate stages. The recommended workflow is: original story or novel → key plot points and adaptation decisions → standard animated-comic screenplay → storyboard production package → image and video generation, voice-over, and editing. Putting screenwriting, storyboarding, directing, image prompts, and review into a single prompt significantly increases the risk of character mismatches, inaccurate runtimes, and missing formatting.

2.  Hooks must not take precedence over the original text. Draw opening and closing hooks from dangers, differences in identity or status, unfinished actions, revelations, or emotional ruptures in the source material. Do not invent facts, reveal information early, or add a low-quality continuation just to make it “more gripping.”

3.  A fast pace doesn’t mean cutting cause and effect. The most common risk when condensing a story is cutting necessary setup, so that lines feel out of place, characters suddenly know things they shouldn’t, or one action no longer leads naturally into the next. Cut repetition, but keep the reasons readers need to understand what characters do next.

4.  Visual storytelling is not about piling on camera jargon. Effective visual storytelling conveys abstract mental states through actions, microexpressions, space, props, and consequences. What doesn’t work is cramming conflicting changes in shot size into a single shot, using abstract terms that cannot be shown, or packing several lines of dialogue and complex actions into an extremely short shot.

5.  The prompt must include its own validation gate. A common weakness is specifying the visuals and output format in detail without clear enough requirements for self-checking and character consistency. High-risk errors usually involve duration, characters, dialogue attribution, fidelity to the source material, and logical continuity.

## <span id="failure-classes-and-review-order" class="project-doc-anchor" aria-hidden="true"></span><span id="_2-common-failure-modes" class="project-doc-anchor" aria-hidden="true"></span>2. Common failure modes {#二、常见失败模式}

Failures to watch out for in particular include:

- The visual or action cannot be completed within the given shot.

- Rhythm, hook, and information density mismatch.

- Output fields are missing or instructions were not fully followed.

- Errors in dialogue, narration, and speaker attribution.

- Facts from the source material are omitted, rewritten, or expanded without support.

- Character details, appearance, status, and relationships are inconsistent.

- A break in causality, chronology, spatial continuity, or context.

- The wording is stilted, inaccurate in meaning, or out of character.

- A shot duration, the timeline, or the total duration is calculated incorrectly.

- Ignore distribution channel compliance and production constraints.

Check quality in this order: facts and who is speaking → causality and continuity → duration and how much each shot carries → character and visual consistency → pacing and hooks → format and language → compliance and production. Don’t judge the thrills first and fill in the factual basis later.

## <span id="separate-the-work-into-stages" class="project-doc-anchor" aria-hidden="true"></span><span id="_3-standard-five-stage-workflow" class="project-doc-anchor" aria-hidden="true"></span>3. Standard five-stage workflow {#三、标准五阶段工作流}

### <span id="phase-1-register-evidence-from-source-materials" class="project-doc-anchor" aria-hidden="true"></span>Phase 1: Register evidence from source materials {#阶段1-素材证据登记}

Extract the characters, identities, relationships, timeline, locations, props, known information, original dialogue, key actions, chains of cause and effect, foreshadowing, and the point where the input ends. All subsequent changes should be traceable to evidence in the source material.

### <span id="phase-2-adaptation-decisions-and-plot-compression" class="project-doc-anchor" aria-hidden="true"></span>Phase 2: Adaptation Decisions and Plot Compression {#阶段2-改编决策与情节压缩}

Mark the content as keep, condense, merge, reorder, visualize, fill gaps allowed, or no additions. Fill gaps only with actions and transitions needed to make the shots understandable. Do not write new plot developments beyond where the input ends.

### <span id="phase-3-standard-motion-comic-screenplay" class="project-doc-anchor" aria-hidden="true"></span>Phase 3: Standard motion comic screenplay {#阶段3-标准漫剧剧本}

For each scene in each episode, provide the scene heading, characters appearing, on-screen action, dialogue, any necessary OS/VO, and sound cues. At this stage, work out the plot, characters, emotions, and scenes. Do not generate shot-by-shot prompts for AI image generation.

### <span id="phase-4-storyboard-production-package" class="project-doc-anchor" aria-hidden="true"></span>Phase 4: Storyboard production package {#阶段4-分镜生产包}

Break the approved screenplay down into shots and create a continuity table for characters and scenes. For each shot, specify the duration, shot size, viewpoint, composition, action, dialogue, sound effects, opening and closing frames, and a distinct image-generation prompt.

### <span id="stage-5-independent-review-and-targeted-revision" class="project-doc-anchor" aria-hidden="true"></span>Stage 5: Independent review and targeted revision {#阶段5-独立审查与定向修订}

Review first, then revise. The review reports factual errors, character mismatches, timing errors, and problems with shot load, continuity, hooks, and formatting. During revision, fix only the issues identified in the diagnosis.

## <span id="quality-rules" class="project-doc-anchor" aria-hidden="true"></span><span id="_4-stable-rules-for-quality-revisions" class="project-doc-anchor" aria-hidden="true"></span>4. Stable rules for quality revisions {#四、稳定的质量修订规则}

- Keep explanations to a minimum. For short-format content, prioritize mechanics that are clear at a glance, without burdening the piece with lengthy explanations of a complex world.

- Make the conflict serve the genre and audience. In a feel-good romance, it should advance the relationship and help the characters grow. In a mystery, it should change what the audience understands. In a cathartic drama, it should build tension and then release it, not just add more dramatic action.

- A character arc needs a chain of actions. The starting point, trigger, choice, cost, and endpoint must each have a corresponding plot event; a single abstract conclusion cannot replace them.

- Restructure the episodes instead of splitting the story into equal parts. Merge weaker episodes and give climaxes and payoffs more room so that each episode serves a distinct purpose and passes its resulting state on to later episodes.

- Turn abstract literary language into acting directions. Break figurative descriptions of emotion down into visible posture, gaze, facial expressions, actions, and outcomes.

- Dialogue should sound conversational without losing its logic. When rewriting it in plain language, preserve the viewpoints and the characters’ identities. Don’t cut the preceding context the exchange needs to make sense just to shorten the lines.

- Put real-world logic first. Adults’ behavior, professional procedures, physical distances, sources of information, and the use of props must all be plausible. Don’t substitute childish behavior or over-the-top set pieces for conflict.

- Output format is part of content quality. Missing fields, the wrong speaker, incorrect VO or OS, and an incorrect total duration are not minor formatting issues; they are production incidents.

## <span id="timing-model" class="project-doc-anchor" aria-hidden="true"></span><span id="_5-rules-for-duration-and-shot-load" class="project-doc-anchor" aria-hidden="true"></span>5. Rules for duration and shot load {#五、时长与镜头负载规则}

1.  Dialogue timing: For clear Chinese voice-over, estimate 3.5–4 Chinese characters per second by default. For emotional outbursts, tearful delivery or frequent pauses, use 3–3.5 Chinese characters per second. Include necessary pauses in the dialogue time; don’t just count characters.

2.  Timing of the action

- A single change in facial expression or gaze: about 1–2 seconds.

- One simple action: about 2–3 seconds.

- Compound action with a starting point and an outcome: about 4–6 seconds.

- Blocking, interactions, picking up or setting down props, or reactions from several people: usually take more than 5 seconds. Split into separate shots if needed.

1.  Shot duration. If dialogue and action can occur at the same time, the shot must be at least as long as whichever takes longer. If actions must happen in sequence, add their durations together. Allow an additional 0.5—1 seconds for transitions. If a shot cannot fit within its allotted time, split it, cut material, or extend it. Do not falsify the total duration.

2.  Cumulative check: Each shot must specify a start time, an end time, and a duration. Add the durations line by line, then check the total. If the total duration doesn’t match the target, revise the content of the shots or their time allocations; don’t just edit the “estimated total duration” text.

## <span id="visual-continuity" class="project-doc-anchor" aria-hidden="true"></span><span id="_6-continuity-rules-for-characters-and-ai-generated-content" class="project-doc-anchor" aria-hidden="true"></span>6. Continuity rules for characters and AI-generated content {#六、角色与-aigc-连续性规则}

- Establish fixed visual anchors for each character: age range, build, facial features, hairstyle, baseline outfit, signature items, and colors.

- For each scene, record states that can change: injuries, stains, wetness, props in possession, emotions, positions, and facing direction.

- Keep lighting, weather, time, spatial layout, and screen direction consistent throughout a continuous scene.

- Give each shot just one main visual purpose. Start a new shot when the framing changes significantly, a character changes position, or the action moves into a new phase.

- Use “global visual constants + shot-specific variables” in image-generation prompts. This avoids repeating exactly the same keywords in every shot and keeps the style consistent.

- Describe each character’s full appearance on their first appearance. In subsequent shots, reference the character ID and describe what changes in that shot, rather than generating the character anew.

## <span id="reverse-engineering-a-prompt-from-samples" class="project-doc-anchor" aria-hidden="true"></span><span id="_7-principles-for-building-prompts-in-reverse" class="project-doc-anchor" aria-hidden="true"></span>7. Principles for building prompts in reverse {#七、反向-prompt-构建原则}

1.  First, decide whether the sample itself is worth learning from. Do not infer rules from output that contains obvious errors.

2.  Classify the traits as direct observations, reasonable inferences, incidental choices in the sample, suspected errors, or indeterminate.

3.  Each reverse-engineered rule includes supporting examples and a confidence level.

4.  Just because a technique does not appear in the sample does not mean it must be prohibited.  A negative constraint can be derived only from an explicit rule, a consistent pattern of avoidance across multiple instances, or comparative evidence.

5.  The number of episodes, scenes, and characters and the length of dialogue in a single sample cannot be generalized directly; project-specific numbers should be replaced with variables.

6.  The reverse-engineered prompt must preserve the structure and capabilities without treating the sample’s specific plot as a general rule.

7.  A reproducibility test is required: generate output from previously unseen inputs of the same kind, then compare structure, style, facts, pacing, and format rather than requiring a word-for-word reproduction.

8.  Human review is a formal step, not an optional fix.

## <span id="acceptance-checklist" class="project-doc-anchor" aria-hidden="true"></span><span id="_8-prompt-acceptance-checklist" class="project-doc-anchor" aria-hidden="true"></span>8. Prompt Acceptance Checklist {#八、prompt-验收清单}

- All input materials and placeholders are present, and fixed facts are kept separate from variable parameters.

- The task covers just one stage; it does not handle screenplay writing, storyboarding, review, and revision at the same time.

- The limits on what may be condensed, reordered, or filled in are clear.

- What each character knows and who speaks each line can be traced.

- The hook comes from the supplied plot without altering facts or going beyond where the input ends.

- Duration can be calculated shot by shot, and the amount of action and dialogue fits the allotted seconds.

- Downstream components can read the output fields directly without relying on an explanatory preamble.

- Include an independent self-check and specify that a failure must return diagnostic information rather than a fabricated passing result.

- Few-shot examples show only the format and key transformations, without contaminating generation with long passages of specific answers.

- High-risk factual claims, copyright, platform compliance, and AIGC production restrictions are checked separately.

## <span id="asset-record" class="project-doc-anchor" aria-hidden="true"></span><span id="_9-project-integration-recommendations" class="project-doc-anchor" aria-hidden="true"></span>9. Project integration recommendations {#九、项目集成建议}

For each prompt asset, record the prompt ID, version, creative stage, inputs read, fields written, fixed facts, variable parameters, prohibitions, output schema, acceptance rules, failure categories, test cases, and version history. This lets you treat the prompt as a maintainable workflow component rather than a long block of text you can’t track.
