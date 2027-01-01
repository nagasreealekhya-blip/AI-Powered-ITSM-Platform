import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import type { Permission } from '@resolveiq/shared';
import { useAuth } from '@/store/auth';
import { Button } from './ui';

/** Route-level RBAC guard. The API remains the real enforcement boundary. */
export function RequirePerm({
  perm,
  anyPerm,
  children,
}: {
  perm?: Permission;
  anyPerm?: Permission[];
  children: ReactNode;
}) {
  const has = useAuth((s) => s.has);
  const allowed = perm ? has(perm) : anyPerm?.length ? anyPerm.some((p) => has(p)) : true;
  const navigate = useNavigate();

  if (!allowed) {
    return (
      <div className="card mx-auto mt-10 max-w-lg p-10 text-center">
        <ShieldAlert className="mx-auto mb-3 h-11 w-11 text-amber-500" />
        <h2 className="text-lg font-extrabold">You don’t have access to this area</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Your current role doesn’t include the permission required for this page. If you believe
          this is a mistake, contact a ResolveIQ administrator.
        </p>
        <Button className="mt-5" variant="outline" onClick={() => navigate('/')}>
          Back to dashboard
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}
