# BANJIR DISCOUNT

Website affiliate Shopee & Lazada. Public storefront foundation built for GitHub, Cloudflare Pages, and Supabase free tiers.

## Current status
- Responsive public landing page and navigation
- Category browsing interface
- Catalog area prepared for database integration
- Affiliate disclosure and initial privacy page
- Admin dashboard, Supabase authentication/database, product management, and click analytics are next stages

## Cloudflare Pages deployment
Connect this GitHub repository in Cloudflare Pages:
- Framework preset: None
- Build command: leave empty
- Build output directory: / (or . as shown in the setup UI)

## Security
Never commit Supabase service-role keys or other secrets. Browser-side configuration may use only the Supabase project URL and anon/publishable key with correctly configured Row Level Security policies.

Product prices, stock, ratings, and sales figures must come from verified admin-entered or marketplace-provided data. Do not invent them.
