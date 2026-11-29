# Library catalogue: open sources checked at the source (29 November 2026)

Checked 2026-11-29 against each source's own pages and live API responses (a few KB each); no book files were
downloaded, no personal data sent. Why NonCommercial (NC) licences exclude a paid product:
`docs/strategy/crack-cms-8/open_content_sources.md`. Not legal advice. **Unverified** marks what could not be read.

## Summary

| Source | API / bulk | Licence field | Host files? | Metadata + link? | Rate limit | Rec. |
|---|---|---|---|---|---|---|
| Europe PMC | REST, `fullTextXML` | `license` (core results); JATS `<license>` | CC BY, CC BY-SA, CC0; CC BY-ND unaltered | Yes | Unverified | a / b |
| PMC | E-utilities, Cloud (S3), OAI-PMH | `license_code`; `dc:rights` | As Europe PMC | Yes | 3/s; 10 with key | a / b |
| NCBI Bookshelf | E-utilities `db=books`; LitArch FTP | None in API | Open Access subset, via LitArch only† | Yes | 3/s; 10 with key | b |
| PubMed | `esummary` | None | n/a | Yes | 3/s; 10 with key | b |
| DOAB / OAPEN | OAI-PMH; CSV, JSON, MARC, ONIX | `BITSTREAM_License`; xoai `rights` | As Europe PMC | Yes (CC0) | `Crawl-delay: 10` | a / b |
| WHO IRIS | OAI-PMH, REST (both barred by robots.txt) | `dc.rights`, `dc.rights.uri` | No (CC BY-NC-SA 3.0 IGO) | Title + link | No harvesting | b |
| Project Gutenberg | `pg_catalog.csv`, RDF, OPDS | RDF `dcterms:rights` | US public domain | Yes | Website for humans only | c |
| Open RN | None | None (book page says CC BY 4.0) | Yes | Yes | n/a | a |
| LibreTexts | Commons API, `licensereport` | `mostRestrictiveLicense`, `specialRestrictions` | Only books with no NC or ND pages | Yes | `Crawl-delay: 5` | a / b |
| OpenStax | CMS API | `license_name`, `license_url` | No (NC-SA; bars AI ingestion) | Link only | n/a | b |
| CDC Stacks | OAI-PMH; JSON/CSV export | None | CDC-authored works | Yes | `Crawl-delay: 10` | a / b |
| bioRxiv / medRxiv | `api.biorxiv.org` | `license` | Not from their bulk bucket | Yes, link back | None stated | c |
| Internet Archive | Search, scrape, metadata APIs | `licenseurl`, `rights` (set by uploaders) | Only items checked as public domain or CC BY | Yes | Named User-Agent | b |
| MedlinePlus Connect | `connect.medlineplus.gov/service` | None | No | Yes | 100/min per IP | b |

† From search-result text only.

## Notes

**Europe PMC.** Example:
`https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=tuberculosis%20AND%20OPEN_ACCESS%3Ay%20AND%20LICENSE%3A%22cc%20by%22&resultType=core&format=json&pageSize=100&cursorMark=*`
returned 190,119 hits. Full text: `https://www.ebi.ac.uk/europepmc/webservices/rest/PMC13813270/fullTextXML`. Paging
uses `nextCursorMark`, and page sizes outside 1–1000 are rejected. `LICENSE:` matches exactly; no key is needed.
No published rate limit was found. The EMBL-EBI terms (revised 14 Oct 2026) allow blocking any use that stops service
to others. `europepmc.org/robots.txt` sets `Content-Signal: search=yes,ai-train=no,use=reference` and blocks AI
crawlers.

**NCBI.**

- **Base and limits.** `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/`. Responses carry
  `X-RateLimit-Limit: 3`. An API key raises the limit to 10/s and needs an NCBI account. Jobs of more than 100
  requests should run at weekends or between 21:00 and 05:00 ET.
- **`tool` and `email`.** NCBI's policy says "Use the URL parameter email, and tool for distributed software".
  Requests without them work. The guide (search text only) says a blocked IP is restored only once both are
  registered, and the email must be the developer's, not an end user's. Send `tool`; omit `email` or use a company
  role mailbox.
- **PMC.** Example:
  `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pmc&term=tuberculosis%5Bmh%5D+AND+%22cc+by+license%22%5Bfilter%5D&retmode=json&retmax=100`
  (17,369 hits). The licence is `license_code` in the metadata file, e.g.
  `https://pmc-oa-opendata.s3.amazonaws.com/metadata/PMC10009416.1.json` ("CC BY"), or OAI-PMH `dc:rights`:
  `https://pmc.ncbi.nlm.nih.gov/api/oai/v1/mh/?verb=GetRecord&identifier=oai:pubmedcentral.nih.gov:10009416&metadataPrefix=oai_dc`.
  Only Cloud, OAI-PMH, E-utilities and BioC may be used for automated retrieval; legacy FTP files were removed in
  August 2026. Cloud terms: credit NLM; no logo or implied endorsement; redistribute only data licensed for it; keep
  it current or say it is not.
