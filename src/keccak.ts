/**
 * Minimal, dependency-free Keccak-256 (the Ethereum variant, 0x01 domain padding —
 * NOT NIST SHA3-256). Used only to derive 4-byte function selectors from signatures,
 * so correctness is verified against known vectors in the tests. Uses BigInt lanes;
 * speed is irrelevant for short inputs.
 */

const MASK = (1n << 64n) - 1n;
const rotl = (x: bigint, n: bigint): bigint => ((x << n) | (x >> (64n - n))) & MASK;

// Rotation offsets indexed by lane i = x + 5y.
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14].map(BigInt);

const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

function keccakF(s: bigint[]): void {
  for (let round = 0; round < 24; round++) {
    // theta
    const C = new Array<bigint>(5);
    for (let x = 0; x < 5; x++) C[x] = s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20];
    const D = new Array<bigint>(5);
    for (let x = 0; x < 5; x++) D[x] = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1n);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 25; y += 5) s[x + y] ^= D[x];

    // rho + pi
    const B = new Array<bigint>(25).fill(0n);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const i = x + 5 * y;
        const dest = y + 5 * ((2 * x + 3 * y) % 5);
        B[dest] = rotl(s[i], ROT[i]);
      }
    }

    // chi
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const i = x + 5 * y;
        s[i] = B[i] ^ (~B[((x + 1) % 5) + 5 * y] & B[((x + 2) % 5) + 5 * y] & MASK);
      }
    }

    // iota
    s[0] ^= RC[round];
  }
}

export function keccak256(input: Uint8Array): Uint8Array {
  const rate = 136; // bytes (1088 bits)
  const padLen = rate - (input.length % rate);
  const padded = new Uint8Array(input.length + padLen);
  padded.set(input);
  padded[input.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;

  const s = new Array<bigint>(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let j = 0; j < rate / 8; j++) {
      let lane = 0n;
      for (let b = 0; b < 8; b++) lane |= BigInt(padded[off + j * 8 + b]) << BigInt(8 * b);
      s[j] ^= lane;
    }
    keccakF(s);
  }

  const out = new Uint8Array(32);
  for (let j = 0; j < 4; j++) {
    let lane = s[j];
    for (let b = 0; b < 8; b++) {
      out[j * 8 + b] = Number(lane & 0xffn);
      lane >>= 8n;
    }
  }
  return out;
}

export function keccak256Hex(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return Array.from(keccak256(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The 4-byte function selector (8 hex chars) of a Solidity signature. */
export function selector(signature: string): string {
  return keccak256Hex(signature).slice(0, 8);
}
