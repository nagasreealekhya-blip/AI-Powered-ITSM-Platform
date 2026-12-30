/**
 * Admin — Roles & Permissions Management
 * View and manage system roles and their permissions.
 */
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Alert";
import { Plus, ShieldCheck } from "lucide-react";

interface Role {
  id: string;
  name: string;
  description: string;
  isSystem: boolean;
  isActive: boolean;
  permissionCount: number;
  createdAt: string;
}

interface Permission {
  id: string;
  resource: string;
  action: string;
  description: string;
}

const ALL_PERMISSIONS: Permission[] = [
  {
    id: "1",
    resource: "tickets",
    action: "create",
    description: "Create incident tickets",
  },
  { id: "2", resource: "tickets", action: "read", description: "View tickets" },
  {
    id: "3",
    resource: "tickets",
    action: "update",
    description: "Update ticket fields",
  },
  {
    id: "4",
    resource: "tickets",
    action: "delete",
    description: "Delete tickets",
  },
  {
    id: "5",
    resource: "tickets",
    action: "assign",
    description: "Assign tickets to agents",
  },
  {
    id: "6",
    resource: "users",
    action: "manage",
    description: "Create and manage users",
  },
  {
    id: "7",
    resource: "users",
    action: "read",
    description: "View user profiles",
  },
  {
    id: "8",
    resource: "roles",
    action: "manage",
    description: "Manage roles and permissions",
  },
  {
    id: "9",
    resource: "sla",
    action: "configure",
    description: "Configure SLA policies",
  },
  {
    id: "10",
    resource: "kb",
    action: "publish",
    description: "Publish knowledge base articles",
  },
  {
    id: "11",
    resource: "analytics",
    action: "read",
    description: "View analytics and reports",
  },
  {
    id: "12",
    resource: "analytics",
    action: "manage",
    description: "Manage analytics and reports",
  },
  {
    id: "13",
    resource: "audit",
    action: "read",
    description: "View audit logs",
  },
  {
    id: "14",
    resource: "problems",
    action: "create",
    description: "Create problem records",
  },
  {
    id: "15",
    resource: "problems",
    action: "read",
    description: "View problems",
  },
  {
    id: "16",
    resource: "problems",
    action: "update",
    description: "Update problem records",
  },
  {
    id: "17",
    resource: "changes",
    action: "create",
    description: "Create change requests",
  },
  {
    id: "18",
    resource: "changes",
    action: "read",
    description: "View changes",
  },
  {
    id: "19",
    resource: "changes",
    action: "update",
    description: "Update change requests",
  },
  {
    id: "20",
    resource: "changes",
    action: "approve",
    description: "Approve or reject changes",
  },
  {
    id: "21",
    resource: "catalog",
    action: "manage",
    description: "Manage service catalog",
  },
  {
    id: "22",
    resource: "catalog",
    action: "read",
    description: "View service catalog",
  },
  {
    id: "23",
    resource: "service_requests",
    action: "create",
    description: "Submit service requests",
  },
  {
    id: "24",
    resource: "service_requests",
    action: "read",
    description: "View service requests",
  },
  {
    id: "25",
    resource: "service_requests",
    action: "approve",
    description: "Approve or reject service requests",
  },
  {
    id: "26",
    resource: "service_requests",
    action: "fulfill",
    description: "Fulfill service requests",
  },
  {
    id: "27",
    resource: "kb",
    action: "manage",
    description: "Manage knowledge base",
  },
  {
    id: "28",
    resource: "notifications",
    action: "read",
    description: "View notifications",
  },
  {
    id: "29",
    resource: "notifications",
    action: "send",
    description: "Send notifications",
  },
  {
    id: "30",
    resource: "notifications",
    action: "manage",
    description: "Manage notification settings",
  },
];

