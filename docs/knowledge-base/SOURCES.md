# Knowledge Base — Sources & Licensing

**This is the legally-defensible source whitelist.** Anything not on
this list must NOT enter the knowledge base. The connector layer and
`IngestionService` enforce this; the admin UI exposes a per-source
toggle.

## Correction (29 November 2026)

A licence check (`docs/strategy/crack-cms-8/open_content_sources.md`, 112 sources) found that several rows below
were wrong: StatPearls is not public domain, current OpenStax books are CC BY-NC-SA 4.0 and forbid use in AI
products without written permission (checked on the Anatomy and Physiology 2e preface page), WHO publications
are CC BY-NC-SA 3.0 IGO, and "Government of India Open Data" (GODL) covers data.gov.in datasets only, not
ministry or UPSC publications. The table now shows the verified licences. **The code still registers the old
values**: `backend/knowledge_base/ontology/loader.py` `WHITELIST_SOURCES` keeps these sources active with the old
licence labels, and `knowledge_base/connectors/ncbi.py` labels NCBI records public domain and searches StatPearls.
Deactivating them, and the copyrighted textbook PDFs in `backend/Medura_Train/textbooks/` (Harrison, Park, Ghai,
Nelson: on the never-ingest list below), are owner decisions recorded in that file.

## Whitelisted sources

| Slug | Name | License | Commercial OK | Source URL |
|---|---|---|---|---|
| `internal-notes` | CrackLabs Internal Notes | Internal | Yes (your content) | cracklabs.app |
| `internal-pyqs` | CrackLabs Internal PYQ Corpus | Internal | Yes (your content) | cracklabs.app |
| `ncbi-bookshelf` | NCBI Bookshelf / StatPearls | Not public domain: StatPearls is copyrighted by StatPearls Publishing; other Bookshelf books carry their own licences | **No** (StatPearls); per book otherwise | ncbi.nlm.nih.gov/books |
| `pubmed-central-oa` | PubMed Central Open Access | Per article (CC0, CC BY, CC BY-SA, CC BY-ND, or NC variants) | Only the commercial-use subset (CC0, CC BY, CC BY-SA, CC BY-ND) | ncbi.nlm.nih.gov/pmc |
| `openstax-anatomy` | OpenStax — Anatomy & Physiology | CC BY-NC-SA 4.0; no AI/LLM use without written permission | **No** (permission via OpenStax's reuse request) | openstax.org |
| `openstax-microbiology` | OpenStax — Microbiology | CC BY-NC-SA 4.0 (current edition) | **No** (as above) | openstax.org |
| `openstax-psychology` | OpenStax — Psychology 2e | CC BY-NC-SA 4.0 (OpenStax's standard licence now) | **No** (as above) | openstax.org |
| `who` | World Health Organization | CC BY-NC-SA 3.0 IGO | **No** (WHO permission) | who.int |
| `mohfw-india` | MoHFW India | Government of India copyright; the Standard Treatment Guidelines portal asks for permission | Ask first | mohfw.gov.in |
| `icmr` | Indian Council of Medical Research | Government of India copyright; reproduction allowed with acknowledgement | Yes, with prominent acknowledgement | icmr.gov.in |
| `nmc-india` | National Medical Commission | Government of India copyright; non-commercial copying only | **No** | nmc.org.in |
| `nhm-india` | National Health Mission | Government of India copyright (terms not verified) | Unverified | nhm.gov.in |
| `upsc` | Union Public Service Commission | UPSC copyright (terms not verified; exam papers are the exam body's copyright) | Unverified: confirm with UPSC | upsc.gov.in |
| `nhs-cks` | NHS Clinical Knowledge Summaries | NICE licence, UK use only | **No** | cks.nice.org.uk |
| `radiopaedia` | Radiopaedia.org | CC BY-NC-SA 3.0 (modified) | **No** | radiopaedia.org |
| `user-attested` | User uploads with rights attestation | Per-user ToS | Per upload | user-uploaded |

## Sources we will NEVER ingest

Even with permission, ingesting these exposes CrackLabs to statutory
damages and platform bans. The loader has a hard guard against each
of these markers (case-insensitive, scanned on every chunk):

- **Textbooks** — Harrison's, Bailey & Love, Robbins, Park, Ghai,
  Nelson, Ganong, Guyton, KD Tripathi, Katzung, Harper, Goodman &
  Gilman, Williams, Davidson, Oxford Handbook, CMDT, Hutchison.
- **Competitor platforms** — Marrow, PrepLadder, DAMS, PrepCMS,
  GoMed.
- **Publisher brands** — Elsevier, McGraw-Hill, Wolters Kluwer, CBS
  Publishers, Oxford Medical, Lippincott.

These are owned by publishers; "permission from a friend" is not a
license grant. The legal fee to obtain a real license is in the
hundreds of thousands of dollars — and is rarely granted to B2C
edtech startups.

## What a paid product can use (29 November 2026)

The earlier reasoning here ("StatPearls is public domain, OpenStax is CC BY 4.0, WHO is public domain") no
longer holds (see the correction above). Sources verified as usable in a paid product, with attribution, are in
`docs/strategy/crack-cms-8/open_content_sources.md`: among them ICMR and NTEP/NCDC guidelines (reproduction with
acknowledgement), the commercial-use subset of PubMed Central Open Access, Wikipedia medical articles (CC BY-SA),
Open RN nursing textbooks (CC BY), fully CC BY / CC BY-SA LibreTexts books, Wikimedia Commons free files, Servier
Medical Art (CC BY), CDC and NCI material (mostly public domain), NLM's public-domain MedlinePlus and LiverTox,
openFDA drug labels (CC0) and UK Open Government Licence material.

**The retrieval + reasoning layer is the moat.** Whoever builds the
best citation engine + KG + medical ontology over free sources wins.
Stolen PDFs are not a moat — they're a liability.

## How the licence guard works

1. `KnowledgeSource.license` is the only license a chunk may carry.
2. `IngestionService` checks `PROHIBITED_LICENSE_MARKERS` against
   every chunk's text before writing.
3. `ConnectorBase._guard_text` does the same at the source layer.
4. `UserUploadsConnector` re-checks on every user upload.

Adding a new source requires:
1. Confirming the license is on the whitelist above.
2. Adding a `KnowledgeSource` row with correct `attribution` +
   `citation_template`.
3. Writing a connector that fetches from that source.
4. Documenting the source in this file.

If you cannot complete step 1, do not add the source.