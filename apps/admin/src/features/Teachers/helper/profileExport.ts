import {
  curriculumLabel, dayLabel, experienceLabel, gradeLabel, qualificationLabel, styleLabel, subjectLabel, timeLabel,
  type ApiOwnTeacherProfile,
} from "@mcc/features";
import type {TeacherDetail} from "../services/teacherPrograms.service";

/** `08012345699` -> `*******5699`: the same masking the profile panel shows until an admin presses Reveal. */
export const maskPhone = (phone: string): string => phone.replace(/\d(?=\d{4})/g, "*");

const escape = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

/** Text with its line breaks kept (a bio is several paragraphs). */
const paragraphs = (value: string): string => escape(value).replace(/\r?\n/g, "<br>");

const APPROVAL: Record<string, string> = {approved: "Approved", pending: "Waiting for approval", rejected: "Rejected"};

export interface ProfileExportInput {
  detail: TeacherDetail | undefined;
  profile: ApiOwnTeacherProfile;
  /** The list row's approval status: approved, pending or rejected. */
  approval?: string;
  exportedAt?: Date;
}

/** The name the saved PDF is given: `Ada Obi - teacher profile`. */
export const exportTitle = (name: string): string => `${name || "Teacher"} - teacher profile`;

function section(title: string, body: string): string {
  return body ? `<section><h2>${escape(title)}</h2>${body}</section>` : "";
}

function row(label: string, value: string | number | null | undefined): string {
  return value === null || value === undefined || value === "" ? "" : `<tr><th>${escape(label)}</th><td>${escape(value)}</td></tr>`;
}

function chips(items: string[]): string {
  return items.length ? `<p class="chips">${items.map((i) => `<span>${escape(i)}</span>`).join("")}</p>` : "";
}

function weeklyTimes(profile: ApiOwnTeacherProfile): string {
  const byDay = new Map<number, string[]>();
  for (const t of profile.weekly_times.filter((x) => x.open)) {
    byDay.set(t.day_of_week, [...(byDay.get(t.day_of_week) ?? []), timeLabel(t.start_time)]);
  }
  if (!byDay.size) return "<p class=\"muted\">No free weekly times at the moment.</p>";
  return `<table>${[...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .map(([day, starts]) => row(dayLabel(day), starts.join(", ")))
    .join("")}</table>`;
}

/**
 * A printable page for one teacher: who they are, their public profile as families will read it, their programs and
 * where they stand in the directory. It leaves out the payout details, identity documents and the full phone number.
 */
