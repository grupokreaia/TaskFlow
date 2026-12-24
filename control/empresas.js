/* =====================================================================
   Control administrativo · Empresas
   Registro único de los datos de cada empresa (nombre, RUC, dirección
   fiscal, teléfono, correo). Los demás apartados los leen de aquí con
   window.EMP para no escribirlos dos veces.
   Archivo aparte: se engancha a control/index.html por window.CTL.
   Datos en ctl_docs (colección emp_empresas), con el mismo acceso de Control.
   ===================================================================== */
(function(){
'use strict';
const C=window.CTL;if(!C||!C.Store)return;
const {S,Store,$,esc,fld,prBox,openModal,closeModal,setErr,clearErrs,gv,toast,render,validDoc,cmpTxt,UBIGEO,ubOpts,ubProvs,ubDists}=C;
/* departamento, provincia y distrito: obligatorios; las empresas registradas antes se marcan en rojo */
const ubFalta=e=>!(e.departamento&&e.provincia&&e.distrito);
const ubTag=e=>ubFalta(e)?' <span class="pill c" title="Complétalo con «Editar»">Falta: departamento, provincia y distrito</span>':'';
const COL='emp_empresas';
const E=S.emp={list:[],ready:false,err:''};
const req=l=>l+'<span class="req" aria-hidden="true" style="color:var(--bad);margin-left:2px">*</span>';
const U=s=>String(s||'').trim().replace(/\s+/g,' ').toUpperCase();
const T=s=>String(s||'').trim().replace(/\s+/g,' ');
const RX_MAIL=/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i,RX_TEL=/^\d{7,9}$/;
const isAdmin=()=>!!(S.t&&S.t.who&&S.t.who.admin);
const st=document.createElement('style');
st.textContent='#mf[data-kind="em"] .fld:has(.err:not(:empty)) :is(input,select,textarea){border-color:var(--bad);background:var(--bad-bg)}';
document.head.appendChild(st);

/* ---------- API para los demás apartados ---------- */
const activas=()=>E.list.filter(e=>e.activa!==false).sort((a,b)=>(b.principal?1:0)-(a.principal?1:0)||cmpTxt(a.nombre,b.nombre));
const get=id=>E.list.find(e=>e.id===id)||null;
const porRuc=r=>E.list.find(e=>e.ruc===String(r||'').trim())||null;
const principal=()=>activas().find(e=>e.principal)||activas()[0]||null;
/* <option> para un <select>; sel puede ser el id o el RUC guardado */
function opts(sel,ph){
  const cur=get(sel)||porRuc(sel);
  return `<option value="">${esc(ph||'Elige la empresa')}</option>`+activas().map(e=>`<option value="${e.id}" ${cur&&cur.id===e.id?'selected':''}>${esc(e.nombre)} · RUC ${esc(e.ruc)}</option>`).join('');
}
/* campo «Empresa» para los Ajustes de otros apartados: elegir y el RUC se carga solo */
function field(p,c){
  c=c||{};const cur=get(c.empresaId)||porRuc(c.ruc)||principal();
  if(!activas().length)return `<div class="fld full"><label>${req('Empresa')}</label><div class="note warn" style="margin:0">Aún no hay empresas registradas.${isAdmin()?' <button type="button" class="btn sm" data-act="em-go">Ir a Empresas</button>':' Pide al administrador que la registre en Empresas.'}</div><div class="err" id="e-${p}-empsel"></div><input type="hidden" id="${p}-empsel" value=""></div>`;
  return fld(p+'-empsel',req('Empresa'),`<select id="${p}-empsel" data-emp="1">${opts(cur&&cur.id)}</select>`,'Viene del apartado Empresas.',true)+
   fld(p+'-empruc','RUC (viene de Empresas)',`<input id="${p}-empruc" value="${esc(cur?cur.ruc:'')}" readonly tabindex="-1" style="background:var(--bg2,#f1f3f2);color:var(--ink2)">`);
}
/* lee el campo; si falta marca el error y devuelve null */
function pick(p){
  const e=get(gv(p+'-empsel'));
  if(!e||e.activa===false){setErr(p+'-empsel','Elige la empresa (la registra el administrador en Empresas).');return null}
  return {empresaId:e.id,empresa:e.nombre,ruc:e.ruc};
}
/* al cambiar los datos de una empresa, se actualizan los Ajustes que la usan */
const USAN=[['kdx_config','kardex'],['alq_config','alquileres'],['tar_config','planilla']];
async function propagar(e){
  for(const [coll,id] of USAN){try{
    const r=await C.sb.from('ctl_docs').select('data').eq('collection',coll).eq('id',id).maybeSingle();
    const d=r.data&&r.data.data;if(!d||d.empresaId!==e.id)continue;
    if(d.empresa===e.nombre&&d.ruc===e.ruc)continue;
    await Store.update(coll,id,{...d,empresa:e.nombre,ruc:e.ruc});
  }catch(er){}}
  try{const r=await C.sb.from('ctl_docs').select('id,data').eq('collection','ban_config').limit(500);
    for(const row of r.data||[]){const d=row.data;if(d&&d.empresaId===e.id&&(d.empresa!==e.nombre||d.ruc!==e.ruc))await Store.update('ban_config',row.id,{...d,empresa:e.nombre,ruc:e.ruc})}}catch(er){}
  if(window.EMP.onChange)window.EMP.onChange(e);
}
function count(){return E.ready&&!E.err&&!activas().length?1:0}

/* ---------- vista ---------- */
function view(){
  const head=`<div class="head"><div><h1>Empresas</h1><p>Datos de cada empresa, registrados una sola vez. Tareo, Kardex, Alquileres, Movimientos bancarios y Ventas y boletas los toman de aquí.</p></div>
   <div class="actions"><button class="btn primary" data-act="em-new">Nueva empresa</button></div></div>`;
  if(!E.ready)return head+'<div class="empty"><b>Cargando datos…</b></div>';
  if(E.err)return head+`<div class="note warn">${esc(E.err)}</div>`;
  if(!E.list.length)return head+`<div class="empty"><b>Aún no hay empresas</b><span>Registra la primera. Será la empresa principal y se usará por defecto en los demás apartados.</span><div class="actions" style="justify-content:center"><button class="btn primary" data-act="em-new">Nueva empresa</button></div></div>`;
  const rows=E.list.slice().sort((a,b)=>(b.principal?1:0)-(a.principal?1:0)||cmpTxt(a.nombre,b.nombre)).map(e=>`<tr>
    <td class="wrap"><b>${esc(e.nombre)}</b>${e.principal?' <span class="pill ok">Principal</span>':''}${e.prueba?' <span class="pill m">Prueba</span>':''}</td><td class="mono">${esc(e.ruc)}</td>
    <td class="wrap">${esc(e.direccion)}${e.distrito?`<div class="small">${esc(e.distrito)} · ${esc(e.provincia)} · ${esc(e.departamento)}</div>`:''}${ubTag(e)}</td><td class="mono">${esc(e.telefono)}</td><td>${esc(e.correo)}</td>
    <td>${e.activa===false?'<span class="pill b">Inactiva</span>':'<span class="pill ok">Activa</span>'}</td>
    <td class="act"><button class="btn sm" data-act="em-edit" data-id="${e.id}">Editar</button></td></tr>`).join('');
  return head+`<div class="card"><div class="scroll"><table><thead><tr><th>Nombre o razón social</th><th>RUC</th><th>Dirección fiscal</th><th>Teléfono</th><th>Correo</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

/* ---------- formulario ---------- */
function openEmp(id){
  const e=id?get(id):{activa:true,principal:!E.list.length};if(!e)return;
  const body=
   fld('em-ruc',req('RUC'),`<input id="em-ruc" inputmode="numeric" maxlength="11" value="${esc(e.ruc||'')}" autocomplete="off">`,'11 dígitos, como figura en SUNAT.')+
   fld('em-nom',req('Nombre o razón social'),`<input id="em-nom" value="${esc(e.nombre||'')}" autocomplete="off" style="text-transform:uppercase">`,'Como figura en la ficha RUC. Sale así en boletas y reportes.',true)+
   fld('em-dir',req('Dirección fiscal'),`<input id="em-dir" value="${esc(e.direccion||'')}" autocomplete="off" style="text-transform:uppercase">`,'Domicilio fiscal registrado en SUNAT.',true)+
   (id&&ubFalta(e)?`<p class="full small" style="grid-column:1/-1;margin:0;color:var(--bad)"><span class="pill c">Falta</span> Esta empresa no tiene departamento, provincia ni distrito: complétalos y guarda.</p>`:'')+
   fld('em-dep',req('Departamento'),`<select id="em-dep">${ubOpts(Object.keys(UBIGEO),e.departamento||'','Selecciona departamento')}</select>`)+
   fld('em-prov',req('Provincia'),`<select id="em-prov" ${e.departamento?'':'disabled'}>${ubOpts(ubProvs(e.departamento||''),e.provincia||'','Selecciona provincia')}</select>`)+
   fld('em-dist',req('Distrito'),`<select id="em-dist" ${e.provincia?'':'disabled'}>${ubOpts(ubDists(e.departamento||'',e.provincia||''),e.distrito||'','Selecciona distrito')}</select>`)+
   fld('em-tel',req('Teléfono'),`<input id="em-tel" type="tel" inputmode="numeric" maxlength="9" value="${esc(e.telefono||'')}" autocomplete="off">`,'Solo números, de 7 a 9 dígitos.')+
   fld('em-mail',req('Correo'),`<input id="em-mail" type="email" inputmode="email" value="${esc(e.correo||'')}" autocomplete="off">`)+
   fld('em-pri',req('¿Es la empresa principal?'),`<select id="em-pri"><option value="si" ${e.principal?'selected':''}>Sí</option><option value="no" ${!e.principal?'selected':''}>No</option></select>`,'La principal se propone por defecto en los demás apartados. Solo hay una.')+
   (isAdmin()?prBox('em',e.prueba,e.pruebaVer,'Empresa de prueba','las boletas de sus proyectos no se envían a SUNAT y no entran en totales ni reportes'):'')+
   (id?fld('em-act',req('Estado'),`<select id="em-act"><option value="1" ${e.activa!==false?'selected':''}>Activa</option><option value="0" ${e.activa===false?'selected':''}>Inactiva</option></select>`,'Una empresa inactiva ya no se ofrece en los demás apartados.'):'');
  const del=id&&isAdmin()?`<button type="button" class="btn danger" data-act="em-del" data-id="${id}">Eliminar</button>`:'';
  openModal(id?'Editar empresa':'Nueva empresa',`<p class="hint full" style="grid-column:1/-1;margin:0">Todos los campos son obligatorios.</p>`+body,
   `<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`,del);
  const f=$('#mf');f.dataset.kind='em';f.dataset.id=id||'';
}
async function saveEmp(){
  clearErrs();let ok=true;const f=$('#mf'),id=f.dataset.id;
  const ruc=gv('em-ruc').replace(/\D/g,''),nom=U(gv('em-nom')),dir=U(gv('em-dir')),tel=gv('em-tel').replace(/\D/g,''),mail=T(gv('em-mail')).toLowerCase();
  if(!ruc){setErr('em-ruc','Escribe el RUC.');ok=false}else if(validDoc(ruc)!=='RUC'){setErr('em-ruc','Escribe un RUC válido de 11 dígitos.');ok=false}
  else{const o=porRuc(ruc);if(o&&o.id!==id){setErr('em-ruc','Ya existe una empresa con ese RUC.');ok=false}}
  if(nom.length<3){setErr('em-nom','Escribe el nombre o razón social.');ok=false}
  if(dir.length<5){setErr('em-dir','Escribe la dirección fiscal.');ok=false}
  const dep=gv('em-dep'),prov=gv('em-prov'),dist=gv('em-dist');
  if(!dep){setErr('em-dep','Elige el departamento.');ok=false}
  if(!prov){setErr('em-prov','Elige la provincia.');ok=false}
  if(!dist){setErr('em-dist','Elige el distrito.');ok=false}
  if(!RX_TEL.test(tel)){setErr('em-tel','Escribe un teléfono de 7 a 9 dígitos.');ok=false}
  if(!mail){setErr('em-mail','Escribe el correo.');ok=false}else if(!RX_MAIL.test(mail)){setErr('em-mail','Escribe un correo válido (ejemplo: nombre@gmail.com).');ok=false}
  const act=id?gv('em-act')==='1':true,pri=gv('em-pri')==='si';
  if(pri&&!act){setErr('em-pri','Una empresa inactiva no puede ser la principal.');ok=false}
  if(!pri&&id&&get(id).principal&&activas().filter(e=>e.id!==id).length===0){setErr('em-pri','Debe haber una empresa principal.');ok=false}
  if(!ok){const e=f.querySelector('.err:not(:empty)');if(e)e.scrollIntoView({block:'center',behavior:'smooth'});return}
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const key=id||('emp-'+ruc);
  try{
    if(pri)for(const o of E.list.filter(x=>x.principal&&x.id!==key))await Store.update(COL,o.id,{principal:false});
    await Store.set(COL,key,{ruc,nombre:nom,direccion:dir,departamento:dep,provincia:prov,distrito:dist,telefono:tel,correo:mail,principal:pri||(!E.list.some(x=>x.principal&&x.id!==key)&&act),activa:act,prueba:$('#em-prueba')?$('#em-prueba').checked:!!(id&&get(id).prueba),pruebaVer:$('#em-prueba')?$('#em-prueba').checked&&$('#em-pver').checked:!!(id&&get(id).pruebaVer),actualizado:new Date().toISOString()});
  }catch(e){btn.disabled=false;btn.textContent='Guardar';toast('No se pudo guardar. Intenta de nuevo.');return}
  propagar(get(key));
  closeModal();toast(id?'Empresa actualizada':'Empresa agregada');render();
}
async function delEmp(id){
  const e=get(id);if(!e)return;
  try{await Store.del(COL,id)}catch(er){toast('No se pudo eliminar.');return}
  if(e.principal){const n=activas()[0];if(n)await Store.update(COL,n.id,{principal:true}).catch(()=>{})}
  closeModal();toast('Empresa eliminada');render();
}

/* ---------- eventos ---------- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-act^="em-"]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id;
  if(a==='em-new')openEmp();
  else if(a==='em-edit')openEmp(id);
  else if(a==='em-del'){b.outerHTML=`<span class="hint" style="align-self:center">Los apartados que la usan quedarán sin empresa. ¿Eliminar?</span> <button type="button" class="btn danger" data-act="em-del2" data-id="${id}">Sí, eliminar</button>`}
  else if(a==='em-del2')delEmp(id);
  else if(a==='em-go'){closeModal();C.setRoute('empresas')}
});
document.addEventListener('submit',ev=>{const f=ev.target;if(f.id!=='mf'||f.dataset.kind!=='em')return;ev.preventDefault();saveEmp()});
document.addEventListener('change',ev=>{
  const t=ev.target;if(!t.dataset||!t.dataset.emp)return;
  const e=get(t.value),o=document.getElementById(t.id.replace(/-empsel$/,'-empruc'));if(o)o.value=e?e.ruc:'';
  const er=document.getElementById('e-'+t.id);if(er)er.textContent='';
});
document.addEventListener('change',ev=>{
  const t=ev.target,f=t.closest&&t.closest('#mf');if(!f||f.dataset.kind!=='em'||(t.id!=='em-dep'&&t.id!=='em-prov'))return;
  const dep=gv('em-dep');
  if(t.id==='em-dep'){$('#em-prov').innerHTML=ubOpts(ubProvs(dep),'','Selecciona provincia');$('#em-dist').innerHTML=ubOpts([],'','Selecciona distrito')}
  else $('#em-dist').innerHTML=ubOpts(ubDists(dep,gv('em-prov')),'','Selecciona distrito');
  $('#em-prov').disabled=!dep;$('#em-dist').disabled=!gv('em-prov');
  ['em-dep','em-prov','em-dist'].forEach(i=>{const e=$('#e-'+i);if(e&&e.textContent&&gv(i))e.textContent=''});
});
document.addEventListener('input',ev=>{
  const t=ev.target,f=t.closest&&t.closest('#mf');if(!f||f.dataset.kind!=='em')return;
  if(t.id==='em-ruc'||t.id==='em-tel')t.value=t.value.replace(/\D/g,'');
  const e=$('#e-'+t.id);if(e&&e.textContent)e.textContent='';
});

function start(){Store.watch(COL,l=>{E.list=l;E.ready=true;E.err='';render()},()=>{E.ready=true;E.err='No se pudo leer las empresas. Revisa tu conexión.';render()})}
window.EMP={view,count,start,list:activas,get,porRuc,principal,opts,field,pick};
})();
