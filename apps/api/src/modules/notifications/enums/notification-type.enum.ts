/**
 * NotificationType enum — types of notifications.
 */
export enum NotificationType {
  TICKET_ASSIGNED = 'ticket_assigned',
  TICKET_STATUS_CHANGED = 'ticket_status_changed',
  TICKET_COMMENT_ADDED = 'ticket_comment_added',
  TICKET_SLA_BREACH = 'ticket_sla_breach',
  TICKET_SLA_AT_RISK = 'ticket_sla_at_risk',
  TICKET_ESCALATED = 'ticket_escalated',
  SERVICE_REQUEST_APPROVED = 'service_request_approved',
  SERVICE_REQUEST_REJECTED = 'service_request_rejected',
  SERVICE_REQUEST_FULFILLED = 'service_request_fulfilled',
  CHANGE_REQUEST_SUBMITTED = 'change_request_submitted',
  CHANGE_REQUEST_APPROVED = 'change_request_approved',
  CHANGE_REQUEST_REJECTED = 'change_request_rejected',
  CHANGE_REQUEST_IMPLEMENTED = 'change_request_implemented',
  PROBLEM_CONVERTED_TO_KNOWN_ERROR = 'problem_converted_to_known_error',
  KB_ARTICLE_PUBLISHED = 'kb_article_published',
  MENTION = 'mention',
  WEEKLY_DIGEST = 'weekly_digest',
}
