/* Viteba · Desarrollo de Producto — versión web (demo)
   Sustituye el entorno de Claude (claude.use) para que el código de la app funcione igual fuera de claude.ai.
   - Acceso: pantalla de login (correo @viteba.com + contraseña). La contraseña descifra los datos.
   - Datos: copia cifrada (data.enc) de la app de Claude. Los cambios se guardan solo en este navegador.
   - Adjuntos: los documentos subidos en la app de Claude no están en la demo. */
(function(){
"use strict";
const LS_AUTH="vdp_auth",LS_CHG="vdp_cambios";
const DOMINIO="@viteba.com";
const te=new TextEncoder(),td=new TextDecoder();
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

/* ---------- descifrado ---------- */
let encP=null;
const getEnc=()=>encP||(encP=fetch("data.enc?v="+Date.now(),{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("datos");return r.json();}));
async function decrypt(pass){
  const e=await getEnc();
  const base=await crypto.subtle.importKey("raw",te.encode(pass),"PBKDF2",false,["deriveKey"]);
  const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt:b64(e.salt),iterations:e.iter,hash:"SHA-256"},base,{name:"AES-GCM",length:256},false,["decrypt"]);
  const pt=await crypto.subtle.decrypt({name:"AES-GCM",iv:b64(e.iv)},key,b64(e.ct));
  return JSON.parse(td.decode(pt));
}

/* ---------- base de datos en memoria + cambios locales ---------- */
const store={};            // col -> Map(id -> data)
const listeners={};        // col -> Set(cb)
const docListeners={};     // "col/id" -> Set(cb)
let cambios={};
try{cambios=JSON.parse(localStorage.getItem(LS_CHG)||"{}");}catch(e){cambios={};}
const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
const col=c=>store[c]||(store[c]=new Map());
function cargar(seed){
  const cs=seed.colecciones||seed;
  for(const [c,docs] of Object.entries(cs)){if(!docs||typeof docs!=="object")continue;const m=col(c);for(const [id,d] of Object.entries(docs))m.set(id,clone(d));}
  for(const [k,v] of Object.entries(cambios)){const i=k.indexOf("/");const c=k.slice(0,i),id=k.slice(i+1);if(v===null)col(c).delete(id);else col(c).set(id,v);}
}
function persist(c,id){cambios[c+"/"+id]=store[c]&&store[c].has(id)?store[c].get(id):null;
  try{localStorage.setItem(LS_CHG,JSON.stringify(cambios));}catch(e){console.warn("No se pudo guardar el cambio en este navegador",e);}}
const docSnap=(c,id)=>{const m=col(c);const ex=m.has(id);return {id,exists:ex,ref:docRef(c,id),data:()=>ex?clone(m.get(id)):undefined};};
const colSnap=(c,filter)=>{const docs=[...col(c).keys()].map(id=>docSnap(c,id)).filter(d=>!filter||filter(d.data()));
  return {docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f)};};
function notify(c,id){queueMicrotask(()=>{
  (listeners[c]||new Set()).forEach(cb=>{try{cb(colSnap(c));}catch(e){console.error(e);}});
  (docListeners[c+"/"+id]||new Set()).forEach(cb=>{try{cb(docSnap(c,id));}catch(e){console.error(e);}});});}
const newId=()=>{const a="abcdefghijklmnopqrstuvwxyz0123456789";let s="";for(let i=0;i<20;i++)s+=a[Math.floor(Math.random()*a.length)];return s;};
function setPath(o,path,v){const ps=path.split(".");let x=o;for(let i=0;i<ps.length-1;i++){if(typeof x[ps[i]]!=="object"||x[ps[i]]===null)x[ps[i]]={};x=x[ps[i]];}x[ps[ps.length-1]]=v;}
function docRef(c,id){return {id,path:c+"/"+id,
  async get(){return docSnap(c,id);},
  async set(data,opts){const m=col(c);const prev=opts&&opts.merge&&m.has(id)?m.get(id):{};m.set(id,Object.assign({},prev,clone(data)));persist(c,id);notify(c,id);},
  async update(patch){const m=col(c);if(!m.has(id)){const e=new Error("El registro no existe");e.code="invalid_argument";throw e;}
    const d=clone(m.get(id));for(const [k,v] of Object.entries(patch||{}))setPath(d,k,clone(v));m.set(id,d);persist(c,id);notify(c,id);},
  async delete(){col(c).delete(id);persist(c,id);notify(c,id);},
  onSnapshot(cb){const k=c+"/"+id;(docListeners[k]||(docListeners[k]=new Set())).add(cb);queueMicrotask(()=>cb(docSnap(c,id)));return ()=>docListeners[k].delete(cb);}};}
const OPS={"==":(a,b)=>a===b,"!=":(a,b)=>a!==b,"<":(a,b)=>a<b,"<=":(a,b)=>a<=b,">":(a,b)=>a>b,">=":(a,b)=>a>=b,
  "in":(a,b)=>(b||[]).includes(a),"not-in":(a,b)=>!(b||[]).includes(a),"array-contains":(a,b)=>Array.isArray(a)&&a.includes(b)};
