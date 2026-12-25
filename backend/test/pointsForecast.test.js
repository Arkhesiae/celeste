// Les points d'une demande à publier : le refus (solde actuel) et le solde prévisionnel (fonctions pures, sans base).
import test from 'node:test';
import assert from 'node:assert/strict';
import { balanceAt, demandCost, exceedsBalance, forecastDemand } from '../services/demand/demand.pointsForecast.js';
import { MIN_POINTS_BALANCE } from '../config/points.js';

const move = (day, delta) => ({ day, delta });

test('a demand costs its most expensive option', () => {
  assert.equal(demandCost(12, []), 12);
  assert.equal(demandCost(5, [{ points: 4 }, { points: 9 }, {}]), 9);
  assert.equal(demandCost(0, undefined), 0);
});

test('the current balance minus the cost may reach the minimum, not pass it', () => {
  assert.equal(exceedsBalance(MIN_POINTS_BALANCE + 10, 10), false);
  assert.equal(exceedsBalance(MIN_POINTS_BALANCE + 10, 11), true);
});

test('demands each allowed by the current balance are flagged once together they pass the minimum', () => {
  const next = { day: '2026-12-20', cost: 20 };
  assert.deepEqual(forecastDemand(0, [], next), { lowest: -20, atRisk: false });
  assert.deepEqual(forecastDemand(0, [move('2026-12-10', -20)], next), { lowest: -40, atRisk: false });
  assert.deepEqual(forecastDemand(0, [move('2026-12-10', -21)], next), { lowest: -41, atRisk: true });
});

test('a demand also puts at risk what is due after it', () => {
  assert.deepEqual(forecastDemand(0, [move('2026-12-30', -30)], { day: '2026-12-05', cost: 20 }), {
    lowest: -50,
    atRisk: true,
  });
});

test('points received count only from their day on, and after the debits of the same day', () => {
  const next = { day: '2026-12-10', cost: 30 };
  assert.equal(forecastDemand(-20, [move('2026-12-05', 15)], next).atRisk, false);
  assert.equal(forecastDemand(-20, [move('2026-12-15', 15)], next).atRisk, true);
  assert.equal(forecastDemand(-20, [move('2026-12-10', 15)], next).atRisk, true);
});

test('what is short before the demand does not depend on it, and a free demand risks nothing', () => {
  const earlier = [move('2026-12-02', -50), move('2026-12-03', 60)];
  assert.deepEqual(forecastDemand(0, earlier, { day: '2026-12-10', cost: 5 }), { lowest: 5, atRisk: false });
  assert.equal(forecastDemand(0, [move('2026-12-02', -50)], { day: '2026-12-10', cost: 0 }).atRisk, false);
});

test('the balance on the day counts pending transfers up to that day, so a low balance can be lifted in time', () => {
  const movements = [move('2026-12-05', 30), move('2026-12-10', -20), move('2026-12-20', 50)];
  assert.equal(balanceAt(-35, movements, '2026-12-04'), -35);
  assert.equal(balanceAt(-35, movements, '2026-12-10'), -25);
  // Refused today (-35 - 7), allowed once the 30 points have arrived
  assert.equal(exceedsBalance(-35, 7), true);
  assert.equal(exceedsBalance(balanceAt(-35, movements, '2026-12-08'), 7), false);
});
