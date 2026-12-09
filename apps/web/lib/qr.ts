/**
 * QR Code, byte mode, error correction M, versions 1–20.
 * Enough for an otpauth URI. No extra package.
 */

const ECC_PER_BLOCK = [
  0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26,
  26,
];

const ECC_BLOCKS = [
  0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16,
];

const ALIGNMENT: number[][] = [
  [],
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
  [6, 28, 50],
  [6, 30, 54],
  [6, 32, 58],
  [6, 34, 62],
  [6, 26, 46, 66],
  [6, 26, 48, 70],
  [6, 26, 50, 74],
  [6, 30, 54, 78],
  [6, 30, 56, 82],
  [6, 30, 58, 86],
  [6, 34, 62, 90],
];

const FORMAT_GENERATOR = 0x537;
const VERSION_GENERATOR = 0x1f25;
const FORMAT_MASK = 0x5412;

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);

function buildField() {
  let value = 1;
  for (let index = 0; index < 255; index += 1) {
    EXP[index] = value;
    LOG[value] = index;
    value <<= 1;
    if (value >= 256) {
      value ^= 0x11d;
    }
  }
  for (let index = 255; index < 512; index += 1) {
    EXP[index] = EXP[index - 255];
  }
}

buildField();

function gfMul(left: number, right: number): number {
  if (left === 0 || right === 0) {
    return 0;
  }
  return EXP[LOG[left] + LOG[right]];
}

function rsDivisor(degree: number): number[] {
  let result = [1];
  let root = 1;
  for (let index = 0; index < degree; index += 1) {
    result = polyMul(result, [1, root]);
    root = gfMul(root, 0x02);
  }
  return result;
}

function polyMul(left: number[], right: number[]): number[] {
  const result = new Array<number>(left.length + right.length - 1).fill(0);
  for (let i = 0; i < left.length; i += 1) {
    for (let j = 0; j < right.length; j += 1) {
      result[i + j] ^= gfMul(left[i], right[j]);
    }
  }
  return result;
}

function rsRemainder(data: number[], divisor: number[]): number[] {
  const result = new Array<number>(divisor.length - 1).fill(0);
  for (const byte of data) {
    const factor = byte ^ result[0];
    result.shift();
    result.push(0);
    for (let index = 0; index < result.length; index += 1) {
      result[index] ^= gfMul(divisor[index + 1], factor);
    }
  }
  return result;
}

function bitCount(value: number): number {
  let bits = 0;
  while (value > 0) {
    bits += 1;
    value >>= 1;
  }
  return bits;
}

function bch(data: number, dataBits: number, generator: number): number {
  const degree = bitCount(generator) - 1;
  let value = data << degree;
  for (let index = dataBits - 1; index >= 0; index -= 1) {
    if (((value >> (index + degree)) & 1) !== 0) {
      value ^= generator << index;
    }
  }
  return (data << degree) | value;
}

function sizeFor(version: number): number {
  return 17 + version * 4;
}

function dataCapacity(version: number): number {
  const modules = countDataModules(version);
  const raw = Math.floor(modules / 8);
  const ec = ECC_PER_BLOCK[version] * ECC_BLOCKS[version];
  return raw - ec;
}

function countDataModules(version: number): number {
  const size = sizeFor(version);
  const functionModule = markFunctions(version);
  let count = 0;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (!functionModule[y][x]) {
        count += 1;
      }
    }
  }
  return count;
}

function chooseVersion(byteLength: number): number {
  for (let version = 1; version <= 20; version += 1) {
    const header = version < 10 ? 4 + 8 : 4 + 16;
    const capacity = dataCapacity(version) * 8;
    if (header + byteLength * 8 <= capacity) {
      return version;
    }
  }
  throw new Error("That setup code is too long for a QR symbol.");
}

function encodeBytes(text: string, version: number): number[] {
  const bytes = Array.from(new TextEncoder().encode(text));
  const capacity = dataCapacity(version);
  const bits: number[] = [];
  pushBits(bits, 0b0100, 4);
  pushBits(bits, bytes.length, version < 10 ? 8 : 16);
  for (const byte of bytes) {
    pushBits(bits, byte, 8);
  }
  const limit = capacity * 8;
  const terminator = Math.min(4, limit - bits.length);
  pushBits(bits, 0, terminator);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }
  const data: number[] = [];
  for (let index = 0; index < bits.length; index += 8) {
    let byte = 0;
    for (let shift = 0; shift < 8; shift += 1) {
      byte = (byte << 1) | bits[index + shift];
    }
    data.push(byte);
  }
  const pads = [0xec, 0x11];
  let pad = 0;
  while (data.length < capacity) {
    data.push(pads[pad]);
    pad ^= 1;
  }
  return data;
}

function pushBits(bits: number[], value: number, count: number) {
  for (let index = count - 1; index >= 0; index -= 1) {
    bits.push((value >> index) & 1);
  }
}

