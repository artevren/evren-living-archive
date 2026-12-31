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
  const COLS = [
    {slug:'naryu', number:'001', name:'Naryu', description:'En Naryu, Evren construye su vida entre las calles de Jongno, el voluntariado como bombera, sus encuentros cotidianos y una ciudad cuyos contrastes transforman cada capítulo de su propia historia.', accent:'#67262f', banner:'banners/naryu.webp', letterhead:'membretes/naryu.webp'},
    {slug:'hung-mun',number:'002',name:'Hung Mun',description:'Hung Mun narra otra existencia de Evren en la China ancestral, al frente de una tríada donde las alianzas, la tradición y las decisiones pueden cambiarlo todo, incluso la lealtad.',accent:'#21412f',banner:'banners/hung-mun.webp',letterhead:'membretes/hung-mun.webp'},
    {slug:'forma-fracta',number:'003',name:'Forma Fracta',description:'Forma Fracta reúne los relatos más crudos e inquietantes de Evren: personajes complejos, situaciones incómodas y una fascinación por lo perturbador, sin necesidad de recurrir a lo sobrenatural para explorarlo.',accent:'#344b3c',banner:'banners/forma-fracta.png',letterhead:'membretes/forma-fracta.webp'},
    {slug:'lost-in-translation',number:'004',name:'Lost in Translation',description:'En Lost in Translation, Evren convierte canciones de cualquier género en historias. Un ritmo, una letra o una emoción pueden encender escenas, personajes y relatos que antes ni siquiera existían.',accent:'#b98089',banner:'banners/lost-in-translation.webp',letterhead:'membretes/lost-in-translation.webp'}
  ];
  const CATS = ['Inicial','Semanal','Extra','Update','Prensa'];
  const el = id => document.getElementById(id);
  const state = {selected:'naryu',page:'home',tab:'catalogo',month:null,category:'Todas',expanded:null,timelineExpanded:null,publicRows:[],publicLoaded:false,loadError:null,user:null,adminRows:[],adminLoaded:false,editing:null};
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
    return label[0].toUpperCase()+label.slice(1);
  };
  const monthChoices=()=>[...new Set(['2026-12',...currentRows().map(r=>monthKey(r.activity_date))])].filter(Boolean).sort().reverse();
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

  function renderHome(){
    const c=collection();const rows=currentRows();
    setText('home-number',`COLECCIÓN N.º ${c.number}`);
    setText('home-title',c.name);
    setText('home-description',c.description);
    el('home-accent').style.background=c.accent;
    setText('selected-index',`${c.number} / 004`);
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
    state.selected=slug;state.month=null;state.expanded=null;state.timelineExpanded=null;
    state.category='Todas';el('catalog-category').value='Todas';renderHome();
    if(state.page==='collection')renderCollection();
  }
  function navigate(page,{push=true,scroll=true}={}){
    if(!['home','collection','admin'].includes(page))page='home';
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
      const t=query.get('vista');state.tab=['catalogo','cronologia','reporte'].includes(t)?t:'catalogo';
      navigate('collection',{push,scroll:false});return;
    }
    navigate('home',{push,scroll:false});
  }

  function renderCollection(){
    const c=collection();const rows=currentRows();
    el('collection-banner').style.background=c.accent;
    el('collection-banner-img').src=ASSETS+c.banner;
    el('collection-banner-img').alt=`Portada de ${c.name}`;
    setText('collection-overline',`COLECCIÓN N.º ${c.number} · PERSONAL LIBRARY`);
    setText('collection-title',c.name);
    setText('collection-description',c.description);
    setText('collection-count',state.publicLoaded?number(rows.length):'—');
    setText('collection-points',state.publicLoaded?number(total(rows,'points')):'—');
    setText('collection-words',state.publicLoaded?number(total(rows,'word_count')):'—');
    document.documentElement.style.setProperty('--accent',c.accent);
    renderTabs();
  }
  function renderMonths(){
    const months=monthChoices();
    if(!state.month || !months.includes(state.month))state.month=months[0];
    const choices=months.map(m=>`<option value="${encode(m)}">${encode(monthTitle(m))}</option>`).join('');
    for(const id of ['catalog-month','report-month']){el(id).innerHTML=choices;el(id).value=state.month}
    el('timeline-month').innerHTML='<option value="all">Todas las fechas</option>'+choices;
    if(!el('timeline-month').dataset.chosen)el('timeline-month').value='all';
    else if(el('timeline-month').dataset.chosen==='all')el('timeline-month').value='all';
    else if(months.includes(el('timeline-month').dataset.chosen))el('timeline-month').value=el('timeline-month').dataset.chosen;
    else el('timeline-month').value='all';
  }
  function renderTabs(){
    renderMonths();
    document.querySelectorAll('[data-tab]').forEach(btn=>{
      const on=btn.dataset.tab===state.tab;
      btn.classList.toggle('is-active',on);btn.setAttribute('aria-selected',String(on));
    });
    ['catalogo','cronologia','reporte'].forEach(t=>show('view-'+t,t===state.tab));
    setText('section-title',{catalogo:'Catálogo',cronologia:'Cronología',reporte:'Reporte mensual'}[state.tab]);
    if(state.tab==='catalogo')renderCatalog();
    if(state.tab==='cronologia')renderTimeline();
    if(state.tab==='reporte')renderReport();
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
    return `<div class="entry-details"><h3>Resumen del escrito</h3><p>${summary}</p>${entryFacts(r)}<div class="entry-actions">${linkButton(r)}<button type="button" class="outline-btn" data-print-record="${encode(r.id)}">IMPRIMIR FICHA</button></div></div>`;
  }
  function renderCatalog(){
    if(!state.publicLoaded){el('catalog-list').innerHTML=`<p class="empty-message">${encode(state.loadError||'Consultando el catálogo')}</p>`;return}
    const all=currentRows().filter(r=>monthKey(r.activity_date)===state.month);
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
    const when=el('timeline-month').value;
    const rows=currentRows().filter(r=>when==='all'||monthKey(r.activity_date)===when).sort((a,b)=>String(a.activity_date).localeCompare(String(b.activity_date))||String(a.created_at).localeCompare(String(b.created_at)));
    if(!rows.length){el('timeline-list').innerHTML='<p class="empty-message">Todavía no hay fechas registradas para este período</p>';return}
    const days=[...new Set(rows.map(r=>r.activity_date))];
    el('timeline-list').innerHTML=days.map(day=>{
      const items=rows.filter(r=>r.activity_date===day).map(r=>`<button type="button" class="timeline-entry" data-time-entry="${encode(r.id)}"><strong>${encode(r.title)}</strong><small>${encode(r.category)} · ${number(r.points)} puntos · ${encode(r.registration_number||'Sin número')}</small></button>${state.timelineExpanded===r.id?`<div class="timeline-expand"><p>${r.summary?encode(r.summary).replace(/\n/g,'<br>'):'Resumen pendiente'}</p>${linkButton(r)}<p>${entryFacts(r)}</p></div>`:''}`).join('');
      return `<div class="timeline-day"><div class="timeline-date">${encode(formatDate(day))}</div><div class="timeline-day-body">${items}</div></div>`;
    }).join('');
  }

  const reportRows=()=>currentRows().filter(r=>monthKey(r.activity_date)===state.month).sort((a,b)=>String(a.activity_date).localeCompare(String(b.activity_date)));
  const chunks=(items,size)=>items.length?Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,i*size+size)):[[]];
  function reportContent(rows,month,part,page,totalPages,record=false){
    const c=collection();const headline=record?'FICHA BIBLIOGRÁFICA':'REPORTE MENSUAL DE ACTIVIDADES';
    const words=total(rows,'word_count');const points=total(rows,'points');
    const tableRows=part.map(r=>`<tr><td>${encode(formatDate(r.activity_date))}</td><td>${encode(r.title)}${r.registration_number?' <small>('+encode(r.registration_number)+')</small>':''}</td><td>${encode(r.category)}</td><td>${number(r.points)}</td></tr>`).join('');
    return `<div class="report-contents"><h3>${headline}</h3><p class="report-month">${encode(monthTitle(month))} · ${encode(c.name)}</p><div class="report-summary"><div><span>Escritos</span><strong>${rows.length}</strong></div><div><span>Puntos</span><strong>${number(points)}</strong></div><div><span>Palabras</span><strong>${number(words)}</strong></div></div><table class="report-table"><thead><tr><th>Fecha</th><th>Actividad</th><th>Tipo</th><th>Puntos</th></tr></thead><tbody>${tableRows||'<tr><td colspan="4">No hay actividades publicadas en este mes</td></tr>'}</tbody></table><div class="report-stamp">ARCHIVO PERSONAL · EVREN SEONWOO<br>Emitido ${encode(new Intl.DateTimeFormat('es-GT',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Guatemala'}).format(new Date()))}<br>Página ${page} de ${totalPages}</div></div>`;
  }
  function renderReport(){
    const c=collection();const all=reportRows();const part=all.slice(0,9);
    el('report-preview').innerHTML=`<div class="report-sheet"><img src="${ASSETS+c.letterhead}" alt="Membrete original de ${encode(c.name)}">${reportContent(all,state.month,part,1,Math.max(1,Math.ceil(all.length/9)))}</div>`;
  }
  function printMonthly(){
    const c=collection();const rows=reportRows();const pages=chunks(rows,9);
    el('print-root').innerHTML=pages.map((part,i)=>`<div class="print-page"><img src="${ASSETS+c.letterhead}" alt="">${reportContent(rows,state.month,part,i+1,pages.length)}</div>`).join('');
    // Load artwork before printing for reliable PDFs
    Promise.all(Array.from(el('print-root').querySelectorAll('img')).map(img=>img.decode?.().catch(()=>{}) || Promise.resolve())).then(()=>setTimeout(()=>window.print(),80));
  }
  function printRecord(id){
    const r=state.publicRows.find(x=>x.id===id&&x.collection_slug===state.selected);if(!r)return;
    const c=collection();const summary=r.summary?encode(r.summary).replace(/\n/g,'<br>'):'Resumen aún no registrado';
    const date=new Intl.DateTimeFormat('es-GT',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Guatemala'}).format(new Date());
    el('print-root').innerHTML=`<div class="print-page"><img src="${ASSETS+c.letterhead}" alt=""><div class="report-contents"><h3>FICHA BIBLIOGRÁFICA</h3><p class="report-month">${encode(c.name)} · ${encode(formatDate(r.activity_date))}</p><div class="report-summary"><div><span>Registro</span><strong style="font-size:13px">${encode(r.registration_number||'—')}</strong></div><div><span>Clasificación</span><strong style="font-size:13px">${encode(r.category)}</strong></div><div><span>Puntos</span><strong>${number(r.points)}</strong></div></div><h3 style="font-size:19px;text-align:left;margin:20px 0 12px">${encode(r.title)}</h3><p style="line-height:1.6">${summary}</p><p style="margin-top:20px">Autoría: ${encode(r.authors||'Evren Seonwoo')}<br>Modalidad: ${encode(r.modality||'Individual')}<br>Palabras: ${r.word_count==null?'Sin registrar':number(r.word_count)}</p><div class="report-stamp">ARCHIVO PERSONAL · EVREN SEONWOO<br>Emitido ${encode(date)}</div></div></div>`;
    Promise.all(Array.from(el('print-root').querySelectorAll('img')).map(img=>img.decode?.().catch(()=>{}) || Promise.resolve())).then(()=>setTimeout(()=>window.print(),80));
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
    if(adminIsAuthorized()){setText('admin-identity',state.user.email||'Sesión de administración');renderAdminList()}
  }
  function renderAdminList(){
    if(!el('admin-list')||!adminIsAuthorized())return;
    const filter=el('admin-filter').value;
    const rows=state.adminRows.filter(r=>filter==='Todas'||r.collection_slug===filter).sort(byDate);
    if(!state.adminLoaded){el('admin-list').innerHTML='<p class="empty-message">Consultando el registro privado</p>';return}
    if(!rows.length){el('admin-list').innerHTML='<p class="empty-message">No hay registros para mostrar</p>';return}
    el('admin-list').innerHTML=rows.map(r=>`<div class="admin-item"><strong>${encode(r.title)} <span class="status-tag ${r.is_published?'published':''}">${r.is_published?'PUBLICADO':'BORRADOR'}</span></strong><p class="fine-copy">${encode(COLS.find(c=>c.slug===r.collection_slug)?.name||r.collection_slug)} · ${encode(formatDate(r.activity_date))} · ${number(r.points)} puntos</p><div class="admin-item-actions"><button type="button" data-edit="${encode(r.id)}">EDITAR</button><button type="button" data-delete="${encode(r.id)}">ELIMINAR</button></div></div>`).join('');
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

  function wire(){
    document.querySelectorAll('[data-home]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();navigate('home')}));
    document.querySelectorAll('.spine-button').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.collection)));
    el('open-collection').addEventListener('click',()=>navigate('collection'));
    el('back-library').addEventListener('click',()=>navigate('home'));
    el('nav-admin').addEventListener('click',()=>navigate('admin'));
    el('admin-back').addEventListener('click',()=>navigate('home'));
    document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{state.tab=b.dataset.tab;state.expanded=null;state.timelineExpanded=null;renderTabs();setLocation('collection',state.tab)}));
    el('catalog-month').addEventListener('change',e=>{state.month=e.target.value;state.expanded=null;renderCatalog()});
    el('catalog-category').addEventListener('change',e=>{state.category=e.target.value;state.expanded=null;renderCatalog()});
    el('timeline-month').addEventListener('change',e=>{e.target.dataset.chosen=e.target.value;state.timelineExpanded=null;renderTimeline()});
    el('report-month').addEventListener('change',e=>{state.month=e.target.value;renderReport()});
    el('print-report').addEventListener('click',printMonthly);
    el('catalog-list').addEventListener('click',e=>{
      const row=e.target.closest('[data-open-entry]');const pr=e.target.closest('[data-print-record]');
      if(row){state.expanded=state.expanded===row.dataset.openEntry?null:row.dataset.openEntry;renderCatalog()}
      if(pr)printRecord(pr.dataset.printRecord);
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
    window.addEventListener('popstate',()=>applyURL({push:false}));
    window.addEventListener('afterprint',()=>{el('print-root').innerHTML=''});
  }

  async function boot(){
    wire();clearForm();applyURL({push:false});renderHome();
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
      await loadPublic();
      await verifySession();
    }catch(err){console.error(err);toast('No se pudo conectar a Supabase: '+String(err.message||err),true)}
  }
  boot();
})();
