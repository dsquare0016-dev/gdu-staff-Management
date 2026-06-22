import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useRolesAndPermissions } from "@/lib/rolesStore";
import { useAuth } from "@/lib/auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Check, X, Shield, Plus, Pencil, Trash2, Lock, ShieldCheck, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/roles")({ component: RolesPage });

function RolesPage() {
  const { user } = useAuth();
  const { roles, permissions, matrix, updateRoles, updateMatrix } = useRolesAndPermissions();

  const isAuthorized = user?.role === "super_admin" || user?.role === "dg";

  // Form states
  const [isOpen, setIsOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [roleKey, setRoleKey] = useState("");
  const [roleLabel, setRoleLabel] = useState("");
  const [roleDescription, setRoleDescription] = useState("");

  // Search query for permission list
  const [searchQuery, setSearchQuery] = useState("");

  const handleOpenCreate = () => {
    setEditingRole(null);
    setRoleKey("");
    setRoleLabel("");
    setRoleDescription("");
    setIsOpen(true);
  };

  const handleOpenEdit = (r: any) => {
    setEditingRole(r);
    setRoleKey(r.role);
    setRoleLabel(r.label);
    setRoleDescription(r.description);
    setIsOpen(true);
  };

  const handleSaveRole = () => {
    if (!roleLabel || !roleKey) {
      toast.error("Role Name and Unique Key are required.");
      return;
    }

    const cleanKey = roleKey.trim().toLowerCase().replace(/\s+/g, "_");

    if (editingRole) {
      // Edit role display label/description
      const updatedRoles = roles.map((r) =>
        r.role === editingRole.role ? { ...r, label: roleLabel, description: roleDescription } : r,
      );
      updateRoles(updatedRoles);
      toast.success("Role updated successfully");
    } else {
      // Create new role
      if (roles.some((r) => r.role === cleanKey)) {
        toast.error("A role with this unique key already exists.");
        return;
      }

      const newRole = {
        role: cleanKey,
        label: roleLabel,
        description: roleDescription,
      };

      updateRoles([...roles, newRole]);

      // Initialize empty permissions array in matrix
      const nextMatrix = { ...matrix, [cleanKey]: [] };
      updateMatrix(nextMatrix);

      toast.success("New system role created!");
    }
    setIsOpen(false);
  };

  const handleDeleteRole = (keyToDelete: string) => {
    if (["super_admin", "admin", "staff", "dg"].includes(keyToDelete)) {
      toast.error("System default roles cannot be deleted.");
      return;
    }

    if (
      confirm(
        `Are you sure you want to delete the "${keyToDelete}" role? Users assigned to this role will lose their custom permissions.`,
      )
    ) {
      updateRoles(roles.filter((r) => r.role !== keyToDelete));

      const nextMatrix = { ...matrix };
      delete nextMatrix[keyToDelete];
      updateMatrix(nextMatrix);

      toast.success("Role removed successfully");
    }
  };

  const handleTogglePermission = (roleName: string, permissionKey: string) => {
    if (!isAuthorized) {
      toast.error("Unauthorized: Only Super Admin and DG can modify matrix permissions.");
      return;
    }

    const currentRolePerms = matrix[roleName] || [];
    let nextRolePerms: string[];

    if (currentRolePerms.includes(permissionKey)) {
      nextRolePerms = currentRolePerms.filter((p) => p !== permissionKey);
    } else {
      nextRolePerms = [...currentRolePerms, permissionKey];
    }

    const nextMatrix = {
      ...matrix,
      [roleName]: nextRolePerms,
    };

    updateMatrix(nextMatrix);
    toast.success(`Updated permissions for ${roleName}`);
  };

  const filteredPermissions = permissions.filter((p) =>
    p.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  return (
    <AppShell title="Roles & System Permissions">
      <div className="flex justify-between items-center gap-4 mb-6">
        <p className="text-sm text-muted-foreground">
          Define access scopes, create custom staffing tiers, and map security permissions
          interactively across the portal matrix.
        </p>
        {isAuthorized && (
          <Button
            onClick={handleOpenCreate}
            className="bg-navy text-navy-foreground hover:bg-navy/90"
          >
            <Plus className="size-4 mr-2" /> Create Role
          </Button>
        )}
      </div>

      {!isAuthorized && (
        <Card className="p-3 mb-6 border-slate-200 bg-slate-50 dark:bg-slate-900/50 text-muted-foreground text-xs flex items-center gap-2">
          <Lock className="size-4 shrink-0 text-slate-400" /> Permissions editing is locked. Only
          the Super Admin and Director General can reassign permissions.
        </Card>
      )}

      {/* Role list cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {roles.map((r) => {
          const permCount = (matrix[r.role] || []).length;
          return (
            <Card
              key={r.role}
              className="p-4 hover:shadow-sm transition flex flex-col justify-between border relative group"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="size-9 rounded-lg gradient-gold flex items-center justify-center text-navy">
                      <Shield className="size-4 text-white" />
                    </div>
                    <div>
                      <div className="font-semibold text-sm text-foreground">{r.label}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">{r.role}</div>
                    </div>
                  </div>
                  {isAuthorized && !["super_admin", "admin", "staff", "dg"].includes(r.role) && (
                    <div className="flex opacity-0 group-hover:opacity-100 transition-opacity gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => handleOpenEdit(r)}
                      >
                        <Pencil className="size-3 text-muted-foreground hover:text-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-rose-500 hover:text-rose-600"
                        onClick={() => handleDeleteRole(r.role)}
                      >
                        <Trash2 className="size-3" />
                      </Button>
                    </div>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-3 leading-relaxed">
                  {r.description}
                </p>
              </div>
              <div className="mt-4 pt-3 border-t text-[11px] text-muted-foreground flex justify-between items-center">
                <span>Active Scope</span>
                <span className="font-bold text-navy">{permCount} permissions</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Permission Matrix */}
      <Card className="overflow-hidden border shadow-sm">
        <div className="p-4 border-b flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-muted/20">
          <div>
            <h3 className="font-semibold text-foreground">Permissions Map</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enable and disable individual system-wide action scopes dynamically
            </p>
          </div>
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search permission labels..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-background"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 border-b">
              <tr>
                <th className="text-left p-4 text-xs font-bold uppercase text-muted-foreground">
                  Permission Module Key
                </th>
                {roles.map((r) => (
                  <th
                    key={r.role}
                    className="p-3 text-center text-xs font-semibold text-muted-foreground min-w-[100px]"
                  >
                    <div className="truncate max-w-[120px] mx-auto">{r.label}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredPermissions.length === 0 ? (
                <tr>
                  <td colSpan={roles.length + 1} className="text-center p-8 text-muted-foreground">
                    No permissions found matching search.
                  </td>
                </tr>
              ) : (
                filteredPermissions.map((p) => (
                  <tr key={p} className="border-b hover:bg-muted/10 transition-colors">
                    <td className="p-4 font-mono text-xs text-foreground font-semibold">{p}</td>
                    {roles.map((r) => {
                      const isChecked = (matrix[r.role] || []).includes(p);
                      const isCellDisabled = !isAuthorized || r.role === "super_admin";

                      return (
                        <td key={r.role} className="p-3 text-center">
                          {r.role === "super_admin" ? (
                            <Check className="size-4 mx-auto text-emerald-600 font-bold" />
                          ) : (
                            <Checkbox
                              checked={isChecked}
                              disabled={isCellDisabled}
                              onCheckedChange={() => handleTogglePermission(r.role, p)}
                              className="mx-auto"
                            />
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Role Creation / Editing Modal */}
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingRole ? "Modify Role Details" : "Create New System Role"}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 my-2">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Role Display Name
              </label>
              <Input
                value={roleLabel}
                onChange={(e) => setRoleLabel(e.target.value)}
                placeholder="e.g. Media Officer"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Unique Key Identifier
              </label>
              <Input
                value={roleKey}
                onChange={(e) => setRoleKey(e.target.value)}
                placeholder="e.g. media_officer"
                disabled={!!editingRole}
              />
              {!editingRole && (
                <p className="text-[10px] text-muted-foreground mt-1">
                  Use lowercase letters and underscores. This key cannot be changed after creation.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Description
              </label>
              <Input
                value={roleDescription}
                onChange={(e) => setRoleDescription(e.target.value)}
                placeholder="Outline what users of this role can perform..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveRole}
              className="bg-navy text-navy-foreground hover:bg-navy/90"
            >
              Save Role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
