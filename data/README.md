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
cover: assets/images/covers/<story-id>.webp | path construction: duongDanBia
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
image-provenance: external /home/hatch/workspace/tobirift-batch-2-art/{manifest,text-freeze,accepted}.json; references/8docs perstory; masters/; QA/contact sheets | never publish internal sources
image-export: tools/illustrations/publish.py EXTERNAL_ART_DIR; explicit reviewed records only; WebP1280/640, aspect-preserving resize; no silent overwrite
image-build: node tools/illustrations/render-story-pages.mjs | registry trangChiTiet -> static root HTML with title/description/OG/canonical | query-string legacy detail still works
image-audit: node tools/illustrations/audit.mjs [EXTERNAL_REPORT]; node tools/illustrations/browser-qa.mjs EXTERNAL_NODE_MODULES EXTERNAL_EVIDENCE_DIR
scroll-resume: reserve artwork aspect ratio before restore; await document.fonts.ready; restore behavior=instant (global smooth scrolling otherwise changes y after delayed image test)
preview-server: browser-qa owns same-process HTTP server; long separate Python server was terminated during legacy browser sweep; use self-contained harness

## Serial continuation (2026-12-01 batch-3)
registry-chain: stories.js STORIES.cacTap=['tap-1'] -> data/<id>/info.js tap1.cacChuong=60 each | chapter lists live in info.js, not duplicated in stories.js | TRANG_THAI.DANG_RA unchanged; capNhat=2026-12-01
published: same3serials,ch31-60arc02; cumulative60each/180serialchapters; allsite210chaptermodules;240target/8arcs unchanged
append-parser: JSONDecoder.raw_decode first CHUONG object; tolerates trailing CHUONG.minhHoa metadata in oldmodules, neveroverwritesexistingchapter
verify: node tools/story-batch/verify.mjs defaults60 (STORY_EXPECTED_CHAPTERS override); browser-verify.mjs NODE_MODULES EVIDENCE_DIR ownsserver, TOBIRIFT_QA_ROOT optionalstaticstagingroot; coversall60each×4variants +30/31/60 boundarya11y
checkpoint: eachBIBLE.md checkpoint-ch60+next-ch61; originalch1-30+allartassetsunchanged; nochapter31+artmetadata, renderertextfallbacknormal/noemptyillustrationframes

## Serial continuation (2026-12-01 batch-5; text phase)
base: stories/2026-12-01-batch-4@0a959b6 | localbranch stories/2026-12-01-batch-5; mergeAFTERbatch4; keepbothtext+imagechangesifregistryconflicts
published: same3serials,ch91-120arc04; cumulative120each/360serialchapters; allsite390chaptermodules;240target/8arcsunchanged
registry-chain: stories.js STORIES.cacTap=['tap-1'] -> data/<id>/info.js tap1.cacChuong=120each; no duplicated lists in stories.js; TRANG_THAI.DANG_RA+capNhat2026-12-01 retained
checkpoint: eachBIBLE.md batch5-readthrough+next-ch121; ch1-90byte-identicaltobase; noartgeneration/noassetsmodified; existingtextfallback
verify: STORY_EXPECTED_CHAPTERS=120 STORY_NEW_FIRST=91 node tools/story-batch/verify.mjs; sameenvforbrowser-verify.mjs NODE_MODULES EVIDENCE_DIR; report docs/story-batch-5-2026-12-01/REPORT.md
browser-qa-navigation: Chromiumrapidnavigationmayreturnnet::ERR_ABORTED; harnessretriesONLYthaterror≤3attempts/100ms; logs retries; allrenderedtext/nav/HTTP/pageerror/assertionsstillmandatory; othererrorsfailimmediately

## Serial continuation (2026-12-01 batch-6; text phase)
current-plan: all3series.json/info.js target300/10arcs; arcs01-08unchanged;09-10postsettlementduties;previous240/8notes historical
current-published: same3serials/ch121-150arc05/30newEACH; cumulative150/150/150=450serial+30legacy=480allsite; no futureoutlinechapterlinks
length-policy: ch121+700-800noiDungUnicodeWSwords/~750Vietnamesesyllabicwords; ch1-120retainoriginal~300length/BYTEIDENTICALINCLUDINGartmetadata; no rewriteforlength
continuity: all3BIBLE batch6-readthrough(full1-120+bible+arcsbefore121)+next-ch151; rank/debt/injury/authority/handoffledgerspersist; no instantmedicalrecovery/no imagegeneration
registry: STORIES.cacTap indirection unchanged; chapterlists only info.js.tap1.cacChuong; TRANG_THAI.DANG_RA+actualcapNhat2026-12-01retained
verify-defaults:150chapters/target300/10arcs/newfirst121; node tools/story-batch/verify.mjs; exact90wordcounts+360chapter/383assetfreeze+old8arcs checks in docs/story-batch-6-2026-12-01/
browser: STORY_RENDER_FIRST=120+TOBIRIFT_QA_ROOT=EXTERNAL_BUILD node tools/story-batch/browser-verify.mjs EXTERNAL_NODE_MODULES EXTERNAL_EVIDENCE; 90new+3oldboundary×4variants; TOC150+gateway+prev-next+navTruyện;64axeAA/14manualscreenshots
partial-audit: STORY_CHAPTER_COUNTS explicitJSONmap onlyforunfinishedcheckpoints; defaultstrict150each; neverinferacceptancefromactualcounts; checkpoint30historicalevidenceexternalonly
handoff: docs/story-batch-6-2026-12-01/REPORT.md; external /home/hatch/workspace/tobirift-batch-6-text/; localonly/nopush/nomerge; mergebatch6AFTERbatch5/retainbothlaterregistryimageupdates+textmetadataifconflicts


## Serial continuation (2026-12-01 batch-7; PARTIAL text checkpoint)
base: stories/2026-12-01-batch-6@5aed462b0e6e4f04bdfabfc8094d3e8d21c0d8da; branch stories/2026-12-01-batch-7; localonly/nopush/nomerge; mergeAFTERbatch6/retainbothlaterimageupdates+textmetadata
current-published: nguoi-vay-trong-luong180/hoc-vien-muoi-den150/doi-tuan-hanh-so-khong150; batch7ADDED30of90ONLY; academy151-180+squad151-180PENDING; full180/180/180acceptanceNOTmet
completed-scope: nguoi-vay-trong-luong151-180arc06/21231words/700-736UnicodeWSwords; BIBLEbatch7-readthrough+next-ch181; local10chaptercommits10a86f6/13fc6c9/e98817e
registry: stories.jscacTapindirectionunchanged; chaptersONLYinfo.js.tap1.cacChuong; TRANG_THAI.DANG_RA+capNhat2026-12-01retained; nofuturechapterlinks
freeze: all3x150priorchaptermodulesBYTEEQUALtobatch6includingartmetadata; allseries.jsonBYTEEQUAL/target300/arcs01-10; noassetsmodified/noimagegeneration
verification: explicitSTORY_CHAPTER_COUNTS={nguoi-vay-trong-luong:180,hoc-vien-muoi-den:150,doi-tuan-hanh-so-khong:150}; STORY_NEW_FIRST=151; partialauditONLY/notfullbatchacceptance; report docs/story-batch-7-2026-12-01/REPORT.md
resume: preserveexistinglocalbranch/HEAD/30chapters; readacademy1-150+bible+allarcsBEFOREacademy151; readsquad1-150+bible+allarcsBEFOREsquad151; finish60pending/6contentcommits+biblepointers+aggregate180eachQA; neverduplicatenguoi151-180; no5hquotawallobservedinthischeckpoint
