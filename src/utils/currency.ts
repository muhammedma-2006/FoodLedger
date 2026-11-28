export function toPaise(amountInInr: number): number {
  if (!Number.isFinite(amountInInr)) return 0;
  return Math.round(amountInInr * 100);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Math.round(paise) / 100;
}

export function addInr(...values: number[]): number {
  const totalPaise = values.reduce((acc, v) => acc + toPaise(v), 0);
  return fromPaise(totalPaise);
}

export function subtractInr(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function formatINR(amount: number, options?: { showDecimalsIfWhole?: boolean; signed?: boolean }): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(toPaise(safe) % 100) === 0;
  const maximumFractionDigits = options?.showDecimalsIfWhole ? 2 : isWhole ? 0 : 2;
  const minimumFractionDigits = options?.showDecimalsIfWhole ? 2 : isWhole ? 0 : 2;

  const formattedAbs = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(Math.abs(safe));

  if (options?.signed) {
    if (toPaise(safe) > 0) return `+${formattedAbs}`;
    if (toPaise(safe) < 0) return `-${formattedAbs}`;
  } else if (toPaise(safe) < 0) {
    return `-${formattedAbs}`;
  }

  return formattedAbs;
}

export function formatEstimateRange(min: number, max: number): string {
  const minPaise = toPaise(min);
  const maxPaise = toPaise(max);
  if (minPaise === maxPaise) {
    return formatINR(min);
  }
  const minStr = formatINR(min);
  const maxFormatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: Math.abs(maxPaise % 100) === 0 ? 0 : 2,
    maximumFractionDigits: Math.abs(maxPaise % 100) === 0 ? 0 : 2,
  }).format(max);
  return `${minStr}–${maxFormatted}`;
}
