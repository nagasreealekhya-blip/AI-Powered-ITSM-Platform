/**
 * Notification Bell — real-time notification indicator with WebSocket connection.
 * Shows unread count and connects to the Notifications WebSocket gateway.
 */
import { useState, useEffect, useRef } from 'react';
import { Bell, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  channel: string;
  status: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell() {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!user) return;

    loadUnreadCount();
    connectWebSocket(user.id);

    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [user]);

  async function loadUnreadCount() {
    try {
      const res = await api.get<{ count: number }>(
        '/api/v1/notifications/unread-count'
      );
      setUnreadCount(res.data.count);
    } catch (err) {
      // Silent — count will update on next poll
    }
  }

  function connectWebSocket(userId: string) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/notifications?userId=${userId}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.event === 'notification') {
            setUnreadCount((prev) => prev + 1);
          }
        } catch (err) {
          // Ignore malformed messages
        }
      };

      ws.onclose = () => {
        setIsConnected(false);
        // Reconnect after 5 seconds
        setTimeout(() => connectWebSocket(userId), 5000);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch (err) {
      setIsConnected(false);
    }
  }

  return (
    <div className="relative">
      <button
        className="relative p-2 rounded-md text-gray-400 hover:text-gray-600 dark:text-gray-400 dark:hover:text-blue-400 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2"
        aria-label="Notifications"
        aria-expanded="false"
        title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {!isConnected && (
          <AlertCircle
            className="absolute top-0 right-0 h-3 w-3 text-red-500 dark:text-red-400"
            aria-hidden="true"
          />
        )}
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 h-5 w-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}