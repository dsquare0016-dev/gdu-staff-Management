import { useState, useEffect } from "react";
import { ROLES_LIST as SEED_ROLES, PERMISSIONS as SEED_PERMS, PERMISSION_MATRIX as SEED_MATRIX } from "@/lib/mock/seed";
import type { Role } from "@/lib/types";

export interface RoleDef {
  role: string;
  label: string;
  description: string;
}

export function useRolesAndPermissions() {
  const [roles, setRoles] = useState<RoleDef[]>(() => {
    try {
      const raw = localStorage.getItem("gdu:roles");
      if (raw) return JSON.parse(raw) as RoleDef[];
    } catch {}
    return SEED_ROLES;
  });

  const [permissions, setPermissions] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("gdu:permissions");
      if (raw) return JSON.parse(raw) as string[];
    } catch {}
    return [...SEED_PERMS];
  });

  const [matrix, setMatrix] = useState<Record<string, string[]>>(() => {
    try {
      const raw = localStorage.getItem("gdu:matrix");
      if (raw) return JSON.parse(raw) as Record<string, string[]>;
    } catch {}
    return SEED_MATRIX as Record<Role, string[]>;
  });

  const updateRoles = (newRoles: RoleDef[]) => {
    setRoles(newRoles);
    localStorage.setItem("gdu:roles", JSON.stringify(newRoles));
    window.dispatchEvent(new Event("gdu:roles_updated"));
  };

  const updatePermissions = (newPerms: string[]) => {
    setPermissions(newPerms);
    localStorage.setItem("gdu:permissions", JSON.stringify(newPerms));
    window.dispatchEvent(new Event("gdu:roles_updated"));
  };

  const updateMatrix = (newMatrix: Record<string, string[]>) => {
    setMatrix(newMatrix);
    localStorage.setItem("gdu:matrix", JSON.stringify(newMatrix));
    window.dispatchEvent(new Event("gdu:roles_updated"));
  };

  useEffect(() => {
    const handleUpdate = () => {
      try {
        const r = localStorage.getItem("gdu:roles");
        if (r) setRoles(JSON.parse(r) as RoleDef[]);
        const p = localStorage.getItem("gdu:permissions");
        if (p) setPermissions(JSON.parse(p) as string[]);
        const m = localStorage.getItem("gdu:matrix");
        if (m) setMatrix(JSON.parse(m) as Record<string, string[]>);
      } catch {}
    };
    window.addEventListener("gdu:roles_updated", handleUpdate);
    return () => window.removeEventListener("gdu:roles_updated", handleUpdate);
  }, []);

  return {
    roles,
    permissions,
    matrix,
    updateRoles,
    updatePermissions,
    updateMatrix,
  };
}
