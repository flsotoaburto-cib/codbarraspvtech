'use strict';
const DB_NAME='StockScanDB',DB_VERSION=3,PRODUCTS='products',MOVEMENTS='movements',SHOPPING='shopping';
const GH_KEY='stockscan.github.config.v1',GH_STATE='stockscan.github.state.v1',DEVICE_KEY='stockscan.device.v1',DRAFT_KEY='stockscan.product.draft.v1',CATALOG_KEY='stockscan.catalogs.v1',BACKUP_MS=86400000;
let db,scanMode='add',scanner,scannerControls,configScanner,configControls,lastReceiptFile=null,currentPhoto=null,backupBusy=false,scannerBusy=false,lastDecodedCode='',lastDecodedAt=0;
const uid=()=>crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(16).slice(2)}`;

const DEFAULT_CATEGORIES=['Alimentos','Bebidas','Limpieza','Higiene personal','Medicamentos','Mascotas','Congelados','Despensa','Otros'];
const DEFAULT_LOCATIONS=['Despensa','Refrigerador','Congelador','Baño','Lavandería','Bodega','Otro'];
function getCatalogs(){let c;try{c=JSON.parse(localStorage.getItem(CATALOG_KEY))}catch{};return {categories:Array.isArray(c?.categories)&&c.categories.length?c.categories:DEFAULT_CATEGORIES.slice(),locations:Array.isArray(c?.locations)&&c.locations.length?c.locations:DEFAULT_LOCATIONS.slice()}}
function saveCatalogs(c){localStorage.setItem(CATALOG_KEY,JSON.stringify(c));renderCatalogs();populateCatalogSelects()}
function populateSelect(id,values,current){const el=$(id);if(!el)return;const wanted=current??el.value;el.innerHTML=values.map(v=>`<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');if(values.includes(wanted))el.value=wanted}
function populateCatalogSelects(){const c=getCatalogs();populateSelect('category',c.categories);populateSelect('location',c.locations)}
function renderCatalogs(){const c=getCatalogs();if($('categoryCatalogList'))$('categoryCatalogList').innerHTML=c.categories.map((v,i)=>`<div class="catalog-item"><span>${escapeHtml(v)}</span><button type="button" class="danger" data-catdel="${i}">Eliminar</button></div>`).join('');if($('locationCatalogList'))$('locationCatalogList').innerHTML=c.locations.map((v,i)=>`<div class="catalog-item"><span>${escapeHtml(v)}</span><button type="button" class="danger" data-locdel="${i}">Eliminar</button></div>`).join('')}
function setNoExpiryState(){const checked=$('noExpiry')?.checked;$('expiryDate').disabled=!!checked;if(checked)$('expiryDate').value='';saveDraft()}

