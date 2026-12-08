/* MSFactory UI — sidebar navigation renderer. */

/* Persist the flat Main sidebar order independently from business data. */
const FACTORY_SIDEBAR_ORDER_KEY="ms-factory-sidebar-order-v2";
function factorySidebarOrder(){
 const ids=T.map(item=>item[0]);
 let saved=null;
 try{saved=JSON.parse(localStorage.getItem(FACTORY_SIDEBAR_ORDER_KEY)||"null");}catch(e){}
 if(!Array.isArray(saved))return ids;
 const valid=saved.filter(id=>ids.includes(id));
 return [...valid,...ids.filter(id=>!valid.includes(id))];
}
function factorySetSidebarOrder(order){
 const ids=T.map(item=>item[0]);
 const valid=Array.isArray(order)?order.filter(id=>ids.includes(id)):[];
 const merged=[...new Set([...valid,...ids.filter(id=>!valid.includes(id))])];
 try{localStorage.setItem(FACTORY_SIDEBAR_ORDER_KEY,JSON.stringify(merged));return true;}catch(e){return false;}
}
window.factorySidebarOrder=factorySidebarOrder;
window.factorySetSidebarOrder=factorySetSidebarOrder;

function factoryRenderSidebar(){
 document.title=S.name;
 cachePublicFactoryBranding();
 syncBrandIcons();
 const topBrand=$g("#top-brand");
 if(topBrand)topBrand.setAttribute("aria-label",LANGEN?"Company identity":"هوية الشركة");
 const topBrandLogo=$g("#top-brand-logo");
 if(topBrandLogo){topBrandLogo.src=brandLogo();topBrandLogo.alt=LANGEN?"Company logo":"شعار الشركة";}
 const topBrandName=$g("#top-brand-name");
 if(topBrandName)topBrandName.textContent=S.name||"MS Factory";
 const topBrandSubtitle=$g("#top-brand-subtitle");
 if(topBrandSubtitle)topBrandSubtitle.textContent=LANGEN?"Factory management":"نظام إدارة المصنع";
 const cp=cloudProfile();
 if(cp&&!cp.is_admin){$g("#who").innerHTML='<option value="0">حساب الموظف</option>';$g("#who").disabled=true;}
 else{$g("#who").disabled=false;$g("#who").innerHTML=`<option value="0">الأدمن / Admin</option>`+U(S.emp,e=>`<option value="${e.id}" ${who==e.id?"selected":""}>${e.name}</option>`);}
 const permitted=allowed().slice();
 const permittedIds=new Set(permitted.map(item=>item[0]));
 // Keep the combined entry only when its invoice/receipt screen is itself permitted;
 // otherwise retain the separately permitted return/payment entry.
 const items=permitted.filter(item=>!(item[0]==="sret"&&permittedIds.has("sale"))&&!(item[0]==="pret"&&permittedIds.has("pur"))&&!(item[0]==="py"&&permittedIds.has("rc"))).map(item=>item[0]==="rc"?[item[0],item[1],LANGEN?"Receipts & payments":"المقبوضات والمدفوعات"]:item);
 const order=window.factorySidebarOrder?.()||T.map(t=>t[0]);
 const orderIndex=new Map(order.map((id,index)=>[id,index]));
 items.sort((left,right)=>(orderIndex.get(left[0])??9999)-(orderIndex.get(right[0])??9999));
 // The highlight follows the open screen. SB_LAST only exists to keep the menu
 // pinned while a drill-down tab (which has no sidebar entry) is open, so it must
 // never win over a screen that is actually open: doing that marked one entry in
 // the sidebar and a different screen in the tab strip.
 const openSid=CUR&&CUR.kind=="screen"?CUR.sid:null;
 const sidebarSid=({sret:"sale",pret:"pur",py:"rc"})[openSid]||openSid;
 if(sidebarSid&&items.some(t=>t[0]===sidebarSid)){SB_LAST=sidebarSid;try{localStorage.setItem("factory-sidebar-last",SB_LAST)}catch(e){}}
 const cs=sidebarSid&&items.some(t=>t[0]===sidebarSid)?sidebarSid:(items.some(t=>t[0]===SB_LAST)?SB_LAST:tab);
 const renderLink=t=>{const iconColor=t[1].match(/--icon-color:([^;"]+)/)?.[1]||"var(--chart-5)";return `<a href="#" data-nav-id="${t[0]}" class="${t[0]==cs?"on":""}" style="--nav-icon-color:${iconColor}" ${t[0]==cs?'aria-current="page"':""}
  onclick="handleNavClick(event, '${t[0]}')"
  ondblclick="event.preventDefault(); go('${t[0]}',0,true);"
  onauxclick="if(event.button==1){event.preventDefault(); go('${t[0]}',0,true);}"
  onmousedown="if(event.button==1) event.preventDefault()"
><span class="nav-icon-tile" aria-hidden="true">${t[1]}</span><span class="nav-label">${t[2]}</span></a>`;};
 // Rebuilding the menu throws away the scroll position, which snapped the list
 // back to the top every time an icon was chosen. Keep the offset and only
 // bring the active link into view when it is actually out of sight.
 const prevScroll=$g("#sb .sb-nav-scroll")?.scrollTop||0;
 $g("#sb").innerHTML=`<span class="br"><img src="${brandLogo()}" alt="">${S.name}</span><div class="sb-caption">${LANGEN?"MAIN MENU":"القائمة الرئيسية"}</div><div class="sb-nav-scroll">`+U(items,renderLink)+`</div><div class="sb-footer"><button type="button" class="sb-logout" onclick="signOutNow()" aria-label="${LANGEN?"Sign out":"خروج"}" title="${LANGEN?"Sign out":"خروج"}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></svg><span>${LANGEN?"Sign out":"خروج"}</span></button></div>`;
 const scroller=$g("#sb .sb-nav-scroll");
 if(scroller){
  scroller.scrollTop=prevScroll;
  const active=scroller.querySelector("a.on");
  if(active){
   // offsetTop is measured against the offset parent, which is not the
   // scroller, so measure the real gap with rects instead.
   const gap=active.getBoundingClientRect().top-scroller.getBoundingClientRect().top;
   if(gap<0) scroller.scrollTop+=gap;
   else if(gap+active.offsetHeight>scroller.clientHeight) scroller.scrollTop+=gap+active.offsetHeight-scroller.clientHeight;
  }
 }
}
