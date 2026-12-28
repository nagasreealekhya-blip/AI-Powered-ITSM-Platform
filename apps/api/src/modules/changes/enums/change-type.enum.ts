/**
 * ChangeType enum — type of change request.
 */
export enum ChangeType {
  STANDARD = 'standard',   // Pre-approved, low-risk, follows standard procedure
  NORMAL = 'normal',       // Requires assessment, approval, scheduling
  EMERGENCY = 'emergency', // Urgent, expedited approval, post-implementation review
}
