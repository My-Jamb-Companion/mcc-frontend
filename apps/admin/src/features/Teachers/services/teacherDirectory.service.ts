import {apiClient} from "@mcc/api";
import type {ApiOwnTeacherProfile} from "@mcc/features";

export interface TeacherDirectorySettings {
  hidden?: boolean;
  /** Shown to the teacher. Cleared when the profile is shown again. */
  hidden_reason?: string;
  max_weekly_students?: number;
}

/** Endpoint: GET /admin/teachers/{teacher_id}/directory */
export const getTeacherDirectorySettings = async (teacherId: string): Promise<ApiOwnTeacherProfile> =>
  (await apiClient.get<{data: ApiOwnTeacherProfile}>(`/admin/teachers/${teacherId}/directory`)).data.data;

/** Endpoint: PATCH /admin/teachers/{teacher_id}/directory */
export const setTeacherDirectorySettings = async (
  teacherId: string,
  settings: TeacherDirectorySettings,
): Promise<ApiOwnTeacherProfile> =>
  (await apiClient.patch<{data: ApiOwnTeacherProfile}>(`/admin/teachers/${teacherId}/directory`, settings)).data.data;
