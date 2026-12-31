export interface AuthUser {
  id: string;
  sub?: string;
  email: string;
  role: string;
  tenantId: string;
  firstName?: string | null;
  lastName?: string | null;
}