function deviceInfo(){let d;try{d=JSON.parse(localStorage.getItem(DEVICE_KEY))}catch{}if(!d){const platform=/Android/i.test(navigator.userAgent)?'Android':/iPhone|iPad/i.test(navigator.userAgent)?'iPhone/iPad':'Web';d={id:uid(),name:`${platform} ${new Date().toLocaleDateString('es-CL')}`,platform};localStorage.setItem(DEVICE_KEY,JSON.stringify(d))}return d}
const $=id=>document.getElementById(id),money=n=>new Intl.NumberFormat('es-CL',{style:'currency',currency:'CLP',maximumFractionDigits:0}).format(Number(n||0)),now=()=>new Date().toISOString();
function toast(t){const e=$('toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2800)}
function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,DB_VERSION);r.onupgradeneeded=e=>{const d=e.target.result;if(!d.objectStoreNames.contains(PRODUCTS)){const s=d.createObjectStore(PRODUCTS,{keyPath:'id',autoIncrement:true});s.createIndex('code','code',{unique:false})}if(!d.objectStoreNames.contains(MOVEMENTS)){const s=d.createObjectStore(MOVEMENTS,{keyPath:'id',autoIncrement:true});s.createIndex('productId','productId');s.createIndex('date','date')}if(!d.objectStoreNames.contains(SHOPPING))d.createObjectStore(SHOPPING,{keyPath:'id',autoIncrement:true})};r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)})}
function store(name,mode='readonly'){return db.transaction(name,mode).objectStore(name)}
function all(name){return new Promise((res,rej)=>{const r=store(name).getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function get(name,id){return new Promise((res,rej)=>{const r=store(name).get(id);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function put(name,val){return new Promise((res,rej)=>{const r=store(name,'readwrite').put(val);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function add(name,val){return new Promise((res,rej)=>{const r=store(name,'readwrite').add(val);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function del(name,id){return new Promise((res,rej)=>{const r=store(name,'readwrite').delete(id);r.onsuccess=()=>res();r.onerror=()=>rej(r.error)})}
function daysTo(date){if(!date)return 99999;const a=new Date();a.setHours(0,0,0,0);return Math.ceil((new Date(date+'T00:00:00')-a)/86400000)}
function stockOf(p){return (p.lots||[]).reduce((s,l)=>s+Number(l.qty||0),0)}
function statusOf(p){const q=stockOf(p),d=Math.min(...(p.lots||[]).filter(l=>l.qty>0&&l.expiry).map(l=>daysTo(l.expiry)),99999);return{q,d,out:q<=0,low:q>0&&q<=Number(p.minStock||0),expired:d<0,expiring:d>=0&&d<=30}}
function escapeHtml(v=''){return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
function switchTab(name){
  const target=$('tab-'+name);
  if(!target)throw new Error(`Pestaña no encontrada: ${name}`);
  document.querySelectorAll('.tab-page').forEach(x=>{
    const active=x===target;
    x.classList.toggle('active',active);
    x.hidden=!active;
    x.setAttribute('aria-hidden',String(!active));
  });
  document.querySelectorAll('.tabs button').forEach(x=>{
    const active=x.dataset.tab===name;
    x.classList.toggle('active',active);
    x.setAttribute('aria-selected',String(active));
  });
  try{history.replaceState(null,'',`#${name}`)}catch{}
  window.scrollTo(0,0);
}
function setScanMode(mode){scanMode=mode;$('modeAddBtn').classList.toggle('active',mode==='add');$('modeConsumeBtn').classList.toggle('active',mode==='consume');$('scanModeTitle').textContent=mode==='add'?'Registrar compra':'Consumir producto';$('scanStatus').textContent=mode==='add'?'Escanea para agregar stock.':'Escanea para descontar una unidad.'}
async function findByCode(code){return (await all(PRODUCTS)).find(p=>p.code===String(code).trim())}
async function recordMovement(product,type,qty,price=0,note=''){const d=deviceInfo();await add(MOVEMENTS,{uid:uid(),productId:product.id,productUid:product.uid,productName:product.name,type,qty:Number(qty),price:Number(price||0),date:now(),updatedAt:now(),deviceId:d.id,deviceName:d.name,note});markPending()}
async function changeStock(id,delta,opts={}){try{const p=await get(PRODUCTS,id);if(!p)throw new Error('Producto no encontrado');let remain=Math.abs(Number(delta));if(!remain)return false;p.lots=p.lots||[];if(delta>0){const noExpiry=opts.noExpiry??p.noExpiry??false;p.lots.push({id:uid(),uid:uid(),qty:remain,expiry:noExpiry?'':(opts.expiry||''),lot:opts.lot||'',price:Number(opts.price??p.price??0),purchaseDate:now(),store:opts.store||p.store||''})}else{if(stockOf(p)<remain)throw new Error('No hay suficiente stock');p.lots.sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'));for(const l of p.lots){const take=Math.min(Number(l.qty||0),remain);l.qty=Number(l.qty||0)-take;remain-=take;if(remain<=0)break}}p.updatedAt=now();await put(PRODUCTS,p);await recordMovement(p,delta>0?'entrada':'consumo',Math.abs(delta),opts.price??p.price,opts.note||'');await refresh();return true}catch(e){console.error('Error cambiando stock',e);toast(e.message||'No fue posible actualizar el stock');return false}}
function showScanDetected(code){$('scanDetectedCode').textContent=code;$('scanDetected').classList.remove('hidden');$('scanFrame').classList.add('detected');$('scannerWrap').classList.remove('scanning');$('scanStatus').textContent=`Código detectado: ${code}`;navigator.vibrate?.([70,45,100]);setTimeout(()=>{$('scanDetected').classList.add('hidden');$('scanFrame').classList.remove('detected')},1300)}
function saveDraft(){if(!$('productForm'))return;const data={recordId:$('recordId').value,code:$('code').value,name:$('name').value,category:$('category').value,location:$('location').value,price:$('price').value,store:$('store').value,quantity:$('quantity').value,minStock:$('minStock').value,expiryDate:$('expiryDate').value,lotNumber:$('lotNumber').value,notes:$('notes').value,noExpiry:$('noExpiry')?.checked||false,photo:currentPhoto||'',savedAt:now()};if(data.code||data.name)localStorage.setItem(DRAFT_KEY,JSON.stringify(data))}
function clearDraft(){localStorage.removeItem(DRAFT_KEY);$('draftNotice')?.classList.add('hidden')}
function restoreDraft(){let d;try{d=JSON.parse(localStorage.getItem(DRAFT_KEY))}catch{}if(!d||(!d.code&&!d.name))return;populateCatalogSelects();for(const k of ['recordId','code','name','category','location','price','store','quantity','minStock','expiryDate','lotNumber','notes'])if($(k)&&d[k]!==undefined)$(k).value=d[k];if($('noExpiry'))$('noExpiry').checked=!!d.noExpiry;setNoExpiryState();currentPhoto=d.photo||null;if(currentPhoto){$('photoPreview').src=currentPhoto;$('photoPreview').classList.remove('hidden')}$('draftNotice').classList.remove('hidden')}
async function openNewProductForm(code){
  const cleanCode=String(code||'').trim();
  // Primero abre la ficha. Así, incluso si iOS presenta un error al cerrar
  // la cámara, el usuario queda inmediatamente en Inventario.
  switchTab('inventory');
  resetForm(true);
  $('code').value=cleanCode;
  $('quantity').value='1';
  $('draftNotice').classList.remove('hidden');
  $('draftNotice').textContent=`Código ${cleanCode} capturado. Completa la ficha sin límite de tiempo y presiona Guardar producto.`;
  saveDraft();
  stopScanner();
  $('scanResultPanel')?.classList.add('hidden');

  const focusForm=()=>{
    const form=$('productForm');
    if(form){
      try{form.scrollIntoView({block:'start',behavior:'auto'})}catch{window.scrollTo(0,0)}
    }
    try{$('name')?.focus({preventScroll:true})}catch{$('name')?.focus()}
  };
  requestAnimationFrame(()=>requestAnimationFrame(focusForm));
  setTimeout(focusForm,250);
  toast('Ficha abierta. Completa los datos y presiona Guardar producto');
  // Consulta opcional en segundo plano; nunca controla la navegación.
  setTimeout(()=>lookupProduct(cleanCode).then(()=>saveDraft()).catch(()=>{}),300);
}
async function processCode(code){
  code=String(code||'').trim();
  if(!code||scannerBusy)return;
  const t=Date.now();
  if(code===lastDecodedCode&&t-lastDecodedAt<2500)return;
  lastDecodedCode=code;lastDecodedAt=t;scannerBusy=true;
  showScanDetected(code);
  try{
    const p=await findByCode(code);
    if(p){
      if(scanMode==='consume'){
        stopScanner();
        const ok=await changeStock(p.id,-1);
        if(ok)toast(`${p.name}: -1 unidad`);
      }else{
        stopScanner();
        $('scanResultPanel').classList.remove('hidden');
        $('scanResultName').textContent=p.name;
        $('scanResultStock').textContent=`Stock ${stockOf(p)}`;
        $('scanResultActions').innerHTML=`<button data-quickadd="${p.id}">+1 unidad</button><button data-quickaddmany="${p.id}" class="secondary">Agregar varias</button><button data-editgo="${p.id}" class="secondary">Editar ficha</button>`;
        toast('Producto encontrado');
      }
      return;
    }
    if(scanMode==='consume'){
      stopScanner();
      toast('Producto no registrado');
      return;
    }
    await openNewProductForm(code);
  }catch(e){
    console.error('Error procesando código',e);
    // Recuperación defensiva: abre igualmente la ficha si el código no existe.
    try{switchTab('inventory');$('code').value=code;$('draftNotice').classList.remove('hidden');saveDraft()}catch{}
    toast('Código detectado. Completa la ficha de inventario');
  }finally{
    scannerBusy=false;
  }
}
async function startScanner(){if(!window.ZXingBrowser)return toast('Lector no disponible');stopScanner();scannerBusy=false;lastDecodedCode='';try{scanner=new ZXingBrowser.BrowserMultiFormatReader();$('scannerWrap').classList.remove('hidden');$('scannerWrap').classList.add('scanning');$('stopScanBtn').classList.remove('hidden');$('scanStatus').textContent='Cámara activa. Acerca el código, evita reflejos y mantenlo dentro del recuadro.';const constraints={audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30},advanced:[{focusMode:'continuous'}]}};scannerControls=await scanner.decodeFromConstraints(constraints,$('scannerVideo'),(r,e)=>{if(r)processCode(r.getText())});const track=$('scannerVideo').srcObject?.getVideoTracks?.()[0];if(track?.applyConstraints){try{await track.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch{}}}catch(e){console.error(e);stopScanner();$('scanStatus').textContent='No fue posible abrir la cámara. Revisa el permiso de cámara del navegador.';toast('No fue posible abrir la cámara')}}
function stopScanner(){
  // ZXing expone métodos distintos según versión/navegador. Ningún error de
  // cierre debe impedir abrir la ficha del producto en iPhone/Chrome iOS.
  try{scannerControls?.stop?.()}catch(e){console.warn('No se pudo detener control ZXing',e)}
  try{scanner?.reset?.()}catch(e){console.warn('No se pudo reiniciar ZXing',e)}
  try{
    const video=$('scannerVideo');
    const stream=video?.srcObject;
    stream?.getTracks?.().forEach(track=>{try{track.stop()}catch{}});
    if(video){video.pause?.();video.srcObject=null}
  }catch(e){console.warn('No se pudo liberar la cámara',e)}
  scannerControls=null;scanner=null;
  $('scannerWrap')?.classList.remove('scanning');
  $('scannerWrap')?.classList.add('hidden');
  $('stopScanBtn')?.classList.add('hidden');
  $('scanDetected')?.classList.add('hidden');
  $('scanFrame')?.classList.remove('detected');
}
async function lookupProduct(code=$('code').value.trim()){if(!code)return toast('Ingresa un código');try{$('lookupProductBtn').disabled=true;$('lookupProductBtn').textContent='Buscando…';const r=await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,categories,image_front_small_url`);const j=await r.json();if(j.status===1){const p=j.product||{};if(!$('name').value)$('name').value=p.product_name||p.brands||'';if(p.categories?.toLowerCase().includes('beverage'))$('category').value='Bebidas';if(p.image_front_small_url){currentPhoto=p.image_front_small_url;$('photoPreview').src=currentPhoto;$('photoPreview').classList.remove('hidden')}toast('Datos encontrados; revisa antes de guardar')}else toast('Producto no encontrado en la base externa')}catch{toast('No se pudo consultar la base externa')}finally{$('lookupProductBtn').disabled=false;$('lookupProductBtn').textContent='Buscar datos por código'}}
function resetForm(removeDraft=false){$('productForm').reset();$('recordId').value='';$('quantity').value=1;$('minStock').value=1;populateCatalogSelects();const c=getCatalogs();$('category').value=c.categories[0]||'Otros';$('location').value=c.locations[0]||'Otro';$('noExpiry').checked=false;setNoExpiryState();$('photoPreview').classList.add('hidden');$('productPhoto').value='';currentPhoto=null;if(removeDraft)clearDraft()}
async function fileToData(file,max=900){if(!file)return null;return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const scale=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=img.width*scale;c.height=img.height*scale;c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.72))};img.onerror=rej;img.src=u})}
async function saveProduct(e){
  e.preventDefault();
  const submit=e.submitter||$('productForm').querySelector('button[type="submit"]');
  if(submit)submit.disabled=true;
  try{
    const rawId=$('recordId').value;
    const id=rawId===''?null:Number(rawId);
    const code=$('code').value.trim(),name=$('name').value.trim();
    if(!code||!name)throw new Error('Completa código y nombre');
    const products=await all(PRODUCTS);
    const duplicate=products.find(x=>String(x.code).trim()===code&&x.id!==id);
    if(duplicate)throw new Error('Ese código ya pertenece a otro producto');
    let p=id!==null?await get(PRODUCTS,id):null;
    if(id!==null&&!p)throw new Error('No se encontró el producto que intentas actualizar');
    const qty=Math.max(0,Number($('quantity').value||0));
    const photoFile=$('productPhoto').files[0];
    if(photoFile)currentPhoto=await fileToData(photoFile);
    const expiry=$('noExpiry').checked?'':$('expiryDate').value;
    const base={uid:p?.uid||uid(),code,name,category:$('category').value,location:$('location').value,price:Number($('price').value||0),store:$('store').value.trim(),minStock:Math.max(0,Number($('minStock').value||0)),notes:$('notes').value.trim(),photo:currentPhoto||p?.photo||'',noExpiry:$('noExpiry').checked,updatedAt:now()};
    if(p){
      const oldQty=stockOf(p);Object.assign(p,base);p.lots=p.lots||[];
      let active=p.lots.find(l=>Number(l.qty||0)>0);
      if(active){active.expiry=expiry;active.lot=$('lotNumber').value.trim();active.price=base.price;active.store=base.store}
      if(qty>oldQty)p.lots.push({id:uid(),uid:uid(),qty:qty-oldQty,expiry,lot:$('lotNumber').value.trim(),price:base.price,purchaseDate:now(),store:base.store});
      if(qty<oldQty){let remain=oldQty-qty;for(const l of [...p.lots].sort((a,b)=>(a.expiry||'9999').localeCompare(b.expiry||'9999'))){const take=Math.min(Number(l.qty||0),remain);l.qty=Number(l.qty||0)-take;remain-=take;if(remain<=0)break}}
      await put(PRODUCTS,p);
      if(qty!==oldQty)await recordMovement(p,qty>oldQty?'entrada':'consumo',Math.abs(qty-oldQty),base.price,'Ajuste desde ficha');
      else markPending();
      toast('Producto actualizado correctamente');
    }else{
      p={...base,createdAt:now(),lots:qty?[{id:uid(),uid:uid(),qty,expiry,lot:$('lotNumber').value.trim(),price:base.price,purchaseDate:now(),store:base.store}]:[]};
      p.id=await add(PRODUCTS,p);if(qty>0)await recordMovement(p,'entrada',qty,base.price,'Registro inicial');else markPending();
      toast('Producto creado correctamente');
    }
    clearDraft();resetForm(false);await refresh();switchTab('inventory');
  }catch(err){console.error('Error guardando producto',err);toast(err.message||'No fue posible guardar el producto')}
  finally{if(submit)submit.disabled=false}
}
async function editProduct(id){const p=await get(PRODUCTS,id);if(!p)return toast('Producto no encontrado');populateCatalogSelects();$('recordId').value=String(p.id);$('code').value=p.code||'';$('name').value=p.name||'';$('category').value=p.category||getCatalogs().categories[0];$('location').value=p.location||getCatalogs().locations[0];$('price').value=p.price||0;$('store').value=p.store||'';$('quantity').value=stockOf(p);$('minStock').value=p.minStock||0;const active=(p.lots||[]).find(l=>Number(l.qty||0)>0);$('expiryDate').value=active?.expiry||'';$('noExpiry').checked=!!p.noExpiry||!active?.expiry;setNoExpiryState();$('lotNumber').value=active?.lot||'';$('notes').value=p.notes||'';currentPhoto=p.photo||null;if(currentPhoto){$('photoPreview').src=currentPhoto;$('photoPreview').classList.remove('hidden')}else $('photoPreview').classList.add('hidden');switchTab('inventory');setTimeout(()=>{$('productForm').scrollIntoView({behavior:'smooth',block:'start'});$('name').focus()},100)}
async function deleteProduct(id){if(!confirm('¿Eliminar definitivamente este producto, su stock y su historial local?'))return;try{const mov=await all(MOVEMENTS);for(const m of mov.filter(x=>x.productId===id))await del(MOVEMENTS,m.id);await del(PRODUCTS,id);markPending();await refresh();toast('Producto eliminado')}catch(e){console.error(e);toast('No fue posible eliminar el producto')}}
function productCard(p,compact=false){const s=statusOf(p),nearest=(p.lots||[]).filter(l=>l.qty>0&&l.expiry).sort((a,b)=>a.expiry.localeCompare(b.expiry))[0];const cls=s.out?'out':s.low?'low':'';return `<article class="product-card">${p.photo?`<img class="product-photo" src="${escapeHtml(p.photo)}">`:''}<div class="product-top"><div><div class="product-title">${escapeHtml(p.name)}</div><div class="code">${escapeHtml(p.code)}</div></div><span class="stock ${cls}">${s.q} un.</span></div><div class="meta"><span><b>${escapeHtml(p.category||'Otros')}</b>Categoría</span><span><b>${escapeHtml(p.location||'Otro')}</b>Ubicación</span><span><b>${money(p.price)}</b>Precio</span><span><b>${nearest?.expiry||'Sin fecha'}</b>Vencimiento</span></div>${!compact?`<div class="lot-list">${(p.lots||[]).filter(l=>l.qty>0).map(l=>`Lote ${escapeHtml(l.lot||'s/n')}: ${l.qty} un. ${l.expiry?'· vence '+l.expiry:''}`).join('<br>')||'Sin lotes activos'}</div><div class="card-actions"><button data-consume="${p.id}">➖ Consumir</button><button data-addone="${p.id}">➕ Comprar</button><button data-history="${p.id}" class="secondary">Historial</button><button data-edit="${p.id}" class="secondary">Editar</button><button data-delete="${p.id}" class="danger">Eliminar</button></div>`:''}</article>`}
async function renderInventory(){let ps=await all(PRODUCTS),q=$('searchInput').value.toLowerCase(),f=$('filterSelect').value;ps=ps.filter(p=>!q||[p.name,p.code,p.category,p.location].join(' ').toLowerCase().includes(q));ps=ps.filter(p=>{const s=statusOf(p);return f==='all'||(f==='low'&&s.low)||(f==='out'&&s.out)||(f==='expired'&&s.expired)||(f==='expiring'&&s.expiring)||(f==='consumeFirst'&&(s.expired||s.expiring))});if(f==='consumeFirst')ps.sort((a,b)=>statusOf(a).d-statusOf(b).d);$('resultCount').textContent=`${ps.length} productos`;$('productList').innerHTML=ps.length?ps.map(p=>productCard(p)).join(''):'<div class="empty">Sin resultados</div>'}
async function renderDashboard(){const ps=await all(PRODUCTS),ss=ps.map(statusOf),mov=await all(MOVEMENTS);$('kpiProducts').textContent=ps.length;$('kpiUnits').textContent=ss.reduce((a,s)=>a+s.q,0);$('kpiValue').textContent=money(ps.reduce((a,p)=>a+stockOf(p)*Number(p.price||0),0));$('kpiLow').textContent=ss.filter(s=>s.low).length;$('kpiOut').textContent=ss.filter(s=>s.out).length;$('kpiExpiring').textContent=ss.filter(s=>s.expiring).length;$('kpiExpired').textContent=ss.filter(s=>s.expired).length;$('kpiBackup').textContent=getGhState().lastBackupAt?'OK':'Pend.';const attention=ps.filter(p=>{const s=statusOf(p);return s.expired||s.expiring||s.low||s.out}).sort((a,b)=>statusOf(a).d-statusOf(b).d).slice(0,8);$('attentionList').innerHTML=attention.length?attention.map(p=>productCard(p,true)).join(''):'<div class="empty">Sin alertas</div>';drawChart(mov);const totals={};mov.filter(m=>m.type==='consumo').forEach(m=>totals[m.productName]=(totals[m.productName]||0)+m.qty);$('topConsumed').innerHTML=Object.entries(totals).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([n,v])=>`<div class="movement-row"><b>${escapeHtml(n)}</b>: ${v} unidades consumidas</div>`).join('')}
function drawChart(mov){const c=$('movementChart'),ctx=c.getContext('2d'),dpr=devicePixelRatio||1,w=c.clientWidth||700,h=180;c.width=w*dpr;c.height=h*dpr;ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);const days=[...Array(30)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-(29-i));return d.toISOString().slice(0,10)}),ins=days.map(d=>mov.filter(m=>m.date.startsWith(d)&&m.type==='entrada').reduce((s,m)=>s+m.qty,0)),outs=days.map(d=>mov.filter(m=>m.date.startsWith(d)&&m.type==='consumo').reduce((s,m)=>s+m.qty,0)),max=Math.max(1,...ins,...outs),pad=24;ctx.strokeStyle='#cbd5e1';ctx.beginPath();ctx.moveTo(pad,10);ctx.lineTo(pad,h-pad);ctx.lineTo(w-8,h-pad);ctx.stroke();[[ins,'#2563eb'],[outs,'#b91c1c']].forEach(([arr,col])=>{ctx.strokeStyle=col;ctx.lineWidth=2;ctx.beginPath();arr.forEach((v,i)=>{const x=pad+i*(w-pad-10)/29,y=h-pad-v*(h-45)/max;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()});ctx.fillStyle='#475569';ctx.font='11px sans-serif';ctx.fillText('Entradas',pad+5,16);ctx.fillText('Consumos',pad+72,16)}
async function renderShopping(){const ps=await all(PRODUCTS),manual=await all(SHOPPING),auto=ps.filter(p=>stockOf(p)<=Number(p.minStock||0)).map(p=>({id:'p'+p.id,productId:p.id,name:p.name,qty:Math.max(1,Number(p.minStock||1)-stockOf(p)+1),auto:true,done:false})),items=[...auto,...manual];$('shoppingList').innerHTML=items.length?items.map(i=>`<div class="shopping-item ${i.done?'done':''}"><input type="checkbox" data-shopcheck="${i.id}" ${i.done?'checked':''}><div class="grow"><b>${escapeHtml(i.name)}</b><div class="muted">Cantidad sugerida: ${i.qty}${i.auto?' · automática':''}</div></div>${i.auto?'':`<button data-shopdel="${i.id}" class="danger">×</button>`}</div>`).join(''):'<div class="empty">La lista está vacía</div>'}
async function addManualShopping(e){e.preventDefault();const n=$('manualShoppingName').value.trim();if(!n)return;await add(SHOPPING,{uid:uid(),name:n,qty:Number($('manualShoppingQty').value||1),done:false,createdAt:now(),updatedAt:now(),deviceId:deviceInfo().id});e.target.reset();$('manualShoppingQty').value=1;renderShopping()}
async function shareShopping(){const ps=await all(PRODUCTS),manual=await all(SHOPPING),lines=[...ps.filter(p=>stockOf(p)<=Number(p.minStock||0)).map(p=>`☐ ${p.name} x${Math.max(1,p.minStock-stockOf(p)+1)}`),...manual.filter(x=>!x.done).map(x=>`☐ ${x.name} x${x.qty}`)],text='Lista de compras StockScan\n\n'+lines.join('\n');if(navigator.share)await navigator.share({title:'Lista de compras',text});else{await navigator.clipboard.writeText(text);toast('Lista copiada')}}
async function showHistory(id){const p=await get(PRODUCTS,id),m=(await all(MOVEMENTS)).filter(x=>x.productId===id).sort((a,b)=>b.date.localeCompare(a.date));alert(`${p.name}\n\n${m.slice(0,20).map(x=>`${new Date(x.date).toLocaleString('es-CL')} · ${x.type} ${x.qty}`).join('\n')||'Sin movimientos'}`)}
async function refresh(){await Promise.all([renderInventory(),renderDashboard(),renderShopping()]);renderGhState()}
function download(name,text,type='application/json'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500)}
async function exportJSON(){download(`stockscan-${Date.now()}.json`,JSON.stringify(await backupPayload(),null,2))}
async function exportCSV(){const ps=await all(PRODUCTS),rows=[['codigo','nombre','categoria','ubicacion','precio','stock','stock_minimo','vencimiento','comercio'],...ps.map(p=>[p.code,p.name,p.category,p.location,p.price,stockOf(p),p.minStock,(p.lots||[]).find(l=>l.qty>0)?.expiry||'',p.store])];download(`stockscan-${Date.now()}.csv`,rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\n'),'text/csv')}
async function importData(file){if(!file)return;const text=await file.text();if(file.name.toLowerCase().endsWith('.json')){const j=JSON.parse(text),ps=j.products||j;for(const p of ps){delete p.id;await add(PRODUCTS,p)}if(j.movements)for(const m of j.movements){delete m.id;await add(MOVEMENTS,m)}}else{const lines=text.split(/\r?\n/).filter(Boolean),heads=lines.shift().split(',').map(x=>x.replaceAll('"','').trim());for(const line of lines){const vals=(line.match(/("[^"]*(?:""[^"]*)*"|[^,]+)/g)||[]).map(x=>x.replace(/^"|"$/g,'').replaceAll('""','"'));const o=Object.fromEntries(heads.map((h,i)=>[h,vals[i]||'']));await add(PRODUCTS,{code:o.codigo||o.code||crypto.randomUUID(),name:o.nombre||o.name||'Producto',category:o.categoria||'Otros',location:o.ubicacion||'Otro',price:Number(o.precio||0),minStock:Number(o.stock_minimo||1),store:o.comercio||'',lots:[{id:crypto.randomUUID(),qty:Number(o.stock||o.cantidad||0),expiry:o.vencimiento||'',lot:'',price:Number(o.precio||0),purchaseDate:now()}],createdAt:now(),updatedAt:now()})}}markPending();await refresh();toast('Datos importados')}
async function backupPayload(){const products=await all(PRODUCTS),movements=await all(MOVEMENTS),shopping=await all(SHOPPING);return{app:'StockScan Hogar',schemaVersion:5,syncModel:'movements-v1',backupAt:now(),sourceDevice:deviceInfo(),catalogs:getCatalogs(),productCount:products.length,totalUnits:products.reduce((s,p)=>s+stockOf(p),0),products,movements,shopping}}
function ghConfig(){try{return JSON.parse(localStorage.getItem(GH_KEY))}catch{return null}}function getGhState(){try{return JSON.parse(localStorage.getItem(GH_STATE))||{}}catch{return {}}}function saveGhState(x){localStorage.setItem(GH_STATE,JSON.stringify({...getGhState(),...x}));renderGhState()}function markPending(){saveGhState({pending:true,status:'Cambios pendientes'})}
function readGhForm(){return{owner:$('githubOwner').value.trim(),repo:$('githubRepo').value.trim(),branch:$('githubBranch').value.trim()||'main',path:$('githubPath').value.trim().replace(/^\/+/,''),token:$('githubToken').value.trim(),autoBackup:$('githubAutoBackup').checked}}
function fillGh(c=ghConfig()){if(!c)return;['Owner','Repo','Branch','Path','Token'].forEach(k=>$('github'+k).value=c[k.toLowerCase()]||'');$('githubAutoBackup').checked=c.autoBackup!==false}
function renderGhState(){const c=ghConfig(),s=getGhState();$('githubStatusBadge').textContent=!c?.token?'No configurado':s.error?'Error':s.pending?'Pendiente':'Configurado';$('githubStatusBadge').className='badge '+(!c?.token?'neutral':s.error?'error':'');$('lastBackupAt').textContent=s.lastBackupAt?new Date(s.lastBackupAt).toLocaleString('es-CL'):'Nunca';$('lastBackupStatus').textContent=s.status||'Pendiente';$('nextBackupAt').textContent=!c?.autoBackup?'Desactivado':s.lastBackupAt?new Date(new Date(s.lastBackupAt).getTime()+BACKUP_MS).toLocaleString('es-CL'):'Próxima apertura'}
async function normalizeSyncData(){
 const products=await all(PRODUCTS), byId=new Map();
 for(const p of products){let changed=false;if(!p.uid){p.uid=uid();changed=true}p.lots=p.lots||[];for(const l of p.lots){if(!l.uid){l.uid=l.id||uid();changed=true}}if(!p.updatedAt){p.updatedAt=p.createdAt||now();changed=true}if(changed)await put(PRODUCTS,p);byId.set(p.id,p)}
 for(const m of await all(MOVEMENTS)){let changed=false;if(!m.uid){m.uid=`legacy-${m.productId}-${m.date}-${m.type}-${m.qty}`;changed=true}if(!m.productUid&&byId.get(m.productId)){m.productUid=byId.get(m.productId).uid;changed=true}if(!m.updatedAt){m.updatedAt=m.date||now();changed=true}if(changed)await put(MOVEMENTS,m)}
 for(const x of await all(SHOPPING)){let changed=false;if(!x.uid){x.uid=`shop-${x.id}-${x.createdAt||''}`;changed=true}if(!x.updatedAt){x.updatedAt=x.createdAt||now();changed=true}if(changed)await put(SHOPPING,x)}
}
function newer(a,b){return new Date(a?.updatedAt||a?.createdAt||0)>=new Date(b?.updatedAt||b?.createdAt||0)}
async function mergeRemotePayload(remote){if(remote?.catalogs){const local=getCatalogs();saveCatalogs({categories:[...new Set([...local.categories,...(remote.catalogs.categories||[])])],locations:[...new Set([...local.locations,...(remote.catalogs.locations||[])])]});}
 if(!remote||!Array.isArray(remote.products))return {products:0,movements:0};
 await normalizeSyncData();let pc=0,mc=0;
 let localProducts=await all(PRODUCTS);
 for(const rp0 of remote.products){const rp=structuredClone(rp0);if(!rp.uid)rp.uid=`code-${rp.code||uid()}`;let lp=localProducts.find(x=>x.uid===rp.uid)||(rp.code&&localProducts.find(x=>x.code===rp.code));if(!lp){delete rp.id;rp.lots=(rp.lots||[]).map(l=>({...l,id:l.id||l.uid||uid(),uid:l.uid||l.id||uid()}));rp.id=await add(PRODUCTS,rp);localProducts.push(rp);pc++}else if(newer(rp,lp)){const id=lp.id;Object.assign(lp,rp,{id,uid:lp.uid||rp.uid});await put(PRODUCTS,lp);pc++}}
 const products=await all(PRODUCTS),pByUid=new Map(products.map(x=>[x.uid,x]));
 const localMov=await all(MOVEMENTS),seen=new Set(localMov.map(m=>m.uid||`legacy-${m.productId}-${m.date}-${m.type}-${m.qty}`));
 for(const rm0 of remote.movements||[]){const rm=structuredClone(rm0),key=rm.uid||`legacy-${rm.productUid||rm.productId}-${rm.date}-${rm.type}-${rm.qty}`;if(seen.has(key))continue;rm.uid=key;const p=pByUid.get(rm.productUid);if(p)rm.productId=p.id;delete rm.id;await add(MOVEMENTS,rm);seen.add(key);mc++}
 const localShop=await all(SHOPPING),shopByUid=new Map(localShop.map(x=>[x.uid,x]));
 for(const rx0 of remote.shopping||[]){const rx=structuredClone(rx0);rx.uid=rx.uid||`shop-${rx.id}-${rx.createdAt||''}`;const lx=shopByUid.get(rx.uid);if(!lx){delete rx.id;await add(SHOPPING,rx)}else if(newer(rx,lx)){const id=lx.id;await put(SHOPPING,{...rx,id})}}
 await recalculateStocksFromMovements();return {products:pc,movements:mc}
}
async function recalculateStocksFromMovements(){
 const products=await all(PRODUCTS),movements=await all(MOVEMENTS),sum=new Map();
 for(const m of movements){if(!m.productUid)continue;const sign=m.type==='consumo'?-1:1;sum.set(m.productUid,(sum.get(m.productUid)||0)+sign*Number(m.qty||0))}
 for(const p of products){if(!sum.has(p.uid))continue;const target=Math.max(0,sum.get(p.uid)),current=stockOf(p),diff=target-current;if(!diff)continue;p.lots=p.lots||[];if(diff>0)p.lots.push({id:uid(),uid:uid(),qty:diff,expiry:'',lot:'SYNC',price:Number(p.price||0),purchaseDate:now(),store:'Sincronización'});else{let left=Math.abs(diff);p.lots.sort((a,b)=>(b.expiry||'').localeCompare(a.expiry||''));for(const l of p.lots){const take=Math.min(Number(l.qty||0),left);l.qty-=take;left-=take;if(left<=0)break}}p.updatedAt=now();await put(PRODUCTS,p)}
}
async function syncGithub(manual=false){
 const c=ghConfig();if(!c?.token)return manual&&toast('Configura GitHub primero');if(!navigator.onLine){saveGhState({pending:true,error:'Sin conexión',status:'Sincronización pendiente'});return}if(backupBusy)return;backupBusy=true;$('backupNowBtn').disabled=true;const syncBtn=$('syncNowBtn');if(syncBtn)syncBtn.disabled=true;
 try{await normalizeSyncData();let remote=null,sha;const base=`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${c.path.split('/').map(encodeURIComponent).join('/')}`,getUrl=`${base}?ref=${encodeURIComponent(c.branch)}`;try{const f=await ghReq(getUrl);sha=f.sha;const txt=new TextDecoder().decode(Uint8Array.from(atob(f.content.replace(/\n/g,'')),x=>x.charCodeAt(0)));remote=JSON.parse(txt)}catch(e){if(!e.message.includes('404'))throw e}let merged={products:0,movements:0};if(remote)merged=await mergeRemotePayload(remote);const body={message:`Sincronización StockScan ${now()} · ${deviceInfo().name}`,content:b64(JSON.stringify(await backupPayload(),null,2)),branch:c.branch};if(sha)body.sha=sha;await ghReq(base,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});saveGhState({lastBackupAt:now(),lastSyncAt:now(),pending:false,error:null,status:`Sincronizado · ${merged.products} productos y ${merged.movements} movimientos recibidos`});await refresh();toast('Dispositivos sincronizados')
 }catch(e){saveGhState({pending:true,error:e.message,status:e.message});toast(e.message)}finally{backupBusy=false;$('backupNowBtn').disabled=false;if(syncBtn)syncBtn.disabled=false}
}
async function ghReq(url,opt={}){const c=ghConfig(),r=await fetch(url,{...opt,headers:{Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',Authorization:`Bearer ${c.token}`,...opt.headers}});if(!r.ok){let m='';try{m=(await r.json()).message}catch{}throw new Error(`GitHub ${r.status}: ${m}`)}return r.status===204?null:r.json()}
function b64(s){const b=new TextEncoder().encode(s);let x='';for(let i=0;i<b.length;i+=8192)x+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(x)}
async function backupGithub(manual=false){return syncGithub(manual)}
async function maybeBackup(reason){const c=ghConfig(),s=getGhState(),due=!s.lastBackupAt||Date.now()-new Date(s.lastBackupAt)>BACKUP_MS||(reason==='online'&&s.pending);if(c?.autoBackup&&navigator.onLine&&due)await backupGithub()}
async function fetchBackup(){const c=ghConfig();if(!c?.token)throw new Error('GitHub no configurado');const u=`https://api.github.com/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}/contents/${c.path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(c.branch)}`,j=await ghReq(u),txt=new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\n/g,'')),c=>c.charCodeAt(0)));return JSON.parse(txt)}
async function validateBackup(){try{const j=await fetchBackup();toast(`Respaldo válido: ${j.productCount||j.products?.length||0} productos`)}catch(e){toast(e.message)}}
async function restoreBackup(){if(!confirm('Se fusionarán los datos de GitHub con este dispositivo. ¿Continuar?'))return;try{const j=await fetchBackup(),r=await mergeRemotePayload(j);markPending();await refresh();toast(`Restaurado: ${r.products} productos y ${r.movements} movimientos`)}catch(e){toast(e.message)}}
function importGhFile(file){if(!file)return;file.text().then(t=>{const j=JSON.parse(t),c=j.github||j;localStorage.setItem(GH_KEY,JSON.stringify({owner:c.owner||c.usuario,repo:c.repo||c.repositorio,branch:c.branch||c.rama||'main',path:c.path||c.archivo||'data/inventario-backup.json',token:c.token,autoBackup:c.autoBackup!==false}));fillGh();renderGhState();$('setupWizard').classList.add('hidden');toast('Configuración importada')}).catch(()=>toast('Archivo inválido'))}
async function startConfigQr(){if(!window.ZXingBrowser)return;configScanner=new ZXingBrowser.BrowserMultiFormatReader();$('configQrScanner').classList.remove('hidden');$('stopConfigQrBtn').classList.remove('hidden');configControls=await configScanner.decodeFromConstraints({audio:false,video:{facingMode:{ideal:'environment'}}},$('configQrVideo'),r=>{if(!r)return;try{const raw=r.getText(),j=raw.startsWith('stockscan://')?Object.fromEntries(new URL(raw).searchParams):JSON.parse(raw),c=j.github||j;localStorage.setItem(GH_KEY,JSON.stringify({owner:c.owner,repo:c.repo,branch:c.branch||'main',path:c.path||'data/inventario-backup.json',token:c.token,autoBackup:true}));fillGh();stopConfigQr();$('setupWizard').classList.add('hidden');toast('QR configurado')}catch{toast('QR inválido')}})}function stopConfigQr(){configControls?.stop();configScanner?.reset();configControls=null;configScanner=null;$('configQrScanner').classList.add('hidden');$('stopConfigQrBtn').classList.add('hidden')}
async function processReceipt(){if(!lastReceiptFile||!window.Tesseract)return;try{$('processReceiptBtn').textContent='Procesando…';$('processReceiptBtn').disabled=true;const r=await Tesseract.recognize(lastReceiptFile,'spa',{logger:m=>{if(m.progress)$('receiptText').value=`Procesando ${Math.round(m.progress*100)}%`}});$('receiptText').value=r.data.text;toast('Texto reconocido; revisa los resultados')}catch{toast('No fue posible leer la boleta')}finally{$('processReceiptBtn').disabled=false;$('processReceiptBtn').textContent='Procesar texto'}}
function bind(){document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));document.querySelectorAll('[data-tabgo]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tabgo));document.querySelectorAll('[data-action="scan-add"]').forEach(b=>b.onclick=()=>{setScanMode('add');switchTab('scan')});document.querySelectorAll('[data-action="scan-consume"]').forEach(b=>b.onclick=()=>{setScanMode('consume');switchTab('scan')});document.querySelectorAll('[data-filtergo]').forEach(b=>b.onclick=()=>{$('filterSelect').value=b.dataset.filtergo;switchTab('inventory');renderInventory()});document.querySelectorAll('.kpis article[data-filter]').forEach(a=>a.onclick=()=>{$('filterSelect').value=a.dataset.filter;switchTab('inventory');renderInventory()});$('modeAddBtn').onclick=()=>setScanMode('add');$('modeConsumeBtn').onclick=()=>setScanMode('consume');$('startScanBtn').onclick=startScanner;$('stopScanBtn').onclick=stopScanner;$('manualCodeBtn').onclick=()=>processCode($('manualCode').value);$('productForm').onsubmit=saveProduct;$('clearFormBtn').onclick=()=>resetForm(true);$('productForm').addEventListener('input',saveDraft);$('productForm').addEventListener('change',saveDraft);$('noExpiry').onchange=setNoExpiryState;$('lookupProductBtn').onclick=()=>lookupProduct();$('productPhoto').onchange=async e=>{currentPhoto=await fileToData(e.target.files[0]);$('photoPreview').src=currentPhoto;$('photoPreview').classList.remove('hidden')};$('searchInput').oninput=renderInventory;$('filterSelect').onchange=renderInventory;$('productList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.consume)await changeStock(+b.dataset.consume,-1);if(b.dataset.addone){const q=Number(prompt('Cantidad comprada','1')||0);if(q>0)await changeStock(+b.dataset.addone,q)}if(b.dataset.edit)editProduct(+b.dataset.edit);if(b.dataset.delete)deleteProduct(+b.dataset.delete);if(b.dataset.history)showHistory(+b.dataset.history)};$('scanResultActions').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.quickadd){await changeStock(+b.dataset.quickadd,1);$('scanResultPanel').classList.add('hidden')}if(b.dataset.quickaddmany){const q=Number(prompt('Cantidad a agregar','1')||0);if(q>0)await changeStock(+b.dataset.quickaddmany,q)}if(b.dataset.editgo)editProduct(+b.dataset.editgo)};$('manualShoppingForm').onsubmit=addManualShopping;$('shoppingList').onclick=async e=>{const b=e.target.closest('button'),c=e.target.closest('input');if(b?.dataset.shopdel){await del(SHOPPING,+b.dataset.shopdel);renderShopping()}if(c?.dataset.shopcheck&&!String(c.dataset.shopcheck).startsWith('p')){const x=await get(SHOPPING,+c.dataset.shopcheck);x.done=c.checked;await put(SHOPPING,x);renderShopping()}};$('shareShoppingBtn').onclick=shareShopping;$('exportJsonBtn').onclick=exportJSON;$('exportCsvBtn').onclick=exportCSV;$('importDataInput').onchange=e=>importData(e.target.files[0]);$('githubForm').onsubmit=e=>{e.preventDefault();localStorage.setItem(GH_KEY,JSON.stringify(readGhForm()));saveGhState({status:'Configuración guardada',error:null});toast('Configuración guardada')};$('backupNowBtn').onclick=()=>backupGithub(true);if($('syncNowBtn'))$('syncNowBtn').onclick=()=>syncGithub(true);$('validateBackupBtn').onclick=validateBackup;$('restoreBackupBtn').onclick=restoreBackup;$('openSetupWizardBtn').onclick=()=>$('setupWizard').classList.remove('hidden');$('closeWizardBtn').onclick=()=>$('setupWizard').classList.add('hidden');$('wizardManualBtn').onclick=()=>{$('setupWizard').classList.add('hidden');switchTab('settings')};$('wizardQrBtn').onclick=startConfigQr;$('stopConfigQrBtn').onclick=stopConfigQr;$('wizardConfigFileInput').onchange=e=>importGhFile(e.target.files[0]);$('githubConfigFileInput').onchange=e=>importGhFile(e.target.files[0]);$('exportGithubConfigBtn').onclick=()=>download('stockscan-github-config.json',JSON.stringify({app:'StockScan',type:'github-backup-config',version:1,github:ghConfig()},null,2));$('receiptInput').onchange=e=>{lastReceiptFile=e.target.files[0];if(lastReceiptFile){$('receiptPreview').src=URL.createObjectURL(lastReceiptFile);$('receiptPreview').classList.remove('hidden');$('processReceiptBtn').classList.remove('hidden')}};$('processReceiptBtn').onclick=processReceipt;$('categoryCatalogForm').onsubmit=e=>{e.preventDefault();const v=$('newCategory').value.trim();if(!v)return;const c=getCatalogs();if(!c.categories.some(x=>x.toLowerCase()===v.toLowerCase()))c.categories.push(v);saveCatalogs(c);e.target.reset();toast('Categoría agregada')};$('locationCatalogForm').onsubmit=e=>{e.preventDefault();const v=$('newLocation').value.trim();if(!v)return;const c=getCatalogs();if(!c.locations.some(x=>x.toLowerCase()===v.toLowerCase()))c.locations.push(v);saveCatalogs(c);e.target.reset();toast('Ubicación agregada')};$('categoryCatalogList').onclick=e=>{const b=e.target.closest('[data-catdel]');if(!b)return;const c=getCatalogs();if(c.categories.length<=1)return toast('Debe quedar al menos una categoría');const v=c.categories[+b.dataset.catdel];if(confirm(`¿Eliminar la categoría ${v}?`)){c.categories.splice(+b.dataset.catdel,1);saveCatalogs(c)}};$('locationCatalogList').onclick=e=>{const b=e.target.closest('[data-locdel]');if(!b)return;const c=getCatalogs();if(c.locations.length<=1)return toast('Debe quedar al menos una ubicación');const v=c.locations[+b.dataset.locdel];if(confirm(`¿Eliminar la ubicación ${v}?`)){c.locations.splice(+b.dataset.locdel,1);saveCatalogs(c)}};window.addEventListener('online',()=>{updateConnection();maybeBackup('online')});window.addEventListener('offline',updateConnection);document.addEventListener('visibilitychange',()=>{if(document.hidden){saveDraft();stopScanner()}else maybeBackup('open')});window.addEventListener('beforeunload',saveDraft)}
function updateConnection(){const b=$('connectionBadge');b.textContent=navigator.onLine?'En línea':'Sin conexión';b.classList.toggle('offline',!navigator.onLine)}
async function init(){await openDB();await normalizeSyncData();populateCatalogSelects();renderCatalogs();bind();restoreDraft();fillGh();updateConnection();renderGhState();await refresh();if('serviceWorker'in navigator)navigator.serviceWorker.register('./service-worker.js');if(!ghConfig())setTimeout(()=>$('setupWizard').classList.remove('hidden'),500);setTimeout(()=>maybeBackup('open'),1200)}
document.addEventListener('DOMContentLoaded',()=>init().catch(e=>{console.error(e);toast('Error al iniciar la aplicación')}));
