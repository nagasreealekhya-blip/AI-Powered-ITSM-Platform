import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Ticket, Plus, Clock, AlertTriangle } from 'lucide-react';

const PRIORITY_BADGE: Record<string, string> = {
  'P1 - Critical': 'destructive',
  'P2 - High': 'warning',
  'P3 - Medium': 'secondary',
  'P4 - Low': 'outline',
};

const STATUS_BADGE: Record<string, string> = {
  new: 'outline',
  assigned: 'secondary',
  in_progress: 'info',
  pending_user: 'warning',
  resolved: 'success',
  closed: 'secondary',
  reopened: 'destructive',
};

export function IncidentsListPage() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    api
      .get('/api/v1/incidents')
      .then((res: any) => setTickets(res.data.data))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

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
          <h1 className="text-2xl font-bold">Incident Queue</h1>
          <p className="text-sm text-gray-500">Manage and track all incident tickets</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => navigate('/incidents/new')}
            className="flex items-center"
          >
            <Plus className="mr-2 h-4 w-5" />
            New Ticket
          </Button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <Table aria-label="Tickets list">
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Ticket #</TableHead>
                <TableHead scope="col">Title</TableHead>
                <TableHead scope="col">Status</TableHead>
                <TableHead scope="col">Priority</TableHead>
                <TableHead scope="col">Assignee</TableHead>
                <TableHead scope="col">SLA</TableHead>
                <TableHead scope="col" className="text-right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tickets.map((ticket: any) => (
                <TableRow
                  key={ticket.id}
                  onClick={() => navigate(`/incidents/${ticket.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') navigate(`/incidents/${ticket.id}`);
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ticket ${ticket.ticketNumber}: ${ticket.title}`}
                  className="cursor-pointer hover:bg-muted/50"
                >
                  <TableCell className="font-mono text-sm font-medium">{ticket.ticketNumber}</TableCell>
                  <TableCell className="font-medium">{ticket.title}</TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE[ticket.status] || 'secondary'}>
                      {ticket.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={PRIORITY_BADGE[ticket.priority?.name] || 'outline'}>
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
                      <Badge variant="destructive" className="text-xs">Breached</Badge>
                    ) : (
                      <span className="text-xs text-gray-500">On track</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant="outline" asChild size="sm">
                      <button
                        onClick={(e) => { e.stopPropagation(); navigate(`/incidents/${ticket.id}`); }}
                        aria-label={`View details for ${ticket.ticketNumber}`}
                      >
                        View
                      </button>
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
              {tickets.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-gray-500 py-4">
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
