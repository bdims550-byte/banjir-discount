(() => {
  const SUPABASE_URL="https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY="sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
  // keepalive menjaga pencatatan klik saat tautan marketplace langsung dibuka.
  function trackAffiliateClick(product){
    const payload={product_id:product.id,marketplace:product.marketplace,referrer:document.referrer||null};
    fetch(SUPABASE_URL+"/rest/v1/product_clicks",{
      method:"POST",
      headers:{
        apikey:SUPABASE_PUBLISHABLE_KEY,
        Authorization:"Bearer "+SUPABASE_PUBLISHABLE_KEY,
        "Content-Type":"application/json",
        Prefer:"return=minimal"
      },
      body:JSON.stringify(payload),
      keepalive:true
    }).then(response=>{
      if(!response.ok)console.warn("Click tracking failed",response.status);
    }).catch(error=>console.warn("Click tracking unavailable",error));
  }
  function shareBar(title){
    const url=location.href;
    const bar=document.createElement("div");bar.className="article-share";
    const label=document.createElement("span");label.textContent="Bagikan produk:";bar.append(label);
    const links=[
      ["WhatsApp","https://wa.me/?text="+encodeURIComponent(title+" "+url)],
      ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(url)],
      ["X","https://twitter.com/intent/tweet?text="+encodeURIComponent(title)+"&url="+encodeURIComponent(url)]
    ];
    links.forEach(([name,href])=>{
      const a=document.createElement("a");a.href=href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=name;bar.append(a);
    });
    const copy=document.createElement("button");copy.type="button";copy.textContent="Salin tautan";
    copy.addEventListener("click",async()=>{
      try{await navigator.clipboard.writeText(url);copy.textContent="Tautan disalin ✓";}
      catch(_){copy.textContent="Salin manual dari kolom alamat";}
      setTimeout(()=>{copy.textContent="Salin tautan";},2500);
    });
    bar.append(copy);
    return bar;
  }
  const root=document.getElementById("detail-root");
  document.getElementById("year").textContent=new Date().getFullYear();
  const menu=document.getElementById("menu"),nav=document.getElementById("nav");
  if(menu&&nav)menu.addEventListener("click",()=>{nav.classList.toggle("open");menu.textContent=nav.classList.contains("open")?"×":"☰";});
  const id=new URLSearchParams(location.search).get("id");
  const money=value=>"Rp "+Number(value).toLocaleString("id-ID");
  const MARKETS={shopee:"Shopee",lazada:"Lazada",tokopedia:"Tokopedia",tiktokshop:"TikTok Shop",blibli:"Blibli"};
  const marketName=key=>MARKETS[key]||String(key||"Marketplace");
  const safeImage=url=>typeof url==="string"&&(/^https?:\/\//i.test(url)||/^data:image\/svg\+xml,/i.test(url))?url:"";
  function showState(message){root.innerHTML="";const p=document.createElement("p");p.className="detail-state";p.textContent=message;root.append(p);}
  function addSlider(items,name){
    const wrap=document.createElement("div");wrap.className="detail-gallery-wrap";
    const gallery=document.createElement("div");gallery.className="detail-gallery";
    items.forEach(item=>{
      if(item.media_type==="video"){const v=document.createElement("video");v.src=safeImage(item.public_url);v.controls=true;v.playsInline=true;v.preload="metadata";v.setAttribute("aria-label","Video "+name);gallery.append(v);}
      else{const img=document.createElement("img");img.src=safeImage(item.public_url);img.alt=name;img.loading="lazy";gallery.append(img);}
    });
    wrap.append(gallery);
    if(items.length>1){
      const controls=document.createElement("div");controls.className="detail-controls";
      const prev=document.createElement("button");prev.type="button";prev.textContent="‹";prev.setAttribute("aria-label","Media sebelumnya");
      const next=document.createElement("button");next.type="button";next.textContent="›";next.setAttribute("aria-label","Media berikutnya");
      const dots=document.createElement("div");dots.className="detail-dots";
      items.forEach((_,i)=>{const dot=document.createElement("button");dot.type="button";dot.setAttribute("aria-label","Lihat media "+(i+1));if(i===0)dot.classList.add("active");dot.addEventListener("click",()=>gallery.scrollTo({left:i*gallery.clientWidth,behavior:"smooth"}));dots.append(dot);});
      const update=()=>{const i=Math.max(0,Math.min(items.length-1,Math.round(gallery.scrollLeft/Math.max(1,gallery.clientWidth))));dots.querySelectorAll("button").forEach((d,n)=>d.classList.toggle("active",n===i));};
      prev.addEventListener("click",()=>gallery.scrollBy({left:-gallery.clientWidth,behavior:"smooth"}));
      next.addEventListener("click",()=>gallery.scrollBy({left:gallery.clientWidth,behavior:"smooth"}));
      gallery.addEventListener("scroll",update,{passive:true});controls.append(prev,dots,next);wrap.append(controls);
    }
    return wrap;
  }
  async function load(){
    if(!id){showState("Produk tidak ditemukan. Silakan kembali ke katalog.");return;}
    const {data:p,error}=await db.from("products").select("id,name,description,image_url,marketplace,affiliate_url,price,original_price,discount_percentage").eq("id",id).eq("status","published").maybeSingle();
    if(error||!p){showState("Produk tidak ditemukan atau sudah tidak tersedia.");return;}
    const {data:media}=await db.from("product_media").select("id,media_type,public_url,sort_order,created_at").eq("product_id",p.id).order("sort_order").order("created_at");
    const items=(media||[]).filter(m=>safeImage(m.public_url));
    if(!items.length&&safeImage(p.image_url))items.push({media_type:"image",public_url:p.image_url});
    if(!items.length)items.push({media_type:"image",public_url:"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='600'%3E%3Crect width='100%25' height='100%25' fill='%23f4f4f4'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' fill='%23999' font-size='22'%3EBANJIR DISCOUNT%3C/text%3E%3C/svg%3E"});
    root.replaceChildren();
    const layout=document.createElement("div");layout.className="detail-layout";
    layout.append(addSlider(items,p.name));
    const info=document.createElement("section");info.className="detail-info";
    const market=document.createElement("span");market.className="detail-market";market.textContent=marketName(p.marketplace).toUpperCase();
    const title=document.createElement("h1");title.textContent=p.name;
    const price=document.createElement("strong");price.className="detail-price";price.textContent=p.price==null?"Lihat harga di marketplace":money(p.price);
    info.append(market,title,price);
    if(p.original_price&&p.original_price>p.price){const old=document.createElement("div");old.className="detail-old-price";old.textContent=money(p.original_price);info.append(old);}
    const desc=document.createElement("p");desc.className="detail-description";desc.textContent=p.description||"Informasi produk belum tersedia.";info.append(desc);
    const buy=document.createElement("a");buy.className="detail-buy";buy.href=p.affiliate_url;buy.target="_blank";buy.rel="noopener noreferrer";buy.textContent="Lihat produk di "+marketName(p.marketplace)+" ↗";
    buy.addEventListener("click",()=>trackAffiliateClick(p));
    const note=document.createElement("p");note.className="detail-note";note.textContent="Harga, stok, dan promo dapat berubah mengikuti informasi terbaru di marketplace. Tautan ini mungkin merupakan tautan afiliasi.";
    info.append(buy,shareBar(p.name),note);layout.append(info);root.append(layout);
    document.title=p.name+" — BANJIR DISCOUNT";
  }
  load().catch(error=>{console.error(error);showState("Terjadi kendala saat memuat produk. Coba muat ulang halaman.");});
})();