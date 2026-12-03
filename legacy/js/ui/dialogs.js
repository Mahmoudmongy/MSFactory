/* MSFactory UI — shared floating dialog component.
 * This module owns modal presentation and dismissal; business operations remain in app.js.
 */
function factoryPrepareModalFields(root,title){
 const titleText=String(title||"");
 const explicitNew=/(?:جديد|جديدة|إضافة|إنشاء|new|create)/i.test(titleText);
 const hasSaveAction=/(?:onclick|onsubmit)=[\"'][^\"']*(?:save|add|create|confirm|post|issue|commit|submit|apply)/i.test(root.innerHTML);
 const excluded=/(?:تعديل|عرض|تفاصيل|كشف|معاينة|طباعة|ترتيب|تخصيص|إعدادات|القائمة الجانبية|بيانات الشركة|الفترات المحاسبية|هامش الربح|قوالب|استيراد|تقرير|edit|view|details|preview|settings|import)/i.test(titleText);
 const create=(explicitNew||hasSaveAction)&&!excluded;
 const hintFor=el=>{const previous=el.previousElementSibling?.textContent?.trim()||el.parentElement?.previousElementSibling?.textContent?.trim()||"";const label=el.labels?.[0]?.textContent?.trim()||el.closest("label")?.textContent?.trim()||el.getAttribute("aria-label")||previous||el.name||"";if(label)return label.replace(/[：:]/g,"").trim();if(el.type==="number")return "أدخل الرقم";if(el.type==="email")return "أدخل البريد الإلكتروني";if(el.type==="tel")return "أدخل رقم الموبايل";if(el.type==="search")return "ابحث هنا";return "اكتب هنا";};
 root.querySelectorAll('input:not([type="date"]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]),textarea').forEach(el=>{if(create){el.removeAttribute("value");el.value="";if(el.tagName==="TEXTAREA")el.textContent="";}if(!el.hasAttribute("placeholder"))el.setAttribute("placeholder",hintFor(el));});
 if(create)root.querySelectorAll("select").forEach(select=>{
  if(select.multiple){[...select.options].forEach(option=>option.selected=false);return;}
  // The paper-size picker is a print setting, not a form field awaiting input:
  // forcing a prompt on it blanked the chosen size and added a phantom option.
  if(select.id==="print-paper")return;
  let prompt=[...select.options].find(option=>option.value==="");if(!prompt){prompt=document.createElement("option");prompt.value="";select.insertBefore(prompt,select.firstChild);}prompt.disabled=true;prompt.selected=true;prompt.hidden=true;if(!prompt.textContent.trim())prompt.textContent="اختر "+hintFor(select);select.value="";});
}
function closeFactoryModal(id){const target=TB.find(x=>x.id===Number(id))||CUR;if(!target||target.kind!=="page")return;closeTab(target);if(CUR!==target&&!document.getElementById("cfm"))requestAnimationFrame(()=>document.querySelector('#tabs .tb[aria-pressed="true"]')?.focus({preventScroll:true}));}
/* body gets `overflow:hidden` while a dialog is open, which resets the page to
   the top. Save the offset on open and restore it on close so the user returns
   to the row they tapped instead of the top of a long list. */
function rememberScroll(){
 const y=window.scrollY||document.scrollingElement?.scrollTop||0;
 // The body is pinned while the dialog is open, so it needs an explicit offset
 // to keep the same rows visible behind the panel.
 document.body.style.top=(-y)+"px";
 let done=false;
 return ()=>{
  if(done)return;done=true;
  document.body.style.top="";
  // Restore on the next frame, once the panel is out of the layout and the
  // document height is real again.
  requestAnimationFrame(()=>{window.scrollTo(0,y);requestAnimationFrame(()=>window.scrollTo(0,y));});
 };
}
function sh(h,ti){
 const match=h.match(/<h3[^>]*>([\s\S]*?)<\/h3>/),title=ti||(match?match[1].replace(/<[^>]+>/g,"").trim():"صفحة");
 const safeTitle=String(title).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 if(!CUR||CUR.kind==="screen")window.__factoryNeedsRenderOnModalClose=false;
 const t=newTab("page",0,title);t.form=/(?:onclick|onsubmit)=["'][^"']*(?:save|add|create|confirm|post|issue|commit|submit|apply)/i.test(h)||/(?:جديد|جديدة|إضافة|تعديل|إنشاء|new|edit|create)/i.test(String(title||""));t.el.className="factory-modal-page";
 t.el.innerHTML=`<div class="factory-modal-backdrop"><section class="factory-modal-panel" role="dialog" aria-modal="true" aria-label="${safeTitle}" tabindex="-1"><button type="button" class="factory-modal-close" aria-label="إغلاق" title="إغلاق" onclick="closeFactoryModal(${t.id})">×</button><div class="fpage">${h}</div></section></div>`;
 /* Dismiss on the first tap outside the panel.
     Binding this to the backdrop alone was not enough: hit-testing the backdrop
     is unreliable here (the panel is a child of it and the modal page fills the
     viewport), so taps that looked "outside" still reported the panel as the
     target and the sheet needed a second tap. Test the geometry instead — if the
     press is not inside the panel, it is outside — and react on pointerdown so
     the sheet closes immediately rather than waiting for a synthesised click
     that a repaint can swallow. */
 /* Purely geometric: the hit test reports the panel as the target even for
     presses that land beside it (the panel is a child of the backdrop and the
     modal page fills the viewport), so containment of the target is not a
     reliable signal. Compare the press coordinates with the panel's box. */
 const outside=(event)=>{
  // Only the top-most floating page handles outside presses. This keeps a
  // nested child from closing its parent in the same pointer event.
  if(CUR!==t)return false;
  if(event.target?.closest?.("[data-factory-dropdown-portal]"))return false;
  if(document.getElementById("cfm"))return false;
  if(typeof event.clientX!=="number"||typeof event.clientY!=="number")return false;
  const r=panel?panel.getBoundingClientRect():null;
  if(!r)return false;
  const pad=2;
  return event.clientX<r.left-pad||event.clientX>r.right+pad||
         event.clientY<r.top-pad||event.clientY>r.bottom+pad;
 };
 t.modalOutsideClose=(event)=>{if(outside(event))closeFactoryModal(t.id);};
 document.addEventListener("pointerdown",t.modalOutsideClose,true);
 /* The geometric check runs on pointerdown; this backdrop click is the
    fallback for input that never produces pointer coordinates (keyboard
    activation, synthetic clicks in tests and older assistive tech). */
 const backdrop=t.el.querySelector(".factory-modal-backdrop");
 backdrop.addEventListener("click",event=>{if(event.target===backdrop)closeFactoryModal(t.id);});
 t.el.querySelectorAll('button[onclick]').forEach(button=>{const label=button.textContent.trim(),handler=button.getAttribute("onclick")||"";if(/^(?:إلغاء|الغاء|Cancel)$/i.test(label)&&/(?:close|cancel|cl\(|tryClose)/i.test(handler)){button.classList.add("factory-modal-back");button.innerHTML=ico("back")+'<span>رجوع</span>';button.setAttribute("aria-label","رجوع");}});
 const onKey=event=>{if(document.getElementById("cfm"))return;if(event.key==="Escape"&&CUR===t){event.preventDefault();closeFactoryModal(t.id);return;}if(event.key!=="Tab"||CUR!==t)return;const focusable=[...t.el.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length>0);if(!focusable.length){event.preventDefault();t.el.querySelector(".factory-modal-panel")?.focus({preventScroll:true});return;}const first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&(document.activeElement===first||!t.el.contains(document.activeElement))){event.preventDefault();last.focus();}else if(!event.shiftKey&&(document.activeElement===last||!t.el.contains(document.activeElement))){event.preventDefault();first.focus();}};
 document.addEventListener("keydown",onKey,true);
 t.modalCleanup=()=>{document.removeEventListener("keydown",onKey,true);
  if(t.modalOutsideClose){document.removeEventListener("pointerdown",t.modalOutsideClose,true);t.modalOutsideClose=null;}};
 factoryPrepareModalFields(t.el,title);
 // A floating dialog covers the page, so the page must not jump behind it.
 // Remember where the user was and put them back when the dialog closes.
 t.restoreScroll=rememberScroll();
 actTab(t);enh();
 const panel=t.el.querySelector(".factory-modal-panel");
 if(/فاتورة\s*(?:بيع|شراء)|(?:sales|purchase)\s+invoice/i.test(title||""))panel?.classList.add("factory-modal-invoice");
 panel?.scrollTo(0,0);
 /* Focus the panel, not the close button. Autofocusing the × meant the first
   tap on a touch screen landed on an already-focused control, which some
   browsers treat as a focus event only — the dialog then needed a second tap.
   The panel keeps the focus ring and Escape/Tab handling working. */
 requestAnimationFrame(()=>panel?.focus({preventScroll:true}));
 /* The × must close on the first touch. Relying on the synthesised click left a
    window where a repaint dropped it, and the button appeared to need two taps.
    pointerdown fires at once; the capture listener marks the event handled so
    the trailing click cannot close a sheet that was just reopened. */
 const closeBtn=t.el.querySelector(".factory-modal-close");
 if(closeBtn&&!closeBtn.__factoryFirstTap){
  closeBtn.__factoryFirstTap=true;
  closeBtn.addEventListener("pointerdown",event=>{
   if(event.button!==undefined&&event.button>0)return;
   event.preventDefault();
   event.stopPropagation();
   closeFactoryModal(t.id);
  },true);
 }
}
