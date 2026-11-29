# Digital library (`/library`)

A searchable library of real, free medical resources (open textbooks, guidelines, review articles, syllabi and
official pages) for every track: MBBS, NEET PG, INI-CET, FMGE, UPSC CMS, state MO, nursing and BCBR. Every record
links to its publisher and states its licence; files are offered only where the licence allows redistribution.

Built 2026-11-29. Source verification: [strategy/library/open_sources_verified.md](./strategy/library/open_sources_verified.md).

## Where it lives

| Part | Path |
|---|---|
| Django app | `backend/library/` (`models.py`, `licences.py`, `taxonomy.py`, `records.py`, `importer.py`, `views.py`, `urls.py`, `admin.py`) |
| Source adapters | `backend/library/ingest/` (`europepmc.py`, `doab_oai.py`, `urlmeta.py`, `http.py`) |
| Commands | `backend/library/management/commands/` (`library_sync`, `library_load_seed`, `library_fetch_files`, `library_check_links`) |
| Bundled records | `backend/fixtures/library/*.json` (`curated.json`, `doab.json`, `europepmc.json`), loaded on deploy by `release.sh` |
| Tests | `backend/library/tests.py`, `backend/library/tests_doab.py`, `frontend/tests/unit/library.test.ts` |
| Frontend | `frontend/src/app/library/` (home, `search`, `subject/[slug]`, `[id]`, `read/[id]`), `frontend/src/app/my-library/`, `frontend/src/app/admin/library/`, `frontend/src/components/library/`, `frontend/src/lib/library{Shared,Server,Api}.ts` |
| PDF reader | `frontend/src/components/library/PdfReader.tsx` (pdfjs-dist 6.5.438; worker copied to `public/pdfjs/` by `scripts/copy-pdf-worker.mjs` on `npm run dev` / `npm run build`) |

## Data model

| Model | Purpose |
|---|---|
| `LibrarySource` | A provider (Europe PMC, DOAB, curated list, admin URL import): homepage, terms URL and summary, `is_active`, `allow_file_hosting` (owner switch, off by default), `last_synced_at` |
| `LibraryResource` | One record: bibliographic fields, category (book, chapter, article, review, guideline, study_material, syllabus, web), format, academic level, licence (`access_status`, `licence`, `licence_url`, `attribution`, `licence_verified`), provenance and identifiers (source FK, `source_record_id`, `source_url`, `download_url`, DOI, ISBN, PMID, PMCID, canonical `url_key`, `title_key`), subjects and exams as `,slug,` tags, `search_text`, optional hosted file (`file`, size, SHA-256, pages), cached `ai_summary`, workflow (`status` published/pending/rejected/broken, `metadata_origin` source/extracted/human, `is_featured`, `view_count`, link check) |
| `LibraryImportRun` / `LibraryImportLog` | Every import (sync, seed, URL, retry) with counts, status, error and per-record outcomes (created, duplicate, skipped, failed with the payload, so failures can be retried) |
| `LibraryBookmark`, `LibraryCollection` (+ `LibraryCollectionItem`), `LibraryReadingProgress`, `LibraryNote` | The personal library: bookmarks, private named collections, reading history and last page, private notes. All four are deleted with the account (`accounts/account_deletion.py`) |

Migration: `library/0001_initial`.

## Licences: what the site does with each record

`library/licences.py` turns the source's licence text or URL into an `access_status`:

| access_status | Licences | What the site offers |
|---|---|---|
| `download` | CC BY, CC BY-SA, CC BY-ND | Abstract shown, AI summary allowed, file may be hosted (once the owner enables the source) |
| `public_domain` | CC0, public domain | As above |
| `open_access` | Any non-commercial licence (CC BY-NC*, WHO CC BY-NC-SA IGO, OpenStax) | Details and links to the source and its PDF; no abstract copy, no hosted file, no AI summary (CrackCMS is commercial) |
| `external` | Free to read, no reuse licence stated (most government documents) | Details and links only |
| `metadata` | Copyrighted | Bibliographic details only |
| `unverified` | Not yet checked | Details and links; the label says the licence is not checked |

Editors confirm a licence at the source with the "Mark licence checked" action; an editor's change sets
`metadata_origin = human`, and imports never overwrite such a record.

## Sources and ingestion

- **Europe PMC REST** (`library_sync --source europepmc`): open-access reviews per subject (most cited first) and
  practice guidelines. Abstracts are kept only under licences that allow reuse.
