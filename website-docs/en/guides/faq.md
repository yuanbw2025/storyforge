<!-- Generated from i18n/translations.json; edit the master table and canonical source, not this file. -->
# <span id="frequently-asked-questions" class="project-doc-anchor" aria-hidden="true"></span>Frequently asked questions {#常见问题}

## <span id="must-i-create-a-world-before-writing-fiction" class="project-doc-anchor" aria-hidden="true"></span><span id="do-i-have-to-create-a-world-before-i-can-write-a-novel" class="project-doc-anchor" aria-hidden="true"></span>Do I have to create a world before I can write a novel? {#必须先创建世界才能写小说吗}

No. Long fiction and short fiction can be written independently. When reuse is needed, the author explicitly derives a world. See [Projects, works, and worlds](/en/concepts/work-world).

## <span id="can-i-use-it-without-an-api" class="project-doc-anchor" aria-hidden="true"></span><span id="can-i-use-it-without-configuring-an-api" class="project-doc-anchor" aria-hidden="true"></span>Can I use it without configuring an API? {#不配置-api-能用吗}

You can organize and edit your works manually or play Mist Harbor: Bells of the Lost Tide without an API. AI generation, analysis, and some interactions require your own model service.

## <span id="why-do-two-versions-labeled-3-9-1-have-different-interfaces" class="project-doc-anchor" aria-hidden="true"></span><span id="why-does-the-interface-look-different-even-though-the-version-is-still-3-9-1" class="project-doc-anchor" aria-hidden="true"></span>Why does the interface look different even though the version is still 3.9.1? {#为什么同样是-3-9-1-界面却不同}

The official release is fixed at the time of publication, while main has changed substantially since then. An unchanged version number does not mean the code is identical. When troubleshooting, include the build commit and the URL used to access it. See [Version notes](/en/updates/compatibility).

## <span id="why-are-works-missing-after-changing-addresses-or-browsers" class="project-doc-anchor" aria-hidden="true"></span><span id="why-did-my-work-disappear-after-i-switched-to-a-different-address-or-browser" class="project-doc-anchor" aria-hidden="true"></span>Why did my work disappear after I switched to a different address or browser? {#为什么换地址或浏览器后作品不见了}

Each site and browser has separate storage. First return to the original address and port in the original browser and check there, then export a backup. Do not clear the original site’s data. See [Backup and Restore](/en/guides/backup-restore).

## <span id="why-confirm-ai-output-after-generation" class="project-doc-anchor" aria-hidden="true"></span><span id="why-do-i-still-need-to-click-confirm-after-the-ai-has-generated-it" class="project-doc-anchor" aria-hidden="true"></span>Why do I still need to click Confirm after the AI has generated it? {#ai-生成了-为什么还要点确认}

Generated content usually starts as a candidate. It is added to the official work only after the author confirms it. You may also need to resolve structural issues or deal with an outdated version. See [AI workflow](/en/guides/ai-workflow).

## <span id="why-did-editing-a-world-not-change-an-existing-game" class="project-doc-anchor" aria-hidden="true"></span><span id="why-didn-t-my-existing-games-change-when-i-edited-the-world" class="project-doc-anchor" aria-hidden="true"></span>Why didn’t my existing games change when I edited the world? {#改了世界-为什么已有游戏没有变化}

Games reference sealed versions. Existing products and saved games retain the versions they are based on. Editing a world draft does not automatically rewrite older works. See [Sealing and publishing](/en/concepts/versions).

## <span id="does-publishing-automatically-upload-to-a-community" class="project-doc-anchor" aria-hidden="true"></span><span id="does-publishing-automatically-upload-my-work-to-the-community" class="project-doc-anchor" aria-hidden="true"></span>Does publishing automatically upload my work to the community? {#发布是不是自动上传到社区}

Usually not. Publishing in the app primarily saves an immutable version locally. To submit a work to the community, separately choose which content to make public, generate a public preview, and sign in to submit it for review. Signing in doesn’t automatically upload all your works or sync them across devices via the cloud. See [How to share publicly](/en/features/longform/references).

## <span id="why-can-a-task-fail-after-a-successful-model-test" class="project-doc-anchor" aria-hidden="true"></span><span id="the-model-test-passed-why-did-a-task-fail" class="project-doc-anchor" aria-hidden="true"></span>The model test passed. Why did a task fail? {#模型测试成功-为什么某个任务失败}

A successful connection does not mean that all model capabilities, input lengths, account quotas, and output formats meet your requirements. Start with a small test task, then check any specific errors. See [Troubleshooting](/en/guides/troubleshooting).

## <span id="why-can-t-the-comic-workflow-directly-use-a-reference-image" class="project-doc-anchor" aria-hidden="true"></span><span id="why-can-t-comics-use-reference-images-directly" class="project-doc-anchor" aria-hidden="true"></span>Why can’t comics use reference images directly? {#为什么漫画不能直接使用参考图}

Whether a reference image is actually sent depends on the image service adapter. Mentioning a reference image in the prompt does not mean the model received it. See the [Comics Guide](/en/features/comic).

## <span id="can-motion-comic-materials-generate-a-complete-video-directly" class="project-doc-anchor" aria-hidden="true"></span><span id="can-motion-comic-assets-directly-generate-a-complete-video" class="project-doc-anchor" aria-hidden="true"></span>Can motion comic assets directly generate a complete video? {#漫剧素材能直接生成完整视频吗}

The current deliverable stops short of external video generation: it prepares the screenplay, storyboard, assets, and prompt pack for the tools. Video generation and post-production take place in external tools.

## <span id="what-is-the-difference-between-system-and-user-prompts" class="project-doc-anchor" aria-hidden="true"></span><span id="what-s-the-difference-between-a-system-prompt-and-a-user-prompt" class="project-doc-anchor" aria-hidden="true"></span>What’s the difference between a system prompt and a user prompt? {#系统-prompt-与用户-prompt-有什么区别}

The system prompt usually sets out the task rules and role requirements, while the user prompt specifies the goal for the current turn. Neither guarantees that the model will follow every requirement to the letter; you still need to check the results. You can start with the [Guide to using prompts](/en/guides/using-prompts).

## <span id="how-do-i-report-problems" class="project-doc-anchor" aria-hidden="true"></span><span id="how-do-i-report-a-problem" class="project-doc-anchor" aria-hidden="true"></span>How do I report a problem? {#如何反馈问题}

Use the [official feedback center](/en/feedback/) and include the version, steps, and error text. Remove any secret keys, private drafts, and sensitive personal content before submitting.
