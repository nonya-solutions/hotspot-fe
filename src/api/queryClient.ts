import { QueryClient } from "@tanstack/react-query"

// Created once at module level: building it inside a component would throw
// the whole cache away on every render. Shared with the auth store so the
// cache can be wiped when the signed-in account changes.
export const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
})
