import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Alert";

export function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { user } = useAuth();

  useEffect(() => {
    api
      .get(`/api/v1/incidents/${id}`)
      .then((res: any) => setTicket(res.data.data))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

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
        <Button variant="outline" onClick={() => navigate("/incidents")}>
          Back to queue
        </Button>
      </div>
    );
  }

  const isRequester = user?.roles?.includes("requester");

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{ticket.ticketNumber}</h1>
          <p className="text-sm text-gray-500">{ticket.title}</p>
        </div>
        <div className="flex gap-2">
          {!isRequester && (
            <Button onClick={() => navigate(`/incidents/${id}/edit`)}>
              Edit
            </Button>
          )}
          <Button variant="outline" onClick={() => navigate("/incidents")}>
            Back
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-gray-500 uppercase">Status</p>
                <Badge
                  variant={ticket.status === "new" ? "outline" : "secondary"}
                >
                  {ticket.status}
                </Badge>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Priority</p>
                <Badge variant="outline">{ticket.priority?.name}</Badge>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Category</p>
                <span className="text-sm">
                  {ticket.category?.name || "Uncategorized"}
                </span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Source</p>
                <span className="text-sm">{ticket.source}</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Requester</p>
                <span className="text-sm">{ticket.requester?.name}</span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase">Assignee</p>
                <span className="text-sm">
                  {ticket.assignee?.name || "Unassigned"}
                </span>
              </div>
              <div className="col-span-2">
                <p className="text-xs text-gray-500 uppercase">Description</p>
                <p className="text-sm whitespace-pre-wrap">
                  {ticket.description}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>SLA Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">SLA Due</span>
                <span className="text-sm font-medium">
                  {new Date(ticket.slaDueAt).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">SLA Breached</span>
                <Badge variant={ticket.slaBreached ? "destructive" : "success"}>
                  {ticket.slaBreached ? "Yes" : "No"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-gray-600">AI Confidence</span>
                <span className="text-sm font-medium">
                  {Math.round(
                    (ticket.aiSuggestions?.confidence?.category || 0) * 100,
                  )}
                  %
                </span>
              </div>
              <div className="pt-2 border-t border-gray-100">
                <p className="text-xs text-gray-500 uppercase">
                  AI Suggestions
                </p>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Category:</span>
                    <span>{ticket.aiSuggestions?.categoryId || "N/A"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Priority:</span>
                    <span>{ticket.aiSuggestions?.priorityId || "N/A"}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Assignee:</span>
                    <span>{ticket.aiSuggestions?.assigneeId || "N/A"}</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
