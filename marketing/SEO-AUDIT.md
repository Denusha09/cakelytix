# SEO audit and keyword research

**Status:** Portfolio-level review of the repository and a set of unvalidated keyword hypotheses. This is not a live technical crawl, Search Console report, keyword-volume study or ranking audit. Search volumes, difficulty scores and rankings are intentionally not invented.

## Current foundation

- The application has a single HTML entry point with a page title, description, viewport and theme colour.
- The application already contains product discovery and occasion-led gallery experiences that can support useful landing-page content.
- The repository now includes social-sharing metadata and a `robots.txt` file.
- The application is a client-rendered single-page experience. Search engine rendering and index coverage must be tested on a deployed, publicly accessible version.
- No verified public production domain was provided. Therefore this change does not add a guessed canonical URL or sitemap URL.
- A transactional admin analytics endpoint exists, but it does not provide search impressions, keyword positions, organic sessions or campaign attribution.

## Findings and recommended actions

| Priority | Finding | Action | Status |
| --- | --- | --- | --- |
| High | Existing title/description did not foreground local custom-cake intent | Updated title and description around custom cakes, design and ordering; review against real brand voice | Implemented in repository |
| High | Social link previews had no dedicated Open Graph/Twitter description | Added share metadata using the same factual positioning; verify preview after deployment | Implemented in repository |
| High | No crawler guidance file was present in the inspected public root | Added permissive public-page crawl guidance and exclusions for account/staff/admin routes | Implemented in repository |
| High | No production hostname was confirmed | Configure canonical URL, sitemap and business structured-data URL after domain approval | Blocked on verified domain |
| Medium | Single-page app route rendering may affect crawler discovery | Test important routes with URL inspection and rendered HTML; consider prerendering/SSR if required | Future validation |
| Medium | Search intent and local language preferences are not supported by data yet | Validate terms with customer interviews, Search Console and an appropriate keyword tool | Research required |
| Medium | Local business details are configuration assumptions | Verify address/service area, contact, opening hours and eligibility before publishing schema or profiles | Owner verification required |
| Ongoing | Image alternative text, performance and accessibility vary by page/content | Audit key landing pages, meaningful alt text, Core Web Vitals and mobile usability | Manual audit required |

## Keyword hypotheses

These are starting points for research, not verified search-volume terms or guaranteed traffic opportunities. Search intent and local wording require validation with Trincomalee customers and current search data.

| Theme | Example query hypothesis | Likely intent | Recommended content |
| --- | --- | --- | --- |
| Local custom cakes | custom cakes in Trincomalee | Local commercial | Custom cake service page with confirmed service area and ordering steps |
| Local celebration cakes | birthday cake Trincomalee | Occasion-led local | Birthday collection with actual designs, lead times and enquiry path |
| Personalised design | design a custom cake online Sri Lanka | Product/transactional | Explain the design experience, estimate limits and confirmation process |
| Wedding cakes | wedding cakes in Trincomalee | High-consideration | Wedding cake planning page, only if service is genuinely offered |
| Delivery | cake delivery Trincomalee | Local transactional | Accurate delivery area, fees, timing and availability |
| Inspiration | cake ideas for birthdays Sri Lanka | Informational | Curated inspiration with original/permission-cleared images and useful captions |

Do not target a term solely because it appears in this table. Confirm actual service availability and demand first; avoid doorway pages or near-duplicate occasion pages.

## On-page recommendations

1. Give each important indexable route a distinct, descriptive title and concise description where the rendering architecture permits.
2. Use one clear page heading, descriptive subheadings, useful internal links and original customer-focused copy.
3. Include accurate product imagery, descriptive alternative text and optimised image sizes.
4. State location, coverage, lead time and pricing caveats consistently across landing page and checkout.
5. Add a verified canonical URL and XML sitemap only after the public domain and preferred URL format are established.
6. Add structured data only for factual, publicly verified business details; test it and keep it consistent with visible content.
7. Check indexability, robots directives, redirects, mobile usability and rendered content after deployment.

## Measurement and next steps

Set up the verified domain in an appropriate search performance tool, submit a validated sitemap, and record a dated baseline. Review queries, landing pages, clicks, impressions and indexing issues over an agreed period. Pair search data with meaningful business outcomes while acknowledging that attribution is imperfect. Revisit this audit with evidence rather than filling in assumed volumes or rankings.
