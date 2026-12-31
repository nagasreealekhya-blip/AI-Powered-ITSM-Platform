import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import { env } from '../config/env';

/**
 * Socket.IO gateway. Clients connect to the default namespace and present a
 * JWT via `auth.token` (or `?token=`). Authenticated sockets join a private
 * per-user room plus a tenant room for broadcasts.
 */
@WebSocketGateway({
  cors: { origin: env.CORS_ORIGINS.length ? env.CORS_ORIGINS : true, credentials: true },
  transports: ['websocket', 'polling'],
})
export class NotificationsGateway implements OnGatewayConnection {
  private readonly logger = new Logger(NotificationsGateway.name);

  @WebSocketServer()
  server!: Server;

  constructor(private readonly jwt: JwtService) {}

  handleConnection(client: Socket): void {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ||
        (client.handshake.query?.token as string | undefined);
      if (!token) {
        client.disconnect();
        return;
      }
      const payload = this.jwt.verify(token, { secret: env.JWT_ACCESS_SECRET });
      client.data.userId = payload.sub;
      client.data.tenantId = payload.tenantId;
      client.join(`user:${payload.sub}`);
      if (payload.tenantId) client.join(`tenant:${payload.tenantId}`);
      this.logger.debug(`Socket connected for user ${payload.sub}`);
    } catch {
      client.disconnect();
    }
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToTenant(tenantId: string, event: string, payload: unknown): void {
    this.server?.to(`tenant:${tenantId}`).emit(event, payload);
  }
}
