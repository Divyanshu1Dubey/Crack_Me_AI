# New researched articles: review sheet (2026-11-16)

41 new articles are bundled in `backend/blog_engine/seed_data/drafts/` and arrive on deploy as
**unpublished drafts**, each with its text as a proposal at `/admin/blog/revisions` (filter: **New articles**).
Nothing is published until an editor applies a proposal and publishes the post from `/admin/blog`.

## How they were made

- Researched and written with AI assistance from web pages the writer opened. Writers did not read PDFs.
- Every reference is a page the writer opened, and the article says it was drafted with AI-assisted research.
- No article contains a medication dose; `python -m blog_engine.draft_checks` refuses broken links, unpublished
  links, PDFs and blocked sources, and lists any number with a dose unit for a person to look at.
- **Independent fact-check:** a second agent was to open every source and correct each article. It was stopped
  early to ship sooner, so it checked **2 of 41** articles. The other
  39 say so in their notes: check their figures against the references before
  applying them.
- 9 planned articles were not written: NExT, medical registration, AMC, official job websites, Army Medical
  Corps entry, medical officer interviews, the doctor CV, public health careers and clinical research careers.

## Totals

| Category | Articles | Review by |
|---|---|---|
| Clinical Concepts | 24 | Doctor (clinical review) |
| Public Health | 5 | Doctor (medicine or community medicine) |
| Subject Prep | 7 | Doctor or PSM teacher (statistics and epidemiology) |
| Study Skills | 4 | Editor (sources re-opened) |
| Career | 1 | Editor (official pages re-checked) |
| **All** | **41** | |

Words: 87,545 in total (median 2,171).
References: 409. FAQs: 248.

## Articles

