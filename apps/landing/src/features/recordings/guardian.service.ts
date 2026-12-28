import type { RecordingConsent, ReviewInput, VoiceRecording } from "@mcc/features";
import { API_URL } from "@/src/config";

export interface GuardianRecordings {
  /** The child's first name only. */
  child_name: string;
  available: boolean;
  retention_days: number;
  consent: RecordingConsent;
  recordings: VoiceRecording[];
}

export class GuardianError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

/** Public: the token in the emailed link is the only credential. */
const call = async <T,>(path: string, method = "GET", body?: unknown): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/recordings/guardian/${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new GuardianError("We couldn't reach SmartLearnersHQ. Check your connection and try again.");
  }
  const answer = (await response.json().catch(() => null)) as
    | { data?: T; error?: { message?: string; code?: string }; message?: string }
    | null;
  if (!response.ok || !answer?.data) {
    throw new GuardianError(answer?.error?.message ?? answer?.message ?? "This link isn't valid.", answer?.error?.code);
  }
  return answer.data;
};

const at = (token: string) => encodeURIComponent(token);

export const getGuardianRecordings = (token: string) => call<GuardianRecordings>(at(token));
export const setGuardianConsent = (token: string, allowed: boolean) =>
  call<RecordingConsent>(`${at(token)}/consent`, "PUT", { allowed });
export const reviewAsGuardian = (token: string, recordingId: string, review: ReviewInput) =>
  call<VoiceRecording>(`${at(token)}/recordings/${encodeURIComponent(recordingId)}/review`, "PUT", review);
export const deleteAsGuardian = (token: string, recordingId: string) =>
  call<{ deleted: boolean }>(`${at(token)}/recordings/${encodeURIComponent(recordingId)}`, "DELETE");
export const sendNewLink = (token: string) => call<{ sent: boolean }>(`${at(token)}/new-link`, "POST");
