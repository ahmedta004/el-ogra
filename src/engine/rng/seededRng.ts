/** All consumers use the half-open interval [0, 1). Never use this for secrets. */
export interface RandomSource {
  next(): number;
}

export const RANDOM_ALGORITHM = 'mulberry32-v1' as const;
export interface RandomSnapshot {
  readonly algorithm: typeof RANDOM_ALGORITHM;
  readonly state: number;
  readonly draws: number;
}
export type RandomStep = (snapshot: RandomSnapshot) => { value: number; snapshot: RandomSnapshot };

export const RANDOM_STREAMS = ['generation', 'encounter', 'dialogue'] as const;
export type RandomStream = typeof RANDOM_STREAMS[number];
export type TripRandomState = Readonly<Record<RandomStream, RandomSnapshot>>;

const UINT32_SIZE = 0x100000000;
const isUint32 = (value: number) => Number.isInteger(value) && value >= 0 && value < UINT32_SIZE;

function assertSnapshot(snapshot: RandomSnapshot): void {
  if (snapshot.algorithm !== RANDOM_ALGORITHM || !isUint32(snapshot.state) ||
      !Number.isSafeInteger(snapshot.draws) || snapshot.draws < 0) {
    throw new Error('Invalid or unsupported random snapshot.');
  }
}

/** Stable namespace derivation reads every digit of a safe integer, including timestamp high bits. */
export function deriveRandomSnapshot(seed: number, namespace: string): RandomSnapshot {
  if (!Number.isSafeInteger(seed)) throw new Error('Trip seed must be a safe integer.');
  let hash = 2166136261;
  for (const char of `${seed}:${namespace}`) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  }
  return { algorithm: RANDOM_ALGORITHM, state: hash >>> 0, draws: 0 };
}

/** Versioned 32-bit integer arithmetic: exact across supported JS engines. */
export const advanceRandom: RandomStep = (snapshot) => {
  assertSnapshot(snapshot);
  if (snapshot.draws === Number.MAX_SAFE_INTEGER) throw new Error('Random draw counter exhausted.');
  const state = (snapshot.state + 0x6d2b79f5) >>> 0;
  let z = state;
  z = Math.imul(z ^ (z >>> 15), z | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return {
    value: ((z ^ (z >>> 14)) >>> 0) / UINT32_SIZE,
    snapshot: { algorithm: RANDOM_ALGORITHM, state, draws: snapshot.draws + 1 },
  };
};

export function createTripRandomState(seed: number): TripRandomState {
  return {
    generation: deriveRandomSnapshot(seed, 'generation'),
    encounter: deriveRandomSnapshot(seed, 'encounter'),
    dialogue: deriveRandomSnapshot(seed, 'dialogue'),
  };
}

/** Standalone source for deterministic generation, preview and snapshot restoration. */
export class SeededRng implements RandomSource {
  private cursor: RandomSnapshot;

  constructor(seedOrSnapshot: number | RandomSnapshot, namespace = 'generation') {
    this.cursor = typeof seedOrSnapshot === 'number'
      ? deriveRandomSnapshot(seedOrSnapshot, namespace) : { ...seedOrSnapshot };
    assertSnapshot(this.cursor);
  }

  next(): number {
    const result = advanceRandom(this.cursor);
    this.cursor = result.snapshot;
    return result.value;
  }

  snapshot(): RandomSnapshot {
    return { ...this.cursor };
  }
}
