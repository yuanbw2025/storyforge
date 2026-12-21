# Original StoryForge tabletop role-playing works

The first work is *Fog Harbor: The Last Light*, which uses StoryForge’s own 2d6 narrative rules. The creative input is in [creative-brief.md](fog-harbor/creative-brief.md), and the cover generation record is in [cover-generation.md](fog-harbor/cover-generation.md). The official distribution package is stored at `public/games/fog-harbor/game.json`, and the catalog is linked to the actual hash.

For current validation results, validation with real APIs, and known limitations, see [Work delivery status](fog-harbor/production-status.md).

## Launch the player entry point

Use Node.js 24, then run the following from inside the repository:

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open the address shown by the development server and go to “Tabletop RPGs.” The “Tabletop adventures” section below shows Fog Harbor: The Last Light and your existing adventure saves. You can play without creating a world. The standalone player address `/storyforge/play` is still available. Players choose an adventure directly, configure their own model API, select a character, and start playing.

In solo mode, the AI plays the Keeper, the other player characters, and the NPCs. In local multiplayer mode, players take turns handing off roles on a single device. Private information is collapsed by default. The device owner can access the raw local data, so local handoffs do not provide cryptographic confidentiality from the device owner.

Game records are stored in the current browser for the current site address. Refreshing resumes your current progress. “Save Game” creates a checkpoint, while “Load Game” creates a new branch and preserves your original progress. Before clearing browser data, export a workspace backup using StoryForge’s data management tools. API keys are managed in local settings and should not be included in game packages, screenshots, or Git repositories.

## Player actions

1. Accept the session agreement and choose your character and how you’ll participate.
2. Describe your action and choose how to apply the rules. If you’re unsure of the rules, click “Ask the Keeper First,” read the advice, then decide for yourself.
3. The AI Keeper responds to actions that have already been resolved and reveals clues according to the actual conditions. The investigation journal retains the clues the group knows.
4. In “My Secrets,” you can view personal goals or ask the Keeper privately. Private questions do not appear in the public session log.
5. Players decide where to go, how things end, and what to do about costs that require their own response. You can pause at any time. After an API error, address the configuration issue, then explicitly click Continue.

## Produce and publish your work

Follow this sequence: “World editing → seal WorldRelease → tabletop RPG brief, SourcePlan, and authorization to start → content and media asset production → review → ProductRelease → distribution package.” Do not write runtime state, test conversations, or private character chats back into the world engine.

Community entries must point to the original distribution bundle verified by `verifyProductDistributionBundleV2` and record the actual `bundleHash`. The game code does not accept unverified JSON as a direct basis for creating runtime instances. The existing fixtures in the repository are for testing only and must not be renamed and presented as community releases.

The handoff for the first release should include the frozen world source, the formal distribution package, the cover and required media assets, source and licensing notes, a record of actual playtesting from production through to the ending, and known issues and call statistics from testing. A real provider was used to verify the process from world to product and from gameplay to the ending. This community preview still does not justify announcing that commercialization is complete.
