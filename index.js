#!/usr/bin/env node
// LeadHarbor MCP server. Thin wrapper over the LeadHarbor listings on RapidAPI.
// You bring your own RapidAPI key (env RAPIDAPI_KEY); RapidAPI handles billing and free tiers.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const KEY = process.env.RAPIDAPI_KEY;

const HOSTS = {
  chart: 'chart-image-and-og-image-api-arabic-and-english.p.rapidapi.com',
  domain: 'domain-intelligence3.p.rapidapi.com',
  email: 'email-verifier38.p.rapidapi.com',
  contacts: 'website-contact-extractor.p.rapidapi.com',
  linkedin: 'linkedin-jobs-search1.p.rapidapi.com',
  youtube: 'youtube-data22.p.rapidapi.com',
};

const fail = (text) => ({ isError: true, content: [{ type: 'text', text }] });
const noKey = () =>
  fail('RAPIDAPI_KEY is not set. Subscribe to the LeadHarbor API on RapidAPI (rapidapi.com/samaanmohammed) and set RAPIDAPI_KEY.');

async function call(api, path, params = {}) {
  if (!KEY) return noKey();
  const url = new URL(`https://${HOSTS[api]}${path}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  try {
    const res = await fetch(url, {
      headers: { 'x-rapidapi-key': KEY, 'x-rapidapi-host': HOSTS[api] },
      signal: AbortSignal.timeout(55000),
    });
    const text = await res.text();
    if (!res.ok) return fail(`HTTP ${res.status}: ${text.slice(0, 500)}`);
    return { content: [{ type: 'text', text }] };
  } catch (e) {
    return fail(String(e?.message || e));
  }
}

// Image endpoints: always request base64 JSON and return MCP image content,
// falling back to the raw JSON text if the shape is unexpected.
async function callImage(path, body) {
  if (!KEY) return noKey();
  try {
    const res = await fetch(`https://${HOSTS.chart}${path}`, {
      method: 'POST',
      headers: {
        'x-rapidapi-key': KEY,
        'x-rapidapi-host': HOSTS.chart,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ ...body, output: 'base64' }),
      signal: AbortSignal.timeout(55000),
    });
    const text = await res.text();
    if (!res.ok) return fail(`HTTP ${res.status}: ${text.slice(0, 500)}`);
    try {
      const json = JSON.parse(text);
      if (json && typeof json.image_base64 === 'string') {
        const meta = { mime: json.mime, width: json.width, height: json.height, bytes: json.bytes };
        return {
          content: [
            { type: 'image', data: json.image_base64, mimeType: json.mime || 'image/png' },
            { type: 'text', text: JSON.stringify(meta) },
          ],
        };
      }
    } catch {
      // fall through to text
    }
    return { content: [{ type: 'text', text }] };
  } catch (e) {
    return fail(String(e?.message || e));
  }
}

const server = new McpServer({ name: 'leadharbor', version: '0.2.0' });

// ---- Flagships -----------------------------------------------------------

const imageOptions = {
  format: z.enum(['png', 'jpeg', 'webp']).optional().describe('Image format (default png)'),
  width: z.number().int().min(200).max(2000).optional().describe('Width in px, 200-2000'),
  height: z.number().int().min(200).max(2000).optional().describe('Height in px, 200-2000'),
  theme: z.enum(['light', 'dark']).optional().describe('Colour theme'),
  background: z.string().optional().describe('Background colour as hex, e.g. "#ffffff"'),
  accent: z.string().optional().describe('Accent colour as hex, e.g. "#c2410c"'),
  direction: z.enum(['auto', 'rtl', 'ltr']).optional().describe('Text direction; use rtl for Arabic'),
  numberLocale: z.enum(['en', 'ar']).optional().describe('Number formatting locale: en or ar'),
};

server.tool(
  'render_chart_image',
  'Use this when you need a finished chart image (bar, line, pie or doughnut) from numbers you already have, in English or Arabic (RTL supported) — e.g. labels ["Jan","Feb","Mar"], datasets [{label:"Signups", data:[120,180,240]}]. Returns the rendered image. It does not fetch or analyse data, and fonts cover Latin and Arabic only. Needs a RapidAPI key subscribed to "Chart Image and OG Image API (Arabic and English)": free 500/month, Pro $9/month for 5,000.',
  {
    type: z.enum(['bar', 'line', 'pie', 'doughnut']).describe('Chart type'),
    title: z.string().optional().describe('Chart title'),
    labels: z.array(z.string()).min(1).max(50).describe('Category labels, up to 50'),
    datasets: z
      .array(
        z.object({
          label: z.string().describe('Series name'),
          data: z.array(z.number()).describe('One number per label, same length as labels'),
        }),
      )
      .min(1)
      .max(5)
      .describe('Data series, up to 5; each data array must match the labels length'),
    ...imageOptions,
  },
  (a) => callImage('/v1/chart', a),
);

server.tool(
  'render_og_card',
  'Use this when you need a social share / Open Graph card image (1200x630 by default) from a title, in English or Arabic (RTL supported) — e.g. title "How we cut churn by 30%", tag "Case study", site "example.com". Returns the rendered image. It does not fetch the page or generate the copy. Needs a RapidAPI key subscribed to "Chart Image and OG Image API (Arabic and English)": free 500/month, Pro $9/month for 5,000.',
  {
    title: z.string().describe('Main headline on the card'),
    tag: z.string().optional().describe('Small label above the title, e.g. "Case study"'),
    subtitle: z.string().optional().describe('Supporting line under the title'),
    site: z.string().optional().describe('Site name or domain shown on the card, e.g. "example.com"'),
    ...imageOptions,
  },
  (a) => callImage('/v1/og', a),
);

