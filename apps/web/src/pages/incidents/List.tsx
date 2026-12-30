import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { incidentsService } from "@/services";
import { useIncidentStore } from "@/store";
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
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Ticket, Clock, Search, Filter } from "lucide-react";

const PRIORITY_BADGE: Record<string, string> = {
  "P1 - Critical": "destructive",
  "P2 - High": "warning",
  "P3 - Medium": "secondary",
  "P4 - Low": "outline",
};

const STATUS_BADGE: Record<string, string> = {
  new: "outline",
  assigned: "secondary",
  in_progress: "info",
  pending_user: "warning",
  resolved: "success",
  closed: "secondary",
  reopened: "destructive",
};

export function IncidentsListPage() {
  const navigate = useNavigate();

  // --- Zustand store for UI/filter state ---
  const filter = useIncidentStore((s) => s.filter);
  const setFilter = useIncidentStore((s) => s.setFilter);
  const resetFilter = useIncidentStore((s) => s.resetFilter);
  const refreshing = useIncidentStore((s) => s.refreshing);
  const setRefreshing = useIncidentStore((s) => s.setRefreshing);

  // --- Local UI state ---
  const [error] = useState("");

  // --- TanStack Query: server state ---
  const {
    data: response,
    isLoading,
    isFetching,
    refetch,
  } = useQuery({
    queryKey: ["incidents", filter],
    queryFn: () =>
      incidentsService.list({
        page: filter.page,
        limit: filter.limit,
        status: filter.status,
        assigneeId: filter.assigneeId,
        categoryId: filter.categoryId,
        priorityId: filter.priorityId,
        search: filter.search,
        sortBy: filter.sortBy,
        sortOrder: filter.sortOrder,
      }),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const tickets = response?.data ?? [];
  const meta = response?.meta;

  const handleFilterChange = (key: string, value: string | undefined) => {
    setFilter({ [key]: value } as any);
    // Reset to page 1 when filtering
    setFilter({ page: 1 });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter({ page: 1 });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  };

  if (isLoading) {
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
          <h1 className="text-2xl font-bold">Incident Queue</h1>
          <p className="text-sm text-gray-500">
            Manage and track all incident tickets
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => navigate("/incidents/new")}
            className="flex items-center"
          >
            <Ticket className="mr-2 h-4 w-5" />
            New Ticket
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-4 w-4" /> Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          <form
            onSubmit={handleSearch}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
          >
            <div className="flex flex-col gap-1">
              <label
                className="text-xs font-medium text-gray-600"
                htmlFor="filter-search"
              >
                Search
              </label>
              <Input
                id="filter-search"
                value={filter.search ?? ""}
                onChange={(e) =>
                  handleFilterChange("search", e.target.value || undefined)
                }
                placeholder="Search tickets..."
              />
            </div>
            <div className="flex flex-col gap-1">
              <label
                className="text-xs font-medium text-gray-600"
                htmlFor="filter-status"
              >
                Status
              </label>
              <Select
                id="filter-status"
                value={filter.status ?? ""}
                onValueChange={(value) =>
                  handleFilterChange("status", value || undefined)
                }
              >
                <option value="">All statuses</option>
                <option value="new">New</option>
                <option value="assigned">Assigned</option>
                <option value="in_progress">In Progress</option>
                <option value="pending_user">Pending User</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label
                className="text-xs font-medium text-gray-600"
                htmlFor="filter-priority"
              >
                Priority
              </label>
              <Select
                id="filter-priority"
                value={filter.priorityId ?? ""}
                onValueChange={(value) =>
                  handleFilterChange("priorityId", value || undefined)
                }
              >
                <option value="">All priorities</option>
                <option value="P1 - Critical">P1 - Critical</option>
                <option value="P2 - High">P2 - High</option>
                <option value="P3 - Medium">P3 - Medium</option>
                <option value="P4 - Low">P4 - Low</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <label
                className="text-xs font-medium text-gray-600"
                htmlFor="filter-category"
              >
                Category
              </label>
              <Select
                id="filter-category"
                value={filter.categoryId ?? ""}
                onValueChange={(value) =>
                  handleFilterChange("categoryId", value || undefined)
                }
              >
                <option value="">All categories</option>
                <option value="Email/Exchange">Email / Exchange</option>
                <option value="Hardware">Hardware</option>
                <option value="Network">Network</option>
                <option value="Software">Software</option>
                <option value="Access/Permissions">Access / Permissions</option>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <Button type="submit" onClick={handleSearch} className="w-full">
                <Search className="mr-2 h-4 w-5" />
                Apply
              </Button>
              <Button
                variant="outline"
                onClick={resetFilter}
                className="w-full"
              >
                Reset
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {error && <Alert variant="error">{error}</Alert>}

      {/* Results count */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-500">
          {meta
            ? `${meta.total} ticket${meta.total !== 1 ? "s" : ""}`
            : "0 tickets"}
          {isFetching && (
            <span className="ml-2 text-xs text-gray-400">updating…</span>
          )}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isFetching}
          className="flex items-center gap-2"
        >
          <Clock
            className={`h-4 w-5 ${refreshing || isFetching ? "animate-spin" : ""}`}
          />
          Refresh
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <Table aria-label="Tickets list">
            <TableHeader>
              <TableRow>
                <TableHead>Ticket #</TableHead>
                <TableHead>Title</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Priority</TableHead>
                <TableHead>Assignee</TableHead>
                <TableHead>SLA</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((ticket: any) => (
                <TableRow
                  key={ticket.id}
                  onClick={() => navigate(`/incidents/${ticket.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") navigate(`/incidents/${ticket.id}`);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ticket ${ticket.ticketNumber}: ${ticket.title}`}
                  className="cursor-pointer hover:bg-muted/50"
                >
                  <TableCell className="font-mono text-sm font-medium">
                    {ticket.ticketNumber}
                  </TableCell>
                  <TableCell className="font-medium">{ticket.title}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        (STATUS_BADGE[ticket.status] as any) || "secondary"
                      }
                    >
                      {ticket.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        (PRIORITY_BADGE[ticket.priority?.name] as any) ||
                        "secondary"
                      }
                    >
                      {ticket.priority?.name}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {ticket.assignee?.name || (
                      <span className="text-gray-400 text-sm">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {ticket.slaBreached ? (
                      <Badge variant="destructive" className="text-xs">
                        Breached
                      </Badge>
                    ) : (
                      <span className="text-xs text-gray-500">On track</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/incidents/${ticket.id}`);
                      }}
                      aria-label={`View details for ${ticket.ticketNumber}`}
                    >
                      View
                    </button>
                  </TableCell>
                </TableRow>
              ))}
              {tickets.length === 0 && (
                <TableRow>
                  <TableCell className="text-center text-gray-500 py-4">
                    No tickets found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
