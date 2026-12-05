const footer=document.createElement('footer');
footer.style.cssText='position:fixed;left:20px;bottom:20px;z-index:3;pointer-events:none;color:#fff;font:12px/1.5 "Courier New",monospace;letter-spacing:.04em;text-shadow:0 0 5px #777';
footer.innerHTML='<div id="footer-credit" style="opacity:0;transition:opacity 1s ease">xuan &amp; Metaform Field LAB</div><div id="footer-title" style="opacity:0;transition:opacity .35s ease" aria-label="ASCII Responsive 01"></div>';
document.body.appendChild(footer);
const footerCredit=footer.querySelector('#footer-credit'),footerTitle=footer.querySelector('#footer-title');
const footerStart=performance.now(),footerTarget='ASCII Responsive 01',footerGlyphs='01#%/\\<>_+*';
let footerLastStep=-1;
function animateFooter(now){
 const elapsed=now-footerStart;
 if(elapsed>=3000)footerCredit.style.opacity='1';
 if(elapsed>=4000){
  footerTitle.style.opacity='1';
  const step=Math.min(footerTarget.length,Math.floor((elapsed-4000)/65));
  if(step!==footerLastStep||step<footerTarget.length){
   footerLastStep=step;
   footerTitle.textContent=step===footerTarget.length?footerTarget:Array.from(footerTarget,(ch,i)=>ch===' '?' ':i<step?ch:footerGlyphs[Math.floor(Math.random()*footerGlyphs.length)]).join('');
  }
 }
 if(elapsed<4000+footerTarget.length*65)requestAnimationFrame(animateFooter);
}
requestAnimationFrame(animateFooter);
