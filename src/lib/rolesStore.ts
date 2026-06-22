import {
  ROLES_LIST as SEED_ROLES,
  PERMISSIONS as SEED_PERMS,
  PERMISSION_MATRIX as SEED_MATRIX,
} from "@/lib/mock/seed";
import type { Role } from "@/lib/types";
import { useAppSettings } from "@/lib/store";

export interface RoleDef {
  role: string;
  label: string;
  description: string;
}

export function useRolesAndPermissions() {
  const [roles, updateRoles] = useAppSettings<RoleDef[]>("roles", SEED_ROLES);
  const [permissions, updatePermissions] = useAppSettings<string[]>("permissions", [...SEED_PERMS]);
  const [matrix, updateMatrix] = useAppSettings<Record<string, string[]>>(
    "matrix",
    SEED_MATRIX as Record<Role, string[]>,
  );

  return {
    roles,
    permissions,
    matrix,
    updateRoles,
    updatePermissions,
    updateMatrix,
  };
}
