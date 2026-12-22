# Batchbook: product spec

Date: 2026-12-22. Status: approved.

## Purpose

Help a builder learn from every company Y Combinator has funded: what it makes, why the
founders started, how they built it, what the product site looks like, and what changed this week.

## Pages

| Page | Job |
|---|---|
| Home | A wall of every company by batch, three daily prompts and the week's changes |
| Explore | Search and filter all companies; save favourites in the browser |
| Company | Facts, product points, founder story, pitch then and now, homepage design, stack, links, what came before and after, private notes |
| Markets | Each market's entries by year, outcomes, leaders, closures and neighbours |
| Patterns | Trends by batch, industry, font, colour, stack and call to action |
| Teardowns | 12 researched deep dives, every claim linked to a source |
| This Week | New companies, exits, shutdowns, changed pitches, new launches |
| Ideas | 24 briefs, filtered by where the idea came from and who it suits |
| Second chances | Closed companies beside recent ones in the same market |
| Open gaps | Approaches against fields, coloured by actual count over expected count |
| Origins | Founder quotes grouped by where the idea came from |
| Idea Lab | Test an idea, work backwards from a company, or get a random one |
| Notebook | Ideas, notes and comparisons kept in browser storage, with export and restore |

## Sources and rules

| Source | Used for | Rule |
|---|---|---|
| yc-oss/api | Company facts | Keep facts, one-liners and derived keywords. Do not republish long descriptions |
| Hacker News (Algolia API) | Founder "Launch HN" posts | One short excerpt per question, linked to the post |
| Company homepages | Design, stack, links, up to eight section headings | Obey robots.txt, identify as BatchbookBot, root page and two stylesheets only |
| YC blog RSS | Headlines | Title and link only |
| ycombinator.com, LinkedIn | Nothing copied | Link out only; their terms ban scraping |

Never state why YC funded a company unless a cited source says so. Label automated output as automated.

## Weekly update

GitHub Actions, Mondays. Fetch, validate, compare with last week, test, commit, deploy.
If the company list shrinks by more than 5% or loses required fields, the run fails and the
previous data stays live. A homepage that fails to load keeps its last good record.

## Architecture

Node 22, no runtime dependencies. `scripts/` turns sources into JSON in `data/`;
`scripts/build.mjs` turns JSON into static HTML in `dist/`. Search, the Idea Lab and the Notebook run in the
browser, so there is no server, database or API key to maintain.

`site/lexicon.js` names the approaches and fields. The build and the browser both load it, so the
map and the Idea Lab always agree. `scripts/lib/ideas.mjs` finds gaps, second chances and lineages,
and `scripts/lib/markets.mjs` measures markets. The Monday run recalculates all of them. The briefs
in `content/ideas.json` change only when someone edits them.

## Look

Drawn from YC and the products it funds: warm off-white, near-black ink, one orange accent,
plain grotesk type, dense data. No YC logo, and every page says the project is unofficial.
