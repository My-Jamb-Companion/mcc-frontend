import {TeacherProfileView, type ApiOwnTeacherProfile} from "@mcc/features";
import {useTeacherPublicProfile} from "../hooks/useTeacherPublicProfile";

/** What a family would want to read before choosing a teacher, and so what an admin should have seen before approving. */
export function missingFromProfile(profile: ApiOwnTeacherProfile): string[] {
  const missing: string[] = [];
  if (!profile.photo_url) missing.push("a photo");
  if (!profile.tagline) missing.push("a tagline");
  if (!profile.bio) missing.push("an About text");
  if (!profile.intro_video_url) missing.push("an intro video");
  if (!profile.subjects.length) missing.push("subjects");
  if (!profile.weekly_times.some((t) => t.open)) missing.push("free weekly times");
  return missing;
}

/**
 * The teacher's public profile, exactly as families will see it, so an admin can read it (and watch the intro video)
 * before approving. The onboarding documents are separate: they are on the Identity verifications page.
 */
export function PublicProfileSection({teacherId}: {teacherId: string}) {
  const {data, isLoading, isError} = useTeacherPublicProfile(teacherId);
  const missing = data ? missingFromProfile(data) : [];

  return (
    <div className="w-full border-t border-muted/30 mt-6 pt-4">
      <h2 className="text-sm font-semibold text-subtle mb-3">Public profile</h2>
      {isLoading ? (
        <p className="text-sm text-muted">Loading…</p>
      ) : isError || !data ? (
        <p className="text-xs text-red-600">Couldn&apos;t load the public profile.</p>
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-gray-500">
            This is what families see in the teacher directory once the teacher is approved.
          </p>
          {missing.length > 0 && (
            <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Not filled in yet: {missing.join(", ")}.
            </p>
          )}
          <TeacherProfileView profile={data} adminView />
        </div>
      )}
    </div>
  );
}
