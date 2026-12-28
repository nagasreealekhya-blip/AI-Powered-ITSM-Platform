import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Label } from '@/components/ui/Label';
import { Alert } from '@/components/ui/Alert';
import { Bell, Mail, User as UserIcon, ShieldAlert } from 'lucide-react';

export function SettingsPage() {
  const { user, logout } = useAuth();
  const [prefs, setPrefs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    api
      .get('/api/v1/notifications/preferences')
      .then((res: any) => setPrefs(res.data.data))
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const updatePref = async (type: string, field: string, value: boolean) => {
    try {
      await api.patch(`/api/v1/notifications/preferences/${type}`, {
        [field]: value,
      });
      setSuccess('Preferences updated');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Full Name</Label>
              <Input
                defaultValue={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`}
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input defaultValue={user?.email} disabled />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Input
                defaultValue={user?.roles?.join(', ')}
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label>Tenant</Label>
              <Input defaultValue={user?.tenantId} disabled />
            </div>
          </div>
          <Button variant="outline" onClick={logout} className="w-full">
            <UserIcon className="mr-2 h-4 w-5" />
            Sign out
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
        </CardHeader>
        <CardContent>
          {error && <Alert variant="error">{error}</Alert>}
          {success && <Alert variant="success">{success}</Alert>}
          <div className="space-y-4">
            {prefs.map((p) => (
              <Card key={p.type} className="border-t-0">
                <CardContent className="pt-4 pb-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{p.type.replace(/_/g, ' ')}</p>
                      <p className="text-xs text-gray-500">
                        Configure how you receive {p.type} notifications
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={p.emailEnabled}
                          onChange={() =>
                            updatePref(p.type, 'emailEnabled', !p.emailEnabled)
                          }
                        />
                        <Label>Email</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={p.inAppEnabled}
                          onChange={() =>
                            updatePref(p.type, 'inAppEnabled', !p.inAppEnabled)
                          }
                        />
                        <Label>In-app</Label>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={p.webhookEnabled}
                          onChange={() =>
                            updatePref(p.type, 'webhookEnabled', !p.webhookEnabled)
                          }
                        />
                        <Label>Webhook</Label>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
