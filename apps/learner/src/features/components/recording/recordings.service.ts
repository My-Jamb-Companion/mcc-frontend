import {apiClient} from "@mcc/api";
import type {VoiceRecording} from "@mcc/features";

export type RecordingPermissionState = "allowed" | "needs_parent" | "needs_account_approval" | "needs_birth_date" | "not_student";

export interface MyRecordings {
  /** False when the server has nowhere private to keep recordings. */
  available: boolean;
  permission: RecordingPermissionState;
  is_child: boolean;
  retention_days: number;
  recordings: VoiceRecording[];
}

export interface NewRecording {
  purpose: "course" | "exam";
  targetId: string;
  lectureId: string;
  phrase: string;
  blob: Blob;
  durationMs: number;
}

/** Endpoint: GET /recordings/me?lecture_id= */
export const getMyRecordings = async (lectureId: string): Promise<MyRecordings> =>
  (await apiClient.get<{data: MyRecordings}>("/recordings/me", {params: {lecture_id: lectureId}})).data.data;

/** Endpoint: POST /recordings/me */
export const sendRecording = async (input: NewRecording): Promise<VoiceRecording> => {
  const form = new FormData();
  form.append("purpose", input.purpose);
  form.append("target_id", input.targetId);
  form.append("lecture_id", input.lectureId);
  form.append("phrase_text", input.phrase);
  form.append("duration_ms", String(Math.round(input.durationMs)));
  form.append("file", input.blob, input.blob.type.includes("mp4") ? "recording.m4a" : "recording.webm");
  const res = await apiClient.post<{data: VoiceRecording}>("/recordings/me", form, {
    headers: {"Content-Type": "multipart/form-data"},
  });
  return res.data.data;
};

/** Endpoint: POST /recordings/me/ask-parent */
export const askParentAboutRecording = async (): Promise<void> => {
  await apiClient.post("/recordings/me/ask-parent");
};
