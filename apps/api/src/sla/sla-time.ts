/**
 * Business-calendar time math. Working days are ISO weekday numbers
 * (1 = Monday ... 7 = Sunday), matching the seeded calendar format.
 */
export interface WorkingCalendar {
  workingDays?: number[];
  startTime?: string; // "HH:mm"
  endTime?: string; // "HH:mm"
}

function parseHHmm(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const [h, m] = value.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h)) return fallback;
  return h * 60 + (m || 0);
}

function isWorkingDay(date: Date, days: number[]): boolean {
  // JS getDay(): 0 Sunday .. 6 Saturday -> ISO: Monday=1 .. Sunday=7
  const iso = date.getDay() === 0 ? 7 : date.getDay();
  return days.includes(iso);
}

/** Add raw minutes (calendar-independent). */
export function addMinutes(start: Date, minutes: number): Date {
  return new Date(start.getTime() + minutes * 60_000);
}

/**
 * Add working minutes, skipping non-working days and hours. If the calendar is
 * absent or invalid, falls back to raw elapsed minutes.
 */
export function addBusinessMinutes(start: Date, minutes: number, calendar?: WorkingCalendar | null): Date {
  const days = calendar?.workingDays?.length ? calendar.workingDays : [1, 2, 3, 4, 5];
  const dayStart = parseHHmm(calendar?.startTime, 9 * 60);
  const dayEnd = parseHHmm(calendar?.endTime, 17 * 60);
  const workdayLength = dayEnd - dayStart;
  if (workdayLength <= 0) return addMinutes(start, minutes);

  const cursor = new Date(start);
  let remaining = minutes;

  // Advance to the next working window if we start outside one.
  const advanceToWindow = (d: Date) => {
    while (!isWorkingDay(d, days)) {
      d.setDate(d.getDate() + 1);
      d.setHours(0, 0, 0, 0);
    }
    const minutesOfDay = d.getHours() * 60 + d.getMinutes();
    if (minutesOfDay < dayStart) {
      d.setHours(Math.floor(dayStart / 60), dayStart % 60, 0, 0);
    } else if (minutesOfDay >= dayEnd) {
      d.setDate(d.getDate() + 1);
      d.setHours(Math.floor(dayStart / 60), dayStart % 60, 0, 0);
      while (!isWorkingDay(d, days)) {
        d.setDate(d.getDate() + 1);
      }
    }
  };

  advanceToWindow(cursor);

  while (remaining > 0) {
    const minutesOfDay = cursor.getHours() * 60 + cursor.getMinutes();
    const leftInDay = dayEnd - minutesOfDay;
    if (leftInDay <= 0) {
      cursor.setDate(cursor.getDate() + 1);
      cursor.setHours(Math.floor(dayStart / 60), dayStart % 60, 0, 0);
      while (!isWorkingDay(cursor, days)) cursor.setDate(cursor.getDate() + 1);
      continue;
    }
    const consume = Math.min(remaining, leftInDay);
    cursor.setTime(cursor.getTime() + consume * 60_000);
    remaining -= consume;
    if (remaining > 0) {
      cursor.setDate(cursor.getDate() + 1);
      cursor.setHours(Math.floor(dayStart / 60), dayStart % 60, 0, 0);
      while (!isWorkingDay(cursor, days)) cursor.setDate(cursor.getDate() + 1);
    }
  }
  return cursor;
}