| Article | Category | Type | Words | Refs | FAQs | Independent fact-check | Review by |
|---|---|---|---|---|---|---|---|
| Acute Kidney Injury: KDIGO Definition, Staging, Causes and FENa (`acute-kidney-injury-kdigo-staging`) | Clinical Concepts | clinical concept | 1,831 | 10 | 6 | Not run | Doctor (clinical review) |
| Acute Pancreatitis: Diagnosis and Severity Scores (Ranson, BISAP) (`acute-pancreatitis-severity-ranson-bisap`) | Clinical Concepts | clinical concept | 2,312 | 11 | 7 | Done | Doctor (clinical review) |
| CSF Analysis in Meningitis: Bacterial, Viral, TB and Fungal (`csf-analysis-meningitis-interpretation`) | Clinical Concepts | diagnostic approach | 1,875 | 10 | 6 | Not run | Doctor (clinical review) |
| Chest Pain Differential Diagnosis and the HEART Score (`chest-pain-differential-diagnosis-heart-score`) | Clinical Concepts | differential diagnosis | 2,267 | 10 | 6 | Not run | Doctor (clinical review) |
| DKA vs HHS: 2024 Diagnostic Criteria and Key Differences (`dka-vs-hhs-diagnostic-criteria`) | Clinical Concepts | differential diagnosis | 2,013 | 10 | 6 | Not run | Doctor (clinical review) |
| Dehydration in Children: WHO Classification and Plans A, B and C (`dehydration-assessment-in-children-who`) | Clinical Concepts | clinical concept | 2,165 | 10 | 6 | Not run | Doctor (clinical review) |
| Hyperkalaemia: Causes, ECG Changes and Exam Pearls (`hyperkalaemia-causes-and-ecg-changes`) | Clinical Concepts | clinical concept | 1,805 | 10 | 6 | Not run | Doctor (clinical review) |
| Hypertensive Disorders of Pregnancy: Classification and Diagnosis (`hypertensive-disorders-of-pregnancy-classification`) | Clinical Concepts | clinical concept | 2,197 | 10 | 6 | Not run | Doctor (clinical review) |
| Hyponatraemia: Step-by-Step Diagnostic Approach and SIADH (`hyponatraemia-diagnostic-approach`) | Clinical Concepts | diagnostic approach | 2,227 | 10 | 6 | Not run | Doctor (clinical review) |
| Lipid Profile Interpretation and the Friedewald LDL Formula (`lipid-profile-interpretation-ldl-friedewald`) | Clinical Concepts | clinical concept | 1,884 | 9 | 6 | Not run | Doctor (clinical review) |
| Liver Function Tests: A Pattern-Based Approach to Jaundice (`liver-function-tests-jaundice-approach`) | Clinical Concepts | diagnostic approach | 2,616 | 15 | 7 | Done | Doctor (clinical review) |
| Low Back Pain Red Flags: Serious Causes Not to Miss (`low-back-pain-red-flags`) | Clinical Concepts | diagnostic approach | 2,186 | 10 | 6 | Not run | Doctor (clinical review) |
| Microcytic Anaemia: Iron Deficiency vs Thalassaemia Trait (`microcytic-anaemia-iron-deficiency-vs-thalassaemia-trait`) | Clinical Concepts | differential diagnosis | 2,107 | 10 | 6 | Not run | Doctor (clinical review) |
| PHQ-9 Explained: Depression Screening, Scoring and Cut-offs (`phq-9-depression-screening-explained`) | Clinical Concepts | clinical concept | 2,158 | 10 | 6 | Not run | Doctor (clinical review) |
| Peripheral Arterial Disease and the Ankle-Brachial Index (ABI) (`peripheral-arterial-disease-ankle-brachial-index`) | Clinical Concepts | diagnostic approach | 2,248 | 10 | 6 | Not run | Doctor (clinical review) |
| Pleural Effusion: Transudate vs Exudate and Light's Criteria (`pleural-effusion-transudate-vs-exudate`) | Clinical Concepts | diagnostic approach | 2,171 | 10 | 6 | Not run | Doctor (clinical review) |
| Preoperative Cardiac Risk Assessment: The RCRI Explained (`preoperative-cardiac-risk-assessment-rcri`) | Clinical Concepts | clinical concept | 2,157 | 10 | 6 | Not run | Doctor (clinical review) |
| Red Eye: Differential Diagnosis, Red Flags and Examination (`red-eye-differential-diagnosis`) | Clinical Concepts | differential diagnosis | 2,253 | 10 | 6 | Not run | Doctor (clinical review) |
| SAAG in Ascites: High vs Low Gradient Causes and Interpretation (`ascites-saag-interpretation`) | Clinical Concepts | diagnostic approach | 1,852 | 10 | 6 | Not run | Doctor (clinical review) |
| Sepsis-3 Definitions Explained: SOFA, qSOFA, NEWS2 and SIRS (`sepsis-3-definitions-qsofa-sofa-news2`) | Clinical Concepts | clinical concept | 2,257 | 10 | 6 | Not run | Doctor (clinical review) |
| Spirometry Interpretation: Obstructive vs Restrictive Patterns (`spirometry-interpretation-obstructive-vs-restrictive`) | Clinical Concepts | diagnostic approach | 1,835 | 10 | 6 | Not run | Doctor (clinical review) |
| Thyroid Function Test Interpretation: TSH and Free T4 Patterns (`thyroid-function-tests-interpretation`) | Clinical Concepts | diagnostic approach | 2,146 | 10 | 6 | Not run | Doctor (clinical review) |
| Upper GI Bleeding: Causes, Glasgow-Blatchford Score and Rockall (`upper-gi-bleeding-glasgow-blatchford-score`) | Clinical Concepts | clinical concept | 2,244 | 10 | 6 | Not run | Doctor (clinical review) |
| Vertigo: Peripheral vs Central Causes and the HINTS Exam (`vertigo-peripheral-vs-central-causes`) | Clinical Concepts | differential diagnosis | 2,249 | 10 | 6 | Not run | Doctor (clinical review) |
| Biomedical Waste Management Rules 2016: Colour Coding Explained (`biomedical-waste-management-colour-coding`) | Public Health | public health | 2,265 | 8 | 6 | Not run | Doctor (medicine or community medicine) |
| Dengue Warning Signs, Phases and Diagnosis: NS1, PCR and IgM (`dengue-warning-signs-and-diagnosis`) | Public Health | disease guide | 2,223 | 10 | 6 | Not run | Doctor (medicine or community medicine) |
| Malaria in India: Species, Severe Criteria, Tests and Elimination (`malaria-species-diagnosis-india`) | Public Health | disease guide | 2,265 | 10 | 6 | Not run | Doctor (medicine or community medicine) |
| Rabies: WHO Exposure Categories and Post-Exposure Prophylaxis (`rabies-exposure-categories-and-prophylaxis`) | Public Health | public health | 2,072 | 9 | 6 | Not run | Doctor (medicine or community medicine) |
| Snakebite in India: The Big Four, Clinical Syndromes and 20WBCT (`snakebite-in-india-clinical-syndromes`) | Public Health | public health | 2,235 | 10 | 6 | Not run | Doctor (medicine or community medicine) |
| 95% Confidence Interval Explained: Meaning, Formula, Pitfalls (`confidence-intervals-explained`) | Subject Prep | medical explainer | 2,101 | 10 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| Chi-Square Test Explained: Formula, Worked Example and Yates (`chi-square-test-explained`) | Subject Prep | medical explainer | 2,023 | 10 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| Herd Immunity Threshold and R0: Formula and Worked Examples (`herd-immunity-threshold-and-r0`) | Subject Prep | public health | 1,849 | 10 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| Likelihood Ratios and Post-Test Probability, Step by Step (`likelihood-ratios-and-post-test-probability`) | Subject Prep | medical explainer | 2,045 | 8 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| Normal Distribution and Z-Scores: The 68-95-99.7 Rule Explained (`normal-distribution-and-z-scores`) | Subject Prep | medical explainer | 2,113 | 10 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| Outbreak Investigation: Steps, Attack and Secondary Attack Rates (`outbreak-investigation-steps-and-attack-rates`) | Subject Prep | public health | 2,230 | 9 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| Study Designs: Cohort vs Case-Control vs Cross-Sectional vs RCT (`epidemiological-study-designs-compared`) | Subject Prep | medical explainer | 2,212 | 10 | 6 | Not run | Doctor or PSM teacher (statistics and epidemiology) |
| How to Search PubMed Effectively: A Guide for Medical Students (`how-to-search-pubmed-effectively`) | Study Skills | evidence based practice | 2,004 | 10 | 6 | Not run | Editor (sources re-opened) |
| Levels of Evidence, GRADE and Critical Appraisal for Doctors (`levels-of-evidence-and-critical-appraisal`) | Study Skills | evidence based practice | 2,260 | 10 | 6 | Not run | Editor (sources re-opened) |
| Study Techniques for Medical MCQ Exams: What the Evidence Says (`learning-science-for-mcq-exams`) | Study Skills | evidence based practice | 2,089 | 10 | 6 | Not run | Editor (sources re-opened) |
| Writing Your First Medical Research Paper: IMRaD and Guidelines (`writing-a-medical-research-paper-imrad`) | Study Skills | evidence based practice | 2,228 | 10 | 6 | Not run | Editor (sources re-opened) |
| PLAB Exam for Indian Doctors: Steps to UK GMC Registration (`plab-exam-guide-for-indian-doctors`) | Career | exam guide | 2,276 | 10 | 6 | Not run | Editor (official pages re-checked) |

## Review steps per article

1. Open `/admin/blog/revisions`, choose **New articles**, and open the article.
2. Read the writer's notes (they name the facts most worth checking) and open the sources.
3. For a clinical, public-health or PSM article, have a doctor review the text. Record the review on the post
   only after it has really happened.
4. Apply the proposal (the text lands in the unpublished draft), make any edits, then publish from `/admin/blog`.
   The publication date is set on the day the post goes live.
