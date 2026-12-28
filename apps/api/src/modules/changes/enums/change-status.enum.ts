/**
 * ChangeStatus enum — change request lifecycle.
 * draft → submitted → approved/rejected → implemented/closed/failed
 */
export enum ChangeStatus {
  DRAFT = 'draft',
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  IMPLEMENTED = 'implemented',
  CLOSED = 'closed',
  FAILED = 'failed',
}

export const CHANGE_STATUS_TRANSITIONS: Record<ChangeStatus, ChangeStatus[]> = {
  [ChangeStatus.DRAFT]: [ChangeStatus.SUBMITTED, ChangeStatus.CLOSED],
  [ChangeStatus.SUBMITTED]: [ChangeStatus.APPROVED, ChangeStatus.REJECTED, ChangeStatus.CLOSED],
  [ChangeStatus.APPROVED]: [ChangeStatus.IMPLEMENTED, ChangeStatus.REJECTED, ChangeStatus.CLOSED],
  [ChangeStatus.IMPLEMENTED]: [ChangeStatus.CLOSED, ChangeStatus.FAILED],
  [ChangeStatus.REJECTED]: [ChangeStatus.CLOSED],
  [ChangeStatus.FAILED]: [ChangeStatus.CLOSED],
  [ChangeStatus.CLOSED]: [],
};
