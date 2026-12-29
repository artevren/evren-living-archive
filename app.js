'use strict';
// Solo se incluyen la URL y la clave PUBLICABLE: los permisos reales son RLS en Supabase.
const SUPABASE_URL = 'https://ecguasyxyljkuctfykhn.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_KB_nhsjiU4j9qZxFnw8TqQ_NbyEmGGS';
const ADMIN_UID = '6e5acd31-0898-412c-800c-d3291c57ff8a';
const projects = [
  {slug:'naryu',title:'NARYU',numeral:'001',volume:'I',color:'#622631',ink:'#fff9ef',metal:'#d7b9a4',banner:'assets/banner-naryu.webp',letter:'assets/membrete-naryu.webp',description:'En Naryu, Evren construye su vida entre las calles de Jongno, el voluntariado como bombera, sus encuentros cotidianos y una ciudad cuyos contrastes transforman cada capítulo de su propia historia.'},
  {slug:'hung-mun',title:'HUNG MUN',numeral:'002',volume:'II',color:'#23392e',ink:'#ebddb8',metal:'#c5a976',banner:'assets/banner-hung-mun.webp',letter:'assets/membrete-hung-mun.webp',description:'Hung Mun narra otra existencia de Evren en la China ancestral, al frente de una tríada donde las alianzas, la tradición y las decisiones pueden cambiarlo todo, incluso la lealtad.'},
  {slug:'forma-fracta',title:'FORMA FRACTA',numeral:'003',volume:'III',color:'#344137',ink:'#f3efe0',metal:'#9fae98',banner:'assets/banner-forma-fracta.webp',letter:'assets/membrete-forma-fracta.webp',description:'Forma Fracta reúne los relatos más crudos e inquietantes de Evren: personajes complejos, situaciones incómodas y una fascinación por lo perturbador, sin necesidad de recurrir a lo sobrenatural para explorarlo.'},
  {slug:'lost-in-translation',title:'LOST IN TRANSLATION',numeral:'004',volume:'IV',color:'#dbaab0',ink:'#5b3439',metal:'#80585b',banner:'assets/banner-lost-in-translation.webp',letter:'assets/membrete-lost-in-translation.webp',description:'En Lost in Translation, Evren convierte canciones de cualquier género en historias. Un ritmo, una letra o una emoción pueden encender escenas, personajes y relatos que antes ni siquiera existían.'}
];
const $=id=>document.getElementById(id);
const safe=s=>String(s??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const fmt=n=>new Intl.NumberFormat('es-GT').format(Number(n)||0);
const formatDate=s=>s?new Date(`${s}T12:00:00`).toLocaleDateString('es-GT',{day:'2-digit',month:'short',year:'numeric'}):'Fecha pendiente';
const currentTime=()=>new Date().toLocaleString('es-GT',{dateStyle:'long',timeStyle:'short'});
const coll=slug=>projects.find(p=>p.slug===slug)||projects[0];
const validHttp=s=>{try{const u=new URL(s);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
let supabase=null,activities=[],selected='naryu',current='home',authUser=null,editing=null,selectedRecord=null,requestToken=0,catalogMode='catalog';
function initClient(){
  try {
    if (window.supabase?.createClient) supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
    else console.warn('Biblioteca: librería Supabase no disponible; se mostrará la interfaz sin datos.');
  } catch (error) {
    console.error('Biblioteca: no se pudo iniciar la conexión a Supabase.', error);
    supabase=null;
  }
}
function getProjectRecords(slug,includeDrafts=false){return activities.filter(r=>r.collection_slug===slug&&(includeDrafts||r.is_published));}
function metrics(slug){const r=getProjectRecords(slug);return {books:r.length,points:r.reduce((n,x)=>n+(Number(x.points)||0),0),words:r.reduce((n,x)=>n+(Number(x.word_count)||0),0)};}
function setTheme(slug){let p=coll(slug);document.documentElement.style.setProperty('--active',p.color);document.documentElement.style.setProperty('--active-ink',p.ink)}
function buildShelf(){
  $('bookshelf').innerHTML=projects.map(p=>`<button class="spine ${selected===p.slug?'selected':''}" type="button" style="--spine:${p.color};--type:${p.ink};--gilt:${p.metal}" data-slug="${p.slug}" aria-label="Seleccionar ${p.title}" aria-pressed="${selected===p.slug}"><span class="spine-number">${p.volume}</span><span class="spine-title">${p.title}</span><span class="spine-signet">✧</span></button>`).join('');
  document.querySelectorAll('.spine').forEach(el=>{
    el.addEventListener('mouseenter',()=>showPreview(el.dataset.slug,false));
    el.addEventListener('mouseleave',()=>showPreview(selected,false));
    el.addEventListener('focus',()=>showPreview(el.dataset.slug,false));
    el.addEventListener('blur',()=>showPreview(selected,false));
    el.addEventListener('click',()=>{selected=el.dataset.slug;showPreview(selected,true);buildShelf()});
  });
}
function showPreview(slug){const p=coll(slug),m=metrics(slug);setTheme(slug);$('preview-label').textContent=`VOL. ${p.numeral} / ${p.title}`;$('preview-banner').src=p.banner;$('preview-banner').alt=`Portada de ${p.title}`;$('preview-title').textContent=p.title;$('preview-counter').textContent=`COLECCIÓN Nº ${p.numeral}`;$('preview-desc').textContent=p.description;$('preview-books').textContent=fmt(m.books);$('preview-points').textContent=fmt(m.points);}
function setView(view,{writeHistory=true}={}){
  current=view;
  for(const name of ['home','collection','admin'])$(name+'-view').hidden=name!==view;
  if(view==='home'){showPreview(selected);document.title='Biblioteca Personal · Evren Seonwoo';}
  if(view==='collection')fillCollection();
  if(view==='admin')updateAdminPanel();
  if(writeHistory){const url=new URL(window.location.href);url.searchParams.delete('coleccion');if(view==='collection')url.searchParams.set('coleccion',selected);if(view==='admin')url.searchParams.set('administrador','1');else url.searchParams.delete('administrador');history.pushState({view,selected},'',url)}
  window.scrollTo({top:0,behavior:'smooth'});
}
function fillCollection(){const p=coll(selected),m=metrics(selected);setTheme(selected);$('collection-hero').style.backgroundImage=`url("${p.banner}")`;$('collection-code').textContent=`COLECCIÓN ${p.numeral}`;$('collection-title').textContent=p.title;$('collection-description').textContent=p.description;$('total-books').textContent=fmt(m.books);$('total-points').textContent=fmt(m.points);$('total-words').textContent=fmt(m.words);$('direct-link').value=new URL(`?coleccion=${p.slug}`,window.location.href).href;renderCatalog();document.title=`${p.title} · Biblioteca Personal`}
function renderCatalog(){const all=getProjectRecords(selected),q=$('search-records').value.trim().toLowerCase(),filter=$('filter-category'),prev=filter.value;
  const types=['Todas',...new Set(all.map(x=>x.category).filter(Boolean))];filter.innerHTML=types.map(t=>`<option value="${safe(t)}">${safe(t)}</option>`).join('');filter.value=types.includes(prev)?prev:'Todas';
  const list=all.filter(r=>(filter.value==='Todas'||r.category===filter.value)&&(!q||[r.title,r.authors,r.registration_number,r.category].some(t=>String(t||'').toLowerCase().includes(q)))).sort((a,b)=>(a.activity_date||'').localeCompare(b.activity_date||'')*($('sort-records').value==='asc'?1:-1));
  $('catalog-list').classList.toggle('history-line',catalogMode==='chronology');
  $('catalog-list').innerHTML=catalogMode==='chronology'?list.map(r=>`<button class="history-row" type="button" data-record="${r.id}"><span class="history-date">${safe(formatDate(r.activity_date))}</span><span class="history-dot"></span><span class="history-title">${safe(r.title)}<small>${safe(r.category)} · ${safe(r.registration_number||'Sin signatura')}</small></span><span class="history-pts">${fmt(r.points)} pts.</span></button>`).join(''):list.map(r=>`<button class="catalog-item" type="button" data-record="${r.id}"><span><span class="item-title">${safe(r.title)}</span><span class="item-code">${safe(r.registration_number||'SIN SIGNATURA')} · ${safe(r.authors)}</span></span><span class="item-meta">${safe(r.category)}</span><span class="item-meta">${safe(formatDate(r.activity_date))}</span><span class="item-points">${fmt(r.points)} pts.</span><span class="item-arrow" aria-hidden="true">↗</span></button>`).join('');
  $('catalog-message').hidden=list.length>0;$('catalog-message').textContent=all.length?(list.length?'':'No hay escritos que coincidan con los filtros.'):'Esta colección todavía no tiene actividades publicadas.';$('print-collection').disabled=all.length===0;
  document.querySelectorAll('[data-record]').forEach(el=>el.addEventListener('click',()=>openRecord(el.dataset.record)));
}
function openRecord(id){const r=activities.find(x=>x.id===id);if(!r)return;selectedRecord=r;$('modal-category').textContent=`${coll(r.collection_slug).title} / ${r.category}`;$('modal-title').textContent=r.title;
  const rows=[['Autor(es)',r.authors],['Colaboradores',r.collaborators],['Fecha',formatDate(r.activity_date)],['Signatura',r.registration_number],['Modalidad',r.modality],['Clasificación',r.category],['Puntos',fmt(r.points)],['Palabras',r.word_count==null?'Sin registrar':fmt(r.word_count)],['Hashtag',r.hashtag],['Compartido en el grupo',r.shared_status]];
  $('modal-details').innerHTML=rows.filter(([,v])=>v!==null&&v!==undefined&&v!=='').map(([k,v])=>`<div class="detail-row"><dt>${safe(k)}</dt><dd>${safe(v)}</dd></div>`).join('');
  const url=validHttp(r.writing_url);$('modal-original').hidden=!url;if(url)$('modal-original').href=url;$('record-modal').showModal();
}
async function fetchActivities(){const token=++requestToken;if(!supabase){showConnectivityWarning();return;}const {data,error}=await supabase.from('activities').select('*').order('activity_date',{ascending:false}).limit(5000);
  if(token!==requestToken)return;
  if(error){console.error('Error al leer actividades',error);$('catalog-message').hidden=false;$('catalog-message').textContent='No se pudieron cargar las actividades. Comprueba la conexión a Supabase.';return;}
  activities=data||[];if(current==='collection')fillCollection();if(current==='home')showPreview(selected);if(authUser)renderAdminRecords();}
function showConnectivityWarning(){if(current==='collection'){$('catalog-message').hidden=false;$('catalog-message').textContent='No fue posible cargar la conexión con Supabase. Comprueba tu conexión a Internet y vuelve a abrir la página.'}}
async function checkSession(){if(!supabase)return;const {data}=await supabase.auth.getUser();authUser=data?.user?.id===ADMIN_UID?data.user:null;if(data?.user&&!authUser)await supabase.auth.signOut();updateAdminPanel();await fetchActivities()}
function updateAdminPanel(){$('login-form').hidden=!!authUser;$('admin-dashboard').hidden=!authUser;if(authUser){$('admin-welcome').textContent='SESIÓN DE ADMINISTRACIÓN ACTIVA';renderAdminRecords()}}
async function login(e){e.preventDefault();if(!supabase){$('login-status').textContent='No se pudo cargar Supabase. Revisa tu conexión a Internet.';return;}const btn=$('login-button');btn.disabled=true;$('login-status').textContent='Verificando acceso…';
  const {data,error}=await supabase.auth.signInWithPassword({email:$('login-email').value.trim(),password:$('login-password').value});
  $('login-password').value='';btn.disabled=false;
  if(error){$('login-status').textContent='No se pudo iniciar sesión. Verifica tus datos y que la cuenta tenga correo y contraseña habilitados.';return;}
  if(data?.user?.id!==ADMIN_UID){await supabase.auth.signOut();$('login-status').textContent='Esta cuenta no tiene permiso para administrar la biblioteca.';return;}
  authUser=data.user;$('login-status').textContent='';updateAdminPanel();await fetchActivities();
}
async function logout(){if(supabase)await supabase.auth.signOut();authUser=null;editing=null;$('activity-form').reset();updateAdminPanel();await fetchActivities();}
function cleanForm(){$('activity-form').reset();$('f-authors').value='Evren Seonwoo';$('f-date').value=new Date().toLocaleDateString('sv-SE');$('f-points').value=0;editing=null;$('edit-form-title').textContent='Registrar nueva actividad';$('save-activity').textContent='Guardar actividad →';$('delete-activity').hidden=true;$('form-status').textContent='';}
function renderAdminRecords(){if(!authUser)return;const sorted=[...activities].sort((a,b)=>(b.activity_date||'').localeCompare(a.activity_date||''));$('admin-records').innerHTML=sorted.length?sorted.map(r=>`<button class="admin-entry" type="button" data-edit="${r.id}"><span><strong>${safe(r.title)}</strong><small>${safe(coll(r.collection_slug).title)} · ${safe(r.registration_number||'Sin número')} · ${safe(formatDate(r.activity_date))}</small></span><em>${r.is_published?'PUBLICADO':'BORRADOR'} · ${fmt(r.points)} PTS.</em></button>`).join(''):'<p class="catalog-message">Todavía no has añadido actividades. Puedes registrar la primera arriba.</p>';document.querySelectorAll('[data-edit]').forEach(el=>el.addEventListener('click',()=>loadForEditing(el.dataset.edit)));}
function loadForEditing(id){const r=activities.find(x=>x.id===id);if(!r)return;editing=r.id;
  const vals={'f-project':r.collection_slug,'f-category':r.category,'f-title':r.title,'f-authors':r.authors,'f-collaborators':r.collaborators||'','f-date':r.activity_date,'f-code':r.registration_number||'','f-modality':r.modality||'Individual','f-points':r.points,'f-words':r.word_count??'','f-url':r.writing_url||'','f-hashtag':r.hashtag||'','f-shared':r.shared_status||'Pendiente','f-notes':r.notes||''};for(const [id,v]of Object.entries(vals))$(id).value=v;$('f-published').checked=!!r.is_published;$('edit-form-title').textContent='Editar actividad';$('save-activity').textContent='Guardar cambios →';$('delete-activity').hidden=false;$('form-status').textContent='Editando: '+r.title;document.querySelector('.editor-panel').scrollIntoView({behavior:'smooth',block:'start'});}
async function saveRecord(e){e.preventDefault();if(!authUser||!supabase)return;
  const url=$('f-url').value.trim();if(url&&!validHttp(url)){$('form-status').textContent='El enlace debe comenzar con https:// o http://.';return;}
  const data={collection_slug:$('f-project').value,title:$('f-title').value.trim(),authors:$('f-authors').value.trim(),collaborators:$('f-collaborators').value.trim()||null,category:$('f-category').value,activity_date:$('f-date').value,registration_number:$('f-code').value.trim()||null,modality:$('f-modality').value,points:Number($('f-points').value)||0,word_count:$('f-words').value===''?null:Number($('f-words').value),writing_url:url||null,hashtag:$('f-hashtag').value.trim()||null,shared_status:$('f-shared').value,notes:$('f-notes').value.trim()||null,is_published:$('f-published').checked};
  if(!data.title||!data.authors||!data.activity_date){$('form-status').textContent='Completa título, autores y fecha.';return;}
  $('save-activity').disabled=true;$('form-status').textContent='Guardando en Supabase…';let result;
  if(editing){result=await supabase.from('activities').update(data).eq('id',editing).select('id').single();}else{result=await supabase.from('activities').insert(data).select('id').single();}
  $('save-activity').disabled=false;
  if(result.error){console.error(result.error);$('form-status').textContent='No se pudo guardar: '+result.error.message;return;}
  cleanForm();await fetchActivities();$('form-status').textContent='Actividad guardada correctamente en la base de datos.';
}
async function deleteRecord(){if(!editing||!authUser||!supabase)return;const item=activities.find(r=>r.id===editing);if(!window.confirm(`¿Eliminar definitivamente «${item?.title||'esta actividad'}»? Esta acción no se puede deshacer.`))return;const {error}=await supabase.from('activities').delete().eq('id',editing);if(error){$('form-status').textContent='No se pudo eliminar: '+error.message;return;}cleanForm();await fetchActivities();$('form-status').textContent='Registro eliminado.';}
function printablePage(p,body){return `<div class="print-page"><img class="print-bg" src="${p.letter}" alt=""><div class="print-content">${body}<p class="print-when">Generado: ${safe(currentTime())} · Documento de ficción RPG</p></div><div class="print-stamp">EVREN SEONWOO · PERSONAL LIBRARY<br>${safe(p.title)}</div></div>`}
function printOne(){if(!selectedRecord)return;const r=selectedRecord,p=coll(r.collection_slug);const rows=[['Título',r.title],['Autores',r.authors],['Colaboradores',r.collaborators],['Fecha',formatDate(r.activity_date)],['Número de registro',r.registration_number],['Clasificación',r.category],['Modalidad',r.modality],['Puntos',fmt(r.points)],['Palabras',r.word_count==null?'Sin registrar':fmt(r.word_count)],['Hashtag',r.hashtag],['Compartido en el grupo',r.shared_status],['Enlace',r.writing_url]];
  $('print-area').innerHTML=printablePage(p,`<h1>Ficha bibliográfica</h1><table><tbody>${rows.filter(([,v])=>v!==null&&v!==undefined&&v!=='').map(([k,v])=>`<tr><th>${safe(k)}</th><td>${safe(v)}</td></tr>`).join('')}</tbody></table>`);
  $('record-modal').close();setTimeout(()=>window.print(),250);
}
function printCollection(){const p=coll(selected),rows=getProjectRecords(selected);if(!rows.length)return;const m=metrics(selected);const grouped=[...new Set(rows.map(r=>r.category))].map(name=>({name,rows:rows.filter(r=>r.category===name)}));
  const overview=`<h1>Catálogo de actividades</h1><p>${safe(p.title)} · ${m.books} escritos · ${fmt(m.points)} puntos · ${fmt(m.words)} palabras registradas</p><h2>Resumen por clasificación</h2><table><thead><tr><th>Tipo</th><th>Registros</th><th>Puntos</th></tr></thead><tbody>${grouped.map(g=>`<tr><td>${safe(g.name)}</td><td>${g.rows.length}</td><td>${fmt(g.rows.reduce((n,x)=>n+(Number(x.points)||0),0))}</td></tr>`).join('')}</tbody></table><h2>Inventario de escritos</h2><table><thead><tr><th>Fecha</th><th>Título / Registro</th><th>Tipo</th><th>Puntos</th></tr></thead><tbody>${rows.slice(0,10).map(r=>`<tr><td>${safe(formatDate(r.activity_date))}</td><td>${safe(r.title)}<br><small>${safe(r.registration_number||'')}</small></td><td>${safe(r.category)}</td><td>${fmt(r.points)}</td></tr>`).join('')}</tbody></table>`;
  let pages=[printablePage(p,overview)];for(let i=10;i<rows.length;i+=15){pages.push(printablePage(p,`<h1>Inventario (continuación)</h1><table><thead><tr><th>Fecha</th><th>Título / Registro</th><th>Tipo</th><th>Puntos</th></tr></thead><tbody>${rows.slice(i,i+15).map(r=>`<tr><td>${safe(formatDate(r.activity_date))}</td><td>${safe(r.title)}<br><small>${safe(r.registration_number||'')}</small></td><td>${safe(r.category)}</td><td>${fmt(r.points)}</td></tr>`).join('')}</tbody></table>`))}
  $('print-area').innerHTML=pages.join('');setTimeout(()=>window.print(),250);
}
function chooseCatalogMode(mode){catalogMode=mode;$('show-catalog').classList.toggle('selected',mode==='catalog');$('show-chronology').classList.toggle('selected',mode==='chronology');$('sort-records').value=mode==='chronology'?'asc':'desc';renderCatalog();}
function installHandlers(){
  $('home-btn').onclick=$('nav-library').onclick=$('back-library').onclick=$('admin-back').onclick=()=>setView('home');
  $('nav-admin').onclick=()=>setView('admin');$('open-book').onclick=()=>setView('collection');
  $('show-catalog').onclick=()=>chooseCatalogMode('catalog');$('show-chronology').onclick=()=>chooseCatalogMode('chronology');
  $('search-records').oninput=renderCatalog;$('filter-category').onchange=renderCatalog;$('sort-records').onchange=renderCatalog;
  $('print-collection').onclick=printCollection;$('close-modal').onclick=()=>$('record-modal').close();$('record-modal').addEventListener('click',e=>{if(e.target===$('record-modal'))$('record-modal').close()});
  $('print-record').onclick=printOne;$('copy-link').onclick=async()=>{try{await navigator.clipboard.writeText($('direct-link').value);$('copy-link').textContent='Copiado';setTimeout(()=>$('copy-link').textContent='Copiar',1800)}catch{$('direct-link').select();document.execCommand('copy')}};
  $('login-form').onsubmit=login;$('logout-btn').onclick=logout;$('activity-form').onsubmit=saveRecord;$('clear-form').onclick=cleanForm;$('delete-activity').onclick=deleteRecord;
  window.addEventListener('popstate',()=>{const params=new URLSearchParams(window.location.search),slug=params.get('coleccion');if(projects.some(p=>p.slug===slug)){selected=slug;setView('collection',{writeHistory:false})}else if(params.get('administrador')==='1')setView('admin',{writeHistory:false});else setView('home',{writeHistory:false});buildShelf()});
}
async function boot(){
  // First paint is entirely local and independent of Supabase/CDN availability.
  buildShelf();
  showPreview(selected);
  const collage=new Image();
  collage.onload=()=>{document.querySelector('.hero-photo')?.classList.add('has-image')};
  collage.src='assets/collage-principal.webp';
  installHandlers();
  cleanForm();
  const p=new URLSearchParams(location.search),slug=p.get('coleccion');
  if(projects.some(x=>x.slug===slug)) {selected=slug;setView('collection',{writeHistory:false})}
  else if(p.get('administrador')==='1') setView('admin',{writeHistory:false});
  else setView('home',{writeHistory:false});
  buildShelf();
  initClient();
  try {await checkSession()} catch(error) {
    console.error('Biblioteca: fallo al consultar Supabase. Los libros siguen disponibles.',error);
    showConnectivityWarning();
  }
}
boot().catch(error=>console.error('Biblioteca: error de inicio',error));