export function AdminRolesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Role | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<Set<string>>(
    new Set(),
  );
  const { user } = useAuth();

  const isAdmin = user?.roles?.includes("admin");

  useEffect(() => {
    loadRoles();
  }, []);

  async function loadRoles() {
    try {
      // TODO: Call roles list endpoint
      // For now, simulate with default roles
      setRoles([
        {
          id: "1",
          name: "admin",
          description: "Full system access",
          isSystem: true,
          isActive: true,
          permissionCount: 30,
          createdAt: new Date().toISOString(),
        },
        {
          id: "2",
          name: "manager",
          description: "Service desk management",
          isSystem: true,
          isActive: true,
          permissionCount: 25,
          createdAt: new Date().toISOString(),
        },
        {
          id: "3",
          name: "technician",
          description: "Ticket resolution",
          isSystem: true,
          isActive: true,
          permissionCount: 15,
          createdAt: new Date().toISOString(),
        },
        {
          id: "4",
          name: "requester",
          description: "End user / ticket requester",
          isSystem: true,
          isActive: true,
          permissionCount: 5,
          createdAt: new Date().toISOString(),
        },
        {
          id: "5",
          name: "viewer",
          description: "Read-only access",
          isSystem: true,
          isActive: true,
          permissionCount: 8,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (err: any) {
      setError(err.message || "Failed to load roles");
    } finally {
      setLoading(false);
    }
  }

  const handleTogglePermission = (permissionId: string) => {
    const next = new Set(selectedPermissions);
    if (next.has(permissionId)) {
      next.delete(permissionId);
    } else {
      next.add(permissionId);
    }
    setSelectedPermissions(next);
  };

  const handleSaveRole = async () => {
    setError("");
    try {
      // TODO: Call role save endpoint
      setEditing(null);
      setSelectedPermissions(new Set());
      loadRoles();
    } catch (err: any) {
      setError(err.message || "Failed to save role");
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold">Access Denied</h2>
          <p className="text-gray-600 mt-2">Admin role required.</p>
        </div>
      </div>
    );
  }

  const filtered = roles.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.description.toLowerCase().includes(search.toLowerCase()),
  );

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Roles &amp; Permissions</h1>
          <p className="text-sm text-gray-500">
            Manage system roles and their permissions
          </p>
        </div>
        <Button
          onClick={() => {
            setEditing({
              id: "",
              name: "",
              description: "",
              isSystem: false,
              isActive: true,
              permissionCount: 0,
              createdAt: "",
            });
            setSelectedPermissions(new Set());
          }}
        >
          <Plus className="mr-2 h-4 w-5" />
          {editing ? "Cancel" : "New Role"}
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Role editor */}
      {editing && (
        <Card>
          <CardHeader>
            <CardTitle>
              {editing.id ? "Edit Role" : "Create New Role"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label
                className="text-sm font-medium text-gray-700"
                htmlFor="roleName"
              >
                Role Name
              </label>
              <input
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                defaultValue={editing.name}
              />
            </div>
            <div className="space-y-2">
              <label
                className="text-sm font-medium text-gray-700"
                htmlFor="roleDescription"
              >
                Description
              </label>
              <input
                className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                defaultValue={editing.description}
              />
            </div>
            <div className="space-y-2">
              <label
                className="text-sm font-medium text-gray-700"
                htmlFor="isSystemRole"
              >
                Is System Role
              </label>
              <select className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm">
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            </div>

            <div className="space-y-2">
              <label
                className="text-sm font-medium text-gray-700"
                htmlFor="permissions-group"
              >
                Permissions
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto p-2 bg-gray-50 rounded border">
                {ALL_PERMISSIONS.map((perm) => (
                  <label
                    key={perm.id}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedPermissions.has(perm.id)}
                      onChange={() => handleTogglePermission(perm.id)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span
                      className="truncate"
                      title={`${perm.resource}:${perm.action}`}
                    >
                      {perm.resource}:{perm.action}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button onClick={handleSaveRole} disabled={editing.id === ""}>
                {editing.id ? "Update Role" : "Create Role"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <div className="flex gap-2">
        <Input
          placeholder="Search roles..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64"
        />
      </div>

      {/* Roles table */}
      <Card>
        <CardHeader>
          <CardTitle>Roles ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-300">
                    Name
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-300">
                    Description
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-300">
                    Type
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-300">
                    Status
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-300">
                    Permissions
                  </th>
                  <th className="px-4 py-3 text-sm font-medium text-gray-600 dark:text-gray-300 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      No roles found
                    </td>
                  </tr>
                ) : (
                  filtered.map((role) => (
                    <tr
                      key={role.id}
                      className="border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50"
                    >
                      <td className="px-4 py-3 text-sm font-medium">
                        {role.name}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {role.description}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <Badge
                          variant={role.isSystem ? "secondary" : "outline"}
                          className="text-xs"
                        >
                          {role.isSystem ? "System" : "Custom"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <Badge
                          variant={role.isActive ? "success" : "destructive"}
                          className="text-xs"
                        >
                          {role.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <Badge variant="secondary" className="text-xs">
                          {role.permissionCount}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditing(role)}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Permissions reference */}
      <Card className="mt-4">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" /> Available Permissions
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-1">
            {ALL_PERMISSIONS.map((p) => (
              <Badge
                key={p.id}
                variant="outline"
                className="text-xs whitespace-nowrap"
              >
                {p.resource}:{p.action}
              </Badge>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Format: resource:action (e.g., tickets:create, sla:configure)
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
