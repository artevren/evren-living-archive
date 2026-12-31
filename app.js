/*
 * A LIVING ARCHIVE: EVREN — Biblioteca Personal V2
 * Sitio público en GitHub Pages + Supabase (clave publicable, no secreta)
 * Los permisos de edición se controlan con Row Level Security en Supabase
 */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://ecguasyxyljkuctfykhn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_KB_nhsjiU4j9qZxFnw8TqQ_NbyEmGGS';
  const ADMIN_UID = 'ee63249e-5070-48b4-9f2f-64801e149212';
  const ASSETS = 'assets/';
  let COLS = [
    {slug:'naryu', number:'001', name:'Naryu', description:'En Naryu, Evren construye su vida entre las calles de Jongno, el voluntariado como bombera, sus encuentros cotidianos y una ciudad cuyos contrastes transforman cada capítulo de su propia historia.', accent:'#67262f', banner:'banners/naryu.webp', letterhead:'membretes/naryu.webp'},
    {slug:'hung-mun',number:'002',name:'Hung Mun',description:'Hung Mun narra otra existencia de Evren en la China ancestral, al frente de una tríada donde las alianzas, la tradición y las decisiones pueden cambiarlo todo, incluso la lealtad.',accent:'#21412f',banner:'banners/hung-mun.webp',letterhead:'membretes/hung-mun.webp'},
    {slug:'forma-fracta',number:'003',name:'Forma Fracta',description:'Forma Fracta reúne los relatos más crudos e inquietantes de Evren: personajes complejos, situaciones incómodas y una fascinación por lo perturbador, sin necesidad de recurrir a lo sobrenatural para explorarlo.',accent:'#344b3c',banner:'banners/forma-fracta.png',letterhead:'membretes/forma-fracta.webp'},
    {slug:'lost-in-translation',number:'004',name:'Lost in Translation',description:'En Lost in Translation, Evren convierte canciones de cualquier género en historias. Un ritmo, una letra o una emoción pueden encender escenas, personajes y relatos que antes ni siquiera existían.',accent:'#b98089',banner:'banners/lost-in-translation.webp',letterhead:'membretes/lost-in-translation.webp'}
  ];
  const DEFAULT_ART = {
    'naryu': {spine:'lomos/naryu.png',banner:'banners/naryu.webp',accent:'#67262f'},
    'hung-mun': {spine:'lomos/hung-mun.png',banner:'banners/hung-mun.webp',accent:'#21412f'},
    'forma-fracta': {spine:'lomos/forma-fracta.png',banner:'banners/forma-fracta.png',accent:'#344b3c'},
    'lost-in-translation': {spine:'lomos/lost-in-translation.png',banner:'banners/lost-in-translation.webp',accent:'#b98089'}
  };
  const BUCKET = 'evren-collection-art';
  const assetURL = source => !source ? '' : /^https:\/\//i.test(source) ? source : ASSETS + String(source).replace(/^assets\//,'');
  const formatCollection = (row,i) => {
    const def=DEFAULT_ART[row.slug]||{};
    return {...row, number:String(i+1).padStart(3,'0'),
      accent:row.accent||def.accent||'#334438',
      period_months:Number(row.period_months)===2?2:1,
      period_anchor:/^\d{4}-(0[1-9]|1[0-2])$/.test(row.period_anchor||'')?row.period_anchor:'2026-12',
      spine:row.spine_url||def.spine||'',banner:row.banner_url||def.banner||''};
  };
  const allCollections=()=>state.allCollections.length?state.allCollections:COLS;
  const collectionName=slug=>allCollections().find(c=>c.slug===slug)?.name||slug;
  const CATS = ['Inicial','Semanal','Extra','Update','Prensa','Mensual','Express'];
  const el = id => document.getElementById(id);
  const state = {selected:'naryu',page:'home',tab:'catalogo',month:null,period:null,periodIsManual:false,timelineAll:false,category:'Todas',expanded:null,timelineExpanded:null,publicRows:[],publicLoaded:false,loadError:null,user:null,adminRows:[],adminLoaded:false,editing:null,allCollections:[],collectionsReady:false,collectionsError:null,editingCollection:null};
  let client = null;
  let toastTimer;
  let authCheckInProgress = false;
  const encode = s => String(s ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const collection = () => COLS.find(c=>c.slug===state.selected) || COLS[0];
  const currentRows = () => state.publicRows.filter(x=>x.collection_slug===state.selected);
  const byDate = (a,b) => String(b.activity_date||'').localeCompare(String(a.activity_date||'')) || String(b.created_at||'').localeCompare(String(a.created_at||''));
  const number = x => Number(x||0).toLocaleString('es-GT');
  const dateAsLocal = iso => iso ? new Date(iso+'T12:00:00Z') : new Date();
  const formatDate = iso => iso ? new Intl.DateTimeFormat('es-GT',{day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(dateAsLocal(iso)) : 'Sin fecha';
  const monthKey = iso => typeof iso === 'string' ? iso.slice(0,7) : '';
  const monthTitle = id => {
    if(!/^\d{4}-\d{2}$/.test(id||'')) return 'Diciembre 2026';
    const [year,month]=id.split('-').map(Number);
    const label = new Intl.DateTimeFormat('es-GT',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month-1,15)));
    return (label[0].toUpperCase()+label.slice(1)).replace(/ de (?=\d{4})/,' ');
  };
  // V6 · Cada proyecto evalúa períodos mensuales o bimestrales.
  // La fecha actual se determina en Guatemala, no en el navegador del visitante.
  const guatemalaMonth=()=>{
    const parts=new Intl.DateTimeFormat('en-US',{year:'numeric',month:'2-digit',timeZone:'America/Guatemala'}).formatToParts(new Date());
    const y=parts.find(x=>x.type==='year')?.value;
    const m=parts.find(x=>x.type==='month')?.value;
    return `${y}-${m}`;
  };
  const validMonth=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m||'');
  const monthNumber=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
  const fromMonthNumber=n=>`${Math.floor(n/12)}-${String(((n%12)+12)%12+1).padStart(2,'0')}`;
  const cycleSize=c=>Number(c?.period_months)===2?2:1;
  const anchorMonth=c=>validMonth(c?.period_anchor)?c.period_anchor:'2026-12';
  const periodStart=(c,month)=>{
    if(!validMonth(month))return '';
    const anchor=monthNumber(anchorMonth(c)),size=cycleSize(c);
    return fromMonthNumber(anchor+Math.floor((monthNumber(month)-anchor)/size)*size);
  };
  const currentPeriod=c=>periodStart(c,guatemalaMonth());
  const selectedPeriod=c=>state.period||currentPeriod(c);
  const periodLabel=(c,start)=>{
    if(!validMonth(start))return 'Período sin fecha';
    return cycleSize(c)===1?monthTitle(start):
      `${monthTitle(start)} – ${monthTitle(fromMonthNumber(monthNumber(start)+1))}`;
  };
  const periodRows=(c,rows,start)=>rows.filter(r=>periodStart(c,monthKey(r.activity_date))===start);
  let lastGuatemalaMonth=guatemalaMonth();
  const safeFacebook = url => {
    if(!url) return '';
    try {
      const u=new URL(url);
      const host=u.hostname.toLowerCase();
      if(u.protocol==='https:' && (host==='facebook.com'||host.endsWith('.facebook.com')||host==='fb.watch')) return u.href;
    }catch(_){/* invalid URL */}
    return '';
  };
  const toast=(message,bad=false)=>{const t=el('toast');t.textContent=message;t.style.background=bad?'#823c44':'#2c2b28';t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,5500)};
  const setText=(id,value)=>{const node=el(id);if(node)node.textContent=value};
  const total=(rows,field)=>rows.reduce((s,r)=>s+(Number(r[field])||0),0);
  const show=(id,yes)=>el(id).hidden=!yes;
  const queryString=(which,tab)=>{
    const url=new URL(window.location.href);
    url.searchParams.delete('admin');url.searchParams.delete('coleccion');url.searchParams.delete('vista');
    if(which==='admin')url.searchParams.set('admin','1');
    if(which==='collection'){url.searchParams.set('coleccion',state.selected);if(tab&&tab!=='catalogo')url.searchParams.set('vista',tab)}
    return url.pathname+url.search;
  };
  function setLocation(which,tab){history.pushState({},'',queryString(which,tab))}

  // Estantería adaptable: los libros se distribuyen por su anchura visual real.
  // Hasta ocho lomos en una fila en escritorio, sin desplazamiento horizontal.
  // En teléfono y con más colecciones se reparten en filas equilibradas.
  const spineVisualCache = new Map();
  let shelfLayoutFrame = 0;
  let shelfObserver = null;
  let lastShelfCapacity = 0;
  const shelfCapacity = () => window.matchMedia('(max-width: 680px)').matches ? 4 : 8;

  function shelfGroups(items, cap){
    const lines=Math.max(1,Math.ceil(items.length/cap));
    const groups=[];
    let start=0;
    for(let n=0;n<lines;n++){
      const amount=Math.ceil((items.length-start)/(lines-n));
      groups.push(items.slice(start,start+amount));
      start+=amount;
    }
    return groups;
  }

  // Recortar exclusivamente el margen transparente de PNG/WebP cuando el
  // navegador permite leer sus píxeles. Si una imagen externa bloquea CORS,
  // mantenemos la imagen original y su proporción sin impedir la navegación.
  async function prepareSpineImage(img){
    const original=img.dataset.source||img.src;
    if(spineVisualCache.has(original)){
      const saved=spineVisualCache.get(original);
      if(saved.url!==original)img.src=saved.url;
      img.dataset.shelfRatio=String(saved.ratio);
      scheduleShelfLayout();return;
    }
    let visual={url:original,ratio:img.naturalWidth/Math.max(1,img.naturalHeight)};
    try{
      let readable=img;
      const source=new URL(original,window.location.href);
      if(source.origin!==window.location.origin){
        const response=await fetch(source.href,{mode:'cors'});
        if(!response.ok)throw new Error('Image not available for trimming');
        const blob=await response.blob();
        const blobURL=URL.createObjectURL(blob);
        try{readable=await new Promise((resolve,reject)=>{
          const decoded=new Image();
          decoded.onload=()=>resolve(decoded);
          decoded.onerror=reject;
          decoded.src=blobURL;
        });
        }finally{URL.revokeObjectURL(blobURL)}
      }
      const actualW=readable.naturalWidth,actualH=readable.naturalHeight;
      const probe=document.createElement('canvas');
      const factor=Math.min(1,260/actualW,650/actualH);
      probe.width=Math.max(1,Math.round(actualW*factor));
      probe.height=Math.max(1,Math.round(actualH*factor));
      const ctx=probe.getContext('2d',{willReadFrequently:true});
      if(!ctx)throw new Error('Canvas unavailable');
      ctx.drawImage(readable,0,0,probe.width,probe.height);
      const rgba=ctx.getImageData(0,0,probe.width,probe.height).data;
      let minX=probe.width,minY=probe.height,maxX=-1,maxY=-1;
      for(let y=0;y<probe.height;y++)for(let x=0;x<probe.width;x++){
        if(rgba[(y*probe.width+x)*4+3]>20){
          if(x<minX)minX=x;if(x>maxX)maxX=x;
          if(y<minY)minY=y;if(y>maxY)maxY=y;
        }
      }
      if(maxX>=minX&&maxY>=minY){
        const sx=Math.max(0,Math.floor(minX/factor)-2),sy=Math.max(0,Math.floor(minY/factor)-2);
        const ex=Math.min(actualW,Math.ceil((maxX+1)/factor)+2);
        const ey=Math.min(actualH,Math.ceil((maxY+1)/factor)+2);
        const width=Math.max(1,ex-sx),height=Math.max(1,ey-sy);
        visual.ratio=width/height;
        if(width<actualW*.96||height<actualH*.96){
          const crop=document.createElement('canvas');crop.width=width;crop.height=height;
          crop.getContext('2d').drawImage(readable,sx,sy,width,height,0,0,width,height);
          visual.url=crop.toDataURL('image/png');
        }
      }
    }catch(_){/* Preservar los archivos originales, incluso sin CORS. */}
    if(!Number.isFinite(visual.ratio)||visual.ratio<=0)visual.ratio=.18;
    visual.ratio=Math.max(.095,Math.min(.75,visual.ratio));
    spineVisualCache.set(original,visual);
    if(!img.isConnected)return;
    img.dataset.shelfRatio=String(visual.ratio);
    if(visual.url!==original)img.src=visual.url;
    scheduleShelfLayout();
  }

  function scheduleShelfLayout(){
    if(shelfLayoutFrame)cancelAnimationFrame(shelfLayoutFrame);
    shelfLayoutFrame=requestAnimationFrame(()=>{shelfLayoutFrame=0;layoutShelf()});
  }
  function layoutShelf(){
    const row=el('spine-row')||document.querySelector('.spine-row');
    if(!row||!row.isConnected)return;
    const lines=[...row.querySelectorAll('.spine-line')];
    if(!lines.length)return;
    const mobile=window.matchMedia('(max-width: 680px)').matches;
    const tablet=window.matchMedia('(max-width: 850px)').matches;
    const maxHeight=mobile?194:(tablet?260:(window.innerWidth>=1150?350:316));
    let height=maxHeight;
    const measurements=lines.map(line=>{
      const buttons=[...line.querySelectorAll('.spine-button')];
      const count=buttons.length;
      const freeWidth=Math.max(80,line.clientWidth);
      // Los espacios se reducen cuando se incorporan más libros.
      const normalGap=count<=4?36:count===5?23:count===6?14:count===7?9:6;
      const gap=Math.min(normalGap,mobile?13:tablet?20:36);
      const ratios=buttons.map(btn=>{
        const image=btn.querySelector('img');
        const ratio=Number(image?.dataset.shelfRatio)||(image?.naturalWidth&&image?.naturalHeight?image.naturalWidth/image.naturalHeight:.18);
        return Math.max(.095,Math.min(.75,ratio||.18));
      });
      const available=Math.max(70,freeWidth-8-gap*Math.max(0,count-1));
      const possible=available/ratios.reduce((sum,ratio)=>sum+ratio,0);
      height=Math.min(height,possible);
      return{line,buttons,gap,ratios};
    });
    height=Math.max(65,Math.floor(height));
    for(const {line,buttons,gap,ratios} of measurements){
      line.style.gap=gap+'px';
      line.style.minHeight=(height+(mobile?11:17))+'px';
      buttons.forEach((button,i)=>{
        button.style.height=height+'px';
        button.style.width=(height*ratios[i]).toFixed(2)+'px';
      });
    }
  }
  function renderShelf(){
    const row=el('spine-row')||document.querySelector('.spine-row');
    if(!row)return;
    lastShelfCapacity=shelfCapacity();
    const groups=shelfGroups(COLS,lastShelfCapacity);
    row.classList.toggle('has-multiple-shelves',groups.length>1);
    row.innerHTML=groups.map((group,i)=>`<div class="spine-line" role="presentation">${group.map(c=>`<button type="button" class="spine-button ${state.selected===c.slug?'is-active':''}" data-collection="${encode(c.slug)}" aria-label="Seleccionar ${encode(c.name)}" aria-pressed="${state.selected===c.slug}">${c.spine?`<img src="${encode(assetURL(c.spine))}" data-source="${encode(assetURL(c.spine))}" alt="Lomo de ${encode(c.name)}" loading="eager">`:`<span class="spine-unnamed">${encode(c.name)}</span>`}</button>`).join('')}</div>${i<groups.length-1?'<div class="shelf-board shelf-board-inner" aria-hidden="true"></div>':''}`).join('');
    row.querySelectorAll('img').forEach(img=>{
      if(img.complete&&img.naturalWidth)prepareSpineImage(img);
      else img.addEventListener('load',()=>prepareSpineImage(img),{once:true});
      // Se evita actualizar la altura desde una imagen fallida.
    });
    if(!shelfObserver&&typeof ResizeObserver!=='undefined'){
      shelfObserver=new ResizeObserver(()=>{
        if(shelfCapacity()!==lastShelfCapacity){renderShelf();return}
        scheduleShelfLayout();
      });
      shelfObserver.observe(row.parentElement);
    }
    scheduleShelfLayout();
    const qty=COLS.length;setText('collection-total-label',`${qty} ${qty===1?'COLECCIÓN':'COLECCIONES'} · EDICIÓN PERSONAL`);
  }
  function fillCollectionSelects(){
    const all=allCollections();
    for(const [id,withAll] of [['excel-collection',false],['admin-filter',true]]){
      const sel=el(id);if(!sel)continue;
      const prev=sel.value;
      sel.innerHTML=(withAll?'<option value="Todas">Todas</option>':'')+all.map(c=>`<option value="${encode(c.slug)}">${encode(c.name)}${c.is_visible===false?' (oculta)':''}</option>`).join('');
      sel.value=[...sel.options].some(o=>o.value===prev)?prev:(withAll?'Todas':all[0]?.slug||'');
    }
    const sel=el('activity-form').elements.collection_slug;
    const prev=sel.value;sel.innerHTML=all.map(c=>`<option value="${encode(c.slug)}">${encode(c.name)}</option>`).join('');
    sel.value=all.some(c=>c.slug===prev)?prev:all[0]?.slug||'';
  }
  async function loadCollections(){
    if(!client)return;
    try{
      const {data,error}=await client.from('collections').select('slug,name,description,display_order,accent,spine_url,banner_url,is_visible,period_months,period_anchor').order('display_order',{ascending:true}).order('name',{ascending:true});
      if(error)throw error;
      state.allCollections=(data||[]).map(formatCollection);
      COLS=state.allCollections.filter(c=>c.is_visible!==false);
      state.collectionsReady=true;state.collectionsError=null;
      if(!COLS.some(c=>c.slug===state.selected))state.selected=COLS[0]?.slug||'';
    }catch(error){state.collectionsError=String(error.message||error);console.error('Colecciones',error);}
    renderShelf();fillCollectionSelects();renderCollectionManager();
    if(COLS.length){renderHome();if(state.page==='collection')renderCollection()}
  }
  function clearCollectionForm(){
    state.editingCollection=null;
    const form=el('collection-form');form.reset();
    form.elements.slug.readOnly=false;
    form.elements.display_order.value=allCollections().length+1;
    form.elements.period_months.value='1';
    form.elements.period_anchor.value=guatemalaMonth();
    form.elements.is_visible.checked=true;
    setText('collection-editor-label','Añadir nuevo libro');
  }
  function editCollection(slug){
    const c=allCollections().find(x=>x.slug===slug);if(!c)return;
    clearCollectionForm();state.editingCollection=slug;
    const form=el('collection-form');
    for(const k of ['name','description','accent','display_order'])form.elements[k].value=c[k]??'';
    form.elements.period_months.value=String(c.period_months||1);
    form.elements.period_anchor.value=anchorMonth(c);
    form.elements.slug.value=c.slug;form.elements.slug.readOnly=true;
    form.elements.is_visible.checked=c.is_visible!==false;
    setText('collection-editor-label',`Editar · ${c.name}`);
    el('collection-editor').open=true;
    el('collection-editor').scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  function renderCollectionManager(){
    const target=el('collection-manager-list');if(!target)return;
    if(!state.collectionsReady){setText('collection-manager-status','Falta actualizar Supabase para habilitar los libros dinámicos');target.innerHTML=state.collectionsError?`<p class="fine-copy">${encode(state.collectionsError)}</p>`:'';return}
    setText('collection-manager-status',`${state.allCollections.length} libros registrados · Los libros ocultos conservan sus escritos`);
    target.innerHTML=state.allCollections.map(c=>`<div class="collection-manager-item"><span class="collection-manager-swatch" style="background:${encode(c.accent)}"></span><div><strong>${encode(c.name)}</strong><small>${encode(c.slug)} · Orden ${number(c.display_order)} · ${cycleSize(c)===2?'Bimestral':'Mensual'}${c.is_visible===false?' · OCULTO':''}</small></div><button type="button" class="outline-btn" data-edit-collection="${encode(c.slug)}">EDITAR</button></div>`).join('');
  }
  async function uploadCollectionImage(file,slug,kind){
    if(!file)return '';
    const extension={'image/png':'png','image/webp':'webp','image/jpeg':'jpg'}[file.type];
    if(!extension)throw new Error('Las imágenes deben ser PNG, WebP o JPG');
    if(file.size>5*1024*1024)throw new Error('Cada imagen debe pesar como máximo 5 MB');
    const path=`collections/${slug}/${kind}-${crypto.randomUUID()}.${extension}`;
    const {error}=await client.storage.from(BUCKET).upload(path,file,{cacheControl:'3600',contentType:file.type,upsert:false});
    if(error)throw error;
    const {data}=client.storage.from(BUCKET).getPublicUrl(path);
    if(!data?.publicUrl)throw new Error('No se obtuvo la URL de la imagen');
    return data.publicUrl;
  }
  async function saveCollection(ev){
    ev.preventDefault();if(!client||!adminIsAuthorized())return toast('Sesión no autorizada',true);
    if(!state.collectionsReady)return toast('Primero ejecuta la actualización SQL de colecciones',true);
    const form=el('collection-form'),fd=new FormData(form);
    const slug=state.editingCollection||String(fd.get('slug')||'').trim().toLowerCase();
    const name=String(fd.get('name')||'').trim(),description=String(fd.get('description')||'').trim();
    const accent=String(fd.get('accent')||'#334438');
    const display_order=Number(fd.get('display_order'));
    const period_months=Number(fd.get('period_months'));
    const period_anchor=String(fd.get('period_anchor')||'').trim();
    if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!name||!description||!/^#[0-9a-fA-F]{6}$/.test(accent)||!Number.isInteger(display_order)||display_order<1||![1,2].includes(period_months)||!validMonth(period_anchor))return toast('Revisa nombre, identificador, color, orden y período de evaluación',true);
    if(!state.editingCollection&&allCollections().some(c=>c.slug===slug))return toast('Este identificador ya está utilizado',true);
    const previous=allCollections().find(c=>c.slug===slug);
    const spineFile=form.elements.spine_file.files[0],bannerFile=form.elements.banner_file.files[0];
    if(!previous&&(!spineFile||!bannerFile))return toast('Para el nuevo libro, selecciona lomo y portada',true);
    const is_visible=form.elements.is_visible.checked;
    if(previous&&previous.is_visible!==false&&!is_visible&&COLS.length===1)return toast('La biblioteca necesita al menos un libro visible',true);
    if(previous&&previous.is_visible!==false&&!is_visible&&state.adminRows.some(r=>r.collection_slug===slug)&&!confirm('Ocultarás un libro que ya contiene escritos. Permanecerán guardados, pero dejarán de mostrarse al público. ¿Continuar?'))return;
    const button=el('collection-save');button.disabled=true;
    try{
      const spine_url=spineFile?await uploadCollectionImage(spineFile,slug,'spine'):previous?.spine_url||null;
      const banner_url=bannerFile?await uploadCollectionImage(bannerFile,slug,'banner'):previous?.banner_url||null;
      const payload={name,description,accent,display_order,is_visible,spine_url,banner_url,period_months,period_anchor};
      const request=previous?client.from('collections').update(payload).eq('slug',slug):client.from('collections').insert([{slug,...payload}]);
      const {data,error}=await request.select('slug');
      if(error)throw error;if(!data?.length)throw new Error('Supabase no confirmó la colección');
      await loadCollections();clearCollectionForm();el('collection-editor').open=false;
      toast(previous?'Colección actualizada':'Nuevo libro incorporado');
    }catch(err){toast('No se pudo guardar el libro: '+String(err.message||err),true);console.error(err)}finally{button.disabled=false}
  }

  function renderHome(){
    if(!COLS.length){setText('home-title','Sin colecciones visibles');setText('home-description','Puedes crear o volver a mostrar un libro desde Administrador');el('open-collection').disabled=true;return}
    el('open-collection').disabled=false;
    const c=collection();const rows=periodRows(c,currentRows(),currentPeriod(c));
    setText('home-period',`${periodLabel(c,currentPeriod(c))} · ${cycleSize(c)===2?'Bimestral':'Mensual'}`);
    setText('home-number',`COLECCIÓN N.º ${c.number}`);
    setText('home-title',c.name);
    setText('home-description',c.description);
    el('home-accent').style.background=c.accent;
    setText('selected-index',`${c.number} / ${String(COLS.length).padStart(3,'0')}`);
    setText('stat-writings',state.publicLoaded?number(rows.length):'—');
    setText('stat-points',state.publicLoaded?number(total(rows,'points')):'—');
    setText('stat-words',state.publicLoaded?number(total(rows,'word_count')):'—');
    document.querySelectorAll('.spine-button').forEach(btn=>{
      const yes=btn.dataset.collection===state.selected;
      btn.classList.toggle('is-active',yes);btn.setAttribute('aria-pressed',String(yes));
    });
  }

  function choose(slug){
    if(!COLS.some(c=>c.slug===slug))return;
    state.selected=slug;state.month=null;state.period=null;state.periodIsManual=false;state.timelineAll=false;
    state.expanded=null;state.timelineExpanded=null;
    state.category='Todas';el('catalog-category').value='Todas';renderHome();
    if(state.page==='collection')renderCollection();
  }
  function navigate(page,{push=true,scroll=true}={}){
    if(!['home','collection','admin'].includes(page))page='home';
    if(page==='collection' && state.page!=='collection'){
      state.period=null;state.periodIsManual=false;state.timelineAll=false;
    }
    state.page=page;
    show('home-view',page==='home');show('collection-view',page==='collection');show('admin-view',page==='admin');
    if(page==='collection')renderCollection();
    if(page==='home')renderHome();
    if(page==='admin')renderAdmin();
    if(push)setLocation(page, state.tab);
    if(scroll)window.scrollTo({top:0,behavior:'instant'});
  }
  function applyURL({push=false}={}){
    const query=new URLSearchParams(location.search);const slug=query.get('coleccion');
    if(query.get('admin')==='1'){navigate('admin',{push,scroll:false});return}
    if(slug&&COLS.some(c=>c.slug===slug)){
      state.selected=slug;
      const t=query.get('vista');state.tab=['catalogo','cronologia'].includes(t)?t:'catalogo';
      navigate('collection',{push,scroll:false});return;
    }
    navigate('home',{push,scroll:false});
  }

  function renderCollection(){
    if(!COLS.length){navigate('home',{push:false});return}
    const c=collection();
    const start=selectedPeriod(c),rows=periodRows(c,currentRows(),start);
    el('collection-banner').style.background=c.accent;
    el('collection-banner-img').src=assetURL(c.banner);
    el('collection-banner-img').alt=`Portada de ${c.name}`;
    setText('collection-overline',`COLECCIÓN N.º ${c.number} · PERSONAL LIBRARY`);
    setText('collection-title',c.name);
    setText('collection-description',c.description);
    setText('collection-period-label',cycleSize(c)===2?'BIMESTRAL':'MENSUAL');
    setText('collection-count',state.publicLoaded?number(rows.length):'—');
    setText('collection-points',state.publicLoaded?number(total(rows,'points')):'—');
    setText('collection-words',state.publicLoaded?number(total(rows,'word_count')):'—');
    document.documentElement.style.setProperty('--accent',c.accent);
    renderTabs();
  }
  function renderPeriods(){
    const c=collection();
    const active=selectedPeriod(c);
    const values=new Set([active]);
    currentRows().forEach(r=>{const dateMonth=monthKey(r.activity_date);if(validMonth(dateMonth))values.add(periodStart(c,dateMonth))});
    // Ofrecer también el primer período configurado, incluso si aún no tiene escritos.
    values.add(periodStart(c,anchorMonth(c)));
    const sorted=[...values].filter(validMonth).sort((a,b)=>b.localeCompare(a));
    const selector=el('collection-period');
    selector.innerHTML=sorted.map(k=>`<option value="${encode(k)}">${encode(periodLabel(c,k))}${k===currentPeriod(c)?' · Actual':''}</option>`).join('');
    selector.value=active;
    if(selector.value!==active){state.period=null;selector.value=currentPeriod(c)}
  }
  function renderTabs(){
    renderPeriods();
    document.querySelectorAll('[data-tab]').forEach(btn=>{
      const on=btn.dataset.tab===state.tab;
      btn.classList.toggle('is-active',on);btn.setAttribute('aria-selected',String(on));
    });
    ['catalogo','cronologia'].forEach(t=>show('view-'+t,t===state.tab));
    setText('section-title',{catalogo:'Catálogo',cronologia:'Cronología'}[state.tab]);
    const historyButton=el('timeline-history');
    historyButton.textContent=state.timelineAll?'VER PERÍODO SELECCIONADO':'VER HISTORIAL COMPLETO';
    historyButton.setAttribute('aria-pressed',String(state.timelineAll));
    if(state.tab==='catalogo')renderCatalog();
    if(state.tab==='cronologia')renderTimeline();
  }

  const entryFacts = r => `
    <div class="record-facts">
      <span><strong>Autoría</strong> ${encode(r.authors||'Evren Seonwoo')}</span>
      <span><strong>Modalidad</strong> ${encode(r.modality||'Individual')}</span>
      <span><strong>Palabras</strong> ${r.word_count==null?'Sin registrar':number(r.word_count)}</span>
      ${r.registration_number?`<span><strong>Registro</strong> ${encode(r.registration_number)}</span>`:''}
      ${r.collaborators?`<span><strong>Colaboradores</strong> ${encode(r.collaborators)}</span>`:''}
      ${r.hashtag?`<span><strong>HT</strong> ${encode(r.hashtag)}</span>`:''}
      <span><strong>Compartido</strong> ${encode(r.shared_status||'Pendiente')}</span>
    </div>`;
  const linkButton = r => safeFacebook(r.writing_url)
    ? `<a class="read-link" href="${encode(safeFacebook(r.writing_url))}" target="_blank" rel="noopener noreferrer">LEER EL ESCRITO ↗</a>`
    : '<span class="no-link">Enlace de Facebook pendiente</span>';
  function detailsHTML(r){
    const summary=r.summary&&r.summary.trim()?encode(r.summary).replace(/\n/g,'<br>'):'El resumen de este escrito todavía no se ha añadido';
    return `<div class="entry-details"><h3>Resumen del escrito</h3><p>${summary}</p>${entryFacts(r)}<div class="entry-actions">${linkButton(r)}</div></div>`;
  }
  function renderCatalog(){
    if(!state.publicLoaded){el('catalog-list').innerHTML=`<p class="empty-message">${encode(state.loadError||'Consultando el catálogo')}</p>`;return}
    const all=periodRows(collection(),currentRows(),selectedPeriod(collection()));
    const rows=all.filter(r=>state.category==='Todas'||r.category===state.category).sort(byDate);
    setText('catalog-subtotal',`${number(rows.length)} escritos · ${number(total(rows,'points'))} puntos`);
    if(!rows.length){el('catalog-list').innerHTML='<p class="empty-message">No hay escritos publicados en este período</p>';return}
    el('catalog-list').innerHTML=rows.map(r=>{
      const expanded=state.expanded===r.id;
      return `<article class="entry-row"><button class="entry-trigger" type="button" data-open-entry="${encode(r.id)}" aria-expanded="${expanded?'true':'false'}"><div><div class="entry-name">${encode(r.title)}</div><div class="entry-sub">${encode(formatDate(r.activity_date))} · ${encode(r.category)}${r.registration_number?' · '+encode(r.registration_number):''}</div></div><div class="entry-points">${number(r.points)} pts <span class="entry-caret">${expanded?'⌃':'⌄'}</span></div></button>${expanded?detailsHTML(r):''}</article>`;
    }).join('');
  }
  function renderTimeline(){
    if(!state.publicLoaded){el('timeline-list').innerHTML=`<p class="empty-message">${encode(state.loadError||'Consultando la cronología')}</p>`;return}
    const rows=(state.timelineAll?currentRows():periodRows(collection(),currentRows(),selectedPeriod(collection())))
      .sort((a,b)=>String(a.activity_date).localeCompare(String(b.activity_date))||String(a.created_at).localeCompare(String(b.created_at)));
    if(!rows.length){el('timeline-list').innerHTML='<p class="empty-message">Todavía no hay fechas registradas para este período</p>';return}
    const days=[...new Set(rows.map(r=>r.activity_date))];
    el('timeline-list').innerHTML=days.map(day=>{
      const items=rows.filter(r=>r.activity_date===day).map(r=>`<button type="button" class="timeline-entry" data-time-entry="${encode(r.id)}"><strong>${encode(r.title)}</strong><small>${encode(r.category)} · ${number(r.points)} puntos · ${encode(r.registration_number||'Sin número')}</small></button>${state.timelineExpanded===r.id?`<div class="timeline-expand"><p>${r.summary?encode(r.summary).replace(/\n/g,'<br>'):'Resumen pendiente'}</p>${linkButton(r)}<p>${entryFacts(r)}</p></div>`:''}`).join('');
      return `<div class="timeline-day"><div class="timeline-date">${encode(formatDate(day))}</div><div class="timeline-day-body">${items}</div></div>`;
    }).join('');
  }

  async function loadPublic(){
    if(!client){state.publicLoaded=false;state.loadError='No se pudo cargar la conexión a Supabase. Comprueba tu conexión a internet';renderHome();if(state.page==='collection')renderCollection();return}
    try{
      const rows=[];let start=0;const pageSize=400;
      while(true){
        const {data,error}=await client.from('activities').select('id,collection_slug,title,authors,collaborators,category,activity_date,registration_number,modality,points,word_count,writing_url,hashtag,shared_status,summary,is_published,created_at').eq('is_published',true).order('activity_date',{ascending:false}).range(start,start+pageSize-1);
        if(error)throw error;
        rows.push(...(data||[]));
        if(!data||data.length<pageSize)break;
        start+=pageSize;
        if(start>20000)throw new Error('Demasiados registros. Contacta con la administración para activar la paginación de archivos');
      }
      state.publicRows=rows;state.publicLoaded=true;state.loadError=null;
    }catch(err){
      state.publicLoaded=false;state.loadError=String(err.message||err);
      console.error('Error de catálogo público',err);
      toast(/summary/.test(state.loadError)?'Falta ejecutar la actualización SQL del resumen en Supabase':'No se pudieron cargar las actividades',true);
    }
    renderHome();if(state.page==='collection')renderCollection();
  }
  const adminIsAuthorized=()=>state.user&&state.user.id===ADMIN_UID;
  async function verifySession(){
    if(!client)return;
    if(authCheckInProgress)return;
    authCheckInProgress=true;
    try{
      const {data,error}=await client.auth.getUser();
      state.user=error?null:data?.user||null;
      if(adminIsAuthorized())await loadAdmin();
      if(state.page==='admin')renderAdmin();
    }catch(err){console.warn('No fue posible verificar la sesión',err)}finally{authCheckInProgress=false}
  }
  async function loadAdmin(){
    if(!client||!adminIsAuthorized())return;
    try{
      let start=0,all=[],size=400;
      while(true){
        const {data,error}=await client.from('activities').select('*').order('activity_date',{ascending:false}).range(start,start+size-1);
        if(error)throw error;
        all.push(...(data||[]));if(!data||data.length<size)break;start+=size;
        if(start>20000)throw new Error('Demasiados registros para cargar el administrador de una vez');
      }
      state.adminRows=all;state.adminLoaded=true;
    }catch(err){state.adminLoaded=false;toast('No se pueden leer los registros privados: '+String(err.message||err),true)}
    renderAdminList();
  }
  function renderAdmin(){
    show('login-panel',!adminIsAuthorized());show('admin-panel',!!adminIsAuthorized());
    if(state.user&&!adminIsAuthorized())toast('Esta cuenta no está autorizada como administradora de Evren',true);
    if(adminIsAuthorized()){setText('admin-identity',state.user.email||'Sesión de administración');renderAdminList();renderCollectionManager()}
  }
  function renderAdminList(){
    if(!el('admin-list')||!adminIsAuthorized())return;
    const filter=el('admin-filter').value;
    const rows=state.adminRows.filter(r=>filter==='Todas'||r.collection_slug===filter).sort(byDate);
    if(!state.adminLoaded){el('admin-list').innerHTML='<p class="empty-message">Consultando el registro privado</p>';return}
    if(!rows.length){el('admin-list').innerHTML='<p class="empty-message">No hay registros para mostrar</p>';return}
    el('admin-list').innerHTML=rows.map(r=>`<div class="admin-item"><strong>${encode(r.title)} <span class="status-tag ${r.is_published?'published':''}">${r.is_published?'PUBLICADO':'BORRADOR'}</span></strong><p class="fine-copy">${encode(collectionName(r.collection_slug))} · ${encode(formatDate(r.activity_date))} · ${number(r.points)} puntos</p><div class="admin-item-actions"><button type="button" data-edit="${encode(r.id)}">EDITAR</button><button type="button" data-delete="${encode(r.id)}">ELIMINAR</button></div></div>`).join('');
  }
  function clearForm(){
    state.editing=null;el('activity-form').reset();el('activity-form').elements.authors.value='Evren Seonwoo';el('activity-form').elements.points.value='0';el('activity-form').elements.activity_date.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Guatemala'});
    setText('form-title','Registrar actividad');
  }
  function editRecord(id){
    const r=state.adminRows.find(x=>x.id===id);if(!r)return;
    clearForm();state.editing=id;
    const form=el('activity-form');
    const fields=['collection_slug','title','summary','writing_url','activity_date','category','points','word_count','authors','modality','registration_number','collaborators','hashtag','shared_status'];
    fields.forEach(k=>{if(form.elements[k])form.elements[k].value=r[k]??''});
    form.elements.is_published.checked=!!r.is_published;
    setText('form-title','Editar actividad');
    form.scrollIntoView({behavior:'smooth',block:'start'});
  }
  async function saveRecord(ev){
    ev.preventDefault();if(!client||!adminIsAuthorized()){toast('No tienes permiso para guardar',true);return}
    const form=el('activity-form');const f=new FormData(form);
    const url=String(f.get('writing_url')||'').trim();
    if(url&&!safeFacebook(url)){toast('La URL debe ser un enlace https de Facebook o fb.watch',true);return}
    const p={
      collection_slug:String(f.get('collection_slug')||'naryu'), title:String(f.get('title')||'').trim(),
      summary:String(f.get('summary')||'').trim()||null, writing_url:url||null,
      activity_date:String(f.get('activity_date')||''),category:String(f.get('category')||'Inicial'),
      points:Number(f.get('points')||0),word_count:String(f.get('word_count')||'').trim()===''?null:Number(f.get('word_count')),
      authors:String(f.get('authors')||'Evren Seonwoo').trim(),modality:String(f.get('modality')||'Individual'),
      registration_number:String(f.get('registration_number')||'').trim()||null,
      collaborators:String(f.get('collaborators')||'').trim()||null,hashtag:String(f.get('hashtag')||'').trim()||null,
      shared_status:String(f.get('shared_status')||'Pendiente'),
      is_published:f.get('is_published')==='true'
    };
    if(!p.title||!p.activity_date||!p.authors||!Number.isInteger(p.points)||p.points<0||(p.word_count!==null&&(!Number.isInteger(p.word_count)||p.word_count<0))){toast('Revisa el título, la fecha y los valores numéricos',true);return}
    const saveButton=el('save-activity');saveButton.disabled=true;
    try{
      const q=state.editing?client.from('activities').update(p).eq('id',state.editing):client.from('activities').insert([p]);
      const {data,error}=await q.select('id');
      if(error)throw error;
      if(!data?.length)throw new Error('No se recibió confirmación de escritura. Comprueba tu cuenta y las políticas RLS');
      toast(state.editing?'Actividad actualizada':'Actividad guardada');
      clearForm();await loadAdmin();await loadPublic();
    }catch(err){toast('Error al guardar: '+String(err.message||err),true);console.error(err)}finally{saveButton.disabled=false}
  }
  async function deleteRecord(id){
    if(!adminIsAuthorized()||!client)return;
    const found=state.adminRows.find(r=>r.id===id);if(!found)return;
    if(!window.confirm(`¿Eliminar permanentemente «${found.title}»?`))return;
    try{
      const {data,error}=await client.from('activities').delete().eq('id',id).select('id');
      if(error)throw error;
      if(!data?.length)throw new Error('La base de datos no confirmó la eliminación');
      toast('Actividad eliminada');if(state.editing===id)clearForm();
      await loadAdmin();await loadPublic();
    }catch(err){toast('No se pudo eliminar: '+String(err.message||err),true)}
  }


  // --- IMPORTACIÓN EXCEL: PLANTILLA OFICIAL 15 COLUMNAS ---
  // No altera la biblioteca pública hasta que se publiquen las actividades.
  // Los registros existentes nunca se sobrescriben automáticamente.
  const excelState={rows:[],filename:'',mainMonth:null};
  const excelPublicationMode=()=>el('excel-publication-mode').value;
  const excelPublicValue=row=>excelPublicationMode()==='public'||(excelPublicationMode()==='mixed'&&!!row.publishSelected);
  const excelHeader=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  const excelAliases={
    row_number:['no','numero','numerodefila'],
    collection_slug:['coleccion','proyecto','collection'],
    title:['titulo','titulodelescrito','actividad','title'],
    summary:['resumen','resumendelescrito','summary'],
    writing_url:['ubicacion','url','enlace','link','facebook','urldelescritoenfacebook','urldelescrito','urldefacebook'],
    activity_date:['fechadeentrada','fecha','fechadeactividad','activitydate'],
    category:['clasificacion','categoria','tipo','category'],
    points:['precio','puntos','puntaje','points'],
    word_count:['nopalabras','numerodepalabras','palabras','wordcount'],
    authors:['autores','autor','autoresa','authors'],
    modality:['signatural','signatura','modalidad','modality'],
    registration_number:['nregistro','numeroregistro','numeroderegistro','noregistro','registro','registrationnumber'],
    collaborators:['colaboradores','collaborators'],
    hashtag:['hashtag','ht'],
    shared_status:['compartido','compartidoengrupo','sharedstatus']
  };
  function excelValidDate(y,m,d){
    const dt=new Date(Date.UTC(y,m-1,d));
    return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d
      ?`${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`:'';
  }
  function excelDate(value){
    if(value instanceof Date&&!Number.isNaN(value.getTime()))return value.toISOString().slice(0,10);
    if(typeof value==='number'&&Number.isFinite(value)){
      const d=window.XLSX?.SSF?.parse_date_code(value);
      return d&&d.y>=1900&&d.y<=2100?excelValidDate(d.y,d.m,d.d):'';
    }
    const s=String(value??'').trim();if(!s)return '';
    let m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if(m)return excelValidDate(+m[1],+m[2],+m[3]);
    m=s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    return m?excelValidDate(+m[3],+m[2],+m[1]):'';
  }
  function excelInteger(value){
    if(value==null||String(value).trim()==='')return null;
    let s=String(value).trim().replace(/\s/g,'');
    if(/^\d{1,3}([.,]\d{3})+$/.test(s))s=s.replace(/[.,]/g,'');
    if(!/^\d+$/.test(s))return NaN;
    const n=Number(s);return Number.isSafeInteger(n)&&n>=0?n:NaN;
  }
  const normalizeExcelCategory=value=>{
    const s=String(value??'').trim();
    return CATS.find(x=>excelHeader(x)===excelHeader(s))||s;
  };
  const normalizeExcelCollection=value=>{
    const s=String(value??'').trim();
    if(!s)return el('excel-collection').value;
    const match=allCollections().find(c=>excelHeader(c.slug)===excelHeader(s)||excelHeader(c.name)===excelHeader(s));
    return match?.slug||'';
  };
  const normalizeExcelShared=value=>{
    const v=excelHeader(value);
    if(['si','yes','true','1'].includes(v))return 'Sí';
    if(['no','false','0'].includes(v))return 'No';
    return v?'Pendiente':'Pendiente';
  };
  const excelKey=r=>`${r.collection_slug}|${excelHeader(r.registration_number)}`;
  const emptyExcelValue=(v,field)=>v==null||(typeof v==='string'&&!v.trim())||(field==='shared_status'&&v==='Pendiente');
  function excelMissingFields(stored,incoming){
    const update={};
    for(const field of ['summary','writing_url','word_count','collaborators','hashtag','shared_status']){
      if(emptyExcelValue(stored[field],field)&&!emptyExcelValue(incoming[field],field))update[field]=incoming[field];
    }
    return update;
  }
  function excelCheckRows(){
    const registered=new Map(state.adminRows.filter(x=>x.registration_number).map(x=>[excelKey(x),x]));
    const seen=new Set();
    const existingMode=el('excel-existing-mode').value;
    for(const row of excelState.rows){
      const v=row.payload;
      row.errors=[];row.warnings=[];row.existing=null;row.duplicateInFile=false;row.fieldsToFill={};
      if(!v.collection_slug)row.errors.push('Colección desconocida');
      if(!v.title)row.errors.push('Falta título');
      if(!v.activity_date)row.errors.push('Fecha vacía o inválida');
      if(!v.category)row.errors.push('Falta clasificación');
      if(!Number.isInteger(v.points)||v.points<0)row.errors.push('Puntos inválidos');
      if(v.word_count!==null&&(!Number.isInteger(v.word_count)||v.word_count<0))row.errors.push('Palabras inválidas');
      if(v.writing_url&&!safeFacebook(v.writing_url))row.errors.push('URL de Facebook inválida');
      if(!v.registration_number)row.errors.push('Falta N. Registro para evitar duplicados');
      if(v.registration_number&&v.collection_slug){
        const key=excelKey(v);
        row.existing=registered.get(key)||null;
        if(seen.has(key))row.duplicateInFile=true;
        seen.add(key);
      }
      if(row.existing&&existingMode==='fill')row.fieldsToFill=excelMissingFields(row.existing,v);
      row.action=row.duplicateInFile?'skip':row.existing
        ?(existingMode==='fill'&&Object.keys(row.fieldsToFill).length?'fill':'skip'):'insert';
      const month=v.activity_date?.slice(0,7);
      if(excelState.mainMonth&&month&&month!==excelState.mainMonth){
        row.warnings.push(`Fecha fuera del mes predominante (${excelState.mainMonth})`);
      }
      if(row.action==='fill'&&row.existing?.is_published){
        row.warnings.push('Registro ya publicado: solo se completarán campos vacíos');
      }
      if(!row.initialized){
        row.selected=row.action!=='skip'&&!row.errors.length&&!row.warnings.length;
        row.initialized=true;
      }
      if(row.action==='skip'||row.errors.length)row.selected=false;
    }
  }
  function excelRender(){
    el('excel-result').hidden=false;
    excelCheckRows();
    const rows=excelState.rows;
    const chosen=rows.filter(r=>r.selected&&!r.errors.length&&r.action!=='skip');
    const newCount=chosen.filter(r=>r.action==='insert').length;
    const fillCount=chosen.filter(r=>r.action==='fill').length;
    const skipped=rows.filter(r=>r.action==='skip').length;
    const errors=rows.filter(r=>r.errors.length).length;
    const warnings=rows.filter(r=>r.warnings.length).length;
    const publishedCount=chosen.filter(r=>r.action==='insert'&&excelPublicValue(r)).length;
    const draftCount=newCount-publishedCount;
    el('excel-summary').innerHTML=`<strong>${encode(excelState.filename)}</strong> · ${number(rows.length)} actividades · <b>${number(newCount)} nuevas</b> · <b>${number(fillCount)} para completar</b> · ${number(skipped)} omitidas · ${number(errors)} errores${warnings?` · ${number(warnings)} avisos`:''}<br><span>${number(draftCount)} nuevas como borrador · ${number(publishedCount)} nuevas publicadas · Los registros existentes conservan siempre su estado. La columna «No.» es solo una referencia de Excel.</span>`;
    el('excel-preview').innerHTML=`<table class="excel-table"><thead><tr><th>INCLUIR</th><th>PUBLICACIÓN</th><th>No.</th><th>COLECCIÓN</th><th>ESCRITO</th><th>RESUMEN</th><th>FACEBOOK</th><th>FECHA (EDITABLE)</th><th>CLASE / REGISTRO</th><th>PUNTOS</th><th>ESTADO</th></tr></thead><tbody>${rows.map((r,i)=>{
      const p=r.payload;
      const status=r.errors.length?r.errors.join(' · '):r.duplicateInFile?'Duplicado dentro del Excel':r.action==='skip'?(r.existing?'Ya existe, sin cambios':'Omitida'):r.action==='fill'?`Completar ${Object.keys(r.fieldsToFill).join(', ')}`:r.warnings.length?r.warnings.join(' · '):'Nueva · lista';
      const summary=p.summary?`${p.summary.slice(0,95)}${p.summary.length>95?'…':''}`:'Sin resumen';
      return `<tr class="${r.errors.length||r.action==='skip'?'excel-row-issue':r.warnings.length?'excel-row-warn':''}"><td><input type="checkbox" data-excel-check="${i}" ${r.selected?'checked':''} ${r.action==='skip'||r.errors.length?'disabled':''} aria-label="Incluir fila ${r.sourceRow}"></td><td>${r.action==='insert'&&excelPublicationMode()==='mixed'?`<select data-excel-publish="${i}" aria-label="Publicación fila ${r.sourceRow}"><option value="draft" ${!r.publishSelected?'selected':''}>Borrador</option><option value="public" ${r.publishSelected?'selected':''}>Publicar</option></select>`:r.action==='fill'?'Conservar':r.action==='insert'?(excelPublicValue(r)?'Publicar':'Borrador'):'—'}</td><td>${encode(r.sourceNumber??r.sourceRow)}</td><td>${encode(allCollections().find(c=>c.slug===p.collection_slug)?.name||'Desconocida')}</td><td class="excel-title">${encode(p.title||'Sin título')}</td><td class="excel-brief">${encode(summary)}</td><td>${p.writing_url?'Sí':'—'}</td><td><input type="date" class="excel-date" data-excel-date="${i}" value="${encode(p.activity_date)}" aria-label="Fecha de fila ${r.sourceRow}"></td><td>${encode(p.category)}<br><small>${encode(p.registration_number||'Sin número')}</small></td><td>${number(p.points)}</td><td class="excel-status">${encode(status)}${r.warnings.length&&r.action!=='skip'?`<br>${encode(r.warnings.join(' · '))}`:''}</td></tr>`;
    }).join('')}</tbody></table>`;
    const btn=el('excel-confirm');btn.disabled=!chosen.length;
    btn.textContent=`GUARDAR: ${draftCount} BORRADORES + ${publishedCount} PUBLICADOS${fillCount?' + '+fillCount+' COMPLETADOS':''}`;
  }
  async function excelAnalyze(){
    if(!client||!adminIsAuthorized()){toast('Inicia sesión como administradora',true);return}
    const file=el('excel-file').files?.[0];
    if(!file){toast('Selecciona un archivo Excel o CSV',true);return}
    if(file.size>5*1024*1024){toast('El archivo supera 5 MB; divídelo en partes',true);return}
    if(!/\.(xlsx|xls|csv)$/i.test(file.name)){toast('Utiliza .xlsx, .xls o .csv',true);return}
    if(!window.XLSX){toast('No se pudo cargar el lector Excel. Comprueba la conexión',true);return}
    if(!state.adminLoaded){await loadAdmin();if(!state.adminLoaded){toast('No fue posible comprobar los duplicados',true);return}}
    const button=el('excel-analyze');button.disabled=true;
    try{
      const bytes=await file.arrayBuffer();
      const workbook=window.XLSX.read(bytes,{type:'array',cellDates:false,cellFormula:false});
      const sheet=workbook.Sheets[workbook.SheetNames[0]];
      if(!sheet)throw new Error('No hay hojas en el archivo');
      const used=window.XLSX.utils.decode_range(sheet['!ref']||'A1:O1');
      const maxRow=Math.min(used.e.r,5000),maxCol=Math.min(used.e.c,35);
      const bounded=window.XLSX.utils.encode_range({s:{r:0,c:0},e:{r:maxRow,c:maxCol}});
      const matrix=window.XLSX.utils.sheet_to_json(sheet,{header:1,defval:null,raw:true,blankrows:false,range:bounded});
      if(matrix.length<2)throw new Error('No se encontraron actividades');
      const headers=matrix[0].map(excelHeader),cols={};
      for(const [field,aliases] of Object.entries(excelAliases))cols[field]=headers.findIndex(x=>aliases.includes(x));
      for(const field of ['collection_slug','title','summary','writing_url','activity_date','category','points','word_count','authors','modality','registration_number','collaborators','hashtag','shared_status']){
        if(cols[field]<0)throw new Error('Falta la columna de la plantilla: '+field+'. Usa el modelo de quince columnas aprobado');
      }
      const rows=[];
      for(let i=1;i<matrix.length;i++){
        const cells=matrix[i];if(!cells.some(v=>v!=null&&String(v).trim()!==''))continue;
        const v=field=>cols[field]>=0?cells[cols[field]]:null;
        const txt=field=>String(v(field)??'').trim();
        const p={collection_slug:normalizeExcelCollection(v('collection_slug')),
          title:txt('title'),summary:txt('summary')||null,
          writing_url:txt('writing_url')||null,activity_date:excelDate(v('activity_date')),
          category:normalizeExcelCategory(v('category')),
          points:excelInteger(v('points')),word_count:excelInteger(v('word_count')),
          authors:txt('authors')||'Evren Seonwoo',
          modality:excelHeader(txt('modality'))==='duo'?'Dúo':txt('modality')||'Individual',
          registration_number:txt('registration_number')||null,
          collaborators:txt('collaborators')||null,hashtag:txt('hashtag')||null,
          shared_status:normalizeExcelShared(v('shared_status')),is_published:false};
        rows.push({sourceRow:i+1,sourceNumber:v('row_number')??i,payload:p,selected:false,publishSelected:false,initialized:false,errors:[],warnings:[],action:'skip'});
        if(rows.length>2000)throw new Error('Máximo 2000 actividades por archivo');
      }
      if(!rows.length)throw new Error('No hay filas con datos');
      const counts=new Map();
      rows.forEach(r=>{const month=r.payload.activity_date?.slice(0,7);if(month)counts.set(month,(counts.get(month)||0)+1)});
      excelState.mainMonth=[...counts].sort((a,b)=>b[1]-a[1])[0]?.[0]||null;
      excelState.rows=rows;excelState.filename=file.name;
      excelRender();el('excel-result').scrollIntoView({behavior:'smooth',block:'nearest'});
    }catch(err){toast('No se pudo analizar el Excel: '+String(err.message||err),true);console.error(err)}
    finally{button.disabled=false}
  }
  function excelCancel(){excelState.rows=[];excelState.filename='';excelState.mainMonth=null;el('excel-file').value='';el('excel-result').hidden=true}
  async function excelConfirm(){
    if(!client||!adminIsAuthorized()||!state.adminLoaded){toast('Inicia sesión como Administrador',true);return}
    excelCheckRows();
    const chosen=excelState.rows.filter(r=>r.selected&&!r.errors.length&&r.action!=='skip');
    const fresh=chosen.filter(r=>r.action==='insert');
    const updates=chosen.filter(r=>r.action==='fill');
    if(!chosen.length){toast('No hay filas seleccionadas',true);return}
    const publicCount=fresh.filter(excelPublicValue).length;
    const draftCount=fresh.length-publicCount;
    const message=`Vas a importar ${draftCount} actividades como BORRADORES y PUBLICAR inmediatamente ${publicCount} actividades. También completarás ${updates.length} registros existentes sin cambiar su publicación, título, fecha ni puntos. ¿Confirmas?`;
    if(!window.confirm(message))return;
    const btn=el('excel-confirm');btn.disabled=true;el('excel-analyze').disabled=true;
    let made=0,filled=0;
    try{
      for(let i=0;i<fresh.length;i+=20){
        const batch=fresh.slice(i,i+20);
        btn.textContent=`GUARDANDO ${made} DE ${fresh.length}`;
        const {data,error}=await client.from('activities').insert(batch.map(r=>({...r.payload,is_published:excelPublicValue(r)}))).select('id');
        if(error)throw error;
        if((data||[]).length!==batch.length)throw new Error('Supabase no confirmó todas las filas nuevas');
        made+=batch.length;
      }
      for(const row of updates){
        btn.textContent=`COMPLETANDO ${filled} DE ${updates.length}`;
        // Nunca se incluye is_published ni se sustituyen los campos ya rellenados.
        const {data,error}=await client.from('activities').update(row.fieldsToFill).eq('id',row.existing.id).select('id');
        if(error)throw error;
        if(!data?.length)throw new Error('No se confirmó una actualización en Supabase');
        filled++;
      }
      toast(`Se importaron ${made} actividades (${publicCount} publicadas) y se completaron ${filled} existentes`);
      excelCancel();await loadAdmin();await loadPublic();
    }catch(err){
      await loadAdmin();excelRender();
      toast(`Importación parcial: ${made} nuevas, ${filled} completadas. Revisa la vista previa antes de repetir: ${String(err.message||err)}`,true);
    }finally{btn.disabled=false;btn.textContent='CONFIRMAR IMPORTACIÓN';el('excel-analyze').disabled=false}
  }
  // --- FIN DE IMPORTACIÓN EXCEL ---

  function wire(){
    window.addEventListener('resize',()=>{if(shelfCapacity()!==lastShelfCapacity)renderShelf();else scheduleShelfLayout()},{passive:true});
    document.querySelectorAll('[data-home]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();navigate('home')}));
    document.querySelector('.spine-row').addEventListener('click',e=>{const b=e.target.closest('[data-collection]');if(b)choose(b.dataset.collection)});
    el('open-collection').addEventListener('click',()=>navigate('collection'));
    el('back-library').addEventListener('click',()=>navigate('home'));
    el('nav-admin').addEventListener('click',()=>navigate('admin'));
    el('admin-back').addEventListener('click',()=>navigate('home'));
    document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{state.tab=b.dataset.tab;state.expanded=null;state.timelineExpanded=null;renderTabs();setLocation('collection',state.tab)}));
    el('collection-period').addEventListener('change',e=>{
      state.period=e.target.value;state.periodIsManual=true;state.timelineAll=false;
      state.expanded=null;state.timelineExpanded=null;renderCollection();
    });
    el('catalog-category').addEventListener('change',e=>{state.category=e.target.value;state.expanded=null;renderCatalog()});
    el('timeline-history').addEventListener('click',()=>{
      state.timelineAll=!state.timelineAll;state.timelineExpanded=null;renderTabs();
    });
    el('catalog-list').addEventListener('click',e=>{
      const row=e.target.closest('[data-open-entry]');
      if(row){state.expanded=state.expanded===row.dataset.openEntry?null:row.dataset.openEntry;renderCatalog()}
    });
    el('timeline-list').addEventListener('click',e=>{
      const row=e.target.closest('[data-time-entry]');
      if(row){state.timelineExpanded=state.timelineExpanded===row.dataset.timeEntry?null:row.dataset.timeEntry;renderTimeline()}
    });
    el('login-form').addEventListener('submit',async e=>{
      e.preventDefault();if(!client){toast('No está disponible la conexión a Supabase',true);return}
      const f=new FormData(e.target);const button=e.target.querySelector('button[type=submit]');button.disabled=true;
      try{
        const {data,error}=await client.auth.signInWithPassword({email:String(f.get('email')||'').trim(),password:String(f.get('password')||'')});
        if(error){
          const code=String(error.code||'');
          const detail=String(error.message||'');
          if(code==='invalid_credentials'||/invalid login credentials/i.test(detail)){
            throw new Error('Supabase rechazó el correo o la contraseña. Verifica los datos de la cuenta nueva de Authentication → Users');
          }
          throw error;
        }
        state.user=data.user;
        if(!adminIsAuthorized()){await client.auth.signOut();state.user=null;throw new Error('Supabase aceptó la contraseña, pero el usuario no coincide con la administradora autorizada')}
        e.target.reset();renderAdmin();await loadAdmin();toast('Sesión de administración iniciada');
      }catch(err){toast('No se pudo ingresar: '+String(err.message||err),true)}finally{button.disabled=false}
    });
    el('admin-logout').addEventListener('click',async()=>{
      if(client)await client.auth.signOut();state.user=null;state.adminRows=[];state.adminLoaded=false;state.editing=null;renderAdmin();toast('Sesión cerrada');
    });
    el('admin-new').addEventListener('click',()=>{clearForm();el('activity-form').scrollIntoView({behavior:'smooth',block:'start'})});
    el('admin-cancel').addEventListener('click',clearForm);
    el('admin-filter').addEventListener('change',renderAdminList);
    el('admin-list').addEventListener('click',e=>{
      const edit=e.target.closest('[data-edit]'),del=e.target.closest('[data-delete]');
      if(edit)editRecord(edit.dataset.edit);if(del)deleteRecord(del.dataset.delete);
    });
    el('activity-form').addEventListener('submit',saveRecord);
    el('collection-form').addEventListener('submit',saveCollection);
    el('collection-new').addEventListener('click',()=>{clearCollectionForm();el('collection-editor').open=true;el('collection-editor').scrollIntoView({behavior:'smooth',block:'nearest'})});
    el('collection-cancel').addEventListener('click',()=>{clearCollectionForm();el('collection-editor').open=false});
    el('collection-manager-list').addEventListener('click',e=>{const b=e.target.closest('[data-edit-collection]');if(b)editCollection(b.dataset.editCollection)});
    el('excel-publication-mode').addEventListener('change',()=>{if(excelState.rows.length)excelRender()});
    el('excel-existing-mode').addEventListener('change',()=>{excelState.rows.forEach(r=>r.initialized=false);if(excelState.rows.length)excelRender()});
    el('excel-analyze').addEventListener('click',excelAnalyze);
    el('excel-cancel').addEventListener('click',excelCancel);
    el('excel-confirm').addEventListener('click',excelConfirm);
    el('excel-preview').addEventListener('change',e=>{
      if(e.target.matches('[data-excel-publish]')){const row=excelState.rows[Number(e.target.dataset.excelPublish)];if(row){row.publishSelected=e.target.value==='public';excelRender()}return}
      if(e.target.matches('[data-excel-date]')){
        const row=excelState.rows[Number(e.target.dataset.excelDate)];
        if(!row)return;
        row.payload.activity_date=e.target.value;
        row.dateConfirmed=true;row.initialized=false;
        excelRender();
      }
      if(e.target.matches('[data-excel-check]')){
        const row=excelState.rows[Number(e.target.dataset.excelCheck)];
        if(!row)return;
        row.selected=e.target.checked;excelRender();
      }
    });
    window.addEventListener('popstate',()=>applyURL({push:false}));
  }

  async function boot(){
    wire();clearForm();applyURL({push:false});renderHome();
    // Si la página permanece abierta al cambiar de mes en Guatemala,
    // actualizar automáticamente la portada y la selección predeterminada.
    setInterval(()=>{
      const now=guatemalaMonth();
      if(now===lastGuatemalaMonth)return;
      lastGuatemalaMonth=now;
      if(!state.periodIsManual)state.period=null;
      renderHome();
      if(state.page==='collection')renderCollection();
    },60000);
    if(!window.supabase?.createClient){
      state.loadError='No se pudo cargar Supabase JS. Comprueba tu conexión o un bloqueador de scripts';
      renderHome();if(state.page==='collection')renderCollection();
      toast('Se muestra la biblioteca visual, pero no se pudo conectar al catálogo',true);return;
    }
    try{
      client=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
        auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
      });
      client.auth.onAuthStateChange((event,session)=>{
        if(event==='SIGNED_OUT'){state.user=null;state.adminLoaded=false;state.adminRows=[];if(state.page==='admin')renderAdmin()}
        else if(event==='SIGNED_IN'||event==='INITIAL_SESSION'){
          if(session?.user){state.user=session.user;if(state.page==='admin')renderAdmin();}
        }
      });
      await loadCollections();
      applyURL({push:false});
      await loadPublic();
      await verifySession();
    }catch(err){console.error(err);toast('No se pudo conectar a Supabase: '+String(err.message||err),true)}
  }
  boot();
})();
