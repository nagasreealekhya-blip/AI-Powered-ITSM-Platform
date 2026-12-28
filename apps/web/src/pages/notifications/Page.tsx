import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { Badge } from '@/components/ui/Badge';
import { cn } from '@/lib/utils';
import { Bell, Mail, Clock, AlertTriangle } from 'lucide-react';

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { user } = useAuth();

  useEffect(() => {
    loadNotifications();
  }, []);

  const loadNotifications = () => {
    api
      .get('/api/v1/notifications')
      .then((res: any) => {
        setNotifications(res.data.data);
        setUnreadCount(res.data.meta?.total || 0);
      })
      .catch((err: any) => setError(err.message))
      .finally(() => setLoading(false));
  };

  const markAsRead = async (id: string) => {
    try {
      await api.post('/api/v1/notifications/mark-read', {
        notificationIds: [id],
      });
      loadNotifications();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/api/v1/notifications/mark-all-read', {});
      loadNotifications();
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
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-2">
          <Bell className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold">Notifications</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="px-2 py-1">
            {unreadCount} unread
          </Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
          >
            Mark all as read
          </Button>
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="space-y-3">
        {notifications.map((n) => (
          <Card
            key={n.id}
            className={cn(
              'cursor-pointer hover:bg-blue-50/50 transition-colors',
              !n.isRead && 'border-l-2 border-l-blue-500',
            )}
            onClick={() => markAsRead(n.id)}
          >
            <CardContent className="py-3">
              <div className="flex items-start gap-3">
                <div
                  className={cn(
                    'h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0',
                    n.type.includes('sla') || n.type.includes('breach')
                      ? 'bg-red-100 text-red-600'
                      : n.type.includes('approved') || n.type.includes('fulfilled')
                        ? 'bg-green-100 text-green-600'
                        : 'bg-blue-100 text-blue-600',
                  )}
                >
                  {n.type.includes('sla') ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : n.type.includes('comment') ? (
                    <Mail className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="font-medium text-sm">{n.title}</p>
                  <p className="text-sm text-gray-600">{n.message}</p>
                  <p className="text-xs text-gray-400 mt-1">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
                {!n.isRead && (
                  <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {notifications.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No notifications
          </div>
        )}
      </div>
    </div>
  );
}

