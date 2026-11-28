"""Official recruitment pages where government doctor posts are announced, for the page-change monitor
(jobs.source_monitor, ``manage.py check_job_sources``).

Each page was opened on CHECKED_ON and confirmed to be the employer's own site (an official domain,
jobs.official_sources.official_url) and the page that lists its recruitment notices. ``manage.py
add_official_job_sources --apply`` adds the pages that are not watched yet as OfficialSource rows; it never edits or
removes a row, so an admin can switch any of them off in Django admin (Jobs > Official sources). Nothing here creates
or publishes a job listing.

Left out because an automated reader could not use them on CHECKED_ON (an admin can add them by hand if the
monitor can read them): UPSC (HTTP 403 to automated readers), AIIMS New Delhi (connection refused), the AIIMS
examinations portal and MPSC (pages drawn by JavaScript), PGIMER (visitor counters change on every load), the AFMS
short-service entry site, UPPSC, APPSC and APSC (certificate errors), KPSC (malformed HTTP headers) and JPSC (DNS).

Added later, each opened on the date in its comment: the Armed Forces Medical Services recruitment portal
(join.afms.gov.in; its old address amcsscentry.gov.in no longer connects).
"""
from __future__ import annotations

CHECKED_ON = '2026-11-16'

# (name shown in the admin, official page URL)
OFFICIAL_RECRUITMENT_PAGES: list[tuple[str, str]] = [
    # Central employers and institutes
    ('ESIC: recruitments', 'https://www.esic.gov.in/recruitments'),
    ('JIPMER Puducherry: jobs', 'https://www.jipmer.edu.in/announcement/jobs'),
    ('ECHS: contractual vacancies at polyclinics', 'https://echs.gov.in/advertisement.php'),
    ('ITBP: notifications', 'https://itbp.mha.gov.in/Home/Notification'),
    ('BSF: recruitment portal', 'https://rectt.bsf.gov.in/'),
    ('CRPF: recruitment', 'https://rect.crpf.gov.in/'),
    ('SSB: recruitment portal', 'https://recruitment.ssb.gov.in/'),
    # Opened 2026-11-29: Ministry of Defence portal listing the AFMS short-service commission notices.
    ('AFMS (Ministry of Defence): recruitment portal', 'https://join.afms.gov.in/'),
    # State recruitment boards and public service commissions
    ('Tamil Nadu MRB: notifications', 'https://www.mrb.tn.gov.in/content.php?menu_id=MTkw&dept_id=ODAw&lang=MQ=='),
    ('MPPSC (Madhya Pradesh): home', 'https://mppsc.mp.gov.in/'),
    ('RPSC (Rajasthan): recruitment advertisements', 'https://rpsc.rajasthan.gov.in/viewcommon?Slice=RA'),
    ('BPSC (Bihar): home', 'https://bpsc.bihar.gov.in/'),
    ('HPSC (Haryana): advertisements and corrigenda', 'https://hpsc.gov.in/en-us/Instructions'),
    ('HPPSC (Himachal Pradesh): home', 'https://hppsc.hp.gov.in/'),
    ('Kerala PSC: notifications', 'https://www.keralapsc.gov.in/notifications'),
    ('TNPSC (Tamil Nadu): home', 'https://www.tnpsc.gov.in/'),
    ('WBPSC (West Bengal): home', 'https://psc.wb.gov.in/'),
    ('OPSC (Odisha): home', 'https://www.opsc.gov.in/'),
    ('TGPSC (Telangana): direct recruitment', 'https://websitenew.tgpsc.gov.in/directRecruitment'),
    ('GPSC (Gujarat): current advertisements', 'https://gpsc-ojas.gujarat.gov.in/AdvtList.aspx?type=lCxUjNjnTp8='),
    ('CGPSC (Chhattisgarh): advertisements', 'https://psc.cg.gov.in/Advertisement.php'),
    ('UKPSC (Uttarakhand): recruitment', 'https://psc.uk.gov.in/candidate-corner/recruitment'),
    ('PPSC (Punjab): home', 'https://ppsc.gov.in/'),
    ('JKPSC (Jammu and Kashmir): home', 'https://jkpsc.nic.in/'),
]
