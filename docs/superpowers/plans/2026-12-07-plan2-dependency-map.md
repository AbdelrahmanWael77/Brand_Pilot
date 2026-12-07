# Plan 2 dependency map: `V.onboard` (Sources) and `V.know` (Company info)

Source: `public/index.html` at dev 3efb6af (after newDesign). Recorded 2026-12-07 for Plan 2. Line numbers refer to that version.

## Dispatch and rendering
- Click on `[data-a]` → `A[name](el.dataset.v, el, e)`; change on `[data-c]` → `A[name](el.value, el, e)`; input on `[data-i]` → `A[name](el.value, el, e)` (search `kQ`, intake `ibIn`); submit on `[data-s]` → `A[name](new FormData(form), form)`. Wired at 5442–5445.
- `R()` (4968) → `render()` (3281, keeps `[data-ks]` scroll and focus) → `render0()` (3282: side menu + top bar + `V[view](c)` + MODAL, then `save()`). `save()` (2329) → localStorage + `syncNow()` after 800 ms (5484) → `PUT /state` → `decSync(c)`.

## 1. Views
- **V.onboard 3424–3434** (helpers 3377–3451):
  - page header `ph` (demo button `loadDemo`; "Review N in Company info" → `go know`)
  - `readTrack` 3397 while reading, or the add card `addBox` 3390 (`data-s=addSrc`, `data-i=ibIn`, `data-c=files`)
  - "Reading finished" note (`S.ui.discDone`)
  - `aiDiscNote` 5335
  - "Your sources (n)" (`discover`, `srcAdd`, `srcRows` 3407 with a ⋯ menu `aiAgain`/`delSrc`, creative assets `<details>` + `srcPics`)
  - `brandCard` 3415 (`brandAgain`, `toBrandF`)
  - Company profile `<details>` (`data-c=basic`, `data-k`: name, industry, objective, website, currency, socials)
- **V.know 3539–3548** (helpers 3453–3538):
  - empty state
  - header ("Add a source", "Review all N pending" `kBulk`)
  - `kWork` 3532
  - `kSum` 3516 (essentials, counts, History: `kPublish`, versions, `ex knowledge`)
  - `kNeeds` 3509 (conflicts `kKeep`/`kEv`/`kReject`; questions `kAnswer`, `kqAll`)
  - `.kp`: `kToc` 3519 (search `kQ`, `kJump`), and chapters `KCH` 3475 × `kSec` 3496, `kEmptyBtn` 3508, Dismissed (`kUnreject`)
  - `kBar` 3520 (`kPickGo`)
  - `kDrawer` 3529 (`findCard` 3467 + `kCtx` 3523, Escape and focus trap 5555–5559, focus moves on after approve/reject 5554)

## 2. Helpers
- **Pure:**
  - categories: CATS 2573, CAT_ORDER 2574, REQ 2576, catName 2575, reqQ 2577
  - text: htmlToText 2578, headCat 2581, decEnt 2338, deEntCo 2339
  - rules engine: extract 2582–2614
  - approvals: K 2615, srvOf 2619, srvOk 2620, approveF 2646
  - brand: BRAND_DEF/logoOk 2649, logoData/mediaOf 2650, brandLogos 2675, lmeta 2676, logoUsed 2677, brandFont 2698, FONT_LBL 2700, applyBrand 2701, brandOk 2705, brandTxt 2710, brandAdd 2711, bTouch 2768
  - knowledge: confOpts 3454, THEME_MAX/themeKey/postThemes 3456, supF 3459, kScope 3461, kSkip 3462, KCH 3475, KUSE 3476, kLane 3478, kSrc 3479, kWhy 3483, kMatch 3484, kSame 3485, kStat 3487, kSrcS 3490, kCut 3492, kFold 3507
  - sources: isUrl 3381, SRCK 3380, SRC_ACCEPT 3382, DISC 3377, addSource 4971, SRC_MAX/SRC_FILE_MAX 4970, pgKey 4975, pgPath 4976, siteHave 4977, siteErr 4978
  - versions and AI: publishK 5028, aiPieces 5311, aiAddFacts 5312
  - other: guessName 5307, pdfLine 5035
- **Rendering:**
  - general: ph 3247, empty 3250, readTrack 3397, addBox 3390, srcRows 3407, brandCard 3415, brandSrc 2738, aiDiscNote 5335
  - knowledge: kDialog 3463, unkPanel 3466, findCard 3467, apprLine/apprLine0 2636–2637, kLogo 3481, kSw 3482, kQuote 3486, kRowP 3488, kRowC 3493, kSec 3496, kNeeds 3509, kSum 3516, kToc 3519, kBar 3520, kCtx 3523, kDrawer 3529, kWork 3532
  - brand: brandBody 2755, brandBox 2743, logoTiles 2694, logoLine 2692, logoUseSel 2693
  - themes: themeHint 3457, themeForm 3458
  - website: sitePick 4986, limitTxt 4982
