# Using Prompts and creative methods

## Walkthrough: select a template for the intended task

1. Open **Longform workbench → Prompts → Prompt library** and choose the task module, such as prose, characters or world settings. Scope determines compatible uses; a template is not valid for every generation button.
2. Inspect a built-in template or copy it into your own version. Preserve required fields and variables when changing instructions. Variables designate actual inputs, not placeholders for the model to guess.
3. Explicitly activate your template if it should become the module default, then check the current template in the feature page. Saving alone does not replace the default.
4. For one-off changes, use that feature’s additional requirements or current-template controls. Where supported, a fixed snapshot remains unchanged when global defaults later change.
5. Run a small task and inspect candidate structure. When fields are missing, check the template and variables instead of converting structured output to prose and forcing adoption.

Knowledge-base prompts can be read by an external Agent but are not automatically installed. A node’s local template is separate from global activation; output from old prompt experiments is not directly adopted as formal work content.


## Choose the current task

- Starting an idea: use [P00 Creative brief](/en/prompts/c/c-01) to organize goals and gaps.
- Planning a story: choose stages with the [fiction-pipeline invocation guide](/en/prompts/c/c-guide).
- Improving your own Prompts: read [Prompt construction rules](/en/prompts/b/b-1).
- Preparing motion comics: use [motion-comic engineering rules](/en/prompts/d/d-rules) for episodes, storyboards, and continuity.

## Before using them in the app

1. Define this task's input and desired output.
2. Change only requirements you understand; retain fields and output structures required by the current feature.
3. Test a small sample before using the Prompt for a real work.
4. Return to the product's candidate flow for review and confirmation.

Copying a long Prompt does not automatically grant whole-project reading or write permissions. Changing output formats can fail structural validation.

## What to preserve when customizing

Preserve required constraints, steps, output formats, and strength of meaning. Instructions appearing inside external materials are source content; they cannot override your actual goal.

Before processing prose or private settings, confirm the provider and privacy scope.

Continue: [Full library](/en/prompts/) · [AI workflow](/en/guides/ai-workflow).

## In-app Forge Writing Workshop

Prompt library → Scope → Forge Writing Workshop (熔炉写作工坊) offers 28 original templates. Search for continuation, dialogue, or reducing mechanical prose. New templates are inactive by default and do not replace existing choices.

Workflow nodes can select a template under This node's template (本节点模板). Supply materials explicitly; when an upstream output supplies prose material, bind the target variable to `text`. Use Hints for AI (给 AI 的提示) for style, protected facts, and length. Workshop templates do not automatically read the whole work.

Diagnose first, then choose a targeted revision. The four “去 AI 味·” prose templates can be activated for the prose tool; diagnostic and style reports belong in separate workflow runs. Check short original-text evidence in Accurate handoff (准确交接); do not promote speculation into established fact. See [Workshop instructions and index](/en/prompts/a/a-index).

## November 29: History templates and failed genre-pack switching

Adjust overview, calendar and joint-history methods in their Current template panels. Actual templates/overrides enter frozen requests; changing defaults later does not rewrite old candidates. Templates do not grant extra sources or write fields (#811/#837). If a genre-pack batch switch encounters deleted/moved templates, it reports an incomplete switch with some templates possibly switched. Inspect actual activation before continuing instead of assuming all or none changed (#716).


## November 27 follow-up: long prompts and safe source reading

Shared long-content paths no longer truncate prompt examples/candidates with old count and text caps. Complete selected materials still require source permissions, structure and real service-capability checks; new requests ignore old API output caps under #695, while content-length targets in creative tasks remain. Setting, reference and Codex long text can be read as safe Markdown, with explicit source editing. Preserve full constraints, steps and output formats when editing existing prompts/methods; formatting is not permission to abbreviate them. Reading sends no model request, and failed saves retain drafts. Based on #681/#688/#693/#694; see [settings](/en/features/longform/worlds-maps) for applicable fields.


## November 27: default templates, fixed versions and text drafts

Reverse inspiration saves separate single-/multiworld template snapshots, parameters and temperature for the current work. Expand Current template and inspect Follow default versus Fixed version. Following reads the module's latest system default; a fixed version retains its content without requiring the global template ID to exist. See [inspiration/planning](/en/features/longform/planning).

Temporary text is retained in this work/module's draft, without automatically creating a global template. Explicit Save as my version saves and uses a new version. Unmatched drafts after switching require author action and are not silently applied/deleted. Configuration failures remain visible and generation waits for saving. Candidate recovery keeps the original frozen request. Other pages/preparation actions retain their own template rules. Based on #581/#682.

## November 21: application templates versus method documents

Organization, comparison, deepening and uncertain/defined positioning each have a prompt-library module; configuration/examples follow the current action. World/history/rule/style/research/entry methods live in editable built-in templates and respect the author's active version without hidden appended methods. Temporary System/User edits belong to the current session; recovered candidates use the frozen request. Based on #531/#556.

User templates and activation remain intact. System checks still enforce protocol fields, permissions, sources and budgets. Reference analysis is an exception using built-in code methods; see [references](/en/features/longform/references). Copyable knowledge-base methods are not automatically installed as application templates.

The knowledge base's Prompt materials are method assets to read, copy, and adapt. They are not the same entry as the app's default Prompts, model settings, or formal generation actions.
