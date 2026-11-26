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
 if(create)root.querySelectorAll("select").forEach(select=>{if(select.multiple){[...select.options].forEach(option=>option.selected=false);return;}let prompt=[...select.options].find(option=>option.value==="");if(!prompt){prompt=document.createElement("option");prompt.value="";select.insertBefore(prompt,select.firstChild);}prompt.disabled=true;prompt.selected=true;prompt.hidden=true;if(!prompt.textContent.trim())prompt.textContent="اختر "+hintFor(select);select.value="";});
}
function closeFactoryModal(id){const target=TB.find(x=>x.id===Number(id))||CUR;if(!target||target.kind!=="page")return;closeTab(target);if(CUR!==target&&!document.getElementById("cfm"))requestAnimationFrame(()=>document.querySelector('#tabs .tb[aria-pressed="true"]')?.focus({preventScroll:true}));}
function sh(h,ti){
 const match=h.match(/<h3[^>]*>([\s\S]*?)<\/h3>/),title=ti||(match?match[1].replace(/<[^>]+>/g,"").trim():"صفحة");
 const safeTitle=String(title).replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
 const t=newTab("page",0,title);t.form=/(?:onclick|onsubmit)=["'][^"']*(?:save|add|create|confirm|post|issue|commit|submit|apply)/i.test(h)||/(?:جديد|جديدة|إضافة|تعديل|إنشاء|new|edit|create)/i.test(String(title||""));t.el.className="factory-modal-page";
 t.el.innerHTML=`<div class="factory-modal-backdrop"><section class="factory-modal-panel" role="dialog" aria-modal="true" aria-label="${safeTitle}" tabindex="-1"><button type="button" class="factory-modal-close" aria-label="إغلاق" title="إغلاق" onclick="closeFactoryModal(${t.id})">×</button><div class="fpage">${h}</div></section></div>`;
 const backdrop=t.el.querySelector(".factory-modal-backdrop");backdrop.addEventListener("click",event=>{if(event.target===backdrop)closeFactoryModal(t.id);});
 t.el.querySelectorAll('button[onclick]').forEach(button=>{const label=button.textContent.trim(),handler=button.getAttribute("onclick")||"";if(/^(?:إلغاء|الغاء|Cancel)$/i.test(label)&&/(?:close|cancel|cl\(|tryClose)/i.test(handler)){button.classList.add("factory-modal-back");button.innerHTML=ico("back")+'<span>رجوع</span>';button.setAttribute("aria-label","رجوع");}});
 const onKey=event=>{if(document.getElementById("cfm"))return;if(event.key==="Escape"&&CUR===t){event.preventDefault();closeFactoryModal(t.id);return;}if(event.key!=="Tab"||CUR!==t)return;const focusable=[...t.el.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])')].filter(el=>el.getClientRects().length>0);if(!focusable.length){event.preventDefault();t.el.querySelector(".factory-modal-panel")?.focus({preventScroll:true});return;}const first=focusable[0],last=focusable[focusable.length-1];if(event.shiftKey&&(document.activeElement===first||!t.el.contains(document.activeElement))){event.preventDefault();last.focus();}else if(!event.shiftKey&&(document.activeElement===last||!t.el.contains(document.activeElement))){event.preventDefault();first.focus();}};
 document.addEventListener("keydown",onKey,true);t.modalCleanup=()=>document.removeEventListener("keydown",onKey,true);
 factoryPrepareModalFields(t.el,title);actTab(t);enh();scrollTo(0,0);requestAnimationFrame(()=>t.el.querySelector(".factory-modal-close")?.focus({preventScroll:true}));
}
