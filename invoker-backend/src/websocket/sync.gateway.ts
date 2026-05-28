import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger, UseGuards } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedSocket extends Socket {
  user?: {
    userId: string;
    companyId: string;
    branchId?: string | null;
  };
}

/**
 * WebSocket Gateway for real-time bidirectional synchronization.
 * This is the foundation for Phase 5: WebSocket Real-Time Synchronization Engine.
 */
@WebSocketGateway({
  namespace: '/sync',
  cors: {
    origin: '*',
  },
  pingInterval: 30000,
  pingTimeout: 10000,
})
export class SyncGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(SyncGateway.name);
  private readonly clientRooms = new Map<string, string[]>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  afterInit(server: Server) {
    this.logger.log('🌐 WebSocket Sync Gateway initialized');
  }

  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token = client.handshake.auth.token as string;
      if (!token) {
        this.logger.warn(`Client ${client.id} connected without token`);
        client.disconnect();
        return;
      }

      const payload = this.jwtService.verify<{
        sub: string;
        companyId: string;
        branchId?: string | null;
      }>(token);

      // Validate tenant
      const company = await this.prisma.company.findUnique({
        where: { id: payload.companyId },
      });

      if (!company || !company.isActive) {
        this.logger.warn(`Client ${client.id} invalid company tenant`);
        client.disconnect();
        return;
      }

      client.user = {
        userId: payload.sub,
        companyId: payload.companyId,
        branchId: payload.branchId ?? null,
      };

      // Join tenant-specific room for broadcast isolation
      const companyRoom = `company:${payload.companyId}`;
      const branchRoom = payload.branchId ? `branch:${payload.branchId}` : null;

      await client.join(companyRoom);
      if (branchRoom) {
        await client.join(branchRoom);
      }

      this.clientRooms.set(client.id, [companyRoom, ...(branchRoom ? [branchRoom] : [])]);

      this.logger.log(`Client ${client.id} connected to ${companyRoom}`);

      // Notify client of successful connection
      client.emit('connection:established', {
        room: companyRoom,
        userId: payload.sub,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      this.logger.error(`WebSocket auth failed for ${client.id}:`, error);
      client.disconnect();
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    this.clientRooms.delete(client.id);
    this.logger.log(`Client ${client.id} disconnected`);
  }

  /**
   * Handle document creation events from clients.
   * Broadcasts to all users in the same company/branch.
   */
  @SubscribeMessage('document:create')
  handleDocumentCreate(client: AuthenticatedSocket, payload: any): void {
    if (!client.user) return;

    const room = `company:${client.user.companyId}`;
    this.server.to(room).emit('document:created', {
      ...payload,
      senderId: client.user.userId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle document update events.
   */
  @SubscribeMessage('document:update')
  handleDocumentUpdate(client: AuthenticatedSocket, payload: any): void {
    if (!client.user) return;

    const room = `company:${client.user.companyId}`;
    this.server.to(room).emit('document:updated', {
      ...payload,
      senderId: client.user.userId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle payment status change events.
   */
  @SubscribeMessage('payment:status')
  handlePaymentStatus(client: AuthenticatedSocket, payload: any): void {
    if (!client.user) return;

    const room = `company:${client.user.companyId}`;
    this.server.to(room).emit('payment:status_changed', {
      ...payload,
      senderId: client.user.userId,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Handle sync requests from clients reconnecting after offline period.
   */
  @SubscribeMessage('sync:request')
  async handleSyncRequest(client: AuthenticatedSocket, payload: { lastSyncAt: string }): Promise<void> {
    if (!client.user) return;

    const lastSyncAt = new Date(payload.lastSyncAt);

    // Fetch all changes since last sync for this tenant
    const [invoices, payments, reports, certificates] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          companyId: client.user.companyId,
          updatedAt: { gt: lastSyncAt },
        },
        take: 100,
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.payment.findMany({
        where: {
          companyId: client.user.companyId,
          updatedAt: { gt: lastSyncAt },
        },
        take: 100,
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.report.findMany({
        where: {
          companyId: client.user.companyId,
          updatedAt: { gt: lastSyncAt },
        },
        take: 100,
        orderBy: { updatedAt: 'asc' },
      }),
      this.prisma.certificate.findMany({
        where: {
          companyId: client.user.companyId,
          updatedAt: { gt: lastSyncAt },
        },
        take: 100,
        orderBy: { updatedAt: 'asc' },
      }),
    ]);

    client.emit('sync:response', {
      invoices,
      payments,
      reports,
      certificates,
      syncTimestamp: new Date().toISOString(),
    });
  }

  /**
   * Broadcast a system-wide notification to all connected clients in a company.
   */
  broadcastToCompany(companyId: string, event: string, payload: any): void {
    this.server.to(`company:${companyId}`).emit(event, payload);
  }

  /**
   * Broadcast to a specific branch within a company.
   */
  broadcastToBranch(branchId: string, event: string, payload: any): void {
    this.server.to(`branch:${branchId}`).emit(event, payload);
  }
}
