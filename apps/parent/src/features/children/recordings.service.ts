import { apiClient } from "@mcc/api";
import type { RecordingConsent, ReviewInput, VoiceRecording } from "@mcc/features";

export interface ChildRecordingsData {
  available: boolean;
  retention_days: number;
  consent: RecordingConsent;
  recordings: VoiceRecording[];
}

/** Endpoint: GET /parent/children/<child_id>/recordings */
export const getChildRecordings = async (childId: string): Promise<ChildRecordingsData> =>
  (await apiClient.get<{ data: ChildRecordingsData }>(`/parent/children/${childId}/recordings`)).data.data;

/** Endpoint: PUT /parent/children/<child_id>/recording-consent */
export const setRecordingConsent = async (childId: string, allowed: boolean): Promise<RecordingConsent> =>
  (await apiClient.put<{ data: RecordingConsent }>(`/parent/children/${childId}/recording-consent`, { allowed })).data.data;

/** Endpoint: PUT /parent/children/<child_id>/recordings/<recording_id>/review */
export const reviewChildRecording = async (childId: string, recordingId: string, review: ReviewInput): Promise<VoiceRecording> =>
  (await apiClient.put<{ data: VoiceRecording }>(`/parent/children/${childId}/recordings/${recordingId}/review`, review)).data.data;

/** Endpoint: DELETE /parent/children/<child_id>/recordings/<recording_id> */
export const deleteChildRecording = async (childId: string, recordingId: string): Promise<void> => {
  await apiClient.delete(`/parent/children/${childId}/recordings/${recordingId}`);
};
