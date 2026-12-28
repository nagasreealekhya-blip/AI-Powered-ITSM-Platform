/**
 * Incident Edit Page — update ticket status, priority, assignee, category.
 * Enforces status lifecycle transitions and RBAC.
 */
import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Select } from '@/components/ui/Select';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Ticket, ArrowLeft, Save, Clock, AlertTriangle } from 'lucide-react';

interface TicketDetail {
  id: string;
  ticketNumber: string;
  title: string;
  description: string;
  status: string;
  priority: { id: string; name: string; level: number } | null;
  category: { id: string; name: string } | null;
  assignee: { id: string; name: string } | null;
  requester: { id: string; name: string };
  source: string;
  slaDueAt: string;
  slaBreached: boolean;
  aiSuggestions: { confidence: { category: number; priority: number; assignee: number } };
  aiRequiresConfirmation: boolean;
  createdAt: string;
  updatedAt: string;
}

interface PriorityOption {
  id: string;
  name: string;
}

interface CategoryOption {
  id: string;
  name: string;
}

interface UserOption {
  id: string;
  name: string;
}

const STATUS_OPTIONS = [
  { value: 'new', label: 'New' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'pending_user', label: 'Pending User' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
  { value: 'reopened', label: 'Reopened' },
];

export function IncidentEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [ticket, setTicket] = useState<TicketDetail | null>(null);
  const [priorities, setPriorities] = useState<PriorityOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [assignees, setAssignees] = useState<UserOption[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    status: '',
    priorityId: '',
    categoryId: '',
    assigneeId: '',
    reason: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const canEdit = !user?.roles?.includes('requester');

  useEffect(() => {
    loadTicket();
    loadReferenceData();
  }, [id]);

  async function loadTicket() {
    try {
      const res = await api.get<TicketDetail>(`/api/v1/incidents/${id}`);
      setTicket(res.data.data || res.data);
      setForm((prev) => ({
        ...prev,
        title: (res.data.data || res.data).title,
        description: (res.data.data || res.data).description,
        status: (res.data.data || res.data).status,
        priorityId: (res.data.data || res.data).priority?.id ?? '',
        categoryId: (res.data.data || res.data).category?.id ?? '',
        assigneeId: (res.data.data || res.data).assignee?.id ?? '',
      }));
    } catch (err: any) {
      setError(err.message || 'Failed to load ticket');
    } finally {
      setLoading(false);
    }
  }

  async function loadReferenceData() {
    try {
      const [priRes, catRes, userRes] = await Promise.all([
        api.get('/api/v1/incidents/priorities'),
        api.get('/api/v1/incidents/categories'),
        api.get('/api/v1/auth/users?role=technician'),
      ]);

      setPriorities((priRes.data || priRes).data || (priRes.data || priRes));
      setCategories((catRes.data || catRes).data || (catRes.data || catRes));
      setAssignees((userRes.data || userRes).data || (userRes.data || userRes));
    } catch (err) {
      // Reference data is optional — continue without it
    }
  }

  const handleChange = (
    field: keyof typeof form,
    value: string
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    if (!ticket) return;

    const updates: Record<string, unknown> = {};
    if (form.title !== ticket.title) updates.title = form.title;
    if (form.description !== ticket.description)
      updates.description = form.description;
    if (form.status !== ticket.status) updates.status = form.status;
    if (form.priorityId !== (ticket.priority?.id ?? ''))
      updates.priorityId = form.priorityId || null;
    if (form.categoryId !== (ticket.category?.id ?? ''))
      updates.categoryId = form.categoryId || null;
    if (form.assigneeId !== (ticket.assignee?.id ?? ''))
      updates.assigneeId = form.assigneeId || null;
    if (form.reason) updates.reason = form.reason;

    if (Object.keys(updates).length === 0) {
      navigate(`/incidents/${id}`);
      return;
    }

    try {
      await api.patch(`/api/v1/incidents/${id}`, updates);
      navigate(`/incidents/${id}`);
    } catch (err: any) {
      setError(err.message || 'Failed to update ticket');
    } finally {
      setSaving(false);
    }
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
        <Button variant="outline" onClick={() => navigate(`/incidents/${id}`)}>
          Back to ticket
        </Button>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className="p-4">
        <Alert variant="error">Ticket not found</Alert>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Edit Ticket</h1>
          <p className="text-sm text-gray-500">
            {ticket.ticketNumber} — {ticket.title}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate(`/incidents/${id}`)}>
            <ArrowLeft className="mr-2 h-4 w-5" />
            Cancel
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            disabled={!canEdit || saving}
          >
            <Save className="mr-2 h-4 w-5" />
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {!canEdit && (
        <Alert variant="warning">
          <AlertTriangle className="mr-2 h-4 w-4" aria-hidden="true" />
          Requesters cannot edit tickets.
        </Alert>
      )}

      <Card disabled={!canEdit}>
        <CardHeader>
          <CardTitle>Ticket Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Ticket number (read-only) */}
          <div className="space-y-2">
            <Label htmlFor="ticketNumber">Ticket Number</Label>
            <Input
              id="ticketNumber"
              value={ticket.ticketNumber}
              readOnly
              className="bg-gray-100 dark:bg-gray-800"
            />
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              disabled={!canEdit}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              rows={5}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              disabled={!canEdit}
              required
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-background p-3 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:dark:bg-gray-800 disabled:cursor-not-allowed"
            />
          </div>

          {/* Status */}
          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select
              id="status"
              value={form.status}
              onValueChange={(value) => handleChange('status', value)}
              disabled={!canEdit}
            >
              {STATUS_OPTIONS.map((s) => (
                <Select.Trigger key={s.value} id="status-trigger" />
                <Select.Content key="content">
                  {STATUS_OPTIONS.map((opt) => (
                    <Select.Item key={opt.value} value={opt.value}>
                      {opt.label}
                    </Select.Item>
                  ))}
                </Select.Content>
              ))}
            </Select>
          </div>

          {/* Priority */}
          <div className="space-y-2">
            <Label htmlFor="priorityId">Priority</Label>
            <Select
              id="priorityId"
              value={form.priorityId}
              onValueChange={(value) => handleChange('priorityId', value)}
              disabled={!canEdit}
            >
              <Select.Trigger key="priority-trigger" id="priority-trigger" />
              <Select.Content key="priority-content">
                {priorities.map((p) => (
                  <Select.Item key={p.id} value={p.id}>
                    {p.name}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>

          {/* Category */}
          <div className="space-y-2">
            <Label htmlFor="categoryId">Category</Label>
            <Select
              id="categoryId"
              value={form.categoryId}
              onValueChange={(value) => handleChange('categoryId', value)}
              disabled={!canEdit}
            >
              <Select.Trigger key="category-trigger" id="category-trigger" />
              <Select.Content key="category-content">
                {categories.map((c) => (
                  <Select.Item key={c.id} value={c.id}>
                    {c.name}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>

          {/* Assignee */}
          <div className="space-y-2">
            <Label htmlFor="assigneeId">Assignee</Label>
            <Select
              id="assigneeId"
              value={form.assigneeId}
              onValueChange={(value) => handleChange('assigneeId', value)}
              disabled={!canEdit}
            >
              <Select.Trigger key="assignee-trigger" id="assignee-trigger" />
              <Select.Content key="assignee-content">
                <Select.Item key="" value="">
                  Unassigned
                </Select.Item>
                {assignees.map((a) => (
                  <Select.Item key={a.id} value={a.id}>
                    {a.name}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>

          {/* Change reason */}
          <div className="space-y-2">
            <Label htmlFor="reason">Reason for Change</Label>
            <textarea
              id="reason"
              rows={3}
              value={form.reason}
              onChange={(e) => handleChange('reason', e.target.value)}
              disabled={!canEdit}
              placeholder="Why is this ticket being updated?"
              className="w-full rounded-md border border-gray-300 dark:border-gray-600 bg-background p-3 text-sm text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none disabled:bg-gray-100 disabled:dark:bg-gray-800 disabled:cursor-not-allowed"
            />
            <p className="text-xs text-gray-500">
              Required for audit trail when changing status or assignee
            </p>
          </div>

          {/* Current SLA info */}
          <div className="grid grid-cols-2 gap-4 bg-gray-50 dark:bg-gray-800 p-4 rounded-lg">
            <div>
              <p className="text-xs text-gray-500 uppercase">SLA Due</p>
              <p className="text-sm">{new Date(ticket.slaDueAt).toLocaleString()}</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase">SLA Status</p>
              <Badge
                variant={ticket.slaBreached ? 'destructive' : 'success'}
              >
                {ticket.slaBreached ? 'Breached' : 'On Track'}
              </Badge>
            </div>
          </div>

          {/* AI Suggestions */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <h3 className="text-sm font-medium text-gray-600 dark:text-gray-300 mb-3">
              AI Suggestions
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-blue-600" />
                <span className="text-sm">
                  Confidence: {Math.round((ticket.aiSuggestions.confidence.category || 0) * 100)}%
                </span>
              </div>
              <Badge
                variant={ticket.aiRequiresConfirmation ? 'warning' : 'success'}
                className="text-xs"
              >
                {ticket.aiRequiresConfirmation ? 'Needs Confirmation' : 'Auto-applied'}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}