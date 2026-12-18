# Editorial pilot — P0 baseline

Baseline commit: `95e75201f266a4bbd73811a451c4606dcf644d1a`.

## Verified source inventory

- Registry: `data/articles.js` imports `data/articles/articles-dec-02.js`.
- Generated projection: `data/article-meta.js`; regenerate via `npm run build:catalog`.
- Listing: `bai-viet/index.html`; detail: `bai-viet/bai-viet.html`; renderer: `src/pages/article.js`.
- Preserve query IDs and legacy links; do not add category filters or Playwright (AGENTS.md).

| Pilot ID | Existing claim boundary | Primary source to verify |
|---|---|---|
| tin-cong-nghe | Cloud tasks, not local tasks | https://help.openai.com/en/articles/20001545-using-codex-cloud |
| tin-cong-nghe-cuoi-thang-12 | Indexed media retrieval, not automatic local search | https://mistral.ai/news/mistral-multimodal-embed/ |
| tin-cong-nghe-giua-thang-12 | 92% only in reported block task | https://news.mit.edu/2026/new-form-memory-helps-robots-learn-complex-skills-1201 |

These boundaries already appear in the source. External claims, secondary roundup items and image rights remain unverified.

## Release gates (unchecked until evidence exists)

- [ ] P0: capture listing and three details at 390/1440 px; inventory legacy links, images and metadata; run npm ci and npm test.
- [ ] P1: verify every claim against original sources, record event date/timezone, scope, units, reviewer and image rights.
- [ ] P2: edit three pilot records, independent editorial review.
- [ ] P3: regenerate catalog; preserve IDs; check 320/390/768/1440 px and JS-off; no reading-time or TOC box.
- [ ] P4: test missing image, changed source, legacy URL, duplicate event, metadata and navigation; green CI and reviewer signoff.
- [ ] P5: merge only after gates; verify deployed SHA and live pages. Revert pilot changes if critical regression; do not reset unrelated main commits.
- [ ] P6: automate discovery/deduplication/drafts only; no unattended publication.

No runtime tests or browser screenshots were performed during this source-only audit. No production files changed.
