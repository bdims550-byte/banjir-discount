const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
const SUPABASE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
const SITE = "https://banjirdiscount.shop";

const xmlEscape = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const day = (value) => { const d = new Date(value); return isNaN(d) ? "" : d.toISOString().slice(0, 10); };

export async function onRequestGet() {
  let rows = [];
  try {
    const response = await fetch(
      SUPABASE_URL + "/rest/v1/articles?select=slug,published_at,updated_at&status=eq.published&order=published_at.desc",
      { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } }
    );
    if (response.ok) rows = await response.json();
  } catch (_) {}
  const urls = ['<url><loc>' + SITE + '/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>'];
  rows.filter((row) => /^[a-z0-9-]{1,170}$/.test(String(row.slug || ""))).forEach((row) => {
    const lastmod = day(row.updated_at || row.published_at);
    urls.push('<url><loc>' + xmlEscape(SITE + "/artikel/" + row.slug) + '</loc>' + (lastmod ? '<lastmod>' + lastmod + '</lastmod>' : '') + '<changefreq>monthly</changefreq><priority>0.7</priority></url>');
  });
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join("\n") + "\n</urlset>\n";
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
