export type AbiParameter = { name?: string; type: string; components?: AbiParameter[] };
export type AbiEntry = { type: string; name?: string; inputs?: AbiParameter[]; outputs?: AbiParameter[]; stateMutability?: string };
export type Abi = AbiEntry[];

const MASK = (1n << 64n) - 1n;
const WORD_MASK = (1n << 256n) - 1n;
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];

function rotl(value: bigint, shift: number): bigint {
  if (shift === 0) return value;
  const s = BigInt(shift);
  return ((value << s) | (value >> (64n - s))) & MASK;
}

function keccakF(state: bigint[]): void {
  const c = new Array<bigint>(5);
  const b = new Array<bigint>(25);
  for (let round = 0; round < 24; round += 1) {
    for (let x = 0; x < 5; x += 1) {
      c[x] = state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20];
    }
    for (let x = 0; x < 5; x += 1) {
      const d = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
      for (let y = 0; y < 5; y += 1) state[x + 5 * y] ^= d;
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const idx = x + 5 * y;
        b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(state[idx], ROT[idx]);
      }
    }
    for (let x = 0; x < 5; x += 1) {
      for (let y = 0; y < 5; y += 1) {
        const idx = x + 5 * y;
        state[idx] = b[idx] ^ ((~b[(x + 1) % 5 + 5 * y]) & b[(x + 2) % 5 + 5 * y]);
      }
    }
    state[0] ^= RC[round];
  }
}

export function keccak256(input: Uint8Array): Uint8Array {
  const rate = 136;
  const padded = new Uint8Array(Math.ceil((input.length + 1) / rate) * rate);
  padded.set(input);
  padded[input.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const state = Array.from({ length: 25 }, () => 0n);
  for (let offset = 0; offset < padded.length; offset += rate) {
    for (let i = 0; i < rate / 8; i += 1) {
      let lane = 0n;
      for (let b = 7; b >= 0; b -= 1) lane = (lane << 8n) | BigInt(padded[offset + i * 8 + b]);
      state[i] ^= lane;
    }
    keccakF(state);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i += 1) {
    let lane = state[i];
    for (let b = 0; b < 8; b += 1) {
      out[i * 8 + b] = Number(lane & 0xffn);
      lane >>= 8n;
    }
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) throw new Error('invalid hex string');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

function word(value: bigint): string {
  return (value & WORD_MASK).toString(16).padStart(64, '0');
}

function padRight(bytes: Uint8Array): string {
  const padded = new Uint8Array(Math.ceil(bytes.length / 32) * 32);
  padded.set(bytes);
  return bytesToHex(padded);
}

function toBigInt(value: unknown): bigint {
  if (typeof value === 'bigint') return value;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new Error('number is not a safe integer');
    return BigInt(value);
  }
  if (typeof value === 'string') {
    const text = value.trim();
    if (/^-?0x[0-9a-f]+$/i.test(text)) {
      const negative = text.startsWith('-');
      const body = negative ? text.slice(1) : text;
      const parsed = BigInt(body);
      return negative ? -parsed : parsed;
    }
    if (/^-?\d+$/.test(text)) return BigInt(text);
  }
  throw new Error(`expected integer, got ${String(value)}`);
}

function parseUint(value: unknown, bits: number): bigint {
  const parsed = toBigInt(value);
  const max = (1n << BigInt(bits)) - 1n;
  if (parsed < 0n || parsed > max) throw new Error(`uint${bits} out of range`);
  return parsed;
}

function parseIntBits(value: unknown, bits: number): bigint {
  const parsed = toBigInt(value);
  const limit = 1n << BigInt(bits - 1);
  if (parsed < -limit || parsed >= limit) throw new Error(`int${bits} out of range`);
  return parsed < 0n ? (1n << BigInt(bits)) + parsed : parsed;
}

function staticWord(type: string, value: unknown): string {
  if (type === 'address') {
    const text = String(value);
    const clean = text.startsWith('0x') ? text.slice(2) : text;
    if (!/^[0-9a-f]{1,40}$/i.test(clean)) throw new Error('address must be 1 to 20 bytes');
    return clean.toLowerCase().padStart(64, '0');
  }
  if (type === 'bool') {
    if (value === true || value === 'true' || value === 1 || value === '1') return word(1n);
    if (value === false || value === 'false' || value === 0 || value === '0') return word(0n);
    throw new Error('bool must be true or false');
  }
  const uintMatch = /^uint(\d+)?$/.exec(type);
  if (uintMatch) {
    const bits = uintMatch[1] ? Number(uintMatch[1]) : 256;
    if (bits < 8 || bits > 256 || bits % 8 !== 0) throw new Error(`invalid integer width: ${type}`);
    return word(parseUint(value, bits));
  }
  const intMatch = /^int(\d+)?$/.exec(type);
  if (intMatch) {
    const bits = intMatch[1] ? Number(intMatch[1]) : 256;
    if (bits < 8 || bits > 256 || bits % 8 !== 0) throw new Error(`invalid integer width: ${type}`);
    return word(parseIntBits(value, bits));
  }
  const bytesMatch = /^bytes(\d+)$/.exec(type);
  if (bytesMatch) {
    const size = Number(bytesMatch[1]);
    if (size < 1 || size > 32) throw new Error(`invalid bytes width: ${type}`);
    const bytes = hexToBytes(String(value));
    if (bytes.length > size) throw new Error(`${type} value is too long`);
    const padded = new Uint8Array(32);
    padded.set(bytes);
    return bytesToHex(padded);
  }
  throw new Error(`unsupported type: ${type}`);
}

function isDynamic(type: string): boolean {
  return type === 'string' || type === 'bytes' || type.endsWith('[]');
}

function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) throw new Error('expected JSON array');
    return parsed;
  }
  throw new Error('expected array');
}

