import { describe, expect, it } from 'vitest';
import { normalizeClientName, parseCarLabel } from '../scripts/normalize.js';
import { clientKey } from '../src/services/clientKey.js';

describe('parseCarLabel (labels seen in the live PHP app)', () => {
  it.each([
    ['Toyota Fielder AGI2489', 'Toyota Fielder', 'AGI2489'],
    ['Toyota AEA0521', 'Toyota', 'AEA0521'],
    ['Toyota Allex AEW7522', 'Toyota Allex', 'AEW7522'],
    ['Total Media Bike AER2304', 'Total Media Bike', 'AER2304'],
    ['Mercedes Benz AEF8596', 'Mercedes Benz', 'AEF8596'],
    ['BLUE TOYOTA FIELDER AHC7460', 'BLUE TOYOTA FIELDER', 'AHC7460'],
    ['  silver axio  agy6156 ', 'silver axio', 'AGY6156'],
  ])('%s -> name %s, plate %s', (label, name, plate) => {
    expect(parseCarLabel(label)).toEqual({ name, plate });
  });

  it('returns null when there is no plate so the row can be reported, not guessed', () => {
    expect(parseCarLabel('Company bicycle')).toBeNull();
    expect(parseCarLabel('')).toBeNull();
  });
});

describe('normalizeClientName', () => {
  it('trims and collapses whitespace but keeps the original casing', () => {
    expect(normalizeClientName('  Population   Services Zimbabwe ')).toBe('Population Services Zimbabwe');
  });

  it('duplicates seen in the live client list share one key', () => {
    expect(clientKey(normalizeClientName('NBS'))).toBe(clientKey(normalizeClientName(' NBS ')));
    expect(clientKey(normalizeClientName('PIZZA INN 2'))).toBe(clientKey(normalizeClientName('PIZZA INN2')));
    expect(clientKey(normalizeClientName('Bulawayo Mining Company Pvt Ltd'))).toBe(
      clientKey(normalizeClientName('Bulawayo  Mining Company Pvt Ltd')),
    );
  });
});
