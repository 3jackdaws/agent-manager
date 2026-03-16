import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchProfiles,
  fetchProfile,
  createProfile,
  updateProfile,
  deleteProfile,
  updateProfileFile,
} from "../api/client.ts";
import type { CreateProfileRequest, UpdateProfileRequest } from "@claude-manager/shared";

export function useProfiles() {
  return useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
}

export function useProfile(dirName: string) {
  return useQuery({
    queryKey: ["profiles", dirName],
    queryFn: () => fetchProfile(dirName),
    enabled: !!dirName,
  });
}

export function useCreateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProfileRequest) => createProfile(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ dirName, data }: { dirName: string; data: UpdateProfileRequest }) =>
      updateProfile(dirName, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}

export function useDeleteProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dirName: string) => deleteProfile(dirName),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}

export function useUpdateProfileFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ dirName, fileName, content }: { dirName: string; fileName: string; content: string | null }) =>
      updateProfileFile(dirName, fileName, content),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}
