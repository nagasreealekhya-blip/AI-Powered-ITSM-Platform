/**
 * ServiceRequestStatus enum — service request lifecycle.
 * submitted → approved/rejected → in_fulfillment → completed/cancelled
 */
export enum ServiceRequestStatus {
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  IN_FULFILLMENT = 'in_fulfillment',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

export const SERVICE_REQUEST_STATUS_TRANSITIONS: Record<
  ServiceRequestStatus,
  ServiceRequestStatus[]
> = {
  [ServiceRequestStatus.SUBMITTED]: [
    ServiceRequestStatus.APPROVED,
    ServiceRequestStatus.REJECTED,
    ServiceRequestStatus.CANCELLED,
  ],
  [ServiceRequestStatus.APPROVED]: [
    ServiceRequestStatus.IN_FULFILLMENT,
    ServiceRequestStatus.REJECTED,
    ServiceRequestStatus.CANCELLED,
  ],
  [ServiceRequestStatus.IN_FULFILLMENT]: [
    ServiceRequestStatus.COMPLETED,
    ServiceRequestStatus.CANCELLED,
  ],
  [ServiceRequestStatus.REJECTED]: [],
  [ServiceRequestStatus.COMPLETED]: [],
  [ServiceRequestStatus.CANCELLED]: [],
};
