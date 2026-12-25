# Tobirift

Tobirift is a static GitHub Pages user site at [cuupham.github.io](https://cuupham.github.io/). Serve the repository at the domain root. Use `/truyen/`, `/bai-viet/`, and `/games/` for section links and root-relative URLs for shared assets.

## Repository structure

| Path | Purpose |
| --- | --- |
| `index.html`, `404.html` | Home and GitHub Pages fallback |
| `truyen/` | Story catalog, per-story detail pages, and shared story, reader, and character templates |
| `bai-viet/` | Static article list and the shared article detail template |
| `games/` | Game catalog and individual games |
| `data/` | Story and article registries, story metadata, and chapter modules |
| `src/pages/`, `src/features/` | Page entry points and reusable browser modules |
| `assets/` | Stylesheets, fonts, and images, including the favicon in `https://tobirift-assets.m-y-m-t.workers.dev/assets/images/brand/` |
| `scripts/`, `tools/`, `docs/` | Static checks and preview server, maintenance tools, and project records |

[Data policy and schema](data/README.md) apply to publication and changes under `data/`.

## Stories

`data/stories.js` supplies the story catalog and maps each ID to its detail page through `trangChiTiet`. The generated `truyen/<id>.html` pages include static sharing metadata and pass their story ID to `src/pages/story.js`. The same module handles `/truyen/story.html?id=<id>` and points its canonical URL at the generated page. The character and reader templates load story and chapter modules under `data/<id>/` using their query parameters.

To add a story, register it in `data/stories.js`, set `trangChiTiet` to `truyen/<id>.html`, and add its cover, `info.js`, and published chapter modules following the data policy. Run `node tools/illustrations/render-story-pages.mjs` to generate the detail page. Add its URL to `sitemap.xml` and update visible totals if the published counts change.

## Articles

`data/articles.js` is the canonical registry for published news. The newsroom lists all items in a single newest-first stream grouped by Vietnam publication date; do not re-add category filters to the public list. `data/article-meta.js` is a generated projection of it — never edit it by hand; regenerate with `npm run build:catalog`, which also renders the `/bai-viet/` listing cards and three pilot reader copies under `/bai-viet/doc/` from the same registry. The existing query URLs remain canonical and keep their fragments; on a no-JavaScript visit, the shared shell offers links to the pilot copies. A non-JavaScript crawler fetching the old query URL still sees generic metadata because GitHub Pages does not serve different files by query string. At `/bai-viet/bai-viet.html?bai=<id>`, `src/pages/article.js` looks up the article in `data/articles.js` and renders its content, document title, description, Open Graph metadata, and canonical URL. The `body` array contains trusted, authored paragraph HTML following the [editorial standard](docs/editorial/article-standard.md): lede first, H2 sections (max 7 words), short paragraphs, lists for 3+ items, at most one callout, closing section with links.

1. Add a registry record with `id`, `title`, `date`, `category`, `excerpt`, `slug`, `href`, and `body`. Set `href` to `/bai-viet/bai-viet.html?bai=<id>` and use one `<p>…</p>` string per body paragraph.
2. Run `npm run build:catalog` to regenerate `data/article-meta.js`, the listing cards, and the static fallback; `npm run check` rejects a stale projection.
3. Add the absolute query URL to `sitemap.xml` and update the article count on the home page.

For draft intake, duplicate checks and the human approval step, see [editorial intake](docs/editorial/intake.md).

## Games

Add a record to `data/games.js` with the game ID, release time, Vietnamese title and description, category, canonical path, and cover. The library renders its cards from this registry; do not add a separate card to `games/index.html`.

Run `npm run build:game-styles` after editing `assets/styles/games.css` or adding a game page with the two shared stylesheet links. `npm run build:covers` updates those links after generating `covers.css`. `npm run check:site` checks that the library and all games reference the same revisions.

Add `games/<id>.html` with its matching controller under `src/pages/` and a root legacy redirect stub. Keep authored instructions accurate for every supported input device, reuse the shared player shell, and keep practice results out of classic records. Add an absolute sitemap entry and update the home game count. See the [game UX and architecture audit](docs/games/ux-audit-2026-12-08.md) for the player contracts and verification matrix.

## Legacy URLs

GitHub Pages serves the old root paths as static HTML documents with HTTP 200. Each redirect stub uses an immediate client-side meta refresh and includes a canonical URL and a Vietnamese fallback link. Site navigation and the sitemap use the current URLs. The story, reader, and character templates can recover query parameters from legacy bookmarks when the browser supplies a same-origin referrer. `npm run check:site` verifies every stub: refresh, canonical, and fallback link must agree and point at an existing file, and every registered game and story must have its root stub. The registered root article redirect is the listing bookmark `/bai-viet.html`. Eight retired article stubs were removed in #445; new articles do not need root stubs.

## Checks and local preview

Run `npm ci` and `npm test` from the repository root. CI runs the same catalog, cover, site, and HTML checks. For the optional local link check, install [Lychee 0.24.2](https://github.com/lycheeverse/lychee/releases/tag/lychee-v0.24.2) and run `npm run check`.

Run `npm run preview` to serve the site at `http://127.0.0.1:4173/`. Set `TOBIRIFT_PREVIEW_PORT` to use a different port. In a browser, open the changed pages and check navigation, keyboard controls, images, and a narrow viewport where relevant.
