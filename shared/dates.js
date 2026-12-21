// Date helpers shared by all members. All functions accept a Date or an ISO string.
// Calculations use UTC so results do not depend on the browser's time zone.

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

const toDate = (value) => (value instanceof Date ? value : new Date(value));

const utcMidnight = (value) => {
  const d = toDate(value);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};

export function addDays(date, n) {
  return new Date(toDate(date).getTime() + n * DAY_MS);
}

export function addHours(date, n) {
  return new Date(toDate(date).getTime() + n * HOUR_MS);
}

// Whole days between the UTC calendar dates of `earlier` and `later`.
export function daysBetween(earlier, later) {
  return Math.floor((utcMidnight(later) - utcMidnight(earlier)) / DAY_MS);
}

// Calendar age: full years completed on `onDate`.
// A 29 February birthday counts as reached on 1 March in non-leap years.
export function ageInYears(dob, onDate) {
  const birth = toDate(dob);
  const on = toDate(onDate);
  let age = on.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = on.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && on.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age;
}
