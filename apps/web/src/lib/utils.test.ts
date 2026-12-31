import { describe, expect, it } from 'vitest';
import { cn, initials, priorityTone, statusTone } from './utils';

describe('web utils', () => {
  it('merges conditional class names', () => {
    expect(cn('base', false && 'hidden', 'extra')).toBe('base extra');
  });

  it('maps priorities and statuses to tones', () => {
    expect(priorityTone('P1')).toBe('red');
    expect(priorityTone('P4')).toBe('gray');
    expect(statusTone('IN_PROGRESS')).toBe('blue');
    expect(statusTone('RESOLVED')).toBe('emerald');
  });

  it('builds avatar initials', () => {
    expect(initials('Ava', 'Admin', 'a@x.com')).toBe('AA');
    expect(initials(null, null, 'sam@x.com')).toBe('S');
  });
});
