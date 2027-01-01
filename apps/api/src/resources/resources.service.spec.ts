import { ForbiddenException } from '@nestjs/common';
import { ResourcesService } from './resources.service';
import { RESOURCE_REGISTRY, type ResourceConfig } from './resource.registry';
import type { AuthUser } from '../common/auth-user';

const admin = { id: 'u-admin', role: 'ADMIN', tenantId: 't1' } as AuthUser;
const sam = { id: 'u-sam', role: 'END_USER', tenantId: 't1' } as AuthUser;
const agent = { id: 'u-agent', role: 'AGENT', tenantId: 't1' } as AuthUser;

function makeService() {
  const serviceRequest = {
    count: jest.fn(async () => 0),
    create: jest.fn(async ({ data }: any) => ({ id: 'r1', ...data })),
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
