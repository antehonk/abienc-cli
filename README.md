# abienc-cli

abienc-cli is a small Node CLI for turning a JSON ABI plus an argument list into EVM function calldata. It was built while learning how ABI head and tail encoding works, so the encoder lives in one readable module.

## What it does

- Reads a JSON ABI file and looks up a function by name.
- Encodes address, bool, uintN, intN, bytesN, bytes, string, and dynamic arrays.
- Derives the 4-byte selector with Keccak-256.
- Prints one 0x calldata string to stdout.
- Exits non-zero with a short message on bad input.

## Usage

```sh
node --experimental-strip-types src/cli.ts erc20.json transfer --args 0xabc,100
```

After linking the package:

```sh
abienc erc20.json transfer --args 0xabc,100
```

The output is a single calldata string:

```text
0xa9059cbb...
```

For arguments that contain commas, pass a JSON array instead of the comma list.

## Edge cases

- Overloaded function names are rejected; keep the ABI small or use a unique name.
- Fixed-size arrays and tuples are not encoded yet.
- bytes values must be hex strings; string values are UTF-8.
- Integer bounds are checked before encoding.

## Tests

```sh
npm test
```

The tests cover the ERC-20 transfer selector, address padding, strings, booleans, and error paths.
