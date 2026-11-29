# Crack CMS 8: open content a paid product may legally use (29 November 2026)

Prepared for the owner, who asked to "find medical books and things all over the internet" to grow content for more
exams and student types. For each source it gives the licence, whether a paid (₹129/month) product may use it, and
how. This is research, not legal advice. §8 ends with the questions a lawyer should answer before anything uncertain
goes live.

Related files:

- `docs/knowledge-base/SOURCES.md`: the knowledge-base source whitelist. Several of its licence entries are wrong as
  of today (§0).
- `docs/strategy/crack-cms-8/market_research.md`: audiences and products for 8.0.

## How to read this file

- **Sources.** [S#] points to the list at the end. Every page was accessed on 2026-11-29.
- **high:** the source's own licence, terms or policy page, or the text of the statute or judgment.
- **medium:** a reputable secondary source (news, Wikipedia, a university library guide), or the source's own page
  seen only in search-result text, marked **†**, because the site blocked automated reading.
- **low:** a blog, aggregator or forum, or sources that contradict each other.
- **not found** means I looked and found nothing usable. **not opened** means the text exists only as a PDF or other
  file, which this research did not open.
- **Commercial use.** Creative Commons defines NonCommercial use as use "primarily intended for or directed toward
  commercial advantage or monetary compensation", and judges the use, not the user [S1]. A subscription product,
  including its AI tutor's retrieval index, is commercial use. The CC FAQ also says NC material should not be mined for
  commercial purposes where permission is needed [S1].
- **Rules kept:** web search and HTML pages only. No PDF, EPUB, ZIP or dataset file was downloaded or opened. No
  logins, forms or contact with anyone. No git commands. No file was edited except this one.
- **Blocked sites:** NCBI Bookshelf (a browser check), UPSC, NICE, Radiopaedia, data.gov.in, PIB,
  nationalarchives.gov.uk, Pressbooks sites and StatPearls refused automated reading. Those rows say so and carry lower
  confidence.

## Key findings

1. **OpenStax is no longer usable by default.** Its current books are CC BY-NC-SA 4.0 and say commercial use needs
   permission [S5]–[S9]. They also forbid using the book to train large language models, or putting it into
   generative AI offerings, without written permission. OpenStax's help centre says all its textbooks are
   CC BY-NC-SA [S10][S11]. Copies released earlier under CC BY 4.0, such as the LibreTexts mirrors, stay under
   CC BY 4.0 because CC licences cannot be revoked [S1][S15][S16]. Use those copies only after legal review.
2. **StatPearls is not public domain.** Its own terms forbid copying, distributing or otherwise exploiting its content
   [S26]†. Most NCBI Bookshelf content is under traditional copyright [S25]†. The repo's whitelist calls StatPearls
   "US Public Domain" (§0).
3. **WHO material is non-commercial.** WHO publications, including the 2025 Essential Medicines List, are
   CC BY-NC-SA 3.0 IGO, and commercial use needs WHO's permission [S56][S57][S58]. WHO datasets may be used only for
   public-health purposes and may not be sold [S59]. ICD-11 is CC BY-ND 3.0 IGO, so it can be used commercially only
   word for word [S60][S61]†.
4. **Indian government works are copyrighted, not public domain.** The government owns them, and copyright lasts 60
   years from publication [S42][S43]. The law lets anyone reproduce only Gazette matter, government committee reports
   laid before a legislature, and judgments [S44]. For everything else, each portal's own policy decides:
   - ICMR, NCDC and the Central TB Division allow reproduction with prominent acknowledgement [S46]–[S48].
   - The Standard Treatment Guidelines portal asks for permission by email first [S49].
   - NMC allows only non-commercial copying [S50].
   - GODL-India covers datasets on data.gov.in, not ministry guidelines [S53].
5. **Exam papers belong to the exam body.** The Delhi High Court held that a question paper is a literary work, that
   the board is its first owner, and that a commercial publisher cannot claim fair dealing [S70].
   - UPSC publishes its papers and answer keys [S71]†, but its copyright policy could not be read.
   - In September 2026 NBEMS called recall questions a breach of the NEET-PG 2026 non-disclosure agreement and warned
     coaching institutes against them [S77].
6. **A permissive dataset licence does not clear the questions inside it.** MedQA's USMLE questions were scraped from
   commercial question banks [S98]. MedMCQA's training set is mock tests and online test series [S96]. MMLU collected
   practice questions online [S104].
7. **Images.** These work for a paid product: Servier Medical Art (CC BY 4.0) [S84], NIH BioArt [S85], CDC PHIL
   (mostly public domain) [S62] and Wikimedia Commons (free licences only) [S81]. These do not, without a licence:
   DermNet (CC BY-NC-ND 4.0, no AI training) [S92] and Radiopaedia (modified CC BY-NC-SA 3.0) [S91]†.
8. **The best large, safe collections** are:
   - Wikipedia (CC BY-SA 4.0) [S31];
   - the commercial-use group of the PMC Open Access subset [S87][S88];
   - the Open RN nursing textbooks (CC BY 4.0) [S22];
   - US federal text from CDC, NCI and NLM [S62]–[S66];
   - openFDA (CC0) [S108].

## 0. Current exposure in this repository

I found these while checking how the platform takes in content. Nothing was changed. Each row ends with a suggested fix
for the owner or a developer.

| Item | What it says or does | What the sources say | Suggested fix |
|---|---|---|---|
| `docs/knowledge-base/SOURCES.md`, row `ncbi-bookshelf` ("NCBI Bookshelf / StatPearls", "US Public Domain", commercial OK) | Treats StatPearls as public domain | StatPearls' terms forbid copying [S26]†. Most Bookshelf content is under traditional copyright [S25]† | Mark it not allowed; stop ingesting StatPearls |
| `backend/knowledge_base/connectors/ncbi.py` | The docstring says it sets `license=public_domain` for every NCBI record by default. It searches `StatPearls[Book]` and fetches through E-utilities | PMC's Open Access subset includes NC licences [S87][S88]. Bookshelf allows automated download of its OA subset only through NLM's LitArch FTP service [S25]† | Read each record's own licence; keep only PMC's commercial-use group; drop automated Bookshelf fetches |
| `SOURCES.md` and `ncbi.py`: `openstax-anatomy`, `openstax-microbiology`, `openstax-psychology` ("CC BY 4.0") | Assume CC BY 4.0 | Now CC BY-NC-SA 4.0, with a clause against ingestion into AI products [S5][S6][S10] | Remove, or move to "only with permission" (§1) |
| `SOURCES.md`, row `who` ("Public Domain") | Treats WHO as public domain | CC BY-NC-SA 3.0 IGO; commercial use needs permission [S56][S57] | Mark it non-commercial |
| `SOURCES.md` rows `mohfw-india`, `icmr`, `nmc-india`, `nhm-india` and `upsc` ("Government of India Open Data"), and `LICENSE_GOVT_INDIA` in `backend/knowledge_base/models.py` | Treat all of these as open data | GODL covers data.gov.in datasets only [S53]. Each portal has its own policy (§2.2), and NMC forbids republication without written permission [S50] | Store each portal's actual policy |
| `SOURCES.md`, row `nhs-cks` ("CC BY-NC-SA 3.0") | Lists Clinical Knowledge Summaries as NC content | NICE says CKS and the BNF are outside its open licence, and use outside the UK needs a NICE licence [S67]† | Remove |
| `SOURCES.md`, row `radiopaedia` (non-commercial) | Whitelisted for a paid product | Modified CC BY-NC-SA 3.0; commercial use needs permission [S91]† | Remove unless licensed |
| `backend/Medura_Train/textbooks/` | Holds the PDFs listed under this table, plus notes named after the same books (the notes were not reviewed) | `docs/audit/RAG_BENCHMARK.md` says results once came "almost only from the two copies of the Ghai paediatrics PDF", so the RAG store indexes these files. `.gitattributes` sends `**/textbooks/*.pdf` to Git LFS; whether these files are committed was not checked, because no git command was run | Get legal advice, and keep them out of student-facing retrieval until then |
| `docs/audit/MEDICAL_ACCURACY_MISSION_PLAN.md`, rule 5 | Copyrighted books are for "internal retrieval and verification", and students see citations and short snippets | Indian fair dealing covers private or personal use including research, criticism or review, and news reporting [S44]. The court refused that defence to a commercial publisher [S70]. The law on AI use is unsettled: there is only an interim order in ANI v OpenAI, and DPIIT's licensing plan is still a proposal [S3][S4] | Get a written legal opinion before relying on this rule |
| `backend/importers/neetpg/models.py` (`recall_status`: recall / coaching_compiled / official_compiled) and `backend/questions/recall_*.py` | The question bank holds recall and coaching-compiled items | NBEMS treats compiling or reproducing recall questions as a breach of its non-disclosure agreement [S77]. Coaching compilations are the coaching publisher's own work | Owner decision: label these items and restrict who sees them |

The PDFs in `backend/Medura_Train/textbooks/` are named:

- Copy of Harrison_s Principles of Internal Medicine-17ed_2010
- Copy of Park Textbook of Preventive and Social Medicine (two copies)
- Copy of Ghai Essential Pediatrics, 9e
- Copy of Nelson Textbook of Pediatrics

Personal certificates sit in the `backend/Medura_Train/` root folder. They are a privacy issue, not a licensing one.
`RAG_BENCHMARK.md` already keeps them out of retrieval and asks for an owner review.

## 1. Open textbooks

| Source | Licence | Commercial / adapt | Attribution | Scope and use here | Risks | Conf. |
|---|---|---|---|---|---|---|
| **OpenStax, current editions** (https://openstax.org): Rice University's free books. Checked: Anatomy and Physiology 2e (2022) [S5], Microbiology (2016) [S6], Pharmacology for Nurses (2024) [S7], Biology 2e (2018) [S8]. An eight-title nursing series was completed in Sep 2024 [S14] | CC BY-NC-SA 4.0 on every book page checked [S5]–[S8]. The help centre says all its textbooks are CC BY-NC-SA [S10]. Wikipedia says OpenStax "has now standardised all of its textbook licences" (its source was retrieved 9 Sep 2026); the date of the change is not confirmed [S13] | No, without permission through OpenStax's Content Reuse Request Form [S11]. Adaptations must stay NC-SA | Redistributed copies need an "Access for free at openstax.org" line. OpenStax and Rice names, logos and covers are excluded from the licence [S5] | Would cover anatomy, microbiology, pharmacology and nursing, but only after written permission | Every page checked bars LLM training, or ingestion into generative AI offerings, without written permission [S5]–[S8]. The AI FAQ allows AI use only for noncommercial education [S12]. The 2013 A&P page shows both CC BY (in the citation) and NC-SA (in the footer) [S9] | high |
| **Earlier CC BY copies of OpenStax books**: the LibreTexts copies of Microbiology (OpenStax) and Pharmacology for Nurses (OpenStax) | Labelled CC BY 4.0 [S15][S16] | Yes / yes, if the CC BY 4.0 label was right when the copy was made, because CC licences cannot be revoked [S1] | Title, author, source, licence (TASL) [S2], crediting OpenStax and LibreTexts | Microbiology and nursing-level pharmacology for the RAG library and flashcards, after legal review | Conflicts with OpenStax's current position. Not confirmed when, or whether, the nursing titles were released under CC BY: Rice's launch news names no licence [S14]. Keep a dated snapshot of the label | medium |
| **Anatomy & Physiology, Oregon State University** (an OpenStax adaptation): https://open.oregonstate.education/anatomy2e/ | CC BY-SA for the adapted text, CC BY for the OpenStax images; 2e published 1 Sep 2025 [S21]† | Yes / yes, share-alike | TASL; adaptations must be CC BY-SA | Alternative anatomy and physiology source for the RAG library and flashcards | Licence seen only in search text, because Pressbooks blocked the reader | medium† |
| **LibreTexts Medicine library**: https://med.libretexts.org | Set page by page; the library home page is "not declared" [S20]. Human Anatomy (OERI): CC BY 4.0 on 169 of 172 pages [S17]. Vaccine Practice for Health Professionals: CC BY-SA 4.0 [S19]†. Cell Biology, Genetics and Biochemistry for Pre-Clinical Students: CC BY-NC-SA 4.0 on 96% of pages [S18]† | Depends on the book | Each book has a "Detailed Licensing" page in its back matter | Index only books whose Detailed Licensing page shows CC BY, CC BY-SA or public domain for every content page | One book can mix licences, and remixes copy upstream mistakes | high [S17][S20]; medium† others |
| **Open RN** (Chippewa Valley Technical College, now WisTech Open): https://www.wistechopen.org/open-rn-details | Site default is "Creative Commons Attribution 4.0 International" [S22]. NCBI Bookshelf's Open RN collection says all Open RN materials are CC BY 4.0 [S23]† | Yes / yes | TASL, crediting CVTC Open RN | The page lists 22 titles, including Nursing Pharmacology 3e, Nursing Fundamentals 2e, Nursing Skills 3e and Medical Terminology 2e; the full list is under this table. First funded by a $2.5 million US Department of Education grant [S22]. The best base for a nursing (NORCET) track: RAG, flashcards and a reference for question writing | Written to the Wisconsin Technical College System nursing curriculum and the NCLEX-RN test plan [S22]; Indian drug names, doses and nursing law differ. The per-book licence pages were not opened, because Pressbooks blocked the reader | high (site default); medium† (per book) |
| **Clinical Procedures for Safer Patient Care** (BCcampus, 2015): https://opentextbc.ca/clinicalskills/ | CC BY 4.0 except where noted [S24]† | Yes / yes | TASL | Nursing procedures, such as asepsis, vital signs and giving medicines | Canadian practice. BCcampus sites showed an outage notice in Feb 2026 [S24]† | medium† |
| **NCBI Bookshelf**: https://www.ncbi.nlm.nih.gov/books/ | Set book by book. Most content is outside the Open Access subset and under traditional copyright; OA books carry Creative Commons or similar licences with different terms [S25]†. Examples: Open RN is CC BY 4.0 [S23]†. LiverTox is public domain, with acknowledgement requested [S27]†. WHO books are CC BY-NC-SA 3.0 IGO under WHO's policy [S56]. StatPearls is in the next row | Depends on the book | Depends on the book | Choose book by book. Automated download of the OA subset is allowed only through NLM's LitArch FTP service [S25]† | NCBI showed a browser check throughout this research, so no Bookshelf licence page was read directly | medium† |
| **StatPearls**: https://www.statpearls.com | Proprietary. Users may not copy, modify, distribute, sell or otherwise exploit its content except as its terms (dated 28 Jun 2026) allow [S26]†. The licence line on its NCBI pages: not verified | No | n/a | Link out only | The repo's whitelist and connector treat it as public domain (§0) | medium† |
| **WikiJournal of Medicine**: https://en.wikiversity.org/wiki/WikiJournal_of_Medicine | Per article: CC BY, CC BY-SA or CC0, with authors keeping copyright, according to DOAJ [S29]†. Peer reviewed; 22 articles are listed for volumes 7–11 [S28] | Yes / yes | TASL plus the DOI | A small, peer-reviewed RAG source, plus image galleries (§4) | Small collection | high [S28]; medium† [S29] |
| **Wikipedia medical articles**: https://en.wikipedia.org | CC BY-SA 4.0 or later; most text is also under GFDL [S31] | Yes; adapted text must be released under CC BY-SA | Link to the article (or list the authors), say if it was changed, and add a licence notice with a link [S31] | Broad retrieval source for the AI tutor and a glossary; never the only authority for an answer key | Share-alike applies to adapted text; quality varies | high |
| **MIT OpenCourseWare, OpenLearn, Khan Academy** | MIT OCW is CC BY-NC-SA 4.0. Its non-commercial term excludes profit-making entities that charge for access, and AI models trained on OCW must carry the same licence [S32]†. OpenLearn is CC BY-NC-SA 4.0 [S33]†. Khan Academy uses CC BY-NC-SA for its own videos and exercises; the current status is disputed [S34]† | No | n/a | Link out only | Look free but are non-commercial | medium†/low |
| **NCERT textbooks** (the NEET UG base): https://ncert.nic.in | NCERT copyright. In Apr 2024 NCERT warned that anyone publishing its textbook content for commercial use without permission faces proceedings under the Copyright Act [S35]. Adaptation licences are offered to government agencies, boards and state textbook bodies against a royalty [S36]† | No | n/a | Use the syllabus (the list of topics) only, and write original material | n/a | medium |
| **NROER** (CIET-NCERT): https://nroer.gov.in | CC BY-SA; sources disagree on whether it is 3.0 or 4.0. NCERT textbooks are an exception, and the site's status is unclear [S37] | Probably yes for NROER's own items, but unverified | n/a | School level, so of little use here | Unverified | low |
| **SWAYAM / NPTEL** | SWAYAM: its terms page could not be read, so not found [S38]. NPTEL: secondary sources disagree between CC BY-SA and CC BY-NC-SA [S39] | Not verified | n/a | Do not use until verified | n/a | low |
| **OpenWHO**: https://openwho.org | "© World Health Organization ... All rights reserved". Downloads are for personal, non-commercial use only, and reproducing or selling content is not allowed [S40] | No | n/a | Link out only | n/a | high |

The full list of 22 Open RN titles on the WisTech Open page [S22]:

- Bridge to Nursing; Prepare for Anatomy & Physiology; General Anatomy & Physiology; Advanced Anatomy & Physiology
- Advanced Anatomy & Physiology Lab Manual; General Anatomy & Physiology Companion Workbook and Lab Manual
- Nursing Fundamentals 2e; Nursing Skills 2e and 3e; Nursing Advanced Skills and Nursing Advanced Skills 2e
- Nursing Pharmacology 2e and 3e
- Nursing Mental Health & Community Concepts 2e; Nursing Management & Professional Concepts 2e
- Nursing Health Promotion; Nursing Health Alterations; Nursing Complex Health Alterations I
- Nursing Assistant and Nursing Assistant 2e
- Medical Terminology 2e; Medical Terminology Companion Workbook

## 2. Government and WHO material

### 2.1 What Indian law says

- A **"Government work"** is one made or published by or under the direction or control of the Government or one of
  its departments, a Legislature, or a court or tribunal [S41].
- **Ownership:** the Government is the first owner of a Government work. A public undertaking is the first owner of
  works made under its direction or control (s.17(d) and (dd)) [S42].
- **Term:** copyright in a Government work lasts 60 years from the year after first publication (s.28). For a book
  published in the author's lifetime it is 60 years from the year after the author's death (s.22) [S43]. MoHFW, ICMR,
  NMC and UPSC material is therefore copyrighted unless an exception or a portal policy applies.
- **Free to reproduce or publish (s.52(1)(q))** [S44]:
  - matter published in the Official Gazette, except an Act;
  - an Act, if published together with commentary;
  - reports of government-appointed committees laid on the Table of the Legislature, unless the Government prohibits it;
  - judgments, unless the court prohibits it.
  - My inference: NMC regulations notified in the Gazette fall here, but NMC's curriculum booklets are NMC documents,
    covered by NMC's own terms (§2.2).
- **Examination exception (s.52(1)(i)):** reproducing a work as part of an exam question, in answers, or by a teacher or
  pupil during instruction [S44]. It serves the examination and the classroom, not a commercial publisher [S70].
- **Fair dealing (s.52(1)(a)):** private or personal use including research; criticism or review; and reporting
  current events [S44].
- **Facts are free.** "There is no copyright in the facts per se". Copyright protects "the expression of thought",
  not ideas (Supreme Court, Eastern Book Company v D.B. Modak) [S45]. The platform may restate guideline facts, such as
  doses, schedules and programme targets, in its own words with a citation. Copying the text or tables is reproduction.
- **AI is unsettled in India.**
  - In July 2026 the Delhi High Court, at the interim stage, found that training ChatGPT on ANI's content did not
    amount to infringement. This is not a final ruling [S3].
  - DPIIT's working paper of December 2025 proposes a compulsory blanket licence, with royalties once an AI product is
    commercialised. It is still a proposal [S4].
  - Neither settles paid retrieval and display of copyrighted books.

### 2.2 Indian portal policies that were read

| Portal | Useful content | Policy | Paid product? | Conf. |
|---|---|---|---|---|
| ICMR (icmr.gov.in) | ICMR guidelines; Standard Treatment Workflows (157 workflows in 28 specialities by Aug 2024 [S54]†) | Material "may be reproduced free of charge". Reproduce it accurately, not in a derogatory or misleading way, and acknowledge the source prominently. Third-party material is excluded [S46] | Yes, with acknowledgement. The policy does not exclude commercial use (my reading) | high |
| Central TB Division / NTEP (tbcindia.mohfw.gov.in) | TB guidelines and training modules | Reproduce only with due and prominent acknowledgement, never in a misleading, objectionable or derogatory context. Third-party material is excluded [S47] | Yes, with acknowledgement | high |
| NCDC (ncdc.mohfw.gov.in) | IDSP, outbreak, zoonosis and AMR guidance | Same wording as the TB Division [S48] | Yes, with acknowledgement | high |
| Clinical Establishments portal (clinicalestablishments.mohfw.gov.in) | MoHFW Standard Treatment Guidelines | Reproduce free of charge "after taking proper permission by sending a mail". Reproduce accurately and acknowledge the source [S49] | Only with permission | high |
| NMC (nmc.org.in) | CBME curriculum, regulations and notices | Non-third-party documents may be copied for non-commercial use only. Republication without NMC's written permission is prohibited [S50] | No, without permission | high |
| PIB (pib.gov.in) | Press releases on schemes and programmes | Free to reproduce with no prior approval; third-party material is excluded [S51]† | Yes, with acknowledgement | medium† |
| Other MoHFW sites (NTCP, AAM) | Programme pages | Need due permission from MoHFW [S52]† | Only with permission | medium† |
| Main mohfw.gov.in, nhm.gov.in, ncvbdc.mohfw.gov.in | Programme guidelines | Policy not found | Treat as permission needed | n/a |
| UPSC (upsc.gov.in) | Papers and answer keys | The site blocked automated reading, so not verified | See §3 | n/a |

### 2.3 Government Open Data License – India (GODL)

GODL gives a worldwide, royalty-free, non-exclusive licence to use, adapt and publish data, for commercial and
non-commercial purposes. Users must name the data's provider, source and licence, with a URL or DOI, and must not
imply endorsement. It excludes personal information, sensitive data, and names, crests, logos and official symbols
[S53]. It was notified in February 2017 [S53]†. It covers datasets published on the Open Government Data platform
(data.gov.in). It does not turn ministry PDFs or guidelines into open content. The official page blocked automated
reading, so this summary comes from the Wikimedia Commons copy of the licence text (medium).

### 2.4 How to use Indian guidelines and programme documents

- **ICMR Standard Treatment Workflows:** the best Indian source for treatment-based explanations for FMGE, NEET PG and
  CMS. Quote or reproduce them with a prominent "Source: ICMR" credit [S46][S54]†.
- **TB and NCDC guidelines:** the same policy applies [S47][S48]. They are central to the CMS PSM paper (national
  health programmes).
- **MoHFW Standard Treatment Guidelines:** ask permission first [S49].
- **NMC CBME curriculum:** use it as a syllabus map, since competency codes and topics are facts [S45], and write
  original content. Do not republish the documents [S50].
- **National List of Essential Medicines 2022:** 384 medicines in 27 therapeutic categories, each tagged by level of
  care [S55]†. Use it as a cited fact list.
- **PDF-only documents:** most programme guidelines are PDFs, which were not opened here. Check each document's own
  copyright page before copying text or tables.

### 2.5 WHO

| Item | Licence or terms | Paid product? | Conf. |
|---|---|---|---|
| WHO publications, including guidelines | CC BY-NC-SA 3.0 IGO for all WHO publications. Commercial use needs permission through WHO's form. No endorsement; the logo needs written authorisation; third-party content needs the original publisher's permission [S56]. WHO waives permission only for non-commercial use outside a commercial context [S57] | Only with permission | high |
| WHO Model List of Essential Medicines, 24th list (5 Sep 2025) | CC BY-NC-SA 3.0 IGO [S58]. 523 medicines for adults and 374 for children [S112]† | Only with permission; the medicine names are citable facts | high |
| WHO datasets (the Global Health Observatory and others) | WHO's own terms: royalty-free use "for public health purposes". No selling or transferring datasets, and no use to promote a commercial enterprise. Cite WHO, the dataset, the year and the access date [S59] | Do not redistribute datasets. Citing single figures as facts is my inference | high |
| ICD-11 | CC BY-ND 3.0 IGO [S60]. WHO allows commercial use if the codes are not adapted and WHO is cited [S61]† | Yes, word for word | high / medium† |

### 2.6 Other governments

| Source | Terms | Paid product? | Conf. |
|---|---|---|---|
| CDC (US): https://www.cdc.gov | Most content is public domain "and may be freely used or reproduced". Credit CDC (for example "Source: CDC"). No CDC, ATSDR or HHS logos without written permission, and nothing that implies endorsement. Some resources and images are restricted. Misusing CDC in profit-making publications can be referred to the HHS Inspector General, with civil penalties under 42 U.S.C. 1320b-10 [S62] | Yes, with credit and no implied endorsement | high |
| NCI, including PDQ cancer summaries: https://www.cancer.gov | Text is not copyrighted unless noted, and may be reused without permission with credit to NCI. The logo and PDQ name may appear only on wholly unchanged reproductions. Adaptations must say they are adapted from NCI. Graphics are mixed [S63] | Yes | high |
| NLM and MedlinePlus: https://www.nlm.nih.gov, https://medlineplus.gov | US government works have no US copyright; credit NLM. Some content is licensed from private parties [S64]. MedlinePlus health-topic summaries, test information and videos are public domain. The A.D.A.M. encyclopedia, ASHP drug monographs and Natural Medicines herb monographs are copyrighted [S65]. NLM data needs "Courtesy of the U.S. National Library of Medicine", no implied endorsement, and either current data or a notice that it is not current [S66] | Yes, for the public-domain parts only | high |
| NICE (UK) | Its open content licence covers use inside the UK only. Outside the UK, NICE content needs written permission and a signed licence agreement, except for personal education, and international use carries fees. Clinical Knowledge Summaries and the BNF are not covered. AI uses need a separate application [S67]† | Only with a licence | medium† |
| UK Open Government Licence v3.0, for example UKHSA's Green Book on immunisation: https://www.gov.uk/government/collections/immunisation-against-infectious-disease-the-green-book | The Green Book says "All content is available under the Open Government Licence v3.0, except where otherwise stated"; last updated 11 Jun 2025 [S68]. The OGL allows commercial and non-commercial use with an attribution statement and is compatible with CC BY 4.0 [S69]† | Yes. UK vaccine schedules differ from India's | high / medium† |

## 3. Official past papers and answer keys

### 3.1 The legal baseline

- **The leading case:** Rupendra Kashyap v Jiwan Publishing House (Delhi High Court, 1 July 1996) [S70]:
  - "an examination question paper is a literary work";
  - CBSE is the first owner of the copyright in its papers (s.17(dd));
  - publishing CBSE's papers without a licence infringed that copyright;
  - a publisher acting "for commercial exploitation" cannot claim fair dealing.
- **What this means for every paper:** copyright sits with the exam body, or with the Government for a Government work
  [S42][S43]. The examination exception in s.52(1)(i) serves the exam itself, not prep platforms [S44].

### 3.2 By exam body

| Exam body | Papers published? | Answer keys published? | Terms of use | Risk for Crack CMS | Conf. |
|---|---|---|---|---|---|
| UPSC (CMS, CSE and others) | Yes: "Previous Question Papers" pages, with an archive [S71]† | Yes: an "Answer Key" page [S71]† | Copyright policy not verified; the site blocked automated reading | Copyright belongs to UPSC or the Government. Keep "Source: UPSC" on every PYQ, and confirm the policy or ask permission | medium† |
| State PSCs and recruitment boards | Kerala PSC publishes provisional and final answer keys, for example the final key for Assistant Surgeon / Casualty Medical Officer, paper 162/2025 [S72]†. TN MRB publishes Assistant Surgeon answer keys [S73]† | Yes | Not checked | Same as UPSC | medium† |
| NTA (NEET UG) | Not verified | Provisional answer key with OMR sheets and recorded responses (3 Jun 2025) [S74]† | Copyright policy not found | Copyright belongs to NTA. Papers reach the public through candidates, not through an NTA licence | medium† |
| AIIMS (INI-CET, NORCET) | Aggregators say there is no official paper [S75][S76] | Mostly unofficial coaching keys; sources conflict [S75][S76] | n/a | Content rebuilt from memory belongs to the candidates or coaching institutes that compiled it | low |
| NBEMS (NEET PG, FMGE) | No | No (see §3.3) | Candidates sign a non-disclosure agreement in the information bulletin [S77] | Recall questions: not allowed | medium |
| NBEMS (DNB / FNB theory) | An archive of "DNB/FNB Theory old question Papers" on natboard.edu.in [S79]† | n/a | Not checked | Usable for long-answer practice only with permission | medium† |
| NIPER JEE | An aggregator says NIPER does not publish papers [S80] | n/a | n/a | Memory-based papers only | low |

### 3.3 NBEMS on recall questions

- **The warning (reported 2 Sep 2026):** through its official WhatsApp community, NBEMS warned candidates, faculty and
  coaching institutes about the 30 Aug 2026 NEET PG exam. It told them not to discuss, solicit, compile, reproduce or
  circulate recall or memory-based questions. It calls disclosure a breach of the non-disclosure agreement in the
  NEET-PG 2026 information bulletin [S77].
- **The Supreme Court (2 Nov 2026):** the Court asked NBEMS to justify in writing why candidates may not keep the
  question paper. NBEMS's counsel called the postgraduate question bank limited and "a national asset". He also said
  the questions "don't have copyright as it becomes a national asset". The Court has not ruled [S78].
- **What follows for Crack CMS:** NBEMS's weapon is the candidate's contract plus its exam rules, not copyright. A
  platform that compiles recalls is exactly the target named in the warning.

## 4. Images

| Source | Licence | Commercial? | Attribution | Use here | Risks | Conf. |
|---|---|---|---|---|---|---|
| Wikimedia Commons: https://commons.wikimedia.org | Only free licences or public domain (in the US and the work's home country). Commercial use and derivatives must be allowed; NC and ND licences are not accepted. Reusers must follow each file's licence [S81] | Yes, file by file | Each file's author, licence and link; may require share-alike | Anatomy, pathology and radiology images, and diagrams | Licences differ by file. Patient photos need consent, and a free licence does not cover the subject's own rights [S82] | high |
| Gray's Anatomy plates, 1918 (on Commons) | Public domain; 528 files [S83] | Yes | Courtesy credit | Anatomy diagrams and labelling drills | Old terminology | high |
| Blausen Medical gallery 2014 (WikiJournal of Medicine) | Published under the CC Attribution licence; the article links CC BY 4.0. Check each file's own tag [S30] | Yes | "Blausen.com staff (2014)", doi:10.15347/WJM/2014.010 [S30] | Polished 3D medical illustrations | Version can differ per file | high |
| Servier Medical Art: https://smart.servier.com | CC BY 4.0; more than 3,000 illustrations; reuse and adaptation "even for commercial purposes" [S84] | Yes | Follow Servier's "How to cite" page [S84] | Building blocks for the platform's own diagrams | n/a | high |
| NIH BioArt Source: https://bioart.niaid.nih.gov | "Free for any use, including ... commercial purposes". The licence is set per entry, public domain or CC [S85] | Yes; check each entry's licence | "Illustration from NIAID NIH BioArt Source (bioart.niaid.nih.gov/bioart/###)" [S85] | Microbiology and immunology figures | Check each entry for an NC licence | high |
| CDC Public Health Image Library | Most images are public domain. Copyrighted ones need the owner's permission [S62] | Yes, for public-domain images | Credit CDC and the photographer, if named [S62] | Microbiology, infectious-disease and public-health photos | Check each image's rights field | high |
| Wellcome Collection: https://wellcomecollection.org | Set item by item: most are CC (for example CC BY 4.0) or Public Domain Mark, and some are in copyright [S86]† | Depends on the item | The credit line on each record | History of medicine | n/a | medium† |
| PMC Open Access figures: https://pmc.ncbi.nlm.nih.gov | Commercial use allowed: CC0, CC BY, CC BY-SA, CC BY-ND. Non-commercial only: CC BY-NC, CC BY-NC-SA, CC BY-NC-ND [S88]. Automated retrieval only through PMC's listed services [S87] | Yes, for the commercial group | Per article | Clinical photos, radiology and histopathology | A figure inside a CC article may belong to a third party; patient privacy | high |
| Open-i (NLM image search) | Rights stay with the authors or journals; the licence is shown per image [S89] | Depends on the image | n/a | A finding tool only | Based on library guides only | low |
| MedPix (NLM) | Terms not found. Library guides say contributors may hold copyright, and to contact them for anything beyond personal use [S90] | Not verified | n/a | n/a | n/a | low |
| Radiopaedia | A "modified" CC BY-NC-SA 3.0 Unported licence. Commercial use needs permission from Radiopaedia or the contributor [S91]† | No, without permission | n/a | n/a | Looks free | medium† |
| DermNet | Watermarked images are CC BY-NC-ND 4.0. Commercial use needs a paid licence for unwatermarked images. The terms forbid using site images "for the purpose of training or testing artificial intelligence models" [S92] | No, without a paid licence | n/a | n/a | Looks free | high |
| OpenStax figures | Follow the book's licence, now CC BY-NC-SA 4.0 [S5] | No | n/a | n/a | n/a | high |

## 5. Question and QA datasets

| Dataset | Dataset licence | Where the questions come from | Safe for a paid product? | Conf. |
|---|---|---|---|---|
| MedMCQA (about 194k MCQs styled on AIIMS and NEET PG, 21 subjects) | GitHub: MIT [S95]. The Hugging Face card is tagged apache-2.0, but its licensing section says "[Needs More Information]" [S94] | The training set comes from "open websites and books" that compile mock tests and online test series. The test and development sets are AIIMS (1991 onward) and NEET PG questions said to come "from the official websites". There is no copyright or permission statement [S96] | No. It holds coaching test-series content, and NEET PG items that NBEMS never published [S77][S78], under conflicting licences | high |
| MedQA (USMLE, mainland China, Taiwan) | MIT for the repository [S97] | USMLE and Chinese questions were scraped from question-bank sites (Medbullets, AMBOSS, Lecturio, offcn); Taiwanese ones came from official PDFs. Its textbooks are released only under a research-use licence agreement [S98] | No | high |
| PubMedQA (1k labelled, 61.2k unlabelled, 211.3k generated) | MIT for the repository [S99] | PubMed abstracts and titles [S100]. NLM "is not a publisher"; it indexes literature that others publish [S101] | No for anything students see. Offline evaluation at most, after advice | high |
| HEAD-QA (Spanish healthcare specialist exams: medicine, nursing, pharmacology and others) | MIT on the Hugging Face card [S103] | Spanish Ministry of Health exams. The Ministry allows redistribution if the content is not distorted, the source is cited and the last-update date is given [S102] | Possibly, under the Ministry's conditions, but it is Spanish-language practice and of little use here | high |
| MMLU, medical subsets (clinical knowledge, college medicine, professional medicine, anatomy, medical genetics) | Repository licence not checked | "Manually collected ... from freely available sources online", including GRE and USMLE practice questions [S104] | No | high |
| MILU (Indian-language benchmark with a Health & Medicine domain) | CC BY 4.0, with access gated behind conditions [S105] | Indian regional and state-level exams. The card says nothing about rights in those questions [S105] | No; benchmark use only | high |
| MedQuAD (47,457 question-answer pairs from 12 NIH websites) | CC BY 4.0 [S106] | NIH pages. Answers were removed from the A.D.A.M., MedlinePlus drug and herb subsets "to respect the MedlinePlus copyright" [S106] | Yes, for the subsets that keep their answers. It is consumer level | high |
| jee-neet-benchmark (Hugging Face) | MIT, per the listing [S107]† | NEET UG 2024–2026 and JEE papers set by NTA | No, because the papers are NTA's copyright | low |

No Indian postgraduate-exam dataset was found whose questions are cleared for commercial use. The safe route is the one
the platform already follows: original questions written from cleared references, plus official papers used under the
exam body's terms.

## 6. Drug references and free CME

| Source | Licence or terms | Paid product? | Conf. |
|---|---|---|---|
| openFDA (FDA drug labels and adverse events): https://open.fda.gov | Public domain under CC0 1.0 unless noted. GMDN device data needs a GMDN licence for commercial services or AI training. Do not imply endorsement [S108] | Yes. US labels: Indian brands and doses differ | high |
| DailyMed (NLM) | Its web-services page states no licence or terms of use [S109]. Not found | Not verified | n/a |
| LiverTox (drug-induced liver injury) | Public domain, with acknowledgement requested [S27]† | Yes | medium† |
| MedlinePlus drug information | ASHP monographs are copyrighted [S65] | No | high |
| NCI drug information and PDQ | See §2.6 [S63] | Yes | high |
| WHO Model List of Essential Medicines | CC BY-NC-SA 3.0 IGO [S58] | Only with permission; cite the facts | high |
| National Formulary of India (Indian Pharmacopoeia Commission) | A priced publication (₹660 for NFI 2021); the IPC procurement page also lists a 7th edition, NFI 2026 [S110]†. Copyright terms not found | No: buy it as a staff reference, do not copy it | medium† |
| National List of Essential Medicines 2022 (MoHFW) | A government list (§2.4) [S55]† | Facts with citation; reproduction under MoHFW's permission rules (§2.2) | medium† |
| OpenWHO courses | Personal, non-commercial use only [S40] | No | high |
| MedEdPORTAL (AAMC) | Authors choose a licence per publication; library guides name CC BY, CC BY-NC and CC0 [S111] | Item by item, only CC BY or CC0 items | low |

## 7. Summary: safe, only with permission, not allowed

| Category | Sources |
|---|---|
| **Safe for a paid product**, following each licence's attribution and share-alike terms | Wikipedia (CC BY-SA 4.0); WikiJournal of Medicine; Wikimedia Commons free files, including the 1918 Gray's plates and the Blausen gallery; PMC Open Access commercial-use group; Open RN (check each book); fully CC BY or CC BY-SA LibreTexts books, such as Human Anatomy (OERI); BCcampus Clinical Procedures; Servier Medical Art; NIH BioArt (check each entry); CDC text and public-domain PHIL images; NCI text including PDQ; the public-domain parts of NLM and MedlinePlus; LiverTox; MedQuAD; openFDA; ICD-11 word for word; UK OGL v3.0 material such as the Green Book; GODL-India datasets; Gazette matter, reports laid before a legislature, and judgments (s.52(1)(q)); ICMR, NCDC and TB Division content with prominent acknowledgement; PIB releases (medium†) |
| **Only with permission or a licence** | OpenStax current editions (or the earlier CC BY copies after legal review); WHO publications, the Essential Medicines List and WHO data; NICE; the MoHFW Standard Treatment Guidelines portal; NMC documents including the CBME curriculum; other MoHFW sites (NTCP, AAM); UPSC and state PSC papers and keys (terms unverified: confirm or ask); NBEMS DNB theory papers; DermNet (paid licence); Radiopaedia (from Radiopaedia or the contributor); MedPix contributors; in-copyright Wellcome items; HEAD-QA (Ministry conditions) |
| **Not allowed in practice** | StatPearls; copyrighted textbooks (Harrison, Park, Ghai, Nelson, Robbins and others); NCERT textbooks; MedlinePlus A.D.A.M., ASHP and Natural Medicines content; MIT OCW, OpenLearn and Khan Academy (NC); the PMC non-commercial group and NC journals such as the Indian Journal of Community Medicine (CC BY-NC-SA 4.0) [S93]†; OpenWHO; NEET PG, INI-CET and FMGE recall questions; the content of MedQA, MedMCQA and MMLU; PubMedQA's abstracts; MILU's questions; the National Formulary of India text |
| **Unverified** (decide after a manual check) | UPSC's and NTA's copyright policies; the licence line on StatPearls' NCBI pages; NCBI Bookshelf's policy pages; the NICE, OGL, GODL, PIB and Radiopaedia pages (seen in search text only); SWAYAM, NPTEL and NROER; DailyMed; MedPix; Open-i; MedEdPORTAL; the date of OpenStax's licence change and the nursing titles' first licence; Open RN's per-book licences; official AIIMS keys; the terms of state PSC and recruitment-board sites |

## 8. Recommended first 10 actions

1. **Correct the licence register.** Fix `docs/knowledge-base/SOURCES.md`, the `KnowledgeSource` rows and the connector
   defaults as listed in §0. Add the licence values the catalogue lacks: CC0, CC BY-ND 3.0 IGO, OGL-UK-3.0,
   GODL-India, "government portal: reproduce with acknowledgement", and "permission granted (letter on file)". This is
   an engineering task and was not done here.
2. **Take uncleared content out of student-facing retrieval.** That means NCBI and StatPearls records ingested as public
   domain, `openstax-*` chunks, WHO, NHS CKS and Radiopaedia, and the Harrison 17e, Park, Ghai 9e and Nelson PDFs in
   `backend/Medura_Train/textbooks/`. Get a written legal opinion on the "internal retrieval and verification" rule
   before switching any of them back on.
3. **Index the Open RN nursing textbooks** into the RAG library with TASL attribution, after reading each book's own
   licence page. Skip any book marked NC. This is the base for a nursing (NORCET) track.
4. **Index the ICMR Standard Treatment Workflows and the TB and NCDC guidelines** with the prominent acknowledgement
   their policies require. Email the Clinical Establishments portal for permission before using the MoHFW Standard
   Treatment Guidelines; the owner should send this.
5. **Build a PMC Open Access pipeline limited to the commercial-use group.** Read each article's licence from PMC's OA
   file list and use only PMC's approved retrieval services. Target Indian epidemiology and clinical reviews, and their
   figures.
6. **Add Wikipedia medical articles as a retrieval-only source.** Show the attribution with each answer, and keep any
   adapted excerpt under CC BY-SA.
7. **Move the diagram pipeline to cleared image sources:** Servier, Commons (public domain, CC BY or CC BY-SA), NIH
   BioArt, CDC PHIL and the 1918 Gray's plates. Record the licence for each image. Stop using DermNet and Radiopaedia
   images unless they are licensed.
8. **Settle OpenStax** for Anatomy and Physiology, Microbiology and Pharmacology for Nurses. Either the owner submits
   OpenStax's Content Reuse Request, or, after legal review, the platform uses the LibreTexts copies labelled CC BY 4.0
   and keeps a dated snapshot of the label. Never ingest the current openstax.org versions.
9. **Handle official papers under the exam bodies' terms.** Open UPSC's copyright policy in a browser (it blocked
   automated reading) and keep "Source: UPSC" on every PYQ. Write to UPSC or the state PSCs if their policies require
   permission. Do not add NEET PG, INI-CET or FMGE recall content, and keep MedQA, MedMCQA and MMLU out of the product.
10. **Publish a `/credits` page and per-item attribution** (§9). Add a caveat wherever openFDA, CDC or NCI content
    appears: US labels and guidance, so Indian brands, doses and schedules can differ.

Questions for a lawyer:

- Is the "internal retrieval and verification" use of copyrighted textbooks in a paid AI tutor defensible in India?
- Can the platform reproduce UPSC and state PSC papers, in light of the CBSE question-paper case [S70]?
- Is an AI answer that closely paraphrases CC BY-SA text an adaptation that must also be CC BY-SA?
- Do LibreTexts copies of OpenStax books labelled CC BY 4.0 survive OpenStax's later licence change and its clause
  against AI ingestion?

## 9. How attribution should be shown on the site

- **Every AI answer** gets a "Sources" footer listing each retrieved item's title, author or organisation, a link to
  the page, and the licence name with a link to its deed (TASL) [S2]. When the platform's text paraphrases or adapts a
  source, say so, for example "adapted from" [S2]. For CC BY-SA text, also state "CC BY-SA 4.0" next to the excerpt
  [S31].
- **Every image** gets a caption credit such as "[Title] by [Author], [Licence], via [Source]; modified", where it was
  changed [S2]. Use the exact credit forms the sources ask for:
  - "Source: CDC / [photographer]" for CDC images [S62];
  - "Illustration from NIAID NIH BioArt Source (link)" for BioArt [S85];
  - Servier's own citation page for Servier images [S84].
- **Government sources** get a prominent credit with a link, for example "Source: ICMR, Standard Treatment Workflows
  (year), icmr.gov.in" [S46]. Other required wording:
  - NLM data: "Courtesy of the U.S. National Library of Medicine" [S66].
  - OGL material: the provider's own attribution statement, or the licence's default statement [S69]†.
  - GODL data: the provider, the source and the licence, with a URL [S53].
- **No logos and no implied endorsement.** Do not show the WHO, CDC, NCI or PDQ, or OpenStax marks, and avoid any
  wording that suggests these bodies endorse Crack CMS [S5][S56][S62][S63].
- **A `/credits` page** lists every source with its licence, a link, the access date, any changes made, and the date of
  the licence snapshot.
- **Store attribution with the content.** The knowledge base already has `KnowledgeSource.attribution` and a citation
  template; render them automatically. When ingesting, save a dated copy of the licence page, so the licence in force at
  the time of copying can be proved if a source changes its terms later, as OpenStax did.
- **No-derivatives material (ICD-11)** is shown word for word only. Label the AI's summaries as Crack CMS's own words,
  not as ICD text [S60].

## Sources

All accessed 2026-11-29. † = seen in search-result text only (the site blocked automated reading or the page was not
opened).

General and legal context

- [S1] Creative Commons FAQ (irrevocability, NonCommercial, text and data mining): https://creativecommons.org/faq/ (high)
- [S2] Creative Commons, Recommended practices for attribution: https://wiki.creativecommons.org/wiki/Recommended_practices_for_attribution (high)
- [S3] EU IP Helpdesk, "Delhi High Court rules on ANI's copyright claims against OpenAI", 28 Jul 2026: https://intellectual-property-helpdesk.ec.europa.eu/news-events/news/delhi-high-court-rules-anis-copyright-claims-against-openai-2026-07-28_en (medium)
- [S4] EU IP Helpdesk, on DPIIT's "One Nation, One License, One Payment" working paper, 29 Dec 2025: https://intellectual-property-helpdesk.ec.europa.eu/news-events/news/generative-ai-copyright-licensing-one-nation-one-license-one-payment-framework-2025-12-29_en (medium)

Textbooks (§1)

- [S5] OpenStax, Anatomy and Physiology 2e, preface: https://openstax.org/books/anatomy-and-physiology-2e/pages/preface (high)
- [S6] OpenStax, Microbiology, preface: https://openstax.org/books/microbiology/pages/preface (high)
- [S7] OpenStax, Pharmacology for Nurses, preface: https://openstax.org/books/pharmacology/pages/preface (high)
- [S8] OpenStax, Biology 2e, preface: https://openstax.org/books/biology-2e/pages/preface (high)
- [S9] OpenStax, Anatomy and Physiology (2013), preface: https://openstax.org/books/anatomy-and-physiology/pages/preface (high)
- [S10] OpenStax help, Licensing information: https://help.openstax.org/s/article/Licensing-information-of-OpenStax-textbooks (high)
- [S11] OpenStax help, Commercial use: https://help.openstax.org/s/article/Commercial-use-under-the-Creative-Commons-License (high)
- [S12] OpenStax help, Using OpenStax content with AI tools (dated 24 Aug 2026): https://help.openstax.org/0TO6f0000003F84GAE (high)
- [S13] Wikipedia, OpenStax: https://en.wikipedia.org/wiki/OpenStax (medium)
- [S14] Rice University news, nursing series, 11 Sep 2024: https://news.rice.edu/news/2024/complete-nursing-textbook-series-now-available-openstax (medium)
- [S15] LibreTexts, Microbiology (OpenStax): https://bio.libretexts.org/Bookshelves/Microbiology/Microbiology_(OpenStax) (high)
- [S16] LibreTexts, Pharmacology for Nurses (OpenStax), licensing page: https://med.libretexts.org/Bookshelves/Nursing/Pharmacology_for_Nurses_(Openstax)/00:_Front_Matter/04:_Licensing (high)
- [S17] LibreTexts, Human Anatomy (OERI), Detailed Licensing: https://med.libretexts.org/Bookshelves/Anatomy_and_Physiology/Human_Anatomy_(OERI)/zz:_Back_Matter/30:_Detailed_Licensing (high)
- [S18] LibreTexts, Cell Biology, Genetics and Biochemistry for Pre-Clinical Students, Detailed Licensing: https://med.libretexts.org/Bookshelves/Basic_Science/Cell_Biology_Genetics_and_Biochemistry_for_Pre-Clinical_Students/zz%3A_Back_Matter/30%3A_Detailed_Licensing (medium†)
- [S19] LibreTexts, Vaccine Practice for Health Professionals, licence page: https://med.libretexts.org/Bookshelves/Nursing/Book%3A_Vaccine_Practice_for_Health_Professionals_(St-Amant_Lapum_Dubey_Beckermann_Huang_Weeks_Leslie_and_English)/00%3A_Front_Matter/07%3A_1.0%3A_License (medium†)
- [S20] LibreTexts Medicine library home: https://med.libretexts.org/ (high)
- [S21] Oregon State University, Anatomy & Physiology 2e: https://open.oregonstate.education/anatomy2e/ (medium†)
- [S22] WisTech Open, Open RN details: https://www.wistechopen.org/open-rn-details (high)
- [S23] NCBI Bookshelf, Open RN collection: https://ncbi.nlm.nih.gov/books/n/openrncollect (medium†)
- [S24] BCcampus, Clinical Procedures for Safer Patient Care: https://opentextbc.ca/clinicalskills/ and https://collection.bccampus.ca/textbook/mgn77MdK (medium†)
- [S25] NCBI Bookshelf, Open Access subset: https://www.ncbi.nlm.nih.gov/books/about/openaccess/ (medium†; browser check blocked the page)
- [S26] StatPearls terms of use: https://www.statpearls.com/home/termsofuse and https://statpearls.com/Account/ShowTerms (medium†; 403)
- [S27] LiverTox on NCBI Bookshelf: https://www.ncbi.nlm.nih.gov/books/NBK547852/ (medium†)
- [S28] WikiJournal of Medicine (Wikiversity): https://en.wikiversity.org/wiki/WikiJournal_of_Medicine (high)
- [S29] DOAJ, WikiJournal of Medicine: https://doaj.org/toc/2002-4436 (medium†)
- [S30] WikiJournal of Medicine, Medical gallery of Blausen Medical 2014: https://en.wikiversity.org/wiki/Blausen_gallery_2014 (high)
- [S31] Wikipedia, Reusing Wikipedia content: https://en.wikipedia.org/wiki/Wikipedia:Reusing_Wikipedia_content (high)
- [S32] MIT OpenCourseWare terms and support: https://ocw.mit.edu/terms and https://support.learn.mit.edu/hc/en-us/articles/42909882604315-What-are-the-requirements-of-use-for-MIT-OpenCourseWare (medium†)
- [S33] Open University, OER operating policy: https://university.open.ac.uk/open-educational-resources/home/open-educational-resources-operating-policy (medium†)
- [S34] Khan Academy support, reuse of materials: https://support.khanacademy.org/hc/en-us/articles/202262954-Can-I-use-Khan-Academy-s-videos-name-materials-links-in-my-project (medium†/low)
- [S35] All India Radio News, NCERT advisory on copyright infringement, 8 Apr 2024: https://newsonair.gov.in/the-ncert-issues-advisory-warning-against-copyright-infringement (medium)
- [S36] NCERT Publication Division, activities: https://ncert.nic.in/division/pd/activities.php?ln=en (medium†)
- [S37] Wikipedia, National Repository of Open Educational Resources: https://en.wikipedia.org/wiki/National_Repository_of_Open_Educational_Resources (low)
- [S38] SWAYAM terms of use: https://swayam.gov.in/terms_of_use (text not readable: not found)
- [S39] NPTEL books page, in search text only: https://archive.nptel.ac.in/books_on_nptel.html (low; 404 when fetched)
- [S40] OpenWHO terms of use: https://openwho.org/terms_of_use (high)

Government and WHO (§2)

- [S41] Copyright Act 1957, chapter I (s.2(k)): https://copyright.gov.in/Copyright_Act_1957/chapter_i.html (high)
- [S42] Copyright Act 1957, chapter IV (s.17): https://copyright.gov.in/Copyright_Act_1957/chapter_iv.html (high)
- [S43] Copyright Act 1957, chapter V (s.22, s.28): https://copyright.gov.in/Copyright_Act_1957/chapter_v.html (high)
- [S44] Copyright Act 1957, chapter XI (s.52): https://copyright.gov.in/Copyright_Act_1957/chapter_xi.html (high)
- [S45] Eastern Book Company v D.B. Modak, Supreme Court, 12 Dec 2007: https://indiankanoon.org/doc/1062099/ (high)
- [S46] ICMR, copyright policy: https://www.icmr.gov.in/copyright-policy (high)
- [S47] Central TB Division, copyright policy: https://tbcindia.mohfw.gov.in/?p=10002 (high)
- [S48] NCDC, copyright policy: https://ncdc.mohfw.gov.in/includes/Footer/Copyright_Policy.php (high)
- [S49] Clinical Establishments portal, copyright policy: https://clinicalestablishments.mohfw.gov.in/en/copyright-policy (high)
- [S50] NMC, disclaimer: https://nmc.org.in/page/disclaimer (high)
- [S51] PIB, copyright policy: https://pib.gov.in/Content/102_2_Copyright-Policy.aspx (medium†; 403)
- [S52] NTCP, website policies: https://ntcp.mohfw.gov.in/website_policies, and AAM: https://aam.mohfw.gov.in/home/websitepolicies (medium†)
- [S53] GODL-India licence text (Wikimedia Commons template): https://commons.wikimedia.org/wiki/Template:GODL-India; the official page https://www.data.gov.in/Godl returned 403 (medium). The February 2017 notification date comes from search text of https://en.wikipedia.org/wiki/National_Data_Sharing_and_Accessibility_Policy (†)
- [S54] India TV News, 157 ICMR Standard Treatment Workflows, 1 Aug 2024: https://www.indiatvnews.com/news/india/union-health-ministry-asks-states-uts-to-implement-157-standard-treatment-workflows-in-28-specialities-developed-by-icmr-2024-08-01-944639 (medium†)
- [S55] PIB, National List of Essential Medicines 2022: https://pib.gov.in/PressReleasePage.aspx?PRID=1858931 (medium†)
- [S56] WHO, copyright and licensing: https://www.who.int/about/policies/publishing/copyright (high)
- [S57] WHO, permissions: https://www.who.int/about/policies/publishing/permissions (high)
- [S58] WHO Model List of Essential Medicines, 24th list: https://www.who.int/publications/i/item/B09474 (high)
- [S59] WHO data terms and conditions: https://www.who.int/about/policies/publishing/data-policy/terms-and-conditions (high)
- [S60] ICD-11 licence: https://icd.who.int/docs/icd-api/license (high)
- [S61] WHO, licensing of classifications: https://www.who.int/about/licensing/classifications/en/ (medium†)
- [S62] CDC, Use of Agency Materials: https://www.cdc.gov/other/agencymaterials.html (high)
- [S63] NCI, copyright and reuse: https://www.cancer.gov/policies/copyright-reuse (high)
- [S64] NLM, web policies (copyright): https://www.nlm.nih.gov/web_policies.html (high)
- [S65] MedlinePlus, copyright: https://medlineplus.gov/copyright.html (high)
- [S66] NLM, terms for downloaded data: https://www.nlm.nih.gov/databases/download/terms_and_conditions.html (high)
- [S67] NICE, reusing our content and use outside the UK: https://www.nice.org.uk/re-using-our-content and https://www.nice.org.uk/reusing-our-content/use-of-our-content-internationally (medium†; 403)
- [S68] UKHSA Green Book collection: https://www.gov.uk/government/collections/immunisation-against-infectious-disease-the-green-book (high)
- [S69] Open Government Licence v3.0: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/ (medium†; 403)

Papers and keys (§3)

- [S70] Rupendra Kashyap v Jiwan Publishing House, Delhi High Court, 1 Jul 1996: https://indiankanoon.org/doc/134584/ (high)
- [S71] UPSC, previous question papers and answer keys: https://upsc.gov.in/examinations/previous-question-papers and https://upsc.gov.in/examinations/answer-key (medium†; 403)
- [S72] Kerala PSC, answer keys: https://keralapsc.gov.in/answerkey_onlineexams (medium†)
- [S73] Scroll, TN MRB Assistant Surgeon answer key 2025: https://scroll.in/announcements/1081816/scroll_in (medium†)
- [S74] Careers360, NEET UG 2025 answer key and OMR: https://news.careers360.com/neet-ug-answer-key-2025-out-on-neet-nta-nic-in-omr-sheets-raise-objections-by-june-5 (medium†)
- [S75] Careers360, INI-CET May 2026 answer key: https://medicine.careers360.com/articles/ini-cet-may-2026-answer-key (low)
- [S76] Careers360, NORCET 10 answer key: https://medicine.careers360.com/articles/aiims-norcet-10-answer-key-2026 (low)
- [S77] Medical Dialogues, NBEMS warning on recall questions, 2 Sep 2026: https://medicaldialogues.in/news/education/medical-admissions/neet-pg-2026-nbe-warns-candidates-faculty-coaching-institutes-against-circulating-recall-questions-of-august-30-exam-178433 (medium)
- [S78] Telangana Today, Supreme Court asks NBEMS to justify its answer-key policy, 2 Nov 2026: https://telanganatoday.com/neet-pg-transparency-row-supreme-court-asks-nbems-to-justify-answer-key-policy (medium)
- [S79] NBEMS, DNB old question papers: https://natboard.edu.in/dnb_old_qp.php (medium†)
- [S80] AglaSem, NIPER JEE question papers: https://admission.aglasem.com/niper-jee-question-papers (low)

Images (§4)

- [S81] Commons:Licensing: https://commons.wikimedia.org/wiki/Commons:Licensing (high)
- [S82] Commons:Photographs of identifiable people: https://commons.wikimedia.org/wiki/Commons:Photographs_of_identifiable_people (high)
- [S83] Commons, Category: Gray's Anatomy plates: https://commons.wikimedia.org/wiki/Category:Gray%27s_Anatomy_plates (high)
- [S84] Servier Medical Art: https://smart.servier.com/ (high)
- [S85] NIH BioArt Source FAQ: https://bioart.niaid.nih.gov/faqs (high)
- [S86] Wellcome Collection, copyright of images: https://docs.wellcomecollection.org/collections-information/lQ0fMyP8xr8hWWJiQkfl/enquiries/images-and-copyright/copyright-images (medium†)
- [S87] PMC Open Access subset: https://pmc.ncbi.nlm.nih.gov/tools/openftlist/ (high)
- [S88] PMC text mining collections: https://pmc.ncbi.nlm.nih.gov/tools/textmining/ (high)
- [S89] Heidelberg University (Mannheim) library guide, image search: https://www.umm.uni-heidelberg.de/medical-faculty-mannheim/library/search-find/articles-more/image-search (low)
- [S90] Swansea University library guide, images: https://libguides.swansea.ac.uk/copyright/images (low)
- [S91] Radiopaedia, licence and terms: https://images.radiopaedia.org/licence and https://radiopaedia.org/terms (medium†; 402)
- [S92] DermNet, image licence: https://dermnetnz.org/image-licence (high)
- [S93] Indian Journal of Community Medicine licence notices on PMC, for example: https://pmc.ncbi.nlm.nih.gov/articles/PMC8117892/ (medium†)

Datasets (§5)

- [S94] MedMCQA on Hugging Face: https://huggingface.co/datasets/openlifescienceai/medmcqa (high)
- [S95] MedMCQA on GitHub: https://github.com/medmcqa/medmcqa (high)
- [S96] MedMCQA paper (arXiv 2203.14371, HTML version): https://ar5iv.labs.arxiv.org/html/2203.14371 (high)
- [S97] MedQA on GitHub: https://github.com/jind11/MedQA (high)
- [S98] MedQA paper (arXiv 2009.13081, HTML version): https://ar5iv.labs.arxiv.org/html/2009.13081 (high)
- [S99] PubMedQA on GitHub: https://github.com/pubmedqa/pubmedqa (high)
- [S100] PubMedQA paper (arXiv 1909.06146, HTML version): https://ar5iv.labs.arxiv.org/html/1909.06146 (high)
- [S101] PubMed disclaimer: https://pubmed.ncbi.nlm.nih.gov/disclaimer/ (high)
- [S102] HEAD-QA homepage: https://aghie.github.io/head-qa/ (high)
- [S103] HEAD-QA on Hugging Face: https://huggingface.co/datasets/dvilares/head_qa (high)
- [S104] MMLU paper (arXiv 2009.03300, HTML version): https://ar5iv.labs.arxiv.org/html/2009.03300 (high)
- [S105] MILU on Hugging Face: https://huggingface.co/datasets/ai4bharat/MILU (high)
- [S106] MedQuAD on GitHub: https://github.com/abachaa/MedQuAD (high)
- [S107] jee-neet-benchmark on Hugging Face: https://huggingface.co/datasets/Hellboi78688/jee-neet-benchmark (low†)

Drugs and CME (§6)

- [S108] openFDA licence: https://open.fda.gov/license/ (high)
- [S109] DailyMed web services: https://dailymed.nlm.nih.gov/dailymed/app-support-web-services.cfm (high for "no terms stated")
- [S110] Indian Pharmacopoeia Commission, NFI 2021 release and procurement: https://ipc.gov.in/mandates/nfi/release-of-national-formulary-of-india-2021.html and https://www.ipc.gov.in/mandates/nfi/procurement-of-nfi-2021.html (medium†; the procurement page returned 500)
- [S111] Indiana University library guide, MedEdPORTAL and Creative Commons: https://iu.libguides.com/mededportal/cc (low)
- [S112] WHO news, updated Essential Medicines Lists, 5 Sep 2025: https://www.who.int/news/item/05-09-2025-who-updates-list-of-essential-medicines-to-include-key-cancer--diabetes-treatments (medium†)
