/**
 * ProblemStatus enum — problem lifecycle.
 * open → investigating → known_error → closed
 */
export enum ProblemStatus {
  OPEN = 'open',
  INVESTIGATING = 'investigating',
  KNOWN_ERROR = 'known_error',
  CLOSED = 'closed',
}

export const PROBLEM_STATUS_TRANSITIONS: Record<ProblemStatus, ProblemStatus[]> = {
  [ProblemStatus.OPEN]: [ProblemStatus.INVESTIGATING, ProblemStatus.CLOSED],
  [ProblemStatus.INVESTIGATING]: [ProblemStatus.KNOWN_ERROR, ProblemStatus.CLOSED],
  [ProblemStatus.KNOWN_ERROR]: [ProblemStatus.CLOSED],
  [ProblemStatus.CLOSED]: [],
};
