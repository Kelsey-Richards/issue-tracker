import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// The browser talks to Vite, which forwards API requests to our backend.
// Using the same address helps the browser keep its sign-in cookie.
export const authClient = createAuthClient({
  plugins: [adminClient()],
});
