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


## Product media (Cloudflare R2)
The admin supports multiple JPG/PNG/WebP images and MP4 videos per product. Binary files live in Cloudflare R2; Supabase stores metadata and public URLs in `public.product_media`.

### One-time Cloudflare setup
1. In Cloudflare Dashboard, create an R2 bucket named `banjir-discount-media`.
2. Enable public access for the bucket using a custom domain (recommended) or the R2.dev public URL. Copy the public base URL without a trailing slash.
3. Open **Workers & Pages → banjir-discount → Settings → Bindings** and add an R2 bucket binding:
   - Variable name: `PRODUCT_MEDIA`
   - Bucket: `banjir-discount-media`
4. In **Workers & Pages → banjir-discount → Settings → Variables and Secrets**, add:
   - `MEDIA_PUBLIC_BASE_URL`: the public base URL from step 2 (for example, `https://media.example.com`; replace with your actual domain).
   - `SUPABASE_PUBLISHABLE_KEY`: the project's publishable key (not a service-role/secret key).
5. Save and redeploy the Pages project so the Functions binding and variables are available.

### Media limits
- Images: JPG, PNG, WebP, maximum 10 MB per file.
- Videos: MP4, maximum 100 MB per file.
- The admin upload endpoint verifies the Supabase session and the `admin`/`editor` role before writing or deleting objects in R2.
- Public visitors can read media through the configured public R2 domain. Never place R2 access keys or Supabase service-role keys in browser code.

### Database
Apply `supabase/migrations/20261206120000_create_product_media.sql` to the Supabase project. The `product_media` table stores media type, public URL, object key, MIME type, and display order. RLS allows public reads only when the related product is published; media management is restricted to admin/editor profiles.
