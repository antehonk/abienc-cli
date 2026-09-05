import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeFunction, encodeParameters, findFunction, parseAbi } from '../src/abi.ts';

const erc20Abi = parseAbi(JSON.stringify([
  {
    type: 'function',
    name: 'transfer',
    inputs: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }],
    outputs: [{ name: '', type: 'bool' }],
  },
]));

test('encodes ERC-20 transfer calldata', () => {
  const data = encodeFunction(erc20Abi, 'transfer', ['0xabc', '100']);
  assert.equal(data, '0xa9059cbb0000000000000000000000000000000000000000000000000000000000000abc0000000000000000000000000000000000000000000000000000000000000064');
});

test('encodes strings with offset and length', () => {
  const data = encodeParameters([{ type: 'string' }], ['hello']);
  assert.equal(data.slice(0, 64), '0000000000000000000000000000000000000000000000000000000000000020');
  assert.equal(data.slice(64, 128), '0000000000000000000000000000000000000000000000000000000000000005');
  assert.match(data.slice(128), /^68656c6c6f/);
});

test('encodes booleans and bytes32', () => {
  const data = encodeParameters([{ type: 'bool' }, { type: 'bytes32' }], [true, '0x' + '11'.repeat(32)]);
  assert.equal(data.slice(0, 64), '0000000000000000000000000000000000000000000000000000000000000001');
  assert.equal(data.slice(64), '11'.repeat(32));
});

test('rejects a missing function', () => {
  assert.throws(() => findFunction(erc20Abi, 'approve'), /function not found/);
});

test('rejects bad argument counts', () => {
  assert.throws(() => encodeParameters([{ type: 'uint256' }], []), /expected 1 arguments/);
});
