import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import { ResourcesService } from './resources.service';
import { RESOURCE_REGISTRY, type ResourceConfig } from './resource.registry';
import type { AuthUser } from '../common/auth-user';

const admin = { id: 'u-admin', role: 'ADMIN', tenantId: 't1' } as AuthUser;
const sam = { id: 'u-sam', role: 'END_USER', tenantId: 't1' } as AuthUser;
const agent = { id: 'u-agent', role: 'AGENT', tenantId: 't1' } as AuthUser;

function makeService() {
  const serviceRequest: any = {
    count: jest.fn(async () => 0),
    create: jest.fn(async ({ data }: any) => ({ id: 'r1', ...data })),
    findMany: jest.fn(async () => []),
    findFirst: jest.fn(async () => null),
    update: jest.fn(async ({ data }: any) => ({ id: 'r1', ...data })),
    delete: jest.fn(async () => ({})),
  };
  const prisma: any = { serviceRequest };
  const audit = { log: jest.fn().mockResolvedValue(undefined) };
  const outbox = { record: jest.fn().mockResolvedValue(undefined) };
  const workflow = { run: jest.fn().mockResolvedValue(undefined) };
  const service = new ResourcesService(prisma, audit as any, outbox as any, workflow as any);
  return { service, serviceRequest, audit, outbox, workflow };
}

describe('ResourcesService.authorize', () => {
  const { service } = makeService();

  it('enforces explicit permissions', () => {
    const config = { readPerm: 'audit:read' } as ResourceConfig;
    expect(() => service.authorize(admin, config, 'read')).not.toThrow();
    expect(() => service.authorize(sam, config, 'read')).toThrow(ForbiddenException);
  });

  it('allows any authenticated read when no read permission is set', () => {
    expect(() => service.authorize(sam, {} as ResourceConfig, 'read')).not.toThrow();
  });

  it('restricts unprotected writes to staff unless the resource is self-service', () => {
    expect(() => service.authorize(agent, {} as ResourceConfig, 'create')).not.toThrow();
    expect(() => service.authorize(sam, {} as ResourceConfig, 'create')).toThrow(ForbiddenException);
    expect(() =>
      service.authorize(sam, { ownerField: 'requesterId' } as ResourceConfig, 'create'),
    ).not.toThrow();
  });
});

describe('ResourcesService self-service create (requests)', () => {
  it('strips staff-only fields and forces the owner, while keeping allowed fields', async () => {
    const { service, serviceRequest, workflow } = makeService();
    const body = {
      title: 'Need a laptop',
      serviceId: 'svc-1',
      formData: { model: 'X1 Carbon' },
      // Privilege-escalation / workflow fields a requester must not set:
      status: 'APPROVED',
      approvalStatus: 'APPROVED',
      assigneeId: 'u-admin',
      requesterId: 'attacker-id',
    };

    await service.create('requests', RESOURCE_REGISTRY.requests, body, sam);

    const data = serviceRequest.create.mock.calls[0][0].data;
    expect(data.title).toBe('Need a laptop');
    expect(data.serviceId).toBe('svc-1');
    expect(data.formData).toBe(JSON.stringify({ model: 'X1 Carbon' }));
    expect(data.requesterId).toBe('u-sam'); // owner forced, not attacker-id
    expect(data.tenantId).toBe('t1');
    expect(data.status).toBeUndefined();
    expect(data.approvalStatus).toBeUndefined();
    expect(data.assigneeId).toBeUndefined();
    // The request workflow hook is invoked for the REQUEST entity.
    expect(workflow.run).toHaveBeenCalledWith('REQUEST', 'CREATE', expect.any(Object), sam);
  });
});


describe('ResourcesService.list (query builder)', () => {
  it('applies tenant scoping, filters, search and pagination', async () => {
    const { service, serviceRequest } = makeService();
    serviceRequest.findMany.mockResolvedValueOnce([
      { id: 'r1', title: 'Laptop', formData: '{"model":"X1"}', tenantId: 't1' },
    ]);
    serviceRequest.count.mockResolvedValueOnce(1);

    const page = await service.list('requests', RESOURCE_REGISTRY.requests, { status: 'APPROVED', q: 'laptop', page: '2', pageSize: '5' } as any, admin);

    const args = serviceRequest.findMany.mock.calls[0][0];
    expect(args.where).toEqual(expect.objectContaining({ tenantId: 't1', status: 'APPROVED' }));
    // requests search spans number + title
    expect(args.where.OR).toEqual([
      { number: { contains: 'laptop' } },
      { title: { contains: 'laptop' } },
    ]);
    expect(args.skip).toBe(5);
    expect(args.take).toBe(5);
    expect(page.meta.total).toBe(1);
    expect(page.data[0].formData).toEqual({ model: 'X1' }); // hydrated JSON
  });

  it('scopes list queries to the owner for self-service users', async () => {
    const { service, serviceRequest } = makeService();
    serviceRequest.findMany.mockResolvedValueOnce([]);
    serviceRequest.count.mockResolvedValueOnce(0);

    await service.list('requests', RESOURCE_REGISTRY.requests, {} as any, sam);

    const where = serviceRequest.findMany.mock.calls[0][0].where;
    expect(where.requesterId).toBe('u-sam');
  });
});

describe('ResourcesService.number generation', () => {
  it('retries the business number on a unique-constraint collision', async () => {
    const { service, serviceRequest } = makeService();
    let calls = 0;
    serviceRequest.count.mockImplementation(async () => ++calls);
    serviceRequest.create
      .mockImplementationOnce(() => { throw new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'test' }); })
      .mockImplementationOnce(async ({ data }: any) => ({ id: 'r2', ...data }));

    const created = await service.create('requests', RESOURCE_REGISTRY.requests, { title: 'Retry me' }, admin);

    expect(serviceRequest.create).toHaveBeenCalledTimes(2);
    // Two count calls happened (initial + post-collision recompute); the number
    // is count+1, so the retry must carry a strictly higher business number.
    expect(serviceRequest.count).toHaveBeenCalledTimes(2);
    expect(created.number).toBe('REQ-2027-000003');
  });
});

describe('ResourcesService.remove', () => {
  it('soft-deletes resources flagged with deletedAt instead of destroying rows', async () => {
    const { service, serviceRequest } = makeService();
    const config = { ...RESOURCE_REGISTRY.requests };
    serviceRequest.findFirst.mockResolvedValueOnce({ id: 'r1', deletedAt: null });
    serviceRequest.update.mockResolvedValueOnce({ id: 'r1', deletedAt: new Date() });

    const result = await service.remove('requests', config, 'r1', admin);

    expect(result.success).toBe(true);
    expect(serviceRequest.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ deletedAt: expect.any(Date) }) }),
    );
    expect(serviceRequest.delete).not.toHaveBeenCalled();
  });
});
