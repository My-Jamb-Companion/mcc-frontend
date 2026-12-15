import {useQuery} from "@tanstack/react-query";
import {getTeacherDirectorySettings} from "../services/teacherDirectory.service";

export const teacherPublicProfileKey = (teacherId: string) => ["teacher-directory-settings", teacherId];

/**
 * A teacher's public profile as families will see it, plus whether it is showing and why not. It works for a teacher
 * who is not approved yet, which is what lets an admin read it before deciding.
 */
export const useTeacherPublicProfile = (teacherId: string | undefined) =>
  useQuery({
    queryKey: teacherPublicProfileKey(teacherId ?? ""),
    queryFn: () => getTeacherDirectorySettings(teacherId as string),
    enabled: !!teacherId,
  });
