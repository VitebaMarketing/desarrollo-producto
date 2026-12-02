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
const ICO={
  flecha:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></svg>',
  llave:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></svg>'};
const CSS=`#vdp-login{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:24px;
  font-family:"DM Sans",Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:#232323;overflow:hidden;
  background:radial-gradient(900px 600px at 12% 18%,rgba(207,230,250,.9),transparent 60%),radial-gradient(800px 600px at 88% 80%,rgba(217,240,107,.55),transparent 60%),
  radial-gradient(700px 500px at 80% 10%,rgba(154,169,144,.55),transparent 60%),#EFEDE9}
#vdp-login::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0.2 0 0 0 0 0.18 0 0 0 0 0.15 0 0 0 .06 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")}
#vdp-login .blob{position:absolute;border-radius:50%;filter:blur(40px);opacity:.55;pointer-events:none;animation:vdp-flota 18s ease-in-out infinite alternate}
#vdp-login .b1{width:420px;height:420px;background:#CFE6FA;left:-80px;top:-60px}
#vdp-login .b2{width:360px;height:360px;background:#D9F06B;right:-60px;bottom:-80px;animation-duration:22s}
#vdp-login .b3{width:300px;height:300px;background:#B9C6AE;right:18%;top:-90px;animation-duration:26s}
@keyframes vdp-flota{to{transform:translate(40px,30px) scale(1.08)}}
#vdp-login .vdp-card{display:block;text-align:left;position:relative;width:100%;max-width:440px;box-sizing:border-box;padding:40px 44px 36px;min-height:338px;overflow:hidden;
  background:rgba(255,255,255,.66);-webkit-backdrop-filter:blur(24px) saturate(1.4);backdrop-filter:blur(24px) saturate(1.4);
  border:1px solid rgba(255,255,255,.85);border-radius:20px;
  box-shadow:0 1px 0 rgba(255,255,255,.9) inset,0 1px 2px rgba(35,35,35,.04),0 4px 8px rgba(35,35,35,.04),0 16px 32px rgba(35,35,35,.06),0 32px 64px rgba(35,35,35,.06)}
#vdp-login .vdp-card::after{content:"";position:absolute;inset:0;pointer-events:none;border-radius:inherit;background:linear-gradient(160deg,rgba(255,255,255,.55),rgba(255,255,255,0) 40%)}
#vdp-login .prog{position:absolute;left:0;right:0;top:0;height:3px;overflow:hidden;opacity:0;transition:opacity .2s}
#vdp-login .prog.on{opacity:1}
#vdp-login .prog i{position:absolute;top:0;width:6px;height:3px;border-radius:2px;background:#232323;animation:vdp-pts 1.6s infinite cubic-bezier(.4,.0,.2,1)}
#vdp-login .prog i:nth-child(2){animation-delay:.12s}#vdp-login .prog i:nth-child(3){animation-delay:.24s}#vdp-login .prog i:nth-child(4){animation-delay:.36s}
@keyframes vdp-pts{0%{left:-6%}45%{left:45%}55%{left:55%}100%{left:106%}}
#vdp-login img.vdp-logo{height:18px!important;width:78px!important;max-width:none!important;display:block;margin:0 0 22px;object-fit:contain;position:relative;z-index:1}
#vdp-login .paso{display:block;border:0;padding:0;margin:0;position:relative;z-index:1;transition:transform .32s cubic-bezier(.2,.7,.3,1),opacity .25s}
#vdp-login .paso[hidden]{display:none}
#vdp-login .paso.entra{animation:vdp-entra .32s cubic-bezier(.2,.7,.3,1)}
#vdp-login .paso.vuelve{animation:vdp-vuelve .32s cubic-bezier(.2,.7,.3,1)}
@keyframes vdp-entra{from{opacity:0;transform:translateX(40px)}}
@keyframes vdp-vuelve{from{opacity:0;transform:translateX(-40px)}}
#vdp-login h1{font-size:24px;font-weight:600;margin:0 0 16px;letter-spacing:-.02em}
#vdp-login .quien{display:inline-flex;align-items:center;gap:8px;margin:0 0 14px;font-size:14.5px;background:none;border:0;padding:4px 6px 4px 0;color:#232323;cursor:pointer;border-radius:8px}
#vdp-login .quien svg{width:16px;height:16px}
#vdp-login .quien:hover{background:rgba(35,35,35,.05)}
#vdp-login input{width:100%;box-sizing:border-box;font:inherit;font-size:15.5px;padding:8px 2px;border:0;border-bottom:1px solid #8C877D;border-radius:0;background:transparent;color:#232323;outline:none;transition:border-color .15s}
#vdp-login input:focus{border-bottom:2px solid #232323;padding-bottom:7px}
#vdp-login input.mal{border-bottom-color:#993853}
#vdp-login .err{color:#993853;font-size:13px;min-height:18px;margin:8px 0 0}
#vdp-login .ayuda{font-size:13px;margin:14px 0 0;color:#5E5A52}
#vdp-login .ayuda button{background:none;border:0;padding:0;font:inherit;color:#3F4C39;text-decoration:underline;text-underline-offset:2px;cursor:pointer}
#vdp-login .acciones{display:flex;justify-content:flex-end;gap:8px;margin-top:26px}
#vdp-login .acciones button{min-width:108px;font:inherit;font-size:14.5px;font-weight:600;padding:9px 18px;border-radius:10px;cursor:pointer;transition:background .15s,transform .1s}
#vdp-login .prim{border:1px solid #232323;background:#232323;color:#fff}
#vdp-login .prim:hover{background:#3a3a3a}
#vdp-login .sec{border:1px solid rgba(35,35,35,.14);background:rgba(255,255,255,.7);color:#232323}
#vdp-login .sec:hover{background:#fff}
#vdp-login .acciones button:active{transform:scale(.97)}
#vdp-login button:focus-visible,#vdp-login .opciones:focus-visible{outline:2px solid #232323;outline-offset:2px}
#vdp-login button:disabled{opacity:.6;cursor:wait}
#vdp-login .chk{display:flex;align-items:center;gap:8px;font-size:13.5px;margin-top:14px;color:#5E5A52}
#vdp-login .chk input{width:16px;height:16px;accent-color:#232323;border:0;padding:0}
#vdp-login .opciones{position:relative;width:100%;max-width:440px;box-sizing:border-box;display:flex;align-items:center;gap:14px;padding:14px 44px;font:inherit;font-size:14.5px;color:#232323;text-align:left;cursor:pointer;
  background:rgba(255,255,255,.55);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.8);border-radius:16px;
  box-shadow:0 1px 2px rgba(35,35,35,.04),0 8px 20px rgba(35,35,35,.05);transition:background .15s}
#vdp-login .opciones:hover{background:rgba(255,255,255,.75)}
#vdp-login .opciones svg{width:20px;height:20px;flex:none}
#vdp-login .opc-txt{display:none;font-size:13px;color:#5E5A52;max-width:440px;text-align:center}
#vdp-login .opc-txt.on{display:block}
#vdp-login .pie{position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:12px;color:#5E5A52}
#vdp-bar{position:fixed;right:12px;bottom:12px;z-index:2147482000;background:rgba(35,35,35,.88);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#F4F2EE;font:12.5px "DM Sans",Inter,system-ui,sans-serif;border-radius:999px;padding:7px 14px;display:flex;gap:12px;align-items:center;box-shadow:0 2px 10px rgba(0,0,0,.2)}
#vdp-bar button{background:none;border:0;color:#E2EF8F;font:inherit;font-weight:600;cursor:pointer;padding:0}
#vdp-ui{display:inline-flex;align-items:center;gap:8px;font:600 13px Inter,system-ui,sans-serif;color:var(--ink,#272727);background:none;border:0;padding:0 6px;cursor:pointer;white-space:nowrap}
#vdp-ui .sw{position:relative;width:36px;height:20px;border-radius:999px;background:#DAD4C8;transition:background .25s ease;flex:none}
#vdp-ui .sw::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:999px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.25);transition:transform .32s cubic-bezier(.34,1.56,.64,1),width .2s ease}
#vdp-ui:active .sw::after{width:20px}
#vdp-ui[aria-checked="true"] .sw{background:#272727}
#vdp-ui[aria-checked="true"] .sw::after{transform:translateX(16px)}
#vdp-ui[aria-checked="true"]:active .sw::after{transform:translateX(12px)}
#vdp-rober{position:fixed;z-index:2147483000;pointer-events:none;background:rgba(35,35,35,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#F4F2EE;
  font:500 13.5px "DM Sans",Inter,system-ui,sans-serif;padding:9px 14px;border-radius:12px;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,.12),0 12px 28px rgba(0,0,0,.2);
  transform-origin:var(--ox,90%) 0;opacity:0;transform:translateY(-6px) scale(.6);transition:opacity .22s ease,transform .45s cubic-bezier(.34,1.56,.64,1)}
#vdp-rober::before{content:"";position:absolute;top:-5px;left:var(--ox,90%);width:10px;height:10px;margin-left:-5px;background:inherit;transform:rotate(45deg);border-radius:2px}
#vdp-rober.on{opacity:1;transform:none}
#vdp-rober.off{opacity:0;transform:translateY(-4px) scale(.92);transition:opacity .25s ease,transform .25s ease}
#vdp-rober .e{display:inline-block;margin-left:4px;animation:vdp-ola 1s ease-in-out .3s 2;transform-origin:70% 70%}
@keyframes vdp-ola{0%,100%{transform:rotate(0)}25%{transform:rotate(18deg)}50%{transform:rotate(-10deg)}75%{transform:rotate(12deg)}}
@media (prefers-reduced-motion:reduce){#vdp-rober,#vdp-ui .sw,#vdp-ui .sw::after{transition:opacity .15s!important}#vdp-rober .e{animation:none}}
#vdp-ui:focus-visible{outline:2px solid #5C6854;outline-offset:2px;border-radius:8px}
@media (prefers-reduced-motion:reduce){#vdp-login *{animation:none!important;transition:none!important}}
@media (max-width:520px){#vdp-login .vdp-card{padding:32px 26px}#vdp-login .opciones{padding:14px 26px}}`;
function guardarSesion(email,pass,mantener){const v=JSON.stringify({email,pass});
  try{localStorage.removeItem(LS_AUTH);sessionStorage.removeItem(LS_AUTH);(mantener?localStorage:sessionStorage).setItem(LS_AUTH,v);}catch(e){}}
function pantalla(){
  if(!document.getElementById("vdp-fuente")){const f=document.createElement("link");f.id="vdp-fuente";f.rel="stylesheet";f.href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap";document.head.appendChild(f);}
  const st=document.createElement("style");st.id="vdp-login-css";st.textContent=CSS;document.head.appendChild(st);
  const logo=(document.querySelector(".brand .logo")||{}).src||"";
  const w=document.createElement("div");w.id="vdp-login";
  w.innerHTML=`<span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span>
  <form class="vdp-card" novalidate autocomplete="on">
    <div class="prog" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    ${logo?`<img class="vdp-logo" alt="Viteba" src="${logo}">`:""}
    <section class="paso" data-p="1">
      <h1>Iniciar sesión</h1>
      <label class="sr" for="vdp-email" style="position:absolute;left:-9999px">Correo electrónico</label>
      <input id="vdp-email" type="email" autocomplete="username" placeholder="Correo electrónico de Viteba" required>
      <div class="err" role="alert"></div>
      <p class="ayuda">¿No puedes acceder? <button type="button" data-ayuda>Pide acceso</button></p>
      <div class="acciones"><button type="submit" class="prim">Siguiente</button></div>
    </section>
    <section class="paso" data-p="2" hidden>
      <button type="button" class="quien" data-atras aria-label="Volver y cambiar de correo">${ICO.flecha}<span data-quien></span></button>
      <h1>Escribir contraseña</h1>
      <label class="sr" for="vdp-pass" style="position:absolute;left:-9999px">Contraseña</label>
      <input id="vdp-pass" type="password" autocomplete="current-password" placeholder="Contraseña" required>
      <div class="err" role="alert"></div>
      <p class="ayuda"><button type="button" data-ayuda>¿Olvidaste tu contraseña?</button></p>
      <div class="acciones"><button type="submit" class="prim">Iniciar sesión</button></div>
    </section>
    <section class="paso" data-p="3" hidden>
      <button type="button" class="quien" tabindex="-1"><span data-quien></span></button>
      <h1>¿Mantener la sesión iniciada?</h1>
      <p style="margin:0;font-size:14.5px;line-height:1.5">Así no tendrás que volver a iniciar sesión en este navegador.</p>
      <label class="chk"><input type="checkbox" id="vdp-nomas"> No volver a mostrar</label>
      <div class="acciones"><button type="button" class="sec" data-mantener="0">No</button><button type="button" class="prim" data-mantener="1">Sí</button></div>
    </section>
  </form>
  <button type="button" class="opciones" data-opciones aria-expanded="false">${ICO.llave}<span>Opciones de inicio de sesión</span></button>
  <p class="opc-txt" id="vdp-opc">Accede con tu correo @viteba.com y la contraseña del equipo. Para pedir acceso, escribe a Ana Heredia (aheredia@viteba.com).</p>
  <div class="pie">Viteba · Desarrollo de Producto · Versión de demostración</div>`;
  document.body.appendChild(w);
  const f=w.querySelector("form"),pasos=[...w.querySelectorAll(".paso")],prog=w.querySelector(".prog");
  const em=w.querySelector("#vdp-email"),pw=w.querySelector("#vdp-pass");
  let paso=1,email="",pass="";
  const ir=(n,atras)=>{pasos.forEach(p=>{const on=+p.dataset.p===n;p.hidden=!on;p.classList.remove("entra","vuelve");if(on)p.classList.add(atras?"vuelve":"entra");});paso=n;
    w.querySelectorAll("[data-quien]").forEach(s=>s.textContent=email);const fo=pasos[n-1].querySelector("input:not([type=checkbox]),button.prim");if(fo)setTimeout(()=>fo.focus(),30);};
  const error=(t,inp)=>{const e=pasos[paso-1].querySelector(".err");if(e)e.textContent=t||"";if(inp)inp.classList.toggle("mal",!!t);};
  const cargando=on=>{prog.classList.toggle("on",on);f.querySelectorAll("button").forEach(b=>b.disabled=on);};
  em.focus();
  w.querySelectorAll("[data-ayuda]").forEach(b=>b.onclick=()=>{const o=w.querySelector("#vdp-opc");o.classList.add("on");w.querySelector("[data-opciones]").setAttribute("aria-expanded","true");});
  w.querySelector("[data-opciones]").onclick=e=>{const o=w.querySelector("#vdp-opc"),on=!o.classList.contains("on");o.classList.toggle("on",on);e.currentTarget.setAttribute("aria-expanded",on?"true":"false");};
  w.querySelector("[data-atras]").onclick=()=>{error("",pw);pw.value="";ir(1,true);};
  f.addEventListener("submit",async ev=>{ev.preventDefault();
    if(paso===1){const v=em.value.trim().toLowerCase();
      if(!v.endsWith(DOMINIO)||v.length<=DOMINIO.length){error("Escribe tu correo de Viteba (nombre@viteba.com).",em);em.focus();return;}
      error("",em);email=v;cargando(true);await new Promise(r=>setTimeout(r,450));cargando(false);ir(2);return;}
    if(paso===2){pass=pw.value;if(!pass){error("Escribe tu contraseña.",pw);pw.focus();return;}
      cargando(true);
      try{await decrypt(pass);error("",pw);cargando(false);ir(3);}
      catch(e){cargando(false);error(e&&e.message==="datos"?"No se pudieron cargar los datos. Recarga la página.":"La contraseña no es correcta. Inténtalo de nuevo.",pw);pw.select();}}});
  w.querySelectorAll("[data-mantener]").forEach(b=>b.onclick=async()=>{const mantener=b.dataset.mantener==="1";cargando(true);
    try{await entrar(email,pass);guardarSesion(email,pass,mantener);w.style.transition="opacity .3s";w.style.opacity="0";setTimeout(()=>{w.remove();st.remove();},320);barra();interruptor();}
    catch(e){cargando(false);ir(2,true);error("No se pudo entrar. Inténtalo de nuevo.",pw);}});
}
function barra(){const b=document.createElement("div");b.id="vdp-bar";b.innerHTML=`<span>Demo · ${usuario}</span><button type="button">Cerrar sesión</button>`;
  b.querySelector("button").onclick=()=>{try{localStorage.removeItem(LS_AUTH);sessionStorage.removeItem(LS_AUTH);}catch(e){}location.reload();};document.body.appendChild(b);
  if(!document.getElementById("vdp-ui-css")){const s=document.createElement("style");s.id="vdp-ui-css";s.textContent=CSS.slice(CSS.indexOf("#vdp-bar"));document.head.appendChild(s);}}
/* ---------- interruptor de diseño: versión actual / nueva ----------
   Con el interruptor activado se añade data-ui="nuevo" a <html> y se carga nuevo.css.
   El código de la app no cambia: el diseño nuevo va entero en nuevo.css. */
const LS_UI="vdp_ui";
const VER="20261202e";
let cssNuevo=null;
function cargarNuevo(){if(cssNuevo)return cssNuevo;
  cssNuevo=new Promise(res=>{const l=document.createElement("link");l.id="vdp-nuevo-css";l.rel="stylesheet";l.href="nuevo.css?v="+VER;l.onload=l.onerror=()=>res();document.head.appendChild(l);setTimeout(res,1500);});
  const j=document.createElement("script");j.id="vdp-nuevo-js";j.src="nuevo.js?v="+VER;document.head.appendChild(j);return cssNuevo;}
function aplicarUI(on){document.documentElement.dataset.ui=on?"nuevo":"actual";
  if(on)cargarNuevo();
  const t=document.getElementById("vdp-ui");if(t){t.setAttribute("aria-checked",on?"true":"false");t.querySelector(".lb").textContent=on?"Diseño nuevo":"Diseño actual";}}
/* Mensajito que sale del interruptor al activar el diseño nuevo */
function rober(t){let m=document.getElementById("vdp-rober");if(m)m.remove();
  m=document.createElement("div");m.id="vdp-rober";m.setAttribute("role","status");m.innerHTML='Rober ha pasado por aquí, jeje <span class="e">👋</span>';
  document.body.appendChild(m);
  const r=t.querySelector(".sw").getBoundingClientRect(),w=m.offsetWidth,cx=r.left+r.width/2;
  const left=Math.max(8,Math.min(window.innerWidth-w-8,cx-w+28));
  m.style.left=left+"px";m.style.top=(r.bottom+10)+"px";m.style.setProperty("--ox",(cx-left)+"px");
  requestAnimationFrame(()=>requestAnimationFrame(()=>m.classList.add("on")));
  setTimeout(()=>{m.classList.add("off");setTimeout(()=>m.remove(),300);},3200);}
function interruptor(){if(document.getElementById("vdp-ui"))return;
  const on=(()=>{try{return localStorage.getItem(LS_UI)==="nuevo";}catch(e){return false;}})();
  const t=document.createElement("button");t.type="button";t.id="vdp-ui";t.setAttribute("role","switch");t.title="Cambiar entre el diseño actual y el nuevo";
  t.innerHTML='<span class="lb"></span><span class="sw" aria-hidden="true"></span>';
  t.onclick=()=>{const v=t.getAttribute("aria-checked")!=="true";try{localStorage.setItem(LS_UI,v?"nuevo":"actual");}catch(e){}
    if(!v){location.reload();return;}
    const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
    cargarNuevo().then(()=>{
      if(document.startViewTransition&&!reduce)document.startViewTransition(()=>aplicarUI(true)).finished.then(()=>rober(t),()=>rober(t));
      else{aplicarUI(true);rober(t);}});};
  const dest=document.querySelector(".hdr-actions");if(dest)dest.prepend(t);else{t.style.cssText="position:fixed;top:12px;right:12px;z-index:2147482000";document.body.appendChild(t);}
  aplicarUI(on);}
async function inicio(){
  let a=null;try{a=JSON.parse(sessionStorage.getItem(LS_AUTH)||localStorage.getItem(LS_AUTH)||"null");}catch(e){}
  if(a&&a.email&&a.pass){try{await entrar(a.email,a.pass);barra();interruptor();return;}catch(e){try{localStorage.removeItem(LS_AUTH);sessionStorage.removeItem(LS_AUTH);}catch(x){}}}
  pantalla();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",inicio);else inicio();

/* ---------- icono de la web ---------- */
[["icon","assets/icono-32.png","32x32"],["apple-touch-icon","assets/icono-180.png","180x180"]].forEach(([r,h,sz])=>{const l=document.createElement("link");l.rel=r;l.href=h;l.sizes=sz;document.head.appendChild(l);});

/* ---------- entorno de Claude ---------- */
const APIS={db,assets,downloads,user};
window.claude={async use(name){await ready;return APIS[name]||null;}};
})();
