import { formatUptime } from './summary.service';

describe('formatUptime', () => {
  it.each([
    [1440, 0, '100% no ar'],
    [1440, 1, '99,9% no ar'],
    [100_000, 1, '99,9% no ar'],
    [10, 10, '0% no ar'],
    [0, 0, 'sem checagens'],
  ])('%p checagens com %p falhas -> %p', (checks, failures, expected) => {
    expect(formatUptime(checks, failures)).toBe(expected);
  });
});
