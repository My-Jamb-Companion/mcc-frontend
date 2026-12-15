"use client";

import type {ReactNode} from "react";
import type {ApiTeacherCard, ApiTeacherProfile, ApiWeeklyTime} from "./teacherDirectory.service";
import {
  curriculumLabel, dayLabel, embedUrl, experienceLabel, gradeLabel, qualificationLabel, styleLabel, subjectLabel,
  timeLabel,
} from "./labels";
import {AvailabilityBadge, TeacherAvatar, TeacherCard} from "./TeacherCard";

function Section({title, children}: {title: string; children: ReactNode}) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Chips({items}: {items: string[]}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item} className="rounded-full bg-muted/10 px-2.5 py-1 text-xs text-foreground">{item}</span>
      ))}
    </div>
  );
}

export function IntroVideo({url, title}: {url: string; title: string}) {
  const embed = embedUrl(url);
  return (
    <div className="aspect-video w-full overflow-hidden rounded-2xl bg-black">
      {embed ? (
        <iframe src={embed} title={title} className="h-full w-full" allow="encrypted-media; picture-in-picture" allowFullScreen loading="lazy" />
      ) : (
        <video src={url} controls preload="metadata" playsInline className="h-full w-full" aria-label={title} />
      )}
    </div>
  );
}

/** The open weekly times, a line per day. */
function WeeklyTimes({times}: {times: ApiWeeklyTime[]}) {
  const open = times.filter((t) => t.open);
  if (!open.length) return <p className="text-sm text-muted">No free weekly times at the moment.</p>;
  const byDay = new Map<number, string[]>();
  for (const t of open) byDay.set(t.day_of_week, [...(byDay.get(t.day_of_week) ?? []), timeLabel(t.start_time)]);
  return (
    <ul className="space-y-1 text-sm">
      {[...byDay.entries()].map(([day, starts]) => (
        <li key={day} className="flex gap-2">
          <span className="w-24 shrink-0 font-medium text-foreground">{dayLabel(day)}</span>
          <span className="text-subtle">{starts.join(", ")}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Everything a family sees about a teacher. `action` is the choose button (or anything else the page wants there);
 * `onOpenSimilar` opens one of the similar teachers suggested when this one is fully booked. `adminView` is for a page
 * that already has its own heading with the teacher's photo and name (the admin console): it leaves out that heading,
 * the similar teachers and the line that speaks to families.
 */
export function TeacherProfileView({
  profile, action, onOpenSimilar, adminView = false,
}: {profile: ApiTeacherProfile; action?: ReactNode; onOpenSimilar?: (teacher: ApiTeacherCard) => void; adminView?: boolean}) {
  const experience = experienceLabel(profile.experience);
  const qualification = qualificationLabel(profile.highest_qualification);
  const expertise = [
    ...profile.curricula.map(curriculumLabel),
    ...profile.grade_levels.map(gradeLabel),
  ];

  return (
    <div className="space-y-6">
      {adminView ? (
        <div className="space-y-1">
          {profile.tagline && <p className="text-base font-medium text-foreground">{profile.tagline}</p>}
          {experience && <p className="text-xs text-muted">{experience}</p>}
        </div>
      ) : (
        <div className="flex items-start gap-4">
          <TeacherAvatar name={profile.name} photoUrl={profile.photo_url} size={72} />
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="text-xl font-bold text-foreground">{profile.name}</h2>
            {profile.tagline && <p className="text-sm text-subtle">{profile.tagline}</p>}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <AvailabilityBadge teacher={profile} />
              {experience && <span className="text-xs text-muted">{experience}</span>}
            </div>
          </div>
        </div>
      )}

      {action}

      {profile.intro_video_url && <IntroVideo url={profile.intro_video_url} title={`${profile.name}'s introduction`} />}

      {profile.bio && (
        <Section title="About">
          <p className="whitespace-pre-line text-sm leading-relaxed text-subtle">{profile.bio}</p>
        </Section>
      )}

      {(qualification || profile.institution || profile.experience_summary) && (
        <Section title="Teaching experience">
          {(qualification || profile.institution) && (
            <p className="text-sm text-foreground">
              {[qualification, profile.institution, profile.graduation_year].filter(Boolean).join(" · ")}
            </p>
          )}
          {profile.experience_summary && <p className="whitespace-pre-line text-sm leading-relaxed text-subtle">{profile.experience_summary}</p>}
        </Section>
      )}

      {profile.subjects.length > 0 && (
        <Section title="Subjects">
          <Chips items={profile.subjects.map(subjectLabel)} />
        </Section>
      )}

      {expertise.length > 0 && (
        <Section title="Exams and levels">
          <Chips items={expertise} />
        </Section>
      )}

      {profile.teaching_style.length > 0 && (
        <Section title="Teaching style">
          <Chips items={profile.teaching_style.map(styleLabel)} />
        </Section>
      )}

      <Section title="Free weekly times">
        <WeeklyTimes times={profile.weekly_times} />
        <p className="text-xs text-muted">
          {adminView ? "One-hour sessions, Nigerian time." : "One-hour sessions, Nigerian time. The exact time is agreed on your onboarding call."}
        </p>
      </Section>

      {!adminView && !profile.available && profile.similar.length > 0 && (
        <Section title="Similar teachers with space">
          <div className="grid gap-3">
            {profile.similar.map((t) => (
              <TeacherCard key={t.teacher_id} teacher={t} onOpen={() => onOpenSimilar?.(t)} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
