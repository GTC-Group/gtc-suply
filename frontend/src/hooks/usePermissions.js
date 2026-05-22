import { useAuth } from '@/hooks/useAuth';

export function usePermissions() {
  const { user, hasPermission } = useAuth();

  const can = (permission) => hasPermission(permission);
  const isMaster = () => user?.role === 'MASTER';
  const isAdmin = () => user?.role === 'ADMIN' || user?.role === 'MASTER';

  return { can, isMaster, isAdmin };
}