- **Bookshelf.** Example:
  `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=books&term=nursing+pharmacology&retmode=json`. It has
  no licence field and no open-access filter, and `https://ftp.ncbi.nlm.nih.gov/pub/litarch/file_list.csv` has no
  licence column. Search text from the copyright pages says bulk download is allowed only for the OA subset via
  LitArch, and most titles are under traditional copyright.
- **PubMed.** Example: `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=36537061&retmode=json`.
  It returns citation fields only, with no abstract. A search stops at 9,999 records. NLM says publishers or authors
  may hold copyright in abstracts.

**DOAB and OAPEN.**

- **OAI-PMH:** `https://directory.doabooks.org/oai/request` and
  `https://library.oapen.org/oai/request?verb=ListRecords&metadataPrefix=xoai` (DOAB: 100 per page). In DOAB's xoai
  the licence sits on the bitstream (`rights` "CC-BY", `rightsuri`).
- **Bulk:** `https://memo.doabooks.org/file/oapen/DOAB.csv` and `https://memo.oapen.org/file/oapen/OAPENLibrary.csv`.
  Columns include `BITSTREAM_License`, `BITSTREAM_Download_URL` and Thema codes (`M` = Medicine and Nursing).
- **Metadata** is CC0. `/rest/search` refused this IP on both sites ("You address is not allowed to access this API");
  neither metadata page documents it.

**WHO IRIS.**

`https://iris.who.int/server/oai/request?verb=Identify` reports DSpace 7.6, but robots.txt disallows `/server/api/*`
and `/server/oai/*`, so harvesting needs WHO's consent. An item page shows `dc.rights` "CC BY-NC-SA 3.0 IGO". WHO
requires permission for commercial use and authorisation for its logo.

