(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  // Kirim log klik langsung ke REST API dengan keepalive agar tetap terkirim
  // ketika browser segera membuka tautan marketplace / meninggalkan halaman.
  function trackAffiliateClick(product){
    const payload={
      product_id:product.id,
      marketplace:product.marketplace,
      referrer:document.referrer||null
    };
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
  const menu=document.getElementById("menu"),nav=document.getElementById("nav");
  menu.addEventListener("click",()=>{nav.classList.toggle("open");menu.textContent=nav.classList.contains("open")?"×":"☰";});
  nav.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>nav.classList.remove("open")));
  document.getElementById("year").textContent=new Date().getFullYear();
  let products=[],activeCategory="",mediaByProduct={};
  const grid=document.getElementById("grid"),count=document.getElementById("count");
  const money=value=>"Rp "+Number(value).toLocaleString("id-ID");
  const MARKETS={shopee:"Shopee",lazada:"Lazada",tokopedia:"Tokopedia",tiktokshop:"TikTok Shop",blibli:"Blibli"};
  const marketName=key=>MARKETS[key]||String(key||"Marketplace");
  function safeImage(url){return typeof url==="string"&&/^https?:\/\//i.test(url)?url:"";}
  function discountOf(p){const d=Number(p.discount_percentage);if(d>0)return Math.round(d);const o=Number(p.original_price),pr=Number(p.price);return o>pr&&pr>0?Math.round((o-pr)/o*100):0;}
  function renderHeroDeals(){
    const box=document.getElementById("heroDeals");if(!box)return;
    const deals=products.filter(p=>discountOf(p)>0).sort((a,b)=>discountOf(b)-discountOf(a)).slice(0,2);
    if(!deals.length)return;
    const wrap=document.createElement("div");wrap.className="hero-deals";
    const title=document.createElement("small");title.className="hero-deals-title";title.textContent="DISKON TERBAIK";
    const viewport=document.createElement("div");viewport.className="hero-slider";viewport.setAttribute("aria-label","Produk diskon terbaik");
    const track=document.createElement("div");track.className="hero-track";
    const slides=deals.map(p=>{
      const a=document.createElement("a");a.className="deal-slide";a.href="product.html?id="+encodeURIComponent(p.id);
      const imgBox=document.createElement("div");imgBox.className="deal-slide-img";
      const m=(mediaByProduct[p.id]||[]).find(x=>x.media_type!=="video");
      const src=safeImage(m?m.public_url:p.image_url);
      if(src){const img=document.createElement("img");img.src=src;img.alt=p.name;imgBox.append(img);}
      const badge=document.createElement("span");badge.className="discount-badge";badge.textContent="-"+discountOf(p)+"%";imgBox.append(badge);
      const body=document.createElement("div");body.className="deal-slide-body";
      const name=document.createElement("span");name.className="deal-slide-name";name.textContent=p.name;
      const price=document.createElement("strong");price.className="deal-slide-price";price.textContent=p.price==null?"Lihat harga":money(p.price);
      body.append(name,price);
      if(p.original_price&&p.original_price>p.price){const old=document.createElement("small");old.className="deal-slide-old";old.textContent=money(p.original_price);body.append(old);}
      a.append(imgBox,body);track.append(a);return a;
    });
    viewport.append(track);wrap.append(title,viewport);
    let index=0,timer=null;const dots=[];
    const go=i=>{
      index=(i+deals.length)%deals.length;
      track.style.transform="translateX(-"+index*100+"%)";
      slides.forEach((s,n)=>{s.setAttribute("aria-hidden",n===index?"false":"true");s.tabIndex=n===index?0:-1;});
      dots.forEach((d,n)=>d.classList.toggle("active",n===index));
    };
    if(deals.length>1){
      const dotBox=document.createElement("div");dotBox.className="hero-dots";
      const stop=()=>{clearInterval(timer);timer=null;};
      const start=()=>{stop();if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;timer=setInterval(()=>go(index+1),4000);};
      deals.forEach((_,i)=>{const d=document.createElement("button");d.type="button";d.className="hero-dot";d.setAttribute("aria-label","Lihat produk "+(i+1));d.addEventListener("click",()=>{go(i);start();});dots.push(d);dotBox.append(d);});
      wrap.append(dotBox);
      wrap.addEventListener("mouseenter",stop);wrap.addEventListener("mouseleave",start);
      wrap.addEventListener("focusin",stop);wrap.addEventListener("focusout",start);
      wrap.addEventListener("touchstart",stop,{passive:true});wrap.addEventListener("touchend",start,{passive:true});
      document.addEventListener("visibilitychange",()=>document.hidden?stop():start());
      go(0);start();
    }else{go(0);}
    box.classList.add("has-deals");box.replaceChildren(wrap);
  }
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
      const badge=document.createElement("span");badge.className="market-badge";badge.textContent=marketName(p.marketplace).toUpperCase();
      const name=document.createElement("h3");name.textContent=p.name;
      const desc=document.createElement("p");desc.className="product-desc";desc.textContent=p.description||"Lihat detail dan informasi produk di marketplace.";
      const price=document.createElement("strong");price.className="product-price";price.textContent=p.price==null?"Lihat harga di marketplace":money(p.price);
      const old=document.createElement("small");old.className="product-old";if(p.original_price&&p.original_price>p.price){old.textContent=money(p.original_price);}
      const buy=document.createElement("a");buy.className="product-buy";buy.href=p.affiliate_url;buy.target="_blank";buy.rel="noopener noreferrer";buy.textContent="Lihat di "+marketName(p.marketplace)+" ↗";
      buy.addEventListener("click",()=>trackAffiliateClick(p));
      body.append(badge,name,desc,price);if(old.textContent)body.append(old);
      const detail=document.createElement("a");detail.className="product-detail-link";detail.href="product.html?id="+encodeURIComponent(p.id);detail.textContent="Detail produk";
      body.append(detail,buy);
      const mediaWrap=document.createElement("div");mediaWrap.className="product-media-wrap";mediaWrap.append(gallery);
      const pct=discountOf(p);if(pct>0){const dbadge=document.createElement("span");dbadge.className="discount-badge";dbadge.textContent="-"+pct+"%";mediaWrap.append(dbadge);}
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
    render();renderHeroDeals();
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
