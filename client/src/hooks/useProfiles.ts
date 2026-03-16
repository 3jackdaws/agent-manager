import { useQuery } from "@tanstack/react-query";
import { fetchProfiles } from "../api/client.ts";

export function useProfiles() {
  return useQuery({ queryKey: ["profiles"], queryFn: fetchProfiles });
}
