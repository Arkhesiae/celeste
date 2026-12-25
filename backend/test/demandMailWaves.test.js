import test from 'node:test';
import assert from 'node:assert/strict';
import { bandOf, waveRanks } from '../services/demand/demand.mailWaves.js';

test('tranches : la plus basse en premier, sous -40 incluse, 0 et plus en dernier', () => {
  assert.deepEqual(
    [-90, -40, -31, -30, -11, -1, 0, 120].map((points) => bandOf(points, 10)),
    [0, 0, 0, 1, 2, 3, 4, 4],
  );
});

test('vagues : rang de la tranche parmi celles du pool, une tranche vide ne fait pas attendre', () => {
  assert.deepEqual(
    waveRanks([{ points: 12 }, { points: -35 }, { points: -5 }, { points: -38 }, { points: -25 }], 10),
    [3, 0, 2, 0, 1],
  );
  assert.deepEqual(waveRanks([{ points: -5 }, { points: 20 }], 10), [0, 1]);
});
