const SCALE = 12n;
const SCALE_FACTOR = 10n ** SCALE;

function split(raw: string): { negative: boolean; digits: string; fraction: string } {
  const negative = raw.startsWith("-");
  const [whole, fraction = ""] = raw.replace("-", "").split(".");
  return { negative, digits: whole.replace(/^0+(?=\d)/, "") || "0", fraction };
}

export function dec(raw: string): bigint {
  const { negative, digits, fraction } = split(raw);
  const padded = (fraction + "0".repeat(Number(SCALE))).slice(0, Number(SCALE));
  const value = BigInt(digits) * SCALE_FACTOR + BigInt(padded || "0");
  return negative ? -value : value;
}

export function text(value: bigint, places = 2): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const unit = 10n ** BigInt(Number(SCALE) - places);
  const rounded = divRound(abs, unit) * unit;
  const digits = rounded.toString().padStart(Number(SCALE) + 1, "0");
  const point = digits.length - Number(SCALE);
  const whole = digits.slice(0, point);
  const fraction = digits.slice(point, point + places);
  const body = places > 0 ? `${whole}.${fraction}` : whole;
  return negative ? `-${body}` : body;
}

export function money(value: bigint): bigint {
  const unit = 10n ** 10n;
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const rounded = divRound(abs, unit) * unit;
  return negative ? -rounded : rounded;
}

export function add(left: bigint, right: bigint): bigint {
  return left + right;
}

export function sub(left: bigint, right: bigint): bigint {
  return left - right;
}

export function mul(left: bigint, right: bigint): bigint {
  const negative = left < 0n !== right < 0n;
  const product = divRound(abs(left) * abs(right), SCALE_FACTOR);
  return negative ? -product : product;
}

export function div(left: bigint, right: bigint): bigint {
  if (right === 0n) throw new Error("division by zero");
  const negative = left < 0n !== right < 0n;
  const result = divRound(abs(left) * SCALE_FACTOR, abs(right));
  return negative ? -result : result;
}

export function min(left: bigint, right: bigint): bigint {
  return left < right ? left : right;
}

export function max(left: bigint, right: bigint): bigint {
  return left > right ? left : right;
}

export function quant(value: bigint, places: number): bigint {
  const unit = 10n ** BigInt(Number(SCALE) - places);
  const negative = value < 0n;
  const rounded = divRound(abs(value), unit) * unit;
  return negative ? -rounded : rounded;
}

function abs(value: bigint): bigint {
  return value < 0n ? -value : value;
}

function divRound(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder * 2n >= denominator) return quotient + 1n;
  return quotient;
}
