'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { authAPI } from '@/lib/api';
import { DEFAULT_EXAM, EXAMS, examKey, isExamKey, resolveExam } from '@/lib/examCatalog';

/**
 * The exam the student prepares for (lib/examCatalog.ts), shared by the sidebar, the header switcher, the dashboard,
 * the question bank and the tests. The profile's target_exam is the source of truth: choosing an exam saves it there.
 * This browser keeps a copy only to avoid showing the wrong exam before the profile loads.
 *
 * (Until 2026-11-29 the first render saved "cms" here before the profile arrived, and that copy then overrode the
 * profile, so the exam chosen in Settings was ignored; and the header switcher never saved to the profile.)
 */
interface ExamTrackContextType {
  activeTrack: string;
  setActiveTrack: (track: string) => void;
  /** True ONLY after the first client effect runs. Until then the
   *  provider has rendered on the server with the default 'cms' value.
   *  Consumers should hide any client-only branching on this flag to
   *  avoid React #418 hydration mismatches. */
  hydrated: boolean;
}

const ExamTrackContext = createContext<ExamTrackContextType>({
  activeTrack: DEFAULT_EXAM,
  setActiveTrack: () => {},
  hydrated: false,
});

const STORAGE_KEY = 'active_exam_track';

function readCached(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeCached(track: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, track);
  } catch {
    // Storage can be unavailable (private mode); the state still updates.
  }
}

export function ExamTrackProvider({ children }: { children: React.ReactNode }) {
  const { user, refreshProfile } = useAuth();
  const [activeTrack, setTrack] = useState<string>(DEFAULT_EXAM);
  const [hydrated, setHydrated] = useState(false);
  const profileLabel = user?.target_exam;
  const seenProfile = useRef(false);
  const signedIn = useRef(false);
  const refresh = useRef(refreshProfile);
  // Kept in refs (written after render) so saveToProfile stays stable for the effects below.
  useEffect(() => {
    signedIn.current = Boolean(user);
    refresh.current = refreshProfile;
  }, [user, refreshProfile]);

  const saveToProfile = useCallback((track: string) => {
    if (!signedIn.current || !isExamKey(track)) return;
    authAPI.updateProfile({ target_exam: EXAMS[track].profileLabel })
      .then(() => refresh.current())
      .catch(() => { /* the choice still applies in this browser; the next change retries */ });
  }, []);

  // Before the profile loads: this browser's last exam, so the page does not flash the wrong one.
  useEffect(() => {
    const cached = readCached();
    if (isExamKey(cached)) setTrack(cached);
    setHydrated(true);
  }, []);

  // The profile decides. On its first load a choice made with the old switcher (kept only in this browser) beats
  // the untouched default and is saved to the profile; every later profile change (Settings, onboarding) wins.
  useEffect(() => {
    if (!profileLabel) return;
    if (!seenProfile.current) {
      seenProfile.current = true;
      const { exam, sync } = resolveExam(profileLabel, readCached());
      setTrack(exam);
      if (sync) saveToProfile(exam);
      return;
    }
    setTrack(examKey(profileLabel));
  }, [profileLabel, saveToProfile]);

  useEffect(() => {
    if (!hydrated) return; // never write before the first read
    document.documentElement.setAttribute('data-track', activeTrack);
    writeCached(activeTrack);
  }, [activeTrack, hydrated]);

  const setActiveTrack = useCallback((track: string) => {
    if (!isExamKey(track)) return;
    setTrack(track);
    writeCached(track);
    saveToProfile(track);
  }, [saveToProfile]);

  return (
    <ExamTrackContext.Provider value={{ activeTrack, setActiveTrack, hydrated }}>
      {children}
    </ExamTrackContext.Provider>
  );
}

export const useExamTrack = () => useContext(ExamTrackContext);
