// Prefixes links with the site's base path (needed only when hosted under /<repo>/).
export const url = (path = '') => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${path}`;

// Today's date in Adelaide as YYYY-MM-DD (the build server runs in UTC).
export const todayAdelaide = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Adelaide' }).format(new Date());

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);

// Front-matter dates are UTC midnight, so format in UTC to avoid shifting the day.
export const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-AU', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
