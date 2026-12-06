import { describe, expect, it } from 'vitest';
import { createSeed } from './seed';
import { buildPackageSummary } from './packageSummary';

describe('package summary', () => {
  it('uses outer size including bearers and measured mass including zero', () => {
    const p = createSeed(); p.cargo[0].weightKg = 1000;
    expect(buildPackageSummary(p, 'L1-A')).toMatchObject({ outerSize: { length: 6, width: .8, height: .8 }, weight: { kg: 1000, source: 'measured' } });
    p.cargo[0].weightKg = 0;
    expect(buildPackageSummary(p, 'L1-A')?.weight).toEqual({ kg: 0, source: 'measured' });
  });
  it('distinguishes estimates from unknown, without inventing customer or order', () => {
    const p = createSeed(), snapshot = JSON.stringify(p);
    expect(buildPackageSummary(p, 'L1-A')).toMatchObject({ customerName: null, orderReference: null, weight: { kg: 1560, source: 'estimated' } });
    expect(JSON.stringify(p)).toBe(snapshot);
    p.cargo[0].estimatedKg = null;
    expect(buildPackageSummary(p, 'L1-A')?.weight).toEqual({ kg: null, source: 'unknown' });
    expect(buildPackageSummary(p, 'missing')).toBeNull();
  });
  it('keeps distinct same-address orders stable after reordering', () => {
    const p = createSeed();
    p.lots[0] = { ...p.lots[0], customerName: 'Builder A', orderRef: 'SO-A', address: 'Same site' };
    p.lots[1] = { ...p.lots[1], customerName: 'Builder B', orderRef: 'SO-B', address: 'Same site' };
    p.cargo[0].productCode = 'SKU-100'; p.lots.reverse();
    expect(buildPackageSummary(p, 'L1-A')).toMatchObject({ customerName: 'Builder A', orderReference: 'SO-A', productCode: 'SKU-100', deliveryId: 'lot1', stopNumber: 2 });
    expect(buildPackageSummary(p, 'L2-A')?.orderReference).toBe('SO-B');
  });
});
