/* MSFactory UI — workspace tab strip renderer. */
function drawTabs(){
 $g("#tabs").innerHTML=TB.map(t=>{
  const title=String(t.title||"").replace(/^\s*\d{2,}\s*[-–—ـ:|]+\s*/,""),active=t===CUR,safeTitle=title.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  return `<div class="tb-group">
   <button type="button" class="tb ${active?"on":""}" aria-pressed="${active}" title="${safeTitle}" onclick="actTab(TB.find(x=>x.id==${t.id}))"><span class="tb-label">${t.dirty?"● ":""}${safeTitle}</span></button>
   <button type="button" class="tb-close" aria-label="إغلاق تبويب ${safeTitle}" title="إغلاق التبويب" onclick="closeTab(TB.find(x=>x.id==${t.id}))">✕</button>
  </div>`;
 }).join("");
}
