"use client";

import {useEffect, useState} from "react";
import {Button, Icon, Modal, showError, showSuccess} from "@mcc/ui";
import {extractApiError} from "@mcc/api";
import {similarFromError, type ApiTeacherCard} from "./teacherDirectory.service";
import {SUBJECTS, fullyBookedLabel} from "./labels";
import {TeacherAvatar, TeacherCard} from "./TeacherCard";
import {TeacherProfileView} from "./TeacherProfileView";
import {
  useChooseTeacher, useRemoveTeacherChoice, useTeacherChoices, useTeacherDirectory, useTeacherProfile,
} from "./useTeacherDirectory";

/** Waits until typing pauses before searching. */
function useDebounced(value: string, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/**
 * Browse teachers and choose one for live sessions. A student chooses for themselves (no `studentId`); a parent
 * passes the child (`studentId`, `studentName`). `chooser` is shown above the list, e.g. a child picker.
 * Choosing is a preference: the teacher is assigned when the weekly time is agreed, if they are free then.
 */
export function TeacherDirectory({
  studentId, studentName, chooser, canChoose = true,
}: {studentId?: string; studentName?: string; chooser?: React.ReactNode; canChoose?: boolean}) {
  const [subject, setSubject] = useState("");
  const [query, setQuery] = useState("");
  const q = useDebounced(query);
  const [openId, setOpenId] = useState<string | null>(null);
  const [suggested, setSuggested] = useState<ApiTeacherCard[]>([]);

  const directory = useTeacherDirectory({subject, q});
  const choices = useTeacherChoices(studentId, canChoose);
  const profile = useTeacherProfile(openId);
  const choose = useChooseTeacher(studentId);
  const remove = useRemoveTeacherChoice(studentId);

  const general = choices.data?.items.find((c) => !c.purpose);
  const forWhom = studentName ? `for ${firstName(studentName)}` : "";

  const open = (teacherId: string) => {
    setSuggested([]);
    setOpenId(teacherId);
  };

  const onChoose = (teacher: ApiTeacherCard) => {
    choose.mutate(teacher.teacher_id, {
      onSuccess: () => {
        showSuccess(`${teacher.name} is now your chosen teacher${forWhom ? ` ${forWhom}` : ""}.`);
        setOpenId(null);
      },
      onError: (error) => {
        setSuggested(similarFromError(error));
        showError(extractApiError(error, "Couldn't choose this teacher. Please try again."));
      },
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-foreground">Choose a teacher</h1>
        <p className="max-w-2xl text-sm text-subtle">
          Pick the teacher you&apos;d like for live sessions{forWhom ? ` ${forWhom}` : ""}. You can choose now, even
          before subscribing. Your teacher is confirmed when your weekly time is agreed on the onboarding call, if
          they&apos;re free then; if not, we&apos;ll match a similar teacher and tell you.
        </p>
      </div>

      {chooser}

      {canChoose && general && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <TeacherAvatar name={general.teacher_name} photoUrl={general.photo_url} size={44} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">Chosen teacher{forWhom ? ` ${forWhom}` : ""}</p>
            <p className="font-semibold text-foreground">{general.teacher_name}</p>
            {!general.available && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {general.still_listed ? "Now fully booked: choose another teacher, or we'll match a similar one." : "No longer taking students: please choose another teacher."}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" width="fit" onClick={() => open(general.teacher_id)}>View</Button>
            <Button variant="ghost" size="sm" width="fit" disabled={remove.isPending} onClick={() => remove.mutate(general.id)}>
              Remove
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="teacher-subject">Subject</label>
        <select
          id="teacher-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="rounded-full border border-muted/30 bg-background px-4 py-2 text-sm text-foreground outline-none focus:border-primary"
        >
          <option value="">All subjects</option>
          {Object.entries(SUBJECTS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        <div className="relative flex-1 sm:max-w-sm">
          <Icon icon="lucide:search" size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or what they teach"
            aria-label="Search teachers"
            className="w-full rounded-full border border-muted/30 bg-background py-2 pl-10 pr-4 text-sm text-foreground outline-none focus:border-primary"
          />
        </div>
      </div>

      {directory.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-44 animate-pulse rounded-2xl bg-muted/10" />)}
        </div>
      ) : directory.isError ? (
        <p role="alert" className="text-sm text-red-600">Couldn&apos;t load the teachers. Please try again.</p>
      ) : !directory.data?.length ? (
        <p className="rounded-2xl border border-dashed border-muted/30 p-8 text-center text-sm text-muted">
          {subject || q ? "No teachers match. Try another subject or search." : "No teachers are listed yet."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {directory.data.map((t) => (
            <TeacherCard key={t.teacher_id} teacher={t} chosen={general?.teacher_id === t.teacher_id} onOpen={() => open(t.teacher_id)} />
          ))}
        </div>
      )}

      <Modal open={!!openId} onClose={() => setOpenId(null)} maxWidth="max-w-2xl" x>
        {profile.isLoading ? (
          <p className="py-10 text-center text-sm text-muted">Loading profile…</p>
        ) : profile.isError || !profile.data ? (
          <p role="alert" className="py-10 text-center text-sm text-red-600">This profile couldn&apos;t be loaded.</p>
        ) : (
          <TeacherProfileView
            profile={profile.data}
            onOpenSimilar={(t) => open(t.teacher_id)}
            action={
              !canChoose ? null : general?.teacher_id === profile.data.teacher_id ? (
                <p className="rounded-xl bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
                  {firstName(profile.data.name)} is your chosen teacher{forWhom ? ` ${forWhom}` : ""}.
                </p>
              ) : profile.data.available ? (
                <div className="space-y-2">
                  <Button width="full" disabled={choose.isPending} onClick={() => onChoose(profile.data!)}>
                    {choose.isPending ? "Choosing…" : `Choose ${firstName(profile.data.name)}${forWhom ? ` ${forWhom}` : ""}`}
                  </Button>
                  {suggested.length > 0 && (
                    <div className="space-y-2 pt-2">
                      <p className="text-sm font-semibold text-foreground">Similar teachers with space</p>
                      {suggested.map((t) => <TeacherCard key={t.teacher_id} teacher={t} onOpen={() => open(t.teacher_id)} />)}
                    </div>
                  )}
                </div>
              ) : (
                <p className="rounded-xl bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
                  {fullyBookedLabel(profile.data.fully_booked_reason)}. Have a look at the similar teachers below.
                </p>
              )
            }
          />
        )}
      </Modal>
    </div>
  );
}
