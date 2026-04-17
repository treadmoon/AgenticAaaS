import { ReactNode } from 'react';
import { useAuth, UserRole } from '../contexts/AuthContext';

interface PermissionGuardProps {
  permission?: string;
  permissions?: string[];
  role?: UserRole;
  roles?: UserRole[];
  requireAll?: boolean;
  children: ReactNode;
  fallback?: ReactNode;
}

export function PermissionGuard({
  permission,
  permissions = [],
  role,
  roles = [],
  requireAll = false,
  children,
  fallback = null,
}: PermissionGuardProps) {
  const { hasPermission, hasRole } = useAuth();

  const permissionsToCheck = permission ? [permission, ...permissions] : permissions;
  const rolesToCheck = role ? [role, ...roles] : roles;

  const hasPermissionResult =
    permissionsToCheck.length === 0 ||
    (requireAll
      ? permissionsToCheck.every((p) => hasPermission(p))
      : permissionsToCheck.some((p) => hasPermission(p)));

  const hasRoleResult =
    rolesToCheck.length === 0 || rolesToCheck.some((r) => hasRole(r));

  if (!hasPermissionResult || !hasRoleResult) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
