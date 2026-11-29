"""Europe PMC (https://europepmc.org/RestfulWebService): open-access reviews, articles and guidelines.

Metadata and links only: Europe PMC hosts the full text and the PDF. Each record's licence comes from its `license`
field. Abstracts are kept only under licences that allow commercial reuse (CC BY, CC BY-SA, CC BY-ND, CC0); for the
rest the record has its bibliographic details and a link.

Queries are per library subject (SUBJECT_QUERIES): open-access reviews in English, sorted by citations, so a subject
starts with its most used reviews.
"""
from __future__ import annotations

from urllib.parse import urlencode

from .. import licences, records, taxonomy
from . import http

SEARCH = 'https://www.ebi.ac.uk/europepmc/webservices/rest/search'
SOURCE = {
    'key': 'europepmc',
    'name': 'Europe PMC',
    'homepage': 'https://europepmc.org',
    'terms_url': 'https://europepmc.org/Copyright',
    'terms_summary': ('Open-access articles under their own licences (shown on each record). We keep metadata and '
                      'link to Europe PMC for the full text; abstracts only under CC BY, CC BY-SA, CC BY-ND or CC0.'),
    'adapter': 'europepmc',
}

_REVIEWS = '(PUB_TYPE:"review-article" OR PUB_TYPE:"Review" OR PUB_TYPE:"systematic-review")'
_BASE = f'OPEN_ACCESS:y AND LANG:"eng" AND FIRST_PDATE:[2010-01-01 TO 2026-12-31] AND {_REVIEWS}'

SUBJECT_QUERIES = {
    'anatomy': ('TITLE:("clinical anatomy" OR "surgical anatomy" OR "anatomical variation" OR "anatomical variations" '
                'OR embryology OR histology OR neuroanatomy OR "anatomy of the")'),
    'physiology': 'TITLE:(physiology OR physiological OR "cardiovascular physiology" OR "renal physiology")',
    'biochemistry': 'TITLE:(biochemistry OR "inborn errors of metabolism" OR "clinical chemistry" OR "metabolic pathways")',
    'pathology': 'TITLE:(pathology OR histopathology OR haematology OR hematology OR pathogenesis)',
    'microbiology': ('TITLE:(microbiology OR "antimicrobial resistance" OR "bacterial infections" OR virology OR '
                     'parasitic OR "fungal infections" OR immunology)'),
    'pharmacology': ('TITLE:(pharmacology OR pharmacokinetics OR "adverse drug reactions" OR "drug interactions" OR '
                     '"rational use of medicines")'),
    'forensic-medicine': 'TITLE:(forensic OR toxicology OR poisoning OR snakebite OR medicolegal OR autopsy)',
    'general-medicine': ('TITLE:(tuberculosis OR diabetes OR hypertension OR "heart failure" OR sepsis OR anaemia OR '
                         'anemia OR malaria OR dengue OR "chronic kidney disease" OR stroke)'),
    'general-surgery': ('TITLE:(surgery OR surgical OR "acute abdomen" OR hernia OR appendicitis OR "wound healing" OR '
                        '"trauma care")'),
    'obstetrics-gynaecology': ('TITLE:(pregnancy OR obstetric OR gynaecology OR gynecology OR "postpartum haemorrhage" '
                               'OR "postpartum hemorrhage" OR preeclampsia OR contraception OR "maternal health")'),
    'paediatrics': 'TITLE:(paediatric OR pediatric OR neonatal OR newborn OR "child health" OR infant)',
    'community-medicine': ('TITLE:("public health" OR epidemiology OR vaccination OR immunization OR "primary health '
                           'care" OR nutrition OR "health system") AND (india OR indian OR "low- and middle-income")'),
    'ent': 'TITLE:(otolaryngology OR otorhinolaryngology OR "hearing loss" OR otitis OR sinusitis OR "head and neck")',
    'ophthalmology': ('TITLE:(ophthalmology OR glaucoma OR cataract OR retinal OR retina OR "visual impairment" OR '
                      'uveitis OR myopia)'),
    'orthopaedics': ('TITLE:(orthopaedic OR orthopedic OR fracture OR fractures OR osteoarthritis OR osteoporosis OR '
                     '"spinal cord injury")'),
    'dermatology': ('TITLE:(dermatology OR psoriasis OR "atopic dermatitis" OR eczema OR acne OR leprosy OR '
                    '"skin disease")'),
    'psychiatry': ('TITLE:(psychiatry OR depression OR schizophrenia OR "bipolar disorder" OR "anxiety disorders" OR '
                   '"mental health" OR "substance use")'),
    'anaesthesia': ('TITLE:(anaesthesia OR anesthesia OR analgesia OR "airway management" OR perioperative OR '
                    'sedation)'),
    'radiodiagnosis': ('TITLE:(radiology OR "diagnostic imaging" OR ultrasound OR "computed tomography" OR '
                       '"magnetic resonance imaging")'),
    'nursing': 'TITLE:(nursing OR nurse OR nurses OR midwifery)',
    'research-methods': ('TITLE:("research methods" OR "research methodology" OR biostatistics OR "medical statistics" '
                         'OR "sample size" OR "study design" OR "research ethics" OR "critical appraisal" OR '
                         '"evidence-based medicine" OR "reporting guidelines" OR "informed consent" OR '
                         '"statistical methods")'),
}
GUIDELINES_QUERY = ('OPEN_ACCESS:y AND LANG:"eng" AND (PUB_TYPE:"Practice Guideline" OR PUB_TYPE:"Guideline") '
                    'AND FIRST_PDATE:[2012-01-01 TO 2026-12-31]')

