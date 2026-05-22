import { useAuth } from '@/hooks/useAuth';

/**
 * Renders children only if the user has the required permission.
 * Usage: <PermissionGate permission="estoque.produtos.criar"><button>Novo</button></PermissionGate>
 */
export default function PermissionGate({ permission, children, fallback = null }) {
  const { hasPermission } = useAuth();

  if (!hasPermission(permission)) return fallback;
  return <>{children}</>;
}
