// When VITE_API_URL is unset, talk to the API on the same host the UI was
// opened from (port 3000). The browser runs on the dev machine or on the
// same LAN, so this keeps working when the dev machine's IP changes - only
// routers need the LAN IP, and the API tracks that itself (devhost.go).
//
// Kept in its own module (no imports) so the auth store can use it
// without an import cycle through the API client.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL ||
  `${window.location.protocol}//${window.location.hostname}:3000/api/v1`
