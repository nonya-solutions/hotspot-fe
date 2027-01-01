import { QueryClient } from "@tanstack/react-query"

// Created once at module level: building it inside a component would throw
// the whole cache away on every render. Shared with the auth store so the
// cache can be wiped when the signed-in account changes.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      // Keep answers while the app is open: going back to a page shows them
      // at once, with a fresh copy fetched behind (see also api/kept.ts).
      gcTime: 24 * 60 * 60_000,
      // The API client (api/index.ts) already retries failed reads with
      // backoff; retrying here too would multiply the attempts.
      retry: false,
      // Refresh what's on screen as soon as the connection returns.
      refetchOnReconnect: true,
    },
  },
})
