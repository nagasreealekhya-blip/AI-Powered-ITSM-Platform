import { evalCondition, matchConditions, parseJsonArray, resolveField } from './workflow.engine';

describe('Workflow condition engine', () => {
  const incident = {
    category: 'Network',
    priority: 'P1',
    status: 'NEW',
    tags: JSON.stringify(['vpn', 'outage']),
    nested: { team: 'netops' },
  };

  it('evaluates equality case-insensitively', () => {
    expect(evalCondition({ field: 'category', operator: 'equals', value: 'network' }, incident)).toBe(true);
    expect(evalCondition({ field: 'category', operator: 'equals', value: 'Hardware' }, incident)).toBe(false);
  });

  it('supports contains / notContains', () => {
    expect(evalCondition({ field: 'category', operator: 'contains', value: 'net' }, incident)).toBe(true);
    expect(evalCondition({ field: 'category', operator: 'notContains', value: 'net' }, incident)).toBe(false);
  });

  it('supports in lists and numeric comparisons', () => {
    expect(evalCondition({ field: 'priority', operator: 'in', value: ['P1', 'P2'] }, incident)).toBe(true);
    expect(evalCondition({ field: 'priority', operator: 'in', value: ['P3', 'P4'] }, incident)).toBe(false);
    expect(evalCondition({ field: 'priority', operator: 'equals', value: 'P1' }, incident)).toBe(true);
  });

  it('parses JSON tag arrays and dotted paths', () => {
    expect(resolveField(incident, 'tags')).toEqual(['vpn', 'outage']);
    expect(resolveField(incident, 'nested.team')).toBe('netops');
    expect(evalCondition({ field: 'tags', operator: 'contains', value: 'vpn' }, incident)).toBe(true);
  });

  it('ANDs all conditions and treats an empty list as a match', () => {
    expect(matchConditions([
      { field: 'category', operator: 'equals', value: 'Network' },
      { field: 'priority', operator: 'equals', value: 'P1' },
    ], incident)).toBe(true);
    expect(matchConditions([
      { field: 'category', operator: 'equals', value: 'Network' },
      { field: 'status', operator: 'equals', value: 'CLOSED' },
    ], incident)).toBe(false);
    expect(matchConditions([], incident)).toBe(true);
  });

  it('fails closed on unknown operators and parses JSON arrays defensively', () => {
    expect(evalCondition({ field: 'category', operator: 'explode', value: 'x' }, incident)).toBe(false);
    expect(parseJsonArray('not json')).toEqual([]);
    expect(parseJsonArray('[{"a":1}]')).toEqual([{ a: 1 }]);
    expect(parseJsonArray(['already'])).toEqual(['already']);
  });
});
