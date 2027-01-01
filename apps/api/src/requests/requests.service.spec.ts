import { ForbiddenException } from '@nestjs/common';
import { RequestsService } from './requests.service';
import type { AuthUser } from '../common/auth-user';

const sam = { id: 'u-sam', role: 'END_USER', tenantId: 't1' } as AuthUser;
const lead = { id: 'u-lead', role: 'TEAM_LEAD', tenantId: 't1' } as AuthUser;
const agent = { id: 'u-agent', role: 'AGENT', tenantId: 't1' } as AuthUser;

function makeService(requestOverrides: any = {}) {
  const request = {
    id: 'r1', number: 'REQ-2026-000001', title: 'Laptop request',
    requesterId: 'u-sam', assigneeId: null, tenantId: 't1', serviceId: 's1',
    status: 'DRAFT', approvalStatus: null, ...requestOverrides,
  };
  const prisma: any = {
    serviceRequest: {
      findFirst: jest.fn(async () => request),
      update: jest.fn(async ({ data }: any) => ({ ...request, ...data })),
    },
    service: { findUnique: jest.fn(async () => ({ id: 's1', requiresApproval: true })) },
    approval: {
      findFirst: jest.fn(async () => ({ id: 'a1', status: 'PENDING' })),
      findMany: jest.fn(async () => []),
      create: jest.fn(async (args: any) => ({ id: 'a-new', ...args.data })),
      update: jest.fn(async (args: any) => ({ id: 'a1', ...args.data })),
    },
    requestComment: {
      findMany: jest.fn(async () => []),
      create: jest.fn(async ({ data }: any) => ({ id: 'c1', ...data })),
    },
    user: { findMany: jest.fn(async () => []) },
    changeRequest: { updateMany: jest.fn(async () => ({ count: 1 })), findUnique: jest.fn() },
  };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const outbox = { record: jest.fn().mockResolvedValue(undefined) };
  const notifications = { create: jest.fn().mockResolvedValue(undefined) };
  const service = new RequestsService(prisma, audit as any, outbox as any, notifications as any);
  return { service, prisma, notifications, request };
}

describe('RequestsService lifecycle', () => {
  it('denies detail to an unrelated end user', async () => {
    const { service } = makeService({ requesterId: 'someone-else' });
    await expect(service.detail('r1', sam)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('submits an approvable request into PENDING_APPROVAL and creates an approval', async () => {
    const { service, prisma } = makeService({ status: 'DRAFT' });
    prisma.approval.findFirst.mockResolvedValueOnce(null); // no existing pending approval
    await service.submit('r1', sam);
    expect(prisma.serviceRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'PENDING_APPROVAL', approvalStatus: 'PENDING' }) }),
    );
    expect(prisma.approval.create).toHaveBeenCalled();
  });

  it('approves a request (lead) and notifies the requester', async () => {
    const { service, prisma, notifications } = makeService({ status: 'PENDING_APPROVAL' });
    await service.decideRequest('r1', 'APPROVED', 'looks good', lead);
    expect(prisma.approval.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'APPROVED', approverId: 'u-lead' }) }),
    );
    expect(prisma.serviceRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'APPROVED', approvalStatus: 'APPROVED', approvedById: 'u-lead' }),
      }),
    );
    expect(notifications.create).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u-sam' }));
  });

  it('fulfils an approved request', async () => {
    const { service, prisma } = makeService({ status: 'APPROVED' });
    await service.fulfill('r1', 'delivered', agent);
    expect(prisma.serviceRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'FULFILLED', fulfillmentNotes: 'delivered' }) }),
    );
  });

  it('forces internal notes from end users to PUBLIC', async () => {
    const { service, prisma } = makeService();
    await service.addComment('r1', 'please help', 'INTERNAL', sam);
    expect(prisma.requestComment.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ visibility: 'PUBLIC', authorId: 'u-sam' }) }),
    );
  });
});
