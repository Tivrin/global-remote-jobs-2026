# Contributing to Global Remote & UAE/GCC Jobs (2026)

Thanks for helping keep this live board of Remote Worldwide, UAE/GCC, and international roles accurate and high-signal!

## How Listings Work

Listings in `README.md` and `data/jobs.json` are regenerated daily by [`scripts/update_jobs.mjs`](scripts/update_jobs.mjs) from live verified employer career portals indexed on [Tivrin](https://tivrin.com).

## Ways to Contribute

1. **Report expired, inaccurate, or off-topic listings**: Open an issue with the employer and role title so we can tighten the automated curation rules in `scripts/update_jobs.mjs`.
2. **Suggest a remote-first or international employer**: Open an issue with the company's official career portal URL.
3. **Improve the updater script**: Pull requests improving regional coverage, visa-sponsorship labels, or pay formatting in `scripts/update_jobs.mjs` are welcome.

## Local Testing

Requires Node.js 20+:

```bash
node scripts/update_jobs.mjs
```

## Contact

Questions or partnership inquiries: [team@tivrin.com](mailto:team@tivrin.com) · [support@tivrin.com](mailto:support@tivrin.com)
