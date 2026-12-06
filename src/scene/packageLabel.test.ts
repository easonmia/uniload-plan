import { expect, it } from 'vitest';
import { createSeed } from '../domain/seed';
import { buildPackageSummary } from '../domain/packageSummary';
import { buildPackageLabel } from './packageLabel';
it('keeps dimensions, order and mass provenance explicit in compact labels', () => {
  const p = createSeed(); p.lots[0].orderRef = 'SO-' + 'X'.repeat(70);
  const summary = buildPackageSummary(p, 'L1-A')!;
  const compact = buildPackageLabel(summary, 'compact').join('\n');
  expect(compact).toContain('L1-A'); expect(compact).toContain('SO-'); expect(compact).toContain('0.8'); expect(compact).toContain('Estimated');
  expect(buildPackageLabel(summary, 'detail').join(' ')).toContain(summary.orderReference);
  expect(summary.orderReference).toHaveLength(73);
  p.cargo[0].estimatedKg = null;
  expect(buildPackageLabel(buildPackageSummary(p, 'L1-A')!, 'compact').join(' ')).toContain('Not recorded');
});
