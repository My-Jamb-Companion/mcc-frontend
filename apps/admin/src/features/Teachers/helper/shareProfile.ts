/** The link another admin opens to land on this teacher's profile (they must be signed in to the admin console). */
export const teacherProfileLink = (teacherId: string, origin: string = window.location.origin): string =>
  `${origin}/dashboard/teachers?teacher=${encodeURIComponent(teacherId)}`;

export type ShareOutcome = "shared" | "copied" | "cancelled";

/**
 * Shares the link with the device's own share sheet when it has one (phones, Safari), and otherwise copies it.
 * Rejects if neither works, so the caller can say so.
 */
export async function shareTeacherProfile(teacherId: string, name: string): Promise<ShareOutcome> {
  const url = teacherProfileLink(teacherId);
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({title: `${name} - SmartLearnersHQ teacher`, text: `${name}'s teacher profile`, url});
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Any other failure: fall through to copying.
    }
  }
  await navigator.clipboard.writeText(url);
  return "copied";
}
