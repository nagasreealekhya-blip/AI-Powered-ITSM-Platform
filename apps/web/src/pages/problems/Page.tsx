/**
 * Problems Page — view and manage problem records (RCA, known errors).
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
import { Plus, Bug } from "lucide-react";

interface Problem {
  id: string;
  problemNumber: string;
  title: string;
  description: string;
  status: string;
  severity: string | null;
  rootCause: string | null;
  workaround: string | null;
  createdBy: { id: string; name: string };
  linkedIncidentCount: number;
  knownError: { id: string; errorSummary: string } | null;
  createdAt: string;
}

export function ProblemsPage() {
  const [problems, setProblems] = useState<Problem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user } = useAuth();

  const canManage =
    user?.roles?.includes("admin") ||
    user?.roles?.includes("manager") ||
    user?.roles?.includes("technician");

  useEffect(() => {
    api
      .get("/api/v1/problems")
      .then((res: any) => setProblems(res.data || res))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const STATUS_BADGE: Record<string, string> = {
    open: "outline",
    investigating: "secondary",
    known_error: "success",
    closed: "secondary",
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
          <h1 className="text-2xl font-bold">Problem Management</h1>
          <p className="text-sm text-gray-500">
            Root cause analysis and known error records
          </p>
        </div>
        {canManage && (
          <Button
            onClick={() => {
              // TODO: Navigate to create problem form
              alert("Create problem form — coming in next sprint");
            }}
          >
            <Plus className="mr-2 h-4 w-5" />
            New Problem
          </Button>
        )}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Problems</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Problem #</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Linked Incidents</TableHead>
                <TableHead>Known Error</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {problems.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-sm font-medium">
                    {p.problemNumber}
                  </TableCell>
                  <TableCell className="font-medium">{p.title}</TableCell>
                  <TableCell>
                    <Badge
                      variant={(STATUS_BADGE[p.status] as any) || "secondary"}
                    >
                      {p.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm">{p.severity || "—"}</span>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {p.linkedIncidentCount}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {p.knownError ? (
                      <Badge variant="success" className="text-xs">
                        Yes
                      </Badge>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" className="w-20">
                      View
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {problems.length === 0 && (
                <TableRow>
                  <TableCell className="text-center text-gray-500 py-4">
                    No problems found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <Bug className="h-5 w-5 text-blue-600 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-blue-900">
              What is Problem Management?
            </h3>
            <p className="text-sm text-blue-800 mt-1">
              Problems are root causes behind recurring incidents. Link
              incidents to problems, document root cause and workaround, and
              convert to known errors for faster resolution.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
