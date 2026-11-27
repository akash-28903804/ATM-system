import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDispense, inventoryAfterDispense } from '../src/services/cashDispenser.js';

test('dispenses an amount using the fewest available notes when possible', () => {
  const notes = calculateDispense(1700, { 500: 3, 200: 2, 100: 5 });
  assert.deepEqual(notes, { 500: 3, 200: 1 });
});

test('finds an exact combination when greedy note selection is not enough', () => {
  const notes = calculateDispense(600, { 500: 1, 200: 3, 100: 0 });
  assert.deepEqual(notes, { 500: 0, 200: 3 });
});

test('does not dispense when inventory cannot make the requested amount', () => {
  assert.equal(calculateDispense(400, { 500: 1, 200: 1, 100: 0 }), null);
});

test('rejects invalid withdrawal amounts', () => {
  assert.equal(calculateDispense(250, { 500: 1, 200: 1, 100: 1 }), null);
  assert.equal(calculateDispense(0, { 500: 1, 200: 1, 100: 1 }), null);
});

test('reports note counts by denomination', () => {
  assert.deepEqual(inventoryAfterDispense({ 500: 2, 200: 1 }), { 500: 2, 200: 1, 100: 0 });
});