function colRef(c,filters){filters=filters||[];
  const flt=d=>filters.every(([f,op,v])=>(OPS[op]||OPS["=="])((d||{})[f],v));
  return {id:c,path:c,
    doc(id){return docRef(c,id||newId());},
    async add(data){const id=newId();await docRef(c,id).set(data);return docRef(c,id);},
    where(f,op,v){return colRef(c,filters.concat([[f,op,v]]));},
    orderBy(){return this;},limit(){return this;},
    async get(){return colSnap(c,filters.length?flt:null);},
    onSnapshot(cb){const wrap=filters.length?(s=>cb(colSnap(c,flt))):cb;(listeners[c]||(listeners[c]=new Set())).add(wrap);queueMicrotask(()=>wrap(colSnap(c)));return ()=>listeners[c].delete(wrap);}};}
const db={collection:c=>colRef(c),doc:p=>{const i=p.indexOf("/");return docRef(p.slice(0,i),p.slice(i+1));}};

/* ---------- adjuntos ---------- */
const blobs=new Map();
const assets={async upload(file,opts){const id="demo-"+newId();blobs.set(id,new Blob([file],{type:(opts&&opts.type)||file.type}));return {id};}};
const noDisp=()=>alert("Este documento está guardado en la app interna de Claude y no se incluye en la versión web de demostración.");
const blobId=u=>{try{const p=new URL(u,location.href).pathname;const i=p.indexOf("/_blob/");return i<0?null:decodeURIComponent(p.slice(i+7));}catch(e){return null;}};
const _fetch=window.fetch.bind(window);
window.fetch=function(u,o){const id=typeof u==="string"?blobId(u):null;
  if(id!==null){return Promise.resolve(blobs.has(id)?new Response(blobs.get(id)):new Response("",{status:404}));}
  return _fetch(u,o);};
document.addEventListener("click",e=>{const a=e.target.closest&&e.target.closest("a[href]");if(!a)return;const id=blobId(a.getAttribute("href"));if(id===null)return;
  e.preventDefault();if(blobs.has(id))window.open(URL.createObjectURL(blobs.get(id)),"_blank");else noDisp();},true);

/* ---------- descargas ---------- */
const downloads={async save({filename,data,type}){const b=data instanceof Blob?data:new Blob([data],{type:type||"application/octet-stream"});
  const a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=filename||"descarga";document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1000);}};

/* ---------- usuario ---------- */
let usuario=null;
const user={async can(){return true;},get email(){return usuario;},get name(){return usuario;}};

