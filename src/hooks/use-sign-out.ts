import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

import {
  clearBackendToken,
  getBackendToken,
  logoutFromBackend,
} from "@/lib/backend-api";

/**
 * Signs out in the order that keeps protected state from leaking: stop
 * in-flight reads, drop cached data, clear the session, then replace the
 * protected page in history so Back cannot restore it.
 */
export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    const token = getBackendToken();
    try {
      if (token) await logoutFromBackend(token);
    } catch {
      // Clear the local session even if the API is unavailable or the token expired.
    } finally {
      clearBackendToken();
      navigate({ to: "/auth", replace: true });
    }
  };
}
