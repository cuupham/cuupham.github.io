# Tobirift data
format: agent-only | data rules SSOT | policy-as-of: 2026-11-30
content-policy: owner authorized Codex-generated complete stories, including Đổi chồng Tập 1 | supersedes earlier zero-chapter/no-generation restrictions
public-content: no AI-authorship labels/meta-notes unless owner requests
owner-source: Đổi chồng title+cast Hân/Tuấn/Mi/Hùng/Người kể; opening Hân in damp rented room, phone wedding photo Tuấn+Mi
continuation: Tập 1 generated from owner opening; Hùng=Hân former colleague | preserve character/timeline consistency
snapshot: 6 stories, 30 chapter modules, 6 covers | local-as-of: 2026-12-01; re-check files before quoting current totals

## Schema
registry: data/stories.js | exports STORIES, TRANG_THAI, TRANG_THAI_LABEL, duongDanBia
story-info: data/<story-id>/info.js | export STORY_INFO | nhanVat/timeline/quanHe/tapN/cacChuong
chapter: data/<story-id>/tap-N/chuong-N.js | export CHUONG | fields id/soChuong/tieuDe/noiDung
cover: https://tobirift-assets.m-y-m-t.workers.dev/assets/images/covers/<story-id>.webp | path construction: duongDanBia
status: use registry constants | sap-co/dang-ra/hoan-thanh | no fabricated ratings/readership/owner biography
unknown-data: retain explicit unknown/empty UI; no invented owner facts

## Updates
chapter-add: create module → register matching id/number/title in STORY_INFO episode cacChuong → verify import/path
new-episode: add tapN object in info.js + episode id in STORIES.cacTap | preserve existing mixed key conventions; consumers depend on them
new-story: add registry entry+info+chapters+cover | maintain story bible for character/world/timeline/arc consistency
publication-date: capNhat from actual content update; no stale zero-chapter assumptions

## Consumers
reader: src/features/novel/ | schema changes require consumer audit
storage: preserve existing localStorage keys; authoritative literals in consumers | no key renaming; saved progress continuity
local-verification: all chapter modules+cover assets exist; static imports resolve | no deployment in cleanup

## Serial continuation (2026-12-01 batch-2)
series-source: data/{nguoi-vay-trong-luong,hoc-vien-muoi-den,doi-tuan-hanh-so-khong}/series.json + BIBLE.md
series-plan: each240chapters,8arcs×30 | published30each in tap1 | arc-01 tags on metadata+CHUONG
append: tools/story-batch/append-chapters.py STORY_ID FIRST < manuscript | sections '=== title', blank-line paragraphs | refuses existingfiles | regenerates info.js preserving registry status constants
continuation: nextnumber31; nextarc02; don't reset numbering when adding chapters; publishonly existingmodules, never future outline aschapterlinks
checkpoint: BIBLE.md checkpoint-ch30+ch31-hooks | schema extras target/arcs/arc backwardcompatible, layCacTap only sees cacChuong arrays
snapshot-2026-12-01-batch2:9stories,120chaptermodules,9covers | previous snapshot historical

## Illustration pipeline (2026-12-01 batch-2)
image-runtime-SSOT: registry STORIES.bia+biaMeta/anhDauTrang; CHUONG.minhHoa | no duplicate image metadata in info.js
image-schema: path/alt/width/height/variants[{path,width,height}] | chapter sauDoan=0 hero,1..N after corresponding paragraph | text via textContent unchanged
image-freeze: tools/illustrations/freeze.mjs EXTERNAL_ART_DIR | hashes chapter core fields+paragraph anchors; metadata append excluded; changed text => stale assertion, re-review required
image-provenance: external EXTERNAL_ART_DIR/{manifest,text-freeze,accepted}.json; references/8docs perstory; masters/; QA/contact sheets | never publish internal sources
image-export: tools/illustrations/publish.py EXTERNAL_ART_DIR; explicit reviewed records only; WebP1280/640, aspect-preserving resize; no silent overwrite
image-build: node tools/illustrations/render-story-pages.mjs | registry trangChiTiet -> static HTML under truyen/ with title/description/OG/canonical | query-string legacy detail still works
image-audit: node tools/illustrations/audit.mjs [EXTERNAL_REPORT]; verify the affected readers in a browser
scroll-resume: reserve artwork aspect ratio before restore; await document.fonts.ready; restore behavior=instant (global smooth scrolling otherwise changes y after delayed image test)
preview-server: npm run preview; open affected reader URLs on localhost:4173

## Catalog release dates and lists (2026-12-04)
Canonical collections: `data/stories.js` STORIES; `data/games.js` GAMES; `data/articles.js` ARTICLES (including its imported modules). `data/article-meta.js` is a projection of ARTICLES, never an independently edited registry. Listing pages must not maintain hand-written arrays, cards, totals, dates or ordering.

Required immutable release fields: STORIES.releasedAt, GAMES.releasedAt; ARTICLES.date retains the existing editorial publication date, date-only (do not invent a time or change article content). `capNhat` is a content-update date and MUST NOT determine release order. Future bootstrap entries must include the actual initial publication date, YYYY-MM-DD; use an ISO timestamp with explicit timezone only when the publication time is known. At first main integration, reconcile bootstrap dates against the integration commit and record its full committer timestamp plus commit in provenance; do not leave a provisional date-only value when the precise moment is known. Continuations preserve release dates. No second date field in info.js/series.json.

Migration provenance: existing stories/games lacked trustworthy release fields; values were backfilled from the committer timestamp of the first first-parent commit on origin/main adding `data/<story>/info.js` or the game page (`<id>.html`, `games/<id>.html`, earliest). This records main integration, not latest update, file mtime or a branch author date. `docs/catalog-release-provenance.json` is a historical audit receipt, not a runtime input. Cards display timestamps in Asia/Ho_Chi_Minh; date-only records display dd/mm/yyyy without time. Equal timestamps sort by immutable id ascending (locale en), independent of registry order. A brand-new game can use the intended day with `pendingRelease: true` until it first reaches main; then replace the day with the commit timestamp, record the exact main commit in the provenance ledger, and remove that flag. Existing receipts cannot be marked pending.

Polymorphism: `src/features/catalog/collections.js` config entries supply source/date/card/pageSize/optional prepare+comparators; `engine.js` alone sorts, slices, counts, renders and handles URL/history/accessibility. Adding a collection requires one config entry and mounting it on its page. Page sizes: stories 6 (13 records, 2/3-column grid), games 12 (70 records, 2/3/4-column grid), articles 8 (108 records, 2-column grid); counts/pages derive at runtime. Filters reset page to 1 before clamping; ?page= controls the filtered ordering. Sort/filter preferences stay local to the loaded page.

Generated output: `npm run build:catalog` derives story-index SEO counts from registry/chapter metadata and renders the article first page plus no-JavaScript remainder from canonical metadata using the same sort and card markup. Never edit the generated HTML between catalog-static markers. `npm run check:catalog` rejects stale fallback, missing/invalid release dates, unstable ties, slicing/clamping/count regressions. `npm test` includes browser pagination/history/date/a11y checks. New story bootstrap verifier and external pipeline templates/qa_lite/merged-main gate require dates. Pipeline merges regenerate article fallback after deriving current totals; no article content edits. External pipeline diff: docs/catalog-pipeline.patch.
