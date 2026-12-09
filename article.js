(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const root = document.getElementById("article-root");
  if (!root || !window.supabase) return;
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  document.getElementById("year").textContent = new Date().getFullYear();
  const menu = document.getElementById("menu"), nav = document.getElementById("nav");
  if (menu && nav) menu.addEventListener("click", () => { nav.classList.toggle("open"); menu.textContent = nav.classList.contains("open") ? "×" : "☰"; });
  const pathMatch = location.pathname.match(/^\/artikel\/([^/]+)\/?$/);
  const slug = pathMatch ? decodeURIComponent(pathMatch[1]) : new URLSearchParams(location.search).get("slug");

  function showState(text) {
    root.replaceChildren();
    const p = document.createElement("p"); p.className = "article-state"; p.textContent = text; root.append(p);
  }
  function inline(text, parent) {
    text.split(/(\*\*[^*]+\*\*)/g).forEach(part => {
      if (/^\*\*[^*]+\*\*$/.test(part)) { const s = document.createElement("strong"); s.textContent = part.slice(2, -2); parent.append(s); }
      else if (part) parent.append(document.createTextNode(part));
    });
  }
  function renderBody(text) {
    const body = document.createElement("div"); body.className = "article-body";
    let para = [], list = null;
    const flushPara = () => { if (para.length) { const p = document.createElement("p"); inline(para.join(" "), p); body.append(p); para = []; } };
    String(text || "").replace(/\r\n/g, "\n").split("\n").forEach(raw => {
      const line = raw.trim(); let m;
      if (!line) { flushPara(); list = null; return; }
      if ((m = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/))) {
        flushPara(); list = null;
        const fig = document.createElement("figure"); fig.className = "article-figure";
        const img = document.createElement("img"); img.src = m[2]; img.alt = m[1]; img.loading = "lazy"; fig.append(img);
        if (m[1] && m[1] !== "Foto artikel") { const cap = document.createElement("figcaption"); cap.textContent = m[1]; fig.append(cap); }
        body.append(fig); return;
      }
      if ((m = line.match(/^(#{2,3})\s+(.*)$/))) { flushPara(); list = null; const h = document.createElement(m[1].length === 2 ? "h2" : "h3"); inline(m[2], h); body.append(h); return; }
      if ((m = line.match(/^[-*]\s+(.*)$/))) { flushPara(); if (!list || list.tagName !== "UL") { list = document.createElement("ul"); body.append(list); } const li = document.createElement("li"); inline(m[1], li); list.append(li); return; }
      if ((m = line.match(/^\d+\.\s+(.*)$/))) { flushPara(); if (!list || list.tagName !== "OL") { list = document.createElement("ol"); body.append(list); } const li = document.createElement("li"); inline(m[1], li); list.append(li); return; }
      list = null; para.push(line);
    });
    flushPara();
    return body;
  }
  function shareBar(title) {
    const url = location.href;
    const bar = document.createElement("div"); bar.className = "article-share";
    const label = document.createElement("span"); label.textContent = "Bagikan:"; bar.append(label);
    const links = [
      ["WhatsApp", "https://wa.me/?text=" + encodeURIComponent(title + " " + url)],
      ["Facebook", "https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(url)],
      ["X", "https://twitter.com/intent/tweet?text=" + encodeURIComponent(title) + "&url=" + encodeURIComponent(url)]
    ];
    links.forEach(([name, href]) => { const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = name; bar.append(a); });
    const copy = document.createElement("button"); copy.type = "button"; copy.textContent = "Salin tautan";
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(url); copy.textContent = "Tautan disalin ✓"; }
      catch (_) { copy.textContent = "Salin manual dari kolom alamat"; }
      setTimeout(() => { copy.textContent = "Salin tautan"; }, 2500);
    });
    bar.append(copy);
    return bar;
  }
  async function load() {
    if (!slug) { showState("Artikel tidak ditemukan. Silakan kembali ke beranda."); return; }
    const { data: a, error } = await db.from("articles").select("id,title,slug,excerpt,content,cover_image_url,published_at,created_at").eq("slug", slug).eq("status", "published").maybeSingle();
    if (error || !a) { showState("Artikel tidak ditemukan atau belum diterbitkan."); return; }
    document.title = a.title + " — BANJIR DISCOUNT";
    const meta = document.querySelector('meta[name="description"]');
    if (meta && a.excerpt) meta.setAttribute("content", a.excerpt);
    root.replaceChildren();
    const title = document.createElement("h1"); title.className = "article-title"; title.textContent = a.title;
    const date = new Date(a.published_at || a.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
    const words = String(a.content || "").split(/\s+/).filter(Boolean).length;
    const info = document.createElement("div"); info.className = "article-meta"; info.textContent = date + " · " + Math.max(1, Math.round(words / 200)) + " menit baca";
    root.append(title, info);
    if (typeof a.cover_image_url === "string" && /^https?:\/\//i.test(a.cover_image_url)) {
      const img = document.createElement("img"); img.className = "article-hero"; img.src = a.cover_image_url; img.alt = a.title; root.append(img);
    }
    root.append(renderBody(a.content));
    root.append(shareBar(a.title));
    const cta = document.createElement("div"); cta.className = "article-cta";
    const ctaTitle = document.createElement("strong"); ctaTitle.textContent = "Lihat produk rekomendasi kami";
    const ctaText = document.createElement("p"); ctaText.textContent = "Temukan pilihan produk dari berbagai marketplace dalam satu tempat.";
    const ctaLink = document.createElement("a"); ctaLink.href = "index.html#products"; ctaLink.textContent = "Jelajahi Produk →";
    cta.append(ctaTitle, ctaText, ctaLink); root.append(cta);
    const note = document.createElement("p"); note.className = "article-note";
    note.textContent = "Catatan afiliasi: sebagian tautan di BANJIR DISCOUNT dapat berupa tautan afiliasi. Kami mungkin menerima komisi jika kamu membeli melalui tautan tersebut, tanpa biaya tambahan untukmu.";
    root.append(note);
  }
  load().catch(error => { console.error(error); showState("Terjadi kendala saat memuat artikel. Coba muat ulang halaman."); });
})();
