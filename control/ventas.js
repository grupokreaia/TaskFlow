/* =====================================================================
   Control administrativo · Ventas y boletas
   Reemplaza el uso de Defontana: clientes, boletas, cobranza y resumen.
   Archivo aparte: se engancha a control/index.html por window.CTL (puente)
   y window.VB (este módulo). No modifica nada de los otros apartados.
   Datos en tablas vb_* de Supabase, con acceso validado por ctl_can_access().
   ===================================================================== */
(function(){
'use strict';
const C=window.CTL;if(!C)return;
const {S,sb,$,esc,num,fdate,hoy,cmpTxt,fld,openModal,closeModal,setErr,clearErrs,gv,toast,render,UBIGEO,ubOpts,ubProvs,ubDists,validDoc,saveBook,newSheet,put,merge,dv,lkey,zLbl,ldet,zonaTipo,parseLotes}=C;

/* ---------- estilos propios (campo con error en rojo) ---------- */
const st=document.createElement('style');
st.textContent=`
#mf[data-kind^="v"] .fld:has(.err:not(:empty)) :is(input,select,textarea){border-color:var(--bad);background:var(--bad-bg)}
#mf[data-kind^="v"] .req{color:var(--bad);margin-left:2px}
.vb-imp td.wrap{white-space:normal}
.vb-pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
`;
document.head.appendChild(st);

/* ---------- estado ---------- */
const V=S.v={tab:'clientes',cli:[],proy:[],lot:[],ready:false,err:'',fq:'',fact:'activos',page:1,pend:lsGet('vb_imp_pend',[]),pid:'',fest:''};
const VTABS=[['clientes','Clientes'],['proyectos','Proyectos y lotes']];
const LOCALES=['HUARAL','SEDE PRINCIPAL','TARAPOTO','YUNGAY'];
const ESTADOS=['Disponible','Separado','Vendido'];
const PAGE=50;
function lsGet(k,f){try{const v=localStorage.getItem(k);return v?JSON.parse(v):f}catch(e){return f}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
const isAdmin=()=>!!(S.t&&S.t.who&&S.t.who.admin);
const U=s=>String(s||'').trim().replace(/\s+/g,' ').toUpperCase();
const T=s=>String(s||'').trim().replace(/\s+/g,' ');
const req=l=>l+'<span class="req" aria-hidden="true">*</span>';
const RX_MAIL=/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i,RX_TEL=/^\d{7,9}$/;
const dbErr=e=>{const c=e&&e.code;return c==='23505'?'Ya existe un cliente con ese documento.':c==='42501'?'No tienes permiso para esta acción.':c==='42P01'||c==='PGRST205'?'Falta instalar las tablas de Ventas y boletas en Supabase.':'No se pudo guardar. Intenta de nuevo.'};

/* ---------- datos ---------- */
async function loadAll(){
  const [a,b,c]=await Promise.all([sb.from('vb_clientes').select('*').order('nombres').limit(10000),sb.from('vb_proyectos').select('*'),sb.from('vb_lotes').select('*').limit(20000)]);
  const e=a.error||b.error||c.error;
  if(e){V.err=dbErr(e);V.ready=true;render();return}
  V.cli=a.data||[];V.proy=b.data||[];V.lot=c.data||[];V.err='';V.ready=true;render();
}
const loadCli=loadAll;
function start(){loadAll();window.addEventListener('focus',()=>{if(S.mod==='ventas')loadCli()})}
const cliBy=id=>V.cli.find(c=>c.id===id);
const cliDoc=d=>V.cli.find(c=>c.num_doc===String(d||'').trim());
/* nombre sugerido desde el Kardex (clientes que ya recibieron regalos) */
const kdxName=d=>{const k=S.KC&&S.KC.clientes;return k?(k[String(d||'').trim()]||''):''};

/* ---------- vista ---------- */
function view(){
  let body;
  if(!V.ready)body='<div class="empty"><b>Cargando datos…</b></div>';
  else if(V.err)body=`<div class="note warn">${esc(V.err)}</div>`;
  else body=tabBody();
  return `<div class="head"><div><h1>Ventas y boletas</h1><p>Clientes, boletas electrónicas, cobranza y resumen de ventas de lotes</p></div>
   <div class="actions">${V.tab==='proyectos'?`<button class="btn" data-act="v-exp-lot">Exportar a Excel</button>`:''}${V.tab==='clientes'?`<button class="btn" data-act="v-imp">Importar desde Defontana</button><button class="btn" data-act="v-exp-cli">Exportar a Excel</button><button class="btn primary" data-act="v-new-cli">Nuevo cliente</button>`:''}</div></div>
  <div class="tabs" role="tablist">${VTABS.map(([id,n])=>`<button class="tab" role="tab" aria-selected="${V.tab===id}" data-act="v-tab" data-id="${id}">${n}</button>`).join('')}</div>${body}`;
}
function tabBody(){if(V.tab==='clientes')return vClientes();if(V.tab==='proyectos')return vProyectos();return ''}
function count(){return V.pend.length}

/* ---------- Pieza 1: clientes ---------- */
function cliFilter(){
  const q=V.fq.trim().toLowerCase();
  return V.cli.filter(c=>(V.fact==='todos'||(V.fact==='activos'?c.activo:!c.activo))&&(!q||c.num_doc.includes(q)||String(c.nombres).toLowerCase().includes(q)))
   .sort((a,b)=>cmpTxt(a.nombres,b.nombres));
}
function vClientes(){
  const pend=V.pend.length?`<div class="card"><h2>Clientes del Excel por completar (${V.pend.length})</h2><p class="hint" style="margin:0 0 8px">Les faltan datos obligatorios. Ábrelos, complétalos y guárdalos.</p>
   <div class="scroll"><table><thead><tr><th>Documento</th><th>Cliente</th><th>Falta</th><th></th></tr></thead><tbody>${V.pend.map((p,i)=>`<tr><td class="mono">${esc(p.num_doc||'')}</td><td class="wrap">${esc(p.nombres||'')}</td><td class="wrap small">${esc(missing(p).join(', '))}</td><td class="act"><button class="btn sm" data-act="v-pend" data-id="${i}">Completar</button><button class="btn sm ghost" data-act="v-pend-del" data-id="${i}">Descartar</button></td></tr>`).join('')}</tbody></table></div></div>`:'';
  if(!V.cli.length)return pend+`<div class="empty"><b>Aún no hay clientes</b><span>Registra el primero o importa el Excel de clientes que exportas en Defontana (Ventas › Clientes y Productos › Listado de clientes › Exportar a excel).</span><div class="actions" style="justify-content:center"><button class="btn" data-act="v-imp">Importar desde Defontana</button><button class="btn primary" data-act="v-new-cli">Nuevo cliente</button></div></div>`;
  const list=cliFilter(),pages=Math.max(1,Math.ceil(list.length/PAGE));if(V.page>pages)V.page=pages;
  const sl=list.slice((V.page-1)*PAGE,V.page*PAGE);
  const nA=V.cli.filter(c=>c.activo).length;
  const bar=`<div class="toolbar"><div class="grp">
   <input class="cell-in" style="width:240px;text-align:left" data-act-in="vfq" data-fk="vfq" placeholder="Buscar por DNI/RUC o nombre" value="${esc(V.fq)}" aria-label="Buscar cliente">
   <select class="cell-in" style="width:auto;text-align:left" data-act-in="vfact" aria-label="Estado"><option value="activos" ${V.fact==='activos'?'selected':''}>Activos (${nA})</option><option value="inactivos" ${V.fact==='inactivos'?'selected':''}>Inactivos (${V.cli.length-nA})</option><option value="todos" ${V.fact==='todos'?'selected':''}>Todos (${V.cli.length})</option></select></div>
   <span class="hint">${list.length} cliente${list.length===1?'':'s'}</span></div>`;
  const rows=sl.map(c=>`<tr><td class="mono">${esc(c.tipo_doc)} ${esc(c.num_doc)}</td>
   <td class="wrap"><b>${esc(c.nombres)}</b><span class="small">${esc([c.distrito,c.provincia].filter(Boolean).join(', '))}</span></td>
   <td class="mono">${esc(c.telefono||'')}</td><td class="wrap small">${esc(c.email||'')}</td>
   <td>${c.activo?'<span class="pill ok">Activo</span>':'<span class="pill b">Inactivo</span>'}</td>
   <td class="act"><button class="btn sm" data-act="v-ver-cli" data-id="${c.id}">Ver ficha</button><button class="btn sm" data-act="v-edit-cli" data-id="${c.id}">Editar</button></td></tr>`).join('');
  const pager=pages>1?`<div class="vb-pager"><button class="btn sm" data-act="v-page" data-id="${V.page-1}" ${V.page<=1?'disabled':''}>Anterior</button><span class="hint">Página ${V.page} de ${pages}</span><button class="btn sm" data-act="v-page" data-id="${V.page+1}" ${V.page>=pages?'disabled':''}>Siguiente</button></div>`:'';
  return pend+bar+(rows?`<div class="scroll"><table><thead><tr><th>Documento</th><th>Cliente</th><th>Teléfono</th><th>Email</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty"><b>Sin resultados</b><span>Cambia la búsqueda o el filtro.</span></div>')+pager;
}

/* campos obligatorios que le faltan a un cliente (para el importador) */
function missing(c){
  const m=[],ty=validDoc(c.num_doc);
  if(!ty)m.push('documento válido');if(!T(c.nombres))m.push(ty==='RUC'?'razón social':'nombres');if(!T(c.direccion))m.push('dirección');
  if(!T(c.departamento))m.push('departamento');if(!T(c.provincia))m.push('provincia');if(!T(c.distrito))m.push('distrito');
  if(!RX_TEL.test(String(c.telefono||'')))m.push('teléfono');if(!RX_MAIL.test(String(c.email||'')))m.push('email');
  if(ty==='DNI'&&c.tiene_conyuge==null)m.push('si tiene cónyuge');
  return m;
}

function openCli(id,pre){
  const c=id?cliBy(id):{activo:true,tiene_conyuge:null,...(pre||{})};if(!c)return;
  const ty=validDoc(c.num_doc)||'',dep=c.departamento||'',prov=c.provincia||'';
  const yn=v=>`<option value="">Elige</option><option value="si" ${v===true?'selected':''}>Sí</option><option value="no" ${v===false?'selected':''}>No</option>`;
  const body=
   fld('v-doc',req('Número de documento (DNI o RUC)'),`<input id="v-doc" inputmode="numeric" maxlength="11" value="${esc(c.num_doc||'')}" autocomplete="off" ${id?'readonly':''}>`,`<span id="h-v-doc">${ty?'Tipo de documento: <b>'+ty+'</b>':'DNI de 8 dígitos o RUC de 11.'}</span>${id?' El documento no se cambia: es el código del cliente.':''}`)+
   fld('v-nom',`<span id="l-v-nom">${req(ty==='RUC'?'Razón social':'Apellidos y nombres')}</span>`,`<input id="v-nom" value="${esc(c.nombres||'')}" autocomplete="off" style="text-transform:uppercase">`,'Como figura en su DNI o en SUNAT. Sale así en la boleta.',true)+
   fld('v-dir',req('Dirección'),`<input id="v-dir" value="${esc(c.direccion||'')}" autocomplete="off">`,'Calle, número o referencia, como saldrá en la boleta.',true)+
   fld('v-dep',req('Departamento'),`<select id="v-dep">${ubOpts(Object.keys(UBIGEO),dep,'Selecciona departamento')}</select>`)+
   fld('v-prov',req('Provincia'),`<select id="v-prov" ${dep?'':'disabled'}>${ubOpts(ubProvs(dep),prov,'Selecciona provincia')}</select>`)+
   fld('v-dist',req('Distrito'),`<select id="v-dist" ${prov?'':'disabled'}>${ubOpts(ubDists(dep,prov),c.distrito||'','Selecciona distrito')}</select>`)+
   fld('v-tel',req('Teléfono'),`<input id="v-tel" type="tel" inputmode="numeric" maxlength="9" value="${esc(c.telefono||'')}" autocomplete="off">`,'Solo números, de 7 a 9 dígitos.')+
   fld('v-mail',req('Email'),`<input id="v-mail" type="email" inputmode="email" value="${esc(c.email||'')}" autocomplete="off">`,'Se usa para enviarle sus boletas.',true)+
   `<div id="v-cony-box" style="display:contents">`+
   fld('v-cony',req('¿Tiene cónyuge?'),`<select id="v-cony">${yn(c.tiene_conyuge)}</select>`,'Si tiene, su nombre y DNI salen en el comentario de la boleta.')+
   `<div id="v-cony-det" style="display:contents">`+
   fld('v-cnom',req('Apellidos y nombres del cónyuge'),`<input id="v-cnom" value="${esc(c.conyuge_nombre||'')}" autocomplete="off" style="text-transform:uppercase">`)+
   fld('v-cdni',req('DNI del cónyuge'),`<input id="v-cdni" inputmode="numeric" maxlength="8" value="${esc(c.conyuge_dni||'')}" autocomplete="off">`)+
   `</div></div>`+
   (id?fld('v-act',req('Estado'),`<select id="v-act"><option value="1" ${c.activo?'selected':''}>Activo</option><option value="0" ${!c.activo?'selected':''}>Inactivo</option></select>`,'Un cliente inactivo no aparece al emitir boletas, pero conserva su historial.'):'');
  const del=id&&isAdmin()?`<button type="button" class="btn danger" data-act="v-del-cli" data-id="${id}">Eliminar</button>`:'';
  openModal(id?'Editar cliente':'Nuevo cliente',`<p class="hint full" style="grid-column:1/-1;margin:0">Todos los campos marcados con <span class="req" style="color:var(--bad)">*</span> son obligatorios.</p>`+body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`,del);
  const f=$('#mf');f.dataset.kind='vc';f.dataset.id=id||'';f.dataset.pend=pre&&pre._pend!=null?pre._pend:'';
  cliSync();
}
/* ajusta el formulario según el tipo de documento y el cónyuge */
function cliSync(){
  const d=gv('v-doc'),ty=validDoc(d),h=$('#h-v-doc'),f=$('#mf');
  if(h&&!f.dataset.id){
    const ex=cliDoc(d);
    h.innerHTML=ex?'<span style="color:var(--bad)">Ya existe: '+esc(ex.nombres)+'</span>':ty?'Tipo de documento: <b>'+ty+'</b>':(d.length?'Debe tener 8 dígitos (DNI) o 11 dígitos (RUC válido).':'DNI de 8 dígitos o RUC de 11.');
    const kn=ty&&kdxName(d);if(kn&&!gv('v-nom')){$('#v-nom').value=kn;h.innerHTML+=' · Nombre tomado del Kardex, revísalo.'}
  }
  const l=$('#l-v-nom');if(l)l.innerHTML=req(ty==='RUC'?'Razón social':'Apellidos y nombres');
  const box=$('#v-cony-box');if(box)box.style.display=ty==='RUC'?'none':'contents';
  const det=$('#v-cony-det');if(det)det.style.display=(ty!=='RUC'&&gv('v-cony')==='si')?'contents':'none';
}
function cliCascade(id){
  const dep=gv('v-dep');
  if(id==='v-dep'){$('#v-prov').innerHTML=ubOpts(ubProvs(dep),'','Selecciona provincia');$('#v-dist').innerHTML=ubOpts([],'','Selecciona distrito')}
  else if(id==='v-prov')$('#v-dist').innerHTML=ubOpts(ubDists(dep,gv('v-prov')),'','Selecciona distrito');
  $('#v-prov').disabled=!dep;$('#v-dist').disabled=!gv('v-prov');
}
async function saveCli(){
  clearErrs();let ok=true;const f=$('#mf'),id=f.dataset.id;
  const doc=gv('v-doc').replace(/\D/g,''),ty=validDoc(doc);
  if(!doc){setErr('v-doc','Escribe el DNI o RUC del cliente.');ok=false}
  else if(!ty){setErr('v-doc','Escribe un DNI de 8 dígitos o un RUC de 11 dígitos válido.');ok=false}
  else if(!id&&cliDoc(doc)){setErr('v-doc','Ya existe un cliente con ese documento.');ok=false}
  const nom=U(gv('v-nom'));if(nom.length<3){setErr('v-nom',ty==='RUC'?'Escribe la razón social.':'Escribe los apellidos y nombres.');ok=false}
  const dir=T(gv('v-dir'));if(dir.length<3){setErr('v-dir','Escribe la dirección.');ok=false}
  if(!gv('v-dep')){setErr('v-dep','Elige el departamento.');ok=false}
  if(!gv('v-prov')){setErr('v-prov','Elige la provincia.');ok=false}
  if(!gv('v-dist')){setErr('v-dist','Elige el distrito.');ok=false}
  const tel=gv('v-tel').replace(/\D/g,'');if(!RX_TEL.test(tel)){setErr('v-tel','Escribe un teléfono de 7 a 9 dígitos.');ok=false}
  const mail=gv('v-mail').toLowerCase();if(!mail){setErr('v-mail','Escribe el email.');ok=false}else if(!RX_MAIL.test(mail)){setErr('v-mail','Escribe un email válido (ejemplo: nombre@gmail.com).');ok=false}
  let cony=false,cnom='',cdni='';
  if(ty!=='RUC'){
    const cv=gv('v-cony');if(!cv){setErr('v-cony','Indica si tiene cónyuge.');ok=false}
    cony=cv==='si';
    if(cony){cnom=U(gv('v-cnom'));cdni=gv('v-cdni').replace(/\D/g,'');
      if(cnom.length<3){setErr('v-cnom','Escribe los apellidos y nombres del cónyuge.');ok=false}
      if(!/^\d{8}$/.test(cdni)){setErr('v-cdni','Escribe un DNI de 8 dígitos.');ok=false}else if(cdni===doc){setErr('v-cdni','El DNI del cónyuge no puede ser el mismo del cliente.');ok=false}}
  }
  if(!ok){const e=f.querySelector('.err:not(:empty)');if(e)e.scrollIntoView({block:'center',behavior:'smooth'});return}
  const data={tipo_doc:ty,num_doc:doc,nombres:nom,direccion:dir,departamento:gv('v-dep'),provincia:gv('v-prov'),distrito:gv('v-dist'),telefono:tel,email:mail,
    tiene_conyuge:ty==='RUC'?false:cony,conyuge_nombre:cony?cnom:null,conyuge_dni:cony?cdni:null,activo:id?gv('v-act')==='1':true};
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const r=id?await sb.from('vb_clientes').update(data).eq('id',id).select().single():await sb.from('vb_clientes').insert(data).select().single();
  if(r.error){btn.disabled=false;btn.textContent='Guardar';const m=dbErr(r.error);if(r.error.code==='23505')setErr('v-doc',m);toast(m);return}
  const k=V.cli.findIndex(x=>x.id===r.data.id);if(k>=0)V.cli[k]=r.data;else V.cli.push(r.data);
  if(f.dataset.pend!==''){V.pend.splice(Number(f.dataset.pend),1);lsSet('vb_imp_pend',V.pend)}
  closeModal();toast(id?'Cliente actualizado':'Cliente agregado');render();
}
async function delCli(id){
  const r=await sb.from('vb_clientes').delete().eq('id',id);
  if(r.error){toast(r.error.code==='23503'?'No se puede eliminar: el cliente ya tiene boletas o lotes. Márcalo como Inactivo.':dbErr(r.error));return}
  V.cli=V.cli.filter(x=>x.id!==id);closeModal();toast('Cliente eliminado');render();
}
function verCli(id){
  const c=cliBy(id);if(!c)return;
  const r=[['Documento',esc(c.tipo_doc+' '+c.num_doc)],[c.tipo_doc==='RUC'?'Razón social':'Apellidos y nombres','<b>'+esc(c.nombres)+'</b>'],['Dirección',esc(c.direccion)],
   ['Distrito, provincia y departamento',esc([c.distrito,c.provincia,c.departamento].join(', '))],['Teléfono',esc(c.telefono)],['Email',esc(c.email)]];
  if(c.tipo_doc==='DNI')r.push(['Cónyuge',c.tiene_conyuge?esc(c.conyuge_nombre+' · DNI '+c.conyuge_dni):'No tiene']);
  r.push(['Estado',c.activo?'<span class="pill ok">Activo</span>':'<span class="pill b">Inactivo</span>'],
   ['Lotes',(()=>{const l=V.lot.filter(x=>x.cliente_id===id);return l.length?l.map(x=>`<div class="small">${esc(projName(x.proyecto_id))} · ${esc(loteTxt(x))} · ${estPill(x.estado)} · ${money2(x.precio)}</div>`).join(''):'<span class="small">Sin lotes asignados.</span>'})()],['Boletas','<span class="small">Se muestran cuando se emitan boletas.</span>']);
  openModal('Ficha del cliente',`<dl class="dl">${r.map(([l,v])=>`<dt>${l}</dt><dd>${dv(v)}</dd>`).join('')}</dl>`,`<button type="button" class="btn" data-act="close">Cerrar</button><button type="button" class="btn primary" data-act="v-edit-cli" data-id="${id}">Editar</button>`);
}

/* ---------- Pieza 2: proyectos y lotes (datos de venta) ----------
   Los proyectos y su lista de lotes vienen de "Proyectos y lotes" de Control.
   Aquí solo se agregan: código, local y descripción para la boleta (vb_proyectos)
   y área, precio, estado y cliente de cada lote (vb_lotes). */
const money2=n=>'S/ '+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const projName=pid=>{const p=S.proyectos.find(x=>x.id===pid);return p?p.nombre:'(proyecto eliminado)'};
const vpOf=pid=>V.proy.find(x=>x.proyecto_id===pid);
const loteTxt=x=>(x.manzana?zLbl(x.zona_tipo||'Manzana',x.manzana)+' · ':'')+'Lote '+x.numero;
const estPill=e=>`<span class="pill ${e==='Vendido'?'ok':e==='Separado'?'m':'i'}">${esc(e)}</span>`;
/* lotes de un proyecto: lista de Control + datos de venta + escritura */
function lotesDe(pid){
  const p=S.proyectos.find(x=>x.id===pid);if(!p)return [];
  const esc_=new Set();(S.escrituras||[]).filter(e=>e.proyectoId===pid).forEach(e=>parseLotes(e.lotes).forEach(l=>esc_.add(lkey(zonaTipo(e),e.mz,l))));
  return ldet(p).map(d=>{const k=lkey(d.t,d.z,d.l),v=V.lot.find(x=>x.proyecto_id===pid&&x.lote_key===k)||null;
    return {k,t:d.t,z:d.z,l:d.l,v,escritura:esc_.has(k)}}).sort((a,b)=>cmpTxt(a.z,b.z)||cmpTxt(a.l,b.l));
}
function vProyectos(){
  if(!S.ready.proyectos)return '<div class="empty"><b>Cargando proyectos…</b></div>';
  if(!S.proyectos.length)return `<div class="empty"><b>Aún no hay proyectos en Control</b><span>Los proyectos y su lista de lotes se registran una sola vez en «Proyectos y lotes». Aquí se completan los datos de venta.</span><button class="btn primary" data-act="v-go-proy">Ir a Proyectos y lotes</button></div>`;
  const ps=S.proyectos.slice().sort((a,b)=>cmpTxt(a.nombre,b.nombre));
  if(!V.pid||!ps.some(p=>p.id===V.pid))V.pid=(ps.find(p=>ldet(p).length)||ps[0]).id;
  const rows=ps.map(p=>{const vp=vpOf(p.id),L=lotesDe(p.id),c={Disponible:0,Separado:0,Vendido:0};let sin=0;L.forEach(x=>x.v?c[x.v.estado]++:sin++);
    return `<tr><td class="wrap"><b>${esc(p.nombre)}</b>${vp?`<span class="small">${esc(vp.descripcion)}</span>`:''}</td><td class="mono">${vp?esc(vp.codigo):''}</td><td>${vp?esc(vp.local):''}</td>
     <td class="n">${L.length}</td><td class="n">${c.Disponible}</td><td class="n">${c.Separado}</td><td class="n">${c.Vendido}</td><td class="n">${sin?`<span class="pill m">${sin}</span>`:'0'}</td>
     <td>${!vp?'<span class="pill m">Falta configurar</span>':vp.activo?'<span class="pill ok">Activo</span>':'<span class="pill b">Inactivo</span>'}</td>
     <td class="act"><button class="btn sm" data-act="v-cfg-proy" data-id="${p.id}">${vp?'Editar':'Configurar'}</button><button class="btn sm" data-act="v-sel-proy" data-id="${p.id}">Ver lotes</button></td></tr>`}).join('');
  const tbl=`<div class="card"><h2>Proyectos</h2><p class="hint" style="margin:0 0 8px">El código, el local y la descripción salen en la boleta. Para emitir boletas, el proyecto debe estar configurado y activo.</p><div class="scroll"><table><thead><tr><th>Proyecto</th><th>Código</th><th>Local</th><th class="n">Lotes</th><th class="n">Disponibles</th><th class="n">Separados</th><th class="n">Vendidos</th><th class="n">Sin datos</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  return tbl+vLotes(V.pid);
}
function vLotes(pid){
  const p=S.proyectos.find(x=>x.id===pid);if(!p)return '';
  const L=lotesDe(pid);
  const popts=S.proyectos.slice().sort((a,b)=>cmpTxt(a.nombre,b.nombre)).map(x=>`<option value="${x.id}" ${x.id===pid?'selected':''}>${esc(x.nombre)}</option>`).join('');
  const head=`<div class="toolbar"><div class="grp"><select class="cell-in" style="width:auto;max-width:100%;text-align:left" data-act-in="vpid" aria-label="Proyecto">${popts}</select>
    <select class="cell-in" style="width:auto;text-align:left" data-act-in="vfest" aria-label="Estado del lote"><option value="">Todos los estados</option>${[...ESTADOS,'Sin datos'].map(e=>`<option ${V.fest===e?'selected':''}>${e}</option>`).join('')}</select></div>
    <div class="grp">${L.some(x=>!x.v)?`<button class="btn" data-act="v-lot-bulk" data-id="${pid}">Completar lotes sin datos</button>`:''}</div></div>`;
  if(!L.length)return `<div class="card"><h2>Lotes · ${esc(p.nombre)}</h2><div class="empty"><b>Este proyecto aún no tiene su lista de lotes</b><span>Regístrala en «Proyectos y lotes» (botón «Registrar lotes» del proyecto).</span><button class="btn primary" data-act="v-go-proy">Ir a Proyectos y lotes</button></div></div>`;
  const list=L.filter(x=>!V.fest||(V.fest==='Sin datos'?!x.v:x.v&&x.v.estado===V.fest));
  const rows=list.map(x=>{const v=x.v,cl=v&&v.cliente_id&&cliBy(v.cliente_id);
    const warn=x.escritura&&(!v||v.estado!=='Vendido')?' <span class="pill a" title="Este lote tiene escritura registrada en Control">Con escritura</span>':x.escritura?' <span class="pill b">Con escritura</span>':'';
    return `<tr><td class="wrap"><b>${esc(zLbl(x.t,x.z)==='Sin manzana ni etapa'?'':zLbl(x.t,x.z)+' · ')}Lote ${esc(x.l)}</b>${warn}</td><td class="n">${v?esc(Number(v.area).toLocaleString('en-US',{maximumFractionDigits:2}))+' m²':''}</td><td class="n">${v?money2(v.precio):''}</td>
     <td>${v?estPill(v.estado):'<span class="pill m">Sin datos</span>'}</td><td class="wrap">${cl?esc(cl.nombres)+'<span class="small mono">'+esc(cl.num_doc)+'</span>':''}</td>
     <td class="act"><button class="btn sm" data-act="v-edit-lot" data-id="${esc(x.k)}">${v?'Editar':'Completar'}</button></td></tr>`}).join('');
  return `<div class="card"><h2>Lotes · ${esc(p.nombre)}</h2>${head}${rows?`<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Lote</th><th class="n">Área</th><th class="n">Precio total</th><th>Estado</th><th>Cliente</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="hint">No hay lotes con ese estado.</p>'}</div>`;
}
function openProy(pid){
  const p=S.proyectos.find(x=>x.id===pid);if(!p)return;const vp=vpOf(pid)||{activo:true,descripcion:'VENTA DE LOTE DEL PROYECTO '+U(p.nombre)};
  const lo=`<option value="">Elige el local</option>`+LOCALES.map(l=>`<option ${vp.local===l?'selected':''}>${l}</option>`).join('')+(vp.local&&!LOCALES.includes(vp.local)?`<option selected>${esc(vp.local)}</option>`:'');
  const body=`<div class="fld full"><label>Proyecto (viene de Proyectos y lotes)</label><div><b>${esc(p.nombre)}</b></div></div>`+
   fld('vp-cod',req('Código del producto'),`<input id="vp-cod" maxlength="10" value="${esc(vp.codigo||'')}" autocomplete="off" style="text-transform:uppercase">`,'Como en Defontana, por ejemplo LTY001. Sale en la columna Código de la boleta.')+
   fld('vp-loc',req('Local'),`<select id="vp-loc">${lo}</select>`)+
   fld('vp-des',req('Descripción en la boleta'),`<input id="vp-des" maxlength="120" value="${esc(vp.descripcion||'')}" autocomplete="off" style="text-transform:uppercase">`,'Sale en el detalle de la boleta.',true)+
   fld('vp-act',req('Estado'),`<select id="vp-act"><option value="1" ${vp.activo?'selected':''}>Activo</option><option value="0" ${!vp.activo?'selected':''}>Inactivo</option></select>`,'Solo los proyectos activos aparecen al emitir boletas.');
  openModal(vpOf(pid)?'Editar datos de venta':'Configurar proyecto para la venta',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`);
  const f=$('#mf');f.dataset.kind='vp';f.dataset.id=pid;
}
async function saveProy(){
  clearErrs();let ok=true;const f=$('#mf'),pid=f.dataset.id;
  const cod=U(gv('vp-cod')),loc=gv('vp-loc'),des=U(gv('vp-des'));
  if(!cod){setErr('vp-cod','Escribe el código del producto.');ok=false}else if(!/^[A-Z0-9]{3,10}$/.test(cod)){setErr('vp-cod','Usa de 3 a 10 letras o números, sin espacios (ejemplo: LTY001).');ok=false}
  else if(V.proy.some(x=>x.proyecto_id!==pid&&x.codigo===cod)){setErr('vp-cod','Ese código ya lo usa otro proyecto.');ok=false}
  if(!loc){setErr('vp-loc','Elige el local.');ok=false}
  if(des.length<10){setErr('vp-des','Escribe la descripción que saldrá en la boleta.');ok=false}
  if(!ok)return;
  const data={proyecto_id:pid,codigo:cod,local:loc,descripcion:des,activo:gv('vp-act')==='1'};
  const r=await busy(f,()=>sb.from('vb_proyectos').upsert(data).select().single());if(!r)return;
  const k=V.proy.findIndex(x=>x.proyecto_id===pid);if(k>=0)V.proy[k]=r;else V.proy.push(r);
  V.pid=pid;closeModal();toast('Proyecto guardado');render();
}
/* guarda con el botón bloqueado; devuelve los datos o null */
async function busy(f,fn){
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const r=await fn();
  if(r.error){btn.disabled=false;btn.textContent='Guardar';const m=r.error.code==='23505'?'Ya existe un registro con esos datos.':dbErr(r.error);toast(m);return null}
  return r.data;
}
const cliOpt=c=>c.num_doc+' · '+c.nombres;
function openLot(k){
  const pid=V.pid,x=lotesDe(pid).find(y=>y.k===k);if(!x)return;
  const v=x.v||{estado:'Disponible'},cl=v.cliente_id&&cliBy(v.cliente_id);
  const dl=V.cli.filter(c=>c.activo||c.id===v.cliente_id).sort((a,b)=>cmpTxt(a.nombres,b.nombres)).map(c=>`<option value="${esc(cliOpt(c))}">`).join('');
  const body=`<div class="fld full"><label>Lote (viene de Proyectos y lotes)</label><div><b>${esc(projName(pid))} · ${esc(zLbl(x.t,x.z)==='Sin manzana ni etapa'?'':zLbl(x.t,x.z)+' · ')}Lote ${esc(x.l)}</b>${x.escritura?' <span class="pill b">Con escritura</span>':''}</div></div>`+
   fld('vl-area',req('Área (m²)'),`<input id="vl-area" type="number" min="0" step="0.01" inputmode="decimal" value="${v.area==null?'':esc(v.area)}">`)+
   fld('vl-precio',req('Precio total (S/)'),`<input id="vl-precio" type="number" min="0" step="0.01" inputmode="decimal" value="${v.precio==null?'':esc(v.precio)}">`,'Precio de venta del lote. Con él se calcula el saldo en Cobranza.')+
   fld('vl-est',req('Estado'),`<select id="vl-est">${ESTADOS.map(e=>`<option ${v.estado===e?'selected':''}>${e}</option>`).join('')}</select>`,'Al asignar un cliente pasa a Separado. Pasará a Vendido solo cuando el saldo llegue a cero.')+
   `<div id="vl-cli-box" style="display:contents">`+fld('vl-cli',req('Cliente'),`<input id="vl-cli" list="vl-dl" value="${cl?esc(cliOpt(cl)):''}" placeholder="Escribe DNI o nombre" autocomplete="off"><datalist id="vl-dl">${dl}</datalist>`,'Elige un cliente registrado. Si no existe, créalo antes en la pestaña Clientes.',true)+`</div>`;
  openModal(x.v?'Editar lote':'Completar datos del lote',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`);
  const f=$('#mf');f.dataset.kind='vl';f.dataset.id=k;lotSync();
}
function lotSync(){const b=$('#vl-cli-box');if(b)b.style.display=gv('vl-est')==='Disponible'?'none':'contents'}
const cliFromTxt=t=>{const d=String(t||'').split('·')[0].replace(/\D/g,'');return d?cliDoc(d):null};
async function saveLot(){
  clearErrs();let ok=true;const f=$('#mf'),k=f.dataset.id,pid=V.pid,x=lotesDe(pid).find(y=>y.k===k);if(!x)return;
  const area=num(gv('vl-area')),precio=num(gv('vl-precio'));let est=gv('vl-est');
  if(!(area>0)){setErr('vl-area','Escribe un área mayor que 0.');ok=false}
  if(!(precio>0)){setErr('vl-precio','Escribe un precio mayor que 0.');ok=false}else if(Math.round(precio*100)!==precio*100){setErr('vl-precio','Usa como máximo dos decimales.');ok=false}
  let cid=null;
  if(est!=='Disponible'){const c=cliFromTxt(gv('vl-cli'));if(!gv('vl-cli')){setErr('vl-cli','Elige el cliente del lote.');ok=false}else if(!c){setErr('vl-cli','Elige un cliente de la lista.');ok=false}else cid=c.id}
  if(!ok)return;
  const data={proyecto_id:pid,lote_key:k,zona_tipo:x.z?(x.t||'Manzana'):null,manzana:x.z||null,numero:String(x.l),area,precio,estado:est,cliente_id:cid};
  const r=await busy(f,()=>x.v?sb.from('vb_lotes').update(data).eq('id',x.v.id).select().single():sb.from('vb_lotes').insert(data).select().single());if(!r)return;
  const i=V.lot.findIndex(y=>y.id===r.id);if(i>=0)V.lot[i]=r;else V.lot.push(r);
  closeModal();toast('Lote guardado');render();
}
/* completar de una vez área y precio de los lotes sin datos (por manzana o todos) */
function openBulk(pid){
  const L=lotesDe(pid).filter(x=>!x.v);if(!L.length)return;
  const zs=[...new Set(L.map(x=>x.z?x.t+'|'+x.z:''))];
  const zo=`<option value="*">Todos los lotes sin datos (${L.length})</option>`+zs.map(z=>{const [t,zz]=z.split('|');const n=L.filter(x=>(x.z?x.t+'|'+x.z:'')===z).length;return `<option value="${esc(z)}">${esc(z?zLbl(t,zz):'Sin manzana ni etapa')} (${n})</option>`}).join('');
  const body=fld('vb-z',req('Lotes'),`<select id="vb-z">${zo}</select>`,'Solo se completan los lotes que aún no tienen datos. Después puedes corregir cada uno.',true)+
   fld('vb-area',req('Área de cada lote (m²)'),`<input id="vb-area" type="number" min="0" step="0.01" inputmode="decimal">`)+
   fld('vb-precio',req('Precio total de cada lote (S/)'),`<input id="vb-precio" type="number" min="0" step="0.01" inputmode="decimal">`);
  openModal('Completar lotes sin datos',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`);
  const f=$('#mf');f.dataset.kind='vb';f.dataset.id=pid;
}
async function saveBulk(){
  clearErrs();let ok=true;const f=$('#mf'),pid=f.dataset.id,z=gv('vb-z'),area=num(gv('vb-area')),precio=num(gv('vb-precio'));
  if(!(area>0)){setErr('vb-area','Escribe un área mayor que 0.');ok=false}
  if(!(precio>0)){setErr('vb-precio','Escribe un precio mayor que 0.');ok=false}
  if(!ok)return;
  const L=lotesDe(pid).filter(x=>!x.v&&(z==='*'||(x.z?x.t+'|'+x.z:'')===z));
  const rows=L.map(x=>({proyecto_id:pid,lote_key:x.k,zona_tipo:x.z?(x.t||'Manzana'):null,manzana:x.z||null,numero:String(x.l),area,precio,estado:'Disponible',cliente_id:null}));
  const r=await busy(f,()=>sb.from('vb_lotes').insert(rows).select());if(!r)return;
  V.lot.push(...r);closeModal();toast(r.length+' lotes completados');render();
}
async function expLot(){
  const head={font:{b:true,c:'FFFFFF'},fill:'1F4E78',al:{h:'center',v:'center',w:true}},title={font:{sz:12,b:true,c:'FFFFFF'},fill:'17365D',al:{h:'center',v:'center'}},cell={al:{v:'center',w:true}};
  const H=['Código','Proyecto','Local','Manzana o etapa','Lote','Área (m²)','Precio total','Estado','DNI/RUC cliente','Cliente','Escritura'];
  const sh=newSheet('LOTES',{cols:[10,28,16,18,8,11,14,12,15,36,11],freeze:{r:3,c:0}});
  put(sh,1,1,'LOTES POR PROYECTO · '+fdate(hoy()),title);merge(sh,1,1,1,H.length,title);sh.heights[1]=22;H.forEach((h,i)=>put(sh,3,i+1,h,head));
  let r=4;S.proyectos.slice().sort((a,b)=>cmpTxt(a.nombre,b.nombre)).forEach(p=>{const vp=vpOf(p.id);lotesDe(p.id).forEach(x=>{const v=x.v,c=v&&v.cliente_id&&cliBy(v.cliente_id);
    [vp?vp.codigo:'',p.nombre,vp?vp.local:'',x.z?zLbl(x.t,x.z):'',x.l,v?{v:Number(v.area),s:{nf:'#,##0.00'}}:'',v?{v:Number(v.precio),s:{nf:'"S/ "#,##0.00'}}:'',v?v.estado:'Sin datos',c?{v:c.num_doc,s:{nf:'@'}}:'',c?c.nombres:'',x.escritura?'Sí':'No'].forEach((val,j)=>put(sh,r,j+1,val,cell));r++})});
  await saveBook([sh],'Lotes_'+hoy()+'.xlsx');
}

/* ---------- exportar clientes a Excel ---------- */
async function expCli(){
  const head={font:{b:true,c:'FFFFFF'},fill:'1F4E78',al:{h:'center',v:'center',w:true}},title={font:{sz:12,b:true,c:'FFFFFF'},fill:'17365D',al:{h:'center',v:'center'}},cell={al:{v:'center',w:true}};
  const H=['Tipo doc.','N.° documento','Apellidos y nombres / Razón social','Dirección','Distrito','Provincia','Departamento','Teléfono','Email','Cónyuge','DNI cónyuge','Estado'];
  const sh=newSheet('CLIENTES',{cols:[10,14,38,36,18,18,18,13,30,32,13,11],freeze:{r:3,c:0}});
  put(sh,1,1,'LISTADO DE CLIENTES · '+fdate(hoy()),title);merge(sh,1,1,1,H.length,title);sh.heights[1]=22;
  H.forEach((h,i)=>put(sh,3,i+1,h,head));
  V.cli.slice().sort((a,b)=>cmpTxt(a.nombres,b.nombres)).forEach((c,i)=>{const r=4+i;
    [c.tipo_doc,{v:c.num_doc,s:{nf:'@'}},c.nombres,c.direccion,c.distrito,c.provincia,c.departamento,{v:c.telefono,s:{nf:'@'}},c.email,c.conyuge_nombre||'',{v:c.conyuge_dni||'',s:{nf:'@'}},c.activo?'Activo':'Inactivo']
     .forEach((v,j)=>put(sh,r,j+1,v,cell))});
  await saveBook([sh],'Clientes_'+hoy()+'.xlsx');
}

/* ---------- importar el Excel de clientes de Defontana ---------- */
function pickFile(){
  const i=document.createElement('input');i.type='file';i.accept='.xlsx,.csv';
  i.onchange=()=>{const f=i.files&&i.files[0];if(f)readFile(f)};i.click();
}
async function readFile(f){
  try{
    let rows;
    if(/\.csv$/i.test(f.name))rows=parseCsv(await f.text());
    else if(/\.xlsx$/i.test(f.name))rows=await parseXlsx(await f.arrayBuffer());
    else{toast('Usa un archivo .xlsx o .csv. Si es .xls, ábrelo en Excel y guárdalo como .xlsx.');return}
    impPreview(mapRows(rows));
  }catch(e){toast('No se pudo leer el archivo. Si es .xls, guárdalo como .xlsx e inténtalo de nuevo.')}
}
function parseCsv(t){
  const sep=(t.split('\n')[0].match(/;/g)||[]).length>(t.split('\n')[0].match(/,/g)||[]).length?';':',';
  const out=[];let row=[],cur='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'&&t[i+1]==='"'){cur+='"';i++}else if(ch==='"')q=false;else cur+=ch}
    else if(ch==='"')q=true;else if(ch===sep){row.push(cur);cur=''}else if(ch==='\n'){row.push(cur.replace(/\r$/,''));out.push(row);row=[];cur=''}else cur+=ch}
  if(cur||row.length){row.push(cur);out.push(row)}
  return out;
}
async function parseXlsx(buf){
  const zip=await window.JSZip.loadAsync(buf),P=new DOMParser();
  const ss=[];const sx=zip.file('xl/sharedStrings.xml');
  if(sx){const d=P.parseFromString(await sx.async('string'),'application/xml');[...d.getElementsByTagName('si')].forEach(si=>ss.push([...si.getElementsByTagName('t')].map(t=>t.textContent).join('')))}
  const wb=P.parseFromString(await zip.file('xl/workbook.xml').async('string'),'application/xml');
  const rel=P.parseFromString(await zip.file('xl/_rels/workbook.xml.rels').async('string'),'application/xml');
  const s1=wb.getElementsByTagName('sheet')[0],rid=s1.getAttribute('r:id')||s1.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  let tgt=[...rel.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===rid).getAttribute('Target');
  tgt=tgt.replace(/^\/?xl\//,'').replace(/^\//,'');
  const sd=P.parseFromString(await zip.file('xl/'+tgt).async('string'),'application/xml');
  const col=ref=>{const m=/^([A-Z]+)/.exec(ref);let n=0;for(const ch of m[1])n=n*26+ch.charCodeAt(0)-64;return n-1};
  return [...sd.getElementsByTagName('row')].map(r=>{const a=[];[...r.getElementsByTagName('c')].forEach(c=>{
    const t=c.getAttribute('t'),v=c.getElementsByTagName('v')[0],is=c.getElementsByTagName('is')[0];
    let val=t==='s'?ss[Number(v&&v.textContent)]:t==='inlineStr'?(is?is.textContent:''):(v?v.textContent:'');
    a[col(c.getAttribute('r'))]=val==null?'':String(val)});return a});
}
/* reconoce las columnas por su encabezado */
const nz=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const HMAP=[['num_doc',/^(rut|ruc|dni|rucdni|dniruc|codigo|codigocliente|nrodocumento|numerodocumento|documento|ndocumento|nrodoc|numdoc|identificacion)$/],
 ['nombres',/^(nombre|nombres|razonsocial|cliente|nombrecliente|nombreorazonsocial|razonsocialonombre|apellidosynombres)$/],
 ['direccion',/^(direccion|domicilio|direccionfiscal)$/],['distrito',/^(distrito|comuna)$/],['provincia',/^(provincia|ciudad)$/],['departamento',/^(departamento|region)$/],
 ['telefono',/^(telefono|celular|fono|telefono1|movil)$/],['email',/^(email|correo|mail|correoelectronico|emailcontacto)$/]];
function mapRows(rows){
  let hi=-1,map={};
  for(let i=0;i<Math.min(rows.length,15);i++){const m={};(rows[i]||[]).forEach((h,j)=>{const k=nz(h);const f=HMAP.find(([,rx])=>rx.test(k));if(f&&m[f[0]]==null)m[f[0]]=j});
    if(m.num_doc!=null&&m.nombres!=null){hi=i;map=m;break}}
  if(hi<0)return {err:'No encontré las columnas de documento y nombre. Revisa que el Excel tenga encabezados como "RUT" o "DNI" y "Nombre" o "Razón social".'};
  const ub=(list,v)=>{const n=nz(v);return list.find(x=>nz(x)===n)||''};
  const out=[];
  rows.slice(hi+1).forEach(r=>{if(!r||!r.some(x=>String(x||'').trim()))return;
    const g=k=>map[k]!=null?String(r[map[k]]||'').trim():'';
    const doc=g('num_doc').replace(/\D/g,'');
    const dep=ub(Object.keys(UBIGEO),g('departamento')),prov=dep?ub(Object.keys(UBIGEO[dep]),g('provincia')):'',dist=prov?ub(UBIGEO[dep][prov],g('distrito')):'';
    const c={num_doc:doc,tipo_doc:validDoc(doc),nombres:U(g('nombres')),direccion:T(g('direccion')),departamento:dep,provincia:prov,distrito:dist,telefono:g('telefono').replace(/\D/g,'').slice(-9),email:g('email').toLowerCase(),tiene_conyuge:validDoc(doc)==='RUC'?false:null};
    out.push(c)});
  return {rows:out,cols:Object.keys(map)};
}
function impPreview(res){
  if(res.err){toast(res.err);return}
  const seen=new Set(),ok=[],dup=[],inc=[];
  res.rows.forEach(c=>{if(cliDoc(c.num_doc)||seen.has(c.num_doc)){dup.push(c);return}if(c.num_doc)seen.add(c.num_doc);(missing(c).length?inc:ok).push(c)});
  V.imp={ok,dup,inc};
  const tr=(c,e)=>`<tr><td class="mono">${esc(c.num_doc)}</td><td class="wrap">${esc(c.nombres)}</td><td class="wrap small">${e}</td></tr>`;
  const rows=[...ok.slice(0,30).map(c=>tr(c,'<span class="pill ok">Listo</span>')),...dup.slice(0,30).map(c=>tr(c,'<span class="pill b">Ya existe, se omite</span>')),...inc.slice(0,30).map(c=>tr(c,'<span class="pill m">Falta: '+esc(missing(c).join(', '))+'</span>'))].join('');
  const faltan=['direccion','departamento','provincia','distrito','telefono','email'].filter(k=>!res.cols.includes(k));
  openModal('Importar clientes',`<div class="full" style="grid-column:1/-1">
   <div class="kpis"><div class="kpi"><span class="l">Listos</span><span class="v">${ok.length}</span></div><div class="kpi"><span class="l">Ya existen</span><span class="v">${dup.length}</span></div><div class="kpi"><span class="l">Incompletos</span><span class="v">${inc.length}</span></div></div>
   ${faltan.length?`<p class="note warn" style="margin:10px 0 0">El Excel no trae: ${esc(faltan.join(', '))}. Esos clientes quedan para completar uno por uno.</p>`:''}
   <p class="hint">Se guardan solo los clientes con todos los datos obligatorios. Los incompletos quedan en una lista para completarlos uno por uno antes de usarlos. Para los de DNI falta indicar si tienen cónyuge, porque Defontana no lo guarda.</p>
   <div class="scroll vb-imp"><table data-nofit="1"><thead><tr><th>Documento</th><th>Cliente</th><th>Estado</th></tr></thead><tbody>${rows}</tbody></table></div></div>`,
   `<button type="button" class="btn" data-act="close">Cancelar</button><button type="button" class="btn primary" data-act="v-imp-go" ${ok.length+inc.length?'':'disabled'}>Importar ${ok.length} y dejar ${inc.length} por completar</button>`);
}
async function impGo(b){
  const I=V.imp;if(!I)return;b.disabled=true;b.textContent='Importando…';
  if(I.ok.length){const r=await sb.from('vb_clientes').insert(I.ok.map(c=>({...c,activo:true}))).select();
    if(r.error){b.disabled=false;b.textContent='Reintentar';toast(dbErr(r.error));return}V.cli.push(...(r.data||[]))}
  const have=new Set(V.pend.map(p=>p.num_doc));I.inc.forEach(c=>{if(!c.num_doc||!have.has(c.num_doc))V.pend.push(c)});lsSet('vb_imp_pend',V.pend);
  V.imp=null;closeModal();toast(I.ok.length+' clientes importados'+(I.inc.length?' · '+I.inc.length+' por completar':''));render();
}

/* ---------- eventos (solo los de este módulo: data-act "v-…", formularios "v…") ---------- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-act^="v-"]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id;
  if(a==='v-tab'){V.tab=id;render()}
  else if(a==='v-new-cli')openCli();
  else if(a==='v-edit-cli')openCli(id);
  else if(a==='v-ver-cli')verCli(id);
  else if(a==='v-page'){V.page=Number(id)||1;render()}
  else if(a==='v-exp-cli')expCli();
  else if(a==='v-imp')pickFile();
  else if(a==='v-imp-go')impGo(b);
  else if(a==='v-pend'){const p=V.pend[Number(id)];if(p)openCli(null,{...p,_pend:Number(id)})}
  else if(a==='v-pend-del'){V.pend.splice(Number(id),1);lsSet('vb_imp_pend',V.pend);render()}
  else if(a==='v-del-cli'){b.outerHTML=`<span class="hint" style="align-self:center">¿Eliminar de forma definitiva?</span> <button type="button" class="btn danger" data-act="v-del-yes" data-id="${id}">Sí, eliminar</button>`}
  else if(a==='v-del-yes')delCli(id);
  else if(a==='v-go-proy')C.setRoute('proyectos','proyectos');
  else if(a==='v-cfg-proy')openProy(id);
  else if(a==='v-sel-proy'){V.pid=id;V.fest='';render();setTimeout(()=>{const h=[...document.querySelectorAll('#main .card h2')].pop();if(h)h.scrollIntoView({behavior:'smooth',block:'start'})},0)}
  else if(a==='v-edit-lot')openLot(id);
  else if(a==='v-lot-bulk')openBulk(id);
  else if(a==='v-exp-lot')expLot();
});
document.addEventListener('submit',ev=>{
  const f=ev.target;if(f.id!=='mf'||!/^v/.test(f.dataset.kind||''))return;ev.preventDefault();
  const k=f.dataset.kind;if(k==='vc')saveCli();else if(k==='vp')saveProy();else if(k==='vl')saveLot();else if(k==='vb')saveBulk();
});
document.addEventListener('input',ev=>{
  const t=ev.target,k=t.dataset&&t.dataset.actIn;
  if(k==='vfq'){V.fq=t.value;V.page=1;render();return}
  const f=t.closest&&t.closest('#mf');if(!f||!/^v/.test(f.dataset.kind||''))return;
  if(t.id==='v-doc'){t.value=t.value.replace(/\D/g,'');cliSync()}
  if(t.id==='v-tel'||t.id==='v-cdni')t.value=t.value.replace(/\D/g,'');
  const e=$('#e-'+t.id);if(e&&e.textContent)e.textContent='';
});
document.addEventListener('change',ev=>{
  const t=ev.target,k=t.dataset&&t.dataset.actIn;
  if(k==='vfact'){V.fact=t.value;V.page=1;render();return}
  if(k==='vpid'){V.pid=t.value;V.fest='';render();return}
  if(k==='vfest'){V.fest=t.value;render();return}
  const f=t.closest&&t.closest('#mf');if(!f||!/^v/.test(f.dataset.kind||''))return;
  if(t.id==='vl-est'){lotSync();return}
  if(t.id==='v-dep'||t.id==='v-prov')cliCascade(t.id);
  if(t.id==='v-cony')cliSync();
  const e=$('#e-'+t.id);if(e&&e.textContent)e.textContent='';
});

window.VB={view,count,start};
render();
})();
