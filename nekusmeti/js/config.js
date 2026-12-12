/**
 * Configuration for "Баница с НЕкъсмети".
 * Edit these values when integrating into your dtraykov.me repository.
 */
export const CONFIG = {
  // New Year's midnight in Bulgarian time (EET = UTC+2).
  // Before this timestamp, visitors only see the countdown + submission form.
  unlockAt: '2027-01-01T00:00:00+02:00',

  // Displayed year on the page and share cards.
  targetYear: 2027,

  // Secret query parameter value for owner preview before midnight:
  // e.g. https://dtraykov.me/nekusmeti/?preview=tava
  // (Preview controls are also automatically enabled on localhost / 127.0.0.1.)
  previewKey: 'tava',

  // Deployed Cloudflare Worker URL that proxies suggestions to GitHub Issues.
  // Example: 'https://nekusmeti-submit.your-subdomain.workers.dev'
  // Leave empty while developing locally to see a friendly demo/fallback state.
  workerUrl: 'https://nekusmeti-submit.dtraykov94.workers.dev',

  // Your GitHub repository (used for the optional fallback link if workerUrl is empty).
  githubRepo: 'dilyantraykov/dilyantraykov.github.io',

  // Watermark shown at the bottom of generated share cards.
  siteDisplayUrl: 'dtraykov.me/nekusmeti',

  // Path to the fortunes JSON relative to index.html.
  fortunesPath: './data/fortunes.json',

  // Validation limits for visitor submissions.
  minFortuneLength: 10,
  maxFortuneLength: 220,
  maxAuthorLength: 40,
  submitCooldownMs: 30_000,
};
