import {
  assessSeverity,
  classifyText,
  cosineSimilarity,
  jaccardSimilarity,
  runbookFor,
} from './local.engine';

describe('Local AI engine', () => {
  it('classifies VPN / connectivity text as Network', () => {
    const r = classifyText('My corporate VPN wifi network connection keeps timing out');
    expect(r.category).toBe('Network');
    expect(r.confidence).toBeGreaterThan(0.5);
  });

  it('classifies password / login text as Access', () => {
    const r = classifyText('I forgot my password and my account is locked, cannot login');
    expect(r.category).toBe('Access');
  });

  it('flags an all-users production outage as P1/HIGH', () => {
    const s = assessSeverity('Production system down, outage affecting all users and customers');
    expect(s.priority).toBe('P1');
    expect(s.impact).toBe('HIGH');
    expect(s.urgency).toBe('HIGH');
  });

  it('scores near-identical text high and unrelated text low', () => {
    const a = 'vpn gateway connection timeout unreachable';
    const b = 'vpn gateway unreachable due to connection timeout';
    expect(cosineSimilarity(a, b)).toBeGreaterThan(0.5);
    expect(jaccardSimilarity(a, 'office printer paper jam tray')).toBeLessThan(0.2);
  });

  it('returns a runbook for known and unknown categories', () => {
    expect(runbookFor('Network').length).toBeGreaterThan(3);
    expect(runbookFor('DoesNotExist').length).toBeGreaterThan(3);
  });
});