function dynamicValue(type: string, value: unknown): string {
  if (type === 'string') {
    const bytes = new TextEncoder().encode(String(value));
    return word(BigInt(bytes.length)) + padRight(bytes);
  }
  if (type === 'bytes') {
    const bytes = value instanceof Uint8Array ? value : hexToBytes(String(value));
    return word(BigInt(bytes.length)) + padRight(bytes);
  }
  if (type.endsWith('[]')) {
    const child = type.slice(0, -2);
    const items = asArray(value);
    return word(BigInt(items.length)) + encodeSequence(items.map(() => child), items);
  }
  throw new Error(`unsupported dynamic type: ${type}`);
}

export function encodeParameters(inputs: AbiParameter[], values: unknown[]): string {
  return encodeSequence(inputs.map((input) => input.type), values);
}

function encodeSequence(types: string[], values: unknown[]): string {
  if (types.length !== values.length) throw new Error(`expected ${types.length} arguments, got ${values.length}`);
  const headSize = types.length * 32;
  let head = '';
  let tail = '';
  for (let i = 0; i < types.length; i += 1) {
    const type = types[i];
    if (isDynamic(type)) {
      const offset = headSize + tail.length / 2;
      head += word(BigInt(offset));
      tail += dynamicValue(type, values[i]);
    } else {
      head += staticWord(type, values[i]);
    }
  }
  return head + tail;
}

export function parseAbi(text: string): Abi {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) throw new Error('ABI must be a JSON array');
  const abi: Abi = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') throw new Error('ABI entry must be an object');
    const candidate = entry as AbiEntry;
    if (typeof candidate.type !== 'string') throw new Error('ABI entry is missing type');
    abi.push(candidate);
  }
  return abi;
}

export function findFunction(abi: Abi, name: string): AbiEntry {
  const matches = abi.filter((entry) => entry.type === 'function' && entry.name === name);
  if (matches.length === 0) throw new Error(`function not found: ${name}`);
  if (matches.length > 1) throw new Error(`function is overloaded: ${name}`);
  return matches[0];
}

function selectorFor(entry: AbiEntry): string {
  const inputs = entry.inputs ?? [];
  const signature = `${entry.name}(${inputs.map((input) => input.type).join(',')})`;
  return bytesToHex(keccak256(new TextEncoder().encode(signature)).slice(0, 4));
}

export function encodeFunction(abi: Abi, name: string, args: unknown[]): string {
  const entry = findFunction(abi, name);
  const inputs = entry.inputs ?? [];
  return `0x${selectorFor(entry)}${encodeParameters(inputs, args)}`;
}