_REUSE_ABSTRACT = ('download', 'public_domain')


def query_for(subject: str | None = None, guidelines: bool = False) -> str:
    if guidelines:
        return GUIDELINES_QUERY
    return f'{SUBJECT_QUERIES[subject]} AND {_BASE}'


def fetch(query: str, limit: int = 100, page_size: int = 100, sort: str = 'CITED desc'):
    """Raw Europe PMC results for a query, most cited first, following cursorMark pages."""
    cursor, got = '*', 0
    while got < limit:
        url = SEARCH + '?' + urlencode({
            'query': query, 'resultType': 'core', 'format': 'json', 'pageSize': min(page_size, 1000),
            'cursorMark': cursor, 'sort': sort,
        })
        data = http.get_json(url, min_interval=0.5)
        results = (data.get('resultList') or {}).get('result') or []
        if not results:
            return
        for result in results:
            yield result
            got += 1
            if got >= limit:
                return
        nxt = data.get('nextCursorMark')
        if not nxt or nxt == cursor:
            return
        cursor = nxt


def _category(pub_types: list[str]) -> str:
    low = {p.lower() for p in pub_types}
    if low & {'practice guideline', 'guideline'}:
        return 'guideline'
    if any('review' in p or 'meta-analysis' in p for p in low):
        return 'review'
    return 'article'


def normalize(raw: dict, hint: str | None = None) -> dict | None:
    """A library record, or None for a record that is not open access."""
    if raw.get('isOpenAccess') != 'Y':
        return None
    title = records.clean_text(raw.get('title'), 500).rstrip('.')
    pmcid = (raw.get('pmcid') or '').strip()
    src, ident = (raw.get('source') or 'MED').strip(), str(raw.get('id') or '').strip()
    if not title or not ident:
        return None
    licence, licence_url, access = licences.classify(raw.get('license') or '', default='external')
    authors = [records.clean_text(a.get('fullName'), 120) for a in ((raw.get('authorList') or {}).get('author') or [])
               if a.get('fullName')][:20]
    if not authors and raw.get('authorString'):
        authors = [records.clean_text(a, 120) for a in str(raw['authorString']).rstrip('.').split(', ')][:20]
    journal = records.clean_text(((raw.get('journalInfo') or {}).get('journal') or {}).get('title'), 300)
    pub_types = ((raw.get('pubTypeList') or {}).get('pubType')) or []
    pub_types = [pub_types] if isinstance(pub_types, str) else list(pub_types)
    urls = ((raw.get('fullTextUrlList') or {}).get('fullTextUrl')) or []
    pdf = next((u.get('url') for u in urls if u.get('documentStyle') == 'pdf'
                and (u.get('availability') or '').lower().startswith('open')), '')
    keywords = [records.clean_text(k, 80) for k in ((raw.get('keywordList') or {}).get('keyword') or [])][:12]
    mesh = [records.clean_text(m.get('descriptorName'), 80)
            for m in ((raw.get('meshHeadingList') or {}).get('meshHeading') or []) if m.get('descriptorName')][:10]
    try:
        year = int(raw.get('pubYear'))
    except (TypeError, ValueError):
        year = None
    category = _category(pub_types)
    subjects = taxonomy.classify(title, ' '.join(keywords + mesh), hint=hint)
    description = ''
    if access in _REUSE_ABSTRACT:
        description = records.clean_text(raw.get('abstractText'), 4000)
    attribution = f"{', '.join(authors[:3])}{' et al.' if len(authors) > 3 else ''} ({year or 'n.d.'}). {title}. " \
                  f"{journal}. {licence or 'Open access'} via Europe PMC."
    return {
        'title': title,
        'authors': authors,
        'publisher': journal,
        'publication_year': year,
        'language': 'en' if (raw.get('language') or 'eng') == 'eng' else str(raw.get('language'))[:10],
        'description': description,
        'category': category,
        'resource_format': 'pdf' if pdf else 'html',
        'academic_level': {'article': 'research', 'review': 'pg', 'guideline': 'general'}[category],
        'access_status': access,
        'licence': licence,
        'licence_url': licence_url,
        'attribution': attribution.strip(),
        'source_record_id': pmcid or f'{src}:{ident}',
        'source_url': f'https://europepmc.org/article/{src}/{ident}',
        'download_url': pdf,
        'doi': records.norm_doi(raw.get('doi')),
        'pmid': str(raw.get('pmid') or ''),
        'pmcid': pmcid,
        'keywords': list(dict.fromkeys(keywords + mesh))[:15],
        'subjects': subjects,
        'exams': taxonomy.exams_for(subjects),
    }
