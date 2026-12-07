# Brackish Freediving

Website for [brackishfreediving.com](https://brackishfreediving.com): courses, coach, and a live events calendar with request-to-book.

- `index.html` home page, `events.html` calendar and events list
- `assets/` styles, script, brand art and photos
- `apps-script/Code.gs` the Google Apps Script behind the "Brackish Schedule" sheet (events, bookings, emails)

Events are managed in the Google Sheet. Pushing to `main` deploys the site on Vercel.

## Workflow
- `staging` branch = preview of the next batch: https://brackish-freediving-git-staging-edmundogarols-projects.vercel.app
- `main` = live site. Merge staging into main only when Edmundo says publish.
