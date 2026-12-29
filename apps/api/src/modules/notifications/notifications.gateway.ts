/**
 * Notifications Gateway — WebSocket for real-time notifications.
 * Pushes in-app notifications to connected clients instantly.
 */
import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
  cors: { origin: process.env.CORS_ORIGINS?.split(',') ?? 'http://localhost:5173' },
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(NotificationsGateway.name);

  // Track connected clients by userId
  private userSockets: Map<string, Set<string>> = new Map();

  afterInit() {
    this.logger.log('WebSocket notifications gateway initialized');
  }

  handleConnection(client: Socket) {
    const userId = client.handshake.query.userId as string;
    if (userId) {
      if (!this.userSockets.has(userId)) {
        this.userSockets.set(userId, new Set());
      }
      this.userSockets.get(userId)!.add(client.id);
      this.logger.log(`User ${userId} connected (socket: ${client.id})`);
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.handshake.query.userId as string;
    if (userId && this.userSockets.has(userId)) {
      this.userSockets.get(userId)!.delete(client.id);
      if (this.userSockets.get(userId)!.size === 0) {
        this.userSockets.delete(userId);
      }
      this.logger.log(`User ${userId} disconnected (socket: ${client.id})`);
    }
  }

  /**
   * Push a notification to a specific user.
   */
  pushToUser(userId: string, notification: any) {
    const sockets = this.userSockets.get(userId);
    if (sockets) {
      for (const socketId of sockets) {
        this.server.to(socketId).emit('notification', notification);
      }
      this.logger.log(`Pushed notification to user ${userId} (${sockets.size} sockets)`);
    }
  }

  /**
   * Push a notification to all users in a tenant.
   */
  pushToTenant(tenantId: string, notification: any) {
    this.server.emit('tenant-notification', { tenantId, ...notification });
    this.logger.log(`Pushed tenant notification to ${tenantId}`);
  }

  @SubscribeMessage('subscribe-user')
  handleSubscribeUser(client: Socket, userId: string) {
    if (!this.userSockets.has(userId)) {
      this.userSockets.set(userId, new Set());
    }
    this.userSockets.get(userId)!.add(client.id);
    return { event: 'subscribed', userId };
  }

  @SubscribeMessage('unsubscribe-user')
  handleUnsubscribeUser(client: Socket, userId: string) {
    const sockets = this.userSockets.get(userId);
    if (sockets) {
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.userSockets.delete(userId);
      }
    }
    return { event: 'unsubscribed', userId };
  }
}
