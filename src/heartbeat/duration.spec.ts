import { parseDuration } from './duration';

describe('parseDuration', () => {
  it.each([
    ['30m', 30],
    ['26h', 1560],
    [' 8D ', 11520],
    ['365d', 525600],
    ['366d', null],
    ['0m', null],
    ['1.5h', null],
    ['30', null],
    ['-5m', null],
  ])('%p -> %p', (text, expected) => {
    expect(parseDuration(text)).toBe(expected);
  });
});
