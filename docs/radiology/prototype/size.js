/* Desktop or mobile view, on any screen. The page is not reloaded, so nothing half-typed is lost.
   Width rules in the page's own CSS are answered for the chosen width instead of the window's.
   Mobile on a wide window: a 390px column. Desktop on a phone or tablet, either way up: 1024px wide, made smaller to fit. Pinch to zoom in.
   Loaded in <head>, after the styles. SZ.w() is the width the page is laid out for; use it instead of innerWidth. */
(()=>{const H=document.documentElement,KEY="rad-size",WIDE=901,MW=390,DW=1024;
let pick=null;try{pick=localStorage.getItem(KEY)}catch{}
/* the screen's own width: innerWidth, unless the page has stretched it or a pinch has changed it */
const vw=()=>{const c=H.clientWidth,d=innerWidth-c;return!c||d>=0&&d<=24?innerWidth:c};
const real=()=>vw()<WIDE?"mobile":"desktop",mode=()=>pick||real(),sim=()=>mode()===real()?0:mode()==="mobile"?MW:DW;
let on=0,Z=1,paper=false;const was=new WeakMap;
const IC={desktop:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',mobile:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'},NM={desktop:"Desktop",mobile:"Mobile"};
const ic=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const btns=t=>["desktop","mobile"].map(k=>`<button type="button" data-sz="${k}" aria-pressed="${mode()===k}" aria-label="${NM[k]} view" title="${NM[k]} view">${ic(k)}${t?`<span>${NM[k]}</span>`:""}</button>`).join("");
const html=t=>`<span class="sz-sg" role="group" aria-label="Screen view" data-sz-slot${t?"=text":""}>${btns(t)}</span>`;
function media(rs,w){for(const r of rs){if(r.media&&r.cssRules){if(!was.has(r))was.set(r,r.media.mediaText);const o=was.get(r),n=!w?o:o.replace(/\((min|max)-width:\s*([\d.]+)px\)/g,(m,a,v)=>(a==="min"?w>=+v:w<=+v)?"(min-width:0px)":"(max-width:0px)").replace(/\(pointer:\s*coarse\)/g,m=>w<WIDE?"(min-width:0px)":m);if(r.media.mediaText!==n)r.media.mediaText=n}if(r.cssRules)media(r.cssRules,w)}}
function sheets(){for(const s of document.styleSheets){let rs;try{rs=s.cssRules}catch{continue}media(rs,on)}}
function pill(){let p=document.getElementById("sz-pill");if(!on)return p?.remove();if(!p){p=document.createElement("button");p.id="sz-pill";p.type="button";H.append(p)}const k=real();p.dataset.sz=k;p.setAttribute("aria-label",NM[k]+" view");p.title=NM[k]+" view";p.innerHTML=ic(k)+`<span>${NM[k]} view</span>`}
function apply(){on=paper?0:sim();const z=on===DW?vw()/DW:1;H.classList.toggle("sz-m",on===MW);H.classList.toggle("sz-d",on===DW);
 H.classList.toggle("sz-big",z>=.7);const S=H.style;Z=z;if(on){S.setProperty("--szz",z);S.setProperty("--vw",on/100+"px");S.setProperty("--vh",`calc(1vh / ${z})`);S.setProperty("--dvh",`calc(1dvh / ${z})`)}else for(const v of["--vw","--vh","--dvh","--szz"])S.removeProperty(v);
 sheets();pill();for(const s of document.querySelectorAll("[data-sz-slot]"))s.innerHTML=btns(s.dataset.szSlot==="text")}
const tell=()=>{dispatchEvent(new Event("sz"));dispatchEvent(new Event("resize"))};
function set(k){pick=k===real()?null:k;try{pick?localStorage.setItem(KEY,pick):localStorage.removeItem(KEY)}catch{}apply();tell()}
const st=document.createElement("style");st.textContent=`.sz-sg{display:inline-flex;flex:none;gap:2px;padding:2px;border-radius:9px;background:var(--ink-100,var(--sk));box-shadow:inset 0 0 0 1px var(--line,var(--ln))}
.dk .sz-sg button,.dk-dlg .sz-sg button,.sz-sg button{appearance:none;border:0;background:none;color:var(--fg-2,var(--f2));border-radius:7px;height:32px;min-height:32px;min-width:36px;padding:0 9px;display:inline-flex;gap:6px;align-items:center;justify-content:center;font:500 13px var(--sans);cursor:pointer;position:relative}.sz-sg button::after{content:"";position:absolute;inset:-6px 0}
.dk .sz-sg button[aria-pressed=true],.dk-dlg .sz-sg button[aria-pressed=true],.sz-sg button[aria-pressed=true]{background:var(--surface,var(--sf));color:var(--fg);box-shadow:0 0 0 1px var(--line,var(--ln))}
.sz-sg svg,#sz-pill svg{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}.sz-sg button:focus-visible,#sz-pill:focus-visible{outline:2px solid var(--teal,var(--ac));outline-offset:2px}
.sz-sg[data-sz-slot=text] button{min-height:40px;padding:0 14px}
#sz-pill{position:fixed;z-index:70;top:12px;right:12px;display:inline-flex;gap:8px;align-items:center;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--line-strong,var(--ls));background:var(--surface,var(--sf));color:var(--fg);font:500 13px var(--sans);cursor:pointer;box-shadow:0 2px 8px #0c1d3226}
html.sz-m{background:var(--ink-100,var(--sk));overflow-y:auto}html.sz-m body{width:390px;margin:0 auto;min-height:100dvh;box-shadow:0 0 0 1px var(--line,var(--ln))}
html.sz-m body>.dock{left:50%;right:auto;width:390px;transform:translateX(-50%)}html.sz-m .toast{right:calc(50% - 179px)}html.sz-m :is(.skip,.dk-skip){left:calc(50% - 183px)}html.sz-m .pmini{left:calc(50% - 179px);right:calc(50% - 179px)}
html.sz-d{-webkit-text-size-adjust:100%;text-size-adjust:100%}html.sz-d body{zoom:var(--szz);width:1024px;overflow-x:clip}html.sz-d #sz-pill{top:auto;right:auto;bottom:calc(8px + env(safe-area-inset-bottom,0px));left:8px;width:44px;padding:0;justify-content:center}html.sz-d #sz-pill span{display:none}html.sz-d.sz-big #sz-pill{display:none}
@media print{#sz-pill{display:none}}`;document.head.append(st);
document.addEventListener("click",e=>{const b=e.target.closest?.("[data-sz]");if(!b)return;const k=b.dataset.sz,g=!!b.closest(".sz-sg");e.stopPropagation();if(k===mode())return;set(k);const f=g&&b.closest("dialog")?.querySelector(`.sz-sg [data-sz="${k}"]`)||document.getElementById("sz-pill")||document.querySelector(`.sz-sg [data-sz="${k}"]`);f?.focus({preventScroll:true})},true);
let rq=0,rz=0;new MutationObserver(l=>{if(on&&l.some(m=>[...m.addedNodes].some(n=>/^(STYLE|LINK)$/.test(n.nodeName))))rq||=requestAnimationFrame(()=>{rq=0;sheets()})}).observe(H,{childList:true,subtree:true});
addEventListener("resize",e=>{if(!e.isTrusted||window.visualViewport?.scale>1.01)return;cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{const o=on;if(o||sim())apply();if(o!==on)tell()})});
addEventListener("beforeprint",()=>{if(on){paper=true;apply()}});addEventListener("afterprint",()=>{if(paper){paper=false;apply()}});
window.SZ={w:()=>on||vw(),z:()=>Z,html,
 /* where the pointer is inside an element, in the page's own pixels. Older browsers give the element's place without the zoom */
 at(e,el){const r=el.getBoundingClientRect();if(Z===1)return[e.clientX-r.left,e.clientY-r.top];const b=document.body.getBoundingClientRect().width,f=Math.abs(b-DW)<Math.abs(b-DW*Z)?Z:1;return[(e.clientX-r.left*f)/Z,(e.clientY-r.top*f)/Z]}};apply();document.addEventListener("DOMContentLoaded",apply)})();
