(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const $ = (id) => document.getElementById(id);
  const loginPanel = $("loginPanel"), dashboard = $("dashboard");
  let categories = [], existingMedia = [];
  const MARKETS = {shopee:"Shopee",lazada:"Lazada",tokopedia:"Tokopedia",tiktokshop:"TikTok Shop",blibli:"Blibli"};
  const marketName = (key) => MARKETS[key] || String(key || "");

  function message(id, text, isError=false) {
    const el=$(id); el.textContent=text; el.style.color=isError?"#b93820":"#187343";
  }
  function slugify(value) {
    return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,170);
  }
  async function apiRequest(url, options={}) {
    const {data:{session}}=await client.auth.getSession();
    if(!session) throw new Error("Sesi login berakhir. Silakan login kembali.");
    const headers=new Headers(options.headers||{});
    headers.set("Authorization","Bearer "+session.access_token);
    return fetch(url,{...options,headers});
  }
  function showLogin(text="") {
    loginPanel.classList.remove("hidden"); dashboard.classList.add("hidden");
    if(text) message("loginMessage",text,true);
  }
  async function verifyAdmin() {
    const {data:{session}} = await client.auth.getSession();
    if(!session){showLogin();return;}
    const {data:profile,error}=await client.from("profiles").select("role,display_name").eq("id",session.user.id).maybeSingle();
    if(error || !profile || !["admin","editor"].includes(profile.role)){
      await client.auth.signOut();
      showLogin("Akun ini tidak memiliki hak akses pengelola.");
      return;
    }
    loginPanel.classList.add("hidden"); dashboard.classList.remove("hidden");
    $("adminIdentity").textContent=(profile.display_name||session.user.email)+" · "+profile.role;
    await loadCategories(); await loadProducts();
    if(typeof window.initAdminArticles==="function") window.initAdminArticles(client,apiRequest);
    if(typeof window.initAdminBanners==="function") window.initAdminBanners(client,apiRequest);
    if(typeof window.initAdminMaintenance==="function") window.initAdminMaintenance(apiRequest);
  }
  $("loginForm").addEventListener("submit",async(e)=>{
    e.preventDefault(); message("loginMessage","Memeriksa akun...");
    const {error}=await client.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});
    if(error){message("loginMessage","Login gagal: "+error.message,true);return;}
    await verifyAdmin();
  });
  $("logoutBtn").addEventListener("click",async()=>{await client.auth.signOut();showLogin("Kamu sudah keluar dari dashboard.");});
  async function loadCategories(){
    const {data,error}=await client.from("categories").select("id,name").eq("is_active",true).order("sort_order").order("name");
    if(error){message("formMessage","Gagal memuat kategori: "+error.message,true);return;}
    categories=data||[]; const select=$("category"); select.replaceChildren(new Option("Tanpa kategori",""));
    categories.forEach(c=>select.add(new Option(c.name,c.id)));
  }
  async function loadProducts(){
    $("productList").textContent="Memuat produk...";
    const {data,error}=await client.from("products").select("id,name,marketplace,price,status,image_url,created_at").order("created_at",{ascending:false});
    if(error){$("productList").textContent="Gagal memuat produk: "+error.message;return;}
    if(!data.length){$("productList").textContent="Belum ada produk. Tambahkan produk pertama melalui formulir di atas.";return;}
    const mediaResult=await client.from("product_media").select("product_id,public_url,media_type,sort_order").in("product_id",data.map(p=>p.id)).order("sort_order");
    const mediaByProduct={}; (mediaResult.data||[]).forEach(m=>{(mediaByProduct[m.product_id] ||= []).push(m);});
    const list=$("productList"); list.replaceChildren();
    data.forEach(p=>{
      const row=document.createElement("div"); row.className="admin-product";
      const img=document.createElement("img"); img.alt=""; img.loading="lazy";
      const firstImage=(mediaByProduct[p.id]||[]).find(m=>m.media_type==="image");
      img.src=firstImage?.public_url||p.image_url||""; img.onerror=()=>{img.style.visibility="hidden";};
      const info=document.createElement("div");
      const title=document.createElement("strong"); title.textContent=p.name;
      const meta=document.createElement("small"); meta.textContent=marketName(p.marketplace).toUpperCase()+" · "+(p.price==null?"Harga belum diisi":"Rp "+Number(p.price).toLocaleString("id-ID"))+" · "+(mediaByProduct[p.id]||[]).length+" media · ";
      const badge=document.createElement("span"); badge.className="pill"+(p.status==="published"?" live":""); badge.textContent=p.status;
      meta.append(badge); info.append(title,meta);
      const actions=document.createElement("div"); actions.className="admin-actions";
      const edit=document.createElement("button"); edit.className="admin-btn secondary"; edit.textContent="Edit"; edit.addEventListener("click",()=>editProduct(p.id));
      const del=document.createElement("button"); del.className="admin-btn danger"; del.textContent="Hapus"; del.addEventListener("click",()=>deleteProduct(p.id,p.name));
      actions.append(edit,del); row.append(img,info,actions); list.append(row);
    });
  }
  function renderSelectedFiles(){
    const wrap=$("selectedMedia"); wrap.replaceChildren();
    Array.from($("mediaFiles").files||[]).forEach(file=>{
      const item=document.createElement("div"); item.className="media-thumb";
      const preview=file.type.startsWith("video/")?document.createElement("video"):document.createElement("img");
      preview.src=URL.createObjectURL(file); if(preview.tagName==="VIDEO"){preview.muted=true;preview.playsInline=true;}
      const caption=document.createElement("small"); caption.textContent=file.name+" · "+(file.size/1024/1024).toFixed(1)+" MB";
      item.append(preview,caption); wrap.append(item);
    });
  }
  function renderExistingMedia(){
    const wrap=$("existingMedia"); wrap.replaceChildren();
    existingMedia.forEach(media=>{
      const item=document.createElement("div"); item.className="media-thumb";
      const preview=media.media_type==="video"?document.createElement("video"):document.createElement("img");
      preview.src=media.public_url; if(preview.tagName==="VIDEO"){preview.controls=true;preview.muted=true;preview.playsInline=true;}
      const caption=document.createElement("small"); caption.textContent=media.media_type==="video"?"Video":"Foto";
      const del=document.createElement("button"); del.type="button"; del.className="admin-btn danger"; del.textContent="Hapus media";
      del.addEventListener("click",()=>removeMedia(media));
      item.append(preview,caption,del); wrap.append(item);
    });
  }
  async function loadProductMedia(productId){
    const {data,error}=await client.from("product_media").select("*").eq("product_id",productId).order("sort_order").order("created_at");
    if(error){message("formMessage","Gagal memuat media: "+error.message,true);return;}
    existingMedia=data||[]; renderExistingMedia();
  }
  async function editProduct(id){
    const {data,error}=await client.from("products").select("*").eq("id",id).single();
    if(error){message("formMessage","Tidak dapat membuka produk: "+error.message,true);return;}
    $("productId").value=data.id; $("name").value=data.name; $("marketplace").value=data.marketplace;
    $("category").value=data.category_id||""; $("affiliateUrl").value=data.affiliate_url; $("imageUrl").value=data.image_url||"";
    $("price").value=data.price??""; $("originalPrice").value=data.original_price??""; $("description").value=data.description||"";
    $("status").value=data.status; $("featured").value=String(data.is_featured);
    $("formTitle").textContent="Edit Produk"; $("saveBtn").textContent="Simpan Perubahan";
    $("mediaFiles").value=""; $("selectedMedia").replaceChildren();
    await loadProductMedia(id);
    $("productForm").scrollIntoView({behavior:"smooth",block:"start"});
  }
  async function removeMedia(media){
    if(!confirm("Hapus media ini dari produk?"))return;
    try{
      const response=await apiRequest("/api/media",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId:media.product_id,objectKey:media.object_key})});
      const result=await response.json(); if(!response.ok)throw new Error(result.error||"Gagal menghapus file dari R2.");
      const {error}=await client.from("product_media").delete().eq("id",media.id);
      if(error)throw error;
      existingMedia=existingMedia.filter(item=>item.id!==media.id); renderExistingMedia();
      message("formMessage","Media berhasil dihapus.");
    }catch(error){message("formMessage","Gagal menghapus media: "+error.message,true);}
  }
  async function deleteProduct(id,name){
    if(!confirm('Hapus produk "'+name+'"? Tindakan ini tidak dapat dibatalkan.'))return;
    const {data:media}=await client.from("product_media").select("*").eq("product_id",id);
    const files=media||[];
    const {error}=await client.from("products").delete().eq("id",id);
    if(error){message("formMessage","Gagal menghapus: "+error.message,true);return;}
    let failed=0;
    for(const item of files){
      try{
        const response=await apiRequest("/api/media",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId:id,objectKey:item.object_key})});
        if(!response.ok) failed++;
      }catch(_){failed++;}
    }
    if(failed>0){
      message("formMessage","Produk dihapus, tetapi "+failed+" dari "+files.length+" file gagal dihapus dari penyimpanan. Gunakan tombol \"Periksa File Tidak Terpakai\" di bagian bawah halaman untuk membersihkannya.",true);
    }else{
      message("formMessage","Produk dan "+files.length+" file medianya berhasil dihapus.");
    }
    await loadProducts();
  }
  function resetForm(){
    $("productForm").reset(); $("productId").value=""; $("formTitle").textContent="Tambah Produk Baru"; $("saveBtn").textContent="Simpan Produk";
    $("marketplace").value="shopee"; $("status").value="draft"; $("featured").value="false";
    $("selectedMedia").replaceChildren(); $("existingMedia").replaceChildren(); existingMedia=[];
  }
  async function uploadSelectedMedia(productId){
    const files=Array.from($("mediaFiles").files||[]);
    let nextOrder=existingMedia.reduce((max,item)=>Math.max(max,Number(item.sort_order)||0),-1)+1;
    for(const file of files){
      const allowed=["image/jpeg","image/png","image/webp","video/mp4"];
      if(!allowed.includes(file.type))throw new Error("Format tidak didukung: "+file.name);
      if(file.size>(file.type==="video/mp4"?100:10)*1024*1024)throw new Error("Ukuran file terlalu besar: "+file.name);
      const form=new FormData(); form.append("productId",productId); form.append("file",file,file.name);
      const response=await apiRequest("/api/media",{method:"POST",body:form});
      const uploaded=await response.json(); if(!response.ok)throw new Error(uploaded.error||"Upload gagal.");
      const {data,error}=await client.from("product_media").insert({
        product_id:productId,media_type:uploaded.media_type,public_url:uploaded.public_url,
        object_key:uploaded.object_key,mime_type:uploaded.mime_type,file_name:uploaded.file_name,sort_order:nextOrder++
      }).select("*").single();
      if(error){
        try{await apiRequest("/api/media",{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({productId,objectKey:uploaded.object_key})});}catch(_){}
        throw error;
      }
      existingMedia.push(data);
      if(uploaded.media_type==="image" && !$("imageUrl").value) $("imageUrl").value=uploaded.public_url;
    }
    renderExistingMedia();
  }
  $("mediaFiles").addEventListener("change",renderSelectedFiles);
  $("resetBtn").addEventListener("click",resetForm);
  $("refreshBtn").addEventListener("click",loadProducts);
  $("productForm").addEventListener("submit",async(e)=>{
    e.preventDefault(); const name=$("name").value.trim(),affiliateUrl=$("affiliateUrl").value.trim();
    if(!/^https?:\/\//i.test(affiliateUrl)){message("formMessage","Link afiliasi harus berupa URL http/https yang valid.",true);return;}
    const price=$("price").value===""?null:Number($("price").value);
    const original=$("originalPrice").value===""?null:Number($("originalPrice").value);
    const discount=(price!==null&&original!==null&&original>0&&price<=original)?Math.round((original-price)/original*10000)/100:null;
    const payload={name,slug:slugify(name),marketplace:$("marketplace").value,category_id:$("category").value||null,
      affiliate_url:affiliateUrl,image_url:$("imageUrl").value.trim()||null,price,original_price:original,
      discount_percentage:discount,description:$("description").value.trim()||null,status:$("status").value,
      is_featured:$("featured").value==="true",published_at:$("status").value==="published"?new Date().toISOString():null};
    $("saveBtn").disabled=true; message("formMessage","Menyimpan data produk...");
    let id=$("productId").value;
    const result=id?await client.from("products").update(payload).eq("id",id).select("id").single():await client.from("products").insert(payload).select("id").single();
    if(result.error){$("saveBtn").disabled=false;message("formMessage","Gagal menyimpan: "+result.error.message,true);return;}
    id=result.data.id; $("productId").value=id;
    try{
      const files=Array.from($("mediaFiles").files||[]);
      if(files.length){message("formMessage","Mengunggah "+files.length+" file ke Cloudflare R2...");await uploadSelectedMedia(id);}
      const firstImage=existingMedia.find(item=>item.media_type==="image");
      if(firstImage && !$("imageUrl").value){
        await client.from("products").update({image_url:firstImage.public_url}).eq("id",id);
      }
      $("saveBtn").disabled=false;
      message("formMessage",files.length?"Produk tersimpan dan media berhasil diunggah.":"Perubahan produk tersimpan.");
      resetForm(); await loadProducts();
    }catch(error){
      $("saveBtn").disabled=false;
      message("formMessage","Produk tersimpan, tetapi upload media gagal: "+error.message+" Kamu bisa mencoba upload kembali saat mengedit produk.",true);
      await loadProducts();
    }
  });
  client.auth.onAuthStateChange((_event)=>{setTimeout(verifyAdmin,0);});
  verifyAdmin();
})();
