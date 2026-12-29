/**
 * Incidents Controller Unit Tests
 */
import { IncidentsController } from '../../modules/incidents/incidents.controller';
import { IncidentsService } from '../../modules/incidents/incidents.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('IncidentsController', () => {
  let controller: IncidentsController;
  let mockService: any;

  const mockUser: User = {
    id: 'user-id',
    email: 'user@acme.com',
    tenantId: 'tenant-id',
    fullName: 'Test User',
    passwordHash: '',
    isActive: true,
    mfaEnabled: false,
    failedLoginAttempts: 0,
    lockedUntil: null,
    roles: [{ name: 'requester', key: 'requester' }],
  } as any;

  beforeEach(() => {
    mockService = {
      create: jest.fn().mockResolvedValue({ id: 'i1', ticketNumber: 'INC-1001' }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      findOne: jest.fn().mockResolvedValue({ id: 'i1', ticketNumber: 'INC-1001' }),
      update: jest.fn().mockResolvedValue({ id: 'i1', ticketNumber: 'INC-1001' }),
      getCategories: jest.fn().mockResolvedValue([]),
      getPriorities: jest.fn().mockResolvedValue([]),
      addComment: jest.fn().mockResolvedValue({ id: 'c1' }),
      uploadAttachment: jest.fn().mockResolvedValue({ id: 'a1' }),
    };
    controller = new IncidentsController(mockService);
  });

  describe('create', () => {
    it('should create a ticket', async () => {
      const dto = { title: 'Test', categoryId: 'c1', priorityId: 'p1', description: 'desc' };
      const result = await controller.create(dto, mockUser);
      expect(mockService.create).toHaveBeenCalledWith(dto, mockUser);
      expect(result.ticketNumber).toBe('INC-1001');
    });
  });

  describe('list', () => {
    it('should list tickets', async () => {
      const result = await controller.list({} as any, mockUser);
      expect(mockService.list).toHaveBeenCalledWith({}, mockUser);
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('findOne', () => {
    it('should get ticket by ID', async () => {
      const result = await controller.findOne('i1', mockUser);
      expect(mockService.findOne).toHaveBeenCalledWith('i1', mockUser);
      expect(result.ticketNumber).toBe('INC-1001');
    });
  });

  describe('update', () => {
    it('should update ticket', async () => {
      const dto = { status: 'resolved' as any };
      const result = await controller.update('i1', dto, mockUser);
      expect(mockService.update).toHaveBeenCalledWith('i1', dto, mockUser);
      expect(result.ticketNumber).toBe('INC-1001');
    });
  });

  describe('listCategories', () => {
    it('should list categories', async () => {
      const result = await controller.listCategories(mockUser);
      expect(mockService.getCategories).toHaveBeenCalledWith('tenant-id');
      expect(result).toEqual([]);
    });
  });

  describe('listPriorities', () => {
    it('should list priorities', async () => {
      const result = await controller.listPriorities(mockUser);
      expect(mockService.getPriorities).toHaveBeenCalledWith('tenant-id');
      expect(result).toEqual([]);
    });
  });

  describe('addComment', () => {
    it('should add comment', async () => {
      const dto = { body: 'Test comment', isInternal: false } as any;
      const result = await controller.addComment('i1', dto, mockUser);
      expect(mockService.addComment).toHaveBeenCalledWith('i1', dto, mockUser);
      expect(result.id).toBe('c1');
    });
  });

  describe('uploadAttachment', () => {
    it('should upload attachment', async () => {
      const file = { originalname: 'test.txt', buffer: Buffer.from('test') } as any;
      const result = await controller.uploadAttachment('i1', file, mockUser);
      expect(mockService.uploadAttachment).toHaveBeenCalledWith('i1', file, mockUser);
      expect(result.id).toBe('a1');
    });

    it('should throw when no file', async () => {
      await expect(controller.uploadAttachment('i1', undefined as any, mockUser)).rejects.toThrow();
    });
  });
});
