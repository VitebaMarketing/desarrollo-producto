/* Diseño nuevo · comportamiento (solo se carga con el interruptor «Diseño nuevo»).
   No modifica el código de la app: decora lo que la app pinta y escucha sus cambios. */
(function(){
"use strict";
const SVG=(p)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
/* Lucide (ISC). Contorno redondeado, grosor 2. */
const I={
  plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
  trash:'<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/>',
  lock:'<circle cx="12" cy="16" r="1"/><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/>',
  calendar:'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M16 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 18h.01"/>',
  scale:'<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  check:'<rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  chevron:'<path d="m9 18 6-6-6-6"/>'};
const root=document.documentElement;
for(const [k,p] of Object.entries(I))root.style.setProperty("--i-"+k,'url("data:image/svg+xml,'+encodeURIComponent(SVG(p))+'")');

const ATTN_ICONS=["lock","calendar","scale","check"];
function decorar(){
  if(root.dataset.ui!=="nuevo")return;
  /* «Requieren tu atención»: iconos y énfasis en los indicadores con acción pendiente */
  document.querySelectorAll("#attn .attn-i").forEach((b,i)=>{
    const ico=b.querySelector(".attn-ico");
    if(ico&&!ico.dataset.vdp&&ATTN_ICONS[i]){ico.innerHTML=SVG(I[ATTN_ICONS[i]]);ico.dataset.vdp="1";}
    const n=parseInt((b.querySelector("b")||{}).textContent,10);
    b.classList.toggle("vdp-act",n>0);
  });
  /* Tarjetas: estado «Pendiente de decisión» con icono y texto explícito */
  document.querySelectorAll("#lanes .card .chip").forEach(c=>{
    if(c.dataset.vdp)return;
    if(c.textContent.trim()==="Pendiente de decisión"){c.classList.add("vdp-dec");c.insertAdjacentHTML("afterbegin",SVG(I.scale));
      const card=c.closest(".card");if(card)card.classList.add("vdp-card-dec");}
    c.dataset.vdp="1";
  });
}
/* La app vuelve a pintar el tablero cada vez que cambian los datos: se decora tras cada cambio */
let raf=0;
const obs=new MutationObserver(()=>{if(raf)return;raf=requestAnimationFrame(()=>{raf=0;decorar();});});
function vigilar(){const m=document.querySelector("main")||document.body;obs.observe(m,{childList:true,subtree:true});decorar();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",vigilar);else vigilar();
new MutationObserver(()=>{decorar();pastilla(true);entrada();}).observe(root,{attributes:true,attributeFilter:["data-ui"]});

/* Navegación: pastilla que se desliza hasta la pestaña activa */
function pastilla(sinAnim){
  const nav=document.querySelector("nav.tabs");if(!nav)return;
  let p=nav.querySelector(".vdp-pill");
  if(!p){p=document.createElement("span");p.className="vdp-pill";p.setAttribute("aria-hidden","true");nav.prepend(p);sinAnim=true;}
  const a=nav.querySelector('a[aria-current="page"]');if(!a){p.style.opacity="0";return;}
  if(sinAnim)p.classList.add("sin-anim");
  p.style.width=a.offsetWidth+"px";p.style.height=a.offsetHeight+"px";p.style.transform="translate("+a.offsetLeft+"px,"+a.offsetTop+"px)";p.style.opacity="1";
  if(sinAnim){void p.offsetWidth;p.classList.remove("sin-anim");}
  nav.classList.add("vdp-pill-on");
}
const navObs=new MutationObserver(()=>pastilla());
function vigilarNav(){const nav=document.querySelector("nav.tabs");if(!nav)return setTimeout(vigilarNav,200);
  navObs.observe(nav,{attributes:true,subtree:true,attributeFilter:["aria-current"],childList:true});pastilla(true);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>pastilla(true));}
vigilarNav();
let rz=0;addEventListener("resize",()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>pastilla(true));});

/* Entrada escalonada de tarjetas y filas al cambiar de sección */
let tEntrada=0;
function entrada(){if(root.dataset.ui!=="nuevo"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const m=document.querySelector("main");if(!m)return;
  requestAnimationFrame(()=>{
    m.querySelectorAll("[data-view]:not([hidden]) :is(#lanes .card,.box,.tbl tr.row,.grid>*)").forEach((el,i)=>el.style.setProperty("--vdp-i",Math.min(i,14)));
    m.classList.remove("vdp-entra");void m.offsetWidth;m.classList.add("vdp-entra");
    clearTimeout(tEntrada);tEntrada=setTimeout(()=>m.classList.remove("vdp-entra"),900);});
}
addEventListener("hashchange",entrada);
setTimeout(entrada,60);

/* Cabecera: sombra más marcada al hacer scroll */
let sc=false;addEventListener("scroll",()=>{const v=scrollY>8;if(v!==sc){sc=v;root.classList.toggle("vdp-scrolled",v);}},{passive:true});

/* «1 decisión» lleva al proyecto que necesita la decisión y lo resalta */
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("#attn .attn-i");if(!b)return;
  const items=[...document.querySelectorAll("#attn .attn-i")];if(items.indexOf(b)!==2)return;
  if((location.hash||"#pipeline")!=="#pipeline")return;
  const cards=[...document.querySelectorAll("#lanes .card.vdp-card-dec")];if(!cards.length)return;
  e.preventDefault();e.stopPropagation();
  const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
  cards[0].scrollIntoView({behavior:reduce?"auto":"smooth",block:"center",inline:"center"});
  cards[0].focus({preventScroll:true});
  cards.forEach(c=>{c.classList.remove("vdp-pulse");void c.offsetWidth;c.classList.add("vdp-pulse");setTimeout(()=>c.classList.remove("vdp-pulse"),1800);});
},true);
})();