**Project Gutenberg.** The live site was down (503), so Wayback copies were read. The website is "intended for human
users only"; use mirrors, `wget -w 2 -m -H "https://www.gutenberg.org/robot/harvest?filetypes[]=html"`, or the
catalogue files, which are public domain. `https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv` is weekly
(columns Text#, Type, Issued, Title, Language, Authors, Subjects, LoCC, Bookshelves); RDF in `/cache/epub/feeds/` is
daily; OPDS starts at `https://www.gutenberg.org/ebooks/search.opds/`. RDF `dcterms:rights` reads
"Public domain in the USA.". Outside the US check local law; in India copyright runs 60 years after the author's death.
Link to landing pages, not files; commercial use of the trademark requires royalties.

**Open RN.** The Nursing Pharmacology 2e page states CC BY 4.0 and asks for credit to WisTech Open, a link to the
licence and a note of any changes. Read it at `https://wtcs.pressbooks.pub/pharmacology2e/`. Pressbooks
returned 403 even for robots.txt: download by hand and check the image credits.

**LibreTexts.** Search: `https://commons.libretexts.org/api/v1/search/books-v2?library=med&license=ccby&limit=25&page=1`
(62 books). Licence report: `https://commons.libretexts.org/api/v1/commons/book/med-24186/licensereport`. Both routes
are undocumented (taken from LibreTexts' public Conductor source). The book tag misleads: Nursing Pharmacology
(OpenRN) is tagged `ccby`, yet 6 of its 162 pages are NC-SA or undeclared (`specialRestrictions: noncommercial`).
PDFs: `downloads.libretexts.org/api/v1/download/{bookID}/pdf`.

**OpenStax.** `https://openstax.org/apps/cms/api/v2/pages/?type=books.Book&fields=title,license_name,license_url&limit=200`
lists 129 books. Every live medical or nursing title is CC BY-NC-SA 4.0; of those subjects, only retired first
editions show CC BY 4.0.
The Pharmacology for Nurses preface says the book "may not be used in the training of large language models or
otherwise be ingested" without written permission.

**CDC Stacks.** OAI-PMH: `https://stacks.cdc.gov/fedora/oai?verb=ListRecords&metadataPrefix=oai_dc`. Export:
`https://stacks.cdc.gov/fedora/export/view?from=2026-11-01T00:00:00Z&until=2026-11-20T00:00:00Z` (5,000 per page
with a `resumptionToken`; 253,345 records). Neither has a rights field. For partner manuscripts, "CDC will not
make public the publisher's final version unless allowed by copyright". CDC policy: most material is public domain;
credit "Source: CDC"; imply no endorsement, use no logos, and do not change the substance.

**bioRxiv / medRxiv.** Example: `https://api.biorxiv.org/details/medrxiv/2026-11-20/2026-11-21/0/json`; 30 per call
with a cursor; `?category=` filters by subject. Licences in that sample: `cc_by` 14, `cc_by_nc_nd` 8, `cc_no` 5,
`cc_by_nc` 2, `cc_by_nd` 1. bioRxiv's TDM page says its bulk bucket is not for redistribution or re-hosting, and tools
must link back. medRxiv pages returned 403.

**Internet Archive.** Example:
`https://archive.org/services/search/v1/scrape?q=subject%3Amedicine%20AND%20mediatype%3Atexts%20AND%20licenseurl%3A%2Acreativecommons%2A&fields=identifier,title,licenseurl,rights,possible-copyright-status&count=100`
(10,493 results; `count` takes 100–10,000, with a cursor). Item records are at
`https://archive.org/metadata/{identifier}`. Uploaders set the licence fields, which are mostly empty in the Medical
Heritage Library. IA requires a User-Agent naming the tool, version and AI model, and asks for delays and for
honouring 429.

**MedlinePlus Connect.** Example:
`https://connect.medlineplus.gov/service?mainSearchCriteria.v.cs=2.16.840.1.113883.6.90&mainSearchCriteria.v.c=E11.9&knowledgeResponseType=application/json`
returns `title`, `link` and `summary`. Terms: 100 requests a minute per IP, with a 300-second lock-out;
cache results for 12–24 hours; display and link the results, but do not copy pages; credit MedlinePlus. Health-topic
summaries are public domain; A.D.A.M. and ASHP content is copyrighted.

## Recommendations

**(a) Host the files**, after checking each item's licence and keeping a dated copy of it: Open RN books; PMC and
Europe PMC articles under CC BY, CC BY-SA or CC0 (CC BY-ND only unaltered); DOAB and OAPEN books (Thema `M*`) under
the same licences; LibreTexts books with no NC or ND restriction; CDC-authored Stacks documents.

**(b) Metadata and an external link:** WHO IRIS (curated by hand unless WHO agrees to harvesting); OpenStax; PubMed;
NCBI Bookshelf; MedlinePlus Connect; Internet Archive; every NC-licensed record above.

**(c) Skip:** bioRxiv and medRxiv (preprints are not peer reviewed, and re-hosting is barred); Project Gutenberg,
except a history-of-medicine shelf. Also avoid automated access where refused: Pressbooks, Bookshelf web pages,
the Gutenberg website, the IRIS API and OAI, and the DOAB and OAPEN REST APIs. Ask info@oapen.org or
repository@who.int for access instead.

## Not verified

Europe PMC rate limits and documentation (403); the E-utilities guide and the Bookshelf copyright pages (reCAPTCHA);
the DOAB and OAPEN REST APIs (refused this IP); the Pressbooks and medRxiv pages (403); the Internet Archive terms
(JavaScript only); Project Gutenberg's live pages (archived copies used); any LibreTexts terms-of-use page (none
found); a per-item rights field in CDC Stacks (none seen).

## Sources (with page dates)

- **Europe PMC:** https://www.ebi.ac.uk/about/terms-of-use (revised 14 Oct 2026); https://europepmc.org/robots.txt.
- **NCBI and NLM:** https://www.ncbi.nlm.nih.gov/home/about/policies/;
  https://ncbiinsights.ncbi.nlm.nih.gov/2017/11/02/new-api-keys-for-the-e-utilities/ (2 Nov 2017);
  https://support.nlm.nih.gov/kbArticle/?pn=KA-05317; https://www.ncbi.nlm.nih.gov/books/NBK25497/ and
  https://www.ncbi.nlm.nih.gov/books/about/openaccess/ (search text only);
  https://www.nlm.nih.gov/databases/download/terms_and_conditions.html (reviewed 21 May 2019).
- **PMC:** https://pmc.ncbi.nlm.nih.gov/tools/openftlist/ (24 Aug 2026); https://pmc.ncbi.nlm.nih.gov/tools/pmcaws/
  (31 Aug 2026); https://pmc.ncbi.nlm.nih.gov/about/copyright/ (9 Sep 2025);
  https://pmc-oa-opendata.s3.amazonaws.com/README.txt.
- **DOAB / OAPEN:** https://www.doabooks.org/en/librarians/doab-metadata; https://www.oapen.org/librarians/metadata.
- **WHO:** https://www.who.int/about/policies/publishing/copyright (© 2026); https://www.who.int/about/policies/terms-of-use;
  https://iris.who.int/robots.txt.
- **Project Gutenberg (Wayback copies):** https://www.gutenberg.org/policy/robot_access.html (1 Nov 2026);
  https://www.gutenberg.org/ebooks/offline_catalogs.html (26 Aug 2026); https://www.gutenberg.org/policy/permission.html
  (7 Sep 2026).
- **Open RN:** https://www.wistechopen.org/textbook/nursing-pharmacology-2nd-edition.
- **LibreTexts:** https://med.libretexts.org/robots.txt; https://github.com/LibreTexts/conductor.
- **OpenStax:** https://openstax.org/books/pharmacology/pages/preface.
- **CDC:** https://stacks.cdc.gov/help; https://stacks.cdc.gov/pap; https://www.cdc.gov/other/agencymaterials.html
  (reviewed 28 Oct 2026).
- **bioRxiv / medRxiv:** https://api.biorxiv.org/; https://www.biorxiv.org/tdm.
- **Internet Archive:** https://archive.org/developers/bots.html.
- **MedlinePlus:** https://medlineplus.gov/medlineplus-connect/web-service/ (24 Aug 2026);
  https://medlineplus.gov/about/using/usingcontent/ (23 Nov 2026).
- **Thema:** https://ns.editeur.org/thema/en/M.
