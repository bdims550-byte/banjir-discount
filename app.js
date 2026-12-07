(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const menu=document.getElementById("menu"),nav=document.getElementById("nav");
  menu.addEventListener("click",()=>{nav.classList.toggle("open");menu.textContent=nav.classList.contains("open")?"×":"☰";});
  nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>nav.classList.remove("open")));
  document.getElementById("year").textContent=new Date().getFullYear();
  let products=[],activeCategory="",mediaByProduct={};
  const grid=document.getElementById("grid"),count=document.getElementById("count");
  const money=value=>"Rp "+Number(value).toLocaleString("id-ID");
  function safeImage(url){return typeof url==="string"&&/^https?:\/\//i.test(url)?url:"";}
  function render(){
    const q=document.getElementById("search").value.trim().toLowerCase();
    const market=document.getElementById("market").value.toLowerCase();
    const sort=document.getElementById("sort").value;
    let rows=products.filter(p=>(!q||(p.name+" "+(p.description||"")).toLowerCase().includes(q))&&(!market||p.marketplace===market)&&(!activeCategory||p.category_id===activeCategory));
    if(sort==="featured") rows.sort((a,b)=>Number(b.is_featured)-Number(a.is_featured)||new Date(b.published_at||b.created_at)-new Date(a.published_at||a.created_at));
    else rows.sort((a,b)=>new Date(b.published_at||b.created_at)-new Date(a.published_at||a.created_at));
    count.textContent=rows.length+" produk";
    grid.replaceChildren();
    if(!rows.length){
      const empty=document.createElement("div");empty.className="empty";
      const title=document.createElement("h3");title.textContent=products.length?"Produk tidak ditemukan":"Katalog sedang disiapkan";
      const desc=document.createElement("p");desc.textContent=products.length?"Coba kata kunci, kategori, atau marketplace lain.":"Produk rekomendasi akan tampil setelah admin menerbitkan katalog.";
      empty.append(title,desc);grid.append(empty);return;
    }
    const wrap=document.createElement("div");wrap.className="product-grid";
    rows.forEach(p=>{
      const card=document.createElement("article");card.className="product-card";
      const gallery=document.createElement("div");gallery.className="product-gallery";
      const media=(mediaByProduct[p.id]||[]);
      if(media.length){
        media.forEach(item=>{
          if(item.media_type==="video"){
            const video=document.createElement("video");video.className="product-image";video.src=safeImage(item.public_url);video.controls=true;video.playsInline=true;video.preload="metadata";video.setAttribute("aria-label","Video "+p.name);gallery.append(video);
          }else{
            const image=document.createElement("img");image.className="product-image";image.loading="lazy";image.alt=p.name;image.src=safeImage(item.public_url);gallery.append(image);
          }
        });
      }else{
        const image=document.createElement("img");image.className="product-image";image.loading="lazy";image.alt=p.name;
        image.src=safeImage(p.image_url)||"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='600' height='450'%3E%3Crect width='100%25' height='100%25' fill='%23f4f4f4'/%3E%3Ctext x='50%25' y='50%25' text-anchor='middle' fill='%23999' font-size='22'%3EBANJIR DISCOUNT%3C/text%3E%3C/svg%3E";
        gallery.append(image);
      }
      const body=document.createElement("div");body.className="product-body";
      const badge=document.createElement("span");badge.className="market-badge";badge.textContent=p.marketplace.toUpperCase();
      const name=document.createElement("h3");name.textContent=p.name;
      const desc=document.createElement("p");desc.className="product-desc";desc.textContent=p.description||"Lihat detail dan informasi produk di marketplace.";
      const price=document.createElement("strong");price.className="product-price";price.textContent=p.price==null?"Lihat harga di marketplace":money(p.price);
      const old=document.createElement("small");old.className="product-old";if(p.original_price&&p.original_price>p.price){old.textContent=money(p.original_price);}
      const buy=document.createElement("a");buy.className="product-buy";buy.href=p.affiliate_url;buy.target="_blank";buy.rel="noopener noreferrer";buy.textContent="Lihat di "+(p.marketplace==="shopee"?"Shopee":"Lazada")+" ↗";
      buy.addEventListener("click",()=>{db.from("product_clicks").insert({product_id:p.id,marketplace:p.marketplace,referrer:document.referrer||null}).then(({error})=>{if(error)console.warn("Click tracking unavailable",error.message);});});
      body.append(badge,name,desc,price);if(old.textContent)body.append(old);
      const detail=document.createElement("a");detail.className="product-detail-link";detail.href="product.html?id="+encodeURIComponent(p.id);detail.textContent="Detail produk";
      body.append(detail,buy);
      const mediaWrap=document.createElement("div");mediaWrap.className="product-media-wrap";mediaWrap.append(gallery);
      if(gallery.children.length>1){
        const controls=document.createElement("div");controls.className="gallery-controls";
        const prev=document.createElement("button");prev.type="button";prev.className="gallery-arrow";prev.setAttribute("aria-label","Gambar sebelumnya");prev.textContent="‹";
        const next=document.createElement("button");next.type="button";next.className="gallery-arrow";next.setAttribute("aria-label","Gambar berikutnya");next.textContent="›";
        const dots=document.createElement("div");dots.className="gallery-dots";
        const update=()=>{const index=Math.max(0,Math.min(gallery.children.length-1,Math.round(gallery.scrollLeft/Math.max(1,gallery.clientWidth))));dots.querySelectorAll("button").forEach((dot,i)=>dot.classList.toggle("active",i===index));};
        gallery.querySelectorAll(".product-image").forEach((_,i)=>{const dot=document.createElement("button");dot.type="button";dot.className="gallery-dot"+(i===0?" active":"");dot.setAttribute("aria-label","Lihat media "+(i+1));dot.addEventListener("click",()=>gallery.scrollTo({left:i*gallery.clientWidth,behavior:"smooth"}));dots.append(dot);});
        prev.addEventListener("click",()=>gallery.scrollBy({left:-gallery.clientWidth,behavior:"smooth"}));
        next.addEventListener("click",()=>gallery.scrollBy({left:gallery.clientWidth,behavior:"smooth"}));
        gallery.addEventListener("scroll",update,{passive:true});
        controls.append(prev,dots,next);mediaWrap.append(controls);
      }
      card.append(mediaWrap,body);wrap.append(card);
    });
    grid.append(wrap);
  }
  async function loadProducts(){
    const {data,error}=await db.from("products").select("id,name,description,image_url,marketplace,affiliate_url,price,original_price,discount_percentage,is_featured,published_at,created_at,category_id").eq("status","published").order("published_at",{ascending:false});
    if(error){count.textContent="Katalog belum tersedia";console.error("Catalog load failed",error.message);return;}
    products=data||[];
    mediaByProduct={};
    if(products.length){
      const {data:media,error:mediaError}=await db.from("product_media").select("id,product_id,media_type,public_url,sort_order,created_at").in("product_id",products.map(p=>p.id)).order("sort_order").order("created_at");
      if(!mediaError)(media||[]).forEach(item=>{(mediaByProduct[item.product_id] ||= []).push(item);});
    }
    render();
  }
  document.getElementById("search").addEventListener("input",render);
  document.getElementById("market").addEventListener("change",render);
  document.getElementById("sort").addEventListener("change",render);
  document.querySelectorAll(".categories button").forEach(btn=>btn.addEventListener("click",async()=>{
    document.querySelectorAll(".categories button").forEach(b=>b.classList.remove("selected"));btn.classList.add("selected");
    const {data}=await db.from("categories").select("id").eq("name",btn.dataset.cat).maybeSingle();
    activeCategory=data?.id||"";document.getElementById("search").value="";
    document.getElementById("products").scrollIntoView({behavior:"smooth"});render();
  }));
  loadProducts();
})();