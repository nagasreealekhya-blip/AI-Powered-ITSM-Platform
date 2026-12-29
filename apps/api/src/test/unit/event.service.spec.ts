/**
 * Event Service Unit Tests
 * Covers publish methods for RabbitMQ events with mocked amqplib.
 */
import { EventService } from '../../modules/events/event.service';
import * as amqplib from 'amqplib';

jest.mock('amqplib', () => ({
  connect: jest.fn(),
}));

describe('EventService', () => {
  let service: EventService;
  let mockChannel: any;
  let mockConnection: any;

  beforeEach(async () => {
    mockChannel = {
      assertQueue: jest.fn().mockResolvedValue({}),
      assertExchange: jest.fn().mockResolvedValue({}),
      bindQueue: jest.fn().mockResolvedValue({}),
      publish: jest.fn(),
      consume: jest.fn(),
      close: jest.fn().mockResolvedValue(undefined),
    };
    mockConnection = {
      createChannel: jest.fn().mockResolvedValue(mockChannel),
      close: jest.fn().mockResolvedValue(undefined),
    };
    (amqplib.connect as jest.Mock).mockResolvedValue(mockConnection);
    service = new EventService({ get: jest.fn() } as any);
    await service.onModuleInit();
  });

  describe('publishTicketCreated', () => {
    it('should publish ticket.created event', async () => {
      const event = {
        ticketId: 't1',
        ticketNumber: 'INC-1001',
        title: 'Test',
        description: 'desc',
        requesterId: 'u1',
        requesterEmail: 'u@acme.com',
        categoryId: null,
        priorityId: null,
        tenantId: 'tenant-id',
        slaDueAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        source: 'api',
      };
      await service.publishTicketCreated(event);
      expect(mockChannel.publish).toHaveBeenCalled();
    });

    it('should handle missing channel gracefully', async () => {
      (service as any).channel = null;
      await expect(service.publishTicketCreated({} as any)).resolves.toBeUndefined();
    });
  });

  describe('publishTicketUpdated', () => {
    it('should publish ticket.updated event', async () => {
      const event = {
        ticketId: 't1',
        ticketNumber: 'INC-1001',
        title: 'Test',
        status: 'resolved',
        assigneeId: 'u1',
        assigneeEmail: 'u@acme.com',
        changedBy: 'u2',
        changedByEmail: 'u2@acme.com',
        field: 'status',
        oldValue: 'assigned',
        newValue: 'resolved',
        tenantId: 'tenant-id',
        updatedAt: new Date().toISOString(),
      };
      await service.publishTicketUpdated(event);
      expect(mockChannel.publish).toHaveBeenCalled();
    });
  });

  describe('publishTicketAssigned', () => {
    it('should publish ticket.assigned event', async () => {
      await service.publishTicketAssigned('t1', 'u1', 'u@acme.com');
      expect(mockChannel.publish).toHaveBeenCalled();
    });
  });

  describe('publishSlaBreach', () => {
    it('should publish sla.breach event', async () => {
      const event = {
        ticketId: 't1',
        ticketNumber: 'INC-1001',
        title: 'Test',
        priority: 'P1',
        assigneeId: 'u1',
        assigneeEmail: 'u@acme.com',
        breachedAt: new Date().toISOString(),
        tenantId: 'tenant-id',
      };
      await service.publishSlaBreach(event);
      expect(mockChannel.publish).toHaveBeenCalled();
    });
  });

  describe('publishSlaAtRisk', () => {
    it('should publish sla.at_risk event', async () => {
      await service.publishSlaAtRisk('t1', 'INC-1001', 15);
      expect(mockChannel.publish).toHaveBeenCalled();
    });
  });

  describe('close', () => {
    it('should close channel and connection', async () => {
      (service as any).channel = mockChannel;
      (service as any).connection = mockConnection;
      await service.close();
      expect(mockChannel.close).toHaveBeenCalled();
      expect(mockConnection.close).toHaveBeenCalled();
    });
  });
});
