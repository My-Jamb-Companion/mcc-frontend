"use client";

import {useMutation, useQuery, useQueryClient} from "@tanstack/react-query";
import {
  chooseTeacher,
  getOwnTeacherProfile,
  getTeacherChoices,
  getTeacherDirectory,
  getTeacherProfile,
  removeTeacherChoice,
  updateOwnTeacherProfile,
  type OwnTeacherProfileUpdate,
  type TeacherDirectoryFilters,
} from "./teacherDirectory.service";

const KEY = ["teacher-directory"] as const;

export const useTeacherDirectory = (filters: TeacherDirectoryFilters) =>
  useQuery({queryKey: [...KEY, "list", filters], queryFn: () => getTeacherDirectory(filters)});

export const useTeacherProfile = (teacherId: string | null) =>
  useQuery({queryKey: [...KEY, "profile", teacherId], queryFn: () => getTeacherProfile(teacherId!), enabled: !!teacherId});

/** `enabled` false while a parent has not picked a child yet. */
export const useTeacherChoices = (studentId?: string, enabled = true) =>
  useQuery({queryKey: [...KEY, "choices", studentId ?? "me"], queryFn: () => getTeacherChoices(studentId), enabled});

export const useChooseTeacher = (studentId?: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (teacherId: string) => chooseTeacher(teacherId, studentId),
    onSuccess: (choices) => queryClient.setQueryData([...KEY, "choices", studentId ?? "me"], choices),
  });
};

export const useRemoveTeacherChoice = (studentId?: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (choiceId: string) => removeTeacherChoice(choiceId),
    onSuccess: (choices) => queryClient.setQueryData([...KEY, "choices", studentId ?? "me"], choices),
  });
};

export const useOwnTeacherProfile = () =>
  useQuery({queryKey: [...KEY, "own"], queryFn: getOwnTeacherProfile});

export const useUpdateOwnTeacherProfile = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: OwnTeacherProfileUpdate) => updateOwnTeacherProfile(update),
    onSuccess: (profile) => queryClient.setQueryData([...KEY, "own"], profile),
  });
};
