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
const {S,sb,$,esc,num,fdate,hoy,cmpTxt,fld,prBox,openModal,closeModal,setErr,clearErrs,gv,toast,render,UBIGEO,ubOpts,ubProvs,ubDists,validDoc,saveBook,newSheet,put,merge,dv,lkey,zLbl,ldet,zonaTipo,parseLotes}=C;

/* ---------- estilos propios (campo con error en rojo) ---------- */
const st=document.createElement('style');
st.textContent=`
#mf[data-kind^="v"] .fld:has(.err:not(:empty)) :is(input,select,textarea){border-color:var(--bad);background:var(--bad-bg)}
#mf[data-kind^="v"] .req{color:var(--bad);margin-left:2px}
.vb-imp td.wrap{white-space:normal}
.vh{display:flex;flex-direction:column}.vh-it{display:grid;grid-template-columns:96px 1fr;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}.vh-when{display:flex;flex-direction:column;font-size:12px;color:var(--ink2)}.vh-when b{color:var(--ink);font-size:13px}
.vh-what{display:flex;flex-direction:column;gap:3px;min-width:0}.vh-det{font-size:13px;color:var(--ink2);overflow-wrap:anywhere}.vh-d{display:flex;flex-wrap:wrap;gap:4px 6px;align-items:baseline}.vh-d span{color:var(--ink2);min-width:120px}.vh-d s{color:var(--bad);opacity:.85}.vh-d b{color:var(--ok)}.vh-mot{font-size:13px;background:var(--surface2);border-radius:8px;padding:4px 8px;align-self:flex-start}
@media(max-width:640px){.vh-it{grid-template-columns:1fr;gap:4px}.vh-when{flex-direction:row;gap:8px}.vh-d span{min-width:0;width:100%}}
.vb-ct tr.vb-g1>td{border-top:2px solid var(--line)}
.vb-cgh{display:flex;justify-content:space-between;align-items:center;gap:6px 12px;flex-wrap:wrap;font-size:13px;color:var(--ink2);margin:0 0 8px}.vb-cgh b{color:var(--ink)}.vb-cgc{display:flex;gap:6px;flex-wrap:wrap}
.vb-cg>tbody>tr>td{vertical-align:middle;border-top:1px solid var(--line)}.vb-cg td.vb-gn{border-right:1px solid var(--line);width:1%;white-space:nowrap}.vb-cg td.vb-gn b{display:block;font-size:20px;line-height:1.1}
.vb-cg .vb-pts{min-width:560px;padding-top:2px;padding-bottom:2px}.vb-ptr{display:grid;grid-template-columns:minmax(150px,1.5fr) minmax(70px,1fr) minmax(70px,1fr) minmax(90px,1.1fr) 56px 40px 78px;gap:10px;align-items:center;padding:6px 0;font-size:13px}
.vb-ptr+.vb-ptr{border-top:1px dashed var(--line)}.vb-ptr .n{text-align:right}.vb-pth{padding:0;font-weight:inherit}.vb-pv{display:flex;align-items:center;gap:8px;min-width:0}.vb-pv i{width:8px;height:8px;border-radius:50%;flex:none}.vb-pv .small{white-space:nowrap}
.vb-cg td .pill+.small{display:block;margin-top:3px}.vb-gbar{display:block;width:96px;height:4px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:4px}.vb-gbar i{display:block;height:4px}.vb-ct tr.vb-pt>td:first-child .small{white-space:nowrap}
.vb-si{white-space:nowrap}
.vb-duen{margin-top:10px;border:1px dashed var(--line);border-radius:10px;padding:10px;background:var(--surface2)}
.vb-drow{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:8px;align-items:center;border-top:1px solid var(--line);padding:6px 0;margin-top:6px}
.vb-drow .small{display:block}
@media (max-width:640px){.vb-drow{grid-template-columns:1fr;gap:2px}}
.vb-imp-k{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:0 0 10px}
.vb-imp-k>div{border:1px solid var(--line);border-radius:10px;padding:8px 10px}.vb-imp-k b{display:block;font-size:1.1rem}
.vb-imp-k .bad b{color:var(--bad)}
.vb-pager{display:flex;gap:8px;align-items:center;justify-content:flex-end;flex-wrap:wrap}
.vc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(310px,1fr));gap:12px;margin-top:12px}
.vc-card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:10px;min-width:0}
.vc-card.venc{border-color:var(--bad)}
.vc-chips{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.vc-chip{font-size:12.5px;padding:3px 9px;border-radius:999px;background:var(--bg);border:1px solid var(--line);white-space:nowrap}
.vc-top{display:flex;gap:10px;align-items:flex-start}
.vc-av{flex:none;width:40px;height:40px;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:700;font-size:14px}
.vc-who{min-width:0;flex:1}.vc-who span.vf{display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:inherit;font-size:11.5px;margin-top:4px;vertical-align:top}.modal .vc-who span.vf{white-space:normal}.vc-who b{display:block;overflow-wrap:anywhere}.vc-who span{display:block;color:var(--muted);font-size:12.5px}
.vc-lots{display:flex;flex-wrap:wrap;gap:6px}
.vc-chip{border:1px solid var(--line);background:var(--surface2);border-radius:999px;padding:3px 10px;font-size:12px;color:var(--ink2);max-width:100%;overflow-wrap:anywhere}
.vc-foot{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-top:1px solid var(--line);padding-top:10px}
.vc-foot .act{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
.vc-tabs{grid-column:1/-1;display:flex;gap:6px;flex-wrap:wrap;border-bottom:1px solid var(--line);padding-bottom:8px}
.vc-tabs .btn[aria-selected="true"]{background:var(--accent);color:var(--accent-ink);border-color:var(--accent)}
.vc-pane{grid-column:1/-1;min-width:0}
.vc-lrow{display:flex;justify-content:space-between;align-items:center;gap:6px 10px;flex-wrap:wrap;padding:6px 0;border-bottom:1px solid var(--line)}
.vc-linfo{display:flex;gap:6px;align-items:center;flex-wrap:wrap;min-width:0}.vc-lbtn{display:flex;gap:6px;flex-wrap:wrap;margin-left:auto}
.vm-checks{display:flex;gap:18px;flex-wrap:wrap}
.vc-ico{display:inline-grid;place-items:center;width:38px;height:28px;border:2px solid var(--info);border-radius:999px;background:transparent;color:var(--info);cursor:pointer;padding:0;vertical-align:middle;flex:none}
.vc-ico:hover{background:var(--info-bg)}.vc-ico svg{width:15px;height:15px}
.vc-lline{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:3px 0}
.vc-lot{border:1px solid var(--line);border-radius:12px;padding:12px;margin-bottom:10px;display:flex;flex-direction:column;gap:8px}
.vc-lot .row{display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.vc-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.vc-nums div{background:var(--surface2);border-radius:10px;padding:8px}.vc-nums span{display:block;font-size:11.5px;color:var(--muted);text-transform:uppercase;letter-spacing:.03em}
.vb-ctw{container-type:inline-size}
.vb-dep{border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:4px 0 10px}
.vb-dep-h{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px}
.vb-dep-g{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px 12px}
.vb-dep-add{display:flex;align-items:center;gap:12px;margin:2px 0 6px}
.vb-dep-add::before,.vb-dep-add::after{content:'';flex:1;border-top:1px dashed var(--line)}
.vb-dep-btn{display:inline-flex;align-items:center;gap:8px;border:1.5px solid var(--accent);color:var(--accent);background:transparent;border-radius:999px;padding:8px 18px;font:inherit;font-weight:600;cursor:pointer}
.vb-dep-btn span{font-size:1.15em}.vb-dep-lim{display:none;font-size:13px;font-weight:600;color:var(--warn);background:var(--warn-bg,transparent);border:1px solid var(--warn);border-radius:999px;padding:6px 14px;text-align:center}.vb-dep-add.lim .vb-dep-btn{display:none}.vb-dep-add.lim .vb-dep-lim{display:inline-block}.vb-dep-btn:disabled{opacity:.45;cursor:not-allowed}
.vb-cnt{display:inline-block;min-width:26px;padding:1px 8px;border-radius:999px;background:var(--bg);border:1px solid var(--line);text-align:center;font-weight:600}
.vb-cnt.warn{color:var(--bad);border-color:var(--bad)}
.vb-qsum,.vb-qcnt{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;font-size:13px}
.vb-qcnt{padding:8px 10px;border:1px solid var(--line);border-radius:10px}.vb-qcnt .warn{color:var(--bad)}
.vb-qb{border:1px solid var(--line);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
.vb-qbh{display:flex;align-items:center;gap:10px}.vb-qbt{flex:1;min-width:0;display:flex;flex-direction:column}.vb-qbt .small{overflow-wrap:anywhere}
.vb-qn{flex:none;width:24px;height:24px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:12px;font-weight:700}
.vb-qm{flex:none}
.vb-qbr{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px dashed var(--line);padding-top:6px}
.vb-qbr>span:last-child{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}
.vb-ql{display:inline-flex;align-items:center;gap:2px}.vb-ql a{color:var(--accent);font-weight:600}
.vb-add summary{cursor:pointer;color:var(--accent);list-style:none}.vb-add summary::-webkit-details-marker{display:none}
.vb-ct .lk{background:none;border:0;padding:0;color:var(--accent);text-decoration:underline;cursor:pointer;font:inherit}
.vb-ct td.n .small{display:block}
.vb-ct :is(th,td){padding-left:8px;padding-right:8px}
.vb-lc{padding:0;margin-top:12px}
.vb-lc>details>summary{list-style:none;cursor:pointer;display:flex;gap:12px;align-items:flex-start;padding:14px 16px}
.vb-lc>details>summary::-webkit-details-marker{display:none}
.vb-lc .tg{flex:none;width:34px;height:34px;border:1px solid var(--line);border-radius:8px;display:grid;place-items:center;font-size:12px;transition:transform .15s}
.vb-lc>details[open] .tg{transform:rotate(180deg)}
.vb-lc .hd{flex:1;min-width:0}.vb-lc .hd b{display:block}.vb-lc .hd .small{display:block;white-space:normal}
.vb-lc .bd{flex:none;align-self:center;border-radius:999px;padding:5px 12px;background:var(--surface2);font-size:13px;font-weight:600;white-space:nowrap}
.vb-lc .bd.venc{background:var(--bad-bg);color:var(--bad)}
.vb-lc .in{padding:0 16px 14px}
@container (max-width:720px){.vb-ct thead{display:none}
 .vb-cg td.vb-gn{border-right:0;width:100%;white-space:normal}.vb-cg td.vb-gn b{display:inline;font-size:18px}
 .vb-cg td.vb-pts{display:block;min-width:0;padding:0}.vb-cg td.vb-pts::before{content:none}
 .vb-ptr{grid-template-columns:minmax(0,1fr) auto auto auto;gap:4px 8px;padding:8px 0;border-top:1px dashed var(--line)}
 .vb-ptr>.vb-pv{grid-column:1/4}.vb-ptr>[data-l="Monto"]{grid-column:4}.vb-ptr>[data-l="Pagado"]{display:none}
 .vb-ptr>.vb-z{display:none}.vb-ptr>[data-l="Pagada el"]{grid-column:1;font-size:12px;color:var(--ink2);text-align:left;white-space:nowrap}.vb-ptr>[data-l="Pagada el"]::before{content:'Pagó ';color:var(--muted)}
.vb-ct,.vb-ct tbody,.vb-ct tr,.vb-ct td{display:block;width:100%}
 .vb-ct tr{border:1px solid var(--line);border-radius:10px;padding:6px 10px;margin:0 0 8px}
 .vb-ct td,.vb-ct td.n{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:3px 0;border:0;text-align:right;white-space:normal}
 .vb-ct td::before{content:attr(data-l);color:var(--muted);font-size:12px;text-align:left;flex:none}
 .vb-ct td.n .small{display:inline;margin-left:6px}}
@media (max-width:560px){.vb-lc>details>summary{flex-wrap:wrap}.vb-lc .bd{order:3;width:100%;text-align:center}}
@media (max-width:560px){.vc-grid{grid-template-columns:minmax(0,1fr)}.vc-nums{grid-template-columns:minmax(0,1fr)}.vb-cron table{font-size:11.5px}.vb-cron :is(th,td){padding:6px 3px;white-space:normal}.vb-cron td.n,.vb-cron th:first-child{white-space:nowrap}.vb-cron th{letter-spacing:0}.vb-cron .small{white-space:normal;font-size:10.5px}.vb-cron .pill{padding:2px 6px;font-size:10.5px}}

/* cronograma en espacio angosto (celular, ventana chica o ventana emergente): una tarjeta compacta por cuota.
   Columnas: 1 N.° · 2 Vence · 3 Cuota · 4 Pagado · 5 Restante · 6 Estado · 7 Pagada el · 8 Comprobantes · 9 Boletas · 10 Mora · acciones */
@container (max-width:960px){
 .vb-ctw table.vb-ct:not(.vb-cg) thead{display:none}
 .vb-ctw table.vb-ct:not(.vb-cg),.vb-ctw table.vb-ct:not(.vb-cg) tbody{display:block;width:100%}
 .vb-ctw table.vb-ct:not(.vb-cg) tr{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 14px;padding:10px 12px;margin:0 0 8px;border:1px solid var(--line);border-radius:12px;background:var(--surface);width:auto}
 .vb-ctw table.vb-ct:not(.vb-cg) td,.vb-ctw table.vb-ct:not(.vb-cg) td.n{display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-start;gap:2px;padding:0;margin:0;border:0;text-align:left;white-space:normal;min-width:0;width:auto;flex-wrap:nowrap}
 .vb-ctw table.vb-ct:not(.vb-cg) td::before{content:attr(data-l);font-size:10.5px;letter-spacing:.03em;text-transform:uppercase;color:var(--muted);flex:none;width:auto;padding:0;text-align:left}
 .vb-ctw table.vb-ct:not(.vb-cg) td .small{display:block;margin:0;text-align:left}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(1){grid-column:1;grid-row:1;flex-direction:row;align-items:baseline;gap:6px}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(1)::before{content:'Cuota';font-size:12.5px;text-transform:none;letter-spacing:0;color:var(--ink2)}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(1) b{font-size:17px}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(2){grid-column:2;grid-row:1}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(6){grid-column:3;grid-row:1;align-items:flex-end;text-align:right}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(6)::before{display:none}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(6) .small{text-align:right}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(6) .btn{margin-top:4px}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(5),.vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(9){align-items:flex-end;text-align:right}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(10):not(.act){grid-column:1/3;flex-direction:row;flex-wrap:wrap;align-items:center;gap:2px 8px;border-top:1px dashed var(--line);padding-top:8px}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(10):not(.act)::before{width:100%}
 .vb-ctw table.vb-ct:not(.vb-cg) td.act{grid-column:3;flex-direction:row;flex-wrap:wrap;justify-content:flex-end;align-items:flex-end;gap:6px;border-top:1px dashed var(--line);padding-top:8px;margin:0}
 .vb-ctw table.vb-ct:not(.vb-cg) td.act:nth-child(10){grid-column:1/-1}
 .vb-ctw table.vb-ct:not(.vb-cg) td.act::before{display:none}
 .vb-ctw table.vb-ct:not(.vb-cg) td:empty,.vb-ctw table.vb-ct:not(.vb-cg) td.vb-zm{display:none}
 .vb-ctw table.vb-ct:not(.vb-cg) td.vb-zm+td.act{grid-column:3;border-top:0;padding-top:0;align-self:end}
}
@container (min-width:600px) and (max-width:960px){
 .vb-ctw table.vb-ct:not(.vb-cg) tr{grid-template-columns:repeat(4,minmax(0,1fr))}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(6){grid-column:3/5}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(5){grid-column:3;align-items:flex-start;text-align:left}.vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(7){grid-column:4}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(8){grid-column:1}.vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(9){grid-column:2;align-items:flex-start;text-align:left}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(10):not(.act){grid-column:3;border-top:0;padding-top:0;flex-direction:column;align-items:flex-start}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(10):not(.act)::before{width:auto}
 .vb-ctw table.vb-ct:not(.vb-cg) td.act{grid-column:4;border-top:0;padding-top:0}
}
@container (max-width:400px){
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(5),.vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(9){align-items:flex-start;text-align:left}
 .vb-ctw table.vb-ct:not(.vb-cg) tr{grid-template-columns:repeat(2,minmax(0,1fr))}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(2){grid-column:1;grid-row:2}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(6){grid-column:2;grid-row:1}
 .vb-ctw table.vb-ct:not(.vb-cg) td:nth-child(10):not(.act),.vb-ctw table.vb-ct:not(.vb-cg) td.act{grid-column:1/-1}
 .vb-ctw table.vb-ct:not(.vb-cg) td.vb-zm+td.act{grid-column:2;border-top:0;padding-top:0;align-self:end}
}
.vb-back{display:inline-grid;place-items:center;width:36px;min-width:36px;height:36px;padding:0;margin-right:6px;flex:none}.vb-back svg{width:18px;height:18px}
.modal header:has(.vb-back){justify-content:flex-start;gap:4px}.modal header:has(.vb-back)>h2{flex:1;min-width:0}
`;
document.head.appendChild(st);

/* ---------- estado ---------- */
const V=S.v={tab:'boletas',cli:[],proy:[],lot:[],emp:null,bol:[],abo:[],draft:null,bf:{},bpage:1,cuo:[],enl:[],enlOk:true,copen:new Set(),cv:'cron',cq:'',cpro:'',csit:'',cpid:'',rd:'',rh:'',rpid:'',ready:false,err:'',fq:'',fact:'activos',page:1,pend:lsGet('vb_imp_pend',[]),pid:'',fest:'',duen:[],v18:false,mex:[],v19:false,aut:false};
const VTABS=[['boletas','Boletas'],['cobranza','Cobranza'],['resumen','Resumen']];
/* Clientes y el vínculo cliente–lote viven en Control › Proyectos y lotes (pestañas «Clientes» y «Lotes y clientes»). */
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
/* Supabase devuelve como máximo 1000 filas por consulta: se piden en páginas de 1000 hasta traer todo */
async function todo(f){const out=[];for(let i=0;;i+=1000){const r=await f().range(i,i+999);if(r.error)return {data:null,error:r.error};const d=r.data||[];out.push(...d);if(d.length<1000)return {data:out,error:null}}}
async function loadAll(){
  const [a,b,c,d,f,g,h,k,en,du,mx,au,hi,pc,cz,ca]=await Promise.all([todo(()=>sb.from('vb_clientes').select('*').order('nombres').order('id')),sb.from('vb_proyectos').select('*'),todo(()=>sb.from('vb_lotes').select('*').order('id')),
    sb.from('vb_empresa').select('*').eq('id',1).maybeSingle(),todo(()=>sb.from('vb_boletas').select('*').order('created_at',{ascending:false}).order('id')),todo(()=>sb.from('vb_abonos').select('id,nro_operacion,cliente_id,lote_id,monto,fecha_abono').order('id')),todo(()=>sb.from('vb_cuotas').select('*').order('nro').order('id')),sb.from('vb_envios_sunat').select('*').order('created_at',{ascending:false}).limit(30),todo(()=>sb.from('vb_boleta_enlaces').select('id,boleta_id,url,created_at').order('created_at').order('id')),todo(()=>sb.from('vb_lote_duenos').select('*').order('id')),todo(()=>sb.from('vb_mora_exenciones').select('*').order('solicitado_at',{ascending:false}).order('id')),sb.rpc('vb_puede_autorizar'),sb.from('vb_historial').select('id').limit(1),sb.from('vb_cuotas').select('grupo').limit(1),sb.from('vb_cuotas').select('cerrada').limit(1),sb.from('vb_boletas').select('cuota_asig').limit(1)]);
  const e=a.error||b.error||c.error||d.error||f.error||g.error||h.error;
  if(e){V.err=dbErr(e);V.ready=true;render();return}
  V.cli=a.data||[];V.proy=b.data||[];V.lot=c.data||[];V.emp=d.data||null;V.bol=f.data||[];V.abo=g.data||[];V.cuo=h.data||[];V.env=k.error?[]:(k.data||[]);V.enl=en.error?[]:(en.data||[]);V.enlOk=!en.error;V.duen=du.error?[]:(du.data||[]);V.v18=!du.error;V.mex=mx.error?[]:(mx.data||[]);V.v19=!mx.error;V.aut=!au.error&&au.data===true;V.v20=!hi.error;V.v21=!pc.error;V.v22=!cz.error;V.v23=!ca.error;V.err='';V.ready=true;render();
}
const loadCli=loadAll;
function start(){loadAll();sb.rpc('vb_avisar_cuotas').then(()=>{},()=>{});window.addEventListener('focus',()=>{if(S.mod==='ventas'||S.mod==='clientes'||(S.mod==='proyectos'&&S.tab==='venta'))loadCli()})}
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
  return `<div class="head"><div><h1>Ventas y boletas</h1><p>Boletas electrónicas, cobranza y resumen de ventas de lotes. Los clientes y sus lotes se registran en «Proyectos y lotes».</p></div>
   <div class="actions">${V.tab==='boletas'?`${isAdmin()?'<button class="btn" data-act="v-emp">Datos de la empresa</button>':''}<button class="btn" data-act="v-ant">Registrar boleta anterior</button><button class="btn primary" data-act="v-emit">Nueva boleta</button>`:''}</div></div>
  <div class="tabs" role="tablist">${VTABS.map(([id,n])=>`<button class="tab" role="tab" aria-selected="${V.tab===id}" data-act="v-tab" data-id="${id}">${n}</button>`).join('')}</div>${body}`;
}
function tabBody(){if(!VTABS.some(t=>t[0]===V.tab))V.tab='boletas';if(V.tab==='boletas')return vBoletas();if(V.tab==='cobranza')return vCobranza();if(V.tab==='resumen')return vResumen();if(V.tab==='clientes')return vClientes();if(V.tab==='proyectos')return vProyectos();return ''}
/* pestañas que se muestran dentro de Proyectos y lotes */
function tab(id){
  if(!V.ready)return '<div class="empty"><b>Cargando datos…</b></div>';
  if(V.err)return `<div class="note warn">${esc(V.err)}</div>`;
  const acts=id==='clientes'?`${isAdmin()?'<button class="btn" data-act="v-mas">Carga masiva</button>':''}<button class="btn" data-act="v-imp">Importar desde Defontana</button><button class="btn" data-act="v-exp-cli">Exportar a Excel</button><button class="btn primary" data-act="v-new-cli">Nuevo cliente</button>`:`<button class="btn" data-act="v-exp-lot">Exportar a Excel</button>`;
  return `<div class="actions" style="justify-content:flex-end;margin:0 0 12px">${acts}</div>${id==='clientes'?vClientes():vProyectos()}`;
}
function count(){return (V.aut?V.mex.filter(x=>x.estado==='Pendiente'&&(x.solicitado_por!==(S.t&&S.t.who&&S.t.who.uid)||isAdmin())).length:0)+V.pend.length+new Set(V.cuo.filter(q=>{const l=V.lot.find(x=>x.id===q.lote_id);return l&&!lotPrueba(l)&&cuotaEst(q)==='Vencida'}).map(q=>q.lote_id)).size}

/* ---------- Pieza 1: clientes ---------- */
function cliFilter(){
  const q=V.fq.trim().toLowerCase();
  return V.cli.filter(c=>(V.fact==='todos'||(V.fact==='activos'?c.activo:!c.activo))&&(!q||c.num_doc.includes(q)||String(c.nombres).toLowerCase().includes(q)))
   .sort((a,b)=>cmpTxt(a.nombres,b.nombres));
}
/* ---------- Apartado Clientes (panel izquierdo) ----------
   Única puerta para registrar a una persona y lo que compró (sus lotes y la modalidad de cada uno).
   Proyectos y lotes guarda solo lo del proyecto y del lote; Ventas y boletas solo lee de aquí. */
function cliRes(c){
  /* lotes en una sola moneda: en esa moneda; si mezcla S/ y US$, el equivalente en S/ */
  const L=V.lot.filter(l=>l.cliente_id===c.id),ms=new Set(L.map(lotMon)),mon=ms.size===1?[...ms][0]:'MIX',cv=(l,n)=>mon==='MIX'?(aSoles(l,n)||0):Number(n||0);
  const pr=L.reduce((a,l)=>a+cv(l,l.precio),0),pg=L.reduce((a,l)=>a+cv(l,abonado(l.id)),0),fm=n=>moneyM(n,mon==='USD'?'USD':'PEN')+(mon==='MIX'?' equiv.':'');
  const venc=L.reduce((a,l)=>a+(V.cuo.some(q=>q.lote_id===l.id)?cuoCnt(l.id).nv:0),0);
  return {L,pr,pg,fm,saldo:Math.max(0,pr-pg),venc,nb:BV().filter(b=>b.cliente_id===c.id&&!b.anulada).length};
}
const ini2=n=>String(n||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase();
/* código del proyecto (el de la boleta) o su nombre si aún no tiene */
const projCod=pid=>{const v=vpOf(pid);return v&&v.codigo?v.codigo:projName(pid)};
const ICO_DOC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6M9 9h1"/></svg>';
/* «CÓDIGO · Lote X · estado · modalidad» y, si es financiado, el ícono que abre su cronograma */
const lotLine=l=>`<div class="vc-lline"><span>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))}</span>${estPill(l.estado)}<span class="small">${esc(modTxt(l))}</span>${lotPendTag(l)}${l.modalidad==='Financiado'?`<button type="button" class="vc-ico" data-act="v-cronpop" data-id="${l.id}" title="Ver cronograma de este lote" aria-label="Ver cronograma de este lote">${ICO_DOC}</button>`:''}</div>`;
/* ventana con el cronograma de un lote (sobre la ficha o la lista) */
function openCronPop(lid){
  const l=V.lot.find(x=>x.id===lid);if(!l)return;closePop();const c=cliBy(l.cliente_id)||{},pg=abonado(lid),hay=V.cuo.some(q=>q.lote_id===lid);
  const d=document.createElement('div');d.id='vpop';d.dataset.cron=lid;
  d.innerHTML=`<div class="overlay" style="z-index:1000"><div class="modal" role="dialog" aria-modal="true" aria-label="Cronograma de cuotas" style="max-width:1000px">
   <header><h2>Cronograma de cuotas</h2><button type="button" class="btn sm ghost" data-act="v-pop-close" aria-label="Cerrar">Cerrar</button></header>
   <div class="body"><dl class="dl full" style="grid-column:1/-1"><dt>Lote</dt><dd>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))} · ${esc(modTxt(l))}</dd><dt>Cliente</dt><dd>${esc(c.nombres||'')}</dd><dt>Precio / pagado / saldo</dt><dd class="mono">${lm(l,l.precio)} / ${lm(l,pg)} / <b>${lm(l,Math.max(0,Number(l.precio)-pg))}</b></dd>${siTipos(l).length?`<dt>Separación e inicial</dt><dd>${siHtml(l)}</dd>`:''}</dl>
   <div class="full" style="grid-column:1/-1">${hay?cronTabla(lid,true):'<p class="hint">Este lote aún no tiene cronograma.</p>'}${duenosHtml(lid)}</div></div>
   <footer><div>${hay?'':`<button type="button" class="btn" data-act="v-cron" data-id="${lid}">Generar cronograma</button>`}${V.v20?`<button type="button" class="btn" data-act="v-hist" data-k="lote" data-id="${lid}">Actividad del lote</button>`:''}</div><div class="r">${c.id?`<button type="button" class="btn primary" data-act="v-go-cob" data-id="${c.id}">Ver en Cobranza</button>`:''}</div></footer></div></div>`;
  document.body.appendChild(d);
}
function clientesView(){
  const acts=`${isAdmin()?'<button class="btn" data-act="v-mas" title="Clientes, lotes, cronogramas y comprobantes anteriores desde la plantilla de Excel">Carga masiva</button>':''}<button class="btn" data-act="v-imp">Importar desde Defontana</button><button class="btn" data-act="v-exp-cli">Exportar a Excel</button><button class="btn primary" data-act="v-new-cli">Nuevo cliente</button>`;
  const head=`<div class="head"><div><h1>Clientes</h1><p>Datos de cada cliente, los lotes que compró y su modalidad de compra. De aquí leen Proyectos y lotes, Ventas y boletas, Kardex y Banco.</p></div><div class="actions">${acts}</div></div>`;
  if(!V.ready)return head+'<div class="empty"><b>Cargando datos…</b></div>';
  if(V.err)return head+`<div class="note warn">${esc(V.err)}</div>`;
  const pend=V.pend.length?`<div class="card"><h2>Clientes del Excel por completar (${V.pend.length})</h2><p class="hint" style="margin:0 0 8px">Les faltan datos obligatorios. Ábrelos, complétalos y guárdalos.</p>
   <div class="scroll"><table><thead><tr><th>Documento</th><th>Cliente</th><th>Falta</th><th></th></tr></thead><tbody>${V.pend.map((p,i)=>`<tr><td class="mono">${esc(p.num_doc||'')}</td><td class="wrap">${esc(p.nombres||'')}</td><td class="wrap small">${esc(missing(p).join(', '))}</td><td class="act"><button class="btn sm" data-act="v-pend" data-id="${i}">Completar</button><button class="btn sm ghost" data-act="v-pend-del" data-id="${i}">Descartar</button></td></tr>`).join('')}</tbody></table></div></div>`:'';
  if(!V.cli.length)return head+pend+`<div class="empty"><b>Aún no hay clientes</b><span>Registra el primero o importa el Excel de clientes de Defontana (Ventas › Clientes y Productos › Listado de clientes › Exportar a excel).</span><div class="actions" style="justify-content:center">${acts}</div></div>`;
  const all=V.cli.map(c=>({c,r:cliRes(c)})),act=all.filter(x=>x.c.activo&&!x.c.prueba&&(!x.r.L.every(l=>lotPrueba(l))||!x.r.L.length));
  const k={n:all.filter(x=>x.c.activo).length,cl:all.filter(x=>x.c.activo&&x.r.L.length).length,s:totMon(act.flatMap(x=>x.r.L.filter(l=>!lotPrueba(l)).map(l=>[Math.max(0,Number(l.precio)-abonado(l.id)),l]))),v:all.filter(x=>x.r.venc).length};
  const kpis=`<div class="kpis"><div class="kpi"><span class="l">Clientes activos</span><span class="v">${k.n}</span><span class="s">${V.cli.length-k.n} inactivo${V.cli.length-k.n===1?'':'s'}</span></div>
   <div class="kpi"><span class="l">Con lotes</span><span class="v">${k.cl}</span><span class="s">${V.lot.filter(l=>l.cliente_id).length} lotes vinculados</span></div>
   <div class="kpi"><span class="l">Saldo por cobrar</span><span class="v" style="font-size:1.2rem">${kpiMon(k.s).v}</span><span class="s">${esc(kpiMon(k.s,'sin proyectos de prueba').s)}</span></div>
   <div class="kpi"><span class="l">Con cuotas vencidas</span><span class="v" style="${k.v?'color:var(--bad)':''}">${k.v}</span><span class="s">${k.v?'revisa las tarjetas en rojo':'todos al día'}</span></div></div>`;
  const q=V.fq.trim().toLowerCase();
  const list=all.filter(({c,r})=>(V.fact==='todos'||(V.fact==='activos'?c.activo:!c.activo))&&(!q||c.num_doc.includes(q)||String(c.nombres).toLowerCase().includes(q))
    &&(!V.cpro||r.L.some(l=>l.proyecto_id===V.cpro))&&(!V.csit||(V.csit==='deuda'?r.saldo>0.005:V.csit==='venc'?r.venc>0:V.csit==='sin'?!r.L.length:V.csit==='pagado'?r.L.length&&r.saldo<=0.005:true)))
    .sort((a,b)=>(b.r.venc>0)-(a.r.venc>0)||cmpTxt(a.c.nombres,b.c.nombres));
  const pages=Math.max(1,Math.ceil(list.length/PAGE));if(V.page>pages)V.page=pages;
  const prs=[...new Set(V.lot.filter(l=>l.cliente_id).map(l=>l.proyecto_id))].map(id=>[id,projName(id)]).sort((a,b)=>cmpTxt(a[1],b[1]));
  const sel=(k_,opts,lab)=>`<select class="cell-in" style="width:auto;text-align:left" data-act-in="${k_}" aria-label="${lab}">${opts}</select>`;
  const bar=`<div class="toolbar"><div class="grp">
   <input class="cell-in" style="width:240px;text-align:left" data-act-in="vfq" data-fk="vfq" placeholder="Buscar por DNI/RUC o nombre" value="${esc(V.fq)}" aria-label="Buscar cliente">
   ${sel('vfact',[['activos','Activos'],['inactivos','Inactivos'],['todos','Todos']].map(([v,n])=>`<option value="${v}" ${V.fact===v?'selected':''}>${n}</option>`).join(''),'Estado')}
   ${sel('vcpro','<option value="">Todos los proyectos</option>'+prs.map(([id,n])=>`<option value="${id}" ${V.cpro===id?'selected':''}>${esc(n)}</option>`).join(''),'Proyecto')}
   ${sel('vcsit',[['','Cualquier situación'],['deuda','Con saldo por cobrar'],['venc','Con cuotas vencidas'],['pagado','Lotes pagados'],['sin','Sin lote']].map(([v,n])=>`<option value="${v}" ${V.csit===v?'selected':''}>${n}</option>`).join(''),'Situación')}
   ${V.fq||V.cpro||V.csit?'<button class="btn sm" data-act="v-cf-clear">Limpiar filtros</button>':''}</div><span class="hint">${list.length} cliente${list.length===1?'':'s'}</span></div>`;
  const cards=list.slice((V.page-1)*PAGE,V.page*PAGE).map(({c,r})=>`<article class="vc-card${r.venc?' venc':''}">
    <div class="vc-top"><div class="vc-av" aria-hidden="true">${esc(ini2(c.nombres))}</div><div class="vc-who"><b>${esc(c.nombres)}</b><span class="mono">${esc(c.tipo_doc)} ${esc(c.num_doc)}</span>${cliFaltaTag(c)}</div>${c.activo?'':'<span class="pill b">Inactivo</span>'}</div>
    <div class="vc-chips">${r.L.length?r.L.map(l=>`<span class="vc-chip">${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))}</span>`).join(''):'<span class="small">Sin lote vinculado</span>'}${r.L.some(l=>lotPend(l).length)?`<span class="pill c" title="Complétalo en la ficha › Editar › «Modalidad y pagos»">${r.L.filter(l=>lotPend(l).length).length} lote${r.L.filter(l=>lotPend(l).length).length>1?'s':''} por completar</span>`:''}</div>
    <div class="vc-foot"><div>${r.L.length?`<span class="small">Saldo</span> <b class="mono">${r.fm(r.saldo)}</b>`:''} ${r.venc?`<span class="pill c">${r.venc} vencida${r.venc>1?'s':''}</span>`:r.L.length&&r.saldo<=0.005?'<span class="pill ok">Pagado</span>':''}</div>
     <div class="act"><button class="btn sm" data-act="v-ver-cli" data-id="${c.id}">Ver ficha</button></div></div></article>`).join('');
  const pager=pages>1?`<div class="vb-pager" style="margin-top:12px"><button class="btn sm" data-act="v-page" data-id="${V.page-1}" ${V.page<=1?'disabled':''}>Anterior</button><span class="hint">Página ${V.page} de ${pages}</span><button class="btn sm" data-act="v-page" data-id="${V.page+1}" ${V.page>=pages?'disabled':''}>Siguiente</button></div>`:'';
  return head+kpis+pend+`<div class="card" style="padding:12px">${bar}</div>`+(cards?`<div class="vc-grid">${cards}</div>`:'<div class="empty"><b>Sin resultados</b><span>Cambia la búsqueda o los filtros.</span></div>')+pager;
}
const cliCount=()=>V.pend.length+V.cli.filter(c=>c.activo&&missing(c).length).length;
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
  if(!RX_TEL.test(String(c.telefono||'')))m.push('teléfono');if(c.email&&!RX_MAIL.test(String(c.email)))m.push('email válido');
  if(ty==='DNI'&&c.tiene_conyuge==null)m.push('si tiene cónyuge');
  if(ty==='RUC'&&!T(c.rep_nombre))m.push('representante legal');if(ty==='RUC'&&!/^\d{8}$/.test(String(c.rep_dni||'')))m.push('DNI del representante legal');
  return m;
}
/* etiqueta roja con los datos que le faltan a un cliente (los importados pueden venir incompletos) */
const cliFaltaTag=c=>{const m=missing(c);return m.length?`<span class="pill c vf" data-f="${esc(m.join('|'))}" title="Falta: ${esc(m.join(', '))}. Complétalo con «Editar»: sin estos datos no se le emiten boletas">Falta: ${esc(m.join(', '))}</span>`:''};
/* «Falta: teléfono, dirección +3»: en las tarjetas la etiqueta queda en una línea y lo que no cabe se cuenta al lado; en la ficha sale completa */
function fitVf(){document.querySelectorAll('.vf[data-f]').forEach(el=>{if(el.closest('.modal'))return;const w=el.parentElement?el.parentElement.clientWidth:0;if(!w||el.dataset.fw==w)return;el.dataset.fw=w;
  const it=el.dataset.f.split('|');for(let n=it.length;n>=1;n--){el.textContent='Falta: '+it.slice(0,n).join(', ')+(n<it.length?' +'+(it.length-n):'');if(el.scrollWidth<=el.clientWidth+1)break}})}
{let raf=0;const go=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(fitVf)};new MutationObserver(go).observe(document.body,{childList:true,subtree:true});addEventListener('resize',go)}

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
   fld('v-mail','Email (opcional)',`<input id="v-mail" type="email" inputmode="email" value="${esc(c.email||'')}" autocomplete="off">`,'Se usa para enviarle sus boletas. Si no tiene, déjalo vacío.',true)+
   `<div id="v-cony-box" style="display:contents">`+
   fld('v-cony',req('¿Tiene cónyuge?'),`<select id="v-cony">${yn(c.tiene_conyuge)}</select>`,'Si tiene, su nombre y DNI salen en el comentario de la boleta.')+
   `<div id="v-cony-det" style="display:contents">`+
   fld('v-cnom',req('Apellidos y nombres del cónyuge'),`<input id="v-cnom" value="${esc(c.conyuge_nombre||'')}" autocomplete="off" style="text-transform:uppercase">`)+
   fld('v-cdni',req('DNI del cónyuge'),`<input id="v-cdni" inputmode="numeric" maxlength="8" value="${esc(c.conyuge_dni||'')}" autocomplete="off">`)+
   `</div></div>`+
   `<div id="v-rep-box" style="display:contents">`+
   fld('v-rnom',req('Representante legal')+(id&&!T(c.rep_nombre)?' <span class="pill c">Falta</span>':''),`<input id="v-rnom" value="${esc(c.rep_nombre||'')}" autocomplete="off" style="text-transform:uppercase">`,'Apellidos y nombres, como figura en la vigencia de poder.',true)+
   fld('v-rdni',req('DNI del representante'),`<input id="v-rdni" inputmode="numeric" maxlength="8" value="${esc(c.rep_dni||'')}" autocomplete="off">`)+
   fld('v-rcar','Cargo (opcional)',`<input id="v-rcar" value="${esc(c.rep_cargo||'')}" autocomplete="off" style="text-transform:uppercase" placeholder="GERENTE GENERAL">`)+
   `</div>`+
   cliLotFields(id)+
   (isAdmin()?prBox('v',c.prueba,c.prueba_ver,'Cliente de prueba'):'')+
   (id?fld('v-act',req('Estado'),`<select id="v-act"><option value="1" ${c.activo?'selected':''}>Activo</option><option value="0" ${!c.activo?'selected':''}>Inactivo</option></select>`,'Un cliente inactivo no aparece al emitir boletas, pero conserva su historial.'):'');
  const del=id&&isAdmin()?`<button type="button" class="btn danger" data-act="v-del-cli" data-id="${id}">Eliminar</button>`:'';
  openModal(id?'Editar cliente':'Nuevo cliente',`<p class="hint full" style="grid-column:1/-1;margin:0">Todos los campos marcados con <span class="req" style="color:var(--bad)">*</span> son obligatorios.</p>`+body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`,del);
  const f=$('#mf');f.dataset.kind='vc';f.dataset.id=id||'';f.dataset.pend=pre&&pre._pend!=null?pre._pend:'';f.dataset.back=pre&&pre._back||'';
  cliSync();
}
/* vínculo cliente–lote: se elige proyecto y lote en la ficha del cliente */
function cliLotFields(id){
  const mine=id?V.lot.filter(l=>l.cliente_id===id):[];
  const list=mine.length?`<div class="fld full" style="grid-column:1/-1"><label>Lotes vinculados</label><div>${mine.map(l=>{const nb=V.bol.some(b=>b.lote_id===l.id&&!b.anulada);
    return `<div class="vc-lrow"><div class="vc-linfo">${esc(projName(l.proyecto_id))} · ${esc(loteTxt(l))} · ${estPill(l.estado)} <span class="small vm-txt" data-id="${l.id}">${esc(modTxt(l))}</span><span class="vm-tag" data-id="${l.id}">${lotPendTag(l)}</span></div>
     <div class="vc-lbtn"><button type="button" class="btn sm" data-act="v-modlot" data-id="${l.id}" title="Modalidad, separación e inicial" aria-label="Modalidad, separación e inicial del lote">📝 Modalidad y pagos</button>${nb?'':`<button type="button" class="btn sm" data-act="v-unlink" data-id="${l.id}">Quitar</button>`}</div></div>`}).join('')}</div></div>`:'';
  const ps=S.proyectos.filter(p=>ldet(p).length).slice().sort((a,b)=>cmpTxt(a.nombre,b.nombre));
  const lab=t=>mine.length?t+' (opcional, para agregar otro lote)':req(t);
  return list+`<div class="full" style="grid-column:1/-1;border-top:1px solid var(--line);padding-top:10px"><b>${mine.length?'Agregar otro lote':'Lote que compra'}</b></div>`+
   fld('v-proy',lab('Proyecto'),`<select id="v-proy"><option value="">Elige el proyecto</option>${ps.map(p=>`<option value="${p.id}">${esc(p.nombre)}</option>`).join('')}</select>`)+
   fld('v-lote',lab('Lote'),`<select id="v-lote" disabled>${cliLotOpts('')}</select>`,'Solo aparecen los lotes libres. Si un lote sale «sin datos», complétale área y precio en «Lotes y clientes».');
}
/* modalidad de compra de un lote: Financiado (con número de cuotas) o Contado */
const modTxt=l=>(l.modalidad==='Contado'?'Al contado':l.modalidad==='Financiado'?'Financiado'+(l.n_cuotas?' · '+l.n_cuotas+' cuotas':'')+(Number(l.monto_cuota)>0&&Number(l.n_cuotas)>1?' de '+lm(l,l.monto_cuota):''):'Sin modalidad')+(siTipos(l).length?' · con '+siTipos(l).map(t=>t==='Separacion'?'separación':'inicial').join(' e '):'');
/* separación e inicial: se marcan por lote (botón «Modalidad y pagos»); sus montos salen de sus boletas (hasta 5 de cada una).
   Orden: cliente → lote → boletas de separación/inicial (con comprobante) → cronograma (financiado) o pago al contado */
const SI_MAX=5;
/* registros anteriores a un cambio: lo que les falta completar sale con etiqueta roja y se exige antes de seguir */
const lotPend=l=>l?[...(!l.modalidad?['modalidad']:[]),...(l.req_separacion==null||l.req_inicial==null?['separación e inicial']:[])]:[];
/* monto de cuota: obligatorio en todo lote financiado de 2 cuotas o más (los anteriores a este cambio se marcan en rojo) */
const mcFalta=l=>!!l&&l.modalidad==='Financiado'&&Number(l.n_cuotas)>1&&!(Number(l.monto_cuota)>0);
const lotPendTag=l=>{const P=[...lotPend(l),...(mcFalta(l)?['monto de cuota']:[])];return (lotPrueba(l)?prPill+' ':'')+(P.length?`<span class="pill c" title="Complétalo en la ficha del cliente › Editar › «Modalidad y pagos»">Falta: ${esc(P.join(' y '))}</span>`:'')};
const siTipos=l=>[...(l&&l.req_separacion?['Separacion']:[]),...(l&&l.req_inicial?['Inicial']:[])];
const siBols=(lid,t)=>V.bol.filter(b=>b.lote_id===lid&&!b.anulada&&!b.desistida&&b.tipo===t);
const siSum=(lid,t)=>Math.round(siBols(lid,t).reduce((a,b)=>a+Number(b.total),0)*100)/100;
/* montos de separación e inicial = suma de sus boletas; si el lote la marca y aún no tiene boleta, en rojo */
const siHtml=l=>!l?'':siTipos(l).map(t=>{const n=t==='Separacion'?'Separación':'Inicial',B=siBols(l.id,t);
  return B.length?`<span class="vb-si">${n} <span class="mono" style="font-weight:700">${lm(l,siSum(l.id,t))}</span>${B.length>1?' <span class="small">('+B.length+' boletas)</span>':''}</span>`:`<span class="vb-si" style="color:var(--bad)">${n}: sin boleta</span>`}).join(' · ');
/* lo que falta antes del cronograma o del pago al contado */
function siFalta(l){const out=[];siTipos(l).forEach(t=>{const B=siBols(l.id,t),n=t==='Separacion'?'separación':'inicial';
  if(!B.length)out.push('la boleta de '+n);else{const sc=B.filter(b=>!enlDe(b.id).length).length;if(sc)out.push(sc+' comprobante'+(sc>1?'s':'')+' de '+n)}});return out}
const siFaltaTxt=L=>L.length>1?L.slice(0,-1).join(', ')+' y '+L.at(-1):L[0]||'';
/* ventana sobre la ficha del cliente (no se pierde lo que ya se escribió en la ficha) */
function openModLot(lid){
  const l=V.lot.find(x=>x.id===lid);if(!l)return;closePop();
  const d=document.createElement('div');d.id='vpop';
  d.innerHTML=`<div class="overlay" style="z-index:1000"><form class="modal" id="vpf" role="dialog" aria-modal="true" aria-label="Modalidad y pagos" novalidate style="max-width:480px">
   <header><h2>Modalidad y pagos</h2><button type="button" class="btn sm ghost" data-act="v-pop-close" aria-label="Cerrar">Cerrar</button></header>
   <div class="body"><p class="hint full" style="grid-column:1/-1;margin:0"><b>${esc(projName(l.proyecto_id))} · ${esc(loteTxt(l))}</b> · precio ${lm(l,l.precio)}</p>
   ${fld('vm-mod',req('Modalidad de compra'),`<select id="vm-mod"><option value="">Elige</option><option value="Financiado" ${l.modalidad==='Financiado'?'selected':''}>Financiado (en cuotas)</option><option value="Contado" ${l.modalidad==='Contado'?'selected':''}>Al contado</option></select>`,'',true)}
   <div id="vm-n-box" style="display:contents">${fld('vm-n',req('Número de cuotas'),`<input id="vm-n" type="number" min="1" max="120" step="1" inputmode="numeric" value="${l.n_cuotas||''}">`,'Con esto se arma el cronograma en Cobranza.',true)}</div>
   <div id="vm-mc-box" style="display:contents">${fld('vm-mc',req('Monto de cuota (S/)'),`<input id="vm-mc" type="number" min="0.01" step="0.01" inputmode="decimal" value="${Number(l.monto_cuota)>0?l.monto_cuota:''}">`,'De la cuota 1 a la penúltima se cobra este monto; la última cuota es el restante.'+(V.cuo.some(q=>q.lote_id===lid)?' Si lo cambias, se recalculan las cuotas del cronograma.':''),true)}<div class="hint full" id="vm-mc-prev" style="grid-column:1/-1"></div></div>
   ${V.v21?`<div id="vm-pc-box" style="display:contents">${fld('vm-pc','Cada cuota se paga en',`<select id="vm-pc">${[1,2,3,4].map(n=>`<option value="${n}" ${(Number(l.partes_cuota)||1)===n?'selected':''}>${n===1?'Un solo pago':n+' partes (en fechas distintas)'}</option>`).join('')}</select>`,'Para contratos en que cada cuota se paga en varias fechas (ej. S/ 1,030 en dos partes: día 5 y día 20). El número y el monto de cuota son los de la cuota completa del contrato.'+(V.cuo.some(q=>q.lote_id===lid)?' Si lo cambias, el cronograma se agrupa en orden: pagos 1 y 2 = cuota 1, pagos 3 y 4 = cuota 2…':''),true)}</div>`:''}
   <div class="fld full"><label>¿Paga separación o inicial?</label><div class="vm-checks"><label class="checks"><input type="checkbox" id="vm-hs" style="width:auto" ${l.req_separacion?'checked':''}><span>Separación</span></label><label class="checks"><input type="checkbox" id="vm-hi" style="width:auto" ${l.req_inicial?'checked':''}><span>Inicial</span></label></div>
    <div class="hint">Solo se marca aquí. Los montos salen de sus boletas (hasta ${SI_MAX} de cada una, cada una con su comprobante), que se emiten antes del cronograma o del pago al contado.</div><div class="err" id="e-vm-si" role="alert"></div></div></div>
   <footer><div></div><div class="r"><button type="button" class="btn" data-act="v-pop-close">Cancelar</button><button type="submit" class="btn primary">Guardar</button></div></footer></form></div>`;
  document.body.appendChild(d);d.querySelector('#vpf').dataset.id=lid;modLotSync();$('#vm-mod').focus();
}
function closePop(){const d=$('#vpop');if(d)d.remove()}
/* ---------- historial de cambios (vb_020): actividad del lote, del cliente y de cada comprobante ---------- */
const HL={precio:'Precio',area:'Área (m²)',estado:'Estado',cliente_id:'Cliente',modalidad:'Modalidad',n_cuotas:'N.° de cuotas',monto_cuota:'Monto de cuota',req_separacion:'Paga separación',req_inicial:'Paga inicial',
 pagado_previo:'Pagado sin boleta',pagado_previo_nota:'Sustento del pago sin boleta',moneda:'Moneda',tc:'Tipo de cambio',dia_pago:'Día de pago',separacion:'Separación',inicial:'Inicial',
 total:'Monto',valor_ref:'Valor referencial',serie:'Serie',correlativo:'Número',fecha_emision:'Fecha de emisión',tipo:'Tipo',cuota_nro:'N.° de cuota',comentario:'Comentario',prod_descripcion:'Detalle',desistida:'Desistida',
 comprobante:'Comprobante',equiv_lote:'Equivalente en moneda del lote',anulada:'Anulada',anulada_motivo:'Motivo de anulación',estado_sunat:'Estado SUNAT',fecha_abono:'Fecha del abono',nro_operacion:'N.° de operación',monto:'Monto',
 nombres:'Nombre',tipo_doc:'Tipo de documento',num_doc:'Documento',direccion:'Dirección',distrito:'Distrito',provincia:'Provincia',departamento:'Departamento',telefono:'Teléfono',email:'Email',tiene_conyuge:'Tiene cónyuge',
 conyuge_nombre:'Cónyuge',conyuge_dni:'DNI del cónyuge',rep_nombre:'Representante legal',rep_dni:'DNI del representante',rep_cargo:'Cargo del representante',activo:'Activo',nro:'N.° de cuota',fecha_venc:'Vencimiento',
 dias:'Días',motivo:'Motivo',nota:'Nota',grupo:'Cuota del contrato',parte:'Parte',partes_cuota:'Partes por cuota',dias_partes:'Días de pago de las partes',url:'Enlace',mora_dia:'Mora por día',codigo:'Código',local:'Local',descripcion:'Descripción',activo_p:'Activo',prueba:'Prueba',prueba_ver:'Mostrar en prueba'};
const H_SKIP=new Set(['id','updated_by','created_by','emitido_por','abono_id','lote_id','proyecto_id','lote_key','xml_path','cdr_path','pdf_path','sunat_codigo','sunat_mensaje','cli_tipo_doc','cli_num_doc','cli_nombre','cli_direccion','cli_distrito','cli_provincia','cli_departamento','prod_codigo','afectacion','emitido_nombre','externa','detalle_libre','lote_texto','zona_tipo','manzana','numero','solicitado_por','resuelto_por','boleta_id','cuota_id','anulada_por','anulada_fecha','solicitado_nom','resuelto_nom','solicitado_at','resuelto_at','desde','hasta']);
const hVal=(k,v)=>{if(v==null||v==='')return '—';if(v===true)return 'Sí';if(v===false)return 'No';
  if(k==='cliente_id'){const c=cliBy(v);return c?c.nombres:'(cliente)'}if(/fecha|_venc$/.test(k)&&/^\d{4}-\d{2}-\d{2}$/.test(v))return fdate(v);
  if(k==='moneda')return v==='USD'?'US$':'S/';return String(v)};
const hDiff=c=>Object.keys(c).filter(k=>!H_SKIP.has(k)).map(k=>`<div class="vh-d"><span>${esc(HL[k]||k.replace(/_/g,' '))}</span><s>${esc(hVal(k,c[k][0]))}</s> → <b>${esc(hVal(k,c[k][1]))}</b></div>`).join('');
const hNum=c=>c.serie&&c.correlativo?c.serie+'-'+String(c.correlativo).padStart(8,'0'):'';
function hLine(e){
  const c=e.cambios||{},t=e.tabla,a=e.accion,ch=a==='Cambio';const S_=(s,d)=>({s,d:d||''});
  if(t==='vb_lotes')return a==='Registro'?S_('Datos de venta del lote registrados',`Precio ${esc(hVal('precio',c.precio))}${c.area?' · '+esc(c.area)+' m²':''}${c.cliente_id?' · cliente '+esc(hVal('cliente_id',c.cliente_id)):''}`):ch?S_(c.cliente_id?(c.cliente_id[1]?'Cliente vinculado al lote':'Cliente desvinculado del lote'):'Lote modificado',hDiff(c)):S_('Lote eliminado');
  if(t==='vb_clientes')return a==='Registro'?S_('Cliente registrado',esc((c.tipo_doc||'')+' '+(c.num_doc||'')+' · '+(c.nombres||''))):ch?S_('Datos del cliente modificados',hDiff(c)):S_('Cliente eliminado');
  if(t==='vb_boletas'){const n=ch?(V.bol.find(b=>b.id===e.registro_id)?bolNum(V.bol.find(b=>b.id===e.registro_id)):''):hNum(c);
    if(a==='Registro')return S_((c.externa?'Comprobante anterior registrado ':'Boleta emitida ')+n,`${esc(tipoLbl(c.tipo||''))} · ${esc((c.moneda==='USD'?'US$ ':'S/ ')+Number(c.total||0).toLocaleString('en-US',{minimumFractionDigits:2}))}${c.desistida?' · desistida':''}`);
    if(ch&&c.anulada&&c.anulada[1])return S_('Comprobante '+n+' anulado',esc(hVal('x',(c.anulada_motivo||[])[1])));
    return ch?S_('Comprobante '+n+' modificado',hDiff(c)):S_('Comprobante '+n+' eliminado')}
  if(t==='vb_abonos')return ch?S_('Abono modificado',hDiff(c)):null;
  if(t==='vb_cuotas')return a==='Registro'?S_('Cuota '+c.nro+' registrada',`${esc(fdate(c.fecha_venc))} · ${esc(Number(c.monto||0).toLocaleString('en-US',{minimumFractionDigits:2}))}`):ch?S_('Cuota modificada',hDiff(c)):S_('Cuota '+(c.nro||'')+' eliminada');
  if(t==='vb_boleta_enlaces')return S_(a==='Registro'?'Enlace del comprobante agregado':a==='Eliminación'?'Enlace del comprobante quitado':'Enlace modificado',c.url&&typeof c.url==='string'?`<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>`:'');
  if(t==='vb_lote_duenos')return S_(a==='Eliminación'?'Dueño anterior quitado':'Dueño anterior registrado',esc(hVal('cliente_id',c.cliente_id)));
  if(t==='vb_mora_exenciones')return a==='Registro'?S_('Exención de mora pedida',`${esc(c.dias)} día${c.dias>1?'s':''} · ${esc(c.motivo||'')} · ${esc(c.estado||'')}`):ch&&c.estado?S_('Exención de mora '+String(c.estado[1]).toLowerCase(),c.nota?esc(hVal('x',c.nota[1])):''):S_('Exención de mora modificada',hDiff(c));
  if(t==='vb_proyectos')return S_(a==='Registro'?'Datos de venta del proyecto registrados':'Datos de venta del proyecto modificados',ch?hDiff(c):'');
  return S_(t+' · '+a,ch?hDiff(c):'');
}
/* agrupa lo hecho en el mismo segundo por la misma persona (ej. un cronograma de 24 cuotas) */
function hGroups(E){
  const G=[];E.forEach(e=>{const l=hLine(e);if(!l)return;const k=e.tabla+'|'+e.accion+'|'+(e.usuario||'')+'|'+String(e.at).slice(0,19);
    const g=G.length&&G[G.length-1].k===k&&e.tabla==='vb_cuotas'?G[G.length-1]:null;if(g){g.n++;g.items.push(e);return}G.push({k,e,l,n:1,items:[e]})});
  return G.map(g=>{if(g.n>1){const it=g.items.map(x=>x.cambios||{});g.l={s:g.e.accion==='Registro'?'Cronograma: '+g.n+' cuotas registradas':g.e.accion==='Eliminación'?'Cronograma: '+g.n+' cuotas eliminadas':g.n+' cuotas modificadas',d:g.e.accion==='Registro'?esc('Cuotas '+Math.min(...it.map(c=>c.nro||0))+' a '+Math.max(...it.map(c=>c.nro||0))):''}}return g});
}
async function openHist(kind,id){
  if(!V.v20){toast('Primero ejecuta en Supabase el SQL vb_020 (historial).');return}
  let q=sb.from('vb_historial').select('*').order('at',{ascending:false}).order('id',{ascending:false}).limit(2000),title='Historial',sub='',flt=null;
  if(kind==='lote'){const l=V.lot.find(x=>x.id===id);if(!l)return;q=q.eq('lote_id',id);title='Actividad del lote';sub=projCod(l.proyecto_id)+' · '+loteTxt(l)}
  else if(kind==='cli'){const c=cliBy(id);if(!c)return;q=q.eq('cliente_id',id);title='Historial del cliente';sub=c.nombres}
  else{const b=V.bol.find(x=>x.id===id);if(!b)return;q=q.eq('lote_id',b.lote_id);title='Historial del comprobante';sub=bolNum(b);flt=e=>e.registro_id===b.id||e.registro_id===b.abono_id||(e.cambios&&e.cambios.boleta_id===b.id)}
  closePop();const d=document.createElement('div');d.id='vpop';
  d.innerHTML=`<div class="overlay" style="z-index:1000"><div class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" style="max-width:820px">
   <header><h2>${esc(title)}</h2><button type="button" class="btn sm ghost" data-act="v-pop-close" aria-label="Cerrar">Cerrar</button></header>
   <div class="body"><p class="hint full" style="grid-column:1/-1;margin:0"><b>${esc(sub)}</b> · Todo lo registrado y cambiado desde que se instaló el historial, con quién y cuándo. No se puede borrar ni editar.</p><div class="full vh" style="grid-column:1/-1" id="vh-list"><p class="hint">Cargando…</p></div></div></div></div>`;
  document.body.appendChild(d);
  const r=await q;const box=$('#vh-list');if(!box)return;
  if(r.error){box.innerHTML='<p class="note warn">No se pudo leer el historial.</p>';return}
  let E=r.data||[];if(flt)E=E.filter(flt);const G=hGroups(E);
  box.innerHTML=G.length?G.map(g=>{const dt=new Date(g.e.at);return `<div class="vh-it"><div class="vh-when"><b>${dt.toLocaleDateString('es-PE')}</b><span>${dt.toLocaleTimeString('es-PE',{hour:'2-digit',minute:'2-digit'})}</span></div>
     <div class="vh-what"><b>${esc(g.l.s)}</b>${g.l.d?`<div class="vh-det">${g.l.d}</div>`:''}${g.e.motivo?`<div class="vh-mot">Motivo: ${esc(g.e.motivo)}</div>`:''}<span class="small">por ${esc(g.e.usuario_nom||'Sistema')}</span></div></div>`}).join('')
   :'<div class="empty"><b>Sin actividad registrada</b><span>Desde ahora, cada cambio aparecerá aquí.</span></div>';
}
function modLotSync(){const fin=gv('vm-mod')==='Financiado',n=num(gv('vm-n')),b=$('#vm-n-box'),m=$('#vm-mc-box'),pb=$('#vm-pc-box');if(b)b.style.display=fin?'contents':'none';if(pb)pb.style.display=fin?'contents':'none';if(m)m.style.display=fin&&n>1?'contents':'none';
  const pv=$('#vm-mc-prev'),f=$('#vpf');if(!pv||!f)return;const mc=num(gv('vm-mc'));if(!(fin&&n>1&&Number.isInteger(n)&&mc>0)){pv.textContent='';return}
  const T=mcTotal(f.dataset.id),r=Math.round((T.tot-mc*(n-1))*100)/100,money2=v=>lm(V.lot.find(x=>x.id===f.dataset.id),v);
  pv.innerHTML=r>0?`${n-1} cuota${n>2?'s':''} de ${money2(mc)} + última de ${money2(r)} = ${money2(T.tot)}${T.est?' (monto a financiar estimado: precio − separación − inicial emitidas)':''}`:`<span style="color:var(--bad)">${n-1} cuotas de ${money2(mc)} ya suman más que ${money2(T.tot)}${T.est?' (monto a financiar estimado)':''}.</span>`}
/* total que se reparte en las cuotas: el del cronograma si ya existe; si no, precio − separación − inicial emitidas */
function mcTotal(lid){const cu=V.cuo.filter(q=>q.lote_id===lid);if(cu.length)return {tot:Math.round(cu.reduce((a,q)=>a+Number(q.monto),0)*100)/100,cu};
  const l=V.lot.find(x=>x.id===lid)||{};return {tot:Math.round((Number(l.precio)-(l.req_separacion?siSum(lid,'Separacion'):0)-(l.req_inicial?siSum(lid,'Inicial'):0))*100)/100,est:!!(l.req_separacion||l.req_inicial),cu}}
/* cuotas 1..n-1 = monto de cuota; la última = el restante */
/* cuotas cerradas (vb_022): se quedan con lo pagado y lo que les faltó se suma a la última */
function qCerAj(cu,M){const o=M.slice();let d=0;cu.forEach((q,i)=>{if(q.cerrada&&i<cu.length-1){d+=o[i]-Number(q.monto);o[i]=Number(q.monto)}});if(d)o[o.length-1]=Math.round((o[o.length-1]+d)*100)/100;return o}
function mcPlan(tot,n,mc){const t=Math.round(tot*100),m=Math.round(mc*100);return Array.from({length:n},(_,i)=>(i===n-1?t-m*(n-1):m)/100)}
async function saveModLot(){
  const f=$('#vpf'),lid=f.dataset.id,mod=gv('vm-mod'),n=num(gv('vm-n')),hs=$('#vm-hs').checked,hi=$('#vm-hi').checked,mc=num(gv('vm-mc'));let ok=true;
  const pc=V.v21&&mod==='Financiado'&&$('#vm-pc')?Number(gv('vm-pc'))||1:1,nCu=V.cuo.filter(q=>q.lote_id===lid).length,l0=V.lot.find(x=>x.id===lid)||{},pc0=Number(l0.partes_cuota)||1;
  ['vm-mod','vm-n','vm-mc','vm-si','vm-pc'].forEach(i=>{const e=$('#e-'+i);if(e)e.textContent=''});
  if(pc>1&&nCu){if(nCu%pc){setErr('vm-pc','El cronograma tiene '+nCu+' pagos: no se reparten exacto en '+pc+' partes por cuota.');ok=false}
    else if(n!==nCu/pc){setErr('vm-n','Con '+nCu+' pagos en '+pc+' partes son '+(nCu/pc)+' cuotas: escribe '+(nCu/pc)+'.');ok=false}}
  if(!mod){setErr('vm-mod','Elige la modalidad.');ok=false}
  {const q=[...(!hs&&siBols(lid,'Separacion').length?['separación']:[]),...(!hi&&siBols(lid,'Inicial').length?['inicial']:[])];
   if(q.length){setErr('vm-si','Ya hay boletas de '+q.join(' e ')+': no se puede desmarcar.');ok=false}}
  if(mod==='Contado'&&V.cuo.some(q=>q.lote_id===lid)){setErr('vm-mod','Este lote ya tiene cronograma: quítalo primero en Cobranza para pasarlo al contado.');ok=false}
  if(mod==='Financiado'&&!(n>=1&&n<=120&&Number.isInteger(n))){setErr('vm-n','Escribe un número entero de cuotas (1 a 120).');ok=false}
  const T=mcTotal(lid),usaMc=mod==='Financiado'&&n>1&&Number.isInteger(n);
  if(usaMc){if(!gv('vm-mc'))setErr('vm-mc','Falta el monto de cuota.'),ok=false;
    else if(!(mc>0)||Math.round(mc*100)!==mc*100)setErr('vm-mc','Escribe un monto mayor a 0 con hasta 2 decimales.'),ok=false;
    else{const nn=(pc>1&&T.cu.length?Math.ceil(T.cu.length/pc):T.cu.length)||n,money2=v=>lm(V.lot.find(x=>x.id===lid),v);if(!(T.tot-mc*(nn-1)>0.001))setErr('vm-mc',`Con ${nn-1} cuotas de ${money2(mc)} se pasa de ${money2(T.tot)}${T.cu.length?' (total del cronograma)':''}: baja el monto de cuota.`),ok=false}}
  if(!ok)return;
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const r=await sb.from('vb_lotes').update({modalidad:mod,n_cuotas:mod==='Financiado'?n:null,req_separacion:hs,req_inicial:hi,monto_cuota:usaMc?mc:null,...(V.v21?{partes_cuota:pc>1?pc:null}:{})}).eq('id',lid).select().single();
  if(r.error){btn.disabled=false;btn.textContent='Guardar';toast(r.error.code==='42703'||r.error.code==='PGRST204'?'Falta ejecutar en Supabase el SQL '+(/monto_cuota/.test(r.error.message||'')?'vb_014':'vb_013')+'.':dbErr(r.error));return}
  /* con cronograma: las cuotas 1..n-1 pasan al monto de cuota y la última queda con el restante */
  /* cuota en partes: el cronograma que ya existe se agrupa en orden (vb_021) */
  if(V.v21&&nCu&&pc!==pc0){const g=await sb.rpc('vb_cuotas_partes',{p_lote:lid,p_partes:pc});
    if(g.error){btn.disabled=false;btn.textContent='Guardar';toast('Se guardó la modalidad, pero no se pudo agrupar el cronograma: '+dbErr(g.error));return}
    V.cuo=V.cuo.filter(q=>q.lote_id!==lid).concat(g.data||[])}
  let recal=false;if(usaMc&&pc>1&&T.cu.length>1){
    /* cada cuota del contrato = monto de cuota (la última, el restante), repartido en sus partes; la última parte lleva los céntimos */
    const cu=V.cuo.filter(q=>q.lote_id===lid).sort((a,b)=>a.nro-b.nro),G=Math.ceil(cu.length/pc),M=mcPlan(T.tot,G,mc);
    const tg=qCerAj(cu,cu.map((q,i)=>{const g=Math.floor(i/pc),np=Math.min(pc,cu.length-g*pc),j=i-g*pc,c=Math.round(M[g]*100),b=Math.floor(c/np);return (j===np-1?c-b*(np-1):b)/100}));
    const by=new Map();cu.forEach((q,i)=>{if(Math.abs(Number(q.monto)-tg[i])>0.001){const k=tg[i].toFixed(2);if(!by.has(k))by.set(k,[]);by.get(k).push(q.id)}});
    for(const [k,ids] of by){const u=await sb.from('vb_cuotas').update({monto:Number(k)}).in('id',ids).select();
      if(u.error){btn.disabled=false;btn.textContent='Guardar';toast('Se guardó el monto, pero no se pudo recalcular el cronograma: '+dbErr(u.error));return}
      V.cuo=V.cuo.map(q=>(u.data||[]).find(x=>x.id===q.id)||q)}
    recal=by.size>0}
  else if(usaMc&&T.cu.length>1){const cu=T.cu.slice().sort((a,b)=>a.nro-b.nro),M=qCerAj(cu,mcPlan(T.tot,cu.length,mc));
    /* las cuotas cerradas (vb_022) conservan su monto; lo que les faltó sigue en la última */
    const by=new Map();cu.forEach((q,i)=>{if(Math.abs(Number(q.monto)-M[i])>0.001){const k=M[i].toFixed(2);if(!by.has(k))by.set(k,[]);by.get(k).push(q.id)}});
    for(const [k,ids] of by){const u=await sb.from('vb_cuotas').update({monto:Number(k)}).in('id',ids).select();
      if(u.error){btn.disabled=false;btn.textContent='Guardar';toast('Se guardó el monto, pero no se pudo recalcular el cronograma: '+dbErr(u.error));return}
      V.cuo=V.cuo.map(q=>(u.data||[]).find(x=>x.id===q.id)||q)}
    recal=by.size>0}
  const i=V.lot.findIndex(x=>x.id===lid);if(i>=0)V.lot[i]=r.data;closePop();
  const sp=document.querySelector(`#mf .vm-txt[data-id="${lid}"]`);if(sp)sp.textContent=modTxt(r.data);
  const tg=document.querySelector(`#mf .vm-tag[data-id="${lid}"]`);if(tg)tg.innerHTML=lotPendTag(r.data);
  render();
  const hayCron=V.cuo.some(q=>q.lote_id===lid),mf=$('#mf');
  if(mf&&mf.dataset.kind==='vq'&&mf.dataset.id===lid)openCron(lid);
  else if(mf&&mf.dataset.ficha)verCli(mf.dataset.ficha,'lotes');
  toast('Datos de compra guardados'+(recal?'. Cronograma recalculado con el nuevo monto de cuota.':hayCron?'. Si cambió el número de cuotas, rehaz el cronograma en Cobranza.':''));
}
function cliLotOpts(pid){
  if(!pid)return '<option value="">Primero elige el proyecto</option>';
  const L=lotesDe(pid).filter(x=>!x.v||x.v.estado==='Disponible');
  if(!L.length)return '<option value="">No hay lotes libres en este proyecto</option>';
  return '<option value="">Elige el lote</option>'+L.map(x=>`<option value="${x.v?x.v.id:''}" ${x.v?'':'disabled'}>${esc((x.z?zLbl(x.t,x.z)+' · ':'')+'Lote '+x.l)}${x.v?'':' (sin datos)'}</option>`).join('');
}
async function unlinkLot(lid,b){
  const l=V.lot.find(x=>x.id===lid);if(!l)return;
  if(V.bol.some(x=>x.lote_id===lid&&!x.anulada)){toast('El lote ya tiene boletas: no se puede quitar.');return}
  b.disabled=true;
  const r=await sb.from('vb_lotes').update({estado:'Disponible',cliente_id:null,pagado_previo:0}).eq('id',lid).select().single();
  if(r.error){b.disabled=false;toast(dbErr(r.error));return}
  const i=V.lot.findIndex(x=>x.id===lid);V.lot[i]=r.data;b.closest('div').remove();toast('Lote liberado');render();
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
  const rb=$('#v-rep-box');if(rb)rb.style.display=ty==='RUC'?'contents':'none';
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
  const mail=gv('v-mail').toLowerCase();if(mail&&!RX_MAIL.test(mail)){setErr('v-mail','Escribe un email válido (ejemplo: nombre@gmail.com).');ok=false}
  let cony=false,cnom='',cdni='';
  if(ty!=='RUC'){
    const cv=gv('v-cony');if(!cv){setErr('v-cony','Indica si tiene cónyuge.');ok=false}
    cony=cv==='si';
    if(cony){cnom=U(gv('v-cnom'));cdni=gv('v-cdni').replace(/\D/g,'');
      if(cnom.length<3){setErr('v-cnom','Escribe los apellidos y nombres del cónyuge.');ok=false}
      if(!/^\d{8}$/.test(cdni)){setErr('v-cdni','Escribe un DNI de 8 dígitos.');ok=false}else if(cdni===doc){setErr('v-cdni','El DNI del cónyuge no puede ser el mismo del cliente.');ok=false}}
  }
  let rnom='',rdni='',rcar='';
  if(ty==='RUC'){rnom=U(gv('v-rnom'));rdni=gv('v-rdni').replace(/\D/g,'');rcar=U(gv('v-rcar'));
    if(rnom.length<3){setErr('v-rnom','Escribe los apellidos y nombres del representante legal.');ok=false}
    if(!/^\d{8}$/.test(rdni)){setErr('v-rdni','Escribe el DNI de 8 dígitos del representante.');ok=false}}
  /* un cliente que ya tiene historia (boletas o fue dueño de un lote, p. ej. desistió) no necesita un lote nuevo */
  const hasLot=id&&(V.lot.some(l=>l.cliente_id===id)||V.bol.some(b=>b.cliente_id===id)||V.duen.some(x=>x.cliente_id===id)),lpid=gv('v-proy'),lid=gv('v-lote');
  if(!hasLot&&!lpid){setErr('v-proy','Elige el proyecto del lote que compra.');ok=false}
  if((!hasLot||lpid)&&!lid){setErr('v-lote',lpid?'Elige el lote.':'Primero elige el proyecto.');ok=false}
  if(!ok){const e=f.querySelector('.err:not(:empty)');if(e)e.scrollIntoView({block:'center',behavior:'smooth'});return}
  const data={tipo_doc:ty,num_doc:doc,nombres:nom,direccion:dir,departamento:gv('v-dep'),provincia:gv('v-prov'),distrito:gv('v-dist'),telefono:tel,email:mail||null,
    tiene_conyuge:ty==='RUC'?false:cony,conyuge_nombre:cony?cnom:null,conyuge_dni:cony?cdni:null,activo:id?gv('v-act')==='1':true,...(ty==='RUC'||V.v18?{rep_nombre:rnom||null,rep_dni:rdni||null,rep_cargo:rnom?(rcar||null):null}:{}),...($('#v-prueba')?{prueba:$('#v-prueba').checked,prueba_ver:$('#v-prueba').checked&&$('#v-pver').checked}:{})};
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const r=id?await sb.from('vb_clientes').update(data).eq('id',id).select().single():await sb.from('vb_clientes').insert(data).select().single();
  if(r.error){btn.disabled=false;btn.textContent='Guardar';const m=/prueba/.test(r.error.message||'')?'Falta ejecutar en Supabase el SQL vb_016 (modo prueba).':/rep_/.test(r.error.message||'')?'Falta ejecutar en Supabase el SQL vb_018 (carga masiva).':dbErr(r.error);if(r.error.code==='23505')setErr('v-doc',m);toast(m);return}
  const k=V.cli.findIndex(x=>x.id===r.data.id);if(k>=0)V.cli[k]=r.data;else V.cli.push(r.data);
  if(lid){const u=await sb.from('vb_lotes').update({cliente_id:r.data.id,estado:'Separado'}).eq('id',lid).is('cliente_id',null).select();
    const ud=u.data?[].concat(u.data):[];
    if(u.error||!ud.length){toast(u.error?dbErr(u.error):'El lote ya fue tomado por otro cliente. Elige otro.');f.dataset.id=r.data.id;btn.disabled=false;btn.textContent='Guardar';setErr('v-lote','Ese lote ya no está libre.');await loadAll();return}
    const i=V.lot.findIndex(x=>x.id===lid);V.lot[i]=ud[0]}
  if(f.dataset.pend!==''){V.pend.splice(Number(f.dataset.pend),1);lsSet('vb_imp_pend',V.pend)}
  const back=f.dataset.back==='ve';closeModal();toast(id?'Cliente actualizado':'Cliente agregado');render();
  if(back&&V.draft){V.draft.cli=cliOpt(r.data);openEmit(V.draft)}
}
async function delCli(id){
  const r=await sb.from('vb_clientes').delete().eq('id',id);
  if(r.error){toast(r.error.code==='23503'?'No se puede eliminar: el cliente ya tiene boletas o lotes. Márcalo como Inactivo.':dbErr(r.error));return}
  V.cli=V.cli.filter(x=>x.id!==id);closeModal();toast('Cliente eliminado');render();
}
function verCli(id,pane){
  const c=cliBy(id);if(!c)return;const r=cliRes(c);pane=pane||'datos';
  const dat=[['Documento',esc(c.tipo_doc+' '+c.num_doc)],[c.tipo_doc==='RUC'?'Razón social':'Apellidos y nombres','<b>'+esc(c.nombres)+'</b>'],['Dirección',c.direccion?esc(c.direccion):'<span class="pill c">Falta</span>'],
   ['Distrito, provincia y departamento',c.distrito?esc([c.distrito,c.provincia,c.departamento].join(', ')):'<span class="pill c">Falta</span>'],['Teléfono',c.telefono?esc(c.telefono):'<span class="pill c">Falta</span>'],['Email',c.email?esc(c.email):'<span class="small">No tiene</span>']];
  if(c.tipo_doc==='DNI')dat.push(['Cónyuge',c.tiene_conyuge?esc(c.conyuge_nombre+' · DNI '+c.conyuge_dni):c.tiene_conyuge==null?'<span class="pill c">Falta indicar</span>':'No tiene']);
  if(c.tipo_doc==='RUC')dat.push(['Representante legal',c.rep_nombre?esc(c.rep_nombre+(c.rep_dni?' · DNI '+c.rep_dni:'')+(c.rep_cargo?' · '+c.rep_cargo:'')):'<span class="pill c">Falta</span>']);
  dat.push(['Estado',c.activo?'<span class="pill ok">Activo</span>':'<span class="pill b">Inactivo</span>'],['Lotes',r.L.length?r.L.map(lotLine).join(''):'<span class="small">Sin lote vinculado.</span>']);
  const rg=regalosDe(c);dat.push(['Regalos recibidos (Kardex)',rg.length?rg.map(g=>`<div class="small">${fdate(g.fecha)} · ${esc(g.prod)} × ${g.q}${g.lote?' · '+esc((g.proy?g.proy+' ':'')+g.lote):''}</div>`).join(''):'<span class="small">Ninguno.</span>']);
  const lots=r.L.length?r.L.map(l=>{const pg=abonado(l.id),cu=V.cuo.filter(q=>q.lote_id===l.id),C_=cu.length?cuoCnt(l.id):{n:0,np:0,nv:0},venc=C_.nv,np=C_.np;
    return `<div class="vc-lot"><div class="row"><b>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))}</b>${estPill(l.estado)}</div>
     <div class="vc-nums"><div><span>Precio</span><b class="mono">${lm(l,l.precio)}</b></div><div><span>Pagado</span><b class="mono">${lm(l,pg)}</b></div><div><span>Saldo</span><b class="mono">${lm(l,Math.max(0,Number(l.precio)-pg))}</b></div></div>${lotMon(l)==='USD'?`<div class="row"><span class="small">Contrato en dólares${Number(l.tc)>0?' · T.C. '+Number(l.tc).toFixed(3):''}</span>${Number(l.tc)>0?'':'<span class="pill c">Falta: tipo de cambio</span>'}</div>`:''}${Number(l.pagado_previo)>0?`<div class="row"><span class="small">Pagado sin boleta: <b>${lm(l,l.pagado_previo)}</b>${l.pagado_previo_nota?' · '+esc(l.pagado_previo_nota):''}</span></div>`:''}
     ${siTipos(l).length?`<div class="row"><span>${siHtml(l)}</span></div>`:''}<div class="row"><span>Modalidad: <b>${esc(modTxt(l))}</b></span><button type="button" class="btn sm" data-act="v-modlot" data-id="${l.id}">📝 ${l.modalidad?'Cambiar modalidad':'Definir modalidad'}</button></div>
     <div class="row"><span>Escritura: ${tieneEsc(l)?'<b>registrada</b>':Number(l.precio)>0&&pg>=Number(l.precio)-0.005?'<b style="color:var(--hi)">pendiente (lote pagado)</b>':'aún no'}</span></div>
     ${duenosHtml(l.id)}${(M_=>M_.tot>0.005?`<div class="row"><span>Mora: <b>${money2(M_.tot)}</b> · pagada ${money2(M_.pag)} · <b style="color:${M_.pend>0.005?'var(--bad)':'var(--ok)'}">pendiente ${money2(M_.pend)}</b></span></div>`:'')(moraLote(l.id))}<div class="row"><span>${cu.length?`Cronograma: ${np}/${C_.n} cuotas pagadas${venc?` · <span style="color:var(--bad)">${venc} vencida${venc>1?'s':''}</span>`:''}`:'Sin cronograma'}</span>${cu.length?`<button type="button" class="btn sm" data-act="v-cronpop" data-id="${l.id}">Ver cronograma</button>`:`<button type="button" class="btn sm" data-act="v-cron" data-id="${l.id}">Generar cronograma</button>`}</div></div>`}).join('')
    :'<div class="empty"><b>Sin lote vinculado</b><span>Agrégale un lote con «Editar».</span></div>';
  /* lotes de los que desistió (fue dueño anterior) */
  const des=V.duen.filter(x=>x.cliente_id===id).map(x=>V.lot.find(l=>l.id===x.lote_id)).filter(Boolean);
  const lotsDes=des.length?`<div class="vc-lot"><div class="row"><b>Lotes de los que desistió</b></div>${des.map(l=>`<div class="row"><span>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))}</span><span class="pill b">Desistió</span></div>`).join('')}</div>`:'';
  const B=BV().filter(b=>b.cliente_id===id);
  const bols=B.length?`<div class="scroll"><table data-nofit="1"><thead><tr><th>Boleta</th><th>Tipo</th><th class="n">Fecha</th><th class="n">Total</th><th>Estado</th><th></th></tr></thead><tbody>${B.map(b=>`<tr><td class="mono">${esc(bolNum(b))}${b.comprobante==='Factura'?'<span class="small">Factura</span>':''}</td><td>${esc(tipoLbl(b.tipo))}${desPill(b)}</td><td class="n">${fdate(b.fecha_emision)}</td><td class="n">${bm(b)}</td><td>${solPill(b)}</td><td class="act"><button type="button" class="btn sm" data-act="v-ver-bol" data-id="${b.id}">Ver</button></td></tr>`).join('')}</tbody></table></div>`
    :'<div class="empty"><b>Sin boletas</b></div>';
  const cob=`<div class="vc-nums" style="margin-bottom:10px"><div><span>Precio de sus lotes</span><b class="mono">${r.fm(r.pr)}</b></div><div><span>Pagado</span><b class="mono" style="color:var(--ok)">${r.fm(r.pg)}</b></div><div><span>Saldo</span><b class="mono">${r.fm(r.saldo)}</b></div></div>
    <p class="hint" style="margin:0 0 10px">${r.venc?`<span style="color:var(--bad)">Tiene ${r.venc} cuota${r.venc>1?'s':''} vencida${r.venc>1?'s':''}.</span>`:'Sin cuotas vencidas.'} ${r.nb} boleta${r.nb===1?'':'s'} vigente${r.nb===1?'':'s'}.</p>
    ${r.L.length?`<button type="button" class="btn primary" data-act="v-go-cob" data-id="${id}">Ver su cobranza en Ventas y boletas</button>`:''}`;
  const T=[['datos','Datos'],['lotes','Lotes y modalidad ('+r.L.length+')'],['boletas','Boletas ('+B.length+')'],['cobranza','Cobranza']];
  const body=`<div class="vc-top full" style="grid-column:1/-1"><div class="vc-av" aria-hidden="true">${esc(ini2(c.nombres))}</div><div class="vc-who"><b>${esc(c.nombres)}</b><span class="mono">${esc(c.tipo_doc)} ${esc(c.num_doc)}</span>${cliFaltaTag(c)}</div>${r.venc?`<span class="pill c">${r.venc} vencida${r.venc>1?'s':''}</span>`:''}</div>
   <div class="vc-tabs" role="tablist">${T.map(([k,n])=>`<button type="button" class="btn sm" role="tab" aria-selected="${pane===k}" data-act="v-ftab" data-id="${k}">${esc(n)}</button>`).join('')}</div>
   <div class="vc-pane" data-pane="datos" ${pane==='datos'?'':'hidden'}><dl class="dl">${dat.map(([l,v])=>`<dt>${l}</dt><dd>${v}</dd>`).join('')}</dl></div>
   <div class="vc-pane" data-pane="lotes" ${pane==='lotes'?'':'hidden'}>${lots}${lotsDes}</div>
   <div class="vc-pane" data-pane="boletas" ${pane==='boletas'?'':'hidden'}>${bols}</div>
   <div class="vc-pane" data-pane="cobranza" ${pane==='cobranza'?'':'hidden'}>${cob}</div>`;
  openModal('Ficha del cliente',body,`${V.v20?`<button type="button" class="btn" data-act="v-hist" data-k="cli" data-id="${id}">Historial</button>`:''}${r.L.length?`<button type="button" class="btn" data-act="v-go-cob" data-id="${id}">Ver cronograma en Cobranza</button>`:''}<button type="button" class="btn primary" data-act="v-edit-cli" data-id="${id}">Editar</button>`);
  $('#mf').dataset.ficha=id;
}
function fichaTab(k){
  document.querySelectorAll('#mf .vc-pane').forEach(p_=>p_.hidden=p_.dataset.pane!==k);
  document.querySelectorAll('#mf .vc-tabs [data-act="v-ftab"]').forEach(b_=>b_.setAttribute('aria-selected',String(b_.dataset.id===k)));
}

/* ---------- Pieza 2: proyectos y lotes (datos de venta) ----------
   Los proyectos y su lista de lotes vienen de "Proyectos y lotes" de Control.
   Aquí solo se agregan: código, local y descripción para la boleta (vb_proyectos)
   y área, precio, estado y cliente de cada lote (vb_lotes). */
const money2=n=>'S/ '+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
/* monedas: cada lote tiene la suya (la del contrato, S/ o US$) y cada comprobante también */
const SIM=m=>m==='USD'?'US$ ':'S/ ';
const moneyM=(n,m)=>SIM(m)+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const lotMon=l=>l&&l.moneda==='USD'?'USD':'PEN';
const lm=(l,n)=>moneyM(n,lotMon(l));
const bm=b=>moneyM(b.total,b.moneda==='USD'?'USD':'PEN');
/* a soles con el tipo de cambio del contrato del lote (null si el lote en US$ no tiene T.C.) */
const aSoles=(l,n)=>lotMon(l)==='USD'?(Number(l.tc)>0?Number(n||0)*Number(l.tc):null):Number(n||0);
/* comprobante en soles: los de S/ tal cual; los de US$ con su equivalente o con el T.C. del lote */
const bolS=b=>{if(b.moneda!=='USD')return Number(b.total);const l=V.lot.find(x=>x.id===b.lote_id);
  if(l&&lotMon(l)==='PEN'&&b.equiv_lote!=null)return Number(b.equiv_lote);return l&&Number(l.tc)>0?Number(b.total)*Number(l.tc):null};
/* totales por moneda de una lista [monto, lote]: S/, US$ y el equivalente total en S/ */
function totMon(items){const o={PEN:0,USD:0,eq:0,sinTc:0};items.forEach(([n,l])=>{const v=Number(n||0);o[lotMon(l)]+=v;const s_=aSoles(l,v);if(s_==null){if(v)o.sinTc++}else o.eq+=s_});return o}
/* KPI: si todo es en soles, el monto; si hay dólares, el equivalente en S/ y abajo el detalle */
const kpiMon=(o,sub)=>o.USD?{v:moneyM(o.eq,'PEN'),s:moneyM(o.PEN,'PEN')+' + '+moneyM(o.USD,'USD')+' · total en S/ al T.C. de cada contrato'+(o.sinTc?' ('+o.sinTc+' sin T.C.)':'')}:{v:moneyM(o.PEN,'PEN'),s:sub||''};
/* proyectos marcados «de prueba» en Control: no entran en cobranza, resumen, Excel ni avisos */
const esPrueba=pid=>{const p=S.proyectos.find(x=>x.id===pid);return !!(p&&p.prueba)};
/* modo prueba: un registro es de prueba si su proyecto, la empresa del proyecto o el cliente están marcados «Prueba».
   Sus boletas nunca se envían a SUNAT ni entran en totales; se ven solo si todos los marcados tienen «Mostrar sus registros». */
const empPrueba=pid=>{const p=S.proyectos.find(x=>x.id===pid),e=p&&p.empresaId&&window.EMP?EMP.get(p.empresaId):null;return e&&e.prueba?e:null};
function prSrc(pid,cid){const o=[],p=S.proyectos.find(x=>x.id===pid),e=empPrueba(pid),c=cid&&cliBy(cid);
  if(p&&p.prueba)o.push(!!p.pruebaVer);if(e)o.push(!!e.pruebaVer);if(c&&c.prueba)o.push(!!c.prueba_ver);return o}
const esPruebaPC=(pid,cid)=>prSrc(pid,cid).length>0;
const ocultoPC=(pid,cid)=>prSrc(pid,cid).some(v=>!v);
const bolPrueba=b=>esPruebaPC(b.proyecto_id,b.cliente_id);
const lotPrueba=l=>esPruebaPC(l.proyecto_id,l.cliente_id);
const BV=()=>V.bol.filter(b=>!ocultoPC(b.proyecto_id,b.cliente_id));
const prPill='<span class="pill m" title="Registro de prueba: no se envía a SUNAT ni entra en totales">Prueba</span>';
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
  if(!S.proyectos.length)return `<div class="empty"><b>Aún no hay proyectos en Control</b><span>Primero registra el proyecto y su lista de lotes en la pestaña «Proyectos». Aquí se completan los datos de venta y el cliente de cada lote.</span><button class="btn primary" data-act="v-go-proy">Ir a la pestaña Proyectos</button></div>`;
  const ps=S.proyectos.slice().sort((a,b)=>cmpTxt(a.nombre,b.nombre));
  if(!V.pid||!ps.some(p=>p.id===V.pid))V.pid=(ps.find(p=>ldet(p).length)||ps[0]).id;
  const rows=ps.map(p=>{const vp=vpOf(p.id),L=lotesDe(p.id),c={Disponible:0,Separado:0,Vendido:0};let sin=0;L.forEach(x=>x.v?c[x.v.estado]++:sin++);
    return `<tr><td class="wrap"><b>${esc(p.nombre)}</b>${vp?`<span class="small">${esc(vp.descripcion)}</span>`:''}</td><td class="mono">${vp?esc(vp.codigo):''}${vp?(vp.serie?`<span class="small">Serie ${esc(vp.serie)} · última ${vp.ultimo_correlativo||0}</span>`:' <span class="pill c" title="Complétala con «Editar»">Falta: serie</span>'):''}${vp&&V.v19?(vp.mora_dia==null?' <span class="pill c" title="Complétala con «Editar»">Falta: mora por día</span>':`<span class="small">Mora ${money2(vp.mora_dia)} por día</span>`):''}</td><td>${vp?esc(vp.local):''}</td>
     <td class="n">${L.length}</td><td class="n">${c.Disponible}</td><td class="n">${c.Separado}</td><td class="n">${c.Vendido}</td><td class="n">${sin?`<span class="pill m">${sin}</span>`:'0'}</td>
     <td>${!vp?'<span class="pill m">Falta configurar</span>':vp.activo?'<span class="pill ok">Activo</span>':'<span class="pill b">Inactivo</span>'}</td>
     <td class="act"><button class="btn sm" data-act="v-cfg-proy" data-id="${p.id}">${vp?'Editar':'Configurar'}</button><button class="btn sm" data-act="v-sel-proy" data-id="${p.id}">Ver lotes</button></td></tr>`}).join('');
  const tbl=`<div class="card"><h2>Proyectos</h2><p class="hint" style="margin:0 0 8px">El código, el local y la descripción salen en la boleta. Cada proyecto emite con su propia serie y numeración. Para emitir boletas, el proyecto debe estar configurado y activo.</p><div class="scroll"><table><thead><tr><th>Proyecto</th><th>Código</th><th>Local</th><th class="n">Lotes</th><th class="n">Disponibles</th><th class="n">Separados</th><th class="n">Vendidos</th><th class="n">Sin datos</th><th>Estado</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  return tbl+vLotes(V.pid);
}
function vLotes(pid){
  const p=S.proyectos.find(x=>x.id===pid);if(!p)return '';
  const L=lotesDe(pid);
  const popts=S.proyectos.slice().sort((a,b)=>cmpTxt(a.nombre,b.nombre)).map(x=>`<option value="${x.id}" ${x.id===pid?'selected':''}>${esc(x.nombre)}</option>`).join('');
  const head=`<div class="toolbar"><div class="grp"><select class="cell-in" style="width:auto;max-width:100%;text-align:left" data-act-in="vpid" aria-label="Proyecto">${popts}</select>
    <select class="cell-in" style="width:auto;text-align:left" data-act-in="vfest" aria-label="Estado del lote"><option value="">Todos los estados</option>${[...ESTADOS,'Sin datos'].map(e=>`<option ${V.fest===e?'selected':''}>${e}</option>`).join('')}</select></div>
    <div class="grp">${L.some(x=>!x.v)?`<button class="btn" data-act="v-lot-bulk" data-id="${pid}">Completar lotes sin datos</button>`:''}</div></div>`;
  if(!L.length)return `<div class="card"><h2>Lotes · ${esc(p.nombre)}</h2><div class="empty"><b>Este proyecto aún no tiene su lista de lotes</b><span>Regístrala en la pestaña «Proyectos» (botón «Registrar lotes» del proyecto).</span><button class="btn primary" data-act="v-go-proy">Ir a la pestaña Proyectos</button></div></div>`;
  const list=L.filter(x=>!V.fest||(V.fest==='Sin datos'?!x.v:x.v&&x.v.estado===V.fest));
  const rows=list.map(x=>{const v=x.v,cl=v&&v.cliente_id&&cliBy(v.cliente_id);
    const warn=x.escritura&&(!v||v.estado!=='Vendido')?' <span class="pill a" title="Este lote tiene escritura registrada en Control">Con escritura</span>':x.escritura?' <span class="pill b">Con escritura</span>':v&&v.cliente_id&&Number(v.precio)>0&&saldoLote(v)<=0.005&&!esPrueba(pid)?' <span class="pill a" title="El lote está pagado y aún no tiene escritura en Control">Pagado sin escritura</span>':'';
    return `<tr><td class="wrap"><b>${esc(zLbl(x.t,x.z)==='Sin manzana ni etapa'?'':zLbl(x.t,x.z)+' · ')}Lote ${esc(x.l)}</b>${warn}</td><td class="n">${v?esc(Number(v.area).toLocaleString('en-US',{maximumFractionDigits:2}))+' m²':''}</td><td class="n">${v?lm(v,v.precio):''}</td>
     <td>${v?estPill(v.estado):'<span class="pill m">Sin datos</span>'}</td><td class="wrap">${cl?`<button type="button" class="btn sm ghost" style="text-align:left;padding:2px 6px" data-act="v-ver-cli" data-id="${cl.id}" title="Ver ficha en Clientes">${esc(cl.nombres)}</button><span class="small mono">${esc(cl.num_doc)}</span>`:'<span class="small">Sin cliente</span>'}</td>
     <td class="act"><button class="btn sm" data-act="v-edit-lot" data-id="${esc(x.k)}">${v?'Editar':'Completar'}</button></td></tr>`}).join('');
  return `<div class="card"><h2>Lotes · ${esc(p.nombre)}</h2>${head}${rows?`<div class="scroll" style="margin-top:10px"><table><thead><tr><th>Lote</th><th class="n">Área</th><th class="n">Precio total</th><th>Estado</th><th>Cliente</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="hint">No hay lotes con ese estado.</p>'}</div>`;
}
function openProy(pid){
  const p=S.proyectos.find(x=>x.id===pid);if(!p)return;const vp=vpOf(pid)||{activo:true,descripcion:'VENTA DE LOTE DEL PROYECTO '+U(p.nombre)};
  const lo=`<option value="">Elige el local</option>`+LOCALES.map(l=>`<option ${vp.local===l?'selected':''}>${l}</option>`).join('')+(vp.local&&!LOCALES.includes(vp.local)?`<option selected>${esc(vp.local)}</option>`:'');
  const body=`<div class="fld full"><label>Proyecto (viene de Proyectos y lotes)</label><div><b>${esc(p.nombre)}</b></div></div>`+
   fld('vp-cod',req('Código del producto'),`<input id="vp-cod" maxlength="10" value="${esc(vp.codigo||'')}" autocomplete="off" style="text-transform:uppercase">`,'Como en Defontana, por ejemplo LTY001. Sale en la columna Código de la boleta.')+
   fld('vp-loc',req('Local'),`<select id="vp-loc">${lo}</select>`)+
   (()=>{const usada=vp.serie&&V.bol.some(b=>b.serie===vp.serie&&b.proyecto_id===pid&&!b.externa);
     return fld('vp-serie',req('Serie de boletas')+(vpOf(pid)&&!vp.serie?' <span class="pill c">Falta</span>':''),`<input id="vp-serie" maxlength="4" value="${esc(vp.serie||'')}" autocomplete="off" style="text-transform:uppercase" ${usada?'readonly':''}>`,
       usada?'Ya emitió boletas con esta serie: no se cambia. Última: '+(vp.ultimo_correlativo||0)+'.':'B y 3 letras o números (ejemplo B002), una distinta por proyecto. No uses la B001 de Defontana. Si la serie ya tiene boletas, sigue desde la última.')})()+
   (V.v19?fld('vp-mora',req('Mora por día (S/)')+(vpOf(pid)&&vp.mora_dia==null?' <span class="pill c">Falta</span>':''),`<input id="vp-mora" type="number" min="0" step="0.01" inputmode="decimal" value="${vp.mora_dia==null?'':esc(vp.mora_dia)}">`,'Por cada día de atraso de una cuota (también en lotes en US$). Pon 0 si el proyecto no cobra mora.'):'')+
   fld('vp-des',req('Descripción en la boleta'),`<input id="vp-des" maxlength="120" value="${esc(vp.descripcion||'')}" autocomplete="off" style="text-transform:uppercase">`,'Sale en el detalle de la boleta.',true)+
   fld('vp-act',req('Estado'),`<select id="vp-act"><option value="1" ${vp.activo?'selected':''}>Activo</option><option value="0" ${!vp.activo?'selected':''}>Inactivo</option></select>`,'Solo los proyectos activos aparecen al emitir boletas.');
  openModal(vpOf(pid)?'Editar datos de venta':'Configurar proyecto para la venta',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`);
  const f=$('#mf');f.dataset.kind='vp';f.dataset.id=pid;
}
/* una serie pertenece a un solo proyecto (también si otro proyecto ya tiene boletas con ella) */
function serieOcupada(serie,pid){
  const o=V.proy.find(x=>x.proyecto_id!==pid&&x.serie===serie);if(o)return 'La serie '+serie+' ya pertenece al proyecto '+projName(o.proyecto_id)+'. Usa otra.';
  const b=V.bol.find(x=>x.serie===serie&&x.proyecto_id!==pid);if(b)return 'La serie '+serie+' ya tiene boletas del proyecto '+projName(b.proyecto_id)+'. Usa otra.';
  return ''}
async function saveProy(){
  clearErrs();let ok=true;const f=$('#mf'),pid=f.dataset.id;
  const cod=U(gv('vp-cod')),loc=gv('vp-loc'),des=U(gv('vp-des'));
  if(!cod){setErr('vp-cod','Escribe el código del producto.');ok=false}else if(!/^[A-Z0-9]{3,10}$/.test(cod)){setErr('vp-cod','Usa de 3 a 10 letras o números, sin espacios (ejemplo: LTY001).');ok=false}
  else if(V.proy.some(x=>x.proyecto_id!==pid&&x.codigo===cod)){setErr('vp-cod','Ese código ya lo usa otro proyecto.');ok=false}
  if(!loc){setErr('vp-loc','Elige el local.');ok=false}
  const serie=U(gv('vp-serie'));
  if(!serie){setErr('vp-serie','Escribe la serie de boletas del proyecto.');ok=false}
  else if(!/^B[A-Z0-9]{3}$/.test(serie)){setErr('vp-serie','La serie es B y 3 letras o números (ejemplo B002).');ok=false}
  else if(serie==='B001'){setErr('vp-serie','B001 es la serie de Defontana. Usa otra (ejemplo B002).');ok=false}
  else if(serieOcupada(serie,pid)){setErr('vp-serie',serieOcupada(serie,pid));ok=false}
  if(des.length<10){setErr('vp-des','Escribe la descripción que saldrá en la boleta.');ok=false}
  const mo=$('#vp-mora')?String(gv('vp-mora')).trim():null,mv=mo==null?null:num(mo);
  if(mo!=null){if(mo===''){setErr('vp-mora','Escribe la mora por día (0 si no cobra mora).');ok=false}else if(!(mv>=0)||Math.round(mv*100)!==Math.round(mv*100*1e6)/1e6){setErr('vp-mora','Escribe un monto de 0 o más, con hasta 2 decimales.');ok=false}}
  if(!ok)return;
  const data={proyecto_id:pid,codigo:cod,local:loc,descripcion:des,serie,activo:gv('vp-act')==='1',...(mo!=null?{mora_dia:mv}:{})};
  const r=await busy(f,()=>sb.from('vb_proyectos').upsert(data).select().single(),mo!=null?'vb_019':'vb_017');if(!r)return;
  const k=V.proy.findIndex(x=>x.proyecto_id===pid);if(k>=0)V.proy[k]=r;else V.proy.push(r);
  V.pid=pid;closeModal();toast('Proyecto guardado');render();
}
/* guarda con el botón bloqueado; devuelve los datos o null */
async function busy(f,fn,sql){
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const r=await fn();
  if(r.error){btn.disabled=false;btn.textContent='Guardar';const m=r.error.code==='23505'?'Ya existe un registro con esos datos.':sql&&(r.error.code==='PGRST204'||r.error.code==='42703')?'Falta ejecutar en Supabase el SQL '+sql+'.':dbErr(r.error);toast(m);return null}
  return r.data;
}
const cliOpt=c=>c.num_doc+' · '+c.nombres;
/* dueños anteriores de un lote: los que desistieron (vb_lote_duenos) con sus comprobantes marcados «Desistida» */
function duenosDe(lid){
  const ids=[...new Set([...V.duen.filter(x=>x.lote_id===lid).map(x=>x.cliente_id),...V.bol.filter(b=>b.lote_id===lid&&b.desistida).map(b=>b.cliente_id)])];
  return ids.map(cid=>{const d=V.duen.find(x=>x.lote_id===lid&&x.cliente_id===cid)||{},c=cliBy(cid)||{},B=V.bol.filter(b=>b.lote_id===lid&&b.cliente_id===cid&&b.desistida&&!b.anulada);
    const t={};B.forEach(b=>{const m=b.moneda==='USD'?'USD':'PEN';t[m]=(t[m]||0)+Number(b.total)});
    const fs=B.map(b=>b.fecha_emision).sort();return {c,d,B,t,desde:d.desde||fs[0]||'',hasta:d.hasta||fs[fs.length-1]||''}}).sort((a,b)=>String(a.desde).localeCompare(String(b.desde)));
}
const duenosN=lid=>duenosDe(lid).length;
function duenosHtml(lid){
  const D=duenosDe(lid);if(!D.length)return '';
  return `<div class="vb-duen"><b>Dueños anteriores (${D.length})</b><span class="small"> · desistieron; sus comprobantes no suman al lote</span>${D.map(o=>`<div class="vb-drow"><div><b>${esc(o.c.nombres||'(cliente)')}</b><span class="small mono">${esc(o.c.num_doc||'')}</span></div>
   <div class="small">${o.desde?fdate(o.desde)+(o.hasta&&o.hasta!==o.desde?' al '+fdate(o.hasta):''):''} · ${esc(o.d.motivo||'Desistió')}${o.d.nota?' · '+esc(o.d.nota):''}</div>
   <div class="small">${o.B.length} comprobante${o.B.length===1?'':'s'}${Object.keys(o.t).length?' · '+Object.entries(o.t).map(([m,v])=>moneyM(v,m)).join(' + '):''}${o.c.id?` <button type="button" class="btn sm ghost" data-act="v-ver-cli" data-id="${o.c.id}">Ver ficha</button>`:''}</div></div>`).join('')}</div>`;
}
function openLot(k){
  const pid=V.pid,x=lotesDe(pid).find(y=>y.k===k);if(!x)return;
  const v=x.v||{estado:'Disponible'},cl=v.cliente_id&&cliBy(v.cliente_id);
  const body=`<div class="fld full"><label>Lote (viene de Proyectos y lotes)</label><div><b>${esc(projName(pid))} · ${esc(zLbl(x.t,x.z)==='Sin manzana ni etapa'?'':zLbl(x.t,x.z)+' · ')}Lote ${esc(x.l)}</b>${x.escritura?' <span class="pill b">Con escritura</span>':''}</div></div>`+
   fld('vl-area',req('Área (m²)'),`<input id="vl-area" type="number" min="0" step="0.01" inputmode="decimal" value="${v.area==null?'':esc(v.area)}">`)+
   fld('vl-precio',req('Precio total')+' <span id="vl-sim">('+SIM(lotMon(v)).trim()+')</span>',`<input id="vl-precio" type="number" min="0" step="0.01" inputmode="decimal" value="${v.precio==null?'':esc(v.precio)}">`,'Precio de venta del lote. Con él se calcula el saldo en Cobranza.')+
   (V.v18?fld('vl-mon',req('Moneda del contrato'),`<select id="vl-mon"><option value="PEN" ${lotMon(v)==='PEN'?'selected':''}>Soles (S/)</option><option value="USD" ${lotMon(v)==='USD'?'selected':''}>Dólares (US$)</option></select>`)+
    `<div id="vl-tc-box" style="display:contents">`+fld('vl-tc',req('Tipo de cambio del contrato')+(x.v&&lotMon(v)==='USD'&&!(Number(v.tc)>0)?' <span class="pill c">Falta</span>':''),`<input id="vl-tc" type="number" min="0" step="0.001" inputmode="decimal" value="${v.tc==null?'':esc(v.tc)}">`,'Soles por dólar. Sirve para el equivalente en S/ de los totales y para los pagos en otra moneda.')+`</div>`+
    (Number(v.pagado_previo)>0?fld('vl-ppn','Pagado sin boleta',`<input value="${esc(lm(v,v.pagado_previo))}" readonly tabindex="-1" style="background:var(--bg2,#f1f3f2);color:var(--ink2)">`,esc(v.pagado_previo_nota||'Pagos con sustento pero sin comprobante (contrato, voucher).'),true):''):'')+
   fld('vl-est','Estado (automático)',`<input id="vl-est" value="${esc(v.estado)}" readonly tabindex="-1" style="background:var(--bg2,#f1f3f2);color:var(--ink2)">`,'Disponible sin cliente; Separado al vincular un cliente; Vendido cuando el saldo llega a cero.')+
   `<div id="vl-cli-box" style="display:contents"></div>`+fld('vl-cli','Cliente (viene de Clientes)',`<input id="vl-cli" value="${cl?esc(cliOpt(cl)):'Sin cliente'}" readonly tabindex="-1" style="background:var(--bg2,#f1f3f2);color:var(--ink2)">`,cl?'Se cambia desde la ficha del cliente (pestaña Clientes).':'Para vincular un cliente, ábrelo en la pestaña Clientes y elige este proyecto y lote.',true)+(x.v?`<div class="full" style="grid-column:1/-1">${duenosHtml(x.v.id)}</div>`:'');
  openModal(x.v?'Editar lote':'Completar datos del lote',body,`${x.v&&V.v20?`<button type="button" class="btn" data-act="v-hist" data-k="lote" data-id="${x.v.id}">Actividad del lote</button>`:''}<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`);
  const f=$('#mf');f.dataset.kind='vl';f.dataset.id=k;lotSync();
}
function lotSync(){const b=$('#vl-cli-box');if(b)b.style.display=gv('vl-est')==='Disponible'?'none':'contents';
  const usd=gv('vl-mon')==='USD',t=$('#vl-tc-box');if(t)t.style.display=usd?'contents':'none';const s_=$('#vl-sim');if(s_&&$('#vl-mon'))s_.textContent='('+(usd?'US$':'S/')+')'}
const cliFromTxt=t=>{const d=String(t||'').split('·')[0].replace(/\D/g,'');return d?cliDoc(d):null};
async function saveLot(){
  clearErrs();let ok=true;const f=$('#mf'),k=f.dataset.id,pid=V.pid,x=lotesDe(pid).find(y=>y.k===k);if(!x)return;
  const area=num(gv('vl-area')),precio=num(gv('vl-precio'));let est=gv('vl-est');
  if(!(area>0)){setErr('vl-area','Escribe un área mayor que 0.');ok=false}
  if(!(precio>0)){setErr('vl-precio','Escribe un precio mayor que 0.');ok=false}else if(Math.round(precio*100)!==precio*100){setErr('vl-precio','Usa como máximo dos decimales.');ok=false}
  const cid=x.v&&x.v.cliente_id||null;est=cid?(est==='Vendido'?'Separado':est):'Disponible';
  const bols=x.v?V.bol.filter(b=>b.lote_id===x.v.id&&!b.anulada):[],pb=bols.reduce((a,b)=>a+aporte(b),0);
  /* lo pagado antes ya no se escribe aquí: se registra como boletas anteriores; se conserva el valor histórico si existía */
  const prev=Number(x.v&&x.v.pagado_previo||0)+(x.v?sepIniDecl(x.v):0);
  if(precio>0&&prev+pb>precio+0.001){setErr('vl-precio','Lo ya pagado ('+money2(prev+pb)+') supera este precio.');ok=false}
  const mon=$('#vl-mon')?gv('vl-mon'):null,tc=mon==='USD'?num(gv('vl-tc')):null;
  if(mon==='USD'&&!(tc>0)){setErr('vl-tc','Escribe el tipo de cambio del contrato (ejemplo 3.750).');ok=false}
  if(mon&&x.v&&mon!==lotMon(x.v)&&bols.length){setErr('vl-mon','El lote ya tiene comprobantes: su moneda no se cambia.');ok=false}
  if(bols.length&&est==='Disponible'){setErr('vl-est','El lote ya tiene boletas: no puede volver a Disponible.');ok=false}
  if(bols.length&&cid&&bols.some(b=>b.cliente_id!==cid&&!b.desistida)){setErr('vl-cli','El lote ya tiene boletas de otro cliente.');ok=false}
  if(ok&&precio>0&&est!=='Disponible'){const saldo=precio-prev-pb;est=saldo<=0.001?'Vendido':'Separado'}
  if(!ok)return;
  const data={proyecto_id:pid,lote_key:k,zona_tipo:x.z?(x.t||'Manzana'):null,manzana:x.z||null,numero:String(x.l),area,precio,estado:est,cliente_id:cid,pagado_previo:prev,...(mon?{moneda:mon,tc:mon==='USD'?tc:null}:{})};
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
  let r=4;S.proyectos.filter(p=>!p.prueba).sort((a,b)=>cmpTxt(a.nombre,b.nombre)).forEach(p=>{const vp=vpOf(p.id);lotesDe(p.id).forEach(x=>{const v=x.v,c=v&&v.cliente_id&&cliBy(v.cliente_id);
    [vp?vp.codigo:'',p.nombre,vp?vp.local:'',x.z?zLbl(x.t,x.z):'',x.l,v?{v:Number(v.area),s:{nf:'#,##0.00'}}:'',v?{v:Number(v.precio),s:{nf:'"S/ "#,##0.00'}}:'',v?v.estado:'Sin datos',c?{v:c.num_doc,s:{nf:'@'}}:'',c?c.nombres:'',x.escritura?'Sí':'No'].forEach((val,j)=>put(sh,r,j+1,val,cell));r++})});
  await saveBook([sh],'Lotes_'+hoy()+'.xlsx');
}

/* ---------- Pieza 3: emitir boleta ---------- */
const bolNum=b=>b.serie+'-'+String(b.correlativo).padStart(8,'0');
const SOL={Pendiente:'m',Aceptada:'ok',Observada:'a',Rechazada:'c',Anulada:'b',Externa:'b'};
/* tipos de boleta y lo que cada boleta suma a lo pagado del lote (título gratuito: su valor referencial) */
const TIPOS=[['Cuota','Cuota'],['Separacion','Separación'],['Inicial','Inicial'],['Contado','Al contado'],['Dacion','Dación en pago'],['Gratuito','Título gratuito']];
/* tipos que solo traen los comprobantes anteriores (carga masiva): no suman al lote */
const TIPOS_ANT=[['Mora','Mora o penalidad'],['Otro','Otro (gastos administrativos u otros)']];
/* en la boleta el vendedor sale como cargo; quién la emitió (usuario, fecha y hora) queda registrado aparte */
const VEND='REPRESENTANTE COMERCIAL';
const tipoLbl=t=>([...TIPOS,...TIPOS_ANT].find(x=>x[0]===(t||'Cuota'))||TIPOS[0])[1];
/* lo que suma al lote (igual que vb_aporte): desistidas, mora y otros no suman; en otra moneda, su equivalente */
const aporte=b=>b.desistida||b.tipo==='Mora'||b.tipo==='Otro'?0:b.tipo==='Gratuito'?Number(b.valor_ref||0):Number(b.equiv_lote!=null?b.equiv_lote:b.total);
const desPill=b=>b.desistida?' <span class="pill b" title="De un dueño anterior que desistió: no suma al lote">Desistida</span>':'';
const solPill=b=>{if(bolPrueba(b)&&!b.anulada&&b.estado_sunat==='Pendiente')return prPill+' <span class="small">no se envía a SUNAT</span>';return (bolPrueba(b)?prPill+' ':'')+solPill0(b)};
const solPill0=b=>{const e=b.anulada?'Anulada':b.estado_sunat,pr=b.sunat_entorno==='pruebas'&&!b.anulada&&e!=='Pendiente';return `<span class="pill ${pr?'i':SOL[e]||'b'}" ${pr?'title="Enviada al entorno de pruebas de SUNAT: se volverá a enviar al pasar a producción"':e==='Externa'?'title="Boleta anterior, ya emitida en SUNAT: no se vuelve a enviar"':''}>${esc((e==='Observada'?'Aceptada con observación':e==='Externa'?'Anterior (ya en SUNAT)':e)+(pr?' (pruebas)':''))}</span>`+(b.anulada&&b.baja_estado?` <span class="small">baja ${esc(b.baja_estado.toLowerCase())}</span>`:'')};
const addDays=(iso,n)=>{const [y,m,d]=iso.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d)+n*864e5);return t.toISOString().slice(0,10)};
function vBoletas(){
  const emp=V.emp?'':`<div class="note warn">${isAdmin()?'Antes de emitir, completa los <b>Datos de la empresa</b> (RUC, dirección, serie).':'El administrador debe completar los datos de la empresa antes de emitir boletas.'}</div>`;
  if(!BV().length)return emp+`<div class="empty"><b>Aún no hay boletas emitidas</b><span>Registra el abono del cliente y la boleta se arma sola con los datos del proyecto y del lote.</span><div class="actions" style="justify-content:center"><button class="btn" data-act="v-ant">Registrar boleta anterior</button><button class="btn primary" data-act="v-emit">Nueva boleta</button></div></div>`;
  const F=V.bf,list=bolFilter(),pages=Math.max(1,Math.ceil(list.length/PAGE));if(V.bpage>pages)V.bpage=pages;
  const emis=[...new Set(BV().map(b=>b.emitido_nombre))].sort(cmpTxt);
  const pr=[...new Set(BV().map(b=>b.proyecto_id))].map(id=>[id,projName(id)]).sort((a,b)=>cmpTxt(a[1],b[1]));
  const fi=(k,ph,w,t)=>`<input class="cell-in" style="width:${w}px;text-align:left" type="${t||'text'}" data-act-in="vbf" data-k="${k}" data-fk="vbf-${k}" placeholder="${ph}" aria-label="${ph}" value="${esc(F[k]||'')}">`;
  const bar=`<div class="card" style="padding:12px"><div class="toolbar"><div class="grp">${fi('num','N.° de boleta',130)}${fi('cli','Cliente (DNI o nombre)',190)}
   <select class="cell-in" style="width:auto;text-align:left" data-act-in="vbf" data-k="emi" aria-label="Emitido por"><option value="">Emitido por: todos</option>${emis.map(x=>`<option ${F.emi===x?'selected':''}>${esc(x)}</option>`).join('')}</select>
   <select class="cell-in" style="width:auto;text-align:left" data-act-in="vbf" data-k="pid" aria-label="Proyecto"><option value="">Todos los proyectos</option>${pr.map(([id,n])=>`<option value="${id}" ${F.pid===id?'selected':''}>${esc(n)}</option>`).join('')}</select>
   ${fi('lote','Lote',70)}
   <select class="cell-in" style="width:auto;text-align:left" data-act-in="vbf" data-k="est" aria-label="Estado SUNAT"><option value="">Todos los estados</option>${['Pendiente','Aceptada','Observada','Rechazada','Anulada','Externa','SinComp'].map(x=>`<option value="${x}" ${F.est===x?'selected':''}>${x==='Observada'?'Aceptada con observación':x==='Externa'?'Anteriores (ya en SUNAT)':x==='SinComp'?'Falta comprobante':x}</option>`).join('')}</select></div></div>
   <div class="toolbar" style="margin-top:8px"><div class="grp"><span class="hint">Fecha</span>${fi('fd','Desde',140,'date')}${fi('fh','Hasta',140,'date')}<span class="hint">N.°</span>${fi('nd','Desde',80,'number')}${fi('nh','Hasta',80,'number')}<span class="hint">Total S/</span>${fi('tot','Total',90,'number')}</div>
   <div class="grp">${Object.values(F).some(Boolean)?'<button class="btn sm" data-act="v-bf-clear">Limpiar filtros</button>':''}<span class="hint">${list.length} boleta${list.length===1?'':'s'}</span></div></div></div>`;
  const rows=list.slice((V.bpage-1)*PAGE,V.bpage*PAGE).map(b=>`<tr><td>${b.comprobante==='Factura'?'Factura':'Boleta'}<span class="small">${esc(tipoLbl(b.tipo))}</span>${desPill(b)}</td><td class="mono" style="white-space:nowrap">${esc(bolNum(b))}</td><td class="wrap"><b>${esc(b.cli_nombre)}</b><span class="small mono">${esc(b.cli_num_doc)}</span></td><td class="wrap">${esc(b.emitido_nombre)}</td><td class="n">${fdate(b.fecha_emision)}</td>
   <td class="wrap">${esc(projName(b.proyecto_id))}<span class="small">${esc(b.lote_texto.replace(/^.* DE LOTE/,'LOTE'))}</span></td><td>${solPill(b)}${sinComp(b)?' <span class="pill c" title="Agrégalo en «Ver» de la boleta">Falta comprobante</span>':''}</td><td class="n">${bm(b)}</td>
   <td class="act"><button class="btn sm" data-act="v-ver-bol" data-id="${b.id}">Acciones</button></td></tr>`).join('');
  const pager=pages>1?`<div class="vb-pager"><button class="btn sm" data-act="v-bpage" data-id="${V.bpage-1}" ${V.bpage<=1?'disabled':''}>Anterior</button><span class="hint">Página ${V.bpage} de ${pages}</span><button class="btn sm" data-act="v-bpage" data-id="${V.bpage+1}" ${V.bpage>=pages?'disabled':''}>Siguiente</button></div>`:'';
  const np=V.bol.filter(b=>!b.anulada&&b.estado_sunat==='Pendiente'&&!bolPrueba(b)).length;
  const sun=`<div class="note${np?' warn':''}" style="display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap"><span>${np?`<b>${np} boleta${np>1?'s':''} pendiente${np>1?'s':''} de envío a SUNAT.</b> Se envían solas cada noche; también puedes enviarlas ahora.`:'Todas las boletas están enviadas a SUNAT.'} Entorno: <b>${V.emp&&V.emp.entorno==='produccion'?'Producción':'Pruebas'}</b>.</span>${np?'<button class="btn sm" data-act="v-sunat-now">Enviar a SUNAT ahora</button>':''}</div>`;
  const envs=(V.env||[]).slice(0,10).map(e=>`<tr><td class="n">${esc(new Date(e.created_at).toLocaleString('es-PE'))}</td><td>${e.tipo==='baja'?'Baja (resumen)':'Boleta'}</td><td class="mono">${esc(e.archivo)}</td><td>${esc(e.estado)}${e.entorno==='pruebas'?' <span class="small">pruebas</span>':''}</td><td class="wrap small">${esc([e.codigo,e.mensaje].filter(Boolean).join(' · '))}</td></tr>`).join('');
  const envCard=envs?`<details class="card"><summary><b>Últimos envíos a SUNAT</b></summary><div class="scroll" style="margin-top:8px"><table data-nofit="1"><thead><tr><th class="n">Fecha</th><th>Tipo</th><th>Archivo</th><th>Estado</th><th>Respuesta</th></tr></thead><tbody>${envs}</tbody></table></div></details>`:'';
  return emp+sun+bar+(rows?`<div class="scroll"><table><thead><tr><th data-p="0">Documento</th><th>Serie-número</th><th>Cliente</th><th data-p="1">Emitido por</th><th class="n">Fecha</th><th data-p="2">Proyecto y lote</th><th data-p="3">Estado SUNAT</th><th class="n">Total</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty"><b>Sin resultados</b><span>Cambia o limpia los filtros.</span></div>')+pager+envCard;
}
function bolFilter(){
  const F=V.bf,q=s_=>String(s_||'').toLowerCase(),n=F.num?F.num.toUpperCase().replace(/\s/g,''):'';
  return BV().filter(b=>{const est=b.anulada?'Anulada':b.estado_sunat;
    return (!n||bolNum(b).includes(n)||String(b.correlativo)===n.replace(/^\D+-?0*/,''))&&(!F.cli||b.cli_num_doc.includes(F.cli)||q(b.cli_nombre).includes(q(F.cli)))&&(!F.emi||b.emitido_nombre===F.emi)&&(!F.pid||b.proyecto_id===F.pid)
     &&(!F.lote||q(b.lote_texto).includes(q(F.lote)))&&(!F.est||(F.est==='SinComp'?sinComp(b):est===F.est))&&(!F.fd||b.fecha_emision>=F.fd)&&(!F.fh||b.fecha_emision<=F.fh)
     &&(!F.nd||b.correlativo>=Number(F.nd))&&(!F.nh||b.correlativo<=Number(F.nh))&&(!F.tot||Math.abs(Number(b.total)-Number(F.tot))<0.005)}).sort((a,b)=>cmpTxt(b.fecha_emision,a.fecha_emision)||b.correlativo-a.correlativo);
}
/* datos de la empresa (solo administrador) */
function openEmp(){
  if(!isAdmin())return;const e=V.emp||{afectacion:'Inafecto'};
  /* la serie ya no va aquí: cada proyecto tiene la suya (Proyectos y lotes › Editar datos de venta) */
  const body=(window.EMP?EMP.field('vx',{ruc:e.ruc}):'')+`<div class="full" id="vx-det" style="grid-column:1/-1">${empDet()}</div>`+
   `<p class="hint full" style="grid-column:1/-1;margin:0">La serie de las boletas se asigna en cada proyecto: Proyectos y lotes › Editar datos de venta.</p>`+
   fld('vx-af',req('Tipo de afectación'),`<select id="vx-af">${['Inafecto','Exonerado'].map(a=>`<option ${e.afectacion===a?'selected':''}>${a}</option>`).join('')}</select>`,'Confirmar con el contador. En Defontana se usaba Inafecto.')+
   fld('vx-env',req('Envío a SUNAT'),`<select id="vx-env"><option value="pruebas" ${e.entorno!=='produccion'?'selected':''}>Pruebas (SUNAT beta, no tiene valor legal)</option><option value="produccion" ${e.entorno==='produccion'?'selected':''}>Producción (valor legal)</option></select>`,'Pasa a Producción solo cuando las pruebas salgan bien y el certificado real esté instalado. Las boletas enviadas en pruebas se reenvían solas a producción.',true);
  openModal('Datos de la empresa',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar</button>`);
  $('#mf').dataset.kind='vx';
}
/* datos de la empresa elegida (vienen del apartado Empresas, solo lectura) */
function empDet(){
  const e=window.EMP&&EMP.get(gv('vx-empsel'))||(window.EMP&&V.emp&&EMP.porRuc(V.emp.ruc))||(window.EMP&&EMP.principal());
  if(!e)return '';
  return `<dl class="dl" style="margin:0"><dt>Razón social</dt><dd>${esc(e.nombre)}</dd><dt>Dirección fiscal</dt><dd>${esc(e.direccion)}</dd><dt>Teléfono</dt><dd>${esc(e.telefono)}</dd><dt>Correo</dt><dd>${esc(e.correo)}</dd></dl><p class="hint" style="margin:4px 0 0">Salen así en la boleta. Se corrigen en el apartado Empresas.</p>`;
}
/* si cambian los datos de la empresa de las boletas en Empresas, se actualizan aquí */
async function empSync(e){
  if(!V.emp||!e||V.emp.ruc!==e.ruc||!isAdmin())return;
  if(V.emp.razon_social===e.nombre&&V.emp.direccion===e.direccion&&V.emp.telefono===e.telefono&&V.emp.email===e.correo)return;
  const r=await sb.from('vb_empresa').update({razon_social:e.nombre,direccion:e.direccion,telefono:e.telefono,email:e.correo}).eq('id',1).select().single();
  if(!r.error){V.emp=r.data;render()}
}
async function saveEmp(){
  clearErrs();let ok=true;const f=$('#mf');
  const em=window.EMP?EMP.pick('vx'):null,E_=em&&EMP.get(em.empresaId),serie=V.emp&&V.emp.serie||'B000';if(!em)ok=false;
  const ruc=E_&&E_.ruc,rs=E_&&E_.nombre,dir=E_&&E_.direccion,tel=E_&&E_.telefono,mail=E_&&E_.correo;
  if(!ok)return;
  const r=await busy(f,()=>sb.from('vb_empresa').upsert({id:1,ruc,razon_social:rs,direccion:dir,telefono:tel,email:mail,serie,afectacion:gv('vx-af'),entorno:gv('vx-env')}).select().single());if(!r)return;
  V.emp=r;closeModal();toast('Datos de la empresa guardados');render();
}
/* formulario de emisión: solo lo que cambia en cada boleta */
function lotesVenta(pid,cid,all){
  return V.lot.filter(l=>l.proyecto_id===pid&&(all||l.estado!=='Vendido')&&cid&&l.cliente_id===cid).sort((a,b)=>cmpTxt(a.manzana,b.manzana)||cmpTxt(a.numero,b.numero));
}
function lotOpts(pid,cid,sel,all){
  if(!cid)return '<option value="">Primero elige el cliente</option>';
  if(!pid)return '<option value="">Primero elige el proyecto</option>';
  const L=lotesVenta(pid,cid,all);if(!L.length)return '<option value="">Este cliente no tiene lotes vinculados en este proyecto</option>';
  const mine=L.filter(l=>l.cliente_id===cid);if(!sel&&mine.length===1)sel=mine[0].id;
  return '<option value="">Elige el lote</option>'+L.map(l=>`<option value="${l.id}" ${l.id===sel?'selected':''}>${esc(loteTxt(l))} · ${esc(l.estado)}</option>`).join('');
}
function openEmit(d){
  if(!V.emp){toast(isAdmin()?'Primero completa los datos de la empresa.':'Falta que el administrador complete los datos de la empresa.');return}
  d=d||{};const h=hoy();
  const act=emitProys();
  if(!act.length){toast('No hay proyectos activos de la empresa de las boletas (Proyectos y lotes › Lotes y clientes).');return}
  const c=cliBy(d.cli);
  const po='<option value="">Elige el proyecto</option>'+act.map(p=>`<option value="${p.proyecto_id}" ${d.pid===p.proyecto_id?'selected':''}>${esc(projName(p.proyecto_id))} (${esc(p.codigo)})</option>`).join('');
  const tp='<option value="">Elige el tipo</option>'+TIPOS.map(([v,n])=>`<option value="${v}" ${d.tipo===v?'selected':''}>${n}</option>`).join('');
  const body=fld('ve-tipo',req('Tipo de boleta'),`<select id="ve-tipo">${tp}</select>`,'<span id="h-ve-tipo">Cuota necesita el cronograma del lote; separación e inicial no.</span>',true)+
   fld('ve-proy',req('Proyecto'),`<select id="ve-proy">${po}</select>`,'Solo los proyectos de la empresa elegida en «Datos de la empresa».',true)+
   fld('ve-cliq','Buscar cliente',`<input id="ve-cliq" type="search" value="${esc(d.cliq||'')}" placeholder="Escribe DNI o parte del nombre" autocomplete="off">`,'Filtra la lista de abajo.')+
   fld('ve-cli',req('Cliente'),`<select id="ve-cli">${cliOptsProy(d.pid,d.cliq,d.cli)}</select>`,'<span id="h-ve-cli"></span> <span class="small">Solo los clientes con lote en este proyecto.</span> <button type="button" class="btn sm" data-act="v-go-lyc">Vincular cliente y lote</button>')+
   fld('ve-lot',req('Lote'),`<select id="ve-lot">${lotOpts(d.pid,c&&c.id,d.lot)}</select>`)+
   fld('ve-cuota',req('Cuota que paga'),`<select id="ve-cuota" disabled><option value="">Primero elige el lote</option></select>`,'<span id="h-ve-cuota">Sale del cronograma del lote (Cobranza).</span>')+
   fld('ve-desc','Bien entregado (opcional)',`<input id="ve-desc" value="${esc(d.desc||'')}" maxlength="150" autocomplete="off" style="text-transform:uppercase">`,'Descripción del bien que se recibe en dación de pago.',true)+
   fld('ve-monto',req('Monto del abono (S/)'),`<input id="ve-monto" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(d.monto||'')}" data-auto="${d.monto?'0':'1'}">`,'<span id="h-ve-monto"></span>')+
   fld('ve-fab',req('Fecha del abono'),`<input id="ve-fab" type="date" max="${h}" value="${esc(d.fab||'')}">`)+
   fld('ve-op',req('Número de operación'),`<input id="ve-op" value="${esc(d.op||'')}" autocomplete="off" style="text-transform:uppercase">`,'<span id="h-ve-op">Como figura en el voucher del banco.</span>')+
   fld('ve-link',req('Enlace del comprobante (Drive)'),`<input id="ve-link" type="url" inputmode="url" value="${esc(d.link||'')}" autocomplete="off" placeholder="https://drive.google.com/…">`,LINK_H)+
   `<div class="full" id="ve-deps" style="grid-column:1/-1">${depHtml(d.deps||[])}</div>`+
   `<div class="full vb-dep-add" id="ve-dep-add-box" style="grid-column:1/-1"><button type="button" class="vb-dep-btn" data-act="v-dep-add"><span aria-hidden="true">⊕</span> Agregar depósito</button><span class="vb-dep-lim" role="status">Llegaste al límite de ${DEP_MAX} depósitos por boleta.</span></div>`+
   fld('ve-fem',req('Fecha de emisión'),`<input id="ve-fem" type="date" min="${addDays(h,-6)}" max="${h}" value="${esc(d.fem||h)}">`,'Hoy por defecto. Hasta 7 días atrás (plazo de envío a SUNAT).')+
   `<div class="fld full"><label class="checks" style="gap:8px"><input type="checkbox" id="ve-otro" style="width:auto" ${d.otro?'checked':''}><span>Paga otra persona</span></label></div>`+
   `<div id="ve-otro-box" style="display:contents">`+
   fld('ve-pdoc',req('DNI o RUC de quien paga'),`<input id="ve-pdoc" inputmode="numeric" maxlength="11" value="${esc(d.pdoc||'')}" autocomplete="off">`,'<span id="h-ve-pdoc">DNI de 8 dígitos o RUC de 11.</span>')+
   fld('ve-pnom',`<span id="l-ve-pnom">${req('Apellidos y nombres de quien paga')}</span>`,`<input id="ve-pnom" value="${esc(d.pnom||'')}" autocomplete="off" style="text-transform:uppercase">`,'Sale en el comentario de la boleta.')+`</div>`+
   `<div class="fld full" id="ve-dup-box" hidden><label class="checks" style="gap:8px"><input type="checkbox" id="ve-dup" style="width:auto"><span>Confirmo que es un abono distinto aunque el número de operación se repita</span></label><div class="err" id="e-ve-dup" role="alert"></div></div>`;
  openModal('Nueva boleta',`<p class="hint" style="grid-column:1/-1;margin:0">Todos los campos son obligatorios, salvo los marcados como opcionales. Lo demás (serie, número, producto, local, comentarios) se completa solo.</p>`+body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Revisar boleta</button>`);
  $('#mf').dataset.kind='ve';emitSync();
}
/* proyectos para emitir: activos y de la empresa de las boletas */
function emitProys(){
  const em=window.EMP&&V.emp&&EMP.porRuc(V.emp.ruc);
  return V.proy.filter(p=>p.activo&&S.proyectos.some(x=>x.id===p.proyecto_id&&(!em||!x.empresaId||x.empresaId===em.id)))
    .sort((a,b)=>cmpTxt(projName(a.proyecto_id),projName(b.proyecto_id)));
}
/* clientes con lote (no vendido) en el proyecto, filtrados por lo que se escriba */
function cliOptsProy(pid,q,sel,all){
  if(!pid)return '<option value="">Primero elige el proyecto</option>';
  const ids=new Set(V.lot.filter(l=>l.proyecto_id===pid&&l.cliente_id&&(all||l.estado!=='Vendido')).map(l=>l.cliente_id));
  const t=String(q||'').trim().toLowerCase();
  const L=V.cli.filter(c=>ids.has(c.id)&&c.activo&&(!t||c.num_doc.includes(t)||c.nombres.toLowerCase().includes(t))).sort((a,b)=>cmpTxt(a.nombres,b.nombres));
  if(!L.length)return `<option value="">${ids.size?'Ningún cliente coincide':'Este proyecto no tiene clientes con lote'}</option>`;
  if(L.length===1&&t)sel=L[0].id;
  return (L.length>1||!t?'<option value="">Elige el cliente ('+L.length+')</option>':'')+L.map(c=>`<option value="${c.id}" ${c.id===sel?'selected':''}>${esc(c.num_doc)} · ${esc(c.nombres)}</option>`).join('');
}
function emitDraft(){return {otro:$('#ve-otro')&&$('#ve-otro').checked,pdoc:gv('ve-pdoc').replace(/\D/g,''),pnom:U(gv('ve-pnom')),tipo:gv('ve-tipo'),desc:U(gv('ve-desc')),cliq:gv('ve-cliq'),cli:gv('ve-cli'),pid:gv('ve-proy'),lot:gv('ve-lot'),monto:gv('ve-monto'),fab:gv('ve-fab'),op:U(gv('ve-op')),link:gv('ve-link'),deps:depVals(),fem:gv('ve-fem'),dup:$('#ve-dup')&&$('#ve-dup').checked,cuota:gv('ve-cuota')}}
function emitSync(changed){
  if(changed==='ve-proy'||changed==='ve-cliq'){const sc=$('#ve-cli');sc.innerHTML=cliOptsProy(gv('ve-proy'),gv('ve-cliq'),gv('ve-cli'));if(changed==='ve-cliq')changed='ve-cli'}
  const c=cliBy(gv('ve-cli')),hc=$('#h-ve-cli');
  if(hc)hc.innerHTML=c?(c.tiene_conyuge?'Cónyuge: '+esc(c.conyuge_nombre):'')+'':'';
  if(changed==='ve-cli'||changed==='ve-proy'){const pid=gv('ve-proy');
    $('#ve-lot').innerHTML=lotOpts(gv('ve-proy'),c&&c.id,gv('ve-lot'))}
  const l=V.lot.find(x=>x.id===gv('ve-lot')),hm=$('#h-ve-monto');
  tipoSync(l,changed);
  if(gv('ve-tipo')==='Cuota')cuotaSync(l,changed);
  if(hm)hm.textContent=l?'Precio del lote: '+money2(l.precio)+' · pagado: '+money2(abonado(l.id))+' · saldo: '+money2(Math.max(0,l.precio-abonado(l.id))):'';
  const op=U(gv('ve-op')),dup=op&&V.abo.filter(a=>String(a.nro_operacion).toUpperCase()===op);
  const ho=$('#h-ve-op');if(ho)ho.innerHTML=dup&&dup.length?'<span style="color:var(--bad)">Ya hay '+dup.length+' abono'+(dup.length>1?'s':'')+' con este número de operación.</span>':'Como figura en el voucher del banco.';
  payerSync('ve');
  const box=$('#ve-dup-box');if(box){box.hidden=!(dup&&dup.length);box.style.display=box.hidden?'none':''}
}
/* depósitos adicionales (hasta 5 en total): cada uno con su comprobante y su propia boleta */
const DEP_MAX=15;
function depHtml(L){
  return L.map((x,i)=>{const k=i+2;return `<div class="vb-dep" data-i="${k}"><div class="vb-dep-h"><b>Depósito ${k}</b><button type="button" class="btn sm" data-act="v-dep-del" data-id="${k}">Quitar</button></div><div class="vb-dep-g">`+
   fld('ve-m'+k,req('Monto (S/)'),`<input id="ve-m${k}" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(x.monto||'')}">`)+
   fld('ve-f'+k,req('Fecha del abono'),`<input id="ve-f${k}" type="date" max="${hoy()}" value="${esc(x.fab||'')}">`)+
   fld('ve-o'+k,req('Número de operación'),`<input id="ve-o${k}" value="${esc(x.op||'')}" autocomplete="off" style="text-transform:uppercase">`)+
   fld('ve-l'+k,req('Enlace del comprobante (Drive)'),`<input id="ve-l${k}" type="url" inputmode="url" value="${esc(x.link||'')}" autocomplete="off" placeholder="https://drive.google.com/…">`)+`</div></div>`}).join('');
}
function depVals(){return [...document.querySelectorAll('#ve-deps .vb-dep')].map(b=>{const k=b.dataset.i;return {monto:gv('ve-m'+k),fab:gv('ve-f'+k),op:U(gv('ve-o'+k)),link:gv('ve-l'+k)}})}
function depSet(L){const b=$('#ve-deps');if(b)b.innerHTML=depHtml(L);depLim(L.length)}
/* al llegar al máximo de depósitos el botón desaparece y queda el aviso en amarillo */
function depLim(n){const bx=$('#ve-dep-add-box');if(bx)bx.classList.toggle('lim',n>=DEP_MAX-1)}
/* «Paga otra persona»: muestra sus datos; el nombre se rotula según sea DNI o RUC */
function payerSync(p){
  const on=$('#'+p+'-otro')&&$('#'+p+'-otro').checked,b=$('#'+p+'-otro-box');if(b)b.style.display=on?'contents':'none';
  const d=gv(p+'-pdoc').replace(/\D/g,''),ty=validDoc(d),l=$('#l-'+p+'-pnom'),h=$('#h-'+p+'-pdoc');
  if(l)l.innerHTML=req(ty==='RUC'?'Razón social de quien paga':'Apellidos y nombres de quien paga');
  if(h)h.textContent=ty?'Tipo de documento: '+ty:'DNI de 8 dígitos o RUC de 11.';
}
function payerCheck(p,c){
  if(!($('#'+p+'-otro')&&$('#'+p+'-otro').checked))return {ok:true,txt:''};
  const d=gv(p+'-pdoc').replace(/\D/g,''),ty=validDoc(d),n=U(gv(p+'-pnom'));let ok=true;
  if(!ty){setErr(p+'-pdoc','Escribe un DNI de 8 dígitos o un RUC de 11 válido.');ok=false}else if(c&&d===c.num_doc){setErr(p+'-pdoc','Es el mismo documento del cliente: desmarca «Paga otra persona».');ok=false}
  if(n.length<3){setErr(p+'-pnom',ty==='RUC'?'Escribe la razón social.':'Escribe los apellidos y nombres.');ok=false}
  return {ok,doc:d,nom:n,txt:ok?' PAGADO POR: '+n+(ty==='RUC'?' RUC: ':' DNI: ')+d:''};
}
/* muestra u oculta los campos según el tipo de boleta */
function tipoSync(l,changed){
  const t=gv('ve-tipo'),show=(id,on)=>{const e=$('#'+id);if(e)e.closest('.fld').style.display=on?'':'none'},lab=(id,txt)=>{const e=$('label[for='+id+']');if(e)e.innerHTML=txt};
  const mi=$('#ve-monto'),saldo=l?Math.max(0,Number(l.precio)-abonado(l.id)):0,ht=$('#h-ve-tipo');
  show('ve-cuota',t==='Cuota');show('ve-desc',t==='Dacion');show('ve-fab',t!=='Gratuito');show('ve-op',t!=='Gratuito');show('ve-link',true);
  {const multi=t==='Cuota'||t==='Separacion'||t==='Inicial',ab=$('#ve-dep-add-box'),db=$('#ve-deps');if(ab)ab.style.display=multi?'':'none';if(db){db.style.display=multi?'':'none';if(!multi&&db.innerHTML)depSet([])}
   depLim(depVals().length)}
  lab('ve-op',t==='Dacion'?'Número de operación (opcional)':req('Número de operación'));
  lab('ve-monto',t==='Gratuito'?'Valor referencial (S/)':t==='Contado'?req('Monto al contado (S/)'):req('Monto del abono (S/)'));
  if(mi){const fijo=t==='Contado'||t==='Gratuito';mi.readOnly=fijo;mi.style.background=fijo?'var(--bg2,#f1f3f2)':'';
    if(fijo)mi.value=l?saldo.toFixed(2):'';else if(changed==='ve-tipo'&&mi.dataset.auto==='1')mi.value=''}
  if(ht)ht.textContent={Cuota:'Paga la cuota elegida: la próxima a vencer, la última vencida o la primera pendiente (necesita cronograma).',Separacion:'Separación del lote (debe estar marcada en el lote). Va antes del cronograma; hasta '+SI_MAX+' boletas.',Inicial:'Cuota inicial (debe estar marcada en el lote). Va antes del cronograma; hasta '+SI_MAX+' boletas.',
    Contado:'Paga todo el saldo del lote de una vez; el lote pasa a Vendido.',Dacion:'Pago con un bien. El número de operación y la descripción son opcionales.',
    Gratuito:'Transferencia gratuita: la boleta va con total S/ 0.00 y el saldo del lote como valor referencial. El lote pasa a Vendido.'}[t]||'Cuota necesita el cronograma del lote; separación e inicial no.';
}
/* Reparto del cronograma (igual que vb_cuotas_estado en Supabase):
   cada pago cubre primero la inicial, luego cuotas completas en orden y lo que sobra reduce las ÚLTIMAS cuotas.
   Ej.: 10 cuotas de 1000, pagó 2; paga 3500 → cubre 3, 4 y 5 y la cuota 10 queda en 500. */
/* cada pago va a lo suyo: separación e inicial (y lo pagado antes) cubren primero la parte inicial;
   cuota y los demás tipos cubren primero las cuotas y lo que sobre pasa a la parte inicial */
/* cada pago de cuota va a la cuota elegida (pg.t = n.° de cuota; ver cuotaOpc); los demás, a la primera pendiente */
function repartir(precio,cuotas,pagos){
  const adj=cuotas.map(q=>Number(q.monto)),n=adj.length,pag=adj.map(()=>0),red=adj.map(()=>0),refs=adj.map(()=>[]),fpag=adj.map(()=>null);
  const addR=(i,r)=>{if(r!=null&&!refs[i].includes(r))refs[i].push(r)};let ini=Math.max(0,Number(precio)-adj.reduce((a,v)=>a+v,0));
  const libre=i=>adj[i]>0.001,prim=from=>{for(let i=from;i<n;i++)if(libre(i))return i;return -1};
  pagos.forEach(pg=>{const pre=typeof pg==='object'?pg.pre:true;let x=Number(typeof pg==='object'?pg.m:pg),last=-1;const ref=typeof pg==='object'?pg.ref:null,fp=typeof pg==='object'?pg.f||'':'';
    if(pre){const t=Math.min(ini,x);ini-=t;x-=t}
    /* desde la cuota elegida (si ya está pagada, la siguiente pendiente; si no hay, la primera pendiente) */
    const ti=typeof pg==='object'&&pg.t?cuotas.findIndex(q=>Number(q.nro)===Number(pg.t)):-1,fx=ti>=0&&pg.fix;let i=fx?ti:ti>=0?prim(ti):-1;if(i<0)i=prim(0);if(i<0)i=n;
    /* boleta fija en una cuota que ya está completa: cuenta en esa cuota y lo de más baja las últimas (no salta a otra cuota) */
    if(fx&&!libre(ti)){last=ti;addR(ti,ref);i=ti+1}
    else for(;;){while(i<n&&!libre(i))i++;if(i>=n||x+0.001<adj[i])break;x-=adj[i];pag[i]+=adj[i];adj[i]=0;addR(i,ref);fpag[i]=fp;last=i;i++}
    /* pago parcial: si no alcanza para la cuota que toca, se abona a esa misma cuota (queda Incompleta) */
    if(last<0&&i<n&&x>0.001){adj[i]-=x;pag[i]+=x;addR(i,ref);x=0;if(!libre(i))fpag[i]=fp}
    /* lo que sobra se suma como pagado a la última cuota cubierta (p. ej. cuota 5 = 1500) y baja las ÚLTIMAS cuotas pendientes */
    const x0=x;let k=n-1;while(x>0.001&&k>=i){if(!libre(k)){k--;continue}const t2=Math.min(adj[k],x);adj[k]-=t2;red[k]+=t2;x-=t2;/* no se agrega la boleta a esas cuotas: solo se lista en la suya */if(!libre(k)){fpag[k]=fp;k--}}
    if(x0-x>0.001){const tgt=last>=0?last:i<n?i:-1;if(tgt>=0)pag[tgt]+=x0-x}
    if(!pre&&x>0.001){const t=Math.min(ini,x);ini-=t;x-=t}
    /* pagado de más sin cuotas que rebajar: se cuenta en su cuota para que no se pierda del total */
    if(x>0.001&&last>=0)pag[last]+=x});
  return cuotas.map((q,i)=>({q,aj:Math.round(Math.max(0,adj[i])*100)/100,pagada:adj[i]<=0.001,pag:Math.round(pag[i]*100)/100,refs:refs[i],fpag:fpag[i],cuo:Math.round(Math.max(0,Number(q.monto)-red[i])*100)/100}));
}
const fAbono=b=>{const a=V.abo.find(x=>x.id===b.abono_id);return a&&a.fecha_abono||b.fecha_emision};
const pagosDe=(l,extra,tgt)=>[...(Number(l.pagado_previo)>0?[Number(l.pagado_previo)]:[]),...(sepIniDecl(l)>0?[{m:sepIniDecl(l),pre:true}]:[]),...V.bol.filter(b=>b.lote_id===l.id&&!b.anulada&&!b.desistida&&b.tipo!=='Mora'&&b.tipo!=='Otro').sort((a,b)=>String(a.fecha_emision).localeCompare(String(b.fecha_emision))||String(a.created_at).localeCompare(String(b.created_at))).map(b=>({m:aporte(b),pre:b.tipo==='Separacion'||b.tipo==='Inicial',ref:b.id,f:fAbono(b),t:b.tipo==='Cuota'?qNb(b):null,fix:b.tipo==='Cuota'&&!!qNb(b)})),...(extra!=null?[].concat(extra).map(m=>({m,pre:false,t:tgt||null,fix:!!tgt})):[])];
/* cuota donde cuenta una boleta: la asignada al moverla (emitidas) o la anotada. Cada boleta queda FIJA en su cuota */
function qNb(b){return Number(b.cuota_asig||b.cuota_nro)||null}
function cuotasEstado(lid,extra,tgt){
  const l=V.lot.find(x=>x.id===lid);if(!l)return [];
  const cu=V.cuo.filter(q=>q.lote_id===lid).sort((a,b)=>a.nro-b.nro);return cu.length?repartir(l.precio,cu,pagosDe(l,extra,tgt)):[];
}
/* cuotas a las que se puede emitir boleta: la próxima a vencer, la última vencida y, para ponerse al día
   con las de antes, la primera pendiente (desde la cuota 1). Las vencidas de en medio quedan «por registrar» */
function cuotaOpc(lid){
  const E=cuotasEstado(lid),h=hoy();if(!E.length)return [];
  const ip=E.findIndex(e=>e.q.fecha_venc>=h),prox=E.find(e=>!e.pagada&&e.q.fecha_venc>=h),ant=ip<0?E[E.length-1]:ip>0?E[ip-1]:null,pri=E.find(e=>!e.pagada);
  const out=[];const add=(e,k)=>{if(e&&!e.pagada&&!out.some(o=>o.e===e))out.push({e,k})};
  add(pri,'pri');add(ant&&!ant.pagada?ant:null,'ant');add(prox,'prox');
  return out.sort((a,b)=>a.e.q.nro-b.e.q.nro).map(o=>({nro:o.e.q.nro,q:o.e.q,k:o.k,lbl:qLbl(o.e.q)+' · '+(o.k==='prox'?'próxima a vencer ('+fdate(o.e.q.fecha_venc)+')':o.k==='ant'?'última vencida ('+fdate(o.e.q.fecha_venc)+')':'primera pendiente')}));
}
/* vencidas sin boleta que quedan entre la primera pendiente y la última vencida: hay que registrarlas desde la cuota 1 */
function porRegistrar(lid){const E=cuotasEstado(lid),h=hoy(),ip=E.findIndex(e=>e.q.fecha_venc>=h),lim=ip<0?E.length-1:ip-1;return E.filter((e,i)=>i<lim&&!e.pagada&&e.q.fecha_venc<h&&qUlt(e.q)&&!(E[lim]&&e.q.grupo&&E[lim].q.grupo===e.q.grupo))}
/* cuota que corresponde pagar: la primera pendiente; el monto no puede ser menor que ella */
function cuotaPend(lid,prior,tgt){
  const l=V.lot.find(x=>x.id===lid);if(!l)return null;prior=prior||[];
  const E=cuotasEstado(lid,prior.length?prior:null,tgt);if(!E.length)return {sin:true};
  const f=(tgt?E.find(e=>!e.pagada&&e.q.nro>=Number(tgt)):null)||E.find(e=>!e.pagada);if(!f)return {fin:true};
  const saldo=Math.max(0,Number(l.precio)-abonado(lid)-prior.reduce((a,v)=>a+v,0));
  return {q:f.q,n:E.length,pend:f.aj,min:Math.round(Math.min(f.aj,saldo)*100)/100};
}
/* qué cubre un monto: cuotas desde/hasta y adelanto que reduce las últimas */
function cuotaCubre(lid,m,prior,tgt){
  prior=prior||[];const P=cuotaPend(lid,prior,tgt);if(!P||!P.q||!(m>0))return null;
  if(m+0.001<P.pend)return {desde:P.q.nro,hasta:P.q.nro,n:P.n,adel:0,parcial:true,falta:Math.round((P.pend-m)*100)/100};
  const A=cuotasEstado(lid,prior.length?prior:null,tgt),B=cuotasEstado(lid,[...prior,m],tgt);let hasta=P.q.nro;
  /* hasta: última cuota que este pago dejó pagada, de corrido desde la elegida (las que ya estaban pagadas no cuentan) */
  for(const e of B){if(e.q.nro<P.q.nro)continue;const a=A.find(x=>x.q.id===e.q.id);if(a&&a.pagada)continue;if(!e.pagada)break;hasta=e.q.nro}
  let adel=m;A.forEach(e=>{if(e.q.nro>=P.q.nro&&e.q.nro<=hasta)adel-=e.aj});
  return {desde:P.q.nro,hasta:B.find(e=>e.q.nro===P.q.nro).pagada?hasta:P.q.nro,n:P.n,adel:Math.max(0,Math.round(adel*100)/100)};
}
/* texto de ayuda: qué cubre el monto escrito */
const cubreTxt=(P,cb,m)=>{if(!cb)return '';const lid=P&&P.q&&P.q.lote_id,qa=lid&&qByNro(lid,cb.desde);
  if(qa&&qa.grupo){const L_=n=>qLbl(qByNro(lid,n)).toLowerCase();return cb.parcial?'Con '+money2(m)+': abono parcial a la '+L_(cb.desde)+'; quedan '+money2(cb.falta)+' y queda Incompleta.'
    :'Con '+money2(m)+': '+(cb.hasta>cb.desde?'cubre de la '+L_(cb.desde)+' a la '+L_(cb.hasta):'cubre la '+L_(cb.desde))+(cb.adel?' y adelanta '+money2(cb.adel)+' a las últimas cuotas':'')+'.'}
  return cb.parcial?'Con '+money2(m)+': abono parcial a la cuota '+cb.desde+'; quedan '+money2(cb.falta)+' y la cuota queda Incompleta.'
  :'Con '+money2(m)+': '+(cb.hasta>cb.desde?'cubre las cuotas '+cb.desde+' a '+cb.hasta:'cubre la cuota '+cb.desde)+(cb.adel?' y adelanta '+money2(cb.adel)+' a las últimas cuotas':'')+'.'};
function cuotaSync(l,changed){
  const sel=$('#ve-cuota'),h=$('#h-ve-cuota'),mi=$('#ve-monto');if(!sel)return;
  const O=l?cuotaOpc(l.id):[],cur=sel.value,tg=O.some(o=>String(o.nro)===cur)?Number(cur):O.length===1?O[0].nro:null;
  const P=l?(tg?cuotaPend(l.id,null,tg):O.length?{elige:true}:cuotaPend(l.id)):null;
  if(P&&P.elige){sel.innerHTML='<option value="">Elige la cuota</option>'+O.map(o=>`<option value="${o.nro}">${esc(o.lbl)}</option>`).join('');sel.disabled=false;
    const pr=porRegistrar(l.id);if(h)h.innerHTML=(pr.length?'<span style="color:var(--bad)">Hay '+pr.length+' cuota'+(pr.length>1?'s':'')+' vencida'+(pr.length>1?'s':'')+' por registrar. Para pagarlas, elige «primera pendiente» y regístralas en orden.</span><br>':'')+'Elige la cuota: la próxima a vencer, la última vencida o la primera pendiente.';
    if(mi&&mi.dataset.auto==='1')mi.value='';return}
  if(!P){sel.innerHTML='<option value="">Primero elige el lote</option>';sel.disabled=true;if(h)h.textContent='Sale del cronograma del lote (Cobranza).'}
  else if(P.sin){sel.innerHTML='<option value="">Sin cronograma</option>';sel.disabled=true;if(h)h.innerHTML='<span style="color:var(--bad)">Este lote no tiene cronograma.</span> Para una boleta de cuota, primero ármalo en Cobranza › Cronograma. Separación e inicial sí se pueden emitir sin él.'}
  else if(P.fin){sel.innerHTML='<option value="0">Cuotas completas</option>';sel.disabled=true;if(h)h.textContent='Todas las cuotas del cronograma ya están cubiertas.'}
  else{const pr=porRegistrar(l.id);
    sel.innerHTML=(O.length>1?'<option value="">Elige la cuota</option>':'')+(O.length?O.map(o=>`<option value="${o.nro}" ${o.nro===tg?'selected':''}>${esc(o.lbl)}</option>`).join(''):`<option value="${P.q.nro}">${P.q.grupo?esc(qLbl(P.q)):'Cuota '+P.q.nro+' de '+P.n}</option>`);sel.disabled=O.length<2;
    if(mi&&(changed==='ve-lot'||changed==='ve-proy'||changed==='ve-cli'||mi.dataset.auto==='1')&&changed!=='ve-monto'){mi.value=P.min.toFixed(2);mi.dataset.auto='1'}
    const m=num(mi&&mi.value),cb=l&&cuotaCubre(l.id,m,null,tg);
    if(h)h.innerHTML=(pr.length?'<span style="color:var(--bad)">Hay '+pr.length+' cuota'+(pr.length>1?'s':'')+' vencida'+(pr.length>1?'s':'')+' por registrar. Para pagarlas, elige «primera pendiente» y regístralas en orden.</span><br>':'')+(P.q&&cuotasEstado(l.id).find(e=>e.q.id===P.q.id).pag>0.005?(P.q.grupo?'La '+qLbl(P.q).toLowerCase():'La cuota '+P.q.nro)+' ya tiene abonos: le faltan ':'Monto de la cuota: ')+'<b>'+money2(P.min)+'</b>. Si pagas menos, queda Incompleta; si pagas más, cubre las cuotas siguientes completas y lo que sobra reduce las últimas.'+(cb?'<br>'+cubreTxt(P,cb,m):'')}
}
/* suma abonada de un lote (boletas no anuladas) */
/* ej.: 7 cuotas de S/ 1000, pagó 1 y 2; paga S/ 3500 → «CUOTAS 3 A 5 PAGADAS»
   (la cuota 5 recibe S/ 1500; ese adicional reduce el final: la cuota 6 sigue en S/ 1000 y la 7 queda en S/ 500) */
const cuotaTxt0=b=>b.cuota_nro&&Number(b.cuota_falta)>0?'ABONO A CUOTA '+b.cuota_nro:b.cuota_nro?(b.cuota_hasta&&b.cuota_hasta>b.cuota_nro?'CUOTAS '+b.cuota_nro+' A '+b.cuota_hasta+' PAGADAS':'CUOTA '+b.cuota_nro+' PAGADA'):'';
/* cuota en partes: «ABONO A CUOTA 25 (PARTE 1 DE 2)», «CUOTA 25 (PARTE 1 DE 2) PAGADA», «CUOTA 25 PAGADA», «CUOTAS 3 A 5 PAGADAS» */
const cuotaTxt=b=>{if(!b.cuota_nro)return '';const qa=qByNro(b.lote_id,b.cuota_nro);if(!qa||!qa.grupo)return cuotaTxt0(b);
  if(Number(b.cuota_falta)>0)return 'ABONO A '+qLblU(qa);const z=(b.cuota_hasta&&qByNro(b.lote_id,b.cuota_hasta))||qa;
  if(qa.parte===1&&qUlt(z))return qa.grupo===z.grupo?'CUOTA '+qa.grupo+' PAGADA':'CUOTAS '+qa.grupo+' A '+z.grupo+' PAGADAS';
  return qa.id===z.id?qLblU(qa)+' PAGADA':qLblU(qa)+' A '+qLblU(z)+' PAGADAS'};
const pagBol=lid=>V.bol.filter(b=>b.lote_id===lid&&!b.anulada).reduce((a,b)=>a+aporte(b),0);
/* separación e inicial marcadas en el cronograma: cuentan como pagadas mientras no haya boletas de
   separación o inicial (ni pago anterior) que las cubran; así no se cuentan dos veces */
const sepIniDecl=l=>{if(!l||!V.cuo.some(q=>q.lote_id===l.id))return 0;const d=Number(l.separacion||0)+Number(l.inicial||0);if(!(d>0))return 0;
  const si=V.bol.filter(b=>b.lote_id===l.id&&!b.anulada&&!b.desistida&&(b.tipo==='Separacion'||b.tipo==='Inicial')).reduce((a,b)=>a+aporte(b),0);
  return Math.round(Math.max(0,d-Number(l.pagado_previo||0)-si)*100)/100};
/* pagado del lote = lo pagado antes de este sistema + separación/inicial del cronograma + boletas no anuladas */
const abonado=lid=>{const l=V.lot.find(x=>x.id===lid);return (l?Number(l.pagado_previo||0)+sepIniDecl(l):0)+pagBol(lid)};
function emitCheck(){
  clearErrs();let ok=true;const d=emitDraft(),h=hoy(),c=cliBy(d.cli),t=d.tipo;
  {const l0=V.lot.find(x=>x.id===d.lot);if(l0&&(t==='Contado'||t==='Gratuito'))d.monto=Math.max(0,Number(l0.precio)-abonado(l0.id)).toFixed(2);if(t==='Gratuito')d.fab=d.fem;if(t!=='Dacion')d.desc=''}
  const m=num(d.monto);
  if(!t){setErr('ve-tipo','Elige el tipo de boleta.');ok=false}
  if(!d.cli||!c){setErr('ve-cli','Elige el cliente de la lista.');ok=false}else if(!c.activo){setErr('ve-cli','El cliente está inactivo.');ok=false}
  else if(missing(c).length){setErr('ve-cli','Al cliente le falta: '+missing(c).join(', ')+'. Complétalo en Clientes › ficha › Editar.');ok=false}
  if(!d.pid){setErr('ve-proy','Elige el proyecto.');ok=false}
  else{const vp=vpOf(d.pid);if(vp&&!vp.serie){setErr('ve-proy','Este proyecto no tiene serie de boletas: asígnala en Proyectos y lotes › Editar datos de venta.');ok=false}}
  if(!d.lot){setErr('ve-lot','Elige el lote.');ok=false}
  else if(lotMon(V.lot.find(x=>x.id===d.lot))==='USD'){setErr('ve-lot','Este lote es en dólares: por ahora las boletas nuevas solo se emiten en soles.');ok=false}
  if(!(m>0)){setErr('ve-monto',t==='Gratuito'||t==='Contado'?'El lote no tiene saldo pendiente.':'Escribe un monto mayor que 0.');ok=false}else if(Math.round(m*100)!==Math.round(m*100*1e6)/1e6){setErr('ve-monto','Usa como máximo dos decimales.');ok=false}
  else{const l=V.lot.find(x=>x.id===d.lot);if(l&&m>Number(l.precio)-abonado(l.id)+0.001){setErr('ve-monto','El monto supera el saldo del lote ('+money2(Math.max(0,l.precio-abonado(l.id)))+').');ok=false}}
  if(!d.fab){setErr('ve-fab','Indica la fecha del abono.');ok=false}else if(d.fab>h){setErr('ve-fab','La fecha del abono no puede ser futura.');ok=false}
  if(!d.op&&t!=='Dacion'&&t!=='Gratuito'){setErr('ve-op','Escribe el número de operación.');ok=false}
  /* toda boleta lleva su comprobante (también título gratuito: el documento de la transferencia) */
  {const le=linkErr(d.link);if(le){setErr('ve-link',le);ok=false}}
  if(t==='Gratuito')d.op='';
  if(!d.fem){setErr('ve-fem','Indica la fecha de emisión.');ok=false}else if(d.fem>h){setErr('ve-fem','La fecha de emisión no puede ser futura.');ok=false}
  else if(d.fem<addDays(h,-6)){setErr('ve-fem','No puede tener más de 7 días: SUNAT ya no la recibiría.');ok=false}else if(d.fab&&d.fem<d.fab){setErr('ve-fem','No puede ser anterior a la fecha del abono.');ok=false}
  {const l=V.lot.find(x=>x.id===d.lot),O=l&&t==='Cuota'?cuotaOpc(l.id):[],tg=O.some(o=>String(o.nro)===String(d.cuota))?Number(d.cuota):null;
   if(l&&t==='Cuota'&&O.length&&!tg){setErr('ve-cuota','Elige la cuota que paga.');ok=false}
   const P=l&&t==='Cuota'?cuotaPend(l.id,null,tg):null;d.tgt=tg;d.cuota=P&&P.q?P.q.nro:null;d.cuotaN=P&&P.q?P.n:null;d.cb=null;
   if(P&&P.sin){setErr('ve-cuota','Este lote no tiene cronograma: ármalo primero en Cobranza › Cronograma, o elige Separación o Inicial.');ok=false}
   else if(P&&P.fin){setErr('ve-cuota','Todas las cuotas ya están cubiertas.');ok=false}
   if(P&&P.q&&m>0)d.cb=cuotaCubre(l.id,m,null,tg)}
  {const l=V.lot.find(x=>x.id===d.lot);if(l)ok=siCheck('ve',l,t,1+(d.deps||[]).length)&&ok}
  const pay=payerCheck('ve',c);if(!pay.ok)ok=false;d.ptxt=pay.txt;d.pdoc=pay.doc||'';d.pnom=pay.nom||'';
  const box=$('#ve-dup-box');if(box&&!box.hidden&&!d.dup){setErr('ve-dup','Marca la confirmación o corrige el número de operación.');ok=false}
  /* depósitos adicionales: mismos datos obligatorios; cada uno sale en su propia boleta */
  if(!(t==='Cuota'||t==='Separacion'||t==='Inicial'))d.deps=[];
  const ops=[d.op];let tot=m||0;
  d.deps.forEach((x,i)=>{const k=i+2,mk=num(x.monto);
    if(!(mk>0)){setErr('ve-m'+k,'Escribe un monto mayor que 0.');ok=false}else if(Math.round(mk*100)!==Math.round(mk*100*1e6)/1e6){setErr('ve-m'+k,'Usa como máximo dos decimales.');ok=false}else tot+=mk;
    if(!x.fab){setErr('ve-f'+k,'Indica la fecha del abono.');ok=false}else if(x.fab>h){setErr('ve-f'+k,'La fecha del abono no puede ser futura.');ok=false}else if(d.fem&&d.fem<x.fab){setErr('ve-f'+k,'No puede ser posterior a la fecha de emisión.');ok=false}
    if(!x.op){setErr('ve-o'+k,'Escribe el número de operación.');ok=false}else if(ops.includes(x.op)){setErr('ve-o'+k,'Este número de operación ya está en otro depósito de esta boleta.');ok=false}
    else if(V.abo.some(a=>String(a.nro_operacion).toUpperCase()===x.op)){setErr('ve-o'+k,'Ya hay un abono registrado con este número de operación.');ok=false}
    ops.push(x.op);const le=linkErr(x.link);if(le){setErr('ve-l'+k,le);ok=false}});
  if(d.deps.length){const l=V.lot.find(x=>x.id===d.lot);if(l&&tot>Number(l.precio)-abonado(l.id)+0.001){setErr('ve-monto','Entre todos los depósitos ('+money2(tot)+') superan el saldo del lote ('+money2(Math.max(0,l.precio-abonado(l.id)))+').');ok=false}}
  if(!ok){const e=$('#mf .err:not(:empty)');if(e)e.scrollIntoView({block:'center',behavior:'smooth'});return}
  /* una boleta por depósito; en cuotas, cada una toma la cuota que toca después de las anteriores */
  {const l=V.lot.find(x=>x.id===d.lot),prior=[];
   d.items=[{monto:d.monto,fab:d.fab,op:d.op,link:d.link},...d.deps].map((x,i)=>{const it={...d,monto:x.monto,fab:x.fab,op:x.op,link:x.link,i};
     if(t==='Cuota'&&l){const P=cuotaPend(l.id,prior,d.tgt);it.cuota=P&&P.q?P.q.nro:null;it.cuotaN=P&&P.q?P.n:null;it.cb=P&&P.q?cuotaCubre(l.id,num(x.monto),prior,d.tgt):null}
     prior.push(num(x.monto));return it});
   if(t==='Cuota'&&d.items.some(it=>!it.cuota)){setErr('ve-monto','Con estos depósitos se pasan de la última cuota: revisa los montos.');return}}
  V.draft=d;previewEmit(d);
}
/* reglas de separación, inicial y contado por lote (boleta nueva 've' o anterior 'vr') */
function siCheck(p,l,t,n){
  if((t==='Separacion'||t==='Inicial'||t==='Contado')&&lotPend(l).length){setErr(p+'-tipo','Primero completa en el lote: '+lotPend(l).join(' y ')+' (ficha del cliente › Editar › «Modalidad y pagos»).');return false}
  if(t==='Separacion'||t==='Inicial'){const nm=t==='Separacion'?'separación':'inicial',ya=siBols(l.id,t).length;
    if(!siTipos(l).includes(t)){setErr(p+'-tipo','Este lote no tiene '+nm+' marcada. Márcala en la ficha del cliente › Editar › «Modalidad y pagos».');return false}
    if(ya+n>SI_MAX){setErr(p+'-tipo','Máximo '+SI_MAX+' boletas de '+nm+' por lote (ya tiene '+ya+').');return false}}
  if(t==='Cuota'&&mcFalta(l)&&V.cuo.some(q=>q.lote_id===l.id)){setErr(p+'-tipo','Este cronograma no tiene monto de cuota: agrégalo antes (ficha del cliente › Editar › «Modalidad y pagos», o Cobranza › Cronograma › «Agregar monto de cuota»).');return false}
  if(t==='Contado'){const F=siFalta(l);if(F.length){setErr(p+'-tipo','Antes del pago al contado falta '+siFaltaTxt(F)+'.');return false}}
  return true;
}
/* arma la boleta tal como saldrá (sin número: se asigna al emitir) */
function draftBoleta(d){
  const c=cliBy(d.cli),l=V.lot.find(x=>x.id===d.lot),p=vpOf(d.pid),e=V.emp,u=S.t&&S.t.who;
  return applyOv({serie:(p&&p.serie)||e.serie,correlativo:null,fecha_emision:d.fem,cli_tipo_doc:c.tipo_doc,cli_num_doc:c.num_doc,cli_nombre:c.nombres,cli_direccion:c.direccion,cli_distrito:c.distrito,cli_provincia:c.provincia,cli_departamento:c.departamento,
   proyecto_id:d.pid,prod_codigo:p.codigo,prod_descripcion:p.descripcion,local:p.local,lote_texto:({Separacion:'SEPARACIÓN DE LOTE NRO ',Inicial:'CUOTA INICIAL DE LOTE NRO ',Gratuito:'TRANSFERENCIA A TÍTULO GRATUITO DE LOTE NRO '}[d.tipo]||'LOTE ')+l.numero+(l.manzana?' MZ '+l.manzana:''),
   total:d.tipo==='Gratuito'?0:num(d.monto),afectacion:e.afectacion,tipo:d.tipo,valor_ref:d.tipo==='Gratuito'?num(d.monto):null,dacion_desc:d.desc||null,
   comentario:(d.tipo==='Gratuito'?'TRANSFERENCIA A TÍTULO GRATUITO. VALOR REFERENCIAL S/ '+num(d.monto).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
     :d.tipo==='Dacion'?'DACIÓN EN PAGO'+(d.desc?': '+d.desc:'')+(d.op?' NRO OP '+d.op:'')
     :({Contado:'PAGO AL CONTADO. ',Separacion:'SEPARACIÓN. ',Inicial:'CUOTA INICIAL. '}[d.tipo]||'')+'EL ABONO SE REALIZÓ EL '+fdate(d.fab)+' NRO OP '+d.op)+(d.ptxt||'')+(c.tiene_conyuge?' CÓNYUGE: '+c.conyuge_nombre+' DNI: '+c.conyuge_dni:''),emitido_nombre:(u&&u.name)||'Usuario',estado_sunat:'Pendiente',lote_id:d.lot,cuota_nro:d.cuota||null,cuota_hasta:d.cb?d.cb.hasta:null,cuota_total:d.cuotaN||null,cuota_adelanto:d.cb?d.cb.adel:null,cuota_falta:d.cb&&d.cb.parcial?d.cb.falta:null});
}
/* revisión antes de emitir o registrar: el detalle (descripción y texto del lote) y el comentario
   se pueden editar con un botón; si no se tocan, Supabase arma los mismos textos de siempre */
const OVK=[['det','prod_descripcion'],['com','comentario']];
/* el detalle completo, como sale en la boleta (descripción, lote y cuota), en un solo texto */
const detTxt=b=>b.detalle_libre?String(b.prod_descripcion||''):[b.prod_descripcion,b.lote_texto,...(b.cuota_nro?[cuotaTxt(b)]:[])].filter(Boolean).join('\n');
/* mismo formato que el texto editado (mayúsculas, sin espacios dobles ni líneas vacías), para comparar */
const detN=t=>String(t||'').toUpperCase().split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n');
function applyOv(b,it){if(it&&it.ov){if(it.ov.det&&it.ov.det!==detN(detTxt(b))){b.prod_descripcion=it.ov.det;b.detalle_libre=true}if(it.ov.com)b.comentario=it.ov.com}return b}
/* lee los campos editados de cada boleta; marca en rojo los que quedaron vacíos */
function ovRead(items){
  let ok=true;
  items.forEach((it,i)=>{const ov={};OVK.forEach(([k])=>{const e=$('#pv-'+k+'-'+i);if(!e)return;const v=k==='det'?String(e.value||'').toUpperCase().split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n'):U(e.value).replace(/\s+/g,' ').trim();
    if(!v){setErr('pv-'+k+'-'+i,k==='com'?'Escribe el comentario.':'Escribe el detalle.');ok=false}
    ov[k]=v});
   if(Object.keys(ov).length)it.ov=ov});
  if(!ok){const e=$('#mf .err:not(:empty)');if(e)e.scrollIntoView({block:'center',behavior:'smooth'})}
  return ok;
}
/* solo se envía a Supabase lo que cambió respecto del texto del sistema */
function ovParams(it,base){
  const p={};if(!it.ov)return p;
  if(it.ov.det&&it.ov.det!==detN(detTxt(base))){p.p_detalle=it.ov.det;p.p_detalle_libre=true}
  if(it.ov.com&&it.ov.com!==base.comentario)p.p_comentario=it.ov.com;
  return p;
}
const pvIn=(id,v,area,ph)=>`<div class="fld" style="margin:4px 0">${area?`<textarea id="${id}" rows="${Math.max(3,String(v).split('\n').length+1)}" maxlength="500" aria-label="${ph}" style="text-transform:uppercase">${esc(v)}</textarea>`:`<input id="${id}" value="${esc(v)}" maxlength="200" aria-label="${ph}" autocomplete="off" style="text-transform:uppercase">`}<div class="hint">${ph}</div><div class="err" id="e-${id}" role="alert"></div></div>`;
/* botón para activar la edición (y para volver al texto del sistema) */
/* boleta nueva de cuota: si al editar se quita la línea de la cuota (p. ej. «CUOTA 21 PAGADA») sale un aviso en rojo; no impide emitir */
const pvCuoAv=(b,i)=>{const ct=!b.externa&&b.cuota_nro?detN(cuotaTxt(b)):'';return ct?`<div class="small" id="pv-cw-${i}" data-ct="${esc(ct)}" style="color:var(--bad);display:none">Se recomienda dejar la línea «${esc(ct)}» en el detalle. Sin ella igual se emite y se cuenta como pagado.</div>`:''};
const pvCuoChk=t=>{const i=t.id.slice(7),w=$('#pv-cw-'+i);if(w)w.style.display=detN(t.value).split('\n').includes(w.dataset.ct)?'none':''};
const pvEditBtn=on=>`<button type="button" class="btn" data-act="v-pv-edit">${on?'↺ Volver al texto original':'✎ Editar detalle y comentario'}</button>`;
function bolHtml(b,ei){
  const ed=ei!=null&&ei!==false;
  const e=V.emp;
  return `<div class="full" style="grid-column:1/-1;border:1px solid var(--line);border-radius:10px;padding:12px;font-size:13px">
   <div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>${esc(e.razon_social)}</b><div class="small">${esc(e.direccion)}</div></div>
   <div style="border:1px solid var(--ink2);border-radius:6px;padding:6px 10px;text-align:center"><b>R.U.C : ${esc(e.ruc)}</b><div>${b.comprobante==='Factura'?'Factura':'Boleta'} Electrónica</div><div class="mono">N° ${b.correlativo?esc(bolNum(b)):esc(b.serie)+'-(se asigna al emitir)'}</div></div></div>
   <dl class="dl" style="margin-top:10px"><dt>Señor (es)</dt><dd>${esc(b.cli_nombre)}</dd><dt>${b.cli_tipo_doc==='RUC'?'R.U.C.':'DNI'}</dt><dd class="mono">${esc(b.cli_num_doc)}</dd><dt>Dirección</dt><dd>${esc(b.cli_direccion)}</dd><dt>Distrito / Ciudad</dt><dd>${esc(b.cli_distrito)} / ${esc(b.cli_provincia)}</dd>
   <dt>Fecha de emisión y vencimiento</dt><dd>${fdate(b.fecha_emision)}</dd><dt>Moneda / Pago</dt><dd>${b.moneda==='USD'?'DÓLARES':'SOL'} · CONTADO</dd><dt>Vendedor</dt><dd>${VEND}</dd>
   <dt>Tipo</dt><dd>${esc(tipoLbl(b.tipo))}${b.externa?' · <span class="small">boleta anterior, ya emitida en SUNAT</span>':''}</dd>
   <dt>Detalle</dt><dd>${ed?`<b class="mono">${esc(b.prod_codigo)}</b>${pvIn('pv-det-'+ei,detTxt(b),true,'Detalle completo · Cant. 1 UN')}${pvCuoAv(b,ei)}`
     :b.detalle_libre?`<b class="mono">${esc(b.prod_codigo)}</b> ${String(b.prod_descripcion||'').split('\n').map(esc).join('<br>')}<div class="small">Cant. 1 UN</div>`
     :`<b class="mono">${esc(b.prod_codigo)}</b> ${esc(b.prod_descripcion)}<div class="small">${esc(b.lote_texto)} · Cant. 1 UN</div>${b.cuota_nro?`<div class="small"><b>${esc(cuotaTxt(b))}</b></div>`:''}`}</dd>
   <dt>Comentario</dt><dd>${ed?pvIn('pv-com-'+ei,b.comentario,true,'Comentario'):esc(b.comentario)}</dd>
   <dt>${esc(b.afectacion)}</dt><dd class="mono">${bm(b)}</dd><dt>Total</dt><dd><b class="mono">${bm(b)}</b>${b.moneda==='USD'?(b.equiv_lote!=null?`<div class="small">Equivale a ${moneyM(b.equiv_lote,'PEN')} en el lote</div>`:''):`<div class="small">${esc(enLetras(b.total))}</div>`}${b.desistida?'<div class="small">De un dueño anterior que desistió: no suma al lote.</div>':''}</dd>${b.tipo==='Gratuito'?`<dt>Valor referencial</dt><dd class="mono">${money2(b.valor_ref)} <span class="small">(transferencia gratuita)</span></dd>`:''}<dt>Local</dt><dd>${esc(b.local)}</dd></dl></div>`;
}
function previewEmit(d){
  const I=d.items&&d.items.length?d.items:[d],n=I.length,ed=!!d.edit;
  openModal(n>1?'Revisa las '+n+' boletas antes de emitir':'Revisa la boleta antes de emitir',
   (n>1?`<p class="note full" style="grid-column:1/-1;margin:0">Se emitirá <b>una boleta por depósito</b> (${n}), en este orden.</p>`:'')+
   (ed?`<p class="note full" style="grid-column:1/-1;margin:0">Edita el detalle y el comentario${n>1?' de cada boleta':''}. Así saldrán en la boleta.</p>`:'')+
   I.map((it,i)=>(n>1?`<div class="full" style="grid-column:1/-1;margin-top:6px"><b>Boleta ${i+1} de ${n}</b> · depósito de ${money2(num(it.monto))} · op. ${esc(it.op)}</div>`:'')+bolHtml(draftBoleta(it),ed?i:null)).join('')+
   `<p class="note warn full" style="grid-column:1/-1;margin:0">Una vez emitida, la boleta no se edita: solo se puede anular.</p>`,
   `<button type="button" class="btn" data-act="v-ve-back">Volver a editar</button><button type="button" class="btn primary" data-act="v-ve-go">${n>1?'Emitir '+n+' boletas':'Emitir boleta'}</button>`,pvEditBtn(ed));
}
/* activa o desactiva la edición en la revisión (boleta nueva o anterior) */
function pvToggle(){
  const ant=$('#mf')&&$('#mf').dataset.pv==='vr',D=ant?V.antD:V.draft;if(!D)return;
  const I=ant?[D]:(D.items&&D.items.length?D.items:[D]);
  if(D.edit){I.forEach(it=>delete it.ov);D.edit=false}else D.edit=true;
  ant?previewAnt():previewEmit(D);
}
async function doEmit(btn){
  const D=V.draft;if(!D)return;
  if(D.items&&D.items.length>1)return doEmitVarias(btn,D);
  const d=D.items&&D.items[0]||D;clearErrs();if(D.edit&&!ovRead([d]))return;btn.disabled=true;btn.textContent='Emitiendo…';
  const c=cliBy(d.cli);
  const r=await sb.rpc('vb_emitir',{p_cliente:c.id,p_lote:d.lot,p_monto:num(d.monto),p_fecha_abono:d.fab,p_nro_op:d.op,p_fecha_emision:d.fem,...(d.cuota?{p_cuota:d.cuota}:{}),p_tipo:d.tipo,p_desc:d.desc||null,...(d.ptxt?{p_pag_doc:d.pdoc,p_pag_nombre:d.pnom}:{}),...ovParams(d,draftBoleta({...d,ov:null}))});
  if(r.error){btn.disabled=false;btn.textContent='Emitir boleta';toast(r.error.code==='42501'?'No tienes permiso para emitir.':r.error.code==='PGRST202'?'Falta ejecutar en Supabase el SQL vb_013.':(r.error.message||'No se pudo emitir.'));return}
  const b=Array.isArray(r.data)?r.data[0]:r.data;V.draft=null;
  if(d.link)await addLink(b.id,d.link);
  await loadAll();
  emitida(b.id,'<p class="hint">Enviando a SUNAT…</p>',true);
  /* se envía a SUNAT al momento para tener el XML y el CDR; si no responde, queda Pendiente y sale en el envío de la noche */
  const s_=bolPrueba(b)?{data:{estado:'Prueba',mensaje:'Boleta de prueba: no se envía a SUNAT.'}}:await sb.functions.invoke('vb-sunat',{body:{accion:'enviar',boleta_id:b.id}}).catch(e=>({error:e}));
  await loadAll();
  const x=V.bol.find(y=>y.id===b.id)||b,sd=(s_&&s_.data)||{};
  const msg=s_&&s_.error?'No se pudo conectar con SUNAT. Queda <b>Pendiente</b> y se enviará en el envío de la noche (o con «Reintentar envío»).'
    :'SUNAT: '+solPill(x)+(sd.mensaje?' <span class="small">'+esc(sd.mensaje)+'</span>':'');
  if($('#mf')&&$('#mf').dataset.emit===b.id)emitida(b.id,'<p class="hint">'+msg+'</p>');
}
/* varios depósitos: una boleta por cada uno, en orden; luego se envían a SUNAT */
async function doEmitVarias(btn,D){
  clearErrs();if(D.edit&&!ovRead(D.items))return;
  btn.disabled=true;const c=cliBy(D.cli),ok=[];let err='';
  for(const [i,d] of D.items.entries()){
    btn.textContent='Emitiendo '+(i+1)+' de '+D.items.length+'…';
    const r=await sb.rpc('vb_emitir',{p_cliente:c.id,p_lote:d.lot,p_monto:num(d.monto),p_fecha_abono:d.fab,p_nro_op:d.op,p_fecha_emision:d.fem,...(d.cuota?{p_cuota:d.cuota}:{}),p_tipo:d.tipo,p_desc:d.desc||null,...(d.ptxt?{p_pag_doc:d.pdoc,p_pag_nombre:d.pnom}:{}),...ovParams(d,draftBoleta({...d,ov:null}))});
    if(r.error){err='Depósito '+(i+1)+' (op. '+d.op+'): '+(r.error.code==='PGRST202'?'falta ejecutar en Supabase el SQL vb_013.':(r.error.message||'no se pudo emitir.'));break}
    const b=Array.isArray(r.data)?r.data[0]:r.data;ok.push(b.id);if(d.link)await addLink(b.id,d.link);
  }
  V.draft=null;await loadAll();
  const lista=()=>ok.map(id=>{const b=V.bol.find(y=>y.id===id);return b?`<div class="row" style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap;border-bottom:1px solid var(--line);padding:6px 0"><span><b class="mono">${esc(bolNum(b))}</b> · ${bm(b)} ${solPill(b)}</span><span><button type="button" class="btn sm" data-act="v-ver-bol" data-id="${b.id}">Ver</button> <button type="button" class="btn sm" data-act="v-pdf" data-id="${b.id}">PDF</button></span></div>`:''}).join('');
  const show=msg=>openModal(ok.length+' boleta'+(ok.length===1?'':'s')+' emitida'+(ok.length===1?'':'s'),`<div class="full" style="grid-column:1/-1">${err?`<p class="note warn" style="margin:0 0 8px">${esc(err)} Las anteriores sí se emitieron.</p>`:''}${lista()}<p class="hint">${msg}</p></div>`,
    `<button type="button" class="btn primary" data-act="v-emit">Emitir otra</button>`);
  if(!ok.length){btn.disabled=false;btn.textContent='Emitir '+D.items.length+' boletas';toast(err);return}
  show('Enviando a SUNAT…');
  for(const id of ok){const b=V.bol.find(x=>x.id===id);if(b&&bolPrueba(b))continue;await sb.functions.invoke('vb-sunat',{body:{accion:'enviar',boleta_id:id}}).catch(()=>null)}
  await loadAll();show('Si alguna quedó Pendiente, se enviará en el envío de la noche (o con «Reintentar envío»).');
}
function emitida(id,msg,wait){
  const b=V.bol.find(y=>y.id===id);if(!b)return;
  openModal('Boleta emitida',`<div class="full" style="grid-column:1/-1;text-align:center"><p style="font-size:18px;margin:6px 0"><b class="mono">${esc(bolNum(b))}</b></p>${msg}</div>`,
   `<button type="button" class="btn" data-act="v-emit">Emitir otra</button>`+
   (wait?'':`${b.xml_path?`<button type="button" class="btn" data-act="v-xml" data-k="xml" data-id="${b.id}">Descargar XML</button>`:''}${b.cdr_path?`<button type="button" class="btn" data-act="v-xml" data-k="cdr" data-id="${b.id}">Descargar CDR</button>`:''}`)+
   `<button type="button" class="btn primary" data-act="v-pdf" data-id="${b.id}">Descargar PDF</button>`);
  $('#mf').dataset.emit=id;
}
function verBol(id){
  const b=V.bol.find(x=>x.id===id);if(!b)return;
  openModal('Boleta '+bolNum(b),bolHtml(b)+`<dl class="dl full"><dt>Estado SUNAT</dt><dd>${solPill(b)}${b.sunat_mensaje?' <span class="small">'+esc(b.sunat_mensaje)+'</span>':''}</dd><dt>Emitida</dt><dd>${esc(b.emitido_nombre)} · ${esc(new Date(b.created_at).toLocaleString('es-PE'))}</dd><dt>Comprobante</dt><dd>${compBox(b)}</dd>${b.anulada?`<dt>Anulada</dt><dd>${esc(b.anulada_motivo||'')}${b.anulada_fecha?' · '+esc(new Date(b.anulada_fecha).toLocaleString('es-PE')):''}</dd>`:''}</dl>`,
   ``,bolActs(b));
  $('#mf').dataset.bol=id;
}
/* comprobante de una boleta: ver, quitar o agregar el enlace (las anteriores sin él salen en rojo) */
const sinComp=b=>!b.anulada&&V.enlOk&&!enlDe(b.id).length;
function compBox(b){
  const L=enlDe(b.id);
  return `<div class="vb-qbr" style="border:0;padding:0;justify-content:flex-start"><span>${L.length?L.map((x,n)=>`<span class="vb-ql"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.url)}">Abrir${L.length>1?' '+(n+1):''} ↗</a><button type="button" class="btn sm ghost" data-act="v-link-del" data-id="${x.id}" title="Quitar este enlace" aria-label="Quitar enlace">✕</button></span>`).join(''):'<span class="pill c">Falta comprobante</span>'}</span></div>
   <details class="vb-add" ${L.length?'':'open'}><summary class="small">${L.length?'＋ Agregar otro enlace':'Agregar el enlace del comprobante'}</summary><div class="fld" style="margin:6px 0 0"><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="vl-${b.id}" type="url" inputmode="url" aria-label="Enlace del comprobante" placeholder="https://drive.google.com/…" style="flex:1;min-width:0"><button type="button" class="btn" data-act="v-link-add" data-id="${b.id}">Agregar</button></div><div class="err" id="e-vl-${b.id}" role="alert"></div></div></details>`;
}
/* acciones de una boleta (las que se usaban en Defontana) */
function bolActs(b){
  const est=b.anulada?'Anulada':b.estado_sunat,i=b.id;
  const fmt=!(b.externa&&(b.comprobante==='Factura'||b.moneda==='USD'));
  return `<div class="actions">${fmt?`<button type="button" class="btn" data-act="v-pdf" data-id="${i}">PDF A4</button><button type="button" class="btn" data-act="v-ticket" data-id="${i}">Ticket 80 mm</button>
   <button type="button" class="btn" data-act="v-mail" data-id="${i}">Enviar email</button>`:'<span class="hint" style="align-self:center">Comprobante anterior: su PDF es el original (enlace del comprobante).</span>'}${b.xml_path?`<button type="button" class="btn" data-act="v-xml" data-k="xml" data-id="${i}">Descargar XML</button>`:''}${b.cdr_path?`<button type="button" class="btn" data-act="v-xml" data-k="cdr" data-id="${i}">Descargar CDR</button>`:''}
   ${!b.externa&&(est==='Pendiente'||est==='Rechazada')?`<button type="button" class="btn" data-act="v-retry" data-id="${i}">Reintentar envío</button>`:''}
   ${b.externa&&!b.anulada&&V.v20?`<button type="button" class="btn" data-act="v-edit-ant" data-id="${i}">Corregir</button>`:''}${V.v20?`<button type="button" class="btn" data-act="v-hist" data-k="bol" data-id="${i}">Historial</button>`:''}
   ${!b.anulada&&isAdmin()?`<button type="button" class="btn danger" data-act="v-anular" data-id="${i}">Anular</button>`:''}</div>`;
}
async function retry(id,btn){
  {const b=V.bol.find(x=>x.id===id);if(b&&bolPrueba(b)){toast('Es una boleta de prueba: no se envía a SUNAT.');return}}
  btn.disabled=true;btn.textContent='Enviando…';
  const r=await sb.functions.invoke('vb-sunat',{body:{accion:'enviar',boleta_id:id}});
  btn.disabled=false;btn.textContent='Reintentar envío';
  if(r.error){toast('No se pudo conectar con el envío a SUNAT. La boleta sigue Pendiente.');return}
  await loadAll();closeModal();const d=r.data||{};toast('SUNAT: '+(d.estado||'sin respuesta')+(d.mensaje?' · '+d.mensaje:''));
}
async function sunatNow(btn){
  btn.disabled=true;btn.textContent='Enviando…';
  const r=await sb.functions.invoke('vb-sunat',{body:{accion:'diario'}});
  btn.disabled=false;btn.textContent='Enviar a SUNAT ahora';
  if(r.error){toast('No se pudo conectar con el envío a SUNAT. Se intentará de nuevo esta noche.');return}
  const d=r.data||{};await loadAll();toast(`Enviadas: ${d.enviadas||0} · bajas: ${d.bajas||0}${d.errores&&d.errores.length?' · con errores, revisa el detalle':''}`);
}
/* descarga el XML o el CDR (cada uno por separado) */
async function getXml(id,cual){
  const b=V.bol.find(x=>x.id===id);if(!b)return;
  const paths=cual==='cdr'?[b.cdr_path]:cual==='xml'?[b.xml_path]:[b.xml_path,b.cdr_path];
  if(!paths.filter(Boolean).length){toast(cual==='cdr'?'Aún no hay CDR: SUNAT todavía no respondió.':'Aún no hay XML: la boleta no se ha enviado a SUNAT.');return}
  for(const pth of paths.filter(Boolean)){const r=await sb.storage.from('vb-docs').createSignedUrl(pth,120,{download:true});
    if(r.error){toast('No se pudo descargar el archivo.');return}const a=document.createElement('a');a.href=r.data.signedUrl;a.download='';document.body.appendChild(a);a.click();a.remove()}
}
/* email: descarga el PDF y abre el correo con el mensaje listo para adjuntarlo */
async function mailBol(id,btn){
  const b=V.bol.find(x=>x.id===id);if(!b)return;const c=cliBy(b.cliente_id);
  if(!c||!c.email){toast('El cliente no tiene email registrado.');return}
  await pdfBoleta(id,btn);
  const sub=`Boleta electrónica ${bolNum(b)} - ${V.emp.razon_social}`;
  const body=`Estimado(a) ${b.cli_nombre}:\n\nLe enviamos su boleta electrónica ${bolNum(b)} del ${fdate(b.fecha_emision)} por ${money2(b.total)}, correspondiente a ${b.lote_texto} del proyecto ${projName(b.proyecto_id)}.\n\nAtentamente,\n${V.emp.razon_social}\n${V.emp.telefono}`;
  location.href='mailto:'+encodeURIComponent(c.email)+'?subject='+encodeURIComponent(sub)+'&body='+encodeURIComponent(body);
  toast('Se descargó el PDF: adjúntalo al correo que se abrió.');
}
function openAnular(id){
  const b=V.bol.find(x=>x.id===id);if(!b||!isAdmin())return;
  openModal('Anular boleta '+bolNum(b),`<p class="note warn full" style="grid-column:1/-1;margin:0">La boleta queda anulada y se comunica la baja a SUNAT. No se puede deshacer. El monto deja de contar en el saldo del lote.</p>`+
   fld('va-mot',req('Motivo de la anulación'),`<textarea id="va-mot" maxlength="200"></textarea>`,'Por ejemplo: monto equivocado, cliente equivocado. Sale en la comunicación de baja.',true),
   `<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn danger">Anular boleta</button>`);
  const f=$('#mf');f.dataset.kind='va';f.dataset.id=id;
}
async function saveAnular(){
  clearErrs();const f=$('#mf'),id=f.dataset.id,m=T(gv('va-mot'));
  if(m.length<5){setErr('va-mot','Escribe el motivo (al menos 5 caracteres).');return}
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Anulando…';
  const r=await sb.rpc('vb_anular',{p_boleta:id,p_motivo:m});
  if(r.error){btn.disabled=false;btn.textContent='Anular boleta';toast(r.error.code==='42501'?'Solo el administrador puede anular.':(r.error.message||'No se pudo anular.'));return}
  await loadAll();closeModal();toast('Boleta anulada');
}
/* corregir un comprobante anterior (registrado a mano o por carga masiva): queda en el historial con el motivo */
function openEditAnt(id){
  const b=V.bol.find(x=>x.id===id);if(!b||!b.externa||b.anulada)return;
  const l=V.lot.find(x=>x.id===b.lote_id),ab=V.abo.find(x=>x.id===b.abono_id)||{},lmon=l?lotMon(l):'PEN',bmon=b.moneda||'PEN';
  const monto=b.tipo==='Gratuito'?b.valor_ref:b.total;
  const tps=[...TIPOS,...(V.v18?TIPOS_ANT:[])].map(([v,n])=>`<option value="${v}" ${b.tipo===v?'selected':''}>${n}</option>`).join('');
  const nq=l?V.cuo.filter(q=>q.lote_id===l.id).length:0;
  const cq='<option value="">'+(V.v23?'Elige la cuota':'Sin cuota (en orden)')+'</option>'+Array.from({length:Math.max(nq,b.cuota_nro||0)},(_,i)=>`<option value="${i+1}" ${b.cuota_nro===i+1?'selected':''}>Cuota ${i+1}</option>`).join('');
  const yn=v=>`<option value="no" ${!v?'selected':''}>No</option><option value="si" ${v?'selected':''}>Sí</option>`;
  const body=`<p class="hint" style="grid-column:1/-1;margin:0">Comprobante anterior de <b>${esc(b.cli_nombre)}</b> · ${esc(b.lote_texto)} · ${esc(projName(b.proyecto_id))}. El cambio queda en el historial con tu nombre, la fecha, el valor anterior y el motivo.</p>`+
   (V.v18?fld('vz-comp',req('Comprobante'),`<select id="vz-comp"><option ${b.comprobante!=='Factura'?'selected':''}>Boleta</option><option ${b.comprobante==='Factura'?'selected':''}>Factura</option></select>`):'')+
   fld('vz-serie',req('Serie'),`<input id="vz-serie" maxlength="4" value="${esc(b.serie)}" autocomplete="off" style="text-transform:uppercase">`)+
   fld('vz-num',req('Número'),`<input id="vz-num" type="number" min="1" step="1" inputmode="numeric" value="${b.correlativo}">`)+
   fld('vz-fecha',req('Fecha de emisión'),`<input id="vz-fecha" type="date" max="${hoy()}" value="${esc(b.fecha_emision)}">`)+
   fld('vz-tipo',req('Tipo'),`<select id="vz-tipo">${tps}</select>`)+
   fld('vz-cuota',V.v23?req('N.° de cuota'):'N.° de cuota',`<select id="vz-cuota">${cq}</select>`,'Solo para el tipo Cuota.')+`<div id="vz-qprev" class="full" style="grid-column:1/-1"></div>`+
   fld('vz-monto',req('Monto'),`<input id="vz-monto" type="number" min="0" step="0.01" inputmode="decimal" value="${monto!=null?Number(monto):''}">`,'Total del comprobante, en su moneda.')+
   (V.v18?fld('vz-mon',req('Moneda'),`<select id="vz-mon"><option value="PEN" ${bmon==='PEN'?'selected':''}>Soles (S/)</option><option value="USD" ${bmon==='USD'?'selected':''}>Dólares (US$)</option></select>`)+
     fld('vz-eq',`<span id="l-vz-eq">Equivalente en moneda del lote (${lmon==='USD'?'US$':'S/'})</span>`,`<input id="vz-eq" type="number" min="0" step="0.01" inputmode="decimal" value="${b.equiv_lote!=null?Number(b.equiv_lote):''}">`,'Solo si el comprobante está en otra moneda que el lote. Vacío = se usa el tipo de cambio del contrato.'):'')+
   fld('vz-fab',req('Fecha del abono'),`<input id="vz-fab" type="date" max="${hoy()}" value="${esc(ab.fecha_abono||'')}">`)+
   fld('vz-op','Número de operación',`<input id="vz-op" autocomplete="off" style="text-transform:uppercase" value="${esc(ab.nro_operacion||'')}">`)+
   (V.v18?fld('vz-des',req('Desistida'),`<select id="vz-des">${yn(b.desistida)}</select>`,'Sí = es de un dueño anterior que desistió: no suma al lote.'):'')+
   fld('vz-det','Detalle',`<input id="vz-det" maxlength="250" value="${esc(b.prod_descripcion||'')}" style="text-transform:uppercase">`,'',true)+
   fld('vz-com','Comentario',`<textarea id="vz-com" maxlength="500" style="text-transform:uppercase">${esc(b.comentario||'')}</textarea>`,'',true)+
   fld('vz-mot',req('Motivo del cambio'),`<textarea id="vz-mot" maxlength="300"></textarea>`,'Por ejemplo: error de digitación en la carga, monto según el PDF original.',true);
  openModal('Corregir comprobante '+bolNum(b),body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Guardar cambios</button>`);
  const f=$('#mf');f.dataset.kind='vz';f.dataset.id=id;editAntSync();
}
function editAntSync(){
  const b=V.bol.find(x=>x.id===$('#mf').dataset.id);if(!b)return;const l=V.lot.find(x=>x.id===b.lote_id);
  const cu=$('#vz-cuota');if(cu){const on=gv('vz-tipo')==='Cuota';cu.disabled=!on;if(!on)cu.value=''}
  const eq=$('#vz-eq');if(eq){const otra=gv('vz-mon')!==(l?lotMon(l):'PEN')&&gv('vz-tipo')!=='Mora';eq.disabled=!otra;if(!otra)eq.value=''}
  const pv=$('#vz-qprev');if(pv)pv.innerHTML=l?editAntPrev(b,l):'';
}
/* comprobantes anteriores del lote que hoy están en una cuota distinta de la anotada (o sin cuota, «en orden»):
   antes de mover uno, se fijan a la cuota donde ya están, para que ninguno suba solo a llenar el hueco */
/* cuota donde está hoy un comprobante de cuota: la anotada o, si va «en orden», la primera que cubre */
const qDeBol=b=>{if(b.tipo!=='Cuota')return null;const e=cuotasEstado(b.lote_id).find(e=>e.refs.includes(b.id));return e?Number(e.q.nro):Number(b.cuota_nro)||null};
function pinsAnt(b){
  const E=cuotasEstado(b.lote_id),out=[];
  V.bol.filter(x=>x.lote_id===b.lote_id&&x.id!==b.id&&x.externa&&!x.anulada&&!x.desistida&&x.tipo==='Cuota').forEach(x=>{
    if(V.v23&&qNb(x))return;const e=E.find(e=>e.refs.includes(x.id));if(e&&Number(e.q.nro)!==Number(x.cuota_nro))out.push([x,Number(e.q.nro)])});
  return out;
}
/* al mover un comprobante a otra cuota: cómo quedan la cuota de origen y la de destino (se simula antes de guardar) */
function editAntPrev(b,l){
  const tipo=gv('vz-tipo'),nq=tipo==='Cuota'?Number(gv('vz-cuota'))||null:null,oq0=b.tipo==='Cuota'?Number(b.cuota_nro)||null:null,oq=qDeBol(b),m=num(gv('vz-monto'));
  if(nq===oq0&&!(oq&&m>0&&Math.abs(m-Number(b.total))>0.005))return '';
  const cer=[oq,nq].filter(Boolean).map(n=>qByNro(l.id,n)).find(q=>q&&q.cerrada);
  if(cer)return `<div class="note warn" style="margin:0">La cuota ${cer.nro} está cerrada. Para mover o cambiar este comprobante, primero ábrela con «Reabrir» en el cronograma.</div>`;
  const pins=pinsAnt(b),bk={tipo:b.tipo,cuota_nro:b.cuota_nro,total:b.total},pk=pins.map(([x])=>x.cuota_nro);
  pins.forEach(([x,n])=>x.cuota_nro=n);
  Object.assign(b,{tipo:tipo||b.tipo,cuota_nro:nq,total:m>0&&tipo!=='Gratuito'?m:b.total});let E;try{E=cuotasEstado(l.id)}finally{Object.assign(b,bk);pins.forEach(([x],i)=>x.cuota_nro=pk[i])}
  const ln=n=>{const e=E.find(x=>Number(x.q.nro)===n);if(!e)return '';const cuo=Number(e.q.monto);
    return `<li>Cuota ${n}: ${e.pagada?`<b>pagada</b> (${lm(l,e.pag)})`:e.pag>0.005?`queda <b>incompleta</b> con ${lm(l,e.pag)} de ${lm(l,cuo)}${n!==nq&&qCerrable(e)?' · podrás usar «Cerrar cuota» en el cronograma':''}`:`queda <b>sin pagos</b> (${lm(l,cuo)})`}</li>`};
  const L=[...new Set([oq,nq].filter(Boolean))].sort((x,y)=>x-y).map(ln).join('');
  return L?`<div class="hint" style="margin:0"><b>Así quedará el cronograma:</b><ul style="margin:4px 0 0;padding-left:18px">${L}</ul>${pins.length?`<div>Los otros ${pins.length} comprobante${pins.length>1?'s':''} del lote se quedan en la cuota donde ya están (queda en el historial).</div>`:''}</div>`:'';
}
async function saveEditAnt(){
  clearErrs();const f=$('#mf'),id=f.dataset.id,b=V.bol.find(x=>x.id===id);if(!b)return;
  const ab=V.abo.find(x=>x.id===b.abono_id)||{};let ok=true;const bad=(k,m)=>{setErr(k,m);ok=false};
  const serie=U(gv('vz-serie')),nro=Number(gv('vz-num')),fe=gv('vz-fecha'),tipo=gv('vz-tipo'),m=num(gv('vz-monto')),fab=gv('vz-fab'),mot=T(gv('vz-mot'));
  if(!/^[A-Z0-9]{4}$/.test(serie))bad('vz-serie','La serie tiene 4 caracteres (ej. B001).');
  if(!(Number.isInteger(nro)&&nro>0))bad('vz-num','Escribe el número del comprobante.');
  else if(V.bol.some(x=>x.id!==id&&x.serie===serie&&x.correlativo===nro))bad('vz-num','Ya existe el comprobante '+serie+'-'+nro+'.');
  if(!fe)bad('vz-fecha','Elige la fecha de emisión.');else if(fe>hoy())bad('vz-fecha','No puede ser una fecha futura.');
  if(!tipo)bad('vz-tipo','Elige el tipo.');
  if(!(m>0))bad('vz-monto','Escribe un monto mayor que 0.');
  if(!fab)bad('vz-fab','Elige la fecha del abono.');else if(fe&&fab>fe)bad('vz-fab','No puede ser posterior a la fecha de emisión.');
  const eqEl=$('#vz-eq'),eq=eqEl&&!eqEl.disabled?gv('vz-eq'):'';
  if(eq&&!(num(eq)>0))bad('vz-eq','Escribe un monto mayor que 0 o déjalo vacío.');
  if(mot.length<5)bad('vz-mot','Escribe el motivo del cambio (al menos 5 caracteres).');
  if(V.v23&&tipo==='Cuota'&&!gv('vz-cuota'))bad('vz-cuota','Elige la cuota: cada boleta queda fija en su cuota.');
  {const nq=tipo==='Cuota'?Number(gv('vz-cuota'))||null:null,oq=b.tipo==='Cuota'?Number(b.cuota_nro)||null:null;
   if(nq!==oq||(oq&&Math.abs(m-Number(b.total))>0.005)||tipo!==b.tipo){const cer=[oq,nq].filter(Boolean).map(n=>qByNro(b.lote_id,n)).find(q=>q&&q.cerrada);
    if(cer)bad('vz-cuota','La cuota '+cer.nro+' está cerrada: primero ábrela con «Reabrir» en el cronograma.')}}
  if(!ok)return;
  const p={serie,numero:nro,fecha:fe,tipo,monto:m,cuota:tipo==='Cuota'?(gv('vz-cuota')||''):'',fecha_abono:fab,nro_op:U(gv('vz-op')),detalle:T(gv('vz-det')),comentario:T(gv('vz-com'))};
  if($('#vz-comp'))p.comprobante=gv('vz-comp');
  if($('#vz-mon')){p.moneda=gv('vz-mon');p.equiv_lote=eq?num(eq):''}
  if($('#vz-des'))p.desistida=gv('vz-des')==='si';
  const same=serie===b.serie&&nro===b.correlativo&&fe===b.fecha_emision&&tipo===b.tipo&&m===Number(b.tipo==='Gratuito'?b.valor_ref:b.total)&&String(p.cuota)===String(b.cuota_nro||'')&&fab===ab.fecha_abono&&p.nro_op===U(ab.nro_operacion||'')&&U(p.detalle)===U(b.prod_descripcion||'')&&U(p.comentario)===U(b.comentario||'')
    &&(!$('#vz-comp')||p.comprobante===(b.comprobante||'Boleta'))&&(!$('#vz-mon')||(p.moneda===(b.moneda||'PEN')&&String(p.equiv_lote)===String(b.equiv_lote!=null?Number(b.equiv_lote):'')))&&(!$('#vz-des')||p.desistida===!!b.desistida);
  if(same){toast('No cambiaste ningún dato.');return}
  const mueve=String(p.cuota)!==String(b.tipo==='Cuota'?(b.cuota_nro||''):'')||(b.tipo==='Cuota'&&m!==Number(b.total));
  const pins=mueve?pinsAnt(b):[];
  const r=await busy(f,async()=>{for(const [x,n] of pins){const e=await sb.rpc('vb_editar_anterior',{p_id:x.id,p:{cuota:String(n)},p_motivo:'Se fija en la cuota '+n+', donde ya estaba, al mover '+bolNum(b)});if(e.error)return e}
    return sb.rpc('vb_editar_anterior',{p_id:id,p,p_motivo:mot})},'vb_020');if(!r)return;
  const oq0=qDeBol(b),lid0=b.lote_id;
  await loadAll();closeModal();
  const eo=oq0&&String(p.cuota)!==String(oq0)?cuotasEstado(lid0).find(e=>Number(e.q.nro)===oq0):null;
  toast(eo&&qCerrable(eo)?'Comprobante movido. La cuota '+oq0+' quedó incompleta: puedes usar «Cerrar cuota» en el cronograma.':'Comprobante corregido. El cambio quedó en el historial.');
}
/* boletas anteriores: ya emitidas en SUNAT (antes de este sistema). Cuentan para lo pagado y el cronograma; no se reenvían */
function openAnt(){
  const act=emitProys();
  if(!act.length){toast('No hay proyectos activos de la empresa de las boletas (Proyectos y lotes › Lotes y clientes).');return}
  const po='<option value="">Elige el proyecto</option>'+act.map(p=>`<option value="${p.proyecto_id}">${esc(projName(p.proyecto_id))} (${esc(p.codigo)})</option>`).join('');
  const tp='<option value="">Elige el tipo</option>'+[...TIPOS,...(V.v18?[['Mora','Mora (pago de mora)']]:[])].map(([v,n])=>`<option value="${v}">${n}</option>`).join('');
  const body=`<p class="hint" style="grid-column:1/-1;margin:0">Para las boletas que ya se emitieron en SUNAT antes de usar este sistema. Cuentan para lo pagado y el cronograma del lote, pero <b>no se vuelven a enviar a SUNAT</b>. Todos los campos son obligatorios.</p>`+
   fld('vr-proy',req('Proyecto'),`<select id="vr-proy">${po}</select>`,'',true)+
   fld('vr-cliq','Buscar cliente',`<input id="vr-cliq" type="search" placeholder="Escribe DNI o parte del nombre" autocomplete="off">`,'Filtra la lista de abajo.')+
   fld('vr-cli',req('Cliente'),`<select id="vr-cli">${cliOptsProy('','','')}</select>`,'Solo los clientes con lote en este proyecto.')+
   fld('vr-lot',req('Lote'),`<select id="vr-lot">${lotOpts('','','')}</select>`,'<span id="h-vr-lot"></span>')+
   fld('vr-tipo',req('Tipo de boleta'),`<select id="vr-tipo">${tp}</select>`)+
   fld('vr-cuota',req('Cuota que pagó'),`<select id="vr-cuota" disabled><option value="">Primero elige el lote</option></select>`,'<span id="h-vr-cuota">Sale del cronograma del lote, en orden desde la primera.</span>',true)+
   fld('vr-serie',req('Serie'),`<input id="vr-serie" maxlength="4" value="B001" autocomplete="off" style="text-transform:uppercase">`,'Como figura en la boleta. Las de Defontana son B001; cámbiala si la boleta tiene otra serie.')+
   fld('vr-num',req('Número'),`<input id="vr-num" type="number" min="1" step="1" inputmode="numeric" autocomplete="off">`,'Sin ceros a la izquierda (ej. 11). Si es de la misma serie y mayor que la última del sistema, las nuevas boletas seguirán desde ese número.')+
   fld('vr-fecha',req('Fecha de emisión'),`<input id="vr-fecha" type="date" max="${hoy()}">`)+
   fld('vr-fab',`<span id="l-vr-fab">${req('Fecha del abono')}</span>`,`<input id="vr-fab" type="date" max="${hoy()}">`,'No puede ser posterior a la fecha de emisión.')+
   fld('vr-op',`<span id="l-vr-op">${req('Número de operación')}</span>`,`<input id="vr-op" autocomplete="off" style="text-transform:uppercase">`,'Como figura en el voucher del banco.')+
   fld('vr-link',req('Enlace del comprobante (Drive)'),`<input id="vr-link" type="url" inputmode="url" autocomplete="off" placeholder="https://drive.google.com/…">`,LINK_H)+
   fld('vr-monto',req('Monto (S/)'),`<input id="vr-monto" type="number" min="0" step="0.01" inputmode="decimal">`,'<span id="h-vr-monto">Total de la boleta. En título gratuito, su valor referencial.</span>')+
   `<div class="fld full"><label class="checks" style="gap:8px"><input type="checkbox" id="vr-otro" style="width:auto"><span>Paga otra persona</span></label></div>`+
   `<div id="vr-otro-box" style="display:contents">`+
   fld('vr-pdoc',req('DNI o RUC de quien paga'),`<input id="vr-pdoc" inputmode="numeric" maxlength="11" autocomplete="off">`,'<span id="h-vr-pdoc">DNI de 8 dígitos o RUC de 11.</span>')+
   fld('vr-pnom',`<span id="l-vr-pnom">${req('Apellidos y nombres de quien paga')}</span>`,`<input id="vr-pnom" autocomplete="off" style="text-transform:uppercase">`)+`</div>`;
  openModal('Registrar boleta anterior',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Revisar boleta</button>`);
  $('#mf').dataset.kind='vr';antSync('');
}
function antSync(changed){
  const esM=gv('vr-tipo')==='Mora';
  if(changed==='vr-proy'||changed==='vr-cliq'||changed==='vr-tipo'){$('#vr-cli').innerHTML=cliOptsProy(gv('vr-proy'),gv('vr-cliq'),gv('vr-cli'),esM);if(changed!=='vr-tipo')changed='vr-cli'}
  if(changed==='vr-cli'||changed==='vr-tipo'){const c=cliBy(gv('vr-cli'));$('#vr-lot').innerHTML=lotOpts(gv('vr-proy'),c&&c.id,gv('vr-lot'),esM)}
  if(changed==='vr-cli'&&gv('vr-lot'))changed='vr-lot';
  const l=V.lot.find(x=>x.id===gv('vr-lot')),h=$('#h-vr-lot');
  if(h)h.innerHTML=!l?'':esM?(M_=>'Mora del lote: '+money2(M_.tot)+' · pagada: '+money2(M_.pag)+' · <b>pendiente: '+money2(M_.pend)+'</b>. No cambia el saldo del lote.')(moraLote(l.id)):esc('Precio: '+lm(l,l.precio)+' · pagado: '+lm(l,abonado(l.id))+' · saldo: '+lm(l,Math.max(0,l.precio-abonado(l.id))));
  payerSync('vr');
  {const t_=gv('vr-tipo'),sh=(id,on)=>{const e=$('#'+id);if(e)e.closest('.fld').style.display=on?'':'none'};
   sh('vr-fab',t_!=='Gratuito');sh('vr-op',t_!=='Gratuito');sh('vr-link',true);const lo=$('#l-vr-op');if(lo)lo.innerHTML=t_==='Dacion'?'Número de operación (opcional)':req('Número de operación')}
  /* tipo cuota: mismo criterio que Nueva boleta (cuota en orden, monto no menor que ella) */
  const box=$('#vr-cuota'),hq=$('#h-vr-cuota'),mi=$('#vr-monto'),esC=gv('vr-tipo')==='Cuota';if(!box)return;
  box.closest('.fld').style.display=esC?'':'none';if(!esC)return;
  const O=l?cuotaOpc(l.id):[],cur=box.value,tg=O.some(o=>String(o.nro)===cur)?Number(cur):O.length===1?O[0].nro:null;
  if(l&&O.length>1&&!tg){box.innerHTML='<option value="">Elige la cuota</option>'+O.map(o=>`<option value="${o.nro}">${esc(o.lbl)}</option>`).join('');box.disabled=false;if(hq)hq.textContent='Elige la cuota: la próxima a vencer, la última vencida o la primera pendiente (para registrar en orden).';return}
  const P=l?cuotaPend(l.id,null,tg):null;
  if(!P){box.innerHTML='<option value="">Primero elige el lote</option>';if(hq)hq.textContent='Sale del cronograma del lote, en orden desde la primera.';return}
  if(P.sin){box.innerHTML='<option value="">Sin cronograma</option>';if(hq)hq.innerHTML='<span style="color:var(--bad)">Este lote no tiene cronograma.</span> Ármalo primero en Cobranza › Cronograma.';return}
  if(P.fin){box.innerHTML='<option value="">Cuotas completas</option>';if(hq)hq.textContent='Todas las cuotas ya están cubiertas.';return}
  box.innerHTML=(O.length>1?'<option value="">Elige la cuota</option>':'')+(O.length?O.map(o=>`<option value="${o.nro}" ${o.nro===tg?'selected':''}>${esc(o.lbl)}</option>`).join(''):`<option value="${P.q.nro}">Cuota ${P.q.nro} de ${P.n}</option>`);box.disabled=O.length<2;
  if(mi&&(changed==='vr-lot'||changed==='vr-tipo'||changed==='vr-cli'||changed==='vr-cuota'||!mi.value))mi.value=P.min.toFixed(2);
  const m=num(mi&&mi.value),cb=cuotaCubre(l.id,m,null,tg);
  if(hq)hq.innerHTML='Le falta a la cuota: <b>'+money2(P.min)+'</b>. Si el monto es menor, queda Incompleta.'+(cb?' '+cubreTxt(P,cb,m):'');
}
async function saveAnt(){
  clearErrs();let ok=true;const f=$('#mf'),h=hoy(),c=cliBy(gv('vr-cli')),l=V.lot.find(x=>x.id===gv('vr-lot'));
  const serie=U(gv('vr-serie')),nro=Number(gv('vr-num')),fe=gv('vr-fecha'),t=gv('vr-tipo'),m=num(gv('vr-monto'));
  if(!gv('vr-proy')){setErr('vr-proy','Elige el proyecto.');ok=false}
  if(!c){setErr('vr-cli','Elige el cliente de la lista.');ok=false}
  if(!l){setErr('vr-lot','Elige el lote.');ok=false}
  else if(lotMon(l)==='USD'&&t!=='Mora'){setErr('vr-lot','Este lote es en dólares: sus comprobantes anteriores se registran con la carga masiva (Clientes › Carga masiva).');ok=false}
  if(!t){setErr('vr-tipo','Elige el tipo de boleta.');ok=false}
  if(!/^[A-Z0-9]{4}$/.test(serie)){setErr('vr-serie','La serie tiene 4 caracteres (ej. B001).');ok=false}
  if(!(nro>0)||!Number.isInteger(nro)){setErr('vr-num','Escribe el número de la boleta.');ok=false}
  else if(V.bol.some(b=>b.serie===serie&&b.correlativo===nro)){setErr('vr-num','La boleta '+serie+'-'+String(nro).padStart(8,'0')+' ya está registrada.');ok=false}
  if(!fe){setErr('vr-fecha','Indica la fecha de emisión.');ok=false}else if(fe>h){setErr('vr-fecha','La fecha no puede ser futura.');ok=false}
  const fab=t==='Gratuito'?fe:gv('vr-fab'),op=t==='Gratuito'?'':U(gv('vr-op'));
  if(t!=='Gratuito'){if(!fab){setErr('vr-fab','Indica la fecha del abono.');ok=false}else if(fe&&fab>fe){setErr('vr-fab','No puede ser posterior a la fecha de emisión.');ok=false}}
  if(!op&&t&&t!=='Dacion'&&t!=='Gratuito'){setErr('vr-op','Escribe el número de operación.');ok=false}
  const link=gv('vr-link');{const le=linkErr(link);if(le){setErr('vr-link',le);ok=false}}
  if(l&&t&&t!=='Mora'&&!siCheck('vr',l,t,1))ok=false;
  const pay=payerCheck('vr',c);if(!pay.ok)ok=false;
  if(!(m>0)){setErr('vr-monto','Escribe un monto mayor que 0.');ok=false}else if(Math.round(m*100)!==Math.round(m*100*1e6)/1e6){setErr('vr-monto','Usa como máximo dos decimales.');ok=false}
  else if(l&&t!=='Mora'&&m>Number(l.precio)-abonado(l.id)+0.001){setErr('vr-monto','Supera el saldo del lote ('+money2(Math.max(0,l.precio-abonado(l.id)))+').');ok=false}
  let cuota=null;
  let tgA=null;
  if(t==='Cuota'&&l){const O=cuotaOpc(l.id);tgA=O.some(o=>String(o.nro)===gv('vr-cuota'))?Number(gv('vr-cuota')):O.length===1?O[0].nro:null;const P=cuotaPend(l.id,null,tgA);
    if(!P||P.sin){setErr('vr-cuota','Este lote no tiene cronograma: ármalo primero en Cobranza › Cronograma.');ok=false}
    else if(P.fin){setErr('vr-cuota','Todas las cuotas ya están cubiertas.');ok=false}
    else if(O.length&&!tgA){setErr('vr-cuota','Elige la cuota que pagó.');ok=false}
    else cuota=P.q.nro}
  if(!ok){const e=$('#mf .err:not(:empty)');if(e)e.scrollIntoView({block:'center',behavior:'smooth'});return}
  /* antes de registrar se muestra la boleta tal como quedará guardada */
  V.antD={vals:antVals(),cli:c.id,lot:l.id,serie,nro,fe,t,m,cuota,fab,op,link,pay,cb:cuota?cuotaCubre(l.id,m,null,tgA):null,cuotaN:cuota?(cuotaPend(l.id,null,tgA)||{}).n:null};
  previewAnt();
}
/* valores del formulario, para volver a editarlo tal cual */
function antVals(){const o={};document.querySelectorAll('#mf [id^="vr-"]').forEach(e=>{if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName))o[e.id]=e.type==='checkbox'?e.checked:e.value});return o}
function antBack(){
  const v=V.antD&&V.antD.vals;openAnt();if(!v)return;
  const set=id=>{const e=$('#'+id);if(e&&id in v){if(e.type==='checkbox')e.checked=v[id];else e.value=v[id]}};
  ['vr-proy'].forEach(set);antSync('vr-proy');set('vr-cliq');set('vr-cli');antSync('vr-cli');set('vr-lot');antSync('vr-lot');set('vr-tipo');antSync('vr-tipo');
  Object.keys(v).forEach(set);antSync('vr-monto');
}
/* boleta anterior tal como la guarda Supabase (vb_registrar_anterior) */
function draftAnt(A){
  const c=cliBy(A.cli),l=V.lot.find(x=>x.id===A.lot),p=vpOf(l.proyecto_id)||{},e=V.emp||{},u=S.t&&S.t.who,t=A.t,m2_=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  return applyOv({serie:A.serie,correlativo:A.nro,fecha_emision:A.fe,cli_tipo_doc:c.tipo_doc,cli_num_doc:c.num_doc,cli_nombre:c.nombres,cli_direccion:c.direccion,cli_distrito:c.distrito,cli_provincia:c.provincia,cli_departamento:c.departamento,
   proyecto_id:l.proyecto_id,prod_codigo:p.codigo,prod_descripcion:p.descripcion,local:p.local,lote_texto:'LOTE '+l.numero+(l.manzana?' MZ '+l.manzana:''),
   total:t==='Gratuito'?0:A.m,afectacion:e.afectacion||'Inafecto',tipo:t,valor_ref:t==='Gratuito'?A.m:null,externa:true,
   comentario:(t==='Gratuito'?'TRANSFERENCIA A TÍTULO GRATUITO. VALOR REFERENCIAL S/ '+m2_(A.m)
     :t==='Dacion'?'DACIÓN EN PAGO'+(A.op?' NRO OP '+A.op:'')
     :t==='Mora'?'PAGO DE MORA. EL ABONO SE REALIZÓ EL '+fdate(A.fab)+' NRO OP '+A.op
     :({Contado:'PAGO AL CONTADO. ',Separacion:'SEPARACIÓN. ',Inicial:'CUOTA INICIAL. '}[t]||'')+'EL ABONO SE REALIZÓ EL '+fdate(A.fab)+' NRO OP '+A.op)+(A.pay.txt||'')+(c.tiene_conyuge?' CÓNYUGE: '+c.conyuge_nombre+' DNI: '+c.conyuge_dni:''),
   emitido_nombre:(u&&u.name)||'Usuario',estado_sunat:'Externa',lote_id:l.id,cuota_nro:A.cuota||null,cuota_hasta:A.cb?A.cb.hasta:null,cuota_total:A.cuotaN||null,cuota_adelanto:A.cb?A.cb.adel:null,cuota_falta:A.cb&&A.cb.parcial?A.cb.falta:null},A);
}
function previewAnt(){
  const A=V.antD;if(!A)return;const ed=!!A.edit;
  openModal('Revisa la boleta anterior antes de registrar',
   (ed?`<p class="note full" style="grid-column:1/-1;margin:0">Edita el detalle y el comentario para que queden igual que en la boleta original.</p>`:'')+
   bolHtml(draftAnt(A),ed?0:null)+
   `<dl class="dl full"><dt>Fecha del abono</dt><dd>${A.fab?fdate(A.fab):'—'}</dd><dt>N.° de operación</dt><dd class="mono">${esc(A.op||'—')}</dd>${A.link?`<dt>Comprobante</dt><dd><a href="${esc(A.link)}" target="_blank" rel="noopener">Abrir enlace</a> <span class="small">(solo se guarda en el registro)</span></dd>`:''}</dl>`+
   `<p class="note warn full" style="grid-column:1/-1;margin:0">Revisa que todo coincida con la boleta original. No se envía a SUNAT.</p>`,
   `<button type="button" class="btn" data-act="v-ant-back">Volver a editar</button><button type="button" class="btn primary" data-act="v-ant-go">Registrar boleta</button>`,pvEditBtn(ed));
  $('#mf').dataset.pv='vr';
}
async function doAnt(btn){
  const A=V.antD;if(!A)return;clearErrs();if(A.edit&&!ovRead([A]))return;
  btn.disabled=true;btn.textContent='Registrando…';
  /* mora: se registra como comprobante anterior de tipo Mora (no baja el saldo del lote) */
  const r=A.t==='Mora'?await sb.rpc('vb_importar_comprobante',{p:{cliente:A.cli,lote:A.lot,serie:A.serie,numero:A.nro,fecha:A.fe,tipo:'Mora',monto:A.m,moneda:'PEN',fecha_abono:A.fab||null,nro_op:A.op||null,detalle:(A.ov&&A.ov.det)||'MORA POR PAGO FUERA DE FECHA',comentario:(A.ov&&A.ov.com)||draftAnt({...A,ov:null}).comentario}})
   :await sb.rpc('vb_registrar_anterior',{p_cliente:A.cli,p_lote:A.lot,p_serie:A.serie,p_numero:A.nro,p_fecha:A.fe,p_tipo:A.t,p_monto:A.m,...(A.cuota?{p_cuota:A.cuota}:{}),p_fecha_abono:A.fab||null,p_nro_op:A.op||null,p_pag_doc:A.pay.txt?A.pay.doc:null,p_pag_nombre:A.pay.txt?A.pay.nom:null,...ovParams(A,draftAnt({...A,ov:null}))});
  if(r.error){btn.disabled=false;btn.textContent='Registrar boleta';toast(r.error.code==='PGRST202'||/vb_registrar_anterior/.test(r.error.message||'')?'Falta ejecutar en Supabase el SQL vb_013.':(r.error.message||'No se pudo registrar.'));return}
  {const b=Array.isArray(r.data)?r.data[0]:r.data;if(A.link&&b&&b.id)await addLink(b.id,A.link)}
  V.antD=null;await loadAll();closeModal();toast('Boleta anterior registrada');
}

/* ---------- enlaces de comprobantes (solo registro: no salen en la boleta) ---------- */
const LINK_H='Pega el enlace del voucher (Drive u otro). Solo se guarda en el registro; no sale en la boleta.';
const linkErr=v=>!v?'Pega el enlace del comprobante.':!/^https?:\/\/[^\s]+\.[^\s]+$/i.test(v)?'El enlace debe empezar con https:// (cópialo de Drive).':'';
const enlDe=bid=>V.enl.filter(e=>e.boleta_id===bid);
async function addLink(bid,url){
  const r=await sb.from('vb_boleta_enlaces').insert({boleta_id:bid,url}).select().single();
  if(r.error){toast(r.error.code==='42P01'||r.error.code==='PGRST205'?'La boleta se guardó, pero falta ejecutar en Supabase el SQL vb_011 para guardar el enlace.':'La boleta se guardó, pero no se pudo guardar el enlace. Agrégalo en Cobranza › Editar enlaces.');return false}
  V.enl.push(r.data);return true;
}

/* ---------- Pieza 5: cobranza ---------- */
/* estado de cada cuota: el cronograma cubre el final del precio; lo pagado va cubriendo las cuotas en orden */
/* ---------- mora por cuota ----------
   Por día de atraso entre el vencimiento y el abono que completa la cuota (si no se paga, hasta hoy),
   con la tarifa del proyecto (S/ por día, también en lotes en US$). Los días exentos autorizados se descuentan. */
const dDias=(a,b)=>Math.max(0,Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/864e5));
const moraTar=l=>{const p=l&&vpOf(l.proyecto_id);return p&&p.mora_dia!=null?Number(p.mora_dia):null};
const mexDe=qid=>V.mex.filter(x=>x.cuota_id===qid);
function moraLote(lid){
  const l=V.lot.find(x=>x.id===lid),tar=moraTar(l),h=hoy();if(!l||!V.v19)return {tar,C:[],tot:0,pag:0,pend:0,sol:0};
  const C=cuotasEstado(lid).map(e=>{const v=e.q.fecha_venc,dias=!qUlt(e.q)?0:e.pagada?(e.fpag&&e.fpag>v?dDias(v,e.fpag):0):(v<h?dDias(v,h):0);
    const X=mexDe(e.q.id),ex=Math.min(dias,X.filter(x=>x.estado==='Aprobada').reduce((a,x)=>a+x.dias,0)),sol=X.filter(x=>x.estado==='Pendiente').reduce((a,x)=>a+x.dias,0);
    return {e,q:e.q,dias,ex,sol,corre:!e.pagada&&dias>0,mora:Math.round((dias-ex)*(tar||0)*100)/100}});
  const tot=C.reduce((a,x)=>a+x.mora,0),pag=V.bol.filter(b=>b.lote_id===lid&&!b.anulada&&!b.desistida&&b.tipo==='Mora').reduce((a,b)=>a+(bolS(b)||0),0);
  return {tar,C,tot:Math.round(tot*100)/100,pag:Math.round(pag*100)/100,pend:Math.max(0,Math.round((tot-pag)*100)/100),sol:C.reduce((a,x)=>a+x.sol,0)};
}
const moraPill=lid=>{const M=moraLote(lid);return M.pend>0.005?` <span class="pill c" title="Mora pendiente del lote (S/ ${M.tar} por día de atraso)">Mora ${money2(M.pend)}</span>`:''};
/* pedir exención: días enteros, con motivo; la autoriza un jefe o el administrador */
function openExe(qid){
  const q=V.cuo.find(x=>x.id===qid);if(!q)return;const M=moraLote(q.lote_id),x=M.C.find(c=>c.q.id===qid);if(!x)return;
  const l=V.lot.find(y=>y.id===q.lote_id),c=cliBy(l&&l.cliente_id)||{},max=x.dias-x.ex-x.sol;closePop();
  const body=`<dl class="dl full" style="grid-column:1/-1"><dt>Lote</dt><dd>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))} · ${esc(c.nombres||'')}</dd><dt>Cuota</dt><dd>${q.grupo?esc(String(q.grupo)+' (en '+qGrp(q).length+' partes; la mora corre desde la última)'):q.nro} · vence ${fdate(q.fecha_venc)}${x.e.pagada&&x.e.fpag?' · pagada el '+fdate(x.e.fpag):x.corre?' · aún sin pagar (la mora sigue sumando)':''}</dd>
   <dt>Mora</dt><dd>${x.dias} día${x.dias===1?'':'s'} × ${money2(M.tar)} = <b>${money2(x.dias*M.tar)}</b>${x.ex?' · ya exentos '+x.ex+' d':''}${x.sol?' · por autorizar '+x.sol+' d':''}</dd></dl>`+
   fld('vy-dias',req('Días a exentar'),`<input id="vy-dias" type="number" min="1" max="${max}" step="1" inputmode="numeric">`,`<span id="h-vy-dias">Número entero, de 1 a ${max}.</span>`)+
   fld('vy-mot',req('Motivo'),`<input id="vy-mot" maxlength="200" autocomplete="off">`,'Por qué no pudo pagar a tiempo.',true)+
   `<p class="hint full" style="grid-column:1/-1;margin:0">${isAdmin()?'Como administrador, la exención queda aplicada al guardar.':'Se envía para que la autorice un jefe o el administrador. Hasta entonces la mora no cambia.'}</p>`;
  openModal('Exentar mora',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">${isAdmin()?'Exentar':'Pedir autorización'}</button>`);
  const f=$('#mf');f.dataset.kind='vy';f.dataset.id=qid;f.dataset.max=max;
}
async function saveExe(){
  clearErrs();const f=$('#mf'),max=Number(f.dataset.max),d=String(gv('vy-dias')).trim(),mot=T(gv('vy-mot'));let ok=true;
  if(!/^\d+$/.test(d)||Number(d)<1){setErr('vy-dias','Escribe un número entero de días, sin decimales.');ok=false}else if(Number(d)>max){setErr('vy-dias','No puede pasar de '+max+' día'+(max===1?'':'s')+' (los de mora que quedan sin exentar).');ok=false}
  if(mot.length<5){setErr('vy-mot','Escribe el motivo.');ok=false}
  if(!ok)return;
  const r=await busy(f,()=>sb.rpc('vb_mora_solicitar',{p_cuota:f.dataset.id,p_dias:Number(d),p_motivo:mot}),'vb_019');if(!r)return;
  const o=Array.isArray(r)?r[0]:r;V.mex.unshift(o);closeModal();toast(o.estado==='Aprobada'?'Exención aplicada':'Pedido enviado para autorización');render();
}
async function resolverExe(id,ap,btn){
  btn.disabled=true;const r=await sb.rpc('vb_mora_resolver',{p_id:id,p_aprobar:ap});
  if(r.error){btn.disabled=false;toast(r.error.message||'No se pudo guardar.');return}
  const o=Array.isArray(r.data)?r.data[0]:r.data,k=V.mex.findIndex(x=>x.id===id);if(k>=0)V.mex[k]=o;toast(ap?'Exención autorizada':'Exención rechazada');render();
}
/* pedidos por autorizar (para jefes y el administrador) */
function exeCard(){
  if(!V.v19)return '';const P=V.mex.filter(x=>x.estado==='Pendiente');if(!P.length)return '';
  const uid=S.t&&S.t.who&&S.t.who.uid;
  const rows=P.map(x=>{const q=V.cuo.find(y=>y.id===x.cuota_id)||{},l=V.lot.find(y=>y.id===q.lote_id)||{},c=cliBy(l.cliente_id)||{},tar=moraTar(l)||0,puede=V.aut&&(x.solicitado_por!==uid||isAdmin());
    return `<div class="vb-drow"><div><b>${esc(c.nombres||'')}</b><span class="small">${esc(l.proyecto_id?projCod(l.proyecto_id)+' · '+loteTxt(l):'')} · cuota ${q.grupo||q.nro||''}</span></div>
     <div class="small">Exentar <b>${x.dias} día${x.dias>1?'s':''}</b> (${money2(x.dias*tar)}) · ${esc(x.motivo)}<span class="small">Pide ${esc(x.solicitado_nom||'')} · ${esc(new Date(x.solicitado_at).toLocaleString('es-PE'))}</span></div>
     <div class="act">${puede?`<button type="button" class="btn sm primary" data-act="v-exe-ok" data-id="${x.id}">Autorizar</button><button type="button" class="btn sm" data-act="v-exe-no" data-id="${x.id}">Rechazar</button>`:`<span class="pill a">${x.solicitado_por===uid?'Esperando autorización':'Por autorizar'}</span>`}</div></div>`}).join('');
  return `<div class="card vb-duen" style="background:var(--surface)"><b>Exenciones de mora por autorizar (${P.length})</b><span class="small"> · ${V.aut?'autorízalas o recházalas':'las autoriza un jefe o el administrador'}</span>${rows}</div>`;
}
/* cuotas en partes (vb_021): cada fila es un pago con su fecha; «grupo» = n.° de cuota del contrato, «parte» = su parte.
   La cuota está pagada cuando se paga su última parte; vence (y corre la mora) desde la fecha de su última parte */
const qGrp=q=>q&&q.grupo?V.cuo.filter(x=>x.lote_id===q.lote_id&&x.grupo===q.grupo).sort((a,b)=>a.nro-b.nro):[q];
const qUlt=q=>{if(!q||!q.grupo)return true;const G=qGrp(q);return G[G.length-1].id===q.id};
const qLbl=q=>!q?'':q.grupo?'Cuota '+q.grupo+' · parte '+q.parte+' de '+qGrp(q).length:'Cuota '+q.nro;
const qLblU=q=>!q?'':q.grupo?'CUOTA '+q.grupo+' (PARTE '+q.parte+' DE '+qGrp(q).length+')':'CUOTA '+q.nro;
const qByNro=(lid,n)=>V.cuo.find(x=>x.lote_id===lid&&x.nro===Number(n));
/* contadores por cuota del contrato (en un lote sin partes, cada fila es una cuota) */
function cuoCnt(lid){const U=cuotasEstado(lid).filter(e=>qUlt(e.q)),h=hoy();return {n:U.length,np:U.filter(e=>e.pagada).length,nv:U.filter(e=>!e.pagada&&e.q.fecha_venc<h).length}}
function cuotaEst(q){
  const e=cuotasEstado(q.lote_id).find(x=>x.q.id===q.id);if(!e)return 'Por vencer';
  /* una parte que no es la última y pasó su fecha queda «Atrasada»: la cuota vence (y suma mora) en su última parte */
  return e.pagada?'Pagada':q.fecha_venc<hoy()?(qUlt(q)?'Vencida':'Atrasada'):e.pag>0.005?'Incompleta':'Por vencer';
}
const cuotaPag=q=>{const e=cuotasEstado(q.lote_id).find(x=>x.q.id===q.id);return e?e.pag:0};
const cuotaAj=q=>{const e=cuotasEstado(q.lote_id).find(x=>x.q.id===q.id);return e?e.aj:Number(q.monto)};
const CEST={Pagada:'ok','Por vencer':'i',Vencida:'c',Incompleta:'a',Atrasada:'a'};
function cobLotes(){
  const q=V.cq.trim().toLowerCase();
  return V.lot.filter(l=>l.estado!=='Disponible'&&!ocultoPC(l.proyecto_id,l.cliente_id)&&(!V.cpid||l.proyecto_id===V.cpid)).map(l=>{const c=cliBy(l.cliente_id)||{},pag=abonado(l.id),cu=V.cuo.filter(x=>x.lote_id===l.id);
    return {l,c,pag,saldo:Math.max(0,Number(l.precio)-pag),pct:Number(l.precio)?Math.min(100,pag/Number(l.precio)*100):0,cu,venc:cu.filter(x=>cuotaEst(x)==='Vencida')}})
   .filter(x=>!q||String(x.c.nombres||'').toLowerCase().includes(q)||String(x.c.num_doc||'').includes(q)).sort((a,b)=>b.venc.length-a.venc.length||(aSoles(b.l,b.saldo)||0)-(aSoles(a.l,a.saldo)||0));
}
function vCobranza(){
  const R=cobLotes();
  if(!V.lot.some(l=>l.estado!=='Disponible'))return `<div class="empty"><b>Aún no hay lotes separados ni vendidos</b><span>Un lote entra en cobranza cuando se le asigna un cliente o se emite su primera boleta.</span></div>`;
  /* los lotes de prueba se pueden ver, pero no suman en los totales */
  const RT=R.filter(x=>!lotPrueba(x.l)),nv=RT.reduce((a,x)=>a+x.venc.length,0);
  /* totales por moneda (S/ y US$) y el equivalente total en S/ con el T.C. de cada contrato */
  const tp=totMon(RT.map(x=>[x.l.precio,x.l])),tg=totMon(RT.map(x=>[x.pag,x.l])),ts=totMon(RT.map(x=>[x.saldo,x.l])),kp=kpiMon(tp),kg=kpiMon(tg),ks=kpiMon(ts);
  const pend=V.bol.filter(b=>!b.anulada&&b.estado_sunat==='Pendiente'&&!bolPrueba(b)).reduce((a,b)=>a+Number(b.total),0);
  const moraT=V.v19?RT.reduce((a,x)=>a+moraLote(x.l.id).pend,0):0;
  const kpis=`<div class="kpis"><div class="kpi"><span class="l">Precio de lotes</span><span class="v" style="font-size:1.2rem">${kp.v}</span><span class="s">${RT.length} lote${RT.length===1?'':'s'}${R.length>RT.length?' (sin '+(R.length-RT.length)+' de prueba)':''}${tp.USD?'<br>'+esc(kp.s):''}</span></div>
   <div class="kpi"><span class="l">Cobrado</span><span class="v" style="font-size:1.2rem;color:var(--ok)">${kg.v}</span><span class="s">${tp.eq?(tg.eq/tp.eq*100).toFixed(1):'0.0'}% del total${tg.USD?'<br>'+esc(kg.s):''}</span></div>
   <div class="kpi"><span class="l">Saldo por cobrar</span><span class="v" style="font-size:1.2rem">${ks.v}</span><span class="s">${pend?money2(pend)+' en boletas aún pendientes de SUNAT':'todo confirmado'}${ts.USD?'<br>'+esc(ks.s):''}</span></div>
   <div class="kpi"><span class="l">Cuotas vencidas</span><span class="v" style="color:${nv?'var(--bad)':'var(--ok)'}">${nv}</span><span class="s">${nv?'revisa los lotes en rojo':'al día'}${moraT>0.005?'<br>Mora pendiente: <b style="color:var(--bad)">'+money2(moraT)+'</b>':''}</span></div></div>`;
  const popts=[...new Set(V.lot.filter(l=>l.estado!=='Disponible').map(l=>l.proyecto_id))].map(id=>`<option value="${id}" ${V.cpid===id?'selected':''}>${esc(projName(id))}</option>`).join('');
  const bar=`<div class="toolbar"><div class="grp"><select class="cell-in" style="width:auto;text-align:left" data-act-in="vcv" aria-label="Vista"><option value="cron" ${V.cv==='cron'?'selected':''}>Cronogramas</option><option value="lote" ${V.cv==='lote'?'selected':''}>Por lote</option><option value="cliente" ${V.cv==='cliente'?'selected':''}>Por cliente</option></select>
   <select class="cell-in" style="width:auto;text-align:left" data-act-in="vcpid" aria-label="Proyecto"><option value="">Todos los proyectos</option>${popts}</select>
   <input class="cell-in" style="width:200px;text-align:left" data-act-in="vcq" data-fk="vcq" placeholder="Buscar cliente (DNI o nombre)" value="${esc(V.cq)}" aria-label="Buscar cliente">${V.cq?`<button class="btn sm" data-act="v-cq-clear">Quitar filtro</button>`:''}</div><button class="btn" data-act="v-exp-cob">Exportar a Excel</button></div>`;
  const prog=x=>`<div class="track" role="img" aria-label="${x.pct.toFixed(0)}% pagado" style="min-width:70px"><div class="fill" style="width:${x.pct}%"></div></div><span class="small">${x.pct.toFixed(1)}%</span>`;
  let body;
  if(V.cv==='cron'){
    /* solo lotes con cronograma o financiados (los que pueden tenerlo); los demás siguen en «Por cliente» y «Por lote» */
    const RC=R.filter(x=>x.l.modalidad==='Financiado'||V.cuo.some(q=>q.lote_id===x.l.id)),nf=R.length-RC.length,one=RC.length===1;
    body=`<div class="toolbar" style="margin-top:8px"><div class="grp"><button class="btn" data-act="v-cexp">▾ Expandir todos</button><button class="btn" data-act="v-ccol">▸ Ocultar todos</button></div><span class="hint">Toca un lote para ver u ocultar su cronograma.</span></div>`+
     (RC.length?RC.map(x=>cobCard(x,one||V.copen.has(x.l.id))).join(''):'<div class="empty"><b>No hay lotes financiados</b><span>Los lotes al contado o sin modalidad no llevan cronograma.</span></div>')+
     (nf?`<p class="hint" style="margin:8px 0 0">${nf} lote${nf>1?'s':''} al contado o sin modalidad no se muestra${nf>1?'n':''} aquí: están en «Por cliente» y «Por lote».</p>`:'');
  }else if(V.cv==='cliente'){
    const g={};R.forEach(x=>{const k=x.l.cliente_id;const o=g[k]=g[k]||{c:x.c,n:0,v:0,X:[]};o.n++;o.X.push(x);o.v+=x.venc.length});
    /* un cliente con lotes en una sola moneda se muestra en esa moneda; si mezcla, en el equivalente en S/ */
    Object.values(g).forEach(o=>{const ms=new Set(o.X.map(x=>lotMon(x.l))),mon=ms.size===1?[...ms][0]:'MIX',cv=(l,n)=>mon==='MIX'?(aSoles(l,n)||0):Number(n||0);
      o.p=o.X.reduce((a,x)=>a+cv(x.l,x.l.precio),0);o.g=o.X.reduce((a,x)=>a+cv(x.l,x.pag),0);o.s=o.X.reduce((a,x)=>a+cv(x.l,x.saldo),0);o.fm=n=>moneyM(n,mon==='USD'?'USD':'PEN')+(mon==='MIX'?' equiv.':'');o.ss=o.X.reduce((a,x)=>a+(aSoles(x.l,x.saldo)||0),0)});
    const rows=Object.values(g).sort((a,b)=>b.ss-a.ss).map(o=>`<tr><td class="wrap"><b>${esc(o.c.nombres||'')}</b><span class="small mono">${esc(o.c.num_doc||'')}</span></td><td class="n">${o.n}</td><td class="n">${o.fm(o.p)}</td><td class="n">${o.fm(o.g)}</td><td class="n"><b>${o.fm(o.s)}</b></td><td>${o.v?`<span class="pill c">${o.v} vencida${o.v>1?'s':''}</span>`:'<span class="pill ok">Al día</span>'}</td><td class="act"><button class="btn sm" data-act="v-ver-cli" data-id="${o.c.id}">Ver ficha</button></td></tr>`).join('');
    body=`<div class="scroll"><table><thead><tr><th>Cliente</th><th class="n">Lotes</th><th class="n">Precio total</th><th class="n">Pagado</th><th class="n">Saldo</th><th>Cuotas</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }else{
    const rows=R.map(x=>`<tr><td class="wrap"><b>${esc(loteTxt(x.l))}</b><span class="small">${esc(projName(x.l.proyecto_id))}</span></td><td class="wrap">${esc(x.c.nombres||'')}<span class="small mono">${esc(x.c.num_doc||'')}</span></td>
     <td class="n">${lm(x.l,x.l.precio)}</td><td class="n">${lm(x.l,x.pag)}</td><td class="n"><b>${lm(x.l,x.saldo)}</b></td><td>${prog(x)}</td>
     <td>${x.cu.length?(x.venc.length?`<span class="pill c">${x.venc.length} vencida${x.venc.length>1?'s':''}</span>`:(C_=>`<span class="pill ok">${C_.np}/${C_.n} pagadas</span>`)(cuoCnt(x.l.id))):'<span class="small">Sin cronograma</span>'}</td>
     <td class="act"><button class="btn sm" data-act="v-cron" data-id="${x.l.id}">Cronograma</button></td></tr>`).join('');
    body=`<div class="scroll"><table><thead><tr><th>Lote</th><th>Cliente</th><th class="n">Precio</th><th class="n">Pagado</th><th class="n">Saldo</th><th data-p="0">Avance</th><th>Cuotas</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  return fijarCard()+exeCard()+kpis+bar+(R.length?body:'<div class="empty"><b>Sin resultados</b></div>')+`<p class="hint">Pagado = lo pagado antes de este sistema (Defontana) + la separación y la inicial marcadas en el cronograma (si no tienen boleta propia) + boletas no anuladas. Las boletas aún pendientes de SUNAT ya cuentan; si SUNAT rechaza una, se corrige o anula.</p>`;
}
/* tabla del cronograma: cuota, vence, monto, pagado, restante, estado, fecha de pago, comprobantes y boletas */
function cronFull(lid){
  const E=cuotasEstado(lid);if(!E.length)return '<p class="hint" style="margin:0">Sin cronograma.</p>';
  const m2=v=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  /* restante: lo que falta del monto financiado después de cada cuota. Resta lo realmente pagado en esa cuota
     (con su adicional) y, en las que faltan, lo que queda por pagar; así se actualiza con cada pago */
  /* restante = restante de la cuota anterior − lo pagado en esta cuota (lo que aún falta no se descuenta) */
  const ded=E.map(e=>e.pag),tot=E.reduce((a,e)=>a+Number(e.q.monto),0);let acu=0;
  const rest=ded.map(d=>{acu+=d;return Math.max(0,Math.round((tot-acu)*100)/100)});
  const PR=new Set(porRegistrar(lid).map(e=>e.q.id)),S_=SIM(lotMon(V.lot.find(x=>x.id===lid))).trim(),M=moraLote(lid),MV=V.v19&&M.tar!=null;
  const rows=E.map((e,i)=>{const q=e.q,st=cuotaEst(q),ad=e.pag-Number(q.monto),B=e.refs.map(id=>V.bol.find(b=>b.id===id)).filter(Boolean);
    /* contadores: una boleta lleva un comprobante; si falta alguno se avisa */
    const nB=B.length,nC=B.filter(b=>enlDe(b.id).length).length;
    const G_=q.grupo?qGrp(q):null,ult=!G_||G_[G_.length-1].id===q.id,gE=G_&&ult?E.filter(x=>x.q.grupo===q.grupo):null;
    return `<tr class="${G_&&q.parte===1&&i>0?'vb-g1':''}${G_?' vb-pt':''}"><td class="n" data-l="N.° de cuota"><b>${q.grupo||q.nro}</b>${G_?`<span class="small">parte ${q.parte} de ${G_.length}</span>`:''}</td><td class="n" data-l="Vence">${fdate(q.fecha_venc)}</td>
     <td class="n" data-l="Monto de cuota">${m2(e.cuo)}${gE?`<span class="small">cuota ${m2(gE.reduce((a,x)=>a+x.cuo,0))}</span>`:''}</td>
     <td class="n" data-l="Pagado">${e.pag>0.005?m2(e.pag):'–'}</td>
     <td class="n" data-l="Restante">${m2(rest[i])}</td><td data-l="Estado">${!e.pagada&&e.pag>0.005?`<span class="pill a" title="Faltan ${m2(e.aj)} para completar esta cuota">Incompleta</span>${st==='Vencida'?' <span class="pill c">Vencida</span>':''}`:`<span class="pill ${CEST[st]}">${st}</span>`}${PR.has(q.id)?'<span class="small" style="color:var(--bad)">boleta por registrar</span>':''}${e.pagada&&!(e.pag>0.005)&&!e.refs.length&&e.cuo<Number(q.monto)-0.005?'<span class="small">cubierta con los adicionales de otras cuotas</span>':''}${qCerrTxt(q,m2)}${qCerrBtn(e)}${gE?(n_=>`<span class="small" style="color:${n_===gE.length?'var(--ok)':'inherit'}">Cuota ${q.grupo}: ${n_===gE.length?'pagada':n_+' de '+gE.length+' partes'}</span>`)(gE.filter(x=>x.pagada).length):''}</td>
     <td class="n" data-l="Pagada el">${e.pagada?(e.fpag?fdate(e.fpag):'<span class="small">antes del sistema</span>'):'–'}</td>
     <td class="n" data-l="Comprobantes">${nB?(nC<nB?`<span class="vb-cnt warn" title="Falta${nB-nC>1?'n':''} ${nB-nC} comprobante${nB-nC>1?'s':''}">${nC} de ${nB}</span>`:`<span class="vb-cnt">${nC}</span>`):'–'}</td><td class="n" data-l="Boletas">${nB?`<span class="vb-cnt">${nB}</span>`:'–'}</td>
     ${MV?(x_=>`<td class="n${x_&&x_.dias?'':' vb-zm'}" data-l="Mora (S/)">${x_&&x_.dias?`<b style="color:${x_.mora>0?'var(--bad)':'inherit'}">${m2(x_.mora)}</b><span class="small">${x_.dias} d${x_.corre?' y sigue':''}${x_.ex?' · −'+x_.ex+' d exentos':''}</span>${x_.sol?'<span class="small" style="color:var(--hi)">'+x_.sol+' d por autorizar</span>':''}${x_.dias-x_.ex-x_.sol>0?`<button type="button" class="btn sm ghost" data-act="v-exe" data-id="${q.id}">Exentar</button>`:''}`:'–'}</td>`)(M.C.find(c=>c.q.id===q.id)):''}
     <td class="act" data-l="">${nB?`<button type="button" class="btn sm" data-act="v-links" data-id="${q.id}" title="Ver boletas y comprobantes de la ${esc(qLbl(q).toLowerCase())}">Ver más</button>`:''}</td></tr>`}).join('');
  const mH=!V.v19?'':M.tar==null?'<p class="hint" style="margin:0 0 6px"><span class="pill c">Falta: mora por día del proyecto</span> Defínela en Proyectos y lotes › Editar datos de venta.</p>':M.tot>0.005||M.sol?`<p class="hint" style="margin:0 0 6px">Mora del lote (${money2(M.tar)} por día): <b>${money2(M.tot)}</b> · pagada ${money2(M.pag)} · <b style="color:${M.pend>0.005?'var(--bad)':'var(--ok)'}">pendiente ${money2(M.pend)}</b>${M.sol?' · '+M.sol+' d de exención por autorizar':''}</p>`:'';
  if(E.some(e=>e.q.grupo))return mH+cronGrp(E,rest,PR,M,MV,S_,m2);
  return mH+`<div class="scroll vb-ctw"><table class="vb-ct" data-nofit="1"><thead><tr><th class="n">N.°</th><th class="n">Vence</th><th class="n">Cuota (${S_})</th><th class="n">Pagado (${S_})</th><th class="n">Restante (${S_})</th><th>Estado</th><th class="n">Pagada el</th><th class="n">Comprobantes</th><th class="n">Boletas</th>${MV?'<th class="n">Mora (S/)</th>':''}<th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* «Cerrar cuota» (vb_022): una cuota pagada de menos SOLO con boletas anteriores se da por pagada con lo abonado;
   lo que faltó pasa a la última cuota (las demás no cambian). Se puede reabrir */
function qCerrable(e){
  /* cualquier cuota incompleta ya vencida (no las futuras), con boletas anteriores o emitidas, salvo la última */
  const q=e.q,lid=q.lote_id;if(!V.v22||e.pagada||!(e.pag>0.005)||q.cerrada||String(q.fecha_venc)>hoy())return false;
  const last=V.cuo.filter(x=>x.lote_id===lid).reduce((a,x)=>!a||x.nro>a.nro?x:a,null);if(!last||last.id===q.id)return false;
  const B=V.bol.filter(b=>b.lote_id===lid&&!b.anulada&&qNb(b)===Number(q.nro));
  return B.length>0;
}
const qCerrBtn=e=>qCerrable(e)?`<button type="button" class="btn sm" data-act="v-qcerrar" data-id="${e.q.id}" title="Dar la cuota por pagada con lo abonado; lo que falta pasa a la última cuota">Cerrar cuota</button>`:'';
const qCerrTxt=(q,m2)=>q.cerrada?`<span class="small" style="color:var(--ink2)"><span title="Cerrada${q.cerrada_nom?' por '+esc(q.cerrada_nom):''}: se pagó ${m2(q.monto)} y lo que faltó pasó a la última cuota">Cerrada · era ${m2(q.monto_original)}</span> <button type="button" class="lk" data-act="v-qreabrir" data-id="${q.id}">Reabrir</button></span>`:'';
function openCerrar(qid,reabrir){
  const q=V.cuo.find(x=>x.id===qid);if(!q)return;const lid=q.lote_id,l=V.lot.find(x=>x.id===lid),e=cuotasEstado(lid).find(x=>x.q.id===qid);if(!e||!l)return;
  const last=V.cuo.filter(x=>x.lote_id===lid).sort((a,b)=>b.nro-a.nro)[0],qn=qLbl(q).toLowerCase(),ln=qLbl(last).toLowerCase();closePop();
  const dif=reabrir?Number(q.monto_original)-Number(q.monto):Number(q.monto)-e.pag;
  const body=`<dl class="dl full" style="grid-column:1/-1"><dt>Lote</dt><dd>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))}</dd>
   <dt>${esc(qLbl(q))}</dt><dd>${reabrir?`cerrada con <b>${lm(l,q.monto)}</b> · vuelve a <b>${lm(l,q.monto_original)}</b>`:`cuota de <b>${lm(l,q.monto)}</b> · pagado <b>${lm(l,e.pag)}</b>`}</dd>
   <dt>${esc(qLbl(last))} (última)</dt><dd><b>${lm(l,last.monto)}</b> → <b>${lm(l,Number(last.monto)+(reabrir?-dif:dif))}</b></dd></dl>
   <p class="note full" style="grid-column:1/-1;margin:0">${reabrir?`La ${esc(qn)} vuelve a pedir ${lm(l,q.monto_original)} y la ${esc(ln)} baja ${lm(l,dif)}.`:`La ${esc(qn)} queda <b>pagada con ${lm(l,e.pag)}</b>. Los ${lm(l,dif)} que faltaron se suman a la ${esc(ln)}. Las demás cuotas no cambian. Queda en el historial y se puede reabrir.`}</p>`;
  openModal(reabrir?'Reabrir cuota':'Cerrar cuota',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">${reabrir?'Reabrir cuota':'Cerrar cuota'}</button>`);
  const f=$('#mf');f.dataset.kind='vk';f.dataset.id=qid;f.dataset.op=reabrir?'r':'c';f.dataset.pag=reabrir?'':String(e.pag);
}
/* mover una boleta (emitida o anterior) a otra cuota. En las emitidas no cambia lo enviado a SUNAT: solo en qué cuota se cuenta */
function movPrev(b,nq){
  const l=V.lot.find(x=>x.id===b.lote_id);if(!l||!nq)return '';const oq=qNb(b)||qDeBol(b),bk=b.cuota_asig,bn=b.cuota_nro;
  if(b.externa)b.cuota_nro=nq;else b.cuota_asig=nq;let E;try{E=cuotasEstado(l.id)}finally{b.cuota_asig=bk;b.cuota_nro=bn}
  const ln=n=>{const e=E.find(x=>Number(x.q.nro)===n);if(!e)return '';
    return `<li>${esc(qLbl(e.q))}: ${e.pagada?`<b>pagada</b> (${lm(l,e.pag)})`:e.pag>0.005?`queda <b>incompleta</b> con ${lm(l,e.pag)} de ${lm(l,e.q.monto)}${n!==nq&&qCerrable(e)?' · podrás usar «Cerrar cuota»':''}`:`queda <b>sin boletas</b> (${lm(l,e.q.monto)})`}</li>`};
  return `<div class="hint" style="margin:0"><b>Así quedará el cronograma:</b><ul style="margin:4px 0 0;padding-left:18px">${[...new Set([oq,nq].filter(Boolean))].sort((x,y)=>x-y).map(ln).join('')}</ul></div>`;
}
function openMover(bid){
  const b=V.bol.find(x=>x.id===bid);if(!b)return;const l=V.lot.find(x=>x.id===b.lote_id);if(!l)return;closePop();
  const oq=qNb(b)||qDeBol(b),Q=V.cuo.filter(q=>q.lote_id===l.id).sort((a,c)=>a.nro-c.nro);
  const opts='<option value="">Elige la cuota</option>'+Q.filter(q=>q.nro!==oq).map(q=>`<option value="${q.nro}">${esc(qLbl(q))}${q.cerrada?' (cerrada)':''}</option>`).join('');
  const body=`<dl class="dl full" style="grid-column:1/-1"><dt>Boleta</dt><dd><b class="mono">${esc(bolNum(b))}</b> · ${bm(b)} · ${fdate(b.fecha_emision)}</dd><dt>Lote</dt><dd>${esc(projCod(l.proyecto_id))} · ${esc(loteTxt(l))}</dd><dt>Está en</dt><dd>${oq?'Cuota '+oq:'—'}${b.cuota_nro?' · dice «'+esc(cuotaTxt(b))+'»':''}</dd></dl>
   ${b.externa?'':'<p class="note full" style="grid-column:1/-1;margin:0">Es una boleta emitida: lo enviado a SUNAT no cambia. Solo cambia la cuota donde se cuenta el pago en Control.</p>'}`+
   fld('vm-q',req('Mover a'),`<select id="vm-q">${opts}</select>`,'',true)+`<div id="vm-prev" class="full" style="grid-column:1/-1"></div>`+
   fld('vm-mot',req('Motivo del cambio'),`<textarea id="vm-mot" maxlength="300"></textarea>`,'Por ejemplo: la boleta corresponde a la cuota 20.',true);
  openModal('Mover boleta de cuota',body,`<button type="button" class="btn" data-act="close">Cancelar</button><button type="submit" class="btn primary">Mover</button>`);
  const f=$('#mf');f.dataset.kind='vmv';f.dataset.id=bid;
}
function moverSync(){const f=$('#mf'),b=V.bol.find(x=>x.id===f.dataset.id),p=$('#vm-prev');if(b&&p)p.innerHTML=movPrev(b,Number(gv('vm-q'))||null)}
async function saveMover(){
  clearErrs();const f=$('#mf'),b=V.bol.find(x=>x.id===f.dataset.id);if(!b)return;let ok=true;const bad=(k,m)=>{setErr(k,m);ok=false};
  const nq=Number(gv('vm-q'))||null,mot=T(gv('vm-mot')),oq=qNb(b)||qDeBol(b);
  if(!nq)bad('vm-q','Elige la cuota.');
  else{const cer=[oq,nq].filter(Boolean).map(n=>qByNro(b.lote_id,n)).find(q=>q&&q.cerrada);if(cer)bad('vm-q','La cuota '+cer.nro+' está cerrada: primero ábrela con «Reabrir» en el cronograma.')}
  if(mot.length<5)bad('vm-mot','Escribe el motivo del cambio (al menos 5 caracteres).');
  if(!ok)return;
  const pins=pinsAnt(b);
  const r=await busy(f,async()=>{if(pins.length){const e=await sb.rpc('vb_fijar_cuotas',{p:pins.map(([x,n])=>({id:x.id,cuota:n}))});if(e.error)return e}
    return sb.rpc('vb_mover_cuota',{p_id:b.id,p_cuota:nq,p_motivo:mot})},'vb_023');if(!r)return;
  await loadAll();closeModal();const eo=oq?cuotasEstado(b.lote_id).find(e=>Number(e.q.nro)===oq):null;
  toast(eo&&qCerrable(eo)?'Boleta movida. La cuota '+oq+' quedó incompleta: puedes usar «Cerrar cuota».':'Boleta movida a la cuota '+nq+'. Quedó en el historial.');
}
/* boletas de cuota cargadas sin cuota («en orden»): se fijan en la cuota donde están hoy */
function sinCuota(){return V.bol.filter(b=>b.tipo==='Cuota'&&!b.anulada&&!b.desistida&&!b.cuota_nro&&V.cuo.some(q=>q.lote_id===b.lote_id))}
function fijarCard(){
  if(!V.v23)return '';const S0=sinCuota();if(!S0.length)return '';
  return `<div class="note warn" style="display:flex;gap:8px 14px;align-items:center;flex-wrap:wrap;margin:0 0 12px"><span><b>${S0.length} boleta${S0.length>1?'s':''} de cuota sin cuota fija</b> (en ${new Set(S0.map(b=>b.lote_id)).size} lote${new Set(S0.map(b=>b.lote_id)).size>1?'s':''}). Hoy se acomodan en orden y pueden cambiar de cuota si mueves otras. Fíjalas en la cuota donde están ahora.</span><button type="button" class="btn sm primary" data-act="v-fijar">Fijar en su cuota</button></div>`;
}
async function fijarTodas(btn){
  const S0=sinCuota(),P=[];const E={};
  S0.forEach(b=>{const e=(E[b.lote_id]=E[b.lote_id]||cuotasEstado(b.lote_id)).find(x=>x.refs.includes(b.id));if(e)P.push({id:b.id,cuota:Number(e.q.nro)})});
  if(!P.length){toast('No hay boletas por fijar.');return}
  if(btn){btn.disabled=true;btn.textContent='Fijando…'}let n=0;
  for(let i=0;i<P.length;i+=200){const r=await sb.rpc('vb_fijar_cuotas',{p:P.slice(i,i+200)});if(r.error){if(btn){btn.disabled=false;btn.textContent='Fijar en su cuota'}toast(r.error.code==='PGRST202'||r.error.code==='42883'?'Falta ejecutar en Supabase el SQL vb_023.':dbErr(r.error));return}n+=Number(r.data)||0}
  await loadAll();toast(n+' boleta'+(n===1?'':'s')+' fijada'+(n===1?'':'s')+' en su cuota. Quedó en el historial.');
}
async function saveCerrar(){
  const f=$('#mf'),qid=f.dataset.id,re=f.dataset.op==='r',q=V.cuo.find(x=>x.id===qid);if(!q)return;
  const r=await busy(f,async()=>{const x=await (re?sb.rpc('vb_cuota_reabrir',{p_cuota:qid}):sb.rpc('vb_cuota_cerrar',{p_cuota:qid,p_pagado:Number(f.dataset.pag)}));
    /* sin vb_024 el servidor solo cierra cuotas pagadas con boletas anteriores */
    if(x.error&&/anteriores|emitidas/i.test(x.error.message||''))x.error={code:'PGRST204'};return x},re?'vb_022':'vb_024');if(!r)return;
  V.cuo=V.cuo.filter(x=>x.lote_id!==q.lote_id).concat(r||[]);closeModal();toast(re?'Cuota reabierta':'Cuota cerrada: lo que faltó pasó a la última cuota');render();
}
/* cronograma de un lote con cuotas en partes: una fila por cuota con sus partes dentro;
   estado, restante, mora y «Exentar» van una sola vez por cuota (la mora corre desde la última parte) */
const PDOT={Pagada:'var(--ok)',Vencida:'var(--bad)',Atrasada:'var(--hi)',Incompleta:'var(--warn)','Por vencer':'var(--info)'};
function cronGrp(E,rest,PR,M,MV,S_,m2){
  const G=[];E.forEach((e,i)=>{const k=e.q.grupo||e.q.nro,g=G[G.length-1];if(g&&g.k===k)g.P.push([e,i]);else G.push({k,P:[[e,i]]})});
  const hoyF=hoy(),ptH=`<div class="vb-ptr vb-pth"><span>Vence</span><span class="n">Monto</span><span class="n">Pagado</span><span>Pagada el</span><span class="n" title="Comprobantes">Comp.</span><span class="n">Bol.</span><span></span></div>`;
  const rows=G.map(g=>{const P=g.P,nP=P.length,[eU,iU]=P[nP-1],np=P.filter(([e])=>e.pagada).length,tot=P.reduce((a,[e])=>a+e.cuo,0);
    const S=P.map(([e])=>cuotaEst(e.q)),est=np===nP?'Pagada':S.includes('Vencida')?'Vencida':S.includes('Atrasada')?'Atrasada':S.includes('Incompleta')?'Incompleta':'Por vencer';
    const pts=P.map(([e],j)=>{const q=e.q,st=S[j],B=e.refs.map(id=>V.bol.find(b=>b.id===id)).filter(Boolean),nB=B.length,nC=B.filter(b=>enlDe(b.id).length).length;
      return `<div class="vb-ptr"><span class="vb-pv"><i style="background:${PDOT[st]||'var(--muted)'}" title="${esc(st)}"></i><span class="mono">${fdate(q.fecha_venc)}</span><span class="small">parte ${q.parte||j+1} de ${nP}</span></span>
       <span class="n mono" data-l="Monto">${m2(e.cuo)}</span><span class="n mono" data-l="Pagado">${e.pag>0.005?m2(e.pag):'–'}</span>
       <span data-l="Pagada el"${!e.pagada&&!(e.pag>0.005)&&!PR.has(q.id)?' class="vb-z"':''}>${e.pagada?(e.fpag?'<span class="mono">'+fdate(e.fpag)+'</span>':'<span class="small">antes del sistema</span>'):!e.pagada&&e.pag>0.005?`<span class="small" style="color:var(--warn)">faltan ${m2(e.aj)}</span>`:'–'}${PR.has(q.id)?'<span class="small" style="color:var(--bad);display:block">boleta por registrar</span>':''}${qCerrTxt(q,m2)}${qCerrBtn(e)}</span>
       <span class="n${nB?'':' vb-z'}" data-l="Comprobantes">${nB?(nC<nB?`<span class="vb-cnt warn" title="Falta${nB-nC>1?'n':''} ${nB-nC} comprobante${nB-nC>1?'s':''}">${nC} de ${nB}</span>`:`<span class="vb-cnt">${nC}</span>`):'–'}</span><span class="n${nB?'':' vb-z'}" data-l="Boletas">${nB?`<span class="vb-cnt">${nB}</span>`:'–'}</span>
       <span class="n">${nB?`<button type="button" class="btn sm" data-act="v-links" data-id="${q.id}" title="Ver boletas y comprobantes de la ${esc(qLbl(q).toLowerCase())}">Ver más</button>`:''}</span></div>`}).join('');
    const x_=MV?M.C.find(c=>c.q.id===eU.q.id):null;
    return `<tr><td class="vb-gn" data-l="Cuota"><b class="mono">${g.k}</b><span class="small mono">${m2(tot)}</span></td>
     <td class="vb-pts">${pts}</td>
     <td data-l="Estado"><span class="pill ${CEST[est]}">${est}</span><span class="small">${np} de ${nP} partes</span><span class="vb-gbar" aria-hidden="true"><i style="width:${Math.round(np/nP*100)}%;background:${PDOT[est]}"></i></span></td>
     <td class="n" data-l="Restante (${S_})">${m2(rest[iU])}</td>
     ${MV?`<td class="n" data-l="Mora (S/)">${x_&&x_.dias?`<b style="color:${x_.mora>0?'var(--bad)':'inherit'}">${m2(x_.mora)}</b><span class="small">${x_.dias} d${x_.corre?' y sigue':''}${x_.ex?' · −'+x_.ex+' d exentos':''}</span>${x_.sol?'<span class="small" style="color:var(--hi)">'+x_.sol+' d por autorizar</span>':''}${x_.dias-x_.ex-x_.sol>0?`<button type="button" class="btn sm ghost" data-act="v-exe" data-id="${eU.q.id}">Exentar</button>`:''}`:'–'}</td>`:''}</tr>`}).join('');
  /* resumen arriba: cuántas cuotas, su monto, en cuántas partes y qué días; y cuántas pagadas, vencidas y atrasadas */
  const nP0=G[0].P.length,mc=G.length>1?G[0].P.reduce((a,[e])=>a+Number(e.q.monto),0):0,dias=[...new Set(G[0].P.map(([e])=>Number(String(e.q.fecha_venc).slice(8,10))))];
  const cnt=k=>G.filter(g=>{const P=g.P,np=P.filter(([e])=>e.pagada).length;if(k==='p')return np===P.length;if(np===P.length)return false;const S=P.map(([e])=>cuotaEst(e.q));return k==='v'?S.includes('Vencida'):!S.includes('Vencida')&&S.includes('Atrasada')}).length;
  const nPg=cnt('p'),nV=cnt('v'),nA=cnt('a');
  const res=`<div class="vb-cgh"><span>${G.length} cuota${G.length>1?'s':''}${mc?' de <b class="mono">'+S_+' '+m2(mc)+'</b>':''} · cada cuota se paga en <b>${nP0} partes</b>${dias.length===nP0?' (día '+dias.join(' y día ')+')':''}</span>
   <span class="vb-cgc"><span class="pill ok">${nPg} pagada${nPg===1?'':'s'}</span>${nV?`<span class="pill c">${nV} vencida${nV>1?'s':''}</span>`:''}${nA?`<span class="pill a">${nA} atrasada${nA>1?'s':''}</span>`:''}</span></div>`;
  return res+`<div class="scroll vb-ctw"><table class="vb-ct vb-cg" data-nofit="1"><thead><tr><th>Cuota</th><th class="vb-pts">${ptH}</th><th>Estado de la cuota</th><th class="n">Restante (${S_})</th>${MV?'<th class="n">Mora (S/)</th>':''}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* tarjeta de un lote en Cobranza › Cronogramas (plegable; la tabla se arma al abrirla) */
function cobCard(x,open){
  const l=x.l,E=cuotasEstado(l.id),C_=cuoCnt(l.id),np=C_.np,nx=E.find(e=>!e.pagada);
  const sub=[projCod(l.proyecto_id),E.length?C_.n+' cuota'+(C_.n>1?'s':'')+(E.some(e=>e.q.grupo)?' en partes':''):'sin cronograma','Precio '+lm(l,l.precio),...(nx?['Próxima: '+qLbl(nx.q).toLowerCase()+' el '+fdate(nx.q.fecha_venc)]:E.length?['Cuotas completas']:[])].map(esc).join(' · ');
  return `<div class="card vb-lc"><details class="vb-lcd" data-id="${l.id}" ${open?'open':''}><summary><span class="tg" aria-hidden="true">▾</span><div class="hd"><b>${esc(loteTxt(l))} · ${esc(x.c.nombres||'')}</b> ${lotPendTag(l)}${(n_=>n_?` <span class="pill c" title="Cuotas vencidas sin boleta: regístralas en orden desde la primera pendiente">${n_} por registrar</span>`:'')(porRegistrar(l.id).length)}${moraPill(l.id)}${duenosN(l.id)?` <span class="pill b" title="Tuvo dueños anteriores (desistieron)">${duenosN(l.id)} dueño${duenosN(l.id)>1?'s':''} anterior${duenosN(l.id)>1?'es':''}</span>`:''}<span class="small">${sub}${siTipos(l).length?' · '+siHtml(l):''}</span></div>
   <span class="bd ${x.venc.length?'venc':''}">${E.length?np+'/'+C_.n+' pagadas · ':''}saldo ${lm(l,x.saldo)}${x.venc.length?' · '+x.venc.length+' vencida'+(x.venc.length>1?'s':''):''}</span></summary>
   <div class="in">${open?cobCardBody(l.id):''}</div></details></div>`;
}
function cobCardBody(lid){
  const l=V.lot.find(x=>x.id===lid);
  if(l&&l.modalidad==='Contado'&&!V.cuo.some(q=>q.lote_id===lid)){const F=siFalta(l);return `<div class="empty" style="padding:14px"><b>Al contado: no lleva cronograma</b><span>${F.length?'Antes de la boleta al contado falta '+esc(siFaltaTxt(F))+'.':'Se paga con una boleta «Al contado» por el saldo.'}</span></div>`+duenosHtml(lid)}
  return (V.cuo.some(q=>q.lote_id===lid)?cronFull(lid):`<div class="empty" style="padding:14px"><b>Este lote no tiene cronograma</b><button class="btn primary" data-act="v-cron" data-id="${lid}">Generar cronograma</button></div>`)+duenosHtml(lid)+(V.v20?`<div style="margin-top:8px"><button type="button" class="btn sm" data-act="v-hist" data-k="lote" data-id="${lid}">Actividad del lote</button></div>`:'');
}
document.addEventListener('toggle',ev=>{const d=ev.target;if(!d.classList||!d.classList.contains('vb-lcd'))return;const id=d.dataset.id;
  if(d.open){V.copen.add(id);const b=d.querySelector('.in');if(b&&!b.innerHTML.trim())b.innerHTML=cobCardBody(id)}else V.copen.delete(id)},true);
/* «Ver más» de una cuota: listado de sus boletas con su comprobante (enlace); ahí mismo se agregan o quitan enlaces */
const ICO_BACK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const backBtn=(act,id,extra)=>`<button type="button" class="btn sm vb-back" data-act="${act}" data-id="${esc(id)}"${extra||''} aria-label="Volver" title="Volver">${ICO_BACK}</button>`;
function openLinks(qid,back){
  const q=V.cuo.find(x=>x.id===qid);if(!q)return;if(back===undefined){const vp=$('#vpop');back=vp&&vp.dataset.cron||''}const e=cuotasEstado(q.lote_id).find(x=>x.q.id===qid);if(!e)return;
  const B=e.refs.map(id=>V.bol.find(b=>b.id===id)).filter(Boolean),l=V.lot.find(x=>x.id===q.lote_id),st=cuotaEst(q),nC=B.filter(b=>enlDe(b.id).length).length;closePop();
  const est=!e.pagada&&e.pag>0.005?'<span class="pill a">Incompleta</span>':`<span class="pill ${CEST[st]}">${st}</span>`;
  const addF=(b,abierto)=>`<details class="vb-add" ${abierto?'open':''}><summary class="small">${abierto?'Agregar el enlace del comprobante':'＋ Agregar otro enlace'}</summary><div class="fld" style="margin:6px 0 0"><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="vl-${b.id}" type="url" inputmode="url" aria-label="Enlace del comprobante" placeholder="https://drive.google.com/…" style="flex:1;min-width:0"><button type="button" class="btn" data-act="v-link-add" data-id="${b.id}">Agregar</button></div><div class="err" id="e-vl-${b.id}" role="alert"></div></div></details>`;
  const d=document.createElement('div');d.id='vpop';d.dataset.q=qid;d.dataset.back=back||'';
  d.innerHTML=`<div class="overlay" style="z-index:1000"><div class="modal" role="dialog" aria-modal="true" aria-label="Boletas y comprobantes de la ${esc(qLbl(q).toLowerCase())}" style="max-width:620px">
   <header>${back?backBtn('v-cronpop',back):''}<h2>${esc(qLbl(q))} · boletas y comprobantes</h2><button type="button" class="btn sm ghost" data-act="v-pop-close" aria-label="Cerrar">Cerrar</button></header>
   <div class="body"><div class="full vb-qsum" style="grid-column:1/-1">${l?`<span>${esc(loteTxt(l))}</span>`:''}<span>Cuota <b>${lm(l,e.cuo)}</b></span><span>Pagado <b>${lm(l,e.pag)}</b></span>${est}</div>
   <div class="full vb-qcnt" style="grid-column:1/-1"><span>Boletas <b>${B.length}</b></span><span class="${nC<B.length?'warn':''}">Comprobantes <b>${nC}</b>${nC<B.length?' · falta'+(B.length-nC>1?'n ':' ')+(B.length-nC):''}</span></div>
   ${V.enlOk?'':'<p class="hint full" style="grid-column:1/-1;margin:0;color:var(--bad)">Falta ejecutar en Supabase el SQL vb_011.</p>'}
   ${B.map((b,k)=>{const L=enlDe(b.id);return `<div class="full vb-qb" style="grid-column:1/-1">
     <div class="vb-qbh"><span class="vb-qn">${k+1}</span><div class="vb-qbt"><b class="mono">${esc(bolNum(b))}</b><span class="small">${fdate(b.fecha_emision)} · ${esc(tipoLbl(b.tipo))}${b.cuota_nro?' · '+esc(cuotaTxt(b)):''}${b.cuota_asig&&Number(b.cuota_asig)!==Number(b.cuota_nro)?` · <b>cuenta en la cuota ${b.cuota_asig}</b>`:''}</span></div><b class="mono vb-qm">${b.tipo==='Gratuito'?money2(b.valor_ref):bm(b)}</b></div>
     <div class="vb-qbr"><span class="small">Boleta</span><span>${solPill(b)}${V.v23&&b.tipo==='Cuota'&&!b.anulada?` <button type="button" class="btn sm" data-act="v-qmover" data-id="${b.id}" title="Contar esta boleta en otra cuota">Mover de cuota</button>`:''} <button type="button" class="btn sm" data-act="v-ver-bol" data-id="${b.id}">Ver boleta</button></span></div>
     <div class="vb-qbr"><span class="small">Comprobante</span><span>${L.length?L.map((x,n)=>`<span class="vb-ql"><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" title="${esc(x.url)}">Abrir${L.length>1?' '+(n+1):''} ↗</a><button type="button" class="btn sm ghost" data-act="v-link-del" data-id="${x.id}" title="Quitar este enlace" aria-label="Quitar enlace">✕</button></span>`).join(''):'<span class="pill c">Falta</span>'}</span></div>
     ${addF(b,!L.length)}</div>`}).join('')}
   <p class="hint full" style="grid-column:1/-1;margin:0">Los enlaces de los comprobantes solo se guardan en el registro; no salen en la boleta.</p></div>
   </div></div>`;
  document.body.appendChild(d);
}
async function linkAdd(bid){
  const i=$('#vl-'+bid),er=$('#e-vl-'+bid),v=i?i.value.trim():'',le=linkErr(v);if(er)er.textContent=le;if(le)return;
  const r=await sb.from('vb_boleta_enlaces').insert({boleta_id:bid,url:v}).select().single();
  if(r.error){if(er)er.textContent=r.error.code==='42P01'||r.error.code==='PGRST205'?'Falta ejecutar en Supabase el SQL vb_011.':'No se pudo guardar. Intenta de nuevo.';return}
  V.enl.push(r.data);const q=$('#vpop')&&$('#vpop').dataset.q;if(q)openLinks(q,$('#vpop').dataset.back||'');else if($('#mf')&&$('#mf').dataset.bol===bid)verBol(bid);render();toast('Enlace agregado');
}
async function linkDel(id){
  const r=await sb.from('vb_boleta_enlaces').delete().eq('id',id);if(r.error){toast(dbErr(r.error));return}
  const bid=(V.enl.find(x=>x.id===id)||{}).boleta_id;
  V.enl=V.enl.filter(x=>x.id!==id);const q=$('#vpop')&&$('#vpop').dataset.q;if(q)openLinks(q,$('#vpop').dataset.back||'');else if(bid&&$('#mf')&&$('#mf').dataset.bol===bid)verBol(bid);render();toast('Enlace quitado');
}
/* tabla de cuotas plegable (se oculta o despliega con un clic) */
function cronTabla(lid,abierto){
  const cu=V.cuo.filter(q=>q.lote_id===lid).sort((a,b)=>a.nro-b.nro);if(!cu.length)return '<p class="hint" style="margin:0">Sin cronograma.</p>';
  const C_=cuoCnt(lid),np=C_.np,nv=C_.nv;
  return `<details class="vb-cron" ${abierto?'open':''}><summary style="cursor:pointer;padding:6px 0"><b>Cronograma de cuotas</b> <span class="small">· ${C_.n} cuotas${cu.some(q=>q.grupo)?' en '+qGrp(cu[0]).length+' partes':''} · ${np} pagada${np===1?'':'s'}${nv?` · <span style="color:var(--bad)">${nv} vencida${nv>1?'s':''}</span>`:''} · clic para ${abierto?'ocultar o ':''}ver</span></summary>
   <div style="margin-top:6px">${cronFull(lid)}</div></details>`;
}
function openCron(lid){
  const l=V.lot.find(x=>x.id===lid);if(!l)return;const c=cliBy(l.cliente_id)||{},cu=V.cuo.filter(q=>q.lote_id===lid).sort((a,b)=>a.nro-b.nro),pag=abonado(lid),saldo=Math.max(0,Number(l.precio)-pag);

  const body=`<dl class="dl full"><dt>Lote</dt><dd>${esc(projName(l.proyecto_id))} · ${esc(loteTxt(l))}</dd><dt>Cliente</dt><dd>${esc(c.nombres||'')}</dd><dt>Precio / pagado / saldo</dt><dd class="mono">${lm(l,l.precio)} / ${lm(l,pag)} / <b>${lm(l,saldo)}</b></dd>${siTipos(l).length&&cu.length?`<dt>Separación e inicial</dt><dd>${siHtml(l)}</dd>`:''}</dl>`+
   (cu.length>1&&(mcFalta(l)||Number(l.monto_cuota)>0)?`<div class="full" style="grid-column:1/-1;display:flex;gap:10px;align-items:center;flex-wrap:wrap">${mcFalta(l)?'<span class="pill c">Falta: monto de cuota</span><span class="small" style="color:var(--bad)">Agrégalo: de la cuota 1 a la penúltima se cobra ese monto y la última queda con el restante.</span>':`<span>Monto de cuota: <b class="mono">${money2(l.monto_cuota)}</b> <span class="small">(la última es el restante)</span></span>`}<button type="button" class="btn sm${mcFalta(l)?' primary':''}" data-act="v-modlot" data-id="${lid}">${mcFalta(l)?'Agregar monto de cuota':'Cambiar'}</button></div>`:'')+
   (cu.length?`<div class="full" style="grid-column:1/-1">${cronTabla(lid,true)}</div>`:'<p class="hint full" style="grid-column:1/-1">Este lote no tiene cronograma. Es opcional: sirve para recibir avisos de cuotas por vencer y vencidas.</p>')+
   /* con cronograma ya no se rehace: los pagos grandes cubren varias cuotas solos */
   (saldo>0&&!cu.length&&l.modalidad==='Contado'?`<div class="full" style="grid-column:1/-1;border-top:1px solid var(--line);padding-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span><b>Al contado:</b> no lleva cronograma. ${siTipos(l).length?'Primero se emiten las boletas de '+siTipos(l).map(t=>t==='Separacion'?'separación':'inicial').join(' e ')+' y luego la boleta «Al contado» por el saldo.':'Se paga con una boleta «Al contado» por el saldo.'}</span><button type="button" class="btn sm" data-act="v-modlot" data-id="${lid}">Cambiar modalidad</button></div>`:'')+
   (saldo>0&&!cu.length&&l.modalidad!=='Contado'?`<div class="full" style="grid-column:1/-1;border-top:1px solid var(--line);padding-top:10px"><b>Generar cronograma de pagos</b></div><div id="vq-form" style="display:contents">`+
   /* la modalidad y el número de cuotas se registran en la ficha del cliente (botón «Modalidad»); aquí solo se muestran */
   `<input type="hidden" id="vq-mod" value="${esc(l.modalidad||'')}"><input type="hidden" id="vq-n" value="${l.modalidad==='Financiado'&&l.n_cuotas?l.n_cuotas:''}">`+
   `<div class="fld full"><label>Modalidad de compra</label><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${l.modalidad?`<b>${esc(modTxt(l))}</b>`:'<span class="pill a">Sin definir</span>'}<button type="button" class="btn sm" data-act="v-modlot" data-id="${lid}">${l.modalidad?'Cambiar':'Definir modalidad'}</button></div>
    <div class="hint">${l.modalidad?'Viene de la ficha del cliente.':'Defínela aquí o en la ficha del cliente (botón «Modalidad») para generar el cronograma.'}</div><div class="err" id="e-vq-mod" role="alert"></div><div class="err" id="e-vq-n" role="alert"></div><div class="err" id="e-vq-mc" role="alert"></div>${mcFalta(l)?'<p class="note warn" style="margin:6px 0 0">Falta el <b>monto de cuota</b>: agrégalo con el botón «Cambiar». De la cuota 1 a la penúltima se cobra ese monto y la última es el restante.</p>':''}</div>`+
   /* separación e inicial: se marcan en «Modalidad y pagos»; sus montos salen de sus boletas */
   (()=>{const F=siFalta(l);return `<div class="fld full"><label>Separación e inicial</label><div>${siTipos(l).length?siTipos(l).map(t=>{const B=siBols(lid,t);return `<div class="small">${t==='Separacion'?'Separación':'Inicial'}: ${B.length?'<b>'+money2(siSum(lid,t))+'</b> en '+B.length+' boleta'+(B.length>1?'s':''):'<span style="color:var(--bad)">sin boleta</span>'}</div>`}).join(''):'<span class="small">Este lote no paga separación ni inicial.</span>'}</div>
     ${F.length?`<p class="note warn" style="margin:6px 0 0">Antes de generar el cronograma falta ${esc(siFaltaTxt(F))}. Emítela en Boletas › Nueva boleta (o en «Registrar boleta anterior») con su comprobante.</p>`:''}<div class="err" id="e-vq-si" role="alert"></div></div>`})()+
   `<div class="full" id="vq-fin" style="grid-column:1/-1"></div>`+
   `<div class="fld full" id="vq-ant-box"><label class="checks" style="gap:8px"><input type="checkbox" id="vq-ant" style="width:auto" ${cu.length&&cu[0].fecha_venc<hoy()?'checked':''}><span>El cliente ya tiene cuotas anteriores (empezó a pagar antes de hoy o antes de este sistema)</span></label></div>`+
   `<div id="vq-d-box" style="display:contents">`+fld('vq-d',req(pcOf(l)>1?'Día de pago de la parte 1':'Día de pago de cada mes'),`<input id="vq-d" type="number" min="1" max="31" step="1" inputmode="numeric" value="${l.dia_pago||''}">`,'La primera cuota vence el próximo de estos días; las demás, ese día de cada mes (si el mes es más corto, el último día).')+`</div>`+
   `<div id="vq-f-box" style="display:contents">`+fld('vq-f',`<span id="l-vq-f">${req('Fecha de la primera cuota')}</span>`,`<input id="vq-f" type="date" min="2000-01-01" value="${cu.length&&cu[0].fecha_venc<hoy()?esc(cu[0].fecha_venc):''}">`,'<span id="h-vq-f">Las cuotas siguientes vencen el mismo día de cada mes.</span>')+`</div>`+
   (pcOf(l)>1?`<p class="hint full" style="grid-column:1/-1;margin:0">Cada cuota se paga en <b>${pcOf(l)} partes</b> (se cambia en «Modalidad y pagos»). La parte 1 vence el día de arriba y las demás en estos días del mismo mes:</p>`+
     Array.from({length:pcOf(l)-1},(_,k)=>fld('vq-p'+(k+2),req('Día de pago de la parte '+(k+2)),`<input id="vq-p${k+2}" type="number" min="1" max="31" step="1" inputmode="numeric" value="${(l.dias_partes||[])[k+1]||''}">`,'Mayor que el día de la parte '+(k+1)+'.')).join(''):'')+
   `<div class="full hint" id="vq-prev" style="grid-column:1/-1"></div></div>`:'');
  openModal('Cronograma de cuotas',body,`${saldo>0&&!cu.length&&l.modalidad!=='Contado'?`<button type="submit" class="btn primary">Generar cronograma</button>`:''}`,cu.length?`<button type="button" class="btn danger" data-act="v-cron-del" data-id="${lid}">Quitar cronograma</button>`:'');
  const f=$('#mf');f.dataset.kind='vq';f.dataset.id=lid;cronPrev();
}
/* partes por cuota del lote (vb_021); 1 = un solo pago */
const pcOf=l=>V.v21&&l&&Number(l.partes_cuota)>1?Number(l.partes_cuota):1;
/* monto a financiar = precio − separación − inicial */
function cronDatos(lid){
  const l=V.lot.find(x=>x.id===lid);if(!l)return null;
  const mod=gv('vq-mod'),hs=!!l.req_separacion,hi=!!l.req_inicial,sep=hs?siSum(lid,'Separacion'):0,ini=hi?siSum(lid,'Inicial'):0;
  const fin=Math.round((Number(l.precio)-(sep||0)-(ini||0))*100)/100;
  /* cliente nuevo: solo el día de pago (la 1.ª cuota es el próximo de ese día); con cuotas anteriores: la fecha de la 1.ª y el mismo día cada mes */
  const ant=mod!=='Contado'&&$('#vq-ant').checked,fe=gv('vq-f');
  const d=mod==='Contado'?null:ant?(fe?Number(fe.slice(8,10)):null):num(gv('vq-d'));
  const f=mod==='Contado'||ant?fe:(d>=1&&d<=31&&Number.isInteger(d)?proxDia(d):'');
  const P=mod==='Contado'?1:pcOf(l),dp=[d,...Array.from({length:P-1},(_,k)=>num(gv('vq-p'+(k+2))))];
  return {l,mod,hs,hi,ant,sep:sep||0,ini:ini||0,fin,n:mod==='Contado'?1:num(gv('vq-n')),f,d,P,dp};
}
/* próxima fecha (después de hoy) con ese día del mes; si el mes es más corto, su último día */
function proxDia(d){
  const [y,m,dd]=hoy().split('-').map(Number);
  for(let i=0;i<2;i++){const last=new Date(Date.UTC(y,m-1+i+1,0)).getUTCDate(),dt=new Date(Date.UTC(y,m-1+i,Math.min(d,last)));const iso=dt.toISOString().slice(0,10);if(i===1||Math.min(d,last)>dd)return iso}
}
function cronPlan(lid){
  const D=cronDatos(lid);if(!D||!D.mod||!(D.n>=1)||!Number.isInteger(D.n)||!D.f||!(D.fin>0))return null;
  if(D.mod!=='Contado'&&!(D.d>=1&&D.d<=31))return null;
  if(D.n>1&&mcFalta(D.l))return null;
  /* cuotas 1..n-1 = monto de cuota; la última = el restante */
  const n=D.n,M=n>1?mcPlan(D.fin,n,Number(D.l.monto_cuota)):[D.fin],out=[];
  const [y,m,d0]=D.f.split('-').map(Number);
  /* cuota en partes: en cada mes, la parte 1 el día de pago y las demás en sus días; la cuota se reparte en partes iguales (la última lleva los céntimos) */
  if(D.P>1){if(D.dp.some((x,j)=>!(x>=1&&x<=31&&Number.isInteger(x))||(j>0&&!(x>D.dp[j-1]))))return null;let k=0;
    for(let i=0;i<n;i++){const dt=new Date(Date.UTC(y,m-1+i,1)),last=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,0)).getUTCDate(),c=Math.round(M[i]*100),b=Math.floor(c/D.P);
      for(let j=0;j<D.P;j++){const dd=j===0?(i===0?d0:D.d):D.dp[j];
        out.push({nro:++k,fecha_venc:dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0')+'-'+String(Math.min(dd,last)).padStart(2,'0'),monto:(j===D.P-1?c-b*(D.P-1):b)/100,grupo:i+1,parte:j+1})}}
    return out}
  for(let i=0;i<n;i++){const dt=new Date(Date.UTC(y,m-1+i,1)),last=new Date(Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth()+1,0)).getUTCDate(),dd=i===0?d0:D.d;
    out.push({nro:i+1,fecha_venc:dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0')+'-'+String(Math.min(dd,last)).padStart(2,'0'),monto:M[i]})}
  return out;
}
function cronSync(){
  const D=cronDatos($('#mf').dataset.id);if(!D)return;
  const sh=(id,on)=>{const b=$('#'+id);if(b)b.style.display=on?'contents':'none'};
  sh('vq-sep-box',D.hs);sh('vq-ini-box',D.hi);sh('vq-d-box',D.mod!=='Contado'&&!D.ant);sh('vq-f-box',D.mod==='Contado'||D.ant);
  const ab=$('#vq-ant-box');if(ab)ab.style.display=D.mod==='Contado'?'none':'';
  const lf=$('#l-vq-f'),hf=$('#h-vq-f');if(lf)lf.innerHTML=req(D.mod==='Contado'?'Fecha de pago al contado':'Fecha de la primera cuota');
  if(hf)hf.textContent=D.mod==='Contado'?'Día en que debe pagar el saldo.':'Puede ser una fecha pasada. Las cuotas siguientes vencen el mismo día de cada mes.';
  const fb=$('#vq-fin');if(fb)fb.innerHTML=`<dl class="dl" style="margin:0"><dt>Precio total</dt><dd class="mono">${money2(D.l.precio)}</dd><dt>− Separación</dt><dd class="mono">${money2(D.sep)}</dd><dt>− Inicial</dt><dd class="mono">${money2(D.ini)}</dd><dt><b>${D.mod==='Contado'?'Saldo al contado':'Monto a financiar'}</b></dt><dd class="mono"><b>${money2(Math.max(0,D.fin))}</b></dd></dl>`;
}
function cronPrev(){if(!$('#vq-mod'))return;cronSync();const f=$('#mf'),b=$('#vq-prev');if(!b)return;const P=cronPlan(f.dataset.id);if(!P){b.textContent='';return}
  const l=V.lot.find(x=>x.id===f.dataset.id),cub=repartir(l.precio,P,pagosDe(l)).filter(e=>e.pagada).length;
  b.textContent=(P[0].grupo?(P.at(-1).grupo+' cuotas en '+(P.length/P.at(-1).grupo)+' partes ('+P.length+' pagos): '):P.length+' cuotas: ')+P.slice(0,3).map(q=>fdate(q.fecha_venc)+' '+money2(q.monto)).join(' · ')+(P.length>3?' … última: '+fdate(P.at(-1).fecha_venc)+' '+money2(P.at(-1).monto):'')+(cub?' · con lo ya pagado quedan cubiertas '+cub+' cuota'+(cub>1?'s':''):'')}
async function saveCron(){
  clearErrs();const f=$('#mf'),lid=f.dataset.id,D=cronDatos(lid);let ok=true;if(!D)return;
  if(!D.mod){setErr('vq-mod','Primero define la modalidad de compra (botón «Definir modalidad»).');ok=false}
  else if(D.mod==='Financiado'&&!gv('vq-n')){setErr('vq-n','Falta el número de cuotas: complétalo con el botón «Cambiar».');ok=false}
  if(D.mod==='Contado'){setErr('vq-mod','Un lote al contado no lleva cronograma.');ok=false}
  if(lotPend(D.l).length){setErr('vq-si','Primero completa en el lote: '+lotPend(D.l).join(' y ')+' (botón «Cambiar» o ficha del cliente › «Modalidad y pagos»).');ok=false}
  else{const F=siFalta(D.l);if(F.length){setErr('vq-si','Primero registra '+siFaltaTxt(F)+'.');ok=false}}
  if(ok&&!(D.fin>0)){setErr('vq-si','La separación más la inicial no pueden cubrir todo el precio.');ok=false}
  if(D.mod==='Financiado'&&gv('vq-n')&&!(D.n>=1&&D.n<=120&&Number.isInteger(D.n))){setErr('vq-n','El número de cuotas no es válido: corrígelo con el botón «Cambiar».');ok=false}
  if(D.mod==='Contado'||D.ant){if(!gv('vq-f')){setErr('vq-f',D.mod==='Contado'?'Indica la fecha de pago.':'Indica la fecha de la primera cuota.');ok=false}else if(gv('vq-f')<'2000-01-01'){setErr('vq-f','Revisa la fecha.');ok=false}}
  else if(!(D.d>=1&&D.d<=31&&Number.isInteger(D.d))){setErr('vq-d','Escribe un día del 1 al 31.');ok=false}
  if(D.mod==='Financiado'&&D.n>1&&mcFalta(D.l)){setErr('vq-mc','Falta el monto de cuota: agrégalo con el botón «Cambiar».');ok=false}
  for(let j=1;j<D.P;j++){const x=D.dp[j],pr=D.dp[j-1];if(!gv('vq-p'+(j+1))){setErr('vq-p'+(j+1),'Escribe el día de pago de la parte '+(j+1)+'.');ok=false}
    else if(!(x>=1&&x<=31&&Number.isInteger(x))){setErr('vq-p'+(j+1),'Escribe un día del 1 al 31.');ok=false}else if(pr>=1&&!(x>pr)){setErr('vq-p'+(j+1),'Debe ser mayor que el día de la parte '+j+' ('+pr+').');ok=false}}
  if(!ok)return;const P=cronPlan(lid);if(!P||P.some(q=>q.monto<=0)){setErr('vq-mc',D.n>1?`Con ${D.n-1} cuotas de ${money2(D.l.monto_cuota)} se pasa del monto a financiar (${money2(D.fin)}): cambia el monto de cuota con el botón «Cambiar».`:'Revisa el monto a financiar.');return}
  const btn=f.querySelector('button[type=submit]');btn.disabled=true;btn.textContent='Guardando…';
  const u=await sb.from('vb_lotes').update({modalidad:D.mod,n_cuotas:D.mod==='Contado'?null:D.n,separacion:D.sep,inicial:D.ini,dia_pago:D.mod==='Contado'?null:D.d,...(D.P>1?{dias_partes:D.dp}:{})}).eq('id',lid).select().single();
  if(u.error){btn.disabled=false;btn.textContent='Generar cronograma';toast(u.error.code==='42703'||u.error.code==='PGRST204'?'Falta ejecutar el SQL vb_009 en Supabase.':dbErr(u.error));return}
  const li=V.lot.findIndex(x=>x.id===lid);if(li>=0)V.lot[li]=u.data;
  const d=await sb.from('vb_cuotas').delete().eq('lote_id',lid);
  const r=d.error?d:await sb.from('vb_cuotas').insert(P.map(q=>({...q,lote_id:lid}))).select();
  if(r.error){btn.disabled=false;btn.textContent='Generar cronograma';toast(dbErr(r.error));return}
  V.cuo=V.cuo.filter(q=>q.lote_id!==lid).concat(r.data||[]);closeModal();toast('Cronograma guardado');render();
}
async function delCron(lid){
  const r=await sb.from('vb_cuotas').delete().eq('lote_id',lid);if(r.error){toast(dbErr(r.error));return}
  V.cuo=V.cuo.filter(q=>q.lote_id!==lid);closeModal();toast('Cronograma quitado');render();
}
async function expCob(){
  const head={font:{b:true,c:'FFFFFF'},fill:'1F4E78',al:{h:'center',v:'center',w:true}},title={font:{sz:12,b:true,c:'FFFFFF'},fill:'17365D',al:{h:'center',v:'center'}},cell={al:{v:'center',w:true}},M={nf:'"S/ "#,##0.00'};
  const H=['Proyecto','Lote','DNI/RUC','Cliente','Precio total','Pagado antes (Defontana, separación e inicial)','Boletas emitidas','Pagado total','Saldo','% pagado','Cuotas vencidas','Estado'];
  const sh=newSheet('COBRANZA',{cols:[26,20,14,34,14,16,14,14,14,10,10,11],freeze:{r:3,c:0}});
  put(sh,1,1,'COBRANZA POR LOTE · '+fdate(hoy()),title);merge(sh,1,1,1,H.length,title);sh.heights[1]=22;H.forEach((h,i)=>put(sh,3,i+1,h,head));
  cobLotes().forEach((x,i)=>{const r_=4+i;[projName(x.l.proyecto_id),loteTxt(x.l),{v:x.c.num_doc||'',s:{nf:'@'}},x.c.nombres||'',{v:Number(x.l.precio),s:M},{v:Number(x.l.pagado_previo||0)+sepIniDecl(x.l),s:M},{v:pagBol(x.l.id),s:M},{v:x.pag,s:M},{v:x.saldo,s:M},{v:x.pct/100,s:{nf:'0.0%'}},x.venc.length,x.l.estado].forEach((v,j)=>put(sh,r_,j+1,v,cell))});
  await saveBook([sh],'Cobranza_'+hoy()+'.xlsx');
}

/* ---------- Pieza 6: resumen de ventas y registro para el contador ---------- */
const MESES=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const mesTxt=k=>MESES[Number(k.slice(5,7))-1]+' '+k.slice(0,4);
function resRango(){const h=hoy();if(!V.rd)V.rd=h.slice(0,4)+'-01-01';if(!V.rh||V.rh>h)V.rh=h;if(V.rd>V.rh)V.rd=V.rh;return {d:V.rd,h:V.rh}}
const resBol=()=>{const {d,h}=resRango();return V.bol.filter(b=>!bolPrueba(b)&&b.fecha_emision>=d&&b.fecha_emision<=h&&(!V.rpid||b.proyecto_id===V.rpid))};
function grp(list,key,lab){const g={};list.forEach(b=>{const k=key(b);const o=g[k]=g[k]||{k,l:lab(b),n:0,m:0,an:0};if(b.anulada)o.an++;else{o.n++;o.m+=bolS(b)||0}});return Object.values(g)}
function vResumen(){
  /* montos en S/: los comprobantes en US$ van con su equivalente (T.C. del contrato del lote) */
  const {d,h}=resRango(),L=resBol(),ok=L.filter(b=>!b.anulada),tot=ok.reduce((a,b)=>a+(bolS(b)||0),0),an=L.length-ok.length;
  const tPen=ok.filter(b=>b.moneda!=='USD').reduce((a,b)=>a+Number(b.total),0),tUsd=ok.filter(b=>b.moneda==='USD').reduce((a,b)=>a+Number(b.total),0),nSin=ok.filter(b=>bolS(b)==null).length;
  const pr=[...new Set(V.bol.filter(b=>!bolPrueba(b)).map(b=>b.proyecto_id))].map(id=>`<option value="${id}" ${V.rpid===id?'selected':''}>${esc(projName(id))}</option>`).join('');
  const bar=`<div class="toolbar"><div class="grp"><span class="hint">Desde</span><input class="cell-in" style="width:150px;text-align:left" type="date" max="${hoy()}" data-act-in="vrd" value="${d}" aria-label="Desde">
   <span class="hint">Hasta</span><input class="cell-in" style="width:150px;text-align:left" type="date" max="${hoy()}" data-act-in="vrh" value="${h}" aria-label="Hasta">
   <select class="cell-in" style="width:auto;text-align:left" data-act-in="vrpid" aria-label="Proyecto"><option value="">Todos los proyectos</option>${pr}</select></div>
   <button class="btn primary" data-act="v-exp-reg" ${L.length?'':'disabled'}>Excel para el contador</button></div>`;
  const kpis=`<div class="kpis"><div class="kpi"><span class="l">Ventas del periodo</span><span class="v" style="font-size:1.2rem">${money2(tot)}</span><span class="s">${fdate(d)} al ${fdate(h)}${tUsd?'<br>'+moneyM(tPen,'PEN')+' + '+moneyM(tUsd,'USD')+' · total en S/ al T.C. de cada contrato'+(nSin?' ('+nSin+' sin T.C.)':''):''}</span></div>
   <div class="kpi"><span class="l">Boletas válidas</span><span class="v">${ok.length}</span><span class="s">${ok.length?'promedio '+money2(tot/ok.length):'—'}</span></div>
   <div class="kpi"><span class="l">Anuladas</span><span class="v">${an}</span><span class="s">salen marcadas en el Excel</span></div>
   <div class="kpi"><span class="l">Pendientes de SUNAT</span><span class="v" style="color:${ok.some(b=>b.estado_sunat==='Pendiente')?'var(--warn)':'inherit'}">${ok.filter(b=>b.estado_sunat==='Pendiente').length}</span><span class="s">aún sin respuesta</span></div></div>`;
  if(!L.length)return bar+kpis+'<div class="empty"><b>No hay boletas en este periodo</b><span>Cambia las fechas o el proyecto.</span></div>';
  const tbl=(t,rows,first)=>{const mx=Math.max(...rows.map(x=>x.m),1);
    return `<div class="card"><h2>${t}</h2><div class="scroll"><table data-nofit="1"><thead><tr><th>${first}</th><th class="n">Boletas</th><th class="n">Monto</th><th></th></tr></thead><tbody>${rows.map(x=>`<tr><td class="wrap">${esc(x.l)}${x.an?`<span class="small">${x.an} anulada${x.an>1?'s':''}</span>`:''}</td><td class="n">${x.n}</td><td class="n">${money2(x.m)}</td><td style="width:30%"><div class="track"><div class="fill" style="width:${x.m/mx*100}%"></div></div></td></tr>`).join('')}
     <tr><td><b>Total</b></td><td class="n"><b>${ok.length}</b></td><td class="n"><b>${money2(tot)}</b></td><td></td></tr></tbody></table></div></div>`};
  const pm=grp(L,b=>b.fecha_emision.slice(0,7),b=>mesTxt(b.fecha_emision.slice(0,7))).sort((a,b)=>cmpTxt(a.k,b.k));
  const pp=grp(L,b=>b.proyecto_id,b=>projName(b.proyecto_id)).sort((a,b)=>b.m-a.m);
  const pu=grp(L,b=>b.emitido_nombre,b=>b.emitido_nombre).sort((a,b)=>b.m-a.m);
  return bar+kpis+tbl('Por mes',pm,'Mes')+`<div class="grid2">${tbl('Por proyecto',pp,'Proyecto')}${tbl('Por usuario que emitió',pu,'Usuario')}</div>`;
}
/* registro de ventas del periodo (columnas principales del Registro de Ventas de SUNAT) */
async function expReg(){
  const {d,h}=resRango(),L=resBol().slice().sort((a,b)=>cmpTxt(a.fecha_emision,b.fecha_emision)||cmpTxt(a.serie,b.serie)||a.correlativo-b.correlativo),e=V.emp||{};
  const head={font:{b:true,c:'FFFFFF'},fill:'1F4E78',al:{h:'center',v:'center',w:true}},title={font:{sz:12,b:true,c:'FFFFFF'},fill:'17365D',al:{h:'center',v:'center'}},cell={al:{v:'center',w:true}},M={nf:'#,##0.00'},AN={...cell,fill:'EDEDED',font:{c:'808080'}};
  const H=['N.°','Fecha de emisión','Fecha de vencimiento','Tipo comprobante','Serie','Número','Tipo doc. cliente','N.° doc. cliente','Apellidos y nombres / Razón social','Base imponible gravada','Exonerada','Inafecta','IGV','Total','Moneda','Proyecto','Lote','Estado SUNAT','Observación'];
  const sh=newSheet('REGISTRO DE VENTAS',{cols:[6,12,12,10,8,11,10,13,38,13,12,12,10,13,8,26,22,14,30],freeze:{r:5,c:0},landscape:true});
  put(sh,1,1,'REGISTRO DE VENTAS · BOLETAS DE VENTA ELECTRÓNICAS',title);merge(sh,1,1,1,H.length,title);sh.heights[1]=22;
  put(sh,2,1,(e.razon_social||'')+' · RUC '+(e.ruc||'')+' · Periodo '+fdate(d)+' al '+fdate(h)+(V.rpid?' · '+projName(V.rpid):''),{font:{i:true}});merge(sh,2,1,2,H.length);
  put(sh,3,1,'Las boletas anuladas salen en gris con importes en cero. Tipo de comprobante 03 = Boleta de venta, 01 = Factura. El total de las filas en USD está en dólares. Tipo de documento 1 = DNI, 6 = RUC.',{font:{sz:9,i:true,c:'595959'}});merge(sh,3,1,3,H.length);
  H.forEach((x,i)=>put(sh,5,i+1,x,head));sh.heights[5]=32;
  let t={g:0,ex:0,in:0,tot:0};
  L.forEach((b,i)=>{const r_=6+i,st=b.anulada?AN:cell,v=b.anulada?0:Number(b.total),ex=b.afectacion==='Exonerado'?v:0,inf=b.afectacion==='Exonerado'?0:v;if(b.moneda!=='USD'){t.ex+=ex;t.in+=inf;t.tot+=v}
    [i+1,{v:b.fecha_emision.split('-').reverse().join('/'),s:{nf:'@'}},{v:b.fecha_emision.split('-').reverse().join('/'),s:{nf:'@'}},{v:b.comprobante==='Factura'?'01':'03',s:{nf:'@'}},b.serie,{v:String(b.correlativo).padStart(8,'0'),s:{nf:'@'}},{v:b.cli_tipo_doc==='RUC'?'6':'1',s:{nf:'@'}},{v:b.cli_num_doc,s:{nf:'@'}},b.cli_nombre,
     {v:0,s:M},{v:ex,s:M},{v:inf,s:M},{v:0,s:M},{v:v,s:M},b.moneda==='USD'?'USD':'PEN',projName(b.proyecto_id),b.lote_texto.replace('VENTA DE ',''),b.anulada?'ANULADA':(b.estado_sunat==='Observada'?'Aceptada con observación':b.estado_sunat),b.anulada?('Anulada: '+(b.anulada_motivo||'')):b.desistida?'Dueño anterior (desistió)':'']
     .forEach((v_,j)=>put(sh,r_,j+1,v_,{...st,...(v_&&v_.s?v_.s:{})}))});
  const tr=6+L.length,tb={font:{b:true},fill:'DDEBF7'};put(sh,tr,9,L.some(b=>b.moneda==='USD')?'TOTAL S/ (sin filas en USD)':'TOTAL',tb);[[10,0],[11,t.ex],[12,t.in],[13,0],[14,t.tot]].forEach(([c,v])=>put(sh,tr,c,{v,s:M},{...tb,...M}));
  await saveBook([sh],'Registro_ventas_'+d+'_'+h+'.xlsx');
}

/* ---------- importe en letras (como en la boleta de Defontana) ---------- */
function enLetras(n){
  const U_=['','UNO','DOS','TRES','CUATRO','CINCO','SEIS','SIETE','OCHO','NUEVE','DIEZ','ONCE','DOCE','TRECE','CATORCE','QUINCE','DIECISÉIS','DIECISIETE','DIECIOCHO','DIECINUEVE','VEINTE','VEINTIUNO','VEINTIDÓS','VEINTITRÉS','VEINTICUATRO','VEINTICINCO','VEINTISÉIS','VEINTISIETE','VEINTIOCHO','VEINTINUEVE'];
  const D=['','','','TREINTA','CUARENTA','CINCUENTA','SESENTA','SETENTA','OCHENTA','NOVENTA'];
  const C_=['','CIENTO','DOSCIENTOS','TRESCIENTOS','CUATROCIENTOS','QUINIENTOS','SEISCIENTOS','SETECIENTOS','OCHOCIENTOS','NOVECIENTOS'];
  const dos=x=>x<30?U_[x]:D[Math.floor(x/10)]+(x%10?' Y '+U_[x%10]:'');
  const tres=x=>x===100?'CIEN':(C_[Math.floor(x/100)]+(x%100?' '+dos(x%100):'')).trim();
  const ent=x=>{if(x===0)return 'CERO';let t='';const mill=Math.floor(x/1e6),mil=Math.floor(x%1e6/1000),r_=x%1000;
    if(mill)t+=(mill===1?'UN MILLÓN':ent(mill).replace(/VEINTIUNO$/,'VEINTIÚN').replace(/UNO$/,'UN')+' MILLONES')+' ';
    if(mil)t+=(mil===1?'MIL':tres(mil).replace(/VEINTIUNO$/,'VEINTIÚN').replace(/UNO$/,'UN')+' MIL')+' ';
    if(r_)t+=tres(r_);return t.trim()};
  const v=Math.round(Number(n||0)*100),e=Math.floor(v/100),c=v%100;
  return ent(e)+' CON '+String(c).padStart(2,'0')+'/100 SOLES';
}

/* ---------- PDF A4 con el diseño de la boleta de Defontana ---------- */
const LIBS={jspdf:'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js',qr:'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'};
const loadJs=u=>new Promise((ok,ko)=>{if(document.querySelector('script[src="'+u+'"]')){ok();return}const s_=document.createElement('script');s_.src=u;s_.onload=ok;s_.onerror=ko;document.head.appendChild(s_)});
let LOGO=null;
async function logoData(){
  if(LOGO)return LOGO;
  try{let rs=await fetch('logo-boleta.png');if(!rs.ok)rs=await fetch('../logo.png');const bl=await rs.blob();LOGO=await new Promise(ok=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.readAsDataURL(bl)})}catch(e){LOGO=''}
  return LOGO;
}
const dmy=iso=>{const [y,m,d]=iso.split('-');return Number(d)+'-'+Number(m)+'-'+y};
async function pdfBoleta(id,btn){
  const b=V.bol.find(x=>x.id===id);if(!b)return;
  if(btn){btn.disabled=true}
  try{await loadJs(LIBS.jspdf);await loadJs(LIBS.qr)}catch(e){toast('No se pudo cargar el generador de PDF. Revisa tu conexión.');if(btn)btn.disabled=false;return}
  // media hoja A4 (210 × 148 mm): mismo diseño de Defontana, sin el espacio vacío del detalle
  const e=V.emp,doc=new window.jspdf.jsPDF({unit:'mm',format:[210,148],orientation:'landscape'}),lg=await logoData();
  const L=10,R=200,ink=[20,20,20];doc.setTextColor(...ink);doc.setDrawColor(30,30,30);
  const T_=(t,x,y,o)=>{o=o||{};doc.setFont('helvetica',o.b?'bold':'normal');doc.setFontSize(o.s||7);doc.text(String(t==null?'':t),x,y,o.a?{align:o.a}:undefined)};
  const m2=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  // encabezado: logo, empresa y recuadro del RUC
  if(lg)doc.addImage(lg,'PNG',L,6,40,24.8);
  T_(e.razon_social,54,10,{b:1,s:8});
  const dl=doc.splitTextToSize(e.direccion,72).slice(0,3);dl.forEach((ln,i)=>T_(ln,54,14+i*3.3,{s:7}));
  const yy=14+dl.length*3.3;T_('Teléfono: '+e.telefono,54,yy+0.4,{s:7});T_('Email: '+e.email,54,yy+3.7,{s:7});
  doc.setLineWidth(0.7);doc.rect(134,6,66,26);
  T_('R.U.C : '+e.ruc,167,14,{b:1,s:12,a:'center'});T_('Boleta Electrónica',167,21.5,{s:11,a:'center'});T_('N° '+bolNum(b),167,29,{s:11,a:'center'});
  // datos del cliente
  doc.setLineWidth(0.5);doc.line(L,35,R,35);
  const lab=[['Señor (es)',b.cli_nombre],['Dirección',b.cli_direccion],['Ciudad',String(b.cli_provincia||'').toUpperCase()],['Distrito',String(b.cli_distrito||'').toUpperCase()],['Vendedor',VEND]];
  lab.forEach(([l,v],i)=>{T_(l,L,39+i*3.6,{b:1,s:7.5});T_(doc.splitTextToSize(String(v||''),100)[0],29,39+i*3.6,{s:7.5})});
  const der=[[b.cli_tipo_doc==='RUC'?'R.U.C.':'R.U.C. / DNI',b.cli_num_doc],['Moneda de ingreso','SOL'],['Pago','CONTADO'],['Fecha Documento',dmy(b.fecha_emision)],['Fecha Vencimiento',dmy(b.fecha_emision)]];
  der.forEach(([l,v],i)=>{T_(l,134,39+i*3.6,{b:1,s:7.5});T_(v,165,39+i*3.6,{s:7.5})});
  doc.line(L,56.5,R,56.5);
  T_('Documento de Ref.',L,60,{b:1,s:7});T_('Razón de Ref.',70,60,{b:1,s:7});T_('Folio de Ref',152,60,{b:1,s:7});T_('Fecha de Ref.',R-3,60,{b:1,s:7,a:'right'});
  // detalle (alto según su contenido)
  doc.setFont('helvetica','normal');doc.setFontSize(7);const desc=b.detalle_libre?String(b.prod_descripcion||'').split('\n').flatMap(x=>doc.splitTextToSize(x,88)).slice(0,6):doc.splitTextToSize(b.prod_descripcion,88).slice(0,2);
  const l=V.lot.find(x=>x.id===b.lote_id),extra=b.detalle_libre?[]:[b.lote_texto+(l&&l.area?' · ÁREA '+m2(l.area).replace(/\.00$/,'')+' M²':''),...(b.cuota_nro?[cuotaTxt(b)]:[])];
  const top=63,bot=top+9+5+(desc.length+extra.length)*3.6+3;
  doc.setLineWidth(0.7);doc.roundedRect(L,top,R-L,bot-top,2,2);doc.line(L,top+8,R,top+8);doc.line(132,top,132,bot);doc.setLineWidth(0.3);
  [['N°',L+2],['Código',L+9],['Detalle',40],['Cant',134],['U.M.',143],['V. Unitario',152],['Rec/Desc',170],['Total',186]].forEach(([h,x])=>T_(h,x,top+5.4,{b:1,s:8.5}));
  const y1=top+13;
  T_('1',L+2.5,y1,{s:7});T_(b.prod_codigo,L+9,y1,{s:7});desc.forEach((ln,i)=>T_(ln,40,y1+i*3.6,{s:7}));
  extra.forEach((ln,i)=>T_(ln,40,y1+(desc.length+i)*3.6+1,{s:i?6.3:7}));
  T_('1',135,y1,{s:7});T_('UN',143.5,y1,{s:7});T_(m2(b.total),165,y1,{s:7,a:'right'});T_('0.00',178,y1,{s:7,a:'right'});T_(m2(b.total),R-3,y1,{s:7,a:'right'});
  // pie: letras y comentario (izq.), totales y cancelado (der.), timbre QR
  const f0=bot+3;doc.setLineWidth(0.6);
  doc.roundedRect(L,f0,118,6,1.5,1.5);T_(enLetras(b.total),L+2,f0+4.1,{b:1,s:7});
  qrDraw(doc,b,L,f0+8,24);T_('Timbre Electrónico',L+12,f0+35,{b:1,s:6,a:'center'});
  doc.setFont('helvetica','normal');doc.setFontSize(6.8);const com=doc.splitTextToSize(b.comentario,86).slice(0,4);
  doc.roundedRect(L+28,f0+8,90,6+com.length*3,1.5,1.5);T_('Comentario',L+30,f0+11.5,{b:1,s:7});com.forEach((ln,i)=>T_(ln,L+30,f0+14.8+i*3,{s:6.8}));
  const yc=f0+8+6+com.length*3+4.5;T_('Condición de pago : Contado',L+28,yc,{b:1,s:6.8});
  T_('Representación impresa de la Boleta de Venta Electrónica. Consulte su validez en www.sunat.gob.pe',L+28,yc+4,{s:5.8});
  doc.roundedRect(134,f0,66,19,1.5,1.5);
  [['Recargo/Dscto.','S/ 0.00'],['Afecto','S/ 0.00'],[b.afectacion==='Inafecto'?'Inafecto':'Exento','S/ '+m2(b.total)]].forEach(([lb,v],i)=>{T_(lb,137,f0+4.8+i*3.5,{b:1,s:8.5});T_(v,R-3,f0+4.8+i*3.5,{s:8.5,a:'right'})});
  T_('Total',137,f0+16.3,{b:1,s:10});T_('S/ '+m2(b.total),R-3,f0+16.3,{b:1,s:10,a:'right'});
  const fz=f0+21;doc.roundedRect(134,fz,66,19,1.5,1.5);
  T_('Nombre: _________________________',137,fz+4.3,{b:1,s:8});T_('R.U.C: _________   Fecha: _________',137,fz+8.4,{b:1,s:8});T_('Recinto:_______     Firma: _________',137,fz+12.5,{b:1,s:8});T_('Cancelado ____ de _________________ de __________',137,fz+17,{b:1,s:6});
  T_('Página 1 de 1',R,fz+23.5,{b:1,s:7,a:'right'});
  if(b.anulada){doc.setTextColor(200,30,30);doc.setFontSize(54);doc.setFont('helvetica','bold');doc.text('ANULADA',105,95,{align:'center',angle:20})}
  doc.save(bolNum(b)+'.pdf');
  if(btn)btn.disabled=false;
}
/* QR con los datos que pide SUNAT (RUC|tipo|serie|número|IGV|total|fecha|tipo doc|n.° doc|hash) */
function qrDraw(doc,b,x,y,w){
  const e=V.emp,qd=[e.ruc,'03',b.serie,String(b.correlativo).padStart(8,'0'),'0.00',Number(b.total).toFixed(2),b.fecha_emision,b.cli_tipo_doc==='RUC'?'6':'1',b.cli_num_doc,b.hash||''].join('|');
  const q=window.qrcode(0,'M');q.addData(qd);q.make();const n=q.getModuleCount(),sz=w/n;doc.setFillColor(0,0,0);
  for(let r_=0;r_<n;r_++)for(let c_=0;c_<n;c_++)if(q.isDark(r_,c_))doc.rect(x+c_*sz,y+r_*sz,sz,sz,'F');
}
/* ticket de 80 mm (impresora térmica) */
async function pdfTicket(id,btn){
  const b=V.bol.find(x=>x.id===id);if(!b)return;if(btn)btn.disabled=true;
  try{await loadJs(LIBS.jspdf);await loadJs(LIBS.qr)}catch(e){toast('No se pudo cargar el generador de PDF. Revisa tu conexión.');if(btn)btn.disabled=false;return}
  const e=V.emp,lg=await logoData(),W=80,M=5,CX=40,m2=n=>Number(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  const build=(doc,draw)=>{let y=6;const T_=(t,o)=>{o=o||{};doc.setFont('helvetica',o.b?'bold':'normal');doc.setFontSize(o.s||7.5);
      const ls=doc.splitTextToSize(String(t),W-2*M);ls.forEach(l=>{if(draw)doc.text(l,o.a==='l'?M:o.a==='r'?W-M:CX,y,{align:o.a==='l'?'left':o.a==='r'?'right':'center'});y+=(o.s||7.5)*0.42})};
    const hr=()=>{if(draw){doc.setLineDashPattern([0.8,0.6],0);doc.line(M,y-1.5,W-M,y-1.5)}y+=2};
    const kv=(k,v)=>{doc.setFontSize(7.5);doc.setFont('helvetica','bold');if(draw)doc.text(k,M,y);doc.setFont('helvetica','normal');const ls=doc.splitTextToSize(String(v),W-2*M-24);ls.forEach(l=>{if(draw)doc.text(l,M+24,y);y+=3.2})};
    if(lg){if(draw)doc.addImage(lg,'PNG',CX-17,y,34,21.1);y+=23}
    T_(e.razon_social,{b:1,s:9});T_('R.U.C. '+e.ruc,{b:1});T_(e.direccion,{s:6.5});T_('Tel. '+e.telefono+' · '+e.email,{s:6.5});y+=1;hr();
    T_('BOLETA DE VENTA ELECTRÓNICA',{b:1,s:8.5});T_(bolNum(b),{b:1,s:9});y+=1;hr();
    kv('Fecha',dmy(b.fecha_emision));kv(b.cli_tipo_doc==='RUC'?'RUC':'DNI',b.cli_num_doc);kv('Cliente',b.cli_nombre);kv('Dirección',b.cli_direccion+', '+b.cli_distrito);kv('Vendedor',VEND);kv('Pago','CONTADO · SOL');hr();
    if(b.detalle_libre){T_('1 UN  '+b.prod_codigo,{a:'l',s:7});String(b.prod_descripcion||'').split('\n').forEach(x=>T_(x,{a:'l',s:7}))}else{T_('1 UN  '+b.prod_codigo+'  '+b.prod_descripcion,{a:'l',s:7});T_(b.lote_texto,{a:'l',s:7})}T_('S/ '+m2(b.total),{a:'r',b:1});hr();
    kv(b.afectacion,'S/ '+m2(b.total));kv('IGV','S/ 0.00');doc.setFontSize(9);doc.setFont('helvetica','bold');if(draw){doc.text('TOTAL',M,y+1);doc.text('S/ '+m2(b.total),W-M,y+1,{align:'right'})}y+=5;
    T_(enLetras(b.total),{s:6.5});hr();T_(b.comentario,{s:6.5,a:'l'});y+=2;
    if(draw)qrDraw(doc,b,CX-15,y,30);y+=32;T_('Representación impresa de la Boleta de Venta Electrónica',{s:6});
    if(b.anulada)T_('*** ANULADA ***',{b:1,s:10});return y+4};
  const probe=new window.jspdf.jsPDF({unit:'mm',format:[W,400]});const H=build(probe,false);
  const doc=new window.jspdf.jsPDF({unit:'mm',format:[W,Math.max(100,H)]});build(doc,true);doc.save(bolNum(b)+'_ticket.pdf');
  if(btn)btn.disabled=false;
}

/* ---------- exportar clientes a Excel ---------- */
async function expCli(){
  const head={font:{b:true,c:'FFFFFF'},fill:'1F4E78',al:{h:'center',v:'center',w:true}},title={font:{sz:12,b:true,c:'FFFFFF'},fill:'17365D',al:{h:'center',v:'center'}},cell={al:{v:'center',w:true}};
  const H=['Tipo doc.','N.° documento','Apellidos y nombres / Razón social','Dirección','Distrito','Provincia','Departamento','Teléfono','Email','Cónyuge','DNI cónyuge','Representante legal','DNI representante','Cargo','Estado'];
  const sh=newSheet('CLIENTES',{cols:[10,14,38,36,18,18,18,13,30,32,13,32,13,18,11],freeze:{r:3,c:0}});
  put(sh,1,1,'LISTADO DE CLIENTES · '+fdate(hoy()),title);merge(sh,1,1,1,H.length,title);sh.heights[1]=22;
  H.forEach((h,i)=>put(sh,3,i+1,h,head));
  V.cli.slice().sort((a,b)=>cmpTxt(a.nombres,b.nombres)).forEach((c,i)=>{const r=4+i;
    [c.tipo_doc,{v:c.num_doc,s:{nf:'@'}},c.nombres,c.direccion,c.distrito,c.provincia,c.departamento,{v:c.telefono,s:{nf:'@'}},c.email,c.conyuge_nombre||'',{v:c.conyuge_dni||'',s:{nf:'@'}},c.rep_nombre||'',{v:c.rep_dni||'',s:{nf:'@'}},c.rep_cargo||'',c.activo?'Activo':'Inactivo']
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
/* primera hoja del Excel (importar clientes de Defontana) */
async function parseXlsx(buf){return (await parseBook(buf))[0].rows}
/* todas las hojas del Excel: [{name, rows}] */
async function parseBook(buf){
  const zip=await window.JSZip.loadAsync(buf),P=new DOMParser();
  const ss=[];const sx=zip.file('xl/sharedStrings.xml');
  if(sx){const d=P.parseFromString(await sx.async('string'),'application/xml');[...d.getElementsByTagName('si')].forEach(si=>ss.push([...si.getElementsByTagName('t')].map(t=>t.textContent).join('')))}
  const wb=P.parseFromString(await zip.file('xl/workbook.xml').async('string'),'application/xml');
  const rel=P.parseFromString(await zip.file('xl/_rels/workbook.xml.rels').async('string'),'application/xml');
  const col=ref=>{const m=/^([A-Z]+)/.exec(ref);let n=0;for(const ch of m[1])n=n*26+ch.charCodeAt(0)-64;return n-1};
  const out=[];
  for(const s1 of [...wb.getElementsByTagName('sheet')]){
    const rid=s1.getAttribute('r:id')||s1.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
    const rl=[...rel.getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===rid);if(!rl)continue;
    const tgt=rl.getAttribute('Target').replace(/^\/?xl\//,'').replace(/^\//,''),fz=zip.file('xl/'+tgt);if(!fz)continue;
    const sd=P.parseFromString(await fz.async('string'),'application/xml');
    out.push({name:s1.getAttribute('name')||'',rows:[...sd.getElementsByTagName('row')].map(r=>{const a=[];[...r.getElementsByTagName('c')].forEach(c=>{
      const t=c.getAttribute('t'),v=c.getElementsByTagName('v')[0],is=c.getElementsByTagName('is')[0];
      let val=t==='s'?ss[Number(v&&v.textContent)]:t==='inlineStr'?(is?is.textContent:''):(v?v.textContent:'');
      a[col(c.getAttribute('r'))]=val==null?'':String(val)});return a})});
  }
  return out;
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
    const c={num_doc:doc,tipo_doc:validDoc(doc),nombres:U(g('nombres')),direccion:T(g('direccion')),departamento:dep,provincia:prov,distrito:dist,telefono:g('telefono').replace(/\D/g,'').slice(-9),email:g('email').toLowerCase()||null,tiene_conyuge:validDoc(doc)==='RUC'?false:null};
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
  const faltan=['direccion','departamento','provincia','distrito','telefono'].filter(k=>!res.cols.includes(k));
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

/* ---------- carga masiva: plantilla con las hojas Clientes, Lotes, Cuotas y Boletas ----------
   Sube de una vez los clientes, sus lotes (con moneda y lo pagado sin boleta), los cronogramas y los
   comprobantes anteriores (boletas y facturas, también los de clientes que desistieron). Nada se envía a SUNAT. */
const MH={
 cli:{doc:['dnioruc','dniruc','ruc','dni','documento','nrodocumento'],nom:['apellidosynombresorazonsocial','apellidosynombres','razonsocial','nombres','nombre','cliente'],dir:['direccion'],dep:['departamento'],prov:['provincia'],dist:['distrito'],tel:['telefono','celular'],mail:['email','correo'],
  cony:['tieneconyuge'],cnom:['nombredelconyuge','conyuge'],cdni:['dnidelconyuge','dniconyuge'],rnom:['representantelegal'],rdni:['dnidelrepresentante','dnirepresentante','dnidelrepresentantelegal'],rcar:['cargodelrepresentante','cargo']},
 lot:{doc:['dniorucdelcliente','dnioruc','dniruc'],proy:['proyecto'],zt:['tipodezona'],z:['manzanaoetapa','manzana','etapa','mz'],lote:['lote','nrodelote'],area:['area','aream2','aream'],precio:['precio','preciototal'],mon:['moneda'],tc:['tipodecambio','tc'],
  mod:['modalidad'],nc:['ncuotas','ndecuotas','nrocuotas','nrodecuotas','numerodecuotas'],mc:['montodecuota','cuotamensual'],sep:['pagaseparacion'],ini:['pagainicial'],pp:['pagadosinboleta'],ppn:['sustentodelpagosinboleta','sustento'],pc:['partesporcuota','partesdecuota','partes']},
 cuo:{proy:['proyecto'],z:['manzanaoetapa','manzana','etapa'],lote:['lote'],nro:['ndecuota','nrodecuota','ncuota','cuota'],ven:['vencimiento','fechadevencimiento'],monto:['monto','montopactado']},
 bol:{comp:['comprobante','tipodecomprobante'],serie:['serie'],num:['numero','nro'],fem:['fechadeemision'],doc:['dniorucdelcliente','dnioruc'],monto:['monto','total'],mon:['moneda'],eq:['equivalenteenmonedadellote','equivalente'],
  proy:['proyecto'],z:['manzanaoetapa','manzana','etapa'],lote:['lote'],tipo:['tipo','tipodeboleta','tipodepago'],cuota:['ndecuota','nrodecuota','cuota'],fab:['fechadelabono'],op:['ndeoperacion','nrodeoperacion','operacion'],link:['enlacedelcomprobante','enlace'],des:['desistida','desistido'],det:['detalle'],com:['comentario']}};
const MREQ={cli:['doc','nom'],lot:['proy','lote'],cuo:['proy','lote','nro','ven','monto'],bol:['serie','num','fem','doc','monto']};
function mHead(rows,spec,need){
  for(let i=0;i<Math.min(rows.length,10);i++){const m={};(rows[i]||[]).forEach((h,j)=>{const k=nz(h);if(!k)return;for(const f in spec){if(m[f]==null&&spec[f].includes(k)){m[f]=j;break}}});
    if(need.every(k=>m[k]!=null))return {i,m}}
  return null;
}
const xDate=v=>{v=String(v||'').trim();if(!v)return '';
  if(/^\d+(\.\d+)?$/.test(v)){const n=Math.floor(Number(v));return n>20000&&n<80000?new Date(Date.UTC(1899,11,30)+n*864e5).toISOString().slice(0,10):'!'}
  let m=/^(\d{4})-(\d{2})-(\d{2})/.exec(v);if(m)return m[1]+'-'+m[2]+'-'+m[3];
  m=/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/.exec(v);if(m){const y=m[3].length===2?'20'+m[3]:m[3];if(+m[2]>12||+m[1]>31)return '!';return y+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')}
  return '!'};
const xNum=v=>{v=String(v||'').replace(/S\/\.?|US\$|USD|PEN|\$|\s/gi,'');if(!v)return null;
  if(/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(v))v=v.replace(/,/g,'');else if(/^-?\d+,\d{1,2}$/.test(v))v=v.replace(',','.');const n=Number(v);return isFinite(n)?Math.round(n*100)/100:NaN};
const xYes=v=>{const k=nz(v);return !k?null:/^(si|s|x|1|true|verdadero)$/.test(k)?true:/^(no|n|0|false|falso)$/.test(k)?false:undefined};
const xMon=v=>{const k=String(v||'').trim().toUpperCase();return !k?'PEN':/^(US\$?|USD|DOLAR|DOLARES|DÓLARES|\$)/.test(k)?'USD':/^(S\/\.?|PEN|SOL|SOLES|S)$/.test(k)?'PEN':'?'};
const xTipo=v=>{const k=nz(v);if(!k)return 'Cuota';
  return /^cuota/.test(k)?'Cuota':/separacion/.test(k)?'Separacion':/inicial/.test(k)?'Inicial':/contado|cancelacion/.test(k)?'Contado':/dacion/.test(k)?'Dacion':/gratuito/.test(k)?'Gratuito':/mora|penalidad|interes/.test(k)?'Mora':/otro|gasto|administrativ/.test(k)?'Otro':'?'};
const ubFind=(list,v)=>{const n=nz(v);return n?list.find(x=>nz(x)===n)||'':''};
/* proyecto por nombre (o parte única de él) o por su código de boleta */
function projFind(t){const n=nz(t);if(!n)return null;const P=S.proyectos;
  const a=P.filter(p=>nz(p.nombre)===n||(vpOf(p.id)&&nz(vpOf(p.id).codigo)===n));if(a.length===1)return a[0];
  const b=P.filter(p=>nz(p.nombre).includes(n)||n.includes(nz(p.nombre)));return b.length===1?b[0]:null}
/* lote de la lista del proyecto: «E1», «Etapa 1», «A», «Mz A»… y el número del lote */
const zAl=(t,z)=>{const a=new Set(),n=nz(z);if(!n){a.add('');return a}a.add(n);const tt=nz(t);if(tt){a.add(tt+n);a.add(tt[0]+n)}a.add(n.replace(/^(manzana|mza|mz|etapa|et|e|sector|zona|bloque)(?=\d)/,''));return a};
const lNum=v=>nz(v).replace(/^lote/,'').replace(/^0+(?=\w)/,'');
function lotFind(p,z,l){const g=zAl('',z),ln=lNum(l);return ldet(p).find(d=>lNum(d.l)===ln&&[...zAl(d.t,d.z)].some(x=>g.has(x)))||null}
function lotNew(p,zt,z,l){
  const zz=U(z).replace(/^(MANZANA|MZA?\.?|ETAPA)\s+/,''),tt=nz(zt);
  const cnt={};ldet(p).forEach(d=>{if(d.z)cnt[d.t||'Manzana']=(cnt[d.t||'Manzana']||0)+1});const top=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0];
  const t=!zz?'':tt?(ZT.find(x=>nz(x)===tt)||'Manzana'):top||(/^(E|ET|ETAPA)\s*\d/i.test(z)?'Etapa':'Manzana');
  return {t,z:zz,l:U(l).replace(/^LOTE\s*/,'')}}
const ZT=['Manzana','Etapa','Sector','Zona','Bloque'];
function pickMasivo(){
  if(!V.v18){toast('Primero ejecuta en Supabase el SQL vb_018 (carga masiva).');return}
  const i=document.createElement('input');i.type='file';i.accept='.xlsx';
  i.onchange=async()=>{const f=i.files&&i.files[0];if(!f)return;
    try{const book=await parseBook(await f.arrayBuffer());masPreview(masPlan(book),f.name)}
    catch(e){toast('No se pudo leer el archivo. Usa la plantilla de carga masiva en formato .xlsx.')}};
  i.click();
}
/* arma lo que se va a cargar y los errores, sin tocar nada todavía */
function masPlan(book){
  const sh=n=>{const s=book.find(x=>nz(x.name)===n);return s?s.rows:null};
  const E=[],P={E,cliNew:[],cliUpd:[],lot:[],add:{},cuo:[],bol:[],dup:0,inc:0},err=(h,f,m)=>E.push({h,f,m});
  const docs=new Map();V.cli.forEach(c=>docs.set(c.num_doc,c));
  const read=(name,k,lab)=>{const rows=sh(name);if(!rows)return [];const H=mHead(rows,MH[k],MREQ[k]);
    if(!H){err(lab,1,'No encontré los encabezados de la plantilla ('+MREQ[k].length+' columnas obligatorias).');return []}
    return rows.slice(H.i+1).map((r,j)=>({r,f:H.i+2+j,g:x=>H.m[x]!=null?String((r||[])[H.m[x]]??'').trim():''})).filter(o=>(o.r||[]).some(x=>String(x??'').trim()))};
  if(!['clientes','lotes','cuotas','boletas'].some(n=>sh(n)))err('Archivo',0,'No tiene las hojas Clientes, Lotes, Cuotas ni Boletas de la plantilla.');
  /* 1) clientes */
  const seen=new Set();
  read('clientes','cli','Clientes').forEach(({f,g})=>{
    const doc=g('doc').replace(/\D/g,''),ty=validDoc(doc);
    if(!ty){err('Clientes',f,'Documento inválido: «'+g('doc')+'» (DNI de 8 dígitos o RUC de 11).');return}
    if(seen.has(doc)){err('Clientes',f,'El documento '+doc+' está repetido en la hoja.');return}seen.add(doc);
    const nom=U(g('nom'));if(nom.length<3){err('Clientes',f,'Falta el nombre o la razón social.');return}
    const dep=ubFind(Object.keys(UBIGEO),g('dep')),prov=dep?ubFind(Object.keys(UBIGEO[dep]),g('prov')):'',dist=prov?ubFind(UBIGEO[dep][prov],g('dist')):'';
    const tel=g('tel').replace(/\D/g,'').slice(-9),mail=g('mail').toLowerCase(),cy=xYes(g('cony')),cnom=U(g('cnom')),cdni=g('cdni').replace(/\D/g,'');
    const conyOk=cy===true&&cnom.length>=3&&/^\d{8}$/.test(cdni)&&cdni!==doc;
    const o={tipo_doc:ty,num_doc:doc,nombres:nom,direccion:T(g('dir')).length>=3?T(g('dir')):null,departamento:dep||null,provincia:prov||null,distrito:dist||null,
      telefono:RX_TEL.test(tel)?tel:null,email:RX_MAIL.test(mail)?mail:null,
      tiene_conyuge:ty==='RUC'?false:cy===false?false:conyOk?true:null,conyuge_nombre:ty==='DNI'&&conyOk?cnom:null,conyuge_dni:ty==='DNI'&&conyOk?cdni:null,
      rep_nombre:ty==='RUC'&&U(g('rnom')).length>=3?U(g('rnom')):null,rep_dni:ty==='RUC'&&/^\d{8}$/.test(g('rdni').replace(/\D/g,''))?g('rdni').replace(/\D/g,''):null,rep_cargo:null};
    if(o.rep_nombre&&U(g('rcar')))o.rep_cargo=U(g('rcar'));
    if(cy===true&&!conyOk)err('Clientes',f,'Cónyuge incompleto (nombre y DNI de 8 dígitos): el cliente se carga y queda «por completar».');
    const ex=docs.get(doc);
    if(ex){const u={};['direccion','departamento','provincia','distrito','telefono','email','rep_nombre','rep_dni','rep_cargo'].forEach(k=>{if(!ex[k]&&o[k])u[k]=o[k]});
      if(ex.tiene_conyuge==null&&o.tiene_conyuge!=null){u.tiene_conyuge=o.tiene_conyuge;u.conyuge_nombre=o.conyuge_nombre;u.conyuge_dni=o.conyuge_dni}
      if(Object.keys(u).length)P.cliUpd.push({id:ex.id,d:u,doc});return}
    P.cliNew.push(o);docs.set(doc,o);if(missing(o).length)P.inc++});
  /* 2) lotes */
  const lk=new Map(),plan=new Map();
  const getLot=(h,f,pt,z,l,zt,noAdd)=>{const p=projFind(pt);if(!p){err(h,f,'Proyecto no encontrado en Control: «'+pt+'».');return null}
    if(!String(l||'').trim()){err(h,f,'Falta el número de lote.');return null}
    let d=lotFind(p,z,l);
    if(!d){const n=lotNew(p,zt,z,l),k=lkey(n.t,n.z,n.l),A=P.add[p.id]=P.add[p.id]||[];
      if(!noAdd&&!A.some(x=>lkey(x.t,x.z,x.l)===k))A.push(n);d=A.find(x=>lkey(x.t,x.z,x.l)===k)||n}
    return {p,d,k:p.id+'#'+lkey(d.t,d.z,d.l)}};
  read('lotes','lot','Lotes').forEach(({f,g})=>{
    const L=getLot('Lotes',f,g('proy'),g('z'),g('lote'),g('zt'));if(!L)return;
    if(plan.has(L.k)){err('Lotes',f,'El lote está repetido en la hoja.');return}
    const key=lkey(L.d.t,L.d.z,L.d.l),ex=V.lot.find(x=>x.proyecto_id===L.p.id&&x.lote_key===key)||null;
    const doc=g('doc').replace(/\D/g,'');
    if(doc&&!docs.has(doc)){err('Lotes',f,'El cliente '+doc+' no está en la hoja Clientes ni registrado.');return}
    const precio=xNum(g('precio')),area=xNum(g('area')),mon=xMon(g('mon')),tc=xNum(g('tc')),nc=xNum(g('nc')),mc=xNum(g('mc')),pp=xNum(g('pp')),sep=xYes(g('sep')),ini=xYes(g('ini'));
    const mt=nz(g('mod')),mod=!mt?null:/contado/.test(mt)?'Contado':/financ|credito|cuota/.test(mt)?'Financiado':'?';
    const ms=[];
    if(!(precio>0)&&!(ex&&ex.precio>0))ms.push('precio');if(!(area>0)&&!(ex&&ex.area>0))ms.push('área');
    if(ms.length){err('Lotes',f,'Falta '+ms.join(' y ')+' (mayor que 0).');return}
    if(mon==='?'){err('Lotes',f,'Moneda no reconocida: «'+g('mon')+'» (usa S/ o US$).');return}
    if(mod==='?'){err('Lotes',f,'Modalidad no reconocida: «'+g('mod')+'» (Contado o Financiado).');return}
    if(sep===undefined||ini===undefined){err('Lotes',f,'«Paga separación» y «Paga inicial» van con Sí o No.');return}
    if(Number.isNaN(tc)||(tc!=null&&!(tc>0))){err('Lotes',f,'Tipo de cambio inválido.');return}
    if(nc!=null&&!(Number.isInteger(nc)&&nc>=1&&nc<=120)){err('Lotes',f,'N.° de cuotas inválido (1 a 120).');return}
    const pc=xNum(g('pc'));if(pc!=null&&!(Number.isInteger(pc)&&pc>=1&&pc<=4)){err('Lotes',f,'«Partes por cuota» va de 1 a 4 (vacío = 1).');return}
    if(pc>1&&!V.v21){err('Lotes',f,'«Partes por cuota» necesita el SQL vb_021 en Supabase: se carga como cuotas de un solo pago.')}
    const pr=precio>0?precio:Number(ex.precio);
    if(pp!=null&&(Number.isNaN(pp)||pp<0||pp>pr)){err('Lotes',f,'«Pagado sin boleta» debe estar entre 0 y el precio.');return}
    if(ex){const oc=ex.cliente_id&&cliBy(ex.cliente_id);
      if(doc&&oc&&oc.num_doc!==doc){err('Lotes',f,'El lote ya está vinculado a '+oc.nombres+'. Si cambió de dueño, desvincúlalo primero.');return}
      if(V.bol.some(b=>b.lote_id===ex.id&&!b.anulada)&&lotMon(ex)!==mon&&g('mon')){err('Lotes',f,'El lote ya tiene comprobantes: su moneda no se cambia.');return}}
    const d={precio:pr,area:area>0?area:Number(ex.area),moneda:mon,tc:tc>0?tc:null,
      ...(mod?{modalidad:mod}:{}),...(nc?{n_cuotas:nc}:{}),...(mc>0?{monto_cuota:mc}:{}),...(sep!=null?{req_separacion:sep}:{}),...(ini!=null?{req_inicial:ini}:{}),
      ...(pp!=null?{pagado_previo:pp,pagado_previo_nota:T(g('ppn'))||null}:{}),...(V.v21&&pc!=null?{partes_cuota:pc>1?pc:null}:{})};
    if(mon==='USD'&&!(tc>0)&&!(ex&&ex.tc>0))err('Lotes',f,'Lote en US$ sin tipo de cambio: se carga y queda en rojo «Falta: tipo de cambio».');
    const o={k:L.k,p:L.p,dl:L.d,key,ex,doc:doc||(ex&&ex.cliente_id&&cliBy(ex.cliente_id)?cliBy(ex.cliente_id).num_doc:''),d,mon,tc:d.tc||(ex&&ex.tc)||null};
    plan.set(L.k,o);P.lot.push(o)});
  const lotOf=(h,f,pt,z,l)=>{const L=getLot(h,f,pt,z,l,'',true);if(!L)return null;
    const o=plan.get(L.k);if(o)return o;
    const key=lkey(L.d.t,L.d.z,L.d.l),ex=V.lot.find(x=>x.proyecto_id===L.p.id&&x.lote_key===key);
    if(!ex){err(h,f,'El lote '+pt+' · '+(z?z+' · ':'')+l+' no tiene datos de venta: agrégalo en la hoja Lotes.');return null}
    const c=ex.cliente_id&&cliBy(ex.cliente_id);return {k:L.k,p:L.p,key,ex,doc:c?c.num_doc:'',mon:lotMon(ex),tc:ex.tc||null,old:true}};
  /* 3) cronogramas */
  const cq=new Set();
  read('cuotas','cuo','Cuotas').forEach(({f,g})=>{
    const o=lotOf('Cuotas',f,g('proy'),g('z'),g('lote'));if(!o)return;
    if(o.ex&&V.cuo.some(q=>q.lote_id===o.ex.id)){if(!o.cuoYa){o.cuoYa=1;err('Cuotas',f,'El lote ya tiene cronograma en Control: se omiten sus cuotas.')}return}
    const nro=xNum(g('nro')),ven=xDate(g('ven')),m=xNum(g('monto'));
    if(!(Number.isInteger(nro)&&nro>0)){err('Cuotas',f,'N.° de cuota inválido.');return}
    if(!ven||ven==='!'){err('Cuotas',f,'Fecha de vencimiento inválida.');return}
    if(!(m>0)){err('Cuotas',f,'Monto de cuota inválido.');return}
    if(cq.has(o.k+'#'+nro)){err('Cuotas',f,'La cuota '+nro+' está repetida para el lote.');return}cq.add(o.k+'#'+nro);
    P.cuo.push({lk:o.k,nro,fecha_venc:ven,monto:m})});
  /* 4) comprobantes anteriores */
  const nums=new Set(V.bol.map(b=>b.serie+'-'+b.correlativo)),h=hoy();
  read('boletas','bol','Boletas').forEach(({f,g})=>{
    const serie=U(g('serie')),num=xNum(g('num')),fem=xDate(g('fem')),doc=g('doc').replace(/\D/g,''),m=xNum(g('monto')),mon=xMon(g('mon')),eq=xNum(g('eq'));
    const ct=nz(g('comp')),comp=!ct||/boleta/.test(ct)?'Boleta':/factura/.test(ct)?'Factura':'?',tipo=xTipo(g('tipo')),des=xYes(g('des')),cuota=xNum(g('cuota')),fab=xDate(g('fab'));
    if(!/^[A-Z0-9]{4}$/.test(serie)){err('Boletas',f,'Serie inválida: «'+g('serie')+'» (4 caracteres, ej. B001).');return}
    if(!(Number.isInteger(num)&&num>0)){err('Boletas',f,'Número de comprobante inválido.');return}
    const id=serie+'-'+num;if(nums.has(id)){P.dup++;return}nums.add(id);
    if(comp==='?'){err('Boletas',f,'Comprobante no reconocido: «'+g('comp')+'» (Boleta o Factura).');return}
    if(!fem||fem==='!'||fem>h){err('Boletas',f,'Fecha de emisión inválida.');return}
    if(fab==='!'){err('Boletas',f,'Fecha del abono inválida.');return}
    if(!docs.has(doc)){err('Boletas',f,'El cliente '+(doc||'(vacío)')+' no está en la hoja Clientes ni registrado.');return}
    if(!(m>0)){err('Boletas',f,'Monto inválido.');return}
    if(mon==='?'){err('Boletas',f,'Moneda no reconocida: «'+g('mon')+'».');return}
    if(tipo==='?'){err('Boletas',f,'Tipo no reconocido: «'+g('tipo')+'».');return}
    if(des===undefined){err('Boletas',f,'«Desistida» va con Sí o No.');return}
    if(cuota!=null&&!(Number.isInteger(cuota)&&cuota>0)){err('Boletas',f,'N.° de cuota inválido.');return}
    if(Number.isNaN(eq)||(eq!=null&&!(eq>0))){err('Boletas',f,'Equivalente inválido.');return}
    let o;
    if(g('proy')||g('lote'))o=lotOf('Boletas',f,g('proy'),g('z'),g('lote'));
    else{const C_=[...P.lot.filter(x=>x.doc===doc),...V.lot.filter(l=>{const c=cliBy(l.cliente_id);return c&&c.num_doc===doc}).map(l=>({ex:l}))];
      const ids=new Set(C_.map(x=>x.k||x.ex.proyecto_id+'#'+x.ex.lote_key));
      if(ids.size!==1){err('Boletas',f,ids.size?'El cliente tiene varios lotes: indica proyecto y lote.':'Falta el proyecto y el lote.');return}
      const x=C_[0];if(x.k)o=x;else{const l=x.ex,c=cliBy(l.cliente_id);o={k:l.proyecto_id+'#'+l.lote_key,p:S.proyectos.find(y=>y.id===l.proyecto_id),key:l.lote_key,ex:l,doc:c?c.num_doc:'',mon:lotMon(l),tc:l.tc||null,old:true};if(!o.p){err('Boletas',f,'El proyecto del lote ya no existe en Control.');return}}}
    if(!o)return;
    if(!vpOf(o.p.id)){err('Boletas',f,'El proyecto '+o.p.nombre+' no tiene datos de venta (Proyectos y lotes › Configurar).');return}
    if(!des&&o.doc!==doc){err('Boletas',f,o.doc?'El lote está a nombre de otro cliente ('+o.doc+'). Si este cliente desistió, pon «Desistida» = Sí.':'El lote no tiene cliente en la hoja Lotes. Si este cliente desistió, pon «Desistida» = Sí.');return}
    if(mon!==o.mon&&!(eq>0)&&!(o.tc>0)){err('Boletas',f,'Está en otra moneda que el lote: falta el equivalente o el tipo de cambio del lote.');return}
    const link=g('link');
    P.bol.push({f,lk:o.k,doc,p:{comprobante:comp,serie,numero:num,fecha:fem,tipo,monto:m,moneda:mon,equiv_lote:mon!==o.mon&&eq>0?eq:null,fecha_abono:fab||null,nro_op:U(g('op'))||null,cuota:cuota||null,desistida:!!des,
      detalle:T(g('det'))||null,comentario:T(g('com'))||null,enlace:/^https?:\/\/\S+\.\S+$/i.test(link)?link:null}})});
  P.bol.sort((a,b)=>a.p.fecha.localeCompare(b.p.fecha)||a.p.serie.localeCompare(b.p.serie)||a.p.numero-b.p.numero);
  P.plan=plan;return P;
}
function masPreview(P,name){
  V.mas=P;const nAdd=Object.values(P.add).reduce((a,x)=>a+x.length,0),nU=P.lot.filter(x=>x.ex).length,des=P.bol.filter(b=>b.p.desistida).length,fac=P.bol.filter(b=>b.p.comprobante==='Factura').length,usd=P.bol.filter(b=>b.p.moneda==='USD').length;
  const k=(l,v,s,bad)=>`<div class="${bad?'bad':''}"><span class="small">${l}</span><b>${v}</b>${s?`<span class="small">${s}</span>`:''}</div>`;
  const tot=P.cliNew.length+P.cliUpd.length+P.lot.length+P.cuo.length+P.bol.length;
  const rows=P.E.slice(0,300).map(e=>`<tr><td>${esc(e.h)}</td><td class="n">${e.f||''}</td><td class="wrap">${esc(e.m)}</td></tr>`).join('');
  openModal('Carga masiva',`<div class="full" style="grid-column:1/-1"><p class="hint" style="margin:0 0 8px">Archivo: <b>${esc(name)}</b>. Revisa el resumen: no se guarda nada hasta que pulses «Cargar».</p>
   <div class="vb-imp-k">${k('Clientes nuevos',P.cliNew.length,P.inc?P.inc+(P.inc>1?' quedan':' queda')+' «por completar» (en rojo)':'')}${k('Clientes que se completan',P.cliUpd.length,'solo datos que faltaban')}
   ${k('Lotes',P.lot.length,(P.lot.length-nU)+' nuevos · '+nU+' se actualizan')}${nAdd?k('Lotes nuevos en la lista del proyecto',nAdd,'no estaban en Proyectos'):''}
   ${k('Cuotas de cronograma',P.cuo.length,'')}${k('Comprobantes anteriores',P.bol.length,[fac?fac+(fac>1?' facturas':' factura'):'',usd?usd+' en US$':'',des?des+(des>1?' desistidos':' desistido'):''].filter(Boolean).join(' · '))}
   ${P.dup?k('Ya registrados',P.dup,'se omiten'):''}${k('Avisos y errores',P.E.length,P.E.length?'revísalos abajo':'ninguno',P.E.length)}</div>
   ${P.E.length?`<div class="scroll vb-imp" style="max-height:40vh"><table data-nofit="1"><thead><tr><th>Hoja</th><th class="n">Fila</th><th>Motivo</th></tr></thead><tbody>${rows}</tbody></table></div>${P.E.length>300?`<p class="hint">Se muestran 300 de ${P.E.length}. Descárgalos todos en Excel.</p>`:''}`:''}
   <p class="hint">Las filas con error no se cargan; las demás sí. Puedes corregir el Excel y volver a subirlo: lo ya cargado se reconoce y no se duplica. Los comprobantes quedan como «anteriores» y no se envían a SUNAT.</p></div>`,
   `<button type="button" class="btn" data-act="close">Cancelar</button>${P.E.length?'<button type="button" class="btn" data-act="v-mas-err">Descargar errores</button>':''}<button type="button" class="btn primary" data-act="v-mas-go" ${tot?'':'disabled'}>Cargar</button>`);
}
async function masErr(){const P=V.mas||V.masR;if(!P)return;
  const head={font:{b:true,c:'FFFFFF'},fill:'1F4E78',al:{h:'center',v:'center',w:true}},cell={al:{v:'center',w:true}};
  const sh=newSheet('ERRORES',{cols:[12,8,90],freeze:{r:1,c:0}});['Hoja','Fila','Motivo'].forEach((x,i)=>put(sh,1,i+1,x,head));
  P.E.forEach((e,i)=>[e.h,e.f||'',e.m].forEach((v,j)=>put(sh,i+2,j+1,v,cell)));
  await saveBook([sh],'Carga_masiva_errores_'+hoy()+'.xlsx');
}
async function masGo(btn){
  const P=V.mas;if(!P)return;V.mas=null;btn.disabled=true;const st=t=>{btn.textContent=t};const E=P.E,ok={cli:0,upd:0,lot:0,cuo:0,bol:0,add:0};
  try{
    /* 1) lotes que faltaban en la lista del proyecto (Control › Proyectos) */
    for(const pid of Object.keys(P.add)){st('Agregando lotes a los proyectos…');const p=S.proyectos.find(x=>x.id===pid);if(!p)continue;
      try{await C.Store.update('proy_proyectos',pid,{lotesDetalle:[...ldet(p),...P.add[pid]]});ok.add+=P.add[pid].length}catch(e){E.push({h:'Lotes',f:0,m:'No se pudo agregar lotes a la lista de '+p.nombre+'.'})}}
    /* 2) clientes */
    for(let i=0;i<P.cliNew.length;i+=300){st('Guardando clientes '+Math.min(i+300,P.cliNew.length)+' de '+P.cliNew.length+'…');const ch=P.cliNew.slice(i,i+300).map(c=>({...c,activo:true}));
      let r=await sb.from('vb_clientes').insert(ch).select();
      if(r.error){for(const c of ch){const r1=await sb.from('vb_clientes').insert(c).select().single();if(r1.error)E.push({h:'Clientes',f:0,m:c.num_doc+': '+(r1.error.message||'no se pudo guardar')});else{V.cli.push(r1.data);ok.cli++}}}
      else{V.cli.push(...(r.data||[]));ok.cli+=(r.data||[]).length}}
    for(const u of P.cliUpd){st('Completando clientes…');const r=await sb.from('vb_clientes').update(u.d).eq('id',u.id).select().single();
      if(r.error)E.push({h:'Clientes',f:0,m:u.doc+': no se pudo completar ('+(r.error.message||'')+')'});else{const k=V.cli.findIndex(x=>x.id===u.id);if(k>=0)V.cli[k]=r.data;ok.upd++}}
    /* 3) lotes (datos de venta y cliente) */
    const lid=new Map();
    for(const o of P.lot){st('Guardando lotes '+(ok.lot+1)+' de '+P.lot.length+'…');const c=o.doc?cliDoc(o.doc):null;
      if(o.doc&&!c){E.push({h:'Lotes',f:0,m:o.p.nombre+' · lote '+o.dl.l+': su cliente no se guardó.'});continue}
      const base={...o.d};if(c&&!(o.ex&&o.ex.cliente_id)){base.cliente_id=c.id;base.estado=Number(base.pagado_previo||0)>=Number(base.precio)?'Vendido':'Separado'}
      const r=o.ex?await sb.from('vb_lotes').update(base).eq('id',o.ex.id).select().single()
        :await sb.from('vb_lotes').insert({proyecto_id:o.p.id,lote_key:o.key,zona_tipo:o.dl.z?(o.dl.t||'Manzana'):null,manzana:o.dl.z||null,numero:String(o.dl.l),estado:'Disponible',...base}).select().single();
      if(r.error){E.push({h:'Lotes',f:0,m:o.p.nombre+' · lote '+o.dl.l+': '+(r.error.message||'no se pudo guardar')});continue}
      const k=V.lot.findIndex(x=>x.id===r.data.id);if(k>=0)V.lot[k]=r.data;else V.lot.push(r.data);lid.set(o.k,r.data.id);ok.lot++}
    const lotId=k=>{if(lid.has(k))return lid.get(k);const [pid,key]=k.split('#');const l=V.lot.find(x=>x.proyecto_id===pid&&x.lote_key===key);return l?l.id:null};
    /* 4) cronogramas */
    const Q=P.cuo.map(q=>({lote_id:lotId(q.lk),nro:q.nro,fecha_venc:q.fecha_venc,monto:q.monto})).filter(q=>q.lote_id);
    /* cuotas en partes (columna «Partes por cuota» del lote): pagos 1 y 2 = cuota 1, 3 y 4 = cuota 2… */
    if(V.v21){const by=new Map();Q.forEach(q=>{if(!by.has(q.lote_id))by.set(q.lote_id,[]);by.get(q.lote_id).push(q)});
      by.forEach((L_,id)=>{const pc=pcOf(V.lot.find(x=>x.id===id));if(pc<2)return;L_.sort((a,b)=>a.nro-b.nro).forEach((q,i)=>{q.grupo=Math.floor(i/pc)+1;q.parte=i%pc+1})})}
    for(let i=0;i<Q.length;i+=500){st('Guardando cuotas '+Math.min(i+500,Q.length)+' de '+Q.length+'…');const r=await sb.from('vb_cuotas').insert(Q.slice(i,i+500));
      if(r.error)E.push({h:'Cuotas',f:0,m:'Un grupo de cuotas no se guardó: '+(r.error.message||'')});else ok.cuo+=Math.min(500,Q.length-i)}
    /* 5) comprobantes anteriores, en orden de fecha, por grupos */
    const B=P.bol.map(b=>{const c=cliDoc(b.doc),l=lotId(b.lk);return {b,x:c&&l?{...b.p,cliente:c.id,lote:l}:null}});
    B.filter(o=>!o.x).forEach(o=>E.push({h:'Boletas',f:o.b.f,m:'Su cliente o su lote no se guardó.'}));
    const G=B.filter(o=>o.x);
    for(let i=0;i<G.length;i+=150){st('Guardando comprobantes '+Math.min(i+150,G.length)+' de '+G.length+'…');const ch=G.slice(i,i+150);
      const r=await sb.rpc('vb_importar_comprobantes',{p:ch.map(o=>o.x)});
      if(r.error){ch.forEach(o=>E.push({h:'Boletas',f:o.b.f,m:r.error.message||'No se pudo guardar.'}));continue}
      (r.data||[]).forEach(x=>{if(x.error)E.push({h:'Boletas',f:ch[x.i].b.f,m:x.error});else ok.bol++})}
  }catch(e){E.push({h:'Carga',f:0,m:'Se detuvo por un error de conexión. Vuelve a subir el mismo Excel: lo ya cargado no se duplica.'})}
  await loadAll();
  V.masR={E};const rows=E.slice(0,300).map(e=>`<tr><td>${esc(e.h)}</td><td class="n">${e.f||''}</td><td class="wrap">${esc(e.m)}</td></tr>`).join('');
  openModal('Carga masiva terminada',`<div class="full" style="grid-column:1/-1"><div class="vb-imp-k"><div><span class="small">Clientes nuevos</span><b>${ok.cli}</b></div><div><span class="small">Clientes completados</span><b>${ok.upd}</b></div><div><span class="small">Lotes</span><b>${ok.lot}</b>${ok.add?`<span class="small">${ok.add} agregados a la lista</span>`:''}</div><div><span class="small">Cuotas</span><b>${ok.cuo}</b></div><div><span class="small">Comprobantes</span><b>${ok.bol}</b></div><div class="${E.length?'bad':''}"><span class="small">Avisos y errores</span><b>${E.length}</b></div></div>
   ${E.length?`<div class="scroll vb-imp" style="max-height:40vh"><table data-nofit="1"><thead><tr><th>Hoja</th><th class="n">Fila</th><th>Motivo</th></tr></thead><tbody>${rows}</tbody></table></div>`:''}
   <p class="hint">Los clientes con datos faltantes y los lotes sin modalidad, monto de cuota o tipo de cambio quedan con etiqueta roja para completarlos.</p></div>`,
   `${E.length?'<button type="button" class="btn" data-act="v-mas-err">Descargar errores</button>':''}<button type="button" class="btn primary" data-act="close">Listo</button>`);
  render();
}

/* ---------- eventos (solo los de este módulo: data-act "v-…", formularios "v…") ---------- */
document.addEventListener('click',ev=>{
  const b=ev.target.closest('[data-act^="v-"]');if(!b)return;
  const a=b.dataset.act,id=b.dataset.id;
  if(a==='v-tab'){V.tab=id;render()}
  else if(a==='v-new-cli')openCli();
  else if(a==='v-edit-cli')openCli(id);
  else if(a==='v-ver-cli')verCli(id);
  else if(a==='v-cq-clear'){V.cq='';render()}
  else if(a==='v-ftab')fichaTab(id);
  else if(a==='v-cronpop')openCronPop(id);
  else if(a==='v-hist')openHist(b.dataset.k,id);
  else if(a==='v-cf-clear'){V.fq='';V.cpro='';V.csit='';V.page=1;render()}
  else if(a==='v-go-cob'){closePop();const c_=cliBy(id);V.cq=c_?c_.num_doc:'';V.cpid='';V.tab='cobranza';C.closeModal();C.setRoute('ventas')}

  else if(a==='v-page'){V.page=Number(id)||1;render()}
  else if(a==='v-exp-cli')expCli();
  else if(a==='v-imp')pickFile();
  else if(a==='v-imp-go')impGo(b);
  else if(a==='v-mas')pickMasivo();
  else if(a==='v-exe')openExe(id);
  else if(a==='v-qmover')openMover(id);else if(a==='v-fijar')fijarTodas(b);
  else if(a==='v-qcerrar')openCerrar(id);else if(a==='v-qreabrir')openCerrar(id,true);
  else if(a==='v-exe-ok')resolverExe(id,true,b);
  else if(a==='v-exe-no')resolverExe(id,false,b);
  else if(a==='v-mas-go')masGo(b);
  else if(a==='v-mas-err')masErr();
  else if(a==='v-pend'){const p=V.pend[Number(id)];if(p)openCli(null,{...p,_pend:Number(id)})}
  else if(a==='v-pend-del'){V.pend.splice(Number(id),1);lsSet('vb_imp_pend',V.pend);render()}
  else if(a==='v-del-cli'){b.outerHTML=`<span class="hint" style="align-self:center">¿Eliminar de forma definitiva?</span> <button type="button" class="btn danger" data-act="v-del-yes" data-id="${id}">Sí, eliminar</button>`}
  else if(a==='v-del-yes')delCli(id);
  else if(a==='v-unlink')unlinkLot(id,b);
  else if(a==='v-go-proy')C.setRoute('proyectos','proyectos');
  else if(a==='v-go-lyc'){C.closeModal();C.setRoute('clientes')}
  else if(a==='v-cfg-proy')openProy(id);
  else if(a==='v-sel-proy'){V.pid=id;V.fest='';render();setTimeout(()=>{const h=[...document.querySelectorAll('#main .card h2')].pop();if(h)h.scrollIntoView({behavior:'smooth',block:'start'})},0)}
  else if(a==='v-edit-lot')openLot(id);
  else if(a==='v-lot-bulk')openBulk(id);
  else if(a==='v-exp-lot')expLot();
  else if(a==='v-emp')openEmp();
  else if(a==='v-emit'){V.draft=null;openEmit()}
  else if(a==='v-ve-newcli'){V.draft=emitDraft();openCli(null,{_back:'ve'})}
  else if(a==='v-ve-back')openEmit(V.draft);
  else if(a==='v-ve-go')doEmit(b);
  else if(a==='v-pv-edit')pvToggle();
  else if(a==='v-ant-back')antBack();
  else if(a==='v-ant-go')doAnt(b);
  else if(a==='v-dep-add'){const L=depVals();if(L.length<DEP_MAX-1){L.push({});depSet(L);const k=L.length+1,e=$('#ve-m'+k);if(e)e.focus()}}
  else if(a==='v-dep-del'){const L=depVals();L.splice(Number(id)-2,1);depSet(L)}
  else if(a==='v-ver-bol'){const vp=$('#vpop'),q=vp&&vp.dataset.q,bk=vp&&vp.dataset.back||'';closePop();verBol(id);
    /* abierta desde «Ver más» de una cuota: botón para volver a esa lista */
    const h=q&&$('#mf header');if(h)h.insertAdjacentHTML('afterbegin',backBtn('v-back-q',q,` data-bk="${esc(bk)}"`))}
  else if(a==='v-back-q'){closeModal();openLinks(id,b.dataset.bk||'')}
  else if(a==='v-links')openLinks(id);
  else if(a==='v-link-add')linkAdd(id);
  else if(a==='v-link-del')linkDel(id);
  else if(a==='v-cexp'){cobLotes().forEach(x=>V.copen.add(x.l.id));render()}
  else if(a==='v-ccol'){V.copen.clear();render()}
  else if(a==='v-pdf')pdfBoleta(id,b);
  else if(a==='v-ticket')pdfTicket(id,b);
  else if(a==='v-cron'){closePop();openCron(id)}
  else if(a==='v-cron-del'){b.outerHTML=`<span class="hint" style="align-self:center">¿Quitar todas las cuotas?</span> <button type="button" class="btn danger" data-act="v-cron-del2" data-id="${id}">Sí, quitar</button>`}
  else if(a==='v-cron-del2')delCron(id);
  else if(a==='v-exp-cob')expCob();
  else if(a==='v-exp-reg')expReg();
  else if(a==='v-mail')mailBol(id,b);
  else if(a==='v-xml')getXml(id,b.dataset.k);
  else if(a==='v-retry')retry(id,b);
  else if(a==='v-sunat-now')sunatNow(b);
  else if(a==='v-anular')openAnular(id);
  else if(a==='v-edit-ant'){closeModal();openEditAnt(id)}
  else if(a==='v-ant')openAnt();
  else if(a==='v-modlot')openModLot(id);
  else if(a==='v-pop-close')closePop();
  else if(a==='v-bpage'){V.bpage=Number(id)||1;render()}
  else if(a==='v-bf-clear'){V.bf={};V.bpage=1;render()}
});
document.addEventListener('submit',ev=>{
  if(ev.target.id==='vpf'){ev.preventDefault();saveModLot();return}
  const f=ev.target;if(f.id!=='mf'||!/^v/.test(f.dataset.kind||''))return;ev.preventDefault();
  const k=f.dataset.kind;if(k==='vc')saveCli();else if(k==='vp')saveProy();else if(k==='vl')saveLot();else if(k==='vb')saveBulk();else if(k==='vx')saveEmp();else if(k==='ve')emitCheck();else if(k==='va')saveAnular();else if(k==='vq')saveCron();else if(k==='vr')saveAnt();else if(k==='vy')saveExe();else if(k==='vk')saveCerrar();else if(k==='vmv')saveMover();else if(k==='vz')saveEditAnt();
});
document.addEventListener('input',ev=>{
  const t=ev.target,k=t.dataset&&t.dataset.actIn;
  if(t.id&&t.id.startsWith('pv-det-')){pvCuoChk(t);return}
  if(k==='vfq'){V.fq=t.value;V.page=1;render();return}
  if(k==='vcq'){V.cq=t.value;render();return}
  if(k==='vbf'&&t.type!=='date'&&t.tagName!=='SELECT'){V.bf[t.dataset.k]=t.value.trim();V.bpage=1;render();return}
  if(t.id==='vm-n'||t.id==='vm-mc'){modLotSync();const e=$('#e-'+t.id);if(e)e.textContent='';return}
  const f=t.closest&&t.closest('#mf');if(!f||!/^v/.test(f.dataset.kind||''))return;
  if(t.id==='v-doc'){t.value=t.value.replace(/\D/g,'');cliSync()}
  if(t.id==='vy-dias')t.value=t.value.replace(/\D/g,'');
  if(t.id==='v-tel'||t.id==='v-cdni'||t.id==='v-rdni'||t.id==='vx-ruc'||t.id==='vx-tel')t.value=t.value.replace(/\D/g,'');
  if(t.id==='ve-monto')t.dataset.auto='0';
  if(t.id==='vp-serie'){const v=U(t.value),m=v.length===4?(v==='B001'?'B001 es la serie de Defontana. Usa otra (ejemplo B002).':serieOcupada(v,f.dataset.id)):'';const e=$('#e-vp-serie');if(e)e.textContent=m;return}
  if(t.id==='ve-pdoc'||t.id==='vr-pdoc')t.value=t.value.replace(/\D/g,'');
  if(f.dataset.kind==='ve')emitSync(t.id==='ve-cliq'?'ve-cliq':t.id==='ve-monto'?'ve-monto':'');
  if(f.dataset.kind==='vq')cronPrev();
  if(f.dataset.kind==='vr'&&(t.id==='vr-cliq'||t.id==='vr-monto'||t.id==='vr-pdoc'))antSync(t.id);
  if(f.dataset.kind==='ve'&&t.id==='ve-pdoc')payerSync('ve');
  const e=$('#e-'+t.id);if(e&&e.textContent)e.textContent='';
});
document.addEventListener('change',ev=>{
  const t=ev.target,k=t.dataset&&t.dataset.actIn;
  if(k==='vfact'){V.fact=t.value;V.page=1;render();return}
  if(k==='vcpro'){V.cpro=t.value;V.page=1;render();return}
  if(k==='vcsit'){V.csit=t.value;V.page=1;render();return}
  if(t.id==='vm-mod'){modLotSync();const e=$('#e-vm-mod');if(e)e.textContent='';return}
  if(k==='vbf'){V.bf[t.dataset.k]=t.value.trim();V.bpage=1;render();return}
  if(k==='vrd'||k==='vrh'){const v=t.value;if(v&&v<=hoy()){if(k==='vrd')V.rd=v;else V.rh=v}render();return}
  if(k==='vrpid'){V.rpid=t.value;render();return}
  if(k==='vcv'){V.cv=t.value;render();return}
  if(k==='vcpid'){V.cpid=t.value;render();return}
  if(k==='vpid'){V.pid=t.value;V.fest='';render();return}
  if(k==='vfest'){V.fest=t.value;render();return}
  const f=t.closest&&t.closest('#mf');if(!f||!/^v/.test(f.dataset.kind||''))return;
  if(t.id==='vl-est'||t.id==='vl-mon'){lotSync();if(t.id==='vl-mon'){const e=$('#e-vl-mon');if(e)e.textContent=''}return}
  if(t.id==='vx-empsel'){const d=$('#vx-det');if(d)d.innerHTML=empDet();return}
  if(f.dataset.kind==='vq')cronPrev();
  if(f.dataset.kind==='ve')emitSync(t.id==='ve-proy'||t.id==='ve-cli'||t.id==='ve-lot'||t.id==='ve-tipo'?t.id:'');
  if(f.dataset.kind==='vr')antSync(t.id);
  if(f.dataset.kind==='vz')editAntSync();
  if(f.dataset.kind==='vmv')moverSync();
  if(t.id==='ve-otro')payerSync('ve');
  if(t.id==='v-dep'||t.id==='v-prov')cliCascade(t.id);
  if(t.id==='v-cony')cliSync();
  if(t.id==='v-proy'){const s_=$('#v-lote');s_.innerHTML=cliLotOpts(t.value);s_.disabled=!t.value}
  if(t.id==='vp-serie')return; /* su aviso se mantiene al salir del campo */
  const e=$('#e-'+t.id);if(e&&e.textContent)e.textContent='';
});

/* {documento: nombre} de los clientes activos, para que otros apartados (Kardex, Banco) completen el nombre */
function clientes(){const o={};V.cli.forEach(c=>{if(c.activo)o[c.num_doc]=c.nombres});return o}
/* ---------- enlaces con Proyectos (escrituras), Banco y Kardex ---------- */
const saldoLote=l=>Math.max(0,Number(l.precio||0)-abonado(l.id));
const kParse=k=>{const a=String(k||'').split('|');return a.length===3?{t:a[0],z:a[1],l:a[2]}:{t:'',z:'',l:a[a.length-1]}};
const escSet=()=>{const s=new Set();(S.escrituras||[]).forEach(e=>parseLotes(e.lotes).forEach(x=>s.add(e.proyectoId+'#'+lkey(zonaTipo(e),e.mz,x))));return s};
const tieneEsc=l=>escSet().has(l.proyecto_id+'#'+l.lote_key);
/* lotes cobrados al 100 % sin escritura y lotes con escritura que aún deben */
function escPend(){
  const o={sin:[],saldo:[]};if(!V.ready)return o;const ks=escSet();
  V.lot.forEach(l=>{if(!l.cliente_id||lotPrueba(l)||!(Number(l.precio)>0))return;
    const s=saldoLote(l),has=ks.has(l.proyecto_id+'#'+l.lote_key),c=cliBy(l.cliente_id)||{};
    const r={id:l.id,pid:l.proyecto_id,cod:projCod(l.proyecto_id),lote:loteTxt(l),cli:c.nombres||'',doc:c.num_doc||'',precio:Number(l.precio),saldo:s};
    if(s<=0.005&&!has)o.sin.push(r);else if(s>0.005&&has)o.saldo.push(r)});
  const srt=(a,b)=>cmpTxt(a.cod,b.cod)||cmpTxt(a.lote,b.lote);o.sin.sort(srt);o.saldo.sort(srt);return o;
}
/* datos para abrir una escritura ya llenada desde el lote */
function escPre(lid){
  const l=V.lot.find(x=>x.id===lid);if(!l)return null;const c=cliBy(l.cliente_id)||{},k=kParse(l.lote_key);
  return {proyectoId:l.proyecto_id,mzTipo:k.z?k.t:'',mz:k.z,lotes:k.l,importe:Number(l.precio)||'',obs:c.nombres?'Cliente: '+c.nombres+(c.num_doc?' ('+c.tipo_doc+' '+c.num_doc+')':''):''};
}
/* precio y cliente de un lote (clave t|z|l), para la escritura */
function loteInfo(pid,key){
  const l=V.lot.find(x=>x.proyecto_id===pid&&x.lote_key===key);if(!l)return null;const c=cliBy(l.cliente_id)||{};
  return {precio:aSoles(l,Number(l.precio)||0)??(Number(l.precio)||0),saldo:aSoles(l,saldoLote(l))??saldoLote(l),moneda:lotMon(l),cli:c.nombres||'',doc:c.num_doc||''};
}
/* avance de cobro por proyecto (sin proyectos de prueba) */
function cobroProy(){
  if(!V.ready)return [];const m=new Map();
  V.lot.forEach(l=>{if(!l.cliente_id||lotPrueba(l)||!(Number(l.precio)>0))return;
    const pr0=Number(l.precio),pg0=Math.min(pr0,abonado(l.id)),pr=aSoles(l,pr0),pg=aSoles(l,pg0);
    if(!m.has(l.proyecto_id))m.set(l.proyecto_id,{pid:l.proyecto_id,nombre:projName(l.proyecto_id),n:0,precio:0,cobrado:0,venc:0,usd:0,sinTc:0});
    const o=m.get(l.proyecto_id);if(lotMon(l)==='USD')o.usd++;if(pr==null){o.sinTc++;return}o.n++;o.precio+=pr;o.cobrado+=pg;
    if(V.cuo.some(q=>q.lote_id===l.id&&cuotaEst(q)==='Vencida'))o.venc++});
  return [...m.values()].map(o=>({...o,saldo:Math.max(0,o.precio-o.cobrado)})).sort((a,b)=>cmpTxt(a.nombre,b.nombre));
}
/* abonos de boletas contra ingresos del Banco, por número de operación */
const nOp=v=>String(v||'').toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/^0+/,'');
function conciliar(movs){
  if(!V.ready)return null;
  const ing=(movs||[]).filter(m=>m.dir==='I'),bank=new Map();
  ing.forEach(m=>{const k=nOp(m.nroOp);if(k){if(!bank.has(k))bank.set(k,[]);bank.get(k).push(m)}});
  const f0=ing.reduce((a,m)=>m.fecha&&(!a||m.fecha<a)?m.fecha:a,'');
  const ab=new Map();
  V.abo.forEach(a=>{const k=nOp(a.nro_operacion);if(!k)return;const l=V.lot.find(x=>x.id===a.lote_id);if(l&&lotPrueba(l))return;
    if(!ab.has(k)){const c=cliBy(a.cliente_id)||{};ab.set(k,{op:a.nro_operacion,fecha:a.fecha_abono,monto:0,cli:c.nombres||'',lote:l?projCod(l.proyecto_id)+' · '+loteTxt(l):''})}
    ab.get(k).monto+=Number(a.monto)||0});
  const ok=[],dif=[],sinDep=[],used=new Set();
  ab.forEach((o,k)=>{const ms=bank.get(k);
    if(ms){used.add(k);o.banco=ms.reduce((s,m)=>s+(num(m.monto)||0),0);o.fb=ms[0].fecha;(Math.abs(o.banco-o.monto)>0.005?dif:ok).push(o)}
    else if(o.monto>0&&(!f0||!o.fecha||o.fecha>=f0))sinDep.push(o)});
  const docs=new Set(V.cli.map(c=>c.num_doc)),pids=new Set(V.lot.filter(l=>l.cliente_id&&!lotPrueba(l)).map(l=>l.proyecto_id));
  const sinBol=ing.filter(m=>{const k=nOp(m.nroOp);return !(k&&used.has(k))&&(docs.has(String(m.tercDoc||'').trim())||pids.has(m.proyectoId))})
    .map(m=>({op:m.nroOp||'',fecha:m.fecha,monto:num(m.monto)||0,cli:m.tercNombre||'',proy:m.proyectoId?projName(m.proyectoId):''}));
  const byF=(a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''));
  return {ok:ok.sort(byF),dif:dif.sort(byF),sinDep:sinDep.sort(byF),sinBol:sinBol.sort(byF)};
}
/* lotes de un cliente (por DNI o RUC) con el formato del Kardex, p. ej. B-4 */
const kdxLote=l=>(l.manzana?String(l.zona_tipo&&l.zona_tipo!=='Manzana'?l.zona_tipo+' '+l.manzana:l.manzana).toUpperCase()+'-':'')+l.numero;
function cliLotes(doc){
  const c=cliDoc(doc);if(!c)return [];
  return V.lot.filter(l=>l.cliente_id===c.id&&!lotPrueba(l)).map(l=>({pid:l.proyecto_id,lote:kdxLote(l),nombre:c.nombres}));
}
/* dueño de un lote escrito como en el Kardex (B-4) */
function loteDueno(pid,txt){
  const t=String(txt||'').trim().toUpperCase();if(!pid||!t)return null;
  const l=V.lot.find(x=>x.proyecto_id===pid&&x.cliente_id&&kdxLote(x).toUpperCase()===t);if(!l)return null;
  const c=cliBy(l.cliente_id);return c?{doc:c.num_doc,nombre:c.nombres}:null;
}
/* regalos del Kardex entregados al cliente */
function regalosDe(c){
  const K=S.k;if(!K||!Array.isArray(K.mov))return [];
  return K.mov.filter(m=>m.tipo==='SALIDA'&&String(m.docCliente||'').trim()===c.num_doc).sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||'')))
    .map(m=>{const p=(K.cat||[]).find(x=>String(x.codigo).toUpperCase()===String(m.codigo).toUpperCase());return {fecha:m.fecha,prod:p?p.descripcion:m.codigo,q:num(m.cantidad)||0,lote:m.lote||'',proy:m.proyectoId?projCod(m.proyectoId):(m.proyecto||'')}});
}
if(window.EMP)window.EMP.onChange=empSync;
window.VB={view,tab,count,start,clientes,clientesView,cliCount,escPend,escPre,loteInfo,cobroProy,conciliar,cliLotes,loteDueno};
render();
})();
