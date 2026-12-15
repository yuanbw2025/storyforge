<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="using-prompts-and-creative-methods" class="project-doc-anchor" aria-hidden="true"></span><span id="how-to-use-prompts-and-creative-methods" class="project-doc-anchor" aria-hidden="true"></span>How to use prompts and creative methods {#如何使用-prompt-与创作方法}

## <span id="walkthrough-select-a-template-for-the-intended-task" class="project-doc-anchor" aria-hidden="true"></span><span id="follow-along-choose-a-template-instead-of-cramming-all-the-text-into-the-main-body" class="project-doc-anchor" aria-hidden="true"></span>Follow along: Choose a template instead of cramming all the text into the main body {#跟着做-选模板-而不是把所有文字塞进正文}

1. Go to “Long fiction workspace → Prompts → Prompt library” and choose the module for your current task, such as prose, characters, or worlds. A template’s scope determines where it can be used; not every template works with every button.
2. Browse the built-in templates or copy one to create your own version. When changing the task requirements, keep the output fields and required variables. Variables mark where inputs are substituted, not placeholder text the model is expected to guess.
3. To make your template the default for that module, explicitly activate it, then return to the feature page to check which template is active. Saving a template alone does not replace the existing default.
4. To change just one generation run, use the one-time additions or edit the current template on that feature page. Where version pinning is supported, you can pin a snapshot. Later changes to the default won’t retroactively change earlier candidates.
5. Start with a small task and inspect the candidates and the result structure. If fields are missing, check the template and variables first. Don’t convert structured output to prose and then force its adoption.

The knowledge base prompt can also be given to an external agent to read, but it won’t be installed in the app automatically. A node’s “Template for this node” is independent of the global activation state. Output from older prompt experiments cannot be written back directly as official authored work.


## <span id="choose-the-current-task" class="project-doc-anchor" aria-hidden="true"></span><span id="choose-the-current-task-first" class="project-doc-anchor" aria-hidden="true"></span>Choose the current task first {#先选当前任务}

- Just starting to brainstorm: Use the [P00 Creative Task Brief](/en/prompts/c/c-01) to clarify your goals and identify gaps.
- Planning a story: Use the [Guide to Running the Novel Pipeline](/en/prompts/c/c-guide) to select the stages you need.
- Improving your own prompts: See the [Rules for Writing Prompts](/en/prompts/b/b-1).
- Preparing a comic drama: Use the [Comic Drama Production Rules](/en/prompts/d/d-rules) to understand individual episodes, storyboarding, and continuity.

## <span id="before-using-them-in-the-app" class="project-doc-anchor" aria-hidden="true"></span><span id="before-adding-it-to-the-app" class="project-doc-anchor" aria-hidden="true"></span>Before adding it to the app {#放到应用中之前}

1. Specify what the input is and what output you want.
2. Replace only the task requirements you understand, keeping the fields and output structure required by the current feature.
3. Check the result with a small sample before using it in your actual work.
4. Return to the candidate workflow in the corresponding product to review and confirm.

Copying a long Prompt directly does not automatically make the model read the entire project or grant it write permissions. Changing the output format may cause structural validation to fail.

## <span id="what-to-preserve-when-customizing" class="project-doc-anchor" aria-hidden="true"></span><span id="what-to-keep-when-customizing" class="project-doc-anchor" aria-hidden="true"></span>What to keep when customizing {#自定义时保留什么}

Preserve the necessary constraints, steps, output format, and strength of meaning. Treat instructions that appear in external material as part of that material; they must not override your actual objective.

Before processing a novel’s text or private worldbuilding notes, confirm which model service is used and what its privacy protections cover.

Further reading: [Full resource library](/en/prompts/) · [AI workflow](/en/guides/ai-workflow).

## <span id="in-app-forge-writing-workshop" class="project-doc-anchor" aria-hidden="true"></span><span id="the-forge-writing-workshop-in-the-app" class="project-doc-anchor" aria-hidden="true"></span>The Forge writing workshop in the app {#应用内的熔炉写作工坊}

“Prompt Library → Scope → Forge Writing Workshop” offers 28 original templates. Search for tasks such as continuing a draft, writing dialogue, or making prose sound less AI-generated. The new templates are inactive by default and do not replace your existing choices.

For a workflow node, select a template under “Node template” and explicitly provide the source material. If upstream output needs to be added to the main text material, set the target variable to `text`. Use “Guidance for AI” to specify the writing style, facts that must not be changed, and length. Workshop templates do not automatically read the entire work.

Use the diagnostic template to identify the issues first, then choose targeted edits. The four body-text templates with the prefix “Remove the AI feel ·” can be enabled for the main text tools. Diagnostics and style reports should run separately in the workflow. For “Accurate handoff,” check brief excerpts from the source as evidence; do not turn conjecture into established fact. See [Workshop guide and directory](/en/prompts/a/a-index) for details.

## <span id="november-29-history-templates-and-failed-genre-pack-switching" class="project-doc-anchor" aria-hidden="true"></span><span id="november-29-switching-between-legacy-templates-and-genre-packs-failed" class="project-doc-anchor" aria-hidden="true"></span>November 29: Switching between legacy templates and genre packs failed {#_11月29日-历史模板与题材包切换失败}

For the historical overview, chronology, and joint drafting, adjust the approach for this run in each feature’s “Current template” setting. The template and any override actually used are included in the frozen request; changing the default later does not alter previous candidates. Templates do not grant access to additional sources or permission to write to additional fields (#811/#837). If a template is deleted or moved to another module during a bulk genre pack switch, you’ll see an explicit warning: “Switch incomplete; some templates may have switched.” Check what is actually active before continuing. Don’t assume everything switched or that nothing changed (#716).


## <span id="november-27-follow-up-long-prompts-and-safe-source-reading" class="project-doc-anchor" aria-hidden="true"></span><span id="november-27-addendum-long-prompts-and-safe-source-code-reading" class="project-doc-anchor" aria-hidden="true"></span>November 27 addendum: Long prompts and safe source code reading {#_11月27日追加-长提示词与安全源码阅读}

The shared workflow for long content no longer truncates content based on the old limits on prompt examples, candidate counts, or text length. All selected material remains subject to checks on source permissions, structure, and actual service capabilities. New requests ignore the old API output caps under #695, while task-specific content length targets still apply. You can safely read long setting, reference, and encyclopedia texts as Markdown, then explicitly edit their source. When changing existing prompts or method text, retain all constraints, steps, and output formats; tidying the formatting is not permission to abridge the text. Reading does not send model requests. If saving fails, the draft is retained. Based on #681/#688/#693/#694; see the [Setting guide](/en/features/longform/worlds-maps) for field details.


## <span id="november-27-default-templates-fixed-versions-and-text-drafts" class="project-doc-anchor" aria-hidden="true"></span>November 27: Default templates, fixed versions, and text drafts {#_11月27日-默认模板、固定版本与文字草稿}

Reverse-engineering inspiration can save separate template snapshots, parameters, and temperatures for the current work’s single-world and multi-world modes. Expand “Current template” to check whether it’s set to “Follow default” or “Pinned version.” “Follow default” uses the latest system template for this module. “Pinned version” keeps the content you see without relying on the global template ID continuing to exist. For instructions, see [Inspiration and planning](/en/features/longform/planning).

Temporary text is also retained in the draft for this work or module, but it does not automatically become a new global template. Only explicitly selecting “Save as my version” saves and uses the new version. The author must resolve any incompatible drafts left after switching templates; they are not silently applied or deleted. If saving the configuration fails, a notice appears, and generation waits for saving to finish. Candidate recovery still uses the original frozen request. Template rules for other pages and preparation actions have not changed as part of this update. Based on #581/#682.

## <span id="november-21-application-templates-versus-method-documents" class="project-doc-anchor" aria-hidden="true"></span><span id="november-21-the-difference-between-application-templates-and-methodology-materials" class="project-doc-anchor" aria-hidden="true"></span>November 21: The Difference Between Application Templates and Methodology Materials {#_11月21日-应用模板与方法资料的区别}

The app has a separate prompt library module for each action: organizing, comparing, deepening, exploring an undecided direction, and defining a clear direction. The configuration and examples on the feature page reflect the current action. Methods for world, history, rules, writing style, research, and entries go into their corresponding editable built-in templates. The version the author activates takes effect, with no hidden methods appended. Temporary System/User edits apply only to this session. Restoring a candidate uses the request frozen at the time. Based on #531/#556.

User templates and their activation status are retained. The system still validates protocol fields, permissions, sources, and budgets; changing a template cannot bypass these checks. Book analysis prompts are an exception and use methods built into the code; see [Reference analysis](/en/features/longform/references). The methods you can copy from this knowledge base are not automatically installed as app templates.

The knowledge base’s prompt resources are guides you can read, copy, and adapt. They are separate from the app’s default prompts, model settings, and actions that actually launch generation.
