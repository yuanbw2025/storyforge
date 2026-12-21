# Preview of the new UI

This directory retains 199 example pages with approved styles. The standalone HTML previews remain available as visual design references. The production app no longer mounts these components, and all product routes lead to their actual pages. The copy, data, and interactions in the previews are only examples of the style.

- `src/catalog.ts` defines products, pages, fields, and internal coverage IDs.
- `src/PreviewApp.tsx` manages display state and dialogs; `src/main.tsx` is the standalone HTML entry point. The standalone preview uses hash navigation, while the main app uses React Router. They do not share page runtime state.
- Do not import the main app’s store, database, AI, registry, or business services, and do not register a service worker.
- Reuse the existing sample images in `public/demo-assets/mist-harbor` and `public/prototypes/tidewake-town/media`. This directory adds only paper-frame backgrounds, maps, and a few local sample assets.
- The original design reference images from the cloud documents and the internal review materials are not included in the public preview.

Vite uses a standalone HTML entry point for the build. Run `npm run dev`, then open `/storyforge/ui-preview/index.html#home/today`. `npm run build` checks the preview’s TypeScript and generates the page. The standalone HTML preview does not start the application database or use the production app routes. The preview entry point retains the existing PWA exclusion rules.

Future implementations must integrate with the current contracts incrementally, one product at a time. Example statuses such as “Saved” and “Published” do not indicate actual product capabilities or the results of write operations.

## New App Navigation

- `/storyforge/`: the new home page; `/storyforge/long`: Long fiction with features already integrated.
- `/storyforge/short`, `/world`, `/script`, `/comic`, `/motion`, `/ttrpg`, `/chat`, `/town`, `/avg`, `/adventure`, and `/openworld` (all under the `/storyforge` base path): the respective product pages in the production app. An optional final segment specifies the page ID, for example `/storyforge/short/intent`.
- The product names and their order in the top navigation all come from `catalog.ts`. They are no longer grouped under “Other works.”
- Existing `?tab=...` deep links are redirected to the current product entry point only by the production app’s compatibility resolver. The new top navigation and the link back to the home page bypass the old overview.
- Example actions on preview pages only change in-memory state: they do not create works, adopt content, or call application models. Page content and actions will be replaced later, one product at a time.

The standalone static preview is for style reference only. No “Saved” or “Published” label or example button in it is evidence of actual product functionality.
