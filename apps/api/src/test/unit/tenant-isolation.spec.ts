/**
 * Cross-tenant isolation tests: every tenant-owned lookup/update must include
 * the caller's tenantId and fail closed with 404 when an ID belongs to another
 * tenant.
 */
import { NotFoundException } from '@nestjs/common';
import { IncidentsService } from '../../modules/incidents/incidents.service';
import { ChangeService } from '../../modules/changes/services/change.service';
import { CatalogService } from '../../modules/catalog/services/catalog.service';
import { KBService } from '../../modules/kb/services/kb.service';
import { ProblemService } from '../../modules/problems/services/problem.service';
import { SLAService } from '../../modules/sla/services/sla.service';

const userA: any = {
  id: 'user-a',
  email: 'a@tenant-a.com',
  tenantId: 'tenant-a',
  roles: ['admin'],
  permissions: ['tickets:read'],
};

function repo(overrides: Record<string, any> = {}) {
  return {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((d: any) => d),
    save: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({ affected: 0 }),
    ...overrides,
  } as any;
}

describe('cross-tenant isolation (fail closed)', () => {
  describe('IncidentsService', () => {
    const ticketRepo = repo({
      findOne: jest.fn().mockResolvedValue(null),
    });
    const service = new IncidentsService(
      ticketRepo,
      repo(),
      repo(),
      repo(),
      repo(),
      repo(),
      repo(),
      { triage: jest.fn() } as any,
      {} as any,
      {} as any,
      {} as any, // outboxService
      {} as any  // attachmentsService
    );

    beforeEach(() => ticketRepo.findOne.mockClear());

    it('findOne scopes the query to the caller tenant and returns 404', async () => {
      await expect(service.findOne('ticket-b', userA)).rejects.toThrow(NotFoundException);
      expect(ticketRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'ticket-b', tenantId: 'tenant-a' }),
        })
      );
    });

    it('update scopes the query and returns 404', async () => {
      await expect(service.update('ticket-b', {} as any, userA)).rejects.toThrow(NotFoundException);
      expect(ticketRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'ticket-b', tenantId: 'tenant-a' }),
        })
      );
    });

    it('addComment scopes the query and returns 404', async () => {
      await expect(service.addComment('ticket-b', { body: 'hi' } as any, userA)).rejects.toThrow(
        NotFoundException
      );
      expect(ticketRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ticket-b', tenantId: 'tenant-a' },
        })
      );
    });

    it('uploadAttachment scopes the query and returns 404', async () => {
      await expect(
        service.uploadAttachment('ticket-b', { size: 10 } as any, userA)
      ).rejects.toThrow(NotFoundException);
      expect(ticketRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'ticket-b', tenantId: 'tenant-a' },
        })
      );
    });
  });

  describe('ChangeService', () => {
    const changeRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const service = new ChangeService(changeRepo, repo(), repo(), repo(), {} as any);

    beforeEach(() => changeRepo.findOne.mockClear());

    it.each([
      ['findOne', () => service.findOne('change-b', userA)],
      ['update', () => service.update('change-b', {} as any, userA)],
      ['approve', () => service.approve('change-b', { decision: 'approved' } as any, userA)],
      ['assignChangeManager', () => service.assignChangeManager('change-b', 'mgr-b', userA)],
      ['implement', () => service.implement('change-b', userA)],
      ['complete', () => service.complete('change-b', { status: 'closed' } as any, userA)],
      [
        'postImplementationReview',
        () => service.postImplementationReview('change-b', { review: 'ok' } as any, userA),
      ],
    ])('%s fails closed with tenant-scoped lookup', async (_name, fn) => {
      await expect(fn()).rejects.toThrow(NotFoundException);
      expect(changeRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'change-b', tenantId: 'tenant-a' },
        })
      );
    });
  });

  describe('CatalogService', () => {
    const serviceRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const service = new CatalogService(serviceRepo, repo(), repo(), {} as any);

    it('getService/updateService return 404 for cross-tenant ids', async () => {
      await expect(service.getService('svc-b', 'tenant-a')).rejects.toThrow(NotFoundException);
      await expect(service.updateService('svc-b', {} as any, 'tenant-a')).rejects.toThrow(
        NotFoundException
      );
      expect(serviceRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'svc-b', tenantId: 'tenant-a' },
      });
    });

    it('deleteService scopes the delete predicate', async () => {
      await expect(service.deleteService('svc-b', 'tenant-a')).rejects.toThrow(NotFoundException);
      expect(serviceRepo.delete).toHaveBeenCalledWith({
        id: 'svc-b',
        tenantId: 'tenant-a',
      });
    });
  });

  describe('KBService', () => {
    const articleRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const categoryRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const service = new KBService(articleRepo, repo(), categoryRepo, repo(), repo(), {} as any);

    it('article operations scope to the caller tenant', async () => {
      await expect(service.getArticle('article-b', userA)).rejects.toThrow(NotFoundException);
      await expect(service.updateArticle('article-b', {} as any, userA)).rejects.toThrow(
        NotFoundException
      );
      await expect(service.deleteArticle('article-b', userA)).rejects.toThrow(NotFoundException);
      for (const call of articleRepo.findOne.mock.calls) {
        expect(call[0].where).toEqual({
          id: 'article-b',
          tenantId: 'tenant-a',
        });
      }
    });

    it('getCategory scopes to tenant', async () => {
      await expect(service.getCategory('cat-b', 'tenant-a')).rejects.toThrow(NotFoundException);
      expect(categoryRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'cat-b', tenantId: 'tenant-a' },
      });
    });
  });

  describe('ProblemService', () => {
    const problemRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const service = new ProblemService(
      problemRepo,
      repo(),
      repo(),
      repo(),
      repo(),
      repo(),
      {} as any
    );

    it('problem operations scope to the caller tenant', async () => {
      await expect(service.findOne('problem-b', userA)).rejects.toThrow(NotFoundException);
      await expect(service.update('problem-b', {} as any, userA)).rejects.toThrow(
        NotFoundException
      );
      await expect(
        service.linkIncident('problem-b', { incidentId: 'ticket-b' } as any, userA)
      ).rejects.toThrow(NotFoundException);
      await expect(service.unlinkIncident('problem-b', 'ticket-b', userA)).rejects.toThrow(
        NotFoundException
      );
      for (const call of problemRepo.findOne.mock.calls) {
        expect(call[0].where).toEqual({
          id: 'problem-b',
          tenantId: 'tenant-a',
        });
      }
    });
  });

  describe('SLAService', () => {
    const policyRepo = repo({
      findOne: jest.fn().mockResolvedValue(null),
      delete: jest.fn().mockResolvedValue({ affected: 0 }),
    });
    const breachRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const ticketRepo = repo({ findOne: jest.fn().mockResolvedValue(null) });
    const service = new SLAService(
      policyRepo,
      breachRepo,
      repo(),
      ticketRepo,
      repo(),
      repo(),
      {} as any
    );

    it('policy operations scope to tenant', async () => {
      await expect(service.getPolicy('policy-b', 'tenant-a')).rejects.toThrow(NotFoundException);
      await expect(service.updatePolicy('policy-b', {} as any, 'tenant-a')).rejects.toThrow(
        NotFoundException
      );
      await expect(service.deletePolicy('policy-b', 'tenant-a')).rejects.toThrow(NotFoundException);
      expect(policyRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'policy-b', tenantId: 'tenant-a' },
      });
      expect(policyRepo.delete).toHaveBeenCalledWith({
        id: 'policy-b',
        tenantId: 'tenant-a',
      });
    });

    it('escalateBreach scopes breach lookup to tenant', async () => {
      await expect(service.escalateBreach('breach-b', 'tenant-a')).rejects.toThrow(
        NotFoundException
      );
      expect(breachRepo.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'breach-b', ticket: { tenantId: 'tenant-a' } },
        })
      );
    });

    it('pause/resume SLA operations scope ticket updates to tenant', async () => {
      await service.pauseSLA('ticket-b', 'tenant-a');
      expect(ticketRepo.update).toHaveBeenCalledWith(
        { id: 'ticket-b', tenantId: 'tenant-a' },
        expect.objectContaining({ slaPausedAt: expect.any(Date) })
      );
      await service.resumeSLA('ticket-b', 'tenant-a');
      expect(ticketRepo.findOne).toHaveBeenCalledWith({
        where: { id: 'ticket-b', tenantId: 'tenant-a' },
      });
    });
  });
});
