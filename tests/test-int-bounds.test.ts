import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeParameters } from '../src/abi.ts';

test('rejects uint256 overflow', () => {
  assert.throws(
    () => encodeParameters([{ type: 'uint256' }], ['115792089237316195423570985008687907853269984665640564039457584007913129639936']),
    /uint256 out of range/,
  );
});
