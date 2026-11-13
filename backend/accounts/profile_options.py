"""Allowed values of the study-profile fields (CustomUser; Settings -> Study profile).

The frontend mirrors these lists in src/lib/profileOptions.ts (a unit test compares them).
"""

EDUCATION_CHOICES = [
    ('mbbs_student', 'MBBS student'),
    ('intern', 'Intern'),
    ('graduate', 'MBBS graduate'),
    ('practising', 'Practising doctor'),
    ('pg_resident', 'PG resident'),
    ('other', 'Other'),
]

INDIAN_STATES = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
    'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
    'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
    'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
    'West Bengal', 'Outside India',
]

PROFILE_SUBJECTS = [
    'General Medicine', 'Paediatrics', 'General Surgery', 'Obstetrics & Gynaecology', 'Preventive & Social Medicine',
    'Cardiology', 'Neurology', 'Dermatology', 'Psychiatry', 'ENT', 'Ophthalmology', 'Orthopaedics', 'Anaesthesia',
    'Radiology', 'Pharmacology', 'Pathology', 'Microbiology', 'Anatomy', 'Physiology', 'Biochemistry',
    'Forensic Medicine',
]

MAX_PREFERRED_SUBJECTS = 8
