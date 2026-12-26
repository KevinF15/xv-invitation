## Development

When starting the dev server, use background mode:

```
astro dev --background
```

Manage the background server with `astro dev stop`, `astro dev status`, and `astro dev logs`.

## Architecture & Coding Standards

- **100% English Codebase**: Write all variables, functions, classes, types, filenames, folders, DOM IDs, CSS class names, storage keys, developer `Error` messages, message template placeholders, and code comments in English.
  - **Preserved Spanish Boundaries**: Only visible user-facing UI copy (inline in `.astro` templates and minimal dynamic UI string constants in TS), the public `/invitar` route (`src/pages/invitar.astro`), backwards-compatible URL query params (`?p=`, `?invitado=`, `&pases=`, `&mesa=`), and guest-downloaded filenames (`Pase_XV_Arianna_Arianny.pdf`) may be in Spanish.
- **Feature-Sliced Modularity**:
  - `src/sections/01-* .. 08-*`: Ordered landing page sections.
  - `src/features/`: Global overlays and standalone apps (`backdrop-3d`, `splash-screen`, `audio-control`, `invite-generator`).
  - `src/shared/`: Cross-cutting code (`components/` for reusable UI primitives `magic-button` & `section-header`, `constants/`, `types/`, `utils/` including `reveal-animations.ts`). `shared/` must never import from `features/` or `sections/`.
  - `src/layouts/`: Shared layout hierarchy (`BaseLayout`, `InvitationLayout`, `InviteGeneratorLayout`).
  - `src/config/`, `src/styles/`, `src/assets/`, `src/pages/`: Kept at `src/` root.
  - Decompose non-trivial sections and features into `components/`, `styles/`, and `scripts/` subfolders with focused single-responsibility modules.
- **Path Aliases (`tsconfig.json`)**:
  - Use `@shared/*`, `@config/*`, `@styles/*`, `@layouts/*`, `@features/*`, `@sections/*`, and `@assets/*` for all cross-layer imports instead of `../` chains. Keep intra-module imports (`./components/`, `./styles/`, `./scripts/`) and CSS `@import` paths relative.
- **Pragmatic Tailwind v4 Styling**:
  - Use Tailwind v4 utility classes directly in `.astro` templates for layout, spacing, flex/grid, sizing, borders, and base typography.
  - Reserve `styles/*.css` files for `@keyframes`, masks/shimmers, complex pseudo-elements, artwork overlay coordinates, accessibility media queries (`forced-colors`, `prefers-reduced-motion`), and JS-driven state classes (`.is-*`, `.has-*`, `html.has-book-3d`, `html.has-bg-3d`, `html.invite-unlocked`, `body.book-locked`).
- **Typed Cross-Module Events & Globals**:
  - Use `@shared/types/events` (`dispatchAppEvent` / `onAppEvent`) for all `xv:*` window events and `@shared/types/window` for shared `window` state.
  - Use `@shared/utils/storage` with `STORAGE_KEYS` from `@shared/constants/storage` instead of raw storage access.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
