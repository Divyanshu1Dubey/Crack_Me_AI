'use client';

import { useEffect, useState } from 'react';
import { GraduationCap, Lock } from 'lucide-react';
import { authAPI, extractApiErrorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
    EDUCATION_OPTIONS, INDIAN_STATES, MAX_PREFERRED_SUBJECTS, PROFILE_SUBJECTS, studyProfilePayload,
} from '@/lib/profileOptions';

type Form = {
    education_status: string; graduation_year: string; state: string; exam_attempt: string;
    daily_study_hours: string; preferred_subjects: string[]; bio: string;
};

const label = 'block text-xs font-medium mb-1';
const muted = { color: 'var(--text-secondary)' } as const;

/** Settings -> Study profile: education, exam attempt, state, study hours and preferred subjects (private). */
export default function StudyProfileCard() {
    const { user, refreshProfile } = useAuth();
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
    const [form, setForm] = useState<Form>({ education_status: '', graduation_year: '', state: '', exam_attempt: '', daily_study_hours: '', preferred_subjects: [], bio: '' });

    useEffect(() => {
        if (!user) return;
        setForm({
            education_status: user.education_status || '',
            graduation_year: user.graduation_year != null ? String(user.graduation_year) : '',
            state: user.state || '',
            exam_attempt: user.exam_attempt != null ? String(user.exam_attempt) : '',
            daily_study_hours: user.daily_study_hours != null ? String(user.daily_study_hours) : '',
            preferred_subjects: user.preferred_subjects || [],
            bio: user.bio || '',
        });
    }, [user]);

    const toggleSubject = (s: string) => setForm((f) => ({
        ...f,
        preferred_subjects: f.preferred_subjects.includes(s) ? f.preferred_subjects.filter((x) => x !== s)
            : f.preferred_subjects.length < MAX_PREFERRED_SUBJECTS ? [...f.preferred_subjects, s] : f.preferred_subjects,
    }));

    const save = async () => {
        setSaving(true);
        setMessage(null);
        try {
            await authAPI.updateProfile({ ...studyProfilePayload(form) });
            await refreshProfile();
            setMessage({ type: 'success', text: 'Study profile saved.' });
            setEditing(false);
        } catch (err: unknown) {
            const data = (err as { response?: { data?: unknown } }).response?.data;
            setMessage({ type: 'error', text: data ? extractApiErrorMessage(data, 'Could not save the study profile.') : 'Could not save the study profile.' });
        } finally {
            setSaving(false);
        }
    };

    const education = EDUCATION_OPTIONS.find((o) => o.value === user?.education_status)?.label;
    const rows: [string, string][] = [
        ['Education', education || 'Not provided'],
        ['MBBS completion year', user?.graduation_year ? String(user.graduation_year) : 'Not provided'],
        ['State', user?.state || 'Not provided'],
        ['Attempt at the target exam', user?.exam_attempt ? String(user.exam_attempt) : 'Not provided'],
        ['Daily study hours', user?.daily_study_hours != null ? String(user.daily_study_hours) : 'Not provided'],
        ['Preferred subjects', user?.preferred_subjects?.length ? user.preferred_subjects.join(', ') : 'Not provided'],
    ];

    return (
        <div className="glass-card p-5 sm:p-6 mb-6">
            <div className="flex items-center justify-between gap-3 mb-1">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                    <GraduationCap className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} aria-hidden="true" /> Study profile
                </h2>
                {!editing ? (
                    <button type="button" className="btn-secondary text-sm" onClick={() => setEditing(true)}>Edit</button>
                ) : (
                    <div className="flex gap-2">
                        <button type="button" className="btn-secondary text-sm" onClick={() => setEditing(false)} disabled={saving}>Cancel</button>
                        <button type="button" className="btn-primary text-sm" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
                    </div>
                )}
            </div>
            <p className="text-xs mb-4 flex items-center gap-1.5" style={muted}>
                <Lock className="w-3.5 h-3.5" aria-hidden="true" /> Private: used to personalise your plan and recommendations, never shown to other users.
            </p>
            {message && <p className={`text-sm mb-3 ${message.type === 'error' ? 'text-rose-500' : 'text-emerald-500'}`} role="status">{message.text}</p>}

            {editing ? (
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="sp-education" className={label} style={muted}>Education</label>
                        <select id="sp-education" className="input-field" value={form.education_status} onChange={(e) => setForm({ ...form, education_status: e.target.value })}>
                            <option value="">Choose…</option>
                            {EDUCATION_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="sp-year" className={label} style={muted}>MBBS completion year (expected)</label>
                        <input id="sp-year" type="number" inputMode="numeric" min={1960} max={new Date().getFullYear() + 7} className="input-field"
                               value={form.graduation_year} onChange={(e) => setForm({ ...form, graduation_year: e.target.value })} />
                    </div>
                    <div>
                        <label htmlFor="sp-state" className={label} style={muted}>State or union territory</label>
                        <select id="sp-state" className="input-field" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                            <option value="">Choose…</option>
                            {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="sp-attempt" className={label} style={muted}>Attempt at your target exam</label>
                        <input id="sp-attempt" type="number" inputMode="numeric" min={1} max={15} className="input-field"
                               value={form.exam_attempt} onChange={(e) => setForm({ ...form, exam_attempt: e.target.value })} />
                    </div>
                    <div>
                        <label htmlFor="sp-hours" className={label} style={muted}>Daily study hours</label>
                        <input id="sp-hours" type="number" inputMode="decimal" min={0} max={16} step={0.5} className="input-field"
                               value={form.daily_study_hours} onChange={(e) => setForm({ ...form, daily_study_hours: e.target.value })} />
                    </div>
                    <div className="sm:col-span-2">
                        <span className={label} style={muted}>Preferred subjects (up to {MAX_PREFERRED_SUBJECTS})</span>
                        <div className="flex flex-wrap gap-2">
                            {PROFILE_SUBJECTS.map((s) => {
                                const on = form.preferred_subjects.includes(s);
                                return (
                                    <button key={s} type="button" aria-pressed={on} onClick={() => toggleSubject(s)}
                                            className="rounded-full px-3 py-1 text-xs border"
                                            style={on ? { background: 'var(--accent-primary)', color: '#fff', borderColor: 'var(--accent-primary)' } : { borderColor: 'rgba(139,149,168,0.3)' }}>
                                        {s}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    <div className="sm:col-span-2">
                        <label htmlFor="sp-bio" className={label} style={muted}>About your preparation</label>
                        <textarea id="sp-bio" maxLength={280} rows={3} className="input-field" value={form.bio}
                                  onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="e.g. Intern, preparing for UPSC CMS alongside duties" />
                    </div>
                </div>
            ) : (
                <div className="space-y-3 text-sm">
                    {rows.map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-4 py-2" style={{ borderBottom: '1px solid rgba(139,149,168,0.05)' }}>
                            <span style={muted}>{k}</span><span className="text-right">{v}</span>
                        </div>
                    ))}
                    {user?.bio ? <p className="pt-1" style={muted}>{user.bio}</p> : null}
                </div>
            )}
        </div>
    );
}
