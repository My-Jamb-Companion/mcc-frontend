/** Words for the codes the teacher directory sends (the same options teachers pick during onboarding). */

export const SUBJECTS: Record<string, string> = {
  mathematics: "Mathematics",
  english_language: "English Language",
  physics: "Physics",
  chemistry: "Chemistry",
  biology: "Biology",
  economics: "Economics",
  government: "Government",
  literature_in_english: "Literature in English",
  geography: "Geography",
  further_mathematics: "Further Mathematics",
  agricultural_science: "Agricultural Science",
  computer_science: "Computer Science",
  financial_accounting: "Financial Accounting",
  french: "French",
  other: "Other subjects",
};

const EXPERIENCE: Record<string, string> = {
  lt1: "Under 1 year teaching",
  "1to2": "1–2 years teaching",
  "3to5": "3–5 years teaching",
  "6to10": "6–10 years teaching",
  "10plus": "10+ years teaching",
};

const CURRICULA: Record<string, string> = {
  waec: "WAEC",
  neco: "NECO",
  jamb_utme: "JAMB UTME",
  cambridge_igcse: "Cambridge IGCSE",
  british_curriculum: "British curriculum",
};

const GRADES: Record<string, string> = {primary: "Primary", jss: "JSS", sss: "SSS"};

const QUALIFICATIONS: Record<string, string> = {
  ssce: "SSCE", ond: "OND", nce: "NCE", hnd: "HND", bachelors: "Bachelor's degree",
  masters: "Master's degree", pgde: "PGDE", phd: "PhD", other: "Other qualification",
};

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** "Interactive" for "interactive", "Exam focused" for "exam_focused". */
const words = (code: string) => code.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export const subjectLabel = (code: string) => SUBJECTS[code] ?? words(code);
export const experienceLabel = (code?: string | null) => (code ? EXPERIENCE[code] ?? null : null);
export const curriculumLabel = (code: string) => CURRICULA[code] ?? words(code);
export const gradeLabel = (code: string) => GRADES[code] ?? words(code);
export const qualificationLabel = (code?: string | null) => (code ? QUALIFICATIONS[code] ?? words(code) : null);
export const styleLabel = words;
export const dayLabel = (day: number) => DAYS[day - 1] ?? "";

/** "4:00 pm" from "16:00". */
export function timeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Why a teacher can't take another student, in a family's words. */
export function fullyBookedLabel(reason?: string | null): string {
  return reason === "capacity" ? "Fully booked: no student spaces left" : "Fully booked: no free weekly times";
}

/** A YouTube or Vimeo page link as an embeddable player URL, or null for anything else (a video file). */
export function embedUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (host === "youtu.be") return `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}`;
    if (host === "youtube.com") {
      const id = u.searchParams.get("v") ?? (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/embed/") ? u.pathname.split("/")[2] : null);
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) return `https://player.vimeo.com/video${u.pathname}`;
  } catch {
    return null;
  }
  return null;
}

/** Up to two capital letters for a teacher without a photo. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
