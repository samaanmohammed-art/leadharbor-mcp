# leadharbor-mcp

MCP server for the LeadHarbor APIs on RapidAPI. Lets Claude, Cursor and other MCP clients render images, check domains, verify emails and pull jobs/YouTube data — with your own RapidAPI key, so RapidAPI handles billing and free tiers. This server stores nothing.

## Flagship tools

| Tool | What it does | RapidAPI plan |
|---|---|---|
| `render_chart_image` | Bar/line/pie/doughnut chart image from your numbers, English or Arabic (RTL). E.g. labels `["Jan","Feb","Mar"]`, datasets `[{label:"Signups", data:[120,180,240]}]` | Chart Image and OG Image API: **free 500/month**, Pro $9/month for 5,000 |
| `render_og_card` | Social share / OG card image (1200×630 default) from a title, English or Arabic (RTL) | Same listing as above |
| `render_report_card` | KPI report-card image from 1–12 metric tiles, English or Arabic (RTL) | Same listing as above |
| `domain_report` | Full domain report: WHOIS, SSL, DNS, tech stack, trust — e.g. `stripe.com` | Domain Intelligence: **free 1,000/month**, Pro $7/month for 15,000 |
| `domain_trust` | One cheap trust check: 0–100 heuristic score, risk level, flags. Scores the domain, not the sender; not a verdict on a business | Same listing as above |

Image tools return the rendered image directly (PNG/JPEG/WebP, light/dark themes, custom colours). Fonts cover Latin and Arabic only; the tools render what you pass — they do not fetch data or compute metrics.

## More tools

| Tool | What it does |
|---|---|
| `verify_email` | Syntax, typo, disposable/role/free flags, MX, SPF/DMARC. **MX-only**: it never contacts the mailbox, so it cannot confirm an address exists or detect catch-all domains. |
| `extract_website_contacts` | Emails, phones and social links from a site's home/contact/about pages, MX-checked |
| `search_linkedin_jobs` / `get_linkedin_job` | Public LinkedIn job search and detail (logged-out guest endpoint; can be rate-limited by LinkedIn) |
| `search_youtube` / `get_youtube_channel` / `get_youtube_video` | YouTube search, channel uploads, video metadata |

Each tool needs a subscription to its own LeadHarbor listing on RapidAPI; the free tiers above are enough to evaluate the flagships.

## Setup

Subscribe to the listings you want at [rapidapi.com/samaanmohammed](https://rapidapi.com/samaanmohammed), copy your RapidAPI key, then:

```json
{
  "mcpServers": {
    "leadharbor": {
      "command": "npx",
      "args": ["-y", "leadharbor-mcp"],
      "env": { "RAPIDAPI_KEY": "your-rapidapi-key" }
    }
  }
}
```

Listings: [Chart Image and OG Image API (Arabic and English)](https://rapidapi.com/samaanmohammed/api/chart-image-and-og-image-api-arabic-and-english) · [Domain Intelligence](https://rapidapi.com/samaanmohammed/api/domain-intelligence3) · email-verifier38 · website-contact-extractor · linkedin-jobs-search1 · youtube-data22 (all under `rapidapi.com/samaanmohammed`).
