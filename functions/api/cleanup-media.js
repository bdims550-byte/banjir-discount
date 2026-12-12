const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
const MIN_AGE_MS = 24 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function authorizeAdmin(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7);
  const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token };
  const userResponse = await fetch(SUPABASE_URL + "/auth/v1/user", { headers });
  if (!userResponse.ok) return null;
  const user = await userResponse.json();
  const profileResponse = await fetch(SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&select=role", { headers });
  if (!profileResponse.ok) return null;
  const profiles = await profileResponse.json();
  if (!profiles.some((p) => p.role === "admin")) return null;
  return { user, token };
}

async function fetchAll(path, token, env) {
  const rows = [];
  for (let offset = 0; ; offset += 1000) {
    const response = await fetch(SUPABASE_URL + "/rest/v1/" + path + (path.includes("?") ? "&" : "?") + "limit=1000&offset=" + offset, {
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token }
    });
    if (!response.ok) throw new Error("Database " + response.status);
    const page = await response.json();
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

async function listObjects(bucket) {
  const objects = [];
  let cursor;
  do {
    const page = await bucket.list({ prefix: "products/", limit: 1000, cursor });
    objects.push(...page.objects);
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
  return objects;
}

async function findOrphans(env, token) {
  const [objects, media, products, articles, banners] = await Promise.all([
    listObjects(env.PRODUCT_MEDIA),
    fetchAll("product_media?select=object_key", token, env),
    fetchAll("products?select=id,image_url", token, env),
    fetchAll("articles?select=id,content,cover_image_url", token, env),
    fetchAll("banners?select=id,image_url,mobile_image_url", token, env)
  ]);
  const mediaKeys = new Set(media.map((row) => row.object_key).filter(Boolean));
  const productIds = new Set(products.map((row) => row.id));
  const productImages = products.map((row) => row.image_url || "").join("\n");
  const articleIds = new Set(articles.map((row) => row.id));
  const articleText = articles.map((row) => (row.content || "") + "\n" + (row.cover_image_url || "")).join("\n");
  const bannerIds = new Set(banners.map((row) => row.id));
  const bannerText = banners.map((row) => (row.image_url || "") + "\n" + (row.mobile_image_url || "")).join("\n");
  const now = Date.now();
  const orphans = [];
  let kept = 0, recent = 0;
  for (const object of objects) {
    const parts = object.key.split("/");
    const folderId = parts[1] || "";
    if (parts.length !== 3 || !UUID.test(folderId)) { kept++; continue; }
    const age = now - object.uploaded.getTime();
    let used;
    if (mediaKeys.has(object.key) || productImages.includes(object.key)) used = true;
    else if (articleIds.has(folderId)) used = articleText.includes(object.key);
    else if (bannerIds.has(folderId)) used = bannerText.includes(object.key);
    else used = false;
    if (used) { kept++; continue; }
    if (age < MIN_AGE_MS) { recent++; continue; }
    orphans.push({ key: object.key, size: object.size });
  }
  return { total: objects.length, kept, recent, orphans, productCount: productIds.size, articleCount: articleIds.size };
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.PRODUCT_MEDIA) return json({ error: "R2 binding PRODUCT_MEDIA belum dikonfigurasi." }, 503);
  if (!env.SUPABASE_PUBLISHABLE_KEY) return json({ error: "Konfigurasi autentikasi belum lengkap." }, 503);
  const auth = await authorizeAdmin(request, env);
  if (!auth) return json({ error: "Hanya akun admin yang boleh membersihkan penyimpanan." }, 403);

  let body;
  try { body = await request.json(); } catch { return json({ error: "JSON tidak valid." }, 400); }
  const mode = body && body.mode;
  if (mode !== "scan" && mode !== "delete") return json({ error: "Mode tidak dikenal." }, 400);

  let result;
  try { result = await findOrphans(env, auth.token); }
  catch (error) { return json({ error: "Pemeriksaan dibatalkan karena data tidak dapat dibaca lengkap: " + error.message }, 502); }

  const orphanBytes = result.orphans.reduce((sum, item) => sum + item.size, 0);
  const summary = {
    total: result.total,
    kept: result.kept,
    recent: result.recent,
    orphans: result.orphans.length,
    orphan_bytes: orphanBytes,
    sample: result.orphans.slice(0, 30).map((item) => item.key)
  };
  if (mode === "scan") return json(summary);

  let deleted = 0;
  const keys = result.orphans.map((item) => item.key);
  for (let i = 0; i < keys.length; i += 500) {
    const batch = keys.slice(i, i + 500);
    await env.PRODUCT_MEDIA.delete(batch);
    deleted += batch.length;
  }
  return json({ ...summary, deleted });
}
