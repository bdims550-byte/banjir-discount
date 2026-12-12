(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const section = document.getElementById("banners");
  const mount = document.getElementById("bannerSlider");
  if (!section || !mount || !window.supabase) return;
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const isHttp = (value) => /^https?:\/\//i.test(String(value || ""));
  const safeLink = (value) => {
    const v = String(value || "").trim();
    if (!v) return "";
    if (isHttp(v)) return v;
    if (v.startsWith("/") && !v.startsWith("//")) return v;
    return "";
  };

  async function load() {
    const { data, error } = await db.from("banners").select("id,title,image_url,mobile_image_url,target_url,sort_order,created_at").eq("is_active", true).order("sort_order", { ascending: true }).order("created_at", { ascending: false });
    if (error || !data) return;
    const banners = data.filter((b) => isHttp(b.image_url));
    if (!banners.length) return;

    const slider = document.createElement("div"); slider.className = "banner-slider";
    slider.setAttribute("role", "region"); slider.setAttribute("aria-roledescription", "carousel"); slider.setAttribute("aria-label", "Promo pilihan");
    const track = document.createElement("div"); track.className = "banner-track";
    const slides = banners.map((b, index) => {
      const href = safeLink(b.target_url);
      const slide = document.createElement(href ? "a" : "div");
      slide.className = "banner-slide" + (isHttp(b.mobile_image_url) ? "" : " no-mobile");
      if (href) {
        slide.href = href;
        if (isHttp(href) && new URL(href).origin !== location.origin) { slide.target = "_blank"; slide.rel = "noopener noreferrer"; }
      }
      const picture = document.createElement("picture");
      if (isHttp(b.mobile_image_url)) {
        const source = document.createElement("source"); source.media = "(max-width: 650px)"; source.srcset = b.mobile_image_url; picture.append(source);
      }
      const img = document.createElement("img");
      img.src = b.image_url; img.alt = b.title || "Promo"; img.decoding = "async";
      if (index === 0) { img.fetchPriority = "high"; } else { img.loading = "lazy"; }
      picture.append(img); slide.append(picture);
      track.append(slide);
      return slide;
    });
    slider.append(track);

    let index = 0, timer = null; const dots = [];
    const go = (i) => {
      index = (i + slides.length) % slides.length;
      track.style.transform = "translateX(-" + index * 100 + "%)";
      slides.forEach((s, n) => { s.setAttribute("aria-hidden", n === index ? "false" : "true"); s.tabIndex = n === index ? 0 : -1; });
      dots.forEach((d, n) => d.classList.toggle("active", n === index));
    };
    if (slides.length > 1) {
      const dotBox = document.createElement("div"); dotBox.className = "banner-dots";
      const stop = () => { clearInterval(timer); timer = null; };
      const start = () => { stop(); if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return; timer = setInterval(() => go(index + 1), 5000); };
      slides.forEach((_, i) => {
        const dot = document.createElement("button"); dot.type = "button"; dot.className = "banner-dot"; dot.setAttribute("aria-label", "Lihat promo " + (i + 1));
        dot.addEventListener("click", () => { go(i); start(); }); dots.push(dot); dotBox.append(dot);
      });
      slider.append(dotBox);
      slider.addEventListener("mouseenter", stop); slider.addEventListener("mouseleave", start);
      slider.addEventListener("focusin", stop); slider.addEventListener("focusout", start);
      slider.addEventListener("touchstart", stop, { passive: true }); slider.addEventListener("touchend", start, { passive: true });
      document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
      go(0); start();
    } else { go(0); }
    mount.replaceChildren(slider);
    section.hidden = false;
  }
  load().catch((error) => console.warn("Banners unavailable", error));
})();
