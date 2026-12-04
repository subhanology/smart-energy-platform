import { Prisma, ReadingStatus } from '@prisma/client';

type Decimal = Prisma.Decimal;

export interface SeriesRow {
  id: string;
  readingValue: Decimal;
  status: ReadingStatus;
  /** Reviewer approved this reading as a new starting point (meter reset or replacement). */
  isBaseline: boolean;
  consumption: Decimal | null;
  previousReadingId: string | null;
}

export interface SeriesPatch {
  id: string;
  status: ReadingStatus;
  consumption: Decimal | null;
  previousReadingId: string | null;
}

/**
 * Decides whether a reading that is about to be saved is plausible, given its nearest
 * VALID neighbours in time. Meters are cumulative, so values must never go down over time.
 */
export function classifyReading(
  value: Decimal,
  previousValid?: { readingValue: Decimal } | null,
  nextValid?: { readingValue: Decimal } | null,
): 'VALID' | 'NEEDS_REVIEW' {
  if (previousValid && value.lt(previousValid.readingValue)) return 'NEEDS_REVIEW';
  if (nextValid && value.gt(nextValid.readingValue)) return 'NEEDS_REVIEW';
  return 'VALID';
}

const sameDecimal = (a: Decimal | null, b: Decimal | null) => (a === null || b === null ? a === b : a.equals(b));

/**
 * Single source of truth for consumption. Pass ALL of a meter's non-rejected readings ordered
 * by `readingAt` ascending; get back only the rows whose stored fields must change.
 *
 *  - Only VALID readings form the series. NEEDS_REVIEW readings wait for a human decision.
 *  - consumption = this value - previous VALID value (the first reading is just a baseline).
 *  - If a VALID reading is lower than its predecessor it is demoted to NEEDS_REVIEW, unless a
 *    reviewer already approved it as a baseline - then it starts a new segment (consumption null).
 *    So consumption can never be negative, whatever order edits and approvals happen in.
 */
export function computeSeries(rows: SeriesRow[], multiplier: Decimal = new Prisma.Decimal(1)): SeriesPatch[] {
  const patches: SeriesPatch[] = [];
  let previous: SeriesRow | null = null;

  for (const row of rows) {
    if (row.status !== 'VALID') continue;

    let desired: SeriesPatch;
    if (!previous) {
      desired = { id: row.id, status: 'VALID', consumption: null, previousReadingId: null };
      previous = row;
    } else if (row.readingValue.lt(previous.readingValue)) {
      if (row.isBaseline) {
        desired = { id: row.id, status: 'VALID', consumption: null, previousReadingId: null };
        previous = row;
      } else {
        desired = { id: row.id, status: 'NEEDS_REVIEW', consumption: null, previousReadingId: null };
        // `previous` is unchanged: the flagged reading is not part of the series.
      }
    } else {
      desired = {
        id: row.id,
        status: 'VALID',
        consumption: row.readingValue.minus(previous.readingValue).mul(multiplier),
        previousReadingId: previous.id,
      };
      previous = row;
    }

    if (
      desired.status !== row.status ||
      !sameDecimal(desired.consumption, row.consumption) ||
      desired.previousReadingId !== row.previousReadingId
    ) {
      patches.push(desired);
    }
  }
  return patches;
}
