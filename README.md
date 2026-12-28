![Interactive 3D Digital Invitation](./docs/readme-cover.png)

# XV — Interactive Digital Invitation

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE) 
[![Netlify Status](https://api.netlify.com/api/v1/badges/fc52e970-bd81-4fd4-bdb9-1fabfd9594db/deploy-status)](https://app.netlify.com/projects/arianna-arianny-invitation/deploys)

Interactive Astro web application for Quinceañera celebration, featuring a Three.js animated dual-realm backdrop, a 3D interactive storybook with curled page turns, live multi-phase countdown, personalized VIP pass PDF generator, and a PIN-protected host invite generator at `/invitar`.

## Tech Stack

- **Framework**: Astro 7 (static output)
- **Styling**: Tailwind CSS v4 + modular CSS for animations, masks, and JS-driven states
- **3D & Motion**: Three.js, Motion
- **Icons**: `@lucide/astro`

## Project Structure

```text
src/
├── assets/          # Artwork, textures, and button illustrations
├── config/          # Event metadata and WhatsApp invite message template
├── features/        # Global overlays and standalone apps
│   ├── audio-control/
│   ├── backdrop-3d/
│   ├── invite-generator/
│   └── splash-screen/
├── layouts/         # BaseLayout, InvitationLayout, InviteGeneratorLayout
├── pages/           # / (index.astro) and /invitar (invitar.astro)
├── sections/        # Ordered landing sections (01-hero .. 08-closing-footer)
├── shared/          # Cross-cutting code (never imports from features/ or sections/)
│   ├── components/  # Reusable UI primitives (magic-button/, section-header/)
│   ├── constants/   # Motion easing curves and storage key constants
│   ├── types/       # Global Window augmentations and typed xv:* event bus
│   └── utils/       # Pure shared helpers (canvas, clipboard, pdf, reveal, storage, webgl)
└── styles/          # Tailwind tokens, base reset, shared surfaces, shell rules
```

Cross-layer imports use `tsconfig.json` path aliases (`@shared/*`, `@config/*`, `@styles/*`, `@layouts/*`, `@features/*`, `@sections/*`, `@assets/*`). Complex sections and features separate responsibilities into `components/`, `styles/`, and `scripts/` subfolders.

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Description |
| :--- | :--- |
| `INVITE_PIN` | Server-side PIN used to hash and gate access to `/invitar`. Falls back to `eventConfig.inviteGenerator.defaultPinFallback` if unset. |

## Commands

| Command | Action |
| :--- | :--- |
| `pnpm install` | Install dependencies |
| `pnpm dev` | Start local development server (`http://localhost:4321`) |
| `pnpm build` | Build production static site to `./dist/` |
| `pnpm preview` | Preview the production build locally |

## Preserved URL Contracts

- Public host generator route: `/invitar`
- Guest link parameters: `?p=<base64url-token>` (expands client-side to `?invitado=...&pases=...&mesa=...`)

## License

The source code in this repository is licensed under the [MIT License](./LICENSE).

All personal photographs, custom artwork, illustrations, and audio files under `src/assets/`, `public/assets/`, and `docs/` are **All Rights Reserved** and are excluded from the MIT License.
