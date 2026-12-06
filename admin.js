(() => {
  const SUPABASE_URL = "https://omcrzbucipibswrfryrt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xef7XOU5kDUuBLx4TgEPjA_C2bJ9jju";
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  const $ = (id) => document.getElementById(id);
  const loginPanel = $("loginPanel"), dashboard = $("dashboard");
  let categories = [];

  function message(id, text, isError=false) {
    const el=$(id); el.textContent=text; el.style.color=isError?"#b93820":"#187343";
  }
  function slugify(value) {
    return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,170);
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
    const list=$("productList"); list.replaceChildren();
    data.forEach(p=>{
      const row=document.createElement("div"); row.className="admin-product";
      const img=document.createElement("img"); img.alt=""; img.loading="lazy"; img.src=p.image_url||""; img.onerror=()=>{img.style.visibility="hidden";};
      const info=document.createElement("div");
      const title=document.createElement("strong"); title.textContent=p.name;
      const meta=document.createElement("small"); meta.textContent=p.marketplace.toUpperCase()+" · "+(p.price==null?"Harga belum diisi":"Rp "+Number(p.price).toLocaleString("id-ID"))+" · ";
      const badge=document.createElement("span"); badge.className="pill"+(p.status==="published"?" live":""); badge.textContent=p.status;
      meta.append(badge); info.append(title,meta);
      const actions=document.createElement("div"); actions.className="admin-actions";
      const edit=document.createElement("button"); edit.className="admin-btn secondary"; edit.textContent="Edit"; edit.addEventListener("click",()=>editProduct(p.id));
      const del=document.createElement("button"); del.className="admin-btn danger"; del.textContent="Hapus"; del.addEventListener("click",()=>deleteProduct(p.id,p.name));
      actions.append(edit,del); row.append(img,info,actions); list.append(row);
    });
  }
  async function editProduct(id){
    const {data,error}=await client.from("products").select("*").eq("id",id).single();
    if(error){message("formMessage","Tidak dapat membuka produk: "+error.message,true);return;}
    $("productId").value=data.id; $("name").value=data.name; $("marketplace").value=data.marketplace;
    $("category").value=data.category_id||""; $("affiliateUrl").value=data.affiliate_url; $("imageUrl").value=data.image_url||"";
    $("price").value=data.price??""; $("originalPrice").value=data.original_price??""; $("description").value=data.description||"";
    $("status").value=data.status; $("featured").value=String(data.is_featured);
    $("formTitle").textContent="Edit Produk"; $("saveBtn").textContent="Simpan Perubahan";
    $("productForm").scrollIntoView({behavior:"smooth",block:"start"});
  }
  async function deleteProduct(id,name){
    if(!confirm('Hapus produk "'+name+'"? Tindakan ini tidak dapat dibatalkan.'))return;
    const {error}=await client.from("products").delete().eq("id",id);
    if(error){message("formMessage","Gagal menghapus: "+error.message,true);return;}
    message("formMessage","Produk berhasil dihapus."); await loadProducts();
  }
  function resetForm(){
    $("productForm").reset(); $("productId").value=""; $("formTitle").textContent="Tambah Produk Baru"; $("saveBtn").textContent="Simpan Produk";
    $("marketplace").value="shopee"; $("status").value="draft"; $("featured").value="false";
  }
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
    $("saveBtn").disabled=true; message("formMessage","Menyimpan produk...");
    const id=$("productId").value;
    const result=id?await client.from("products").update(payload).eq("id",id):await client.from("products").insert(payload);
    $("saveBtn").disabled=false;
    if(result.error){message("formMessage","Gagal menyimpan: "+result.error.message,true);return;}
    message("formMessage",id?"Perubahan produk tersimpan.":"Produk baru berhasil ditambahkan.");
    resetForm(); await loadProducts();
  });
  client.auth.onAuthStateChange((_event)=>{setTimeout(verifyAdmin,0);});
  verifyAdmin();
})();