function interleave(data: number[], version: number): number[] {
  const blocks = ECC_BLOCKS[version];
  const ecLength = ECC_PER_BLOCK[version];
  const shortCount = blocks - (data.length % blocks);
  const shortLength = Math.floor(data.length / blocks);
  const divisor = rsDivisor(ecLength);
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;
  for (let index = 0; index < blocks; index += 1) {
    const length = shortLength + (index < shortCount ? 0 : 1);
    const block = data.slice(offset, offset + length);
    offset += length;
    dataBlocks.push(block);
    ecBlocks.push(rsRemainder(block, divisor));
  }
  const out: number[] = [];
  const longest = shortLength + 1;
  for (let column = 0; column < longest; column += 1) {
    for (const block of dataBlocks) {
      if (column < block.length) {
        out.push(block[column]);
      }
    }
  }
  for (let column = 0; column < ecLength; column += 1) {
    for (const block of ecBlocks) {
      out.push(block[column]);
    }
  }
  return out;
}

function markFunctions(version: number): boolean[][] {
  const size = sizeFor(version);
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const mark = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < size && y < size) {
      grid[y][x] = true;
    }
  };
  const finder = (ox: number, oy: number) => {
    for (let y = -1; y <= 7; y += 1) {
      for (let x = -1; x <= 7; x += 1) {
        mark(ox + x, oy + y);
      }
    }
  };
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  for (let index = 0; index < size; index += 1) {
    mark(index, 6);
    mark(6, index);
  }
  const centers = ALIGNMENT[version];
  const overlapsFinder = (x: number, y: number) =>
    (x < 9 && y < 9) || (x > size - 10 && y < 9) || (x < 9 && y > size - 10);
  for (const cy of centers) {
    for (const cx of centers) {
      if (overlapsFinder(cx, cy)) {
        continue;
      }
      for (let y = -2; y <= 2; y += 1) {
        for (let x = -2; x <= 2; x += 1) {
          mark(cx + x, cy + y);
        }
      }
    }
  }
  markFormat(grid);
  if (version >= 7) {
    markVersion(grid);
  }
  grid[size - 8][8] = true;
  return grid;
}

function formatSpots(size: number): [number, number][] {
  const spots: [number, number][] = [];
  for (let index = 0; index < 15; index += 1) {
    if (index < 6) {
      spots.push([8, index]);
    } else if (index < 8) {
      spots.push([8, index + 1]);
    } else {
      spots.push([8, size - 15 + index]);
    }
  }
  for (let index = 0; index < 15; index += 1) {
    if (index < 8) {
      spots.push([size - index - 1, 8]);
    } else if (index < 9) {
      spots.push([15 - index - 1 + 1, 8]);
    } else {
      spots.push([15 - index - 1, 8]);
    }
  }
  return spots;
}

function markFormat(grid: boolean[][]) {
  for (const [x, y] of formatSpots(grid.length)) {
    grid[y][x] = true;
  }
}

function markVersion(grid: boolean[][]) {
  const size = grid.length;
  for (let index = 0; index < 18; index += 1) {
    const a = Math.floor(index / 3);
    const b = index % 3;
    grid[a][size - 11 + b] = true;
    grid[size - 11 + b][a] = true;
  }
}

function paintFunctions(modules: boolean[][], version: number) {
  const size = modules.length;
  const finder = (ox: number, oy: number) => {
    for (let y = -1; y <= 7; y += 1) {
      for (let x = -1; x <= 7; x += 1) {
        const px = ox + x;
        const py = oy + y;
        if (px < 0 || py < 0 || px >= size || py >= size) {
          continue;
        }
        const edge = x === -1 || y === -1 || x === 7 || y === 7;
        const ring = x === 0 || y === 0 || x === 6 || y === 6;
        const core = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        modules[py][px] = !edge && (ring || core);
      }
    }
  };
  for (let index = 0; index < size; index += 1) {
    modules[6][index] = index % 2 === 0;
    modules[index][6] = index % 2 === 0;
  }
  finder(0, 0);
  finder(size - 7, 0);
  finder(0, size - 7);
  const centers = ALIGNMENT[version];
  const isFinderZone = (x: number, y: number) =>
    (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8);
  for (const cy of centers) {
    for (const cx of centers) {
      if (isFinderZone(cx, cy)) {
        continue;
      }
      for (let y = -2; y <= 2; y += 1) {
        for (let x = -2; x <= 2; x += 1) {
          const ax = Math.abs(x);
          const ay = Math.abs(y);
          modules[cy + y][cx + x] = ax === 2 || ay === 2 || (x === 0 && y === 0);
        }
      }
    }
  }
  modules[size - 8][8] = true;
}

function drawFormat(modules: boolean[][], mask: number) {
  const bits = bch(mask, 5, FORMAT_GENERATOR) ^ FORMAT_MASK;
  const size = modules.length;
  const bit = (index: number) => ((bits >> index) & 1) === 1;
  for (let index = 0; index < 15; index += 1) {
    const dark = bit(index);
    if (index < 6) {
      modules[index][8] = dark;
    } else if (index < 8) {
      modules[index + 1][8] = dark;
    } else {
      modules[size - 15 + index][8] = dark;
    }
  }
  for (let index = 0; index < 15; index += 1) {
    const dark = bit(index);
    if (index < 8) {
      modules[8][size - index - 1] = dark;
    } else if (index < 9) {
      modules[8][15 - index - 1 + 1] = dark;
    } else {
      modules[8][15 - index - 1] = dark;
    }
  }
}

