# Brackish Freediving

Website for [brackishfreediving.com](https://brackishfreediving.com): courses, coach, and a live events calendar with request-to-book.

- `index.html` home page, `events.html` calendar and events list
- `assets/` styles, script, brand art and photos
- `apps-script/Code.gs` the Google Apps Script behind the "Brackish Schedule" sheet (events, bookings, emails)
- `apps-script/ArticleViews.gs` second script file in the same sheet: fills the "Article views" tab from Google Analytics every hour (setup steps at the top of the file)

Events are managed in the Google Sheet. Pushing to `main` deploys the site on Vercel.

## Workflow
- `staging` branch = preview of the next batch: https://brackish-freediving-git-staging-edmundogarols-projects.vercel.app
- `main` = live site. Merge staging into main only when Edmundo says publish.

## Google reviews
`api/reviews.js` (Vercel function) reads `GOOGLE_PLACES_KEY` (Vercel env var, key restricted to Places API (New), daily quota capped). Optional `GOOGLE_PLACE_ID`. Cached 24h on Vercel's CDN.

## Journal
`journal/index.html` lists posts (newest first, each card shows category · publish date). Each post is one file, `journal/<slug>.html`, copied from `journal/_template.html`. Styles in `assets/journal.css`.
To add a post: copy the template, fill the placeholders (publish date as "11 Dec 2026" with datetime="2026-12-11" on the byline, card and article:published_time, Manila date), remove its `noindex` line, add a card at the top of the list in `journal/index.html` (and remove the empty-state block for the first post), push to `staging` for review.

Related articles: `assets/journal.js` fills the section at the end of every post from the cards in `journal/index.html`. It picks up to 3 posts that share the most `data-tags` (newest first on a tie), or the newest posts if none match. Give each new card 2 to 5 tags, reusing existing ones; older posts need no edits.

Tags: the same `data-tags` make the filter buttons on the Journal page and the tag links at the end of each post (`/journal/?tag=goggles`). Nothing to update by hand.

Comments: `assets/journal.js` adds the comment section to every post, nothing to add per article. Comments are saved on the sheet's Comments tab as Pending; only Approved ones show. Text in "Your reply (public)" shows under the comment as Coach Edmundo. They are matched by the article's file name, so renaming a post's file detaches its comments. To show a small question above the box on one article, add `data-question="..."` to its `data-related` section. Needs the current `apps-script/Code.gs` deployed.
