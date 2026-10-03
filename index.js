#!/usr/bin/env node
// LeadHarbor MCP server. Thin wrapper over the 4 LeadHarbor listings on RapidAPI.
// You bring your own RapidAPI key (env RAPIDAPI_KEY); RapidAPI handles billing and free tiers.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const KEY = process.env.RAPIDAPI_KEY;

const HOSTS = {
  email: 'email-verifier38.p.rapidapi.com',
  contacts: 'website-contact-extractor.p.rapidapi.com',
  linkedin: 'linkedin-jobs-search1.p.rapidapi.com',
  youtube: 'youtube-data22.p.rapidapi.com',
};

async function call(api, path, params = {}) {
  if (!KEY) {
    return fail('RAPIDAPI_KEY is not set. Subscribe to the LeadHarbor API on RapidAPI and set RAPIDAPI_KEY.');
  }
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
const fail = (text) => ({ isError: true, content: [{ type: 'text', text }] });

const server = new McpServer({ name: 'leadharbor', version: '0.1.0' });

server.tool(
  'verify_email',
  'Check an email address: syntax, typo suggestion, disposable/role/free-provider flags, MX records, SPF/DMARC. MX-only: it never contacts the mailbox, so it cannot confirm an address exists or detect catch-all domains.',
  { email: z.string().describe('Email address to check') },
  ({ email }) => call('email', '/v1/verify', { email }),
);

server.tool(
  'extract_website_contacts',
  'Fetch a website\'s home/contact/about pages and return emails, phone numbers and social links found, with an MX check on each email.',
  { domain: z.string().describe('Domain, e.g. apify.com') },
  ({ domain }) => call('contacts', '/v1/contacts', { domain }),
);

server.tool(
  'search_linkedin_jobs',
  'Search public LinkedIn job postings (logged-out guest endpoint, no login). May be rate-limited by LinkedIn under heavy use.',
  {
    q: z.string().describe('Job keywords'),
    location: z.string().optional().describe('Location, e.g. "Dubai"'),
    limit: z.number().int().min(1).max(50).optional().describe('Max results (default 25)'),
  },
  (a) => call('linkedin', '/v1/linkedin/jobs', a),
);

server.tool(
  'get_linkedin_job',
  'Get full details of one public LinkedIn job posting by its job id.',
  { id: z.string().describe('LinkedIn job id') },
  ({ id }) => call('linkedin', `/v1/linkedin/job/${encodeURIComponent(id)}`),
);

server.tool(
  'search_youtube',
  'Search YouTube videos by keyword and return titles, channels, views and links.',
  { q: z.string().describe('Search query'), limit: z.number().int().min(1).max(50).optional() },
  (a) => call('youtube', '/v1/youtube/search', a),
);

server.tool(
  'get_youtube_channel',
  'List a YouTube channel\'s recent uploads.',
  {
    handle: z.string().describe('@handle, /channel/UC..., /c/name, /user/name, or a full URL'),
    limit: z.number().int().min(1).max(50).optional(),
  },
  (a) => call('youtube', '/v1/youtube/channel', a),
);

server.tool(
  'get_youtube_video',
  'Get metadata for one YouTube video.',
  { id: z.string().describe('11-char video id or a youtube.com / youtu.be URL') },
  ({ id }) => call('youtube', '/v1/youtube/video', { id }),
);

await server.connect(new StdioServerTransport());
