---
productId: independent.motion-drama
status: released
lastVerified: 2026-12-02
---
# Motion-comic materials and preproduction

## Turn a novel or idea into shot execution packages

1. Create in Motion drama from an idea or novel source. Verify frozen text, platform, episode count/duration and audience. A page-comic project is not a substitute for this source setup.

2. Confirm the series promise, relationships and season engine in Series bible; inspect characters/clothes/places/objects/audio in Asset bible. Adopt upstream candidates before episode content.

3. Select an episode, inspect opening/escalation/end hook in Episode beats, then generate/edit its script. Verify action/dialogue/sound/duration before shot design.

4. Inspect composition/performance/light/transitions shot by shot. Confirm rights, upload and select start/key/end frames. A historical upload is not automatically the selected reference.

5. In Tool packages check image and motion prompts separately; choose Seedance/Runway/LTX for the actual external tool. Verify shot IDs/durations/characters/references before downloading.

6. Resolve blockers and preserve a version in Quality and delivery. This product stops before external video generation; generate/edit/finish video externally. Recheck affected shots/packages after upstream revisions.

At each step inspect the actual result and save state. Candidates, formal content, releases and player saves remain distinct; recovery and experimental limits are documented below.


## After a task fails or the page reloads

Check task-list states such as failed, paused, recovering or requiring verification, and inspect the original task evidence. Recover an available saved candidate, review it and explicitly adopt it. Preserve the record when the original request result is unknown. Explicitly starting a new request creates a separate call that may incur charges. A failed recovery read keeps the error available for another inspection. See [PR #255](https://github.com/yuanbw2025/storyforge/pull/255).

## Before starting

Define source scope, work type, target length, visual style, and intended external tools. When using a novel, check the frozen source first. A separate world is not required.

## Production workflow

1. **Novel source:** check input and frozen scope.
2. **Series bible and episode planning:** confirm season dynamics, character arcs, episode turns, and end hooks.
3. **Asset library:** prepare characters, costumes, locations, props, and audio references; record versions and usage rights.
4. **Episode beats and scripts:** develop action, dialogue, sound, and timing episode by episode.
5. **Storyboards and reference frames:** set shot purpose, composition, performance, and transitions; select reference frames.
6. **Image and motion Prompts:** separately check static composition versus action, camera motion, and end state.
7. **Quality review:** check continuity, completeness, rights, and target-tool constraints.
8. **Versions and delivery → Tool adaptation package:** organize per-shot inputs for the target tool, then use them externally.

## Using adaptation packages

The implementation includes Seedance, Runway, LTX, and generic adaptation directions. Inspect each shot's Prompt, reference materials, and input slots in the provided package, then complete settings in the target tool.

A package means content was organized for that direction; it does not guarantee every capability in a third-party platform's current version, plan, or API. Follow that tool's actual size, count, duration, and permission requirements.

## Revision considerations

After changing the series bible or asset versions, inspect affected episodes and shots. Confirm candidates before keeping a new delivery version, and avoid mixing character assets and storyboards from different versions.

Images, audio previews, and text may use different services with separate charges. Organizing existing content or running deterministic adaptation does not itself call a video model.

Continue: [Motion-comic Prompt methods](/en/prompts/d/d-rules) · [Costs and tokens](/en/guides/token-cost).

## November 25: compact preproduction and capacity

Motion-material pages reduce repeated titles while retaining full work name, format, duration, episode count and episode selection. Materials, references, prompts, candidates and execution packs use tighter spacing; validation errors remain visible above modals. Save, verify sources and explicitly adopt through existing paths without automatic production or version replacement. Based on #587.

Episode/material input follows evidenced bound-connection capacity, with 64k retained as an unknown-capacity reference. Full requests and stage structures remain checked. Delivery still ends before external video generation; reference frames and prompt packs are not finished video. Based on #631.

## November 13: saving, recovery and usage checks

Before adopting shot prompts, verify coverage of every shot in the current episode; duplicate numbers cannot stand in for a complete list. Version conflicts during rapid episode changes preserve the newer selection. Reference-package export verifies the actual selected images, voice assets and other files against that version and original bytes; missing files stop export. It does not silently substitute current drafts, and prompt-only editions do not include media. Sources: [#312](https://github.com/yuanbw2025/storyforge/pull/312), [#385](https://github.com/yuanbw2025/storyforge/pull/385).


Start with a sentence, local novel, or imported source to prepare a series bible, episode scripts, assets, storyboards, and Prompts for external video production. Entry: Motion-comic materials → Library → Production workbench (漫剧素材 → 作品库 → 漫剧制作台).

Delivery stops before external video generation. This workflow does not generate video, select takes, edit, mix audio, or produce a finished film inside StoryForge.
