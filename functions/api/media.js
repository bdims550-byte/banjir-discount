const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

async function authorize(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7);
  const userResponse = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token }
  });
  if (!userResponse.ok) return null;
  const user = await userResponse.json();
  const profileResponse = await fetch(
    SUPABASE_URL + "/rest/v1/profiles?id=eq." + encodeURIComponent(user.id) + "&select=role",
    { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: "Bearer " + token } }
  );
  if (!profileResponse.ok) return null;
  const profiles = await profileResponse.json();
  if (!profiles.some((p) => p.role === "admin" || p.role === "editor")) return null;
  return user;
}

function validProductId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value || "");
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST" && request.method !== "DELETE") {
    return json({ error: "Method not allowed" }, 405);
  }
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Origin tidak diizinkan." }, 403);
  if (!env.PRODUCT_MEDIA) return json({ error: "R2 binding PRODUCT_MEDIA belum dikonfigurasi." }, 503);
  if (!env.MEDIA_PUBLIC_BASE_URL) return json({ error: "MEDIA_PUBLIC_BASE_URL belum dikonfigurasi." }, 503);
  if (!env.SUPABASE_PUBLISHABLE_KEY) return json({ error: "Konfigurasi autentikasi belum lengkap." }, 503);
  const user = await authorize(request, env);
  if (!user) return json({ error: "Sesi tidak valid atau akun bukan admin/editor." }, 401);

  if (request.method === "POST") {
    let form;
    try { form = await request.formData(); } catch { return json({ error: "Form upload tidak valid." }, 400); }
    const productId = String(form.get("productId") || "");
    const file = form.get("file");
    if (!validProductId(productId) || !file || typeof file.size !== "number") {
      return json({ error: "Produk atau file tidak valid." }, 400);
    }
    const type = file.type || "";
    const isImage = ["image/jpeg", "image/png", "image/webp"].includes(type);
    const isVideo = type === "video/mp4";
    if (!isImage && !isVideo) return json({ error: "Format yang didukung: JPG, PNG, WebP, dan MP4." }, 415);
    const maxBytes = isImage ? 10 * 1024 * 1024 : 100 * 1024 * 1024;
    if (file.size <= 0 || file.size > maxBytes) {
      return json({ error: isImage ? "Ukuran foto maksimal 10 MB." : "Ukuran video maksimal 100 MB." }, 413);
    }
    const ext = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "video/mp4": "mp4" })[type];
    const objectKey = "products/" + productId + "/" + crypto.randomUUID() + "." + ext;
    await env.PRODUCT_MEDIA.put(objectKey, file.stream(), {
      httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" },
      customMetadata: { productId, uploadedBy: user.id, originalName: String(file.name || "").slice(0, 180) }
    });
    const base = env.MEDIA_PUBLIC_BASE_URL.replace(/\/+$/, "");
    return json({
      object_key: objectKey,
      public_url: base + "/" + objectKey,
      media_type: isImage ? "image" : "video",
      mime_type: type,
      file_name: String(file.name || "").slice(0, 180)
    }, 201);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "JSON tidak valid." }, 400); }
  const productId = String(body.productId || "");
  const objectKey = String(body.objectKey || "");
  if (!validProductId(productId) || !objectKey.startsWith("products/" + productId + "/") || objectKey.includes("..")) {
    return json({ error: "Kunci file tidak valid." }, 400);
  }
  await env.PRODUCT_MEDIA.delete(objectKey);
  return json({ ok: true });
}