export function buildProfileHtml({detail, profile, approval, exportedAt = new Date()}: ProfileExportInput): string {
  const name = detail?.teacher_name || profile.name;
  const photo = detail?.avatar_url || profile.photo_url;
  const rating = detail?.rating ?? null;
  const qualification = qualificationLabel(profile.highest_qualification);
  const experience = experienceLabel(profile.experience);
  const directory = profile.listed
    ? "Showing to families"
    : profile.not_listed_reason === "hidden"
      ? `Hidden by an admin${profile.hidden_reason ? ` (${profile.hidden_reason})` : ""}`
      : "Not shown: not approved yet";

  const contact = `<table>${[
    row("Email", detail?.email),
    row("Phone", detail?.phone ? maskPhone(detail.phone) : ""),
    row("Username", detail?.username),
    row("Location", detail?.location),
    row("Joined", detail?.date_joined ? new Date(detail.date_joined).toLocaleDateString("en-GB", {day: "numeric", month: "long", year: "numeric"}) : ""),
  ].join("")}</table>`;

  const teaching = [
    qualification || profile.institution
      ? `<p>${escape([qualification, profile.institution, profile.graduation_year].filter(Boolean).join(" · "))}</p>`
      : "",
    profile.experience_summary ? `<p>${paragraphs(profile.experience_summary)}</p>` : "",
  ].join("");

  const programs = detail?.programs?.length
    ? `<ul>${detail.programs.map((p) => `<li>${escape(p.program_name)} <span class="muted">(${escape(p.program_type)}, ${p.students_count} ${p.students_count === 1 ? "student" : "students"})</span></li>`).join("")}</ul>`
    : "<p class=\"muted\">No programs assigned yet.</p>";

  const title = exportTitle(name);
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${escape(title)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { font: 13px/1.45 -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #18181b; margin: 0; }
  .brand { font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #6d28d9; font-weight: 700; }
  header { display: flex; gap: 16px; align-items: center; margin: 6px 0 12px; padding-bottom: 12px; border-bottom: 2px solid #6d28d9; }
  header img, .initials { width: 84px; height: 84px; border-radius: 50%; object-fit: cover; flex: none; }
  .initials { background: #ede9fe; color: #6d28d9; display: flex; align-items: center; justify-content: center; font-size: 28px; font-weight: 700; }
  h1 { font-size: 22px; margin: 0 0 2px; }
  .tagline { margin: 0; color: #52525b; }
  .badges { margin: 6px 0 0; }
  .badges span { display: inline-block; border: 1px solid #d4d4d8; border-radius: 99px; padding: 1px 9px; margin-right: 6px; font-size: 11px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: .05em; color: #52525b; margin: 0 0 4px; }
  section { margin: 0 0 10px; break-inside: avoid; }
  table { border-collapse: collapse; }
  th { text-align: left; font-weight: 600; padding: 1px 16px 1px 0; vertical-align: top; white-space: nowrap; }
  td { padding: 1px 0; }
  p { margin: 0 0 6px; }
  ul { margin: 0; padding-left: 18px; }
  .chips span { display: inline-block; background: #f4f4f5; border-radius: 99px; padding: 2px 10px; margin: 0 6px 4px 0; font-size: 12px; }
  .muted { color: #71717a; }
  footer { margin-top: 12px; padding-top: 8px; break-inside: avoid; border-top: 1px solid #e4e4e7; font-size: 11px; color: #71717a; }
</style></head>
<body>
  <div class="brand">SmartLearnersHQ · Teacher profile</div>
  <header>
    ${photo ? `<img src="${escape(photo)}" alt="">` : `<div class="initials">${escape((name.match(/\b\w/g) ?? []).slice(0, 2).join("").toUpperCase())}</div>`}
    <div>
      <h1>${escape(name)}</h1>
      ${profile.tagline ? `<p class="tagline">${escape(profile.tagline)}</p>` : ""}
      <p class="badges">${approval ? `<span>${escape(APPROVAL[approval] ?? approval)}</span>` : ""}<span>${escape(directory)}</span>${rating ? `<span>Rating ${rating.toFixed(1)}</span>` : ""}${experience ? `<span>${escape(experience)}</span>` : ""}</p>
    </div>
  </header>
  ${section("Contact", contact)}
  ${section("About", profile.bio ? `<p>${paragraphs(profile.bio)}</p>` : "")}
  ${profile.intro_video_url ? section("Intro video", `<p>${escape(profile.intro_video_url)}</p>`) : ""}
  ${section("Teaching experience", teaching)}
  ${section("Subjects", chips(profile.subjects.map(subjectLabel)))}
  ${section("Exams and levels", chips([...profile.curricula.map(curriculumLabel), ...profile.grade_levels.map(gradeLabel)]))}
  ${section("Teaching style", chips(profile.teaching_style.map(styleLabel)))}
  ${section("Free weekly times", weeklyTimes(profile))}
  ${section("Programs", programs)}
  ${section("Teacher directory", `<table>${row("Status", directory)}${row("Students who have chosen them", profile.chosen_by)}${row("Most students a week", profile.max_weekly_students)}${row("Spaces left", profile.spaces_left)}</table>`)}
  <footer>Exported from the SmartLearnersHQ admin console on ${escape(exportedAt.toLocaleString("en-GB", {dateStyle: "long", timeStyle: "short"}))}. Payout details and identity documents are not included.</footer>
</body></html>`;
}

/**
 * Opens the browser's print window for the page, where "Save as PDF" is the destination. The page is drawn in a hidden
 * frame (so the admin console is not printed with it) and printed once its picture has loaded.
 */
export function printProfile(html: string, title: string): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    const previousTitle = document.title;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      document.title = previousTitle;
      frame.remove();
      resolve();
    };

    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) return finish();
      const images = Array.from(win.document.images);
      const loaded = Promise.all(
        images.map((img) => (img.complete ? Promise.resolve() : new Promise<void>((done) => {
          img.onload = () => done();
          img.onerror = () => done();
        }))),
      );
      // Don't wait forever for a slow picture: the page prints without it.
      Promise.race([loaded, new Promise((done) => setTimeout(done, 4000))]).then(() => {
        // Some browsers name the PDF after the page that opened the print window, so lend it the title.
        document.title = title;
        win.addEventListener("afterprint", finish);
        win.focus();
        win.print();
        // print() returns once the window is closed in most browsers; the timer covers the ones where it doesn't.
        setTimeout(finish, 60000);
      });
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
