import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';

export function CatalogPage() {
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const navigate = useNavigate();
  const { user } = useAuth();

  useEffect(() => {
    api
      .get('/api/v1/catalog/services')
      .then((res: any) => setServices(res.data.data))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = services.filter(
    (s) =>
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase()),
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
          <h1 className="text-2xl font-bold">Service Catalog</h1>
          <p className="text-sm text-gray-500">Browse and request IT services</p>
        </div>
        {!user?.roles?.includes('requester') && (
          <Button variant="outline" onClick={() => navigate('/admin/catalog')}>
            Manage Catalog
          </Button>
        )}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="space-y-4">
        <Input
          placeholder="Search services..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((service) => (
            <Card key={service.id} className="cursor-pointer hover:border-blue-300 transition-border">
              <CardContent className="pt-6 pb-4">
                <h3 className="font-semibold text-lg">{service.name}</h3>
                <p className="text-sm text-gray-600 mt-1">{service.description}</p>
                <div className="mt-4 flex items-center justify-between">
                  <Badge variant="outline" className="text-xs">
                    {service.category}
                  </Badge>
                  <span className="text-xs text-gray-500">{service.fulfillmentGroup}</span>
                </div>
              </CardContent>
              <CardFooter>
                <Button
                  onClick={() => requestService(service.id)}
                  className="w-full"
                  disabled={service.requiresApproval}
                >
                  Request {service.requiresApproval ? '(Approval Req.)' : ''}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );

  function requestService(serviceId: string) {
    const formData = prompt('Please enter any additional details for this request:');
    if (formData === null) return;
    api
      .post('/api/v1/catalog/requests', { serviceId, formData: { details: formData } })
      .then(() => {
        alert('Service request submitted successfully!');
        navigate('/catalog/requests');
      })
      .catch((err) => alert(err.message || 'Failed to submit request'));
  }

  import { Badge } from '@/components/ui/Badge';
}
