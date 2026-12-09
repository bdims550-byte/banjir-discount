const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
const SUPABASE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
const SITE = "https://banjirdiscount.shop";
const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

const esc = (value) => String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const safeUrl = (value) => (/^https?:\/\/[^\s"'<>]+$/i.test(String(value || "")) ? String(value) : "");
const inline = (text) => esc(text).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

function plainText(markup) {
  return String(markup || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/^#{2,3}\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
function dateLabel(value) {
  const d = new Date(new Date(value).getTime() + 7 * 3600 * 1000);
  if (isNaN(d)) return "";
  return d.getUTCDate() + " " + MONTHS[d.getUTCMonth()] + " " + d.getUTCFullYear();
}
function renderBody(text) {
  const out = [];
  let para = [], list = null;
  const flushPara = () => { if (para.length) { out.push("<p>" + inline(para.join(" ")) + "</p>"); para = []; } };
  const flushList = () => { if (list) { out.push("<" + list.tag + ">" + list.items.map((item) => "<li>" + item + "</li>").join("") + "</" + list.tag + ">"); list = null; } };
  String(text || "").replace(/\r\n/g, "\n").split("\n").forEach((raw) => {
    const line = raw.trim(); let m;
    if (!line) { flushPara(); flushList(); return; }
    if ((m = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/))) {
      flushPara(); flushList();
      const url = safeUrl(m[2]);
      if (url) {
        let figure = '<figure class="article-figure"><img src="' + esc(url) + '" alt="' + esc(m[1]) + '" loading="lazy">';
        if (m[1] && m[1] !== "Foto artikel") figure += "<figcaption>" + esc(m[1]) + "</figcaption>";
        out.push(figure + "</figure>");
      }
      return;
    }
    if ((m = line.match(/^(#{2,3})\s+(.*)$/))) { flushPara(); flushList(); const tag = m[1].length === 2 ? "h2" : "h3"; out.push("<" + tag + ">" + inline(m[2]) + "</" + tag + ">"); return; }
    if ((m = line.match(/^[-*]\s+(.*)$/))) { flushPara(); if (!list || list.tag !== "ul") { flushList(); list = { tag: "ul", items: [] }; } list.items.push(inline(m[1])); return; }
    if ((m = line.match(/^\d+\.\s+(.*)$/))) { flushPara(); if (!list || list.tag !== "ol") { flushList(); list = { tag: "ol", items: [] }; } list.items.push(inline(m[1])); return; }
    flushList(); para.push(line);
  });
  flushPara(); flushList();
  return '<div class="article-body">' + out.join("") + "</div>";
}
async function loadTemplate(env, url) {
  let response = await env.ASSETS.fetch(new URL("/article.html", url));
  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("Location");
    if (location) response = await env.ASSETS.fetch(new URL(location, url));
  }
  if (!response.ok) throw new Error("template unavailable");
  return response;
}

export async function onRequestGet(context) {
  const { request, env, params } = context;
  const url = new URL(request.url);
  const slug = String(params.slug || "");
  try {
    const template = await loadTemplate(env, url);
    if (!/^[a-z0-9-]{1,170}$/.test(slug)) {
      return new Response(await template.text(), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    const api = SUPABASE_URL + "/rest/v1/articles?select=title,slug,excerpt,content,cover_image_url,published_at,created_at,updated_at&status=eq.published&limit=1&slug=eq." + encodeURIComponent(slug);
    const result = await fetch(api, { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + SUPABASE_KEY } });
    if (!result.ok) throw new Error("database " + result.status);
    const rows = await result.json();
    if (!rows.length) {
      return new Response(await template.text(), { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    const a = rows[0];
    const title = a.title + " — BANJIR DISCOUNT";
    const description = (a.excerpt && a.excerpt.trim() ? a.excerpt.trim() : plainText(a.content)).slice(0, 200);
    const canonical = SITE + "/artikel/" + a.slug;
    const cover = safeUrl(a.cover_image_url);
    const published = a.published_at || a.created_at;
    const modified = a.updated_at || published;
    const ld = {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: a.title,
      description,
      datePublished: published,
      dateModified: modified,
      mainEntityOfPage: canonical,
      author: { "@type": "Organization", name: "BANJIR DISCOUNT" },
      publisher: { "@type": "Organization", name: "BANJIR DISCOUNT" }
    };
    if (cover) ld.image = [cover];
    const headExtra =
      '<link rel="canonical" href="' + esc(canonical) + '">' +
      '<meta property="og:type" content="article">' +
      '<meta property="og:site_name" content="BANJIR DISCOUNT">' +
      '<meta property="og:title" content="' + esc(a.title) + '">' +
      '<meta property="og:description" content="' + esc(description) + '">' +
      '<meta property="og:url" content="' + esc(canonical) + '">' +
      (cover ? '<meta property="og:image" content="' + esc(cover) + '">' : "") +
      '<meta name="twitter:card" content="' + (cover ? "summary_large_image" : "summary") + '">' +
      '<meta name="twitter:title" content="' + esc(a.title) + '">' +
      '<meta name="twitter:description" content="' + esc(description) + '">' +
      (cover ? '<meta name="twitter:image" content="' + esc(cover) + '">' : "") +
      '<script type="application/ld+json">' + JSON.stringify(ld).replace(/</g, "\\u003c") + "</script>";
    const bodyHtml =
      '<h1 class="article-title">' + esc(a.title) + "</h1>" +
      '<div class="article-meta">' + esc(dateLabel(published)) + "</div>" +
      (cover ? '<img class="article-hero" src="' + esc(cover) + '" alt="' + esc(a.title) + '">' : "") +
      renderBody(a.content);
    const rewritten = new HTMLRewriter()
      .on("title", { element(el) { el.setInnerContent(title); } })
      .on('meta[name="description"]', { element(el) { el.setAttribute("content", description); } })
      .on("head", { element(el) { el.append(headExtra, { html: true }); } })
      .on("#article-root", { element(el) { el.setInnerContent(bodyHtml, { html: true }); } })
      .transform(template);
    return new Response(rewritten.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
  } catch (error) {
    return Response.redirect(url.origin + "/article.html?slug=" + encodeURIComponent(slug), 302);
  }
}