- **DOAB OAI-PMH** (`library_sync --source doab_oai`): English medicine and nursing books (Thema/BIC "M", veterinary
  excluded). DOAB metadata is CC0. DOAB's REST API refuses our address and is not used. Pages are fetched politely
  (1 request a second) and every page of a walk must come from the same server list (DOAB's mirrors differ).
- **Curated list** (`fixtures/library/curated.json`): Indian national guidelines and programmes, WHO and CDC
  guidance, open textbooks (Open RN, OpenStax, LibreTexts, NCBI Bookshelf), exam notices and research-methods
  resources; every URL fetched and its licence taken from the publisher (conservative where unclear).
- **Admin URL import** (`/admin/library`, `POST /api/library/admin/import-url/`): reads a page's citation metadata
  (and Crossref for a DOI); refuses private, loopback and non-web addresses; the record starts as pending with an
  unchecked licence.

Duplicates are detected by DOI, ISBN, canonical URL, then title + first author + year (a title match with a
different DOI or ISBN is another volume, not a duplicate). Same-source records are skipped. Every run is logged.

## Commands

```bash
python manage.py library_load_seed --apply              # bundled records (release.sh runs it on every deploy)
python manage.py library_sync --source europepmc --subject anatomy --limit 50 --apply
python manage.py library_sync --source europepmc --all-subjects --limit 200 --export fixtures/library/europepmc.json
python manage.py library_sync --source doab_oai --limit 20000 --export fixtures/library/doab.json   # DOAB_OAI_CACHE_DIR caches pages
python manage.py library_fetch_files --limit 50 --max-mb 40 --apply   # copies PDFs only for hostable records of enabled sources
python manage.py library_check_links --apply            # marks broken links (two failures in a row)
```

## API (`/api/library/`)

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET home/` | public | Totals, sections (featured, guidelines, books, CMS, reviews, nursing, research, most read, recent), subjects, sources (cached 5 min) |
| `GET resources/` | public | Search and filters: `q`, `subject`, `category`, `exam`, `access`, `format`, `level`, `language`, `year_from`, `year_to`, `author`, `publisher`, `downloadable=1`, `source`, `sort` (relevance, recent, year, title, popular), `page`, `page_size` (max 48) |
| `GET facets/` | public | Counts by category, licence, format, subject, language, decade for the same filters |
| `GET resources/<id>/` | public | Full record with licence explanation fields, citations (APA, Vancouver, BibTeX), related records, `indexable`; with a login also `viewer` (bookmark, collections, progress, notes) |
| `POST resources/<id>/view/` | public | Counts one reader (sent once per browser session by the page; server renders never count) |
| `GET resources/<id>/file/` | public | The hosted file, only for hostable records (`?download=1` for an attachment) |
| `GET sitemap/` | public | Indexable records for the site map |
| `POST/DELETE resources/<id>/bookmark/`, `POST resources/<id>/progress/`, `GET/POST resources/<id>/notes/`, `PATCH/DELETE notes/<id>/`, `GET me/`, `GET/POST collections/`, `GET/PATCH/DELETE collections/<id>/`, `POST collections/<id>/items/`, `DELETE collections/<id>/items/<resource_id>/` | login | The personal library (each user sees only their own) |
| `POST resources/<id>/summary/` | login | AI summary of a reusable abstract, grounded in it; 1 AI token the first time, then cached for everyone; refunded when AI is unavailable; extractive fallback in `AI_OFFLINE_MODE` |
| `GET admin/stats/`, `GET admin/runs/`, `GET admin/runs/<id>/`, `POST admin/runs/<id>/retry/`, `POST admin/import-url/`, `GET admin/resources/`, `POST admin/resources/bulk/`, `PATCH admin/sources/<id>/` | admin | Overview, import runs and logs, retry of failed records, URL import, review queue, bulk publish / reject / verify licence / feature / mark broken, per-source switches |

Throttles: `library` 120/min (search, facets, view pings), `library_file` 30/min.

## Pages

| Route | What it is |
|---|---|
| `/library` | Discovery: search, quick links, real totals, 21 subjects with counts, sections, licence explainer, sources, FAQ (CollectionPage + FAQPage JSON-LD) |
| `/library/search` | Server-rendered results with filters, active-filter chips, refine counts and pagination (noindex, follow) |
| `/library/subject/<slug>` | 21 subject pages: own introduction, books and guidelines, reviews, link to practice (`/mbbs#<slug>`, `/nursing`, `/bcbr`) |
| `/library/<id>-<slug>` | Record page: licence in plain words, read at source / PDF at source / read here / download (as the licence allows), abstract where reusable, identifiers, keywords, bookmark, collections, private notes, AI summary, citations, related records. Book, Chapter or ScholarlyArticle JSON-LD |
| `/library/read/<id>` | PDF reader for hosted files: page at a time, zoom and fit, keyboard paging, find in the PDF, full screen, last page remembered (account and browser) |
| `/my-library` | Bookmarks, collections (create, rename, delete, open) and reading history (login) |
| `/admin/library` | Stats, review queue with bulk actions, URL import, sources (active, file hosting), import runs with logs and retry |

**Indexing.** Record pages are indexed only when they carry text of their own or are curated: curated records,
editor-checked records, and books, guidelines, syllabi and study material with a description. The thousands of
review records (an abstract that is also on PubMed, or no text) are `noindex, follow` and stay out of the site
map. Search and reader pages are never indexed; `/my-library` and `/library/read` are disallowed in robots.txt.

**Integration.** Sidebar ("Library"), public nav, footer, site map (home, 21 subjects, indexable records), the
question bank (a chosen subject links to its library page), the MBBS hub subject sections, and
`/free-medical-books`.

## Counts on 2026-11-29

All counts are real records in the bundled files (`backend/fixtures/library/`); a load into a test database
created every one of them (0 duplicates across sources, 0 invalid, 7 seconds on SQLite).

| File | Records | What it is |
|---|---|---|
| `curated.json` | 261 | Indian national guidelines and programmes, WHO/CDC guidance, open textbooks, exam notices, research-methods resources (every URL fetched; licence from the publisher) |
| `doab.json` | 6,187 | English medicine and nursing books from DOAB (IntechOpen, MDPI, Frontiers, RAND, university presses) |
| `europepmc.json` | 4,437 | Open-access reviews (about 200 per subject, most cited first) and 411 practice guidelines |
| **All** | **10,885** | |

| Licence label | Records |
|---|---|
| Open licence (`download`: CC BY, BY-SA, BY-ND) | 7,978 |
| Public domain / CC0 | 31 |
| Free to read, non-commercial (`open_access`) | 2,114 |
| Free at the source, no reuse licence (`external`) | 755 |
| Details only (`metadata`) | 6 |
| Licence not checked (`unverified`) | 1 |

By type: 6,274 books, 4,031 review articles, 527 guidelines, 38 web references, 10 syllabi and exam notices,
5 study materials. 8,695 records link to a PDF at the source (6,638 under a licence that allows hosting);
8,205 have an abstract or description the licence lets us show; 1,057 have no subject tag (mostly DOAB books
coded only as broad "Medicine"; they are still found by search). Subjects (up to three per record): general
medicine 2,294, pathology 1,432, community medicine 1,408, general surgery 895, microbiology 860, psychiatry 666,
pharmacology 655, physiology 600, obstetrics & gynaecology 556, paediatrics 542, radiodiagnosis 510,
biochemistry 463, forensic medicine 462, research methods 392, anaesthesia 378, nursing 360, orthopaedics 360,
ophthalmology 337, dermatology 323, anatomy 291, ENT 287.

No file is hosted yet: hosting needs the owner's switch per source and a media volume (Owner steps).

## Owner steps

1. Deploy runs `library_load_seed --apply` (release.sh): about 10,800 records on the first deploy, a few seconds on
   later ones. Nothing else is needed for the catalogue.
2. **Hosting files (optional):** attach a persistent volume for `MEDIA_ROOT` on Railway, turn on "Host files" for a
   source in `/admin/library` (only after reading its terms), then run
   `python manage.py library_fetch_files --limit 200 --apply`. Only hostable records (CC BY, CC BY-SA, CC BY-ND, CC0,
   public domain) are copied. Without this the reader is unused and every record links to its source.
3. **Link checks:** run `library_check_links --apply` monthly (not scheduled yet).
4. **Review:** check licences of featured and curated records with "Mark licence checked"; reject anything wrong.

## Known limitations

- Search is word matching over titles, authors, keywords and abstracts (no stemming or ranking by relevance score
  beyond title matches). PostgreSQL full-text search is the next step at larger sizes.
- No scheduled sync: new Europe PMC or DOAB records arrive by re-running `library_sync --export` and deploying, or
  `library_sync --apply` on the server.
- DOAB's "M" coding is broad: some books are on the edges of medicine, and 1,057 records have no subject tag
  (they are still searchable). MDPI `/books/pdfview/` links are counted as PDFs but were not checked (MDPI refused a header
  request).
- The local dev API proxy (`app/api/proxy/[...path]`, local runs only with `NEXT_PUBLIC_USE_API_PROXY=true`) never
  ends binary responses, so the reader cannot load a PDF through it; production calls the API directly.
