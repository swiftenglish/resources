# Swift Books — Design System v2.0 adoption

This is a targeted refinement of the existing Montserrat library and light/dark palette. Reference standard: Swift Staff Portal DESIGN-SYSTEM.md v2.0, revision 350b95e2b23e1c8d1aefa82a4ca576cee247f533; existing Swift Motion v1.1 remains in effect.

- Covers use a reserved 3:4 portrait frame, capped at 168px wide, with contain sizing. The existing text fallback stays visible until a real image loads and remains visible on error or missing cover. No crop, generated artwork, new image source, or artificial wait. Book names and editions remain visible in their existing full-text card labels.
- Shared local 4–24px spacing, 8/10/12px radii, 44px library controls, visible keyboard focus and fine-pointer-only cover feedback. No moving targets. Preserve the existing two-column mobile grid and reader layout, palette, catalogue search, favourites and native audio controls.
- Audio folder requests expose an aria-busy state on the results container and show a real loading label while pending. Failed pagination retains Retry, including when a next-page token exists. The existing abort, stale-request checks, 12-second timeout, pagination and native/Drive fallback remain intact. Drive preview selection has truthful status text.
- The PIN gate, encrypted catalogue, resource ownership checks, Google Drive permissions, cover drafts, published cover assignments and admin publication workflow are unchanged. Only the script cache reference changes in gate.js.
- Maintain matching public/private interface code and retain repository-specific markup. Never publish private catalogue files. No new dependencies, remote services, or access changes.
- Verification required: desktop and mobile light/dark cover grids, missing/slow/failed images, keyboard and reduced motion, real audio browsing/pagination/retry and Drive playback in an authorised session. Source and isolated tests do not establish live playback or deployment success.

## Mobile library and favourites
- Replace the Save/Saved text control with an outlined/filled heart, a 44px native toggle, a stable edition-specific accessible label and aria-pressed state. Preserve the existing favourites storage and migration. On removal in the Favourites view, restore keyboard focus to a remaining heart or the Favourites navigation.
- Move Favourites beside All books, keep series filters in a horizontally scrollable row on compact screens, tighten the library chrome and retain the two-column cover grid.
- Reduce mobile reader padding and use dynamic viewport sizing. Explicit Preview actions bring the reader into view on stacked layouts; Back to books returns focus to the opened title. Drive URLs, access controls, audio logic and cover publication are unchanged.
- Browser QA remains required; no production deployment is implied by this source branch.

## Classroom audio
- Preserve the audio browser and dock within the opened book when changing material tabs; close and release media on leaving the book. Direct audio supports seek, speed, repeat and local position resume. Previous/next use the loaded folder queue captured on selection; search only filters loaded items. Drive previews retain native controls and truthful fallback. No permission changes or dependencies.
