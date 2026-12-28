import { apiClient } from "@mcc/api";
import type { ReviewInput, VoiceRecording } from "@mcc/features";

/** Endpoint: GET /teacher/recordings */
export const getStudentRecordings = async (): Promise<VoiceRecording[]> =>
  (await apiClient.get<{ data: { recordings: VoiceRecording[] } }>("/teacher/recordings")).data.data.recordings;

/** Endpoint: PUT /teacher/recordings/<recording_id>/review */
export const reviewRecording = async (recordingId: string, review: ReviewInput): Promise<VoiceRecording> =>
  (await apiClient.put<{ data: VoiceRecording }>(`/teacher/recordings/${recordingId}/review`, review)).data.data;
