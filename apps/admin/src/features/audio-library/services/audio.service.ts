import {apiClient} from "@mcc/api";

export interface ApiAudioFile {
  audio_id: string;
  file_name: string;
  url: string;
  content_type: string;
  size_bytes: number;
  updated_at: string;
  used_in: number;
}

export interface ApiAudioList {
  items: ApiAudioFile[];
  total: number;
  limit: number;
  offset: number;
}

export interface ApiUploadSlot {
  file_name: string;
  exists?: boolean;
  error?: string | null;
  signed_url?: string | null;
  object_key?: string | null;
  content_type?: string | null;
}

export interface ApiFileError {
  file_name: string;
  message: string;
}

export interface ApiAudioPlace {
  kind: string;
  title: string;
}

/** Endpoint: GET /admin/audio */
export const listAudio = async (search: string, limit: number, offset: number): Promise<ApiAudioList> =>
  (await apiClient.get<{data: ApiAudioList}>("/admin/audio", {params: {search, limit, offset}})).data.data;

/** Endpoint: POST /admin/audio/upload-urls (at most 100 files) */
export const requestUploadSlots = async (files: {file_name: string; size_bytes: number}[]): Promise<ApiUploadSlot[]> =>
  (await apiClient.post<{data: {items: ApiUploadSlot[]}}>("/admin/audio/upload-urls", {files})).data.data.items;

/** Sends one file straight to storage, with the Content-Type the address was signed for. */
export const putFile = async (url: string, file: Blob, contentType: string): Promise<void> => {
  const res = await fetch(url, {method: "PUT", body: file, headers: {"Content-Type": contentType}});
  if (!res.ok) throw new Error(`Upload failed (${res.status})`);
};

/** Endpoint: POST /admin/audio (at most 100 files) */
export const registerAudio = async (
  files: {file_name: string; object_key: string}[],
  replace: boolean,
): Promise<{items: ApiAudioFile[]; errors: ApiFileError[]}> =>
  (await apiClient.post<{data: {items: ApiAudioFile[]; errors: ApiFileError[]}}>("/admin/audio", {files, replace})).data.data;

/** Endpoint: GET /admin/audio/{id}/usage */
export const getAudioUsage = async (id: string): Promise<{used_in: number; places: ApiAudioPlace[]}> =>
  (await apiClient.get<{data: {used_in: number; places: ApiAudioPlace[]}}>(`/admin/audio/${id}/usage`)).data.data;

/** Endpoint: DELETE /admin/audio/{id} -- `force` deletes one that is in use. */
export const deleteAudio = async (id: string, force: boolean): Promise<void> => {
  await apiClient.delete(`/admin/audio/${id}`, {params: force ? {force: true} : undefined});
};

/** Endpoint: POST /admin/audio/lookup -- the recordings with these ids that still exist. */
export const lookupAudio = async (ids: string[]): Promise<ApiAudioFile[]> =>
  (await apiClient.post<{data: {items: ApiAudioFile[]}}>("/admin/audio/lookup", {ids})).data.data.items;
