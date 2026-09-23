#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { encodeFunction, parseAbi } from './abi.ts';

const USAGE = `Usage: abienc <abi.json> <function> --args <values>

Options:
  --args <values>   Comma-separated values or a JSON array
  --help, -h        Show this help
`;

function parseArgList(raw: string): unknown[] {
  const text = raw.trim();
  if (text === '') return [];
  if (text.startsWith('[') && text.endsWith(']')) {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error('--args JSON must be an array');
    return parsed;
  }
  return text.split(',').map((part) => part.trim());
}

function main(argv: string[]): number {
  const positional: string[] = [];
  let rawArgs = '';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      console.log(USAGE);
      return 0;
    }
    if (arg === '--args') {
      if (i + 1 >= argv.length) throw new Error('--args needs a value');
      rawArgs = argv[i + 1];
      i += 1;
      continue;
    }
    if (arg.startsWith('--args=')) {
      rawArgs = arg.slice('--args='.length);
      continue;
    }
    if (arg.startsWith('-')) throw new Error(`unknown flag: ${arg}`);
    positional.push(arg);
  }
  if (positional.length !== 2) {
    console.error(USAGE);
    return 2;
  }
  const abiPath = positional[0];
  const functionName = positional[1];
  const abi = parseAbi(readFileSync(abiPath, 'utf8'));
  console.log(encodeFunction(abi, functionName, parseArgList(rawArgs)));
  return 0;
}

try {
  const code = main(process.argv.slice(2));
  if (code !== 0) process.exitCode = code;
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`abienc: ${message}`);
  process.exitCode = 1;
}