server.tool(
  'render_report_card',
  'Use this when you need a KPI report-card image from 1-12 metric tiles, in English or Arabic (RTL supported) — e.g. tiles [{label:"Revenue", value:"$48,200", delta:"+12%"}, {label:"Users", value:"9,340"}]. Returns the rendered image. It does not compute the metrics; pass final values. Needs a RapidAPI key subscribed to "Chart Image and OG Image API (Arabic and English)": free 500/month, Pro $9/month for 5,000.',
  {
    tiles: z
      .array(
        z.object({
          label: z.string().describe('Metric name'),
          value: z.union([z.string(), z.number()]).describe('Metric value as displayed'),
          delta: z.union([z.string(), z.number()]).optional().describe('Optional change indicator, e.g. "+12%"'),
        }),
      )
      .min(1)
      .max(12)
      .describe('KPI tiles, 1-12'),
    ...imageOptions,
  },
  (a) => callImage('/v1/report-card', a),
);

server.tool(
  'domain_report',
  'Use this when you need a full intelligence report on a domain before outreach, onboarding or a security review — e.g. domain "stripe.com". Returns WHOIS, SSL, DNS, tech-stack and trust sections as JSON (or only the sections you name). It reports observable domain signals only; it does not verify a business or a person. Needs a RapidAPI key subscribed to "Domain Intelligence": free 1,000/month, Pro $7/month for 15,000.',
  {
    domain: z.string().describe('Domain or URL, e.g. "stripe.com"'),
    sections: z
      .array(z.enum(['whois', 'ssl', 'dns', 'tech', 'trust']))
      .optional()
      .describe('Limit the report to these sections; omit for all'),
  },
  ({ domain, sections }) =>
    call('domain', '/v1/domain/report', { domain, sections: sections?.join(',') }),
);

server.tool(
  'domain_trust',
  'Use this when you need one cheap trust check on a domain — e.g. before emailing a new lead or accepting a signup from "example.com". Returns a 0-100 heuristic score, risk level and flags. The score rates the domain, not the sender, and is not a verdict on a business. Needs a RapidAPI key subscribed to "Domain Intelligence": free 1,000/month, Pro $7/month for 15,000.',
  { domain: z.string().describe('Domain or URL, e.g. "example.com"') },
  ({ domain }) => call('domain', '/v1/domain/trust', { domain }),
);

// ---- Existing tools (unchanged names and behaviour) ----------------------

server.tool(
  'verify_email',
  'Use this when you need to sanity-check an email address before sending: syntax, typo suggestion, disposable/role/free-provider flags, MX records, SPF/DMARC. MX-only: it never contacts the mailbox, so it cannot confirm an address exists or detect catch-all domains. Needs a RapidAPI key subscribed to the LeadHarbor Email Verifier listing.',
  { email: z.string().describe('Email address to check') },
  ({ email }) => call('email', '/v1/verify', { email }),
);

server.tool(
  'extract_website_contacts',
  'Use this when you need the public contact details a business publishes on its own site: fetches the home/contact/about pages and returns emails, phone numbers and social links found, with an MX check on each email. It does not guess or enrich addresses. Needs a RapidAPI key subscribed to the LeadHarbor Website Contact Extractor listing.',
  { domain: z.string().describe('Domain, e.g. stripe.com') },
  ({ domain }) => call('contacts', '/v1/contacts', { domain }),
);

server.tool(
  'search_linkedin_jobs',
  'Use this when you need current public LinkedIn job postings by keyword and location (logged-out guest endpoint, no login) — e.g. q "data analyst", location "New York". May be rate-limited by LinkedIn under heavy use. Needs a RapidAPI key subscribed to the LeadHarbor LinkedIn Jobs Search listing.',
  {
    q: z.string().describe('Job keywords'),
    location: z.string().optional().describe('Location, e.g. "New York"'),
    limit: z.number().int().min(1).max(50).optional().describe('Max results (default 25)'),
  },
  (a) => call('linkedin', '/v1/linkedin/jobs', a),
);

server.tool(
  'get_linkedin_job',
  'Use this when you have a LinkedIn job id from search_linkedin_jobs and need the full posting details. Needs a RapidAPI key subscribed to the LeadHarbor LinkedIn Jobs Search listing.',
  { id: z.string().describe('LinkedIn job id') },
  ({ id }) => call('linkedin', `/v1/linkedin/job/${encodeURIComponent(id)}`),
);

server.tool(
  'search_youtube',
  'Use this when you need YouTube videos matching a keyword, with titles, channels, views and links. Needs a RapidAPI key subscribed to the LeadHarbor YouTube Data listing.',
  { q: z.string().describe('Search query'), limit: z.number().int().min(1).max(50).optional() },
  (a) => call('youtube', '/v1/youtube/search', a),
);

server.tool(
  'get_youtube_channel',
  'Use this when you need a YouTube channel\'s recent uploads. Needs a RapidAPI key subscribed to the LeadHarbor YouTube Data listing.',
  {
    handle: z.string().describe('@handle, /channel/UC..., /c/name, /user/name, or a full URL'),
    limit: z.number().int().min(1).max(50).optional(),
  },
  (a) => call('youtube', '/v1/youtube/channel', a),
);

server.tool(
  'get_youtube_video',
  'Use this when you need metadata for one YouTube video. Needs a RapidAPI key subscribed to the LeadHarbor YouTube Data listing.',
  { id: z.string().describe('11-char video id or a youtube.com / youtu.be URL') },
  ({ id }) => call('youtube', '/v1/youtube/video', { id }),
);

await server.connect(new StdioServerTransport());
