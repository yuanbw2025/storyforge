# Built-in sample works

Examples are available under “Sample Works” on the new home page and in each product’s library of works. Users don’t need to create a work or a world first.

| Category | Available content | Current experience |
| --- | --- | --- |
| Short fiction | Salt Grows from Memory, Rain Falls on Pier Seven, Lost and Found at Four in the Morning, Tide Radio | Read the full text, download Markdown, or create a standalone copy to experience the short fiction |
| Screenplay | Last Stop on the Night Shift, Seven-Minute Refund, A Murder for One Tael of Silver, Table Zero at the Wedding | Read the complete screenplays or download in Fountain format |
| Comics | Before the Rain Stops, A Light, Before the Shots Ring Out, At Four in the Morning the Moon Comes to Buy Bread | Read the actual pages or download in PDF or CBZ format |
| Animated comic | Echoes of the Last Bus | Preproduction storyboards and shot-by-shot production packages; no finished video yet |
| Long fiction workspace | The 8 original works behind the screenplays and comics listed above | Read the originals or create editable copies; the originals are short fiction and are not labeled as complete long fiction works |
| AVG | Fog Harbor: The Lost Tide Bell | Built-in story and branching paths, no API required |
| Tabletop role-playing | Fog Harbor: The Last Light | Create a separate save using the release package in `public/games`; the game master needs to configure a model |
| AI Town | After the Tideline Lighthouse: Returning Tide Town | Use the community prototype in `public/prototypes`; once installed, you can play and save. AI dialogue requires a configured model |

Viewing a static example does not write to the user’s database. The existing workspace or product import services are called only when the user explicitly clicks to create a trial copy, install the game, or start it. Neither the original example nor the user’s original work is overwritten. The full text of the short fiction is saved as an editable draft, with the imported text as its body. No AI production or publication records are fabricated.

Games derived from worlds use frozen product release packages. Each game has its own play saves and media assets and does not write back to the world. Existing licenses and attribution notices for community prototypes are retained. Sample content loads on demand, and showcases use actual covers and content from the works, not screenshots of the old editor.

The implementation entry point is `src/components/examples/ExampleLibrary.tsx`; the sources are still this directory and `public/games`, `public/prototypes`, and `public/demo-assets`. Newly created copies of community tabletop RPGs use the tabletop RPG work type, and previously imported release packages can also be found in the tabletop RPG library. Play reuses the original tabletop and checkpoint logic within the new shell. No tables or schemas are added, and there are no new model calls. Regression coverage is in `tests/e2e/example-library.spec.ts` and includes the empty library view, full text and downloads, comics on mobile, isolation of imported copies, backup restoration, corrupted release packages, and the entry point for actual play.