function drawVersion(modules: boolean[][], version: number) {
  if (version < 7) {
    return;
  }
  const bits = bch(version, 6, VERSION_GENERATOR);
  const size = modules.length;
  for (let index = 0; index < 18; index += 1) {
    const dark = ((bits >> index) & 1) === 1;
    const a = Math.floor(index / 3);
    const b = index % 3;
    modules[a][size - 11 + b] = dark;
    modules[size - 11 + b][a] = dark;
  }
}

function maskBit(mask: number, x: number, y: number): boolean {
  switch (mask) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
  }
}

function placeData(
  modules: boolean[][],
  reserved: boolean[][],
  codewords: number[],
  mask: number,
) {
  const size = modules.length;
  const bits: number[] = [];
  for (const byte of codewords) {
    for (let shift = 7; shift >= 0; shift -= 1) {
      bits.push((byte >> shift) & 1);
    }
  }
  let index = 0;
  let right = size - 1;
  while (right > 0) {
    if (right === 6) {
      right -= 1;
    }
    for (let vert = 0; vert < size; vert += 1) {
      for (let column = 0; column < 2; column += 1) {
        const x = right - column;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;
        if (reserved[y][x]) {
          continue;
        }
        const bit = index < bits.length ? bits[index] === 1 : false;
        modules[y][x] = maskBit(mask, x, y) ? !bit : bit;
        index += 1;
      }
    }
    right -= 2;
  }
}

function penalty(modules: boolean[][]): number {
  const size = modules.length;
  let score = 0;
  const run = (dark: boolean, length: number) => {
    if (length >= 5) {
      score += 3 + (length - 5);
    }
    void dark;
  };
  for (let y = 0; y < size; y += 1) {
    let length = 1;
    for (let x = 1; x < size; x += 1) {
      if (modules[y][x] === modules[y][x - 1]) {
        length += 1;
      } else {
        run(modules[y][x - 1], length);
        length = 1;
      }
    }
    run(modules[y][size - 1], length);
  }
  for (let x = 0; x < size; x += 1) {
    let length = 1;
    for (let y = 1; y < size; y += 1) {
      if (modules[y][x] === modules[y - 1][x]) {
        length += 1;
      } else {
        run(modules[y - 1][x], length);
        length = 1;
      }
    }
    run(modules[size - 1][x], length);
  }
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      const value = modules[y][x];
      if (
        value === modules[y][x + 1] &&
        value === modules[y + 1][x] &&
        value === modules[y + 1][x + 1]
      ) {
        score += 3;
      }
    }
  }
  const pattern = (row: boolean[], index: number) => {
    const bits = [1, 0, 1, 1, 1, 0, 1];
    for (let offset = 0; offset < 7; offset += 1) {
      if (row[index + offset] !== (bits[offset] === 1)) {
        return false;
      }
    }
    return true;
  };
  const lightRun = (row: boolean[], start: number, length: number) => {
    if (start < 0 || start + length > row.length) {
      return false;
    }
    for (let index = 0; index < length; index += 1) {
      if (row[start + index]) {
        return false;
      }
    }
    return true;
  };
  const scanFinder = (row: boolean[]) => {
    for (let index = 0; index <= row.length - 7; index += 1) {
      if (!pattern(row, index)) {
        continue;
      }
      if (lightRun(row, index - 4, 4) || lightRun(row, index + 7, 4)) {
        score += 40;
      }
    }
  };
  for (let y = 0; y < size; y += 1) {
    scanFinder(modules[y]);
  }
  for (let x = 0; x < size; x += 1) {
    scanFinder(modules.map((row) => row[x]));
  }
  let dark = 0;
  for (const row of modules) {
    for (const cell of row) {
      if (cell) {
        dark += 1;
      }
    }
  }
  const percent = Math.abs(Math.floor((dark * 100) / (size * size)) - 50);
  score += Math.floor(percent / 5) * 10;
  return score;
}

/** Dark modules, row-major, without the quiet zone. */
export function qrMatrix(text: string): boolean[][] {
  const version = chooseVersion(new TextEncoder().encode(text).length);
  const codewords = interleave(encodeBytes(text, version), version);
  const reserved = markFunctions(version);
  let best: boolean[][] | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (let mask = 0; mask < 8; mask += 1) {
    const size = sizeFor(version);
    const modules = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
    paintFunctions(modules, version);
    placeData(modules, reserved, codewords, mask);
    drawFormat(modules, mask);
    drawVersion(modules, version);
    const score = penalty(modules);
    if (score < bestScore) {
      bestScore = score;
      best = modules;
    }
  }
  if (!best) {
    throw new Error("The QR symbol could not be built.");
  }
  return best;
}
