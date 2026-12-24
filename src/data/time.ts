const HOUR = 3_600_000;

// DHMZ Croatian observations use civil time; European observations use UTC.
// EU clocks change at 01:00 UTC on the last Sundays of March and October.
function zagrebOffset(utc: number) {
  const year = new Date(utc).getUTCFullYear();
  const lastSunday = (month: number) => {
    const end = Date.UTC(year, month + 1, 0, 1);
    return end - new Date(end).getUTCDay() * 24 * HOUR;
  };
  return utc >= lastSunday(2) && utc < lastSunday(9) ? 2 * HOUR : HOUR;
}

export function zagrebDate(utc = Date.now()) {
  return new Date(utc + zagrebOffset(utc)).toISOString().slice(0, 10);
}

export function zagrebHour(utc: number) {
  return new Date(utc + zagrebOffset(utc)).getUTCHours();
}

export function measurement(date: string, hour: string, eu = false): number {
  const parts = /^(\d{1,2})\.(\d{1,2})\.(\d{4})\.?$/.exec(date);
  if (!parts || !/^\d{1,2}$/.test(hour) || +hour > 23) throw Error('Invalid timestamp');
  const [, d, m, y] = parts;
  const time = Date.UTC(+y, +m - 1, +d, +hour);
  if (+y < 2000 || new Date(time).getUTCMonth() !== +m - 1) throw Error('Invalid date');
  if (eu) return time;
  // With no explicit offset available prefer the earlier instant at fall-back.
  const utc = time - zagrebOffset(time - 2 * HOUR);
  if (utc + zagrebOffset(utc) !== time) throw Error('Non-existent local hour');
  return utc;
}

export function forecastDate(value: string) {
  const fields = /^(\d\d)(\d\d)(\d\d)$/.exec(value);
  if (!fields) throw Error('Invalid forecast date');
  return zagrebDate(measurement(fields[1] + '.' + fields[2] + '.20' + fields[3], '12'));
}
