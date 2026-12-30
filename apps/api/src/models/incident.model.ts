export interface Incident {
  id: string;
  title: string;
  description?: string;
  severity: string;
  priority: string;
  categoryId: string;
  status: string;
  requester: { id: string; name: string };
  requesterId: string;
  assignee?: { id: string; name: string };
  assigneeId?: string;
  createdAt: Date;
  updatedAt: Date;
  resolvedAt?: Date;
  closedAt?: Date;
}
