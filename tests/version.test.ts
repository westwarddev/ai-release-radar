// Tests des Versionsvergleichs für In-App-Updates
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions } from '../mobile/src/lib/version.ts';

test('neuere Version wird erkannt', () => {
  assert.ok(compareVersions('1.0.1', '1.0.0') > 0);
  assert.ok(compareVersions('1.1.0', '1.0.9') > 0);
  assert.ok(compareVersions('2.0.0', '1.99.99') > 0);
  assert.ok(compareVersions('1.0.10', '1.0.9') > 0, 'numerisch, nicht alphabetisch');
});

test('gleiche oder ältere Version ist kein Update', () => {
  assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
  assert.equal(compareVersions('v1.0.0', '1.0.0'), 0, 'führendes v wird ignoriert');
  assert.equal(compareVersions('1.0', '1.0.0'), 0, 'fehlende Stelle zählt als 0');
  assert.ok(compareVersions('1.0.0', '1.0.1') < 0);
});
