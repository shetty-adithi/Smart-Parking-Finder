// assets/js/auto-contrast.js
(function(){
  'use strict';

  // compute luminance from rgb values (0..255)
  function luminance(r,g,b){
    // relative luminance formula (sRGB)
    const srgb = [r,g,b].map(v => {
      v = v/255;
      return (v <= 0.03928) ? v/12.92 : Math.pow((v+0.055)/1.055, 2.4);
    });
    return 0.2126*srgb[0] + 0.7152*srgb[1] + 0.0722*srgb[2];
  }

  // parse 'rgb(a)?(r,g,b,..)' format into components
  function parseRGB(css){
    if(!css) return null;
    // handle hex
    css = css.trim();
    if(css[0] === '#'){
      // hex shorthand (#fff) or full (#rrggbb)
      let hex = css.slice(1);
      if(hex.length === 3) hex = hex.split('').map(ch => ch+ch).join('');
      if(hex.length !== 6) return null;
      const r = parseInt(hex.slice(0,2),16);
      const g = parseInt(hex.slice(2,4),16);
      const b = parseInt(hex.slice(4,6),16);
      return [r,g,b];
    }
    const m = css.match(/rgba?\(([^)]+)\)/i);
    if(!m) return null;
    const parts = m[1].split(',').map(p => parseFloat(p.trim()));
    return parts.length >= 3 ? [parts[0], parts[1], parts[2]] : null;
  }

  function pickContrastClass(el){
    // walk up until a non-transparent background is found
    let cur = el;
    let bg = null;
    while(cur && cur !== document.documentElement){
      const cs = getComputedStyle(cur);
      const b = cs.backgroundColor;
      if(b && b !== 'transparent' && b !== 'rgba(0, 0, 0, 0)'){
        bg = b;
        break;
      }
      cur = cur.parentElement;
    }
    if(!bg){
      // fallback to body background
      bg = getComputedStyle(document.body).backgroundColor;
    }
    const rgb = parseRGB(bg);
    if(!rgb) return null;
    const L = luminance(rgb[0], rgb[1], rgb[2]); // 0..1
    // threshold: if luminance < 0.5 => background is dark -> use light text
    return (L < 0.5) ? 'text-light' : 'text-dark';
  }

  function applyToElement(el){
    if(!el) return;
    // skip if user already set .text-light or .text-dark
    if(el.classList.contains('text-light') || el.classList.contains('text-dark')) return;
    const cls = pickContrastClass(el);
    if(cls){
      el.classList.add(cls);
      // ensure placeholders get the right style
      if(cls === 'text-light'){
        el.classList.remove('placeholder-dark');
        el.classList.add('placeholder-light');
      } else {
        el.classList.remove('placeholder-light');
        el.classList.add('placeholder-dark');
      }
    }
  }

  function scanAndApply(root=document){
    // find everything marked auto-contrast
    const list = (root.querySelectorAll ? root.querySelectorAll('.auto-contrast') : []);
    list.forEach(el => applyToElement(el));
  }

  // initial run on DOMContentLoaded
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', () => scanAndApply(document));
  } else {
    scanAndApply(document);
  }

  // observe for dynamically inserted nodes
  const observer = new MutationObserver(muts => {
    muts.forEach(m => {
      (m.addedNodes || []).forEach(node => {
        if(node.nodeType === 1){
          if(node.classList && node.classList.contains('auto-contrast')){
            applyToElement(node);
          }
          // scan descendants
          scanAndApply(node);
        }
      });
    });
  });
  observer.observe(document.documentElement || document.body, { childList: true, subtree: true });

  // also expose a manual function if you need to call it
  window.AutoContrast = { reapply: scanAndApply };

})();
