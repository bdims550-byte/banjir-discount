(() => {
  const $ = (id) => document.getElementById(id);
  const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
  const SPEC = {
    desktop: { ratio: 1600 / 600, label: "1600×600 px (rasio 8:3)", minWidth: 1200 },
    mobile: { ratio: 1, label: "800×800 px (rasio 1:1)", minWidth: 600 }
  };
  let client = null, apiRequest = null, bound = false;
  let bannerId = "", isEdit = false, desktopUrl = "", mobileUrl = "", removeMobile = false;
  let desktopPreviewUrl = "", mobilePreviewUrl = "";

  function say(text, isError = false) {
    const el = $("bannerMessage"); el.textContent = text; el.style.color = isError ? "#b93820" : "#187343";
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
    if (file.size > 10 * 1024 * 1024) throw new Error("Ukuran file terlalu besar (maksimal 10 MB): " + file.name);
    const form = new FormData(); form.append("productId", bannerId); form.append("file", file, file.name);
    const response = await apiRequest("/api/media", { method: "POST", body: form });
    const out = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(out.error || "Upload gagal.");
    return out;
  }
  function imageSize(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => { resolve({ w: img.naturalWidth, h: img.naturalHeight }); URL.revokeObjectURL(url); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Gambar tidak dapat dibaca.")); };
      img.src = url;
    });
  }
  function evaluate(kind, size) {
    const spec = SPEC[kind];
    const ratio = size.w / size.h;
    const diff = Math.abs(ratio - spec.ratio) / spec.ratio;
    const problems = [];
    if (diff > 0.05) problems.push("rasio " + size.w + "×" + size.h + " tidak sesuai, sisi gambar akan terpotong");
    if (size.w < spec.minWidth) problems.push("lebar kurang dari " + spec.minWidth + " px, gambar bisa tampak buram");
    return problems;
  }
  async function inspect(kind, file, infoEl) {
    infoEl.textContent = ""; if (!file) return;
    try {
      const size = await imageSize(file);
      const problems = evaluate(kind, size);
      if (problems.length) { infoEl.textContent = "⚠ Ukuran " + size.w + "×" + size.h + ": " + problems.join("; ") + ". Disarankan " + SPEC[kind].label + "."; infoEl.style.color = "#b93820"; }
      else { infoEl.textContent = "✓ Ukuran " + size.w + "×" + size.h + " sesuai."; infoEl.style.color = "#187343"; }
    } catch (error) { infoEl.textContent = error.message; infoEl.style.color = "#b93820"; }
  }
  function setPreview(imgEl, url) {
    if (url) { imgEl.src = url; imgEl.classList.remove("hidden"); }
    else { imgEl.removeAttribute("src"); imgEl.classList.add("hidden"); }
  }
  function toLocalInput(iso) {
    if (!iso) return "";
    const d = new Date(iso); if (isNaN(d)) return "";
    const pad = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }
  function fromLocalInput(value) {
    if (!value) return null;
    const d = new Date(value); return isNaN(d) ? null : d.toISOString();
  }
  function revokePreviews() {
    if (desktopPreviewUrl) { URL.revokeObjectURL(desktopPreviewUrl); desktopPreviewUrl = ""; }
    if (mobilePreviewUrl) { URL.revokeObjectURL(mobilePreviewUrl); mobilePreviewUrl = ""; }
  }
  function resetForm() {
    $("bannerForm").reset(); revokePreviews();
    bannerId = crypto.randomUUID(); isEdit = false; desktopUrl = ""; mobileUrl = ""; removeMobile = false;
    setPreview($("bannerDesktopPreview"), ""); setPreview($("bannerMobilePreview"), "");
    $("removeBannerMobileBtn").classList.add("hidden");
    $("bannerDesktopInfo").textContent = ""; $("bannerMobileInfo").textContent = "";
    $("bannerActive").value = "true"; $("bannerOrder").value = "0";
    $("bannerFormTitle").textContent = "Tambah Banner Promo"; $("saveBannerBtn").textContent = "Simpan Banner";
  }
  function pickFile(kind) {
    const input = kind === "desktop" ? $("bannerDesktopFile") : $("bannerMobileFile");
    const preview = kind === "desktop" ? $("bannerDesktopPreview") : $("bannerMobilePreview");
    const info = kind === "desktop" ? $("bannerDesktopInfo") : $("bannerMobileInfo");
    const file = input.files[0];
    if (kind === "desktop") { if (desktopPreviewUrl) { URL.revokeObjectURL(desktopPreviewUrl); desktopPreviewUrl = ""; } }
    else { if (mobilePreviewUrl) { URL.revokeObjectURL(mobilePreviewUrl); mobilePreviewUrl = ""; } }
    if (file) {
      const url = URL.createObjectURL(file);
      if (kind === "desktop") desktopPreviewUrl = url; else { mobilePreviewUrl = url; removeMobile = false; }
      setPreview(preview, url); inspect(kind, file, info);
      if (kind === "mobile") $("removeBannerMobileBtn").classList.remove("hidden");
    } else {
      info.textContent = "";
      setPreview(preview, kind === "desktop" ? desktopUrl : (removeMobile ? "" : mobileUrl));
      if (kind === "mobile") $("removeBannerMobileBtn").classList.toggle("hidden", !(mobileUrl && !removeMobile));
    }
  }
  async function confirmRatio(kind, file) {
    if (!file) return true;
    const size = await imageSize(file); const problems = evaluate(kind, size);
    if (!problems.length) return true;
    return confirm("Peringatan gambar " + (kind === "desktop" ? "desktop" : "HP") + ": " + problems.join("; ") + ".\nDisarankan " + SPEC[kind].label + ".\n\nTetap lanjut menyimpan?");
  }
  async function saveBanner(event) {
    event.preventDefault();
    const title = $("bannerTitle").value.trim();
    const target = $("bannerTarget").value.trim();
    if (!title) { say("Judul banner wajib diisi.", true); return; }
    if (target && !/^(https?:\/\/|\/)/i.test(target)) { say("Tautan tujuan harus diawali https://, http://, atau / (halaman di situs ini).", true); return; }
    const desktopFile = $("bannerDesktopFile").files[0], mobileFile = $("bannerMobileFile").files[0];
    if (!desktopFile && !desktopUrl) { say("Gambar desktop wajib diunggah.", true); return; }
    const startsAt = fromLocalInput($("bannerStart").value), endsAt = fromLocalInput($("bannerEnd").value);
    if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) { say("Waktu berakhir harus setelah waktu mulai.", true); return; }
    try { if (!(await confirmRatio("desktop", desktopFile)) || !(await confirmRatio("mobile", mobileFile))) return; }
    catch (error) { say(error.message, true); return; }

    const btn = $("saveBannerBtn"); btn.disabled = true; say("Menyimpan banner...");
    const uploadedKeys = []; const oldToDelete = [];
    let newDesktop = desktopUrl, newMobile = removeMobile ? "" : mobileUrl;
    try {
      if (desktopFile) { say("Mengunggah gambar desktop..."); const up = await uploadImage(desktopFile); uploadedKeys.push(up.object_key); if (desktopUrl) oldToDelete.push(desktopUrl); newDesktop = up.public_url; }
      if (mobileFile) { say("Mengunggah gambar HP..."); const up = await uploadImage(mobileFile); uploadedKeys.push(up.object_key); if (mobileUrl) oldToDelete.push(mobileUrl); newMobile = up.public_url; }
      else if (removeMobile && mobileUrl) { oldToDelete.push(mobileUrl); newMobile = ""; }
      const payload = {
        title, image_url: newDesktop, mobile_image_url: newMobile || null, target_url: target || null,
        is_active: $("bannerActive").value === "true", starts_at: startsAt, ends_at: endsAt,
        sort_order: Number($("bannerOrder").value) || 0, updated_at: new Date().toISOString()
      };
      const result = isEdit
        ? await client.from("banners").update(payload).eq("id", bannerId).select("id").single()
        : await client.from("banners").insert({ ...payload, id: bannerId }).select("id").single();
      if (result.error) throw result.error;
      for (const url of oldToDelete) await removeObject(keyFromUrl(url));
      say("Banner berhasil disimpan."); resetForm(); await loadList();
    } catch (error) {
      for (const key of uploadedKeys) await removeObject(key);
      say("Gagal menyimpan: " + (error.message || error), true);
    } finally { btn.disabled = false; }
  }
  function statusOf(b) {
    const now = Date.now();
    if (!b.is_active) return { text: "nonaktif", live: false };
    if (b.starts_at && new Date(b.starts_at).getTime() > now) return { text: "terjadwal", live: false };
    if (b.ends_at && new Date(b.ends_at).getTime() <= now) return { text: "berakhir", live: false };
    return { text: "tayang", live: true };
  }
  async function loadList() {
    const list = $("bannerList"); list.textContent = "Memuat banner...";
    const { data, error } = await client.from("banners").select("id,title,image_url,mobile_image_url,target_url,is_active,starts_at,ends_at,sort_order,created_at").order("sort_order", { ascending: true }).order("created_at", { ascending: false });
    if (error) { list.textContent = "Gagal memuat banner: " + error.message; return; }
    if (!data.length) { list.textContent = "Belum ada banner. Tambahkan banner pertama lewat formulir di atas."; return; }
    list.replaceChildren();
    data.forEach((b) => {
      const row = document.createElement("div"); row.className = "admin-product";
      const img = document.createElement("img"); img.alt = ""; img.loading = "lazy"; if (b.image_url) { img.src = b.image_url; img.onerror = () => { img.style.visibility = "hidden"; }; }
      const info = document.createElement("div");
      const title = document.createElement("strong"); title.textContent = b.title;
      const meta = document.createElement("small");
      meta.textContent = "Urutan " + b.sort_order + " · versi HP: " + (b.mobile_image_url ? "ada" : "tidak ada") + " · ";
      const st = statusOf(b); const badge = document.createElement("span"); badge.className = "pill" + (st.live ? " live" : ""); badge.textContent = st.text;
      meta.append(badge); info.append(title, meta);
      const actions = document.createElement("div"); actions.className = "admin-actions";
      const edit = document.createElement("button"); edit.type = "button"; edit.className = "admin-btn secondary"; edit.textContent = "Edit"; edit.addEventListener("click", () => editBanner(b.id));
      const del = document.createElement("button"); del.type = "button"; del.className = "admin-btn danger"; del.textContent = "Hapus"; del.addEventListener("click", () => deleteBanner(b));
      actions.append(edit, del); row.append(img, info, actions); list.append(row);
    });
  }
  async function editBanner(id) {
    const { data, error } = await client.from("banners").select("*").eq("id", id).single();
    if (error) { say("Tidak dapat membuka banner: " + error.message, true); return; }
    revokePreviews();
    bannerId = data.id; isEdit = true; desktopUrl = data.image_url || ""; mobileUrl = data.mobile_image_url || ""; removeMobile = false;
    $("bannerTitle").value = data.title; $("bannerTarget").value = data.target_url || "";
    $("bannerStart").value = toLocalInput(data.starts_at); $("bannerEnd").value = toLocalInput(data.ends_at);
    $("bannerOrder").value = String(data.sort_order || 0); $("bannerActive").value = String(data.is_active);
    $("bannerDesktopFile").value = ""; $("bannerMobileFile").value = "";
    $("bannerDesktopInfo").textContent = ""; $("bannerMobileInfo").textContent = "";
    setPreview($("bannerDesktopPreview"), desktopUrl); setPreview($("bannerMobilePreview"), mobileUrl);
    $("removeBannerMobileBtn").classList.toggle("hidden", !mobileUrl);
    $("bannerFormTitle").textContent = "Edit Banner Promo"; $("saveBannerBtn").textContent = "Simpan Perubahan";
    $("bannerEditor").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function deleteBanner(b) {
    if (!confirm('Hapus banner "' + b.title + '"? Tindakan ini tidak dapat dibatalkan.')) return;
    const { error } = await client.from("banners").delete().eq("id", b.id);
    if (error) { say("Gagal menghapus: " + error.message, true); return; }
    for (const url of [b.image_url, b.mobile_image_url]) await removeObject(keyFromUrl(url));
    if (bannerId === b.id) resetForm();
    say("Banner berhasil dihapus."); await loadList();
  }
  function bind() {
    $("bannerForm").addEventListener("submit", saveBanner);
    $("resetBannerBtn").addEventListener("click", () => { resetForm(); say(""); });
    $("refreshBannersBtn").addEventListener("click", loadList);
    $("bannerDesktopFile").addEventListener("change", () => pickFile("desktop"));
    $("bannerMobileFile").addEventListener("change", () => pickFile("mobile"));
    $("removeBannerMobileBtn").addEventListener("click", () => {
      removeMobile = true; $("bannerMobileFile").value = ""; $("bannerMobileInfo").textContent = "";
      if (mobilePreviewUrl) { URL.revokeObjectURL(mobilePreviewUrl); mobilePreviewUrl = ""; }
      setPreview($("bannerMobilePreview"), ""); $("removeBannerMobileBtn").classList.add("hidden");
    });
  }
  window.initAdminBanners = (supabaseClient, requestFn) => {
    client = supabaseClient; apiRequest = requestFn;
    if (!bound) { bound = true; resetForm(); bind(); }
    loadList();
  };
})();
