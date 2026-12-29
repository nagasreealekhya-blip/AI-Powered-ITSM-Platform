/**
 * Problems Controller Unit Tests
 */
import { ProblemsController } from '../../modules/problems/problems.controller';
import { ProblemService } from '../../modules/problems/services/problem.service';
import { User } from '../../modules/auth/entities/user.entity';

describe('ProblemsController', () => {
  let controller: ProblemsController;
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
    roles: [{ name: 'admin', key: 'admin' }],
  } as any;

  beforeEach(() => {
    mockService = {
      create: jest.fn().mockResolvedValue({ id: 'pr1', problemNumber: 'PRB-1001' }),
      list: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      findOne: jest.fn().mockResolvedValue({ id: 'pr1', problemNumber: 'PRB-1001' }),
      update: jest.fn().mockResolvedValue({ id: 'pr1', problemNumber: 'PRB-1001' }),
      linkIncident: jest.fn().mockResolvedValue({ success: true, linkId: 'l1' }),
      unlinkIncident: jest.fn().mockResolvedValue({ success: true }),
      convertToKnownError: jest.fn().mockResolvedValue({ success: true, knownErrorId: 'ke1' }),
      getDashboardStats: jest.fn().mockResolvedValue({ openProblems: 0 }),
    };
    controller = new ProblemsController(mockService);
  });

  describe('create', () => {
    it('should create a problem', async () => {
      const dto = { title: 'Email outage', description: 'desc', severity: 'high' } as any;
      const result = await controller.create(dto, mockUser);
      expect(mockService.create).toHaveBeenCalledWith(dto, mockUser);
      expect(result.problemNumber).toBe('PRB-1001');
    });
  });

  describe('list', () => {
    it('should list problems', async () => {
      const result = await controller.list({} as any, mockUser);
      expect(mockService.list).toHaveBeenCalled();
      expect(result).toEqual({ data: [], total: 0 });
    });
  });

  describe('findOne', () => {
    it('should get problem by ID', async () => {
      const result = await controller.findOne('pr1', mockUser);
      expect(mockService.findOne).toHaveBeenCalledWith('pr1', mockUser);
      expect(result.problemNumber).toBe('PRB-1001');
    });
  });

  describe('linkIncident', () => {
    it('should link incident to problem', async () => {
      const dto = { incidentId: 'i1' };
      const result = await controller.linkIncident('pr1', dto, mockUser);
      expect(mockService.linkIncident).toHaveBeenCalledWith('pr1', dto, mockUser);
      expect(result.linkId).toBe('l1');
    });
  });
});
