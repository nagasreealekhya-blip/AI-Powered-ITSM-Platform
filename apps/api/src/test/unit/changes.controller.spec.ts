/**
 * Changes Controller Unit Tests
 */
import { ChangesController } from '../../modules/changes/changes.controller';
import { ChangeService } from '../../modules/changes/services/change.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('ChangesController', () => {
  let controller: ChangesController;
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
      create: jest.fn().mockResolvedValue({ id: 'c1', changeNumber: 'CHG-1001' }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      findOne: jest.fn().mockResolvedValue({ id: 'c1', changeNumber: 'CHG-1001' }),
      update: jest.fn().mockResolvedValue({ id: 'c1', changeNumber: 'CHG-1001' }),
      approve: jest.fn().mockResolvedValue({ success: true, decision: 'approved' }),
    };
    controller = new ChangesController(mockService);
  });

  describe('create', () => {
    it('should create a change request', async () => {
      const dto = { title: 'DB migration', type: 'normal', risk: 'medium' } as any;
      const result = await controller.create(dto, mockUser);
      expect(mockService.create).toHaveBeenCalledWith(dto, mockUser);
      expect(result.changeNumber).toBe('CHG-1001');
    });
  });

  describe('list', () => {
    it('should list change requests', async () => {
      const result = await controller.list({} as any, mockUser);
      expect(mockService.list).toHaveBeenCalled();
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('findOne', () => {
    it('should get change by ID', async () => {
      const result = await controller.findOne('c1', mockUser);
      expect(mockService.findOne).toHaveBeenCalledWith('c1', mockUser);
      expect(result.changeNumber).toBe('CHG-1001');
    });
  });

  describe('approve', () => {
    it('should approve a change', async () => {
      const dto = { decision: 'approved', comments: 'Looks good' } as any;
      const result = await controller.approve('c1', dto, mockUser);
      expect(mockService.approve).toHaveBeenCalledWith('c1', dto, mockUser);
      expect(result.decision).toBe('approved');
    });
  });
});
