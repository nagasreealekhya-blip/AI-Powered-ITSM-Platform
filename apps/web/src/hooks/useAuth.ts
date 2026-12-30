/**
 * Authentication hook — re-exports the production implementation from lib/auth.
 * Kept for backward compatibility with imports from @/hooks/useAuth.
 */
export { useAuth, AuthProvider, type User } from "@/lib/auth";
