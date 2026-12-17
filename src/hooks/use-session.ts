import { useEffect, useState } from "react";
import {
  clearBackendToken,
  getBackendToken,
  getBackendUser,
  type BackendUser,
} from "@/lib/backend-api";

/** Loads the current MySQL-backed account from the API for this browser tab. */
export function useSession() {
  const [user, setUser] = useState<BackendUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const token = getBackendToken();

    if (!token) {
      setLoading(false);
      return () => {
        active = false;
      };
    }

    getBackendUser(token)
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch(() => {
        clearBackendToken();
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { user, loading };
}
