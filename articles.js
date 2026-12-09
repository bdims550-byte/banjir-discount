(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const holder = document.getElementById("articleGrid");
  if (!holder || !window.supabase) return;
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  async function load() {
    const { data, error } = await db.from("articles").select("id,title,slug,excerpt,cover_image_url,published_at,created_at").eq("status", "published").order("published_at", { ascending: false }).limit(3);
    if (error || !data || !data.length) return;
    const grid = document.createElement("div"); grid.className = "article-grid";
    data.forEach(a => {
      const card = document.createElement("a"); card.className = "article-card"; card.href = "article.html?slug=" + encodeURIComponent(a.slug);
      const cover = document.createElement("div"); cover.className = "article-cover";
      if (typeof a.cover_image_url === "string" && /^https?:\/\//i.test(a.cover_image_url)) {
        const img = document.createElement("img"); img.src = a.cover_image_url; img.alt = a.title; img.loading = "lazy"; cover.append(img);
      } else { cover.textContent = "BD✦"; }
      const body = document.createElement("div"); body.className = "article-card-body";
      const date = document.createElement("span"); date.className = "article-card-date";
      date.textContent = new Date(a.published_at || a.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
      const title = document.createElement("h3"); title.className = "article-card-title"; title.textContent = a.title;
      body.append(date, title);
      if (a.excerpt) { const ex = document.createElement("p"); ex.className = "article-card-excerpt"; ex.textContent = a.excerpt; body.append(ex); }
      const more = document.createElement("span"); more.className = "article-card-link"; more.textContent = "Baca selengkapnya →";
      body.append(more); card.append(cover, body); grid.append(card);
    });
    holder.replaceChildren(grid);
  }
  load().catch(error => console.warn("Articles unavailable", error));
})();
