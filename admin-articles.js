(() => {
  const $ = (id) => document.getElementById(id);
  const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
  let client = null, apiRequest = null, bound = false;
  let articleId = "", coverUrl = "", removeCover = false, publishedAt = null, isEdit = false, previewObjectUrl = "";

  function say(text, isError = false) {
    const el = $("articleMessage"); el.textContent = text; el.style.color = isError ? "#b93820" : "#187343";
  }
  function slugify(value) {
    return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
  }
  function keyFromUrl(url) {
    const m = String(url || "").match(/products\/[0-9a-f-]{36}\/[A-Za-z0-9._-]+/i);
    return m ? m[0] : null;
  }
  async function removeObject(key) {
    if (!key) return;
    const id = key.split("/")[1];
    try {
      await apiRequest("/api/media", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId: id, objectKey: key }) });
    } catch (_) {}
  }
  async function uploadImage(file) {
    if (!ALLOWED.includes(file.type)) throw new Error("Format tidak didukung: " + file.name + " (gunakan JPG, PNG, atau WebP).");
    if (file.size > 10 * 1024 * 1024) throw new Error("Ukuran foto terlalu besar (maksimal 10 MB): " + file.name);
    const form = new FormData(); form.append("productId", articleId); form.append("file", file, file.name);
    const response = await apiRequest("/api/media", { method: "POST", body: form });
    const out = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(out.error || "Upload gagal.");
    return out;
  }
  function showCover(url) {
    const img = $("articleCoverPreview");
    if (url) { img.src = url; img.classList.remove("hidden"); $("removeCoverBtn").classList.remove("hidden"); }
    else { img.removeAttribute("src"); img.classList.add("hidden"); $("removeCoverBtn").classList.add("hidden"); }
  }
  function resetForm() {
    $("articleForm").reset();
    articleId = crypto.randomUUID(); coverUrl = ""; removeCover = false; publishedAt = null; isEdit = false;
    if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = ""; }
    showCover("");
    $("articleFormTitle").textContent = "Tulis Artikel Baru";
    $("saveArticleBtn").textContent = "Simpan Artikel";
  }
  async function insertPhotos() {
    const input = $("articleInlineFile"); const files = Array.from(input.files || []);
    if (!files.length) { say("Pilih foto terlebih dahulu.", true); return; }
    const btn = $("insertPhotoBtn"); btn.disabled = true;
    try {
      const area = $("articleContent");
      for (const file of files) {
        say("Mengunggah " + file.name + "...");
        const up = await uploadImage(file);
        const text = "\n\n![Foto artikel](" + up.public_url + ")\n\n";
        const start = area.selectionStart == null ? area.value.length : area.selectionStart;
        const end = area.selectionEnd == null ? start : area.selectionEnd;
        area.value = area.value.slice(0, start) + text + area.value.slice(end);
        area.selectionStart = area.selectionEnd = start + text.length;
      }
      input.value = "";
      say("Foto berhasil disisipkan. Ganti teks \"Foto artikel\" dengan keterangan bila perlu, lalu simpan artikel.");
    } catch (error) {
      say("Gagal mengunggah foto: " + error.message, true);
    } finally { btn.disabled = false; }
  }
  async function saveArticle(event) {
    event.preventDefault();
    const title = $("articleTitle").value.trim(), content = $("articleContent").value.trim();
    if (!title || !content) { say("Judul dan isi artikel wajib diisi.", true); return; }
    const status = $("articleStatus").value;
    const btn = $("saveArticleBtn"); btn.disabled = true; say("Menyimpan artikel...");
    let newCover = coverUrl, uploadedKey = null, oldCover = null;
    try {
      const file = $("articleCoverFile").files[0];
      if (file) {
        say("Mengunggah gambar sampul...");
        const up = await uploadImage(file);
        newCover = up.public_url; uploadedKey = up.object_key;
        if (coverUrl) oldCover = coverUrl;
      } else if (removeCover) {
        newCover = ""; if (coverUrl) oldCover = coverUrl;
      }
      const payload = {
        title,
        excerpt: $("articleExcerpt").value.trim() || null,
        content,
        cover_image_url: newCover || null,
        status,
        published_at: status === "published" ? (publishedAt || new Date().toISOString()) : null,
        updated_at: new Date().toISOString()
      };
      let result;
      if (isEdit) {
        result = await client.from("articles").update(payload).eq("id", articleId).select("id,slug").single();
      } else {
        const base = slugify(title) || "artikel";
        result = await client.from("articles").insert({ ...payload, id: articleId, slug: base }).select("id,slug").single();
        if (result.error && result.error.code === "23505") {
          result = await client.from("articles").insert({ ...payload, id: articleId, slug: base + "-" + Math.random().toString(36).slice(2, 6) }).select("id,slug").single();
        }
      }
      if (result.error) throw result.error;
      if (oldCover) await removeObject(keyFromUrl(oldCover));
      say(status === "published" ? "Artikel berhasil diterbitkan." : "Artikel tersimpan sebagai " + status + ".");
      resetForm(); await loadList();
    } catch (error) {
      if (uploadedKey) await removeObject(uploadedKey);
      say("Gagal menyimpan: " + (error.message || error), true);
    } finally { btn.disabled = false; }
  }
  async function loadList() {
    const list = $("articleList"); list.textContent = "Memuat artikel...";
    const { data, error } = await client.from("articles").select("id,title,slug,status,cover_image_url,published_at,created_at").order("created_at", { ascending: false });
    if (error) { list.textContent = "Gagal memuat artikel: " + error.message; return; }
    if (!data.length) { list.textContent = "Belum ada artikel. Tulis artikel pertamamu lewat formulir di atas."; return; }
    list.replaceChildren();
    data.forEach(a => {
      const row = document.createElement("div"); row.className = "admin-product";
      const img = document.createElement("img"); img.alt = ""; img.loading = "lazy";
      if (a.cover_image_url) { img.src = a.cover_image_url; img.onerror = () => { img.style.visibility = "hidden"; }; } else { img.style.visibility = "hidden"; }
      const info = document.createElement("div");
      const title = document.createElement("strong"); title.textContent = a.title;
      const meta = document.createElement("small");
      meta.textContent = new Date(a.published_at || a.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) + " · ";
      const badge = document.createElement("span"); badge.className = "pill" + (a.status === "published" ? " live" : ""); badge.textContent = a.status;
      meta.append(badge); info.append(title, meta);
      const actions = document.createElement("div"); actions.className = "admin-actions";
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "admin-btn secondary"; edit.textContent = "Edit"; edit.addEventListener("click", () => editArticle(a.id));
      actions.append(edit);
      if (a.status === "published") {
        const view = document.createElement("a"); view.className = "admin-btn secondary"; view.textContent = "Lihat"; view.href = "article.html?slug=" + encodeURIComponent(a.slug); view.target = "_blank"; view.rel = "noopener"; view.style.textDecoration = "none"; actions.append(view);
      }
      const del = document.createElement("button"); del.type = "button"; del.className = "admin-btn danger"; del.textContent = "Hapus"; del.addEventListener("click", () => deleteArticle(a));
      actions.append(del);
      row.append(img, info, actions); list.append(row);
    });
  }
  async function editArticle(id) {
    const { data, error } = await client.from("articles").select("*").eq("id", id).single();
    if (error) { say("Tidak dapat membuka artikel: " + error.message, true); return; }
    articleId = data.id; isEdit = true; coverUrl = data.cover_image_url || ""; removeCover = false; publishedAt = data.published_at;
    $("articleTitle").value = data.title; $("articleExcerpt").value = data.excerpt || ""; $("articleContent").value = data.content || "";
    $("articleStatus").value = data.status; $("articleCoverFile").value = ""; $("articleInlineFile").value = "";
    if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = ""; }
    showCover(coverUrl);
    $("articleFormTitle").textContent = "Edit Artikel"; $("saveArticleBtn").textContent = "Simpan Perubahan";
    $("articleEditor").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function deleteArticle(a) {
    if (!confirm('Hapus artikel "' + a.title + '"? Tindakan ini tidak dapat dibatalkan.')) return;
    const { data } = await client.from("articles").select("content,cover_image_url").eq("id", a.id).maybeSingle();
    const { error } = await client.from("articles").delete().eq("id", a.id);
    if (error) { say("Gagal menghapus: " + error.message, true); return; }
    const keys = new Set(); const pattern = new RegExp("products/" + a.id + "/[A-Za-z0-9._-]+", "gi");
    [(data && data.content) || "", (data && data.cover_image_url) || ""].forEach(text => { (String(text).match(pattern) || []).forEach(k => keys.add(k)); });
    for (const key of keys) await removeObject(key);
    if (articleId === a.id) resetForm();
    say("Artikel berhasil dihapus."); await loadList();
  }
  function bind() {
    $("articleForm").addEventListener("submit", saveArticle);
    $("resetArticleBtn").addEventListener("click", () => { resetForm(); say(""); });
    $("refreshArticlesBtn").addEventListener("click", loadList);
    $("insertPhotoBtn").addEventListener("click", insertPhotos);
    $("articleCoverFile").addEventListener("change", () => {
      const file = $("articleCoverFile").files[0];
      if (previewObjectUrl) { URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = ""; }
      if (file) { previewObjectUrl = URL.createObjectURL(file); removeCover = false; showCover(previewObjectUrl); }
      else { showCover(removeCover ? "" : coverUrl); }
    });
    $("removeCoverBtn").addEventListener("click", () => { removeCover = true; $("articleCoverFile").value = ""; showCover(""); });
  }
  window.initAdminArticles = (supabaseClient, requestFn) => {
    client = supabaseClient; apiRequest = requestFn;
    if (!bound) { bound = true; resetForm(); bind(); }
    loadList();
  };
})();