- **Shared with other views:**
  - Home: readTrack, addBox, supF, inSetup, expiredF
  - Studio: brandLogos, lmeta, logoLine, logoUseSel, brandFont, FONT_LBL, brandSrc, applyBrand, mediaOf, K, `S.ui.bEdit`
  - QA: approveF
  - Analytics: postThemes
  - Data: importData 2547, importExcel 5053, learn 2820
- **Dead:** intakeHTML 3383, siteNote 5001, A.intake 3445, A.kCat, A.kFilter 5138, A.paste 5111, `S.ui.kf`.

## 3. Handlers (all `A.*`)
- **Sources:**
  - navigation and demo: go 5067 (wrapped 5552), loadDemo 5113
  - adding sources: srcAdd 3423, srcPics 3423, addSrc 3438 (URL → website + scan + guessName; text → addText), ibIn 3437
  - files 5103: image ≤500 KB → media; csv/json → importData; txt/md/html ≤5 MB → addText; xls/xlsx → importExcel; pdf → readPdf; anything else → addSource with null text; drop on `#ib` 3449–3451
  - website: scan 5072, siteOpen 5086, siteSkip 3443, rdDone 3444, siteTick 5089, siteRead 5092, siteReadAll 5087
  - fact finding: discover 5115, aiAgain 3414, aiRead 5114
  - delSrc 5112 (removes the source and its pending findings)
  - basic 5071 (deletes objectiveAr on an objective edit; adds https:// to the website)
  - brand: brandAgain 5128, toBrandF 3893
- **Company info:**
  - bulk approval: kBulk 5132, kAsk 5134, kGo 5135 (`all|cat` / `plain|cat`; publishes when there is no category)
  - versions and export: kPublish 5138, ex knowledge 5268
  - navigation and selection: kJump 5549, kQ 5550, kPick 5539, kPickGo 5541 (`no` does not set `dec`)
  - review: kApprove/kReject 5116, kUnreject 5127, kKeep 5137, kAnswer 5130, kAdd 5139
  - drawer and toggles: kEv 5546, kEvX 5547, kMore 5548, kEmptyT 3117, kqAll 3118, kWorkOk 5088
  - editing: kEdit/kSave 5129, kPrimary 5131, kReapprove 5157 (dec `ra`), kDemoExpire 5157
  - brand editors: brandEdit 5119, brandUse 5120, brandUp/brandDrop 5117–5118, brandHex 5121, brandAddCol 5122 (max 12), brandFontSave 5123, brandLogo 5124 (≤500 KB → logoPrep)
  - logos: logoDel 4023, logoUse 4024

## 4. Endpoints (`server/companies.js`)
- `PUT /:id/state` 136: knowledge.mirror; an approved fact without evidence is stored pending → `downgraded`.
- `GET /:id/facts` 554: `{facts:[{id,cat,text,type,status:'approved'|'expired'|'rejected'|'pending',src,srcTitle,synthetic,ev,needs,date,approval?:{by,at,reviewBy,legacy}}], tracked?}`.
- `POST /:id/facts/decisions` 571:
  - Body: `{decisions:[{id,status,reviewBy?}]}`, at most 500.
  - Reply: `{results:[{id,fact}|{id,error:'not_found'|'no_evidence'|'invalid_review'}]}`.
  - Review date: default 365 days, at most 3 years. Every decision is written to the trail.
- `POST /:id/facts/:fid/demo-expire` 564: demo mode only.
- `POST /:id/website/pages` 607:
  - Body: `{url}`.
  - Reply: `{url,title,text,links:[{url,label}],chosen,chosenBy}`.
  - Errors: invalid_url, 429 too_many_attempts + Retry-After, blocked_host, timeout, too_large, unsupported_type.
- `POST /:id/fetch-url` 590: `{url}` → `{url,title,text}`; the same errors and limiter.
- `POST /:id/website/brand` 624: `{url}` → `{url,colors,neutrals,fonts,logo,logos:[{url,type,dataUrl,from,hint,recoloured?}],notes:[{code,count?}]}`.
- `POST /:id/sources/extract` 537:
  - Body: `{title,kind,text,lang}`.
  - Reply: `{facts:[{cat,text,ev,risk}],dropped,truncated,model}`.
  - Errors: 429, 503 ai_not_configured.
- `GET /api/ai/status` (app.js 112).

## 5. Shapes
- **Source:** `{id,title,kind,text|null,date,demo,cut?,url?,an?,aiAt?}`. Website titles are "Title — https://url".
- **Finding:**
  - Core: `{id,cat,text,type:'fact'|'interp'|'hyp'|'unknown'|'claim'|'conflict'|'user',status,date,src,ev,needs,isNew}`
  - Optional: `colors?`, `primary?`, `edited?`, `by?:'ai'`, `noEv?`, `dec?:'a'|'r'|'p'|'ra'`
  - Brand findings: `web:'brand'`, `brandKind`, `pageUrl`, `orig`, colours/`ink`/`surface`/`evs`, `font`, logo fields (`logo`, `logoUrl`, `share`, `hint`, `recoloured`, `lum`, `tone`, `box`)
- **Brand:** `{colors[5],font,logo,logos[≤4]:{id,use,from,lum,tone,box},from}`.
- **Media:** `{id,name,data,logo?,lib?,lum?,tone?,box?}`.
- **Knowledge version (kver):** `[{n,at,count,keys,added,removed}]`.
- **Server approval cache:** `DEC.facts[cid]={tracked,map}`. It lives in memory, never on the company.

## 6. Logic to preserve exactly
- **extract 2582–2614**
  - First drops pending unknowns, then dedupes on `cat|norm(text)`.
  - Reads each source by line: `#` / `##` headings, `[Button]` lines (ctas), brandid hex colours, risk words (claims).
  - okWeb filter for website sources (nav words, fewer than 4 words, number-heavy text; at most 12 per source and category, 6 for ctas).
  - Derived findings: geo, bilingual, LinkedIn/WhatsApp hypotheses, trial conflict, unknowns for missing REQ topics.
- **readPdf 5036–5050**
  - pdf.js loaded lazily from `/vendor`; 20 MB limit.
  - `pdfLine` repairs Arabic presentation forms.
  - Headings: a line ≥1.15× body height becomes `##`; the tallest line on page 1 (≥1.5×) becomes `#`.
- **importExcel 5053:** checks the PK / D0CF11E0 magic bytes, then sheets go to CSV and importData.
- **addText 5003:** refuses empty text and text with more than 2% control or replacement characters.
- **addSource 4971:** HTML to text; cut at 200,000 characters with `cut:true`.
- **decEnt / deEntCo 2335–2339:** two passes.
- **brandLogos 2675:** idempotent migration; at most 4 logos.
- **logoPng / logoTone 2663–2671:** canvas; at most 500 KB, minimum 128 px.
- **Approval rules:** approveF, supF, kScope, brandOk, confOpts, kLane, kFold, kStat. Essentials = REQ categories with an approved fact.
- **publishK 5028:** versions with added / removed keys.
- **decSync 2624–2633:**
  - Decision rules: `r` → rejected; `p` with an approval → pending; `ra` while approved → approved, review in 365 days; approved (`a`, or `user` and unrecorded while tracked) → approved, unless the server already has it approved.
  - Then `POST /facts/decisions`, delete `dec` on each fact the server accepted, `GET /facts` again, and set `DEC.facts`.
- **srvOk 2620:** while tracked, a fact counts as approved only if the server says approved, or it is pending with a local `dec`.
- **apprLine0 2637:** one of legacy, saving, expired, unrecorded, or recorded ("Approved by X on D · review by D").
- **kCut 3492, kCtx 3523:** exact match, then case-insensitive, then the first 60 characters (at least 12); 280 characters each side.
- **Website reading:**
  - 4 workers; on 429 `limitWait` pauses for 5–900 s.
  - Duplicates skipped with pgKey / siteHave.
  - siteGoOn runs the brand scan once, then fact finding.
- **brandScan 2730 / brandAdd 2711**
- **AI reading, aiDisc 5317 / aiDisc0 5322:**
  - 3 workers; pieces of up to 60,000 characters.
  - 429 → pause; 503 → AI off; any other error stops the run.
  - Sets `aiAt` on each source. aiAddFacts dedupes.
- **autoDisc 5342:** 500 ms debounce.
- **guessName 5307, syncDowngrade 5482**

## 7. UI state
- **`S.ui`:** view, disc, discDone, srcAdd, ib, kQ, kPick, kEv, editF, bEdit, kOpen, kEmpty, kqAll, mkTab, visits
- **`SRV`:** scanning, rd, site, brandBusy, brandNotes, aiRead, aiWait, aiDone, ai, aiInfo, aiBusy, logoFix, recs/qa caches, cfg.demo
- **`DEC`:** busy, facts
- **`MODAL`:** sitePick, kDialog, askBox

## 8. Size
About 150k characters: roughly 2,000 formatted lines. The largest parts are the V.know renderer (about 38k), brand/logo (about 30k), and website reading plus file reading (about 20k).
