import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { incidentsService } from '@/services';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Alert } from '@/components/ui/Alert';
import { Select } from '@/components/ui/Select';
import { Ticket, Mail, AlertTriangle } from 'lucide-react';

export function IncidentsCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // --- Local form state ---
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priorityId, setPriorityId] = useState('');
  const [error, setError] = useState('');

  // --- Fetch categories & priorities for dropdowns ---
  const { data: categories, isLoading: catsLoading } = useQuery({
    queryKey: ['incident-categories'],
    queryFn: () => incidentsService.listCategories(),
    enabled: !!user,
  });

  const { data: priorities, isLoading: priLoading } = useQuery({
    queryKey: ['incident-priorities'],
    queryFn: () => incidentsService.listPriorities(),
    enabled: !!user,
  });

  // --- Mutation: create ticket ---
  const mutation = useMutation({
    mutationFn: () =>
      incidentsService.create({
        title,
        description,
        categoryId: categoryId || undefined,
        priorityId: priorityId || undefined,
        source: 'portal',
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      navigate(`/incidents/${created.data?.id ?? created.id}`);
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to create ticket');
    },
  });

  const isLoading = mutation.isPending || catsLoading || priLoading;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!title.trim() || !description.trim()) {
      setError('Title and description are required');
      return;
    }
    mutation.mutate();
  };

  if (catsLoading || priLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">New Ticket</h1>
          <p className="text-sm text-gray-500">
            Report an IT issue or request
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate('/incidents')}>
          Back to queue
        </Button>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Ticket Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="title">Ticket Title</Label>
              <Input
                id="title"
                placeholder="e.g., Email not working since 9am"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <textarea
                id="description"
                rows={5}
                className="flex h-32 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Describe the issue in detail..."
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="categoryId">Category</Label>
                <Select
                  id="categoryId"
                  value={categoryId}
                  onValueChange={(value) => setCategoryId(value)}
                >
                  <option value="">Select a category</option>
                  {(categories as any[] ?? []).map((cat: any) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-gray-500">
                  Used for AI auto-categorization and routing.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="priorityId">Priority</Label>
                <Select
                  id="priorityId"
                  value={priorityId}
                  onValueChange={(value) => setPriorityId(value)}
                >
                  <option value="">Select a priority</option>
                  {(priorities as any[] ?? []).map((pri: any) => (
                    <option key={pri.id} value={pri.id}>
                      {pri.name}
                    </option>
                  ))}
                </Select>
                <p className="text-xs text-gray-500">
                  Determines SLA target and routing.
                </p>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="source">Source</Label>
              <Input
                id="source"
                type="text"
                disabled
                value="portal"
                readOnly
              />
              <p className="text-xs text-gray-500">
                This ticket was submitted via the portal
              </p>
            </div>
            <Button
              type="submit"
              className="w-full flex items-center justify-center"
              disabled={isLoading || mutation.isPending}
            >
              <Ticket className="mr-2 h-4 w-5" />
              {mutation.isPending ? 'Creating ticket...' : 'Create Ticket'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
