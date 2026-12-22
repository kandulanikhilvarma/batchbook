# Batchbook

Learn from every company Y Combinator has funded. The data refreshes itself every Monday.

**Open it: [batchbook-three.vercel.app](https://batchbook-three.vercel.app)** or the [GitHub Pages copy](https://kandula.studio/batchbook/)

![Batchbook home page: every YC company as one square, grouped by year](docs/home.png)

Batchbook is an independent project. It is not affiliated with or endorsed by Y Combinator.

## What is in it

Study companies:

- **Explore**: search 6,400+ companies by batch, industry, status, market, font or website tool.
- **Company pages**: what the product does, why and how the founders say they built it, the pitch at launch next to the pitch now, homepage design and tools, and which similar companies came before and after.
- **Markets**: 134 markets, each with who entered, how the older companies ended up, who went furthest and who closed.
- **Patterns**: what repeats across batches and homepages, including how companies ask people to start.
- **Teardowns**: how 12 companies started, what they built first and what to borrow. Each claim links to its source.
- **This week**: new companies, exits, closures and rewritten pitches.

Find an idea:

- **Idea briefs**: 24 starting points with the problem, a first version, the biggest risk and a test to run this week. AI wrote them and nobody has proven them.
- **Second chances**: companies that closed, next to recent ones working on something close.
- **Open gaps**: a map of who companies serve against how their product works, showing the rare pairings.
- **How founders found theirs**: reasons for starting, in the founders' own words, grouped by where the idea came from.
- **Idea lab**: test an idea against every YC company, work backwards from any company in six ways, or ask for a random idea.
- **Notebook**: your ideas, saved companies and notes, with a side-by-side comparison and a Markdown download.

The Idea lab and Notebook run in your browser. What you type is not uploaded, and clearing your browser data deletes it, so download a backup.

## How the weekly update works

[`site.yml`](.github/workflows/site.yml) runs every Monday at 06:17 UTC:

1. Collect companies, Launch HN posts and YC blog headlines.
2. Read each active company's homepage.
3. Compare with last week and record what changed.
4. Run the tests and build the site.
5. Commit the data and publish.

If a source returns bad data, the job stops and the last good version stays online. To run it by hand, open **Actions → Update and publish → Run workflow**.

## Run it yourself

You need Node 22 or later. There is nothing to install.

```sh
node scripts/build.mjs   # build the site into dist/
node scripts/serve.mjs   # open http://localhost:4173
node --test              # run the tests
node scripts/update.mjs  # refresh companies, launch posts and news
node scripts/scan-all.mjs # re-read every homepage (takes several minutes)
```

| Setting | Use |
| --- | --- |
| `BASE_PATH` | Folder the site is served from, such as `/batchbook` |
| `SITE_URL` | Public address used in the sitemap, feed and canonical links |
| `REPO_URL` | Repository linked from the footer |

## Sources and limits

| Data | Source |
| --- | --- |
| Company facts | [yc-oss/api](https://github.com/yc-oss/api), a public copy of the YC directory |
| Founder stories | Short excerpts from Launch HN posts through the [HN Search API](https://hn.algolia.com/api) |
| Homepage design | Each company's public homepage, read by BatchbookBot, which obeys `robots.txt` |
| Product points | Section headings on each company's homepage |
| Teardowns | Written by AI from the sources listed on each page |
| Idea briefs | Written by AI from the patterns in this data, in [`content/ideas.json`](content/ideas.json) |

- YC rarely says why it funded a company, so Batchbook shows the founders' own reasons instead.
- LinkedIn does not allow copying posts, so company pages link to them.
- Founder excerpts are picked by software. Read the full post before relying on one.
- Markets, gaps and similar companies are matched on words and tags. Some companies are missed or misplaced, and an empty gap may be empty for a good reason.
- Tools found on a homepage run the website, not necessarily the product.

To correct a record or remove your company's homepage data, open an issue.

## License

The code is [MIT](LICENSE). The files in `data/` describe other people's companies and quote their public posts. Those rights stay with their owners, and the MIT license does not cover them.
