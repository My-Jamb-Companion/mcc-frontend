import {keepPreviousData, useQuery} from "@tanstack/react-query";
import {listAudio} from "../services/audio.service";

export const AUDIO_KEY = ["admin-audio"];
export const PAGE_SIZE = 50;

export const useAudioList = (search: string, page: number) =>
  useQuery({
    queryKey: [...AUDIO_KEY, search, page],
    queryFn: () => listAudio(search, PAGE_SIZE, page * PAGE_SIZE),
    placeholderData: keepPreviousData,
  });
