(() => {
  const $ = (id) => document.getElementById(id);
  let apiRequest = null, bound = false;

  function say(text, isError = false) {
    const el = $("maintenanceMessage"); el.textContent = text; el.style.color = isError ? "#b93820" : "#187343";
  }
  function formatSize(bytes) {
    if (bytes >= 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
    if (bytes >= 1024) return Math.round(bytes / 1024) + " KB";
    return bytes + " B";
  }
  async function call(mode) {
    const response = await apiRequest("/api/cleanup-media", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode }) });
    const out = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(out.error || "Permintaan gagal.");
    return out;
  }
  async function scan() {
    const scanBtn = $("scanMediaBtn"), purgeBtn = $("purgeMediaBtn");
    scanBtn.disabled = true; purgeBtn.classList.add("hidden"); $("maintenanceList").textContent = "";
    say("Memeriksa isi penyimpanan...");
    try {
      const r = await call("scan");
      let text = "Total file: " + r.total + " · masih dipakai: " + r.kept + " · tidak terpakai: " + r.orphans + (r.orphans ? " (" + formatSize(r.orphan_bytes) + ")" : "");
      if (r.recent) text += " · dilewati karena baru diunggah (kurang dari 24 jam): " + r.recent;
      say(text);
      if (r.orphans > 0) {
        $("maintenanceList").textContent = r.sample.join("\n") + (r.orphans > r.sample.length ? "\n... dan " + (r.orphans - r.sample.length) + " file lainnya" : "");
        purgeBtn.textContent = "Hapus " + r.orphans + " File Tidak Terpakai";
        purgeBtn.classList.remove("hidden");
      }
    } catch (error) {
      say("Gagal memeriksa: " + error.message, true);
    } finally { scanBtn.disabled = false; }
  }
  async function purge() {
    const purgeBtn = $("purgeMediaBtn");
    if (!confirm("Hapus semua file yang tidak terpakai dari penyimpanan? Tindakan ini tidak dapat dibatalkan.")) return;
    purgeBtn.disabled = true; say("Menghapus file tidak terpakai...");
    try {
      const r = await call("delete");
      say(r.deleted + " file tidak terpakai berhasil dihapus (" + formatSize(r.orphan_bytes) + " dibebaskan).");
      $("maintenanceList").textContent = "";
      purgeBtn.classList.add("hidden");
    } catch (error) {
      say("Gagal menghapus: " + error.message, true);
    } finally { purgeBtn.disabled = false; }
  }
  window.initAdminMaintenance = (requestFn) => {
    apiRequest = requestFn;
    if (!bound) {
      bound = true;
      $("scanMediaBtn").addEventListener("click", scan);
      $("purgeMediaBtn").addEventListener("click", purge);
    }
  };
})();
