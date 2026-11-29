import { useCallback } from "react";
import { useNavigate } from "react-router";
import { authClient } from "../lib/authClient";

// If the API says the session expired, sign the user out
// and return them to the sign-in page.
export function useExpiredSession() {
  const navigate = useNavigate();

  return useCallback(async () => {
    await authClient.signOut();
    navigate("/sign-in", { replace: true });
  }, [navigate]);
}
