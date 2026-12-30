/**
 * Changes Page — view change requests and approval workflow.
 */
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";
import { Plus, CheckCircle, ShieldAlert } from "lucide-react";

interface ChangeRequest {
  id: string;
  changeNumber: string;
  title: string;
  description: string;
  type: string;
  risk: string;
  impact: string;
  status: string;
  requestedBy: { id: string; name: string };
  changeManager: { id: string; name: string } | null;
  cabApproved: boolean;
  plannedStart: string;
  plannedEnd: string;
  createdAt: string;
}

export function ChangesPage() {
  const [changes, setChanges] = useState<ChangeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user } = useAuth();

  const canManage =
    user?.roles?.includes("admin") ||
    user?.roles?.includes("manager") ||
    user?.roles?.includes("technician");

  useEffect(() => {
    api
      .get("/api/v1/changes")
      .then((res: any) => setChanges(res.data || res))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const STATUS_BADGE: Record<string, string> = {
    draft: "outline",
    submitted: "secondary",
    approved: "success",
    rejected: "destructive",
    implemented: "info",
    closed: "secondary",
    failed: "destructive",
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4">
        <Alert variant="error">{error}</Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Change Management</h1>
          <p className="text-sm text-gray-500">
            Change requests, approvals, and CAB workflow
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              alert("Create change request form — coming in next sprint");
            }}
          >
            <Plus className="mr-2 h-4 w-5" />
            New Change
          </Button>
        )}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Change Requests</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Change #</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>CAB Approved</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {changes.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-sm font-medium">
                    {c.changeNumber}
                  </TableCell>
                  <TableCell className="font-medium">{c.title}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {c.type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        c.risk === "critical"
                          ? "destructive"
                          : c.risk === "high"
                            ? "warning"
                            : "secondary"
                      }
                      className="text-xs"
                    >
                      {c.risk}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={(STATUS_BADGE[c.status] as any) || "secondary"}
                    >
                      {c.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {c.cabApproved ? (
                      <CheckCircle className="h-4 w-4 text-green-600" />
                    ) : (
                      <span className="text-xs text-gray-400">Pending</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" className="w-20">
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {changes.length === 0 && (
                <TableRow>
                  <TableCell className="text-center text-gray-500 py-4">
                    No change requests found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-amber-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-amber-900">
              Change Advisory Board (CAB)
            </h3>
            <p className="text-sm text-amber-800 mt-1">
              Changes go through an approval workflow: draft → submitted →
              approved → implemented → closed. Approvers can approve or reject
              submitted changes.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
