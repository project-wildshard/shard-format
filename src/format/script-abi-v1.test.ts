import { expect, it } from 'vitest';
import { SCRIPT_COMMANDS, SCRIPT_EVENTS, SCRIPT_LAYOUT, SCRIPT_LISTS, SCRIPT_READS, scriptLayout } from './script-abi-ids.ts';

it('keeps the declared wire ids and separate view command range', () => {
  expect(SCRIPT_EVENTS['move.done']).toBe(10);
  expect(SCRIPT_EVENTS['strike.target']).toBe(14);
  expect(SCRIPT_READS.random).toBe(12);
  expect(SCRIPT_READS.bearing).toBe(19);
  expect(SCRIPT_LISTS.path).toBe(5);
  expect(SCRIPT_COMMANDS.encounter).toBe(15);
  expect(SCRIPT_COMMANDS['view.channel']).toBe(100);
  expect([SCRIPT_COMMANDS.lockable, SCRIPT_COMMANDS.heal, SCRIPT_COMMANDS.pull, SCRIPT_COMMANDS.root]).toEqual([23, 24, 25, 26]);
  for (const table of [SCRIPT_COMMANDS, SCRIPT_EVENTS, SCRIPT_LISTS, SCRIPT_READS]) {
    expect(new Set(Object.values(table)).size).toBe(Object.keys(table).length);
  }
});

it('packs every bounded IO record after the eight-slot header', () => {
  expect(scriptLayout(0, 0)).toEqual({ state: 8, params: 8, inbox: 8, outbox: 104, bytes: 2112 });
  expect(scriptLayout(16, 32)).toEqual({ state: 8, params: 24, inbox: 56, outbox: 152, bytes: 2496 });
  expect(SCRIPT_LAYOUT.fixedHz / SCRIPT_LAYOUT.decisionDivisor).toBe(10);
});

it('refuses dimensions that would cross the declared IO ceilings', () => {
  for (const count of [-1, 0.5, 17, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => scriptLayout(count, 0)).toThrow('dimensions');
  for (const count of [-1, 0.5, 33, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => scriptLayout(0, count)).toThrow('dimensions');
});
