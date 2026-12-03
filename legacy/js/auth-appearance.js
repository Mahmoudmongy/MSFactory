/* Apply the same saved appearance before auth pages paint. */
(function(){
  const root=document.documentElement;
  const accents={blue:"#1877f2",green:"#15803d",purple:"#7c3aed",teal:"#0e7490",orange:"#c2410c",rose:"#be123c",white:"#1565c0"};
  try{
    const pref=JSON.parse(localStorage.getItem("mgr6pref")||"{}")||{};
    const theme=pref.theme==="light"||pref.theme==="dark"?pref.theme:"";
    if(theme)root.setAttribute("data-theme",theme);else root.removeAttribute("data-theme");
    const choices=[...Object.keys(accents),"custom"];
    const accent=choices.includes(pref.accent)?pref.accent:"blue";
    const color=accent==="custom"&&/^#[0-9a-f]{6}$/i.test(String(pref.customAccent||""))?String(pref.customAccent).toLowerCase():accent==="custom"?"#1565c0":accents[accent];
    root.setAttribute("data-accent",accent);
    root.style.setProperty("--accent",color);
    root.style.setProperty("--pr-fill",color);
    root.style.setProperty("--brand",color);
    root.style.setProperty("--brand-ink",color);
    root.style.setProperty("--brand-soft","color-mix(in srgb,"+color+" 11%,var(--card))");
    root.style.setProperty("--pr2","color-mix(in srgb,"+color+" 12%,var(--card))");
    root.style.setProperty("--on-pr","#ffffff");
    if(accent==="custom"){
      const rgb=color.slice(1).match(/.{2}/g).map(v=>parseInt(v,16));
      const luminance=(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])/255;
      root.style.setProperty("--brand-ink",luminance>.62?"color-mix(in srgb,"+color+" 55%,#000)":color);
      root.style.setProperty("--brand-dark","color-mix(in srgb,"+color+" 78%,#000)");
      root.style.setProperty("--pr",color);
      root.style.setProperty("--info",color);
      root.style.setProperty("--info-bg","color-mix(in srgb,"+color+" 12%,var(--card))");
      root.style.setProperty("--info-bd","color-mix(in srgb,"+color+" 32%,var(--bd))");
      root.style.setProperty("--on-pr",luminance>.62?"#14202b":"#ffffff");
    }
    if(pref.lang==="en"){root.lang="en";root.dir="ltr";}
    else{root.lang="ar";root.dir="rtl";}
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute("content",color);
  }catch(error){
    root.removeAttribute("data-theme");
    root.setAttribute("data-accent","blue");
  }
})();
