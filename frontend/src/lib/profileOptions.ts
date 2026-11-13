/**
 * Allowed values of the study-profile fields: mirror of backend/accounts/profile_options.py (the unit test
 * tests/unit/study-profile.test.ts compares the two). Keep this file free of imports.
 */

export const EDUCATION_OPTIONS: { value: string; label: string }[] = [
    { value: 'mbbs_student', label: 'MBBS student' },
    { value: 'intern', label: 'Intern' },
    { value: 'graduate', label: 'MBBS graduate' },
    { value: 'practising', label: 'Practising doctor' },
    { value: 'pg_resident', label: 'PG resident' },
    { value: 'other', label: 'Other' },
];

export const INDIAN_STATES: string[] = [
    'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh',
    'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana',
    'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep',
    'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry',
    'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand',
    'West Bengal', 'Outside India',
];

export const PROFILE_SUBJECTS: string[] = [
    'General Medicine', 'Paediatrics', 'General Surgery', 'Obstetrics & Gynaecology', 'Preventive & Social Medicine',
    'Cardiology', 'Neurology', 'Dermatology', 'Psychiatry', 'ENT', 'Ophthalmology', 'Orthopaedics', 'Anaesthesia',
    'Radiology', 'Pharmacology', 'Pathology', 'Microbiology', 'Anatomy', 'Physiology', 'Biochemistry',
    'Forensic Medicine',
];

export const MAX_PREFERRED_SUBJECTS = 8;

export interface StudyProfile {
    education_status: string;
    graduation_year: number | null;
    state: string;
    exam_attempt: number | null;
    daily_study_hours: number | null;
    preferred_subjects: string[];
    bio: string;
}

/** The PATCH body from the form's text values: empty number fields become null. */
export function studyProfilePayload(form: { [K in keyof StudyProfile]: K extends 'preferred_subjects' ? string[] : string }): StudyProfile {
    const num = (s: string) => (s.trim() === '' ? null : Number(s));
    return {
        education_status: form.education_status,
        graduation_year: num(form.graduation_year),
        state: form.state,
        exam_attempt: num(form.exam_attempt),
        daily_study_hours: num(form.daily_study_hours),
        preferred_subjects: form.preferred_subjects.slice(0, MAX_PREFERRED_SUBJECTS),
        bio: form.bio.trim().slice(0, 280),
    };
}
