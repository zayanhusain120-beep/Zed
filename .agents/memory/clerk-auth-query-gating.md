---
name: Clerk auth query gating
description: API queries that require auth must be gated on useAuth().isSignedIn to prevent 401 retry loops
---

**Rule:** Any React Query hook that calls a protected API endpoint must be gated on `useAuth().isSignedIn === true` via the `enabled` option.

**Why:** If `useGetMe` (or any auth-required hook) fires while the user is signed out, the server returns 401. React Query retries by default, creating a retry loop that spins the loading state indefinitely and floods the server with failed requests.

**How to apply:**
```tsx
const { isSignedIn, isLoaded } = useAuth();
const { data: me } = useGetMe({
  query: { enabled: isLoaded && isSignedIn === true, queryKey: ['me'] }
});
// Also gate loading state on !isLoaded || (isSignedIn && meLoading)
// so signed-out users skip the loading spinner entirely
```