/* ---------- login ---------- */
let listo;const ready=new Promise(r=>listo=r);
async function entrar(email,pass){const seed=await decrypt(pass);cargar(seed);usuario=email;listo();}
const CSS=`#vdp-login{position:fixed;inset:0;z-index:2147483000;background:#9AA990;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#272727}
#vdp-login .card{background:#F4F2EE;border-radius:16px;box-shadow:0 2px 6px rgba(39,39,39,.08),0 12px 40px rgba(39,39,39,.12);width:100%;max-width:400px;padding:36px 32px 28px;box-sizing:border-box}
#vdp-login img.vdp-logo{height:18px!important;width:78px!important;max-width:none!important;display:block;margin-bottom:28px;object-fit:contain}
#vdp-login h1{font-size:24px;font-weight:500;margin:0 0 4px;letter-spacing:-.01em}
#vdp-login p{margin:0 0 24px;color:#625E54;font-size:14px}
#vdp-login label{display:block;font-size:13px;font-weight:600;color:#625E54;margin:0 0 6px}
#vdp-login input{width:100%;box-sizing:border-box;font:inherit;font-size:15px;padding:11px 12px;border:1px solid #DAD4C8;border-radius:10px;background:#fff;color:#272727;margin-bottom:16px}
#vdp-login input:focus{outline:2px solid #5C6854;outline-offset:1px;border-color:#5C6854}
#vdp-login button{width:100%;font:inherit;font-size:15px;font-weight:600;padding:12px;border:0;border-radius:10px;background:#272727;color:#F4F2EE;cursor:pointer}
#vdp-login button:disabled{opacity:.6;cursor:wait}
#vdp-login .err{color:#993853;font-size:13px;min-height:18px;margin:10px 0 0}
#vdp-login .pie{margin-top:22px;font-size:12px;color:#625E54}
#vdp-bar{position:fixed;right:12px;bottom:12px;z-index:2147482000;background:#272727;color:#F4F2EE;font:12.5px Inter,system-ui,sans-serif;border-radius:999px;padding:7px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 2px 10px rgba(0,0,0,.2)}
#vdp-bar button{background:none;border:0;color:#E2EF8F;font:inherit;font-weight:600;cursor:pointer;padding:0}
#vdp-ui{display:inline-flex;align-items:center;gap:8px;font:600 13px Inter,system-ui,sans-serif;color:var(--ink,#272727);background:none;border:0;padding:0 6px;cursor:pointer;white-space:nowrap}
#vdp-ui .sw{position:relative;width:36px;height:20px;border-radius:999px;background:#DAD4C8;transition:background .15s;flex:none}
#vdp-ui .sw::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .15s}
#vdp-ui[aria-checked="true"] .sw{background:#272727}
#vdp-ui[aria-checked="true"] .sw::after{transform:translateX(16px)}
#vdp-ui:focus-visible{outline:2px solid #5C6854;outline-offset:2px;border-radius:8px}`;
function pantalla(){
  const st=document.createElement("style");st.textContent=CSS;document.head.appendChild(st);
  const logo=(document.querySelector(".brand .logo")||{}).src||"";
  const w=document.createElement("div");w.id="vdp-login";w.innerHTML=`<form class="card" novalidate>
    ${logo?`<img class="vdp-logo" alt="Viteba" src="${logo}">`:""}<h1>Desarrollo de Producto</h1><p>Accede con tu correo de Viteba.</p>
    <label for="vdp-email">Correo</label><input id="vdp-email" type="email" autocomplete="username" placeholder="nombre@viteba.com" required>
    <label for="vdp-pass">Contraseña</label><input id="vdp-pass" type="password" autocomplete="current-password" required>
    <button type="submit">Entrar</button><div class="err" role="alert"></div>
    <div class="pie">Versión de demostración. Los cambios que hagas se guardan solo en este navegador.</div></form>`;
  document.body.appendChild(w);
  const f=w.querySelector("form"),em=w.querySelector("#vdp-email"),pw=w.querySelector("#vdp-pass"),err=w.querySelector(".err"),btn=w.querySelector("button");
  em.focus();
  f.addEventListener("submit",async ev=>{ev.preventDefault();err.textContent="";
    const email=em.value.trim().toLowerCase(),pass=pw.value;
    if(!email.endsWith(DOMINIO)||email.length<=DOMINIO.length){err.textContent="Usa tu correo de Viteba (@viteba.com).";em.focus();return;}
    if(!pass){err.textContent="Escribe la contraseña.";pw.focus();return;}
    btn.disabled=true;btn.textContent="Entrando…";
    try{await entrar(email,pass);try{localStorage.setItem(LS_AUTH,JSON.stringify({email,pass}));}catch(e){}w.remove();barra();interruptor();}
    catch(e){err.textContent=e&&e.message==="datos"?"No se pudieron cargar los datos. Recarga la página.":"Correo o contraseña incorrectos.";btn.disabled=false;btn.textContent="Entrar";pw.select();}});
}
function barra(){const b=document.createElement("div");b.id="vdp-bar";b.innerHTML=`<span>Demo · ${usuario}</span><button type="button">Cerrar sesión</button>`;
  b.querySelector("button").onclick=()=>{try{localStorage.removeItem(LS_AUTH);}catch(e){}location.reload();};document.body.appendChild(b);}

/* ---------- interruptor de diseño: versión actual / nueva ----------
   Con el interruptor activado se añade data-ui="nuevo" a <html> y se carga nuevo.css.
   El código de la app no cambia: el diseño nuevo va entero en nuevo.css. */
const LS_UI="vdp_ui";
function aplicarUI(on){document.documentElement.toggleAttribute("data-ui-nuevo",on);document.documentElement.dataset.ui=on?"nuevo":"actual";
  let l=document.getElementById("vdp-nuevo-css");
  if(on&&!l){l=document.createElement("link");l.id="vdp-nuevo-css";l.rel="stylesheet";l.href="nuevo.css?v="+Date.now();document.head.appendChild(l);}
  if(!on&&l)l.remove();
  const t=document.getElementById("vdp-ui");if(t){t.setAttribute("aria-checked",on?"true":"false");t.querySelector(".lb").textContent=on?"Diseño nuevo":"Diseño actual";}}
function interruptor(){if(document.getElementById("vdp-ui"))return;
  const on=(()=>{try{return localStorage.getItem(LS_UI)==="nuevo";}catch(e){return false;}})();
  const t=document.createElement("button");t.type="button";t.id="vdp-ui";t.setAttribute("role","switch");t.title="Cambiar entre el diseño actual y el nuevo";
  t.innerHTML='<span class="lb"></span><span class="sw" aria-hidden="true"></span>';
  t.onclick=()=>{const v=t.getAttribute("aria-checked")!=="true";try{localStorage.setItem(LS_UI,v?"nuevo":"actual");}catch(e){}aplicarUI(v);};
  const dest=document.querySelector(".hdr-actions");if(dest)dest.prepend(t);else{t.style.cssText="position:fixed;top:12px;right:12px;z-index:2147482000";document.body.appendChild(t);}
  aplicarUI(on);}
async function inicio(){
  let a=null;try{a=JSON.parse(localStorage.getItem(LS_AUTH)||"null");}catch(e){}
  if(a&&a.email&&a.pass){try{await entrar(a.email,a.pass);barra();interruptor();return;}catch(e){try{localStorage.removeItem(LS_AUTH);}catch(x){}}}
  pantalla();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",inicio);else inicio();

/* ---------- entorno de Claude ---------- */
const APIS={db,assets,downloads,user};
window.claude={async use(name){await ready;return APIS[name]||null;}};
})();
