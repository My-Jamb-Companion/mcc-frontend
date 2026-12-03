"use client";

import {Icon} from "@mcc/ui";
import type {ApiTeacherCard} from "./teacherDirectory.service";
import {experienceLabel, fullyBookedLabel, initials, subjectLabel} from "./labels";

export function TeacherAvatar({name, photoUrl, size = 56}: {name: string; photoUrl?: string | null; size?: number}) {
  return photoUrl ? (
    <img src={photoUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{width: size, height: size}} />
  ) : (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-bold text-primary"
      style={{width: size, height: size, fontSize: size / 2.8}}
    >
      {initials(name)}
    </span>
  );
}

/** Whether a teacher can take another student, as a small badge. */
export function AvailabilityBadge({teacher}: {teacher: ApiTeacherCard}) {
  return teacher.available ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
      <Icon icon="solar:check-circle-bold" size={14} />
      {teacher.spaces_left} {teacher.spaces_left === 1 ? "space" : "spaces"} left
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
      <Icon icon="solar:clock-circle-bold" size={14} />
      {fullyBookedLabel(teacher.fully_booked_reason)}
    </span>
  );
}

/** One teacher in the directory grid. */
export function TeacherCard({teacher, onOpen, chosen = false}: {teacher: ApiTeacherCard; onOpen: () => void; chosen?: boolean}) {
  const shown = teacher.subjects.slice(0, 3);
  const more = teacher.subjects.length - shown.length;
  const experience = experienceLabel(teacher.experience);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`View ${teacher.name}'s profile`}
      className={`flex h-full w-full flex-col gap-3 rounded-2xl border bg-background p-5 text-left transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
        chosen ? "border-primary" : "border-muted/20"
      }`}
    >
      <div className="flex items-start gap-3">
        <TeacherAvatar name={teacher.name} photoUrl={teacher.photo_url} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-semibold text-foreground">
            <span className="truncate">{teacher.name}</span>
            {teacher.has_intro_video && <Icon icon="solar:videocamera-record-bold" size={16} className="shrink-0 text-primary" aria-label="Has an intro video" />}
          </p>
          {teacher.tagline && <p className="mt-0.5 line-clamp-2 text-sm text-subtle">{teacher.tagline}</p>}
        </div>
        {chosen && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-white">Chosen</span>}
      </div>

      {shown.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {shown.map((s) => (
            <span key={s} className="rounded-full bg-muted/10 px-2.5 py-1 text-xs text-foreground">{subjectLabel(s)}</span>
          ))}
          {more > 0 && <span className="rounded-full px-1.5 py-1 text-xs text-muted">+{more} more</span>}
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
        <span className="text-xs text-muted">{experience ?? "Experience not given yet"}</span>
        <AvailabilityBadge teacher={teacher} />
      </div>
    </button>
  );
}
