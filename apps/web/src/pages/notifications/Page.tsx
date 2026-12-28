/**
 * Notifications Page — view and manage user notifications.
 */
import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Bell, Clock, CheckCircle, Mail, ShieldAlert } from 'lucide-react';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  channel: string;
  status: string;
  isRead: boolean;
  createdAt: string;
  entityType: string | null;
  entityId: string | null;
}

const ICON_MAP: Record<string, typeof Bell> = {
  ticket_assigned: Ticket,
  ticket_status_changed: Clock,
  ticket_comment_added: Mail,
  ticket_sla_breach: AlertCircle,
  service_request_approved: CheckCircle,
  service_request_rejected: ShieldAlert,
  change_request_approved: CheckCircle,
  change_request_rejected: ShieldAlert,
  weekly_digest: Clock,
};

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/api/v1/notifications').then((res: any) => {
        const data = res.data || res;
        setNotifications(data.data || data);
      }),
      api.get('/api/v1/notifications/unread-count').then((res: any) => {
        setUnreadCount(res.data?.count ?? 0);
      }),
    ]).catch((err: any) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await api.post('/api/v1/notifications/mark-read', {
        notificationIds: [id],
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err: any) {
      setError(err.message || 'Failed to mark as read');
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.post('/api/v1/notifications/mark-all-read', {});
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err: any) {
      setError(err.message || 'Failed to mark all as read');
    }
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
          <h1 className="text-2xl font-bold">Notifications</h1>
          <p className="text-sm text-gray-500">
            Manage your notifications and preferences
          </p>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
            >
              <CheckCircle className="mr-2 h-4 w-5" />
              Mark all as read
            </Button>
          )}
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      <div className="text-sm text-gray-600 mb-2">
        {unreadCount} unread{unreadCount !== 1 ? 's' : ''}
      </div>

      <div className="space-y-2">
        {notifications.length === 0 ? (
          <div className="text-center py-8 text-gray-500">
            <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p>No notifications yet.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <Card
              key={n.id}
              className={cn(
                'border-l-4 transition-colors hover:bg-muted/50',
                n.isRead ? 'border-gray-200' : 'border-blue-500 bg-blue-50/50',
              )}
            >
              <CardContent className="py-3">
                <div className="flex items-start gap-3">
                  <div className="mt-1">
                    {(
                      ICON_MAP[n.type.toLowerCase()] ?? Bell
                    ) as unknown as React.ComponentType<{ className?: string }>}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium">{n.title}</h3>
                      {!n.isRead && (
                        <span className="h-2 w-2 rounded-full bg-blue-600" />
                      )}
                    </div>
                    <p className="text-sm text-gray-600">{n.message}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
                      <span>{n.channel}</span>
                      <span>•</span>
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                  </div>
                  <div className="flex-shrink-0">
                    {!n.isRead && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => markAsRead(n.id)}
                        className="text-gray-400 hover:text-blue-600"
                      >
                        Read
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

function cn(...classes: (string | boolean | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}