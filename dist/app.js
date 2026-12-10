(()=>{
'use strict';
const D=window.ATLAS_DATA,$=s=>document.querySelector(s),E=window.AtlasEngine;
if(!D||!E){$('#result-count').textContent='数据未能加载，请重新打开完整的网页文件夹。';return;}
const I=E.prepare(D),periodMap=Object.fromEntries(D.periods.map(p=>[p.id,p])),sourceMap=Object.fromEntries(D.sources.map(s=>[s.id,s]));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-US');
const safeUrl=u=>/^https:\/\//.test(u||'')?esc(u):'#';
const storageKey='guanzhi-atlas-v1';
let saved=new Set(),compared=[],toastTimer,debounce,currentRecord='',results=[],page=1;
try{const s=JSON.parse(localStorage.getItem(storageKey)||'{}');saved=new Set((Array.isArray(s.saved)?s.saved:[]).filter(id=>I.lookup.has(id)));compared=(Array.isArray(s.compared)?s.compared:[]).filter(id=>I.lookup.has(id)).slice(0,4);}catch{}
let state={q:'',period:'',kind:'',scope:'all',translation:'',field:'all',exact:false,view:'search'};
const urlParams=new URL(location.href).searchParams;
for(const key of ['q','period','kind','scope','translation','field','view'])if(urlParams.has(key))state[key]=urlParams.get(key);
state.exact=urlParams.get('exact')==='1';
if(!['search','periods','sources','method'].includes(state.view))state.view='search';
if(state.period&&!periodMap[state.period])state.period='';
if(!['all','index','research','saved'].includes(state.scope))state.scope='all';
if(!['all','name','english','pinyin','id'].includes(state.field))state.field='all';
const persist=()=>{try{localStorage.setItem(storageKey,JSON.stringify({saved:[...saved],compared}));}catch{toast('当前浏览器无法保存书签；本次会话仍可使用。');}};
function toast(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3200);}
function updateUrl(){try{const u=new URL(location.href);u.hash='';u.search='';for(const[k,v]of Object.entries(state))if(v&&v!=='all'&&!(k==='view'&&v==='search')&&!(k==='field'&&v==='all'))u.searchParams.set(k,v===true?'1':v);if(currentRecord)u.searchParams.set('record',currentRecord);history.replaceState(null,'',u);}catch{}}
function syncControls(){for(const key of ['period','kind','scope','translation','field'])$('#'+key+'-filter').value=state[key];$('#query').value=state.q;$('#exact-filter').checked=state.exact;}
function showView(view,scroll=true){state.view=view;document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==view+'-view');document.querySelectorAll('[data-view].nav-item').forEach(el=>{el.classList.toggle('active',el.dataset.view===view);el.setAttribute('aria-current',el.dataset.view===view?'page':'false');});updateUrl();if(scroll)window.scrollTo({top:0,behavior:'smooth'});}
function search(resetPage=true){if(resetPage)page=1;results=E.search(I,state,saved);renderResults();updateUrl();}
function renderResults(){
  const totalPages=Math.max(1,Math.ceil(results.length/40));page=Math.min(page,totalPages);
  $('#result-title').textContent=state.scope==='saved'?'我的书签':state.period?periodMap[state.period].name:state.q?'检索结果':'全部记录';
  $('#result-count').textContent=`${fmt(results.length)} 条记录${state.q?' · '+state.q:''}`;
  const chips=[state.period?periodMap[state.period].name:'',state.kind,state.exact?'精确匹配':'',state.translation==='checked'?'本项目已核译名':'',state.scope==='research'?'释义与研究入口':''].filter(Boolean);
  $('#filter-chips').innerHTML=chips.map(c=>`<span class="chip">${esc(c)}</span>`).join('');
  $('#results').innerHTML=results.slice((page-1)*40,page*40).map(r=>`<tr><td><button class="entry-title" data-open="${esc(r.id)}">${esc(r.n)}</button><span class="pinyin">${esc(r.py||'拼音待补')}</span></td><td>${esc(periodMap[r.p].name)}${r.p==='early'?'<span class="cell-note">未可靠分期</span>':''}</td><td class="english-cell">${r.hasEnglish?esc(r.en):'<span class="no-translation">'+(r.research?'暂用拼音 · 译名待核':'尚未收录译名')+'</span>'}</td><td><span class="badge ${r.research?'green':''}">${esc(r.review)}</span>${r.checked?'<span class="cell-note">译名有核对定位</span>':r.hucker?'<span class="cell-note">CBDB 注明 Hucker</span>':''}</td><td><div class="row-buttons"><button class="icon-button ${saved.has(r.id)?'selected':''}" data-save="${esc(r.id)}" aria-label="${saved.has(r.id)?'移除':'收藏'}${esc(r.n)}" aria-pressed="${saved.has(r.id)}">${saved.has(r.id)?'★':'☆'}</button><button class="icon-button ${compared.includes(r.id)?'selected':''}" data-compare="${esc(r.id)}" aria-label="${compared.includes(r.id)?'移出':'加入'}对照：${esc(r.n)}" aria-pressed="${compared.includes(r.id)}">${compared.includes(r.id)?'✓':'+'}</button></div></td></tr>`).join('');
  $('.table-wrap').hidden=!results.length;$('#empty').hidden=!!results.length;$('#pagination').hidden=!results.length;
  $('#pagination').innerHTML=`<span>显示 ${fmt((page-1)*40+1)}–${fmt(Math.min(page*40,results.length))} / ${fmt(results.length)} 条</span><div><button class="secondary" data-page="${page-1}" ${page===1?'disabled':''}>上一页</button><span style="padding:8px 4px">${page} / ${totalPages}</span><button class="secondary" data-page="${page+1}" ${page===totalPages?'disabled':''}>下一页</button></div>`;
  updateSavedCompare();
}
function reset(){Object.assign(state,{q:'',period:'',kind:'',scope:'all',translation:'',field:'all',exact:false});syncControls();showView('search',false);search();}
function updateSavedCompare(){
  $('#saved-count').textContent=saved.size;$('#compare-count').textContent=compared.length;$('#compare-tray').hidden=!compared.length;$('#tray-text').textContent=`已选 ${compared.length} / 4 条`;$('#compare-open').disabled=compared.length<2;
}
function toggleSave(id){if(saved.has(id))saved.delete(id);else saved.add(id);persist();if(state.scope==='saved')search(false);else renderResults();if(currentRecord===id)renderDetail(I.lookup.get(id));}
function toggleCompare(id){if(compared.includes(id))compared=compared.filter(x=>x!==id);else if(compared.length<4)compared.push(id);else return toast('对照台最多选择 4 条，请先移除一条。');persist();renderResults();if(currentRecord===id)renderDetail(I.lookup.get(id));}
function citation(r){if(r.research)return `《官制图谱》研究工作本，${r.n}（${periodMap[r.p].name}），${r.id}，v${D.meta.version}，${D.meta.updated}。释义草稿；译名依据：${r.detail.translationNote} 正式论文请引用核对后的原始文献。`;return `China Biographical Database Project (CBDB), OFFICE_CODES, record ${r.id.replace('cbdb-','')}, snapshot 2024-08-13, commit ${D.meta.sourceCommit}. 官制图谱 v${D.meta.version} 转录；未逐条复核。CC BY-NC-SA 4.0.`;}
function openRecord(id){const r=I.lookup.get(id);if(!r)return;currentRecord=id;renderDetail(r);const d=$('#detail-dialog');if(!d.open)d.showModal();d.scrollTop=0;updateUrl();}
function renderDetail(r){
  const n=r.detail,refSources=(n?.refs||['cbdb']).map(id=>sourceMap[id]).filter(Boolean);
  const refHtml=refSources.map(s=>`<p><a href="${safeUrl(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.author)}，《${esc(s.title.replace(/^《|》$/g,''))}》</a><br><small>${esc(s.status)}</small></p>`).join('');
  const related=I.records.filter(x=>x.id!==r.id&&(I.norm(x.n)===I.norm(r.n)||x._fields.name.includes(I.norm(r.n)))).slice(0,12);
  $('#detail-content').innerHTML=`<div class="detail-header"><span class="badge ${r.research?'green':''}">${esc(r.review)}</span> <span class="badge">${esc(periodMap[r.p].name)}</span><h2 id="detail-title">${esc(r.n)}</h2><span class="pinyin">${esc(r.py||'拼音待补')} · ${esc(r.id)}</span><div class="english">${r.hasEnglish?esc(r.en):'<span class="no-translation">未核定英文译名'+(r.research?' · 暂用 '+esc(r.en):'')+'</span>'}</div></div>
  <div class="detail-actions"><button class="secondary" data-save="${esc(r.id)}">${saved.has(r.id)?'已收藏 · 取消':'收藏条目'}</button><button class="secondary" data-compare="${esc(r.id)}">${compared.includes(r.id)?'从对照台移除':'加入对照台'}</button><button class="secondary" data-cite="${esc(r.id)}">复制引文</button><button class="secondary" data-download-record="${esc(r.id)}">导出条目</button></div>
  <dl class="detail-grid"><div><dt>记录性质</dt><dd>${esc(r.k)}${r.k==='未分类'?'（尚未完成实体辨析）':''}</dd></div><div><dt>官职存续时间</dt><dd>尚未考定</dd></div><div><dt>品秩 / 品级</dt><dd>${esc(n?.rank||'未核定；不从朝代或官名推定')}</dd></div><div><dt>机构归属</dt><dd>${esc(n?.affiliation||'尚未逐条核实')}</dd></div></dl>
  ${r.research?`<div class="detail-section"><h3>释义 / 研究入口</h3><p>${esc(n.summary)}</p><div class="detail-caution">${esc(n.warning)}</div></div>`:`<div class="detail-caution">本条是 CBDB 官名索引转录，并非已完成考证的百科条目。${r.p==='early'?'原年代编码 c_dy=1 存在跨期混用，本库暂不将其自动分配至先秦。':''}相同名称不自动合并；原分类不自动生成机构隶属。</div>`}
  <div class="detail-section"><h3>英文译名与依据</h3><p>${esc(r.research?n.translationNote:r.en?(r.hucker?'CBDB 原译名字符串注明 Hucker。尚未返回原辞典核对条目号、适用朝代或页码。':'本译名直接转录自 CBDB。本行未明确给出译者，不能自动归于 Hucker。'):'源表缺少有效英文译名；原有“尚未翻译”占位文字不当作译名展示。')}</p>${r.ea?`<p>原表另译：${esc(r.ea)}</p>`:''}${r.research&&r.checked?'<span class="badge green">译名已核对；不代表本条全部制度信息已核</span>':''}</div>
  ${!r.research?`<div class="detail-section"><h3>原始字段</h3><dl class="detail-grid"><div><dt>异名</dt><dd>${esc(r.a||'未提供')}</dd></div><div><dt>异名拼音</dt><dd>${esc(r.pa||'未提供')}</dd></div><div><dt>原文献编码</dt><dd>${esc(r.src||'未提供')}${r.src?'（书目对应待解析）':''}</dd></div><div><dt>原书页 / 卷</dt><dd>${esc(r.page||'未提供')}</dd></div><div><dt>原分类字段</dt><dd>${esc(r.cat.join(' / ')||'未提供')}</dd></div><div><dt>原年代代码</dt><dd>c_dy = ${esc(r.rawDy)}${r.quality?' · '+esc(r.quality):''}</dd></div></dl>${r.note?`<p><strong>原注：</strong>${esc(r.note)}</p>`:''}<small>原文件第 ${r.line} 行；空字段保留为空，不以推测填补。</small></div>`:''}
  <div class="detail-section"><h3>文献与参考路径</h3>${refHtml}${r.research?'<small>参考书目不是对全部释义的逐字段证明；未完成核验的项目仍保留草稿状态。</small>':''}</div>
  ${related.length?`<div class="detail-section"><h3>同名 / 异名关联</h3><div class="related">${related.map(x=>`<button data-open="${esc(x.id)}">${esc(x.n)} · ${esc(periodMap[x.p].name)}</button>`).join('')}</div><small>名称匹配仅提供查找线索，不表示制度连续性。最多显示 12 条。</small></div>`:''}
  <div class="detail-section"><h3>本条引用信息</h3><div class="citation">${esc(citation(r))}</div></div>`;
}
function showComparison(){
  if(compared.length<2){toast('请在检索结果中用 + 选择至少两条记录。');return;}
  const rr=compared.map(id=>I.lookup.get(id));
  const rows=[['时代',r=>periodMap[r.p].name],['性质',r=>r.k],['译名',r=>r.hasEnglish?r.en:'待核 / 暂用拼音'],['职掌摘要',r=>r.research?r.detail.summary:(r.note||'源表无释义，尚待考证')],['机构',r=>r.detail?.affiliation||'未核实'],['品秩',r=>r.detail?.rank||'未核实'],['存续时间',()=> '尚未考定'],['核验状态',r=>r.checked?'译名已核；释义草稿':r.review],['译名来源',r=>r.research?r.detail.translationNote:r.hucker?'CBDB 注明 Hucker，原书未逐条核对':'CBDB 转录，原译者待核'],['特别说明',r=>r.research?r.detail.warning:r.p==='early'?'原年代代码存在跨期混用，待考。':'朝代标记不等于职官存续年代。']];
  $('#compare-content').innerHTML=`<p class="muted">并列比较名称、语境和证据。缺少资料的字段保持空缺，不推定为相同制度。</p><table class="compare-table"><thead><tr><th>对照字段</th>${rr.map(r=>`<th>${esc(r.n)}<br><small>${esc(r.id)}</small></th>`).join('')}</tr></thead><tbody>${rows.map(([label,f])=>`<tr><th>${label}</th>${rr.map(r=>`<td>${esc(f(r))}</td>`).join('')}</tr>`).join('')}</tbody></table><p style="margin-top:18px"><button class="secondary" id="export-compare">导出对照 JSON</button></p>`;
  $('#compare-dialog').showModal();
}
function exportRecord(r){const {_fields,...clean}=r;return clean;}
function download(content,name,type){const url=URL.createObjectURL(new Blob([content],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
function exportJson(rr,name){download(JSON.stringify({dataset:'官制图谱',version:D.meta.version,sourceCommit:D.meta.sourceCommit,license:D.meta.license,licenseUrl:D.meta.licenseUrl,attribution:'China Biographical Database Project (CBDB), code-office snapshot 2024-08-13; editorial research notes: 官制图谱',filters:state,count:rr.length,records:rr.map(exportRecord)},null,2),name,'application/json;charset=utf-8');}
function csvCell(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
function exportCsv(){const head=['记录编号','官名','拼音','异名','时代分类','性质','英文译名','译名核验状态','原文献编码','原页码','原注或释义','原年代编码','数据版本','来源快照','许可','出处'];const rows=results.map(r=>[r.id,r.n,r.py,r.a,periodMap[r.p].name,r.k,r.hasEnglish?r.en:'',r.checked?'本项目已核译名':r.hucker?'CBDB注明Hucker，未逐条复核':r.hasEnglish?'转录未逐条复核':'待核',r.src,r.page,r.note,r.rawDy||'',D.meta.version,'2024-08-13',D.meta.license,citation(r)]);download('\uFEFF'+[head,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n'),'guanzhi-search-results.csv','text/csv;charset=utf-8');toast(`已导出 ${fmt(results.length)} 条检索记录。`);}
async function copyCitation(id){try{await navigator.clipboard.writeText(citation(I.lookup.get(id)));toast('已复制引用信息。');}catch{download(citation(I.lookup.get(id)),'guanzhi-citation.txt','text/plain;charset=utf-8');toast('浏览器不允许复制，已下载引文文本。');}}
function renderStatic(){
  $('#stats').innerHTML=[[fmt(D.meta.indexCount),'官名索引记录','保留原始 ID 与异名'],[fmt(D.meta.translatedCount),'原表有有效英译','含 '+fmt(D.meta.huckerAttributedCount)+' 条注明 Hucker'],[D.meta.noteCount,'释义与研究入口','草稿与已核译名分别标示'],['先秦—清','跨时代研究框架','各时期覆盖程度不同']].map(([num,label,note])=>`<div class="stat"><span class="stat-label">${label}</span><strong>${num}</strong><small>${note}</small></div>`).join('');
  $('#period-filter').innerHTML='<option value="">全部时代</option>'+D.periods.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('');
  $('#period-grid').innerHTML=D.periods.map(p=>{const count=D.meta.periodCounts[p.id]||0,n=D.notes.filter(x=>x.period===p.id).length;return `<article class="period-card"><span class="date">${esc(p.dates)}</span><h2>${esc(p.name)}</h2><h3>${esc(p.theme)}</h3><p>${esc(p.note)}</p><div class="coverage"><span>索引 <strong>${fmt(count)}</strong></span><span>研究入口 <strong>${n}</strong></span></div><button class="secondary" data-period="${p.id}">${count+n?'查看本期记录':'查看待补范围'}</button></article>`;}).join('');
  $('#source-grid').innerHTML=D.sources.map(s=>`<article class="source-card"><span class="badge">${esc(s.kind)}</span><h3>${esc(s.title)}</h3><div class="byline">${esc(s.author)} · ${esc(s.year)}</div><p>${esc(s.note)}</p><small>${esc(s.status)}</small><a href="${safeUrl(s.url)}" target="_blank" rel="noopener noreferrer">查看原书 / 来源页面</a>${s.pdf?` · <a href="${safeUrl(s.pdf)}" target="_blank" rel="noopener noreferrer">PDF</a>`:''}${s.alternate?` · <a href="${safeUrl(s.alternate)}" target="_blank" rel="noopener noreferrer">用户提供的 PDF</a>`:''}</article>`).join('');
  $('#method-content').innerHTML=`<div class="method-grid"><article class="method-panel"><h2>资料层级</h2><ul><li><strong>原始索引：</strong>导入名称与原始字段，保留 CBDB 编号。不声称已经逐条考证。</li><li><strong>释义草稿：</strong>编辑整理的研究入口。列明问题及待核事项。</li><li><strong>已核译名：</strong>具体译法已定位到资料中的段落或条目；这一状态只适用于译名字段。</li></ul><p>本版尚无“全条目审定”级记录，不用一个笼统的可信度百分比掩盖不同字段的证据差异。</p></article><article class="method-panel"><h2>分开记录的概念</h2><ul><li>官职、机构、官阶、爵位、差遣与身份称谓。</li><li>官名沿用、机构沿革与实际职掌的变化。</li><li>原译、异译、暂用拼音与编辑建议。</li><li>朝代年代、任职年代与官职的设置 / 废止年代。</li></ul><p>未核实的品秩、员额和隶属关系保持空值；暂不据原始分类生成权威组织图。</p></article>
  <article class="method-panel full"><h2>本次导入质量记录</h2><table class="audit-table"><thead><tr><th>项目</th><th>数量 / 处理</th><th>含义</th></tr></thead><tbody><tr><td>原始数据行</td><td>${fmt(D.meta.rawCount)}</td><td>CBDB code-office，2024-08-13 快照。</td></tr><tr><td>可检索索引</td><td>${fmt(D.meta.indexCount)}</td><td>不是独立职位总数；同名、复合官号和机构记录并存。</td></tr><tr><td>有效英译</td><td>${fmt(D.meta.translatedCount)}</td><td>剔除 [Not Yet Translated] 等占位值后计数；尚未逐条校勘。</td></tr><tr><td>原表注明 Hucker</td><td>${fmt(D.meta.huckerAttributedCount)}</td><td>属于转引来源标记，不等于本项目核对了原书。</td></tr><tr><td>早期综合条目</td><td>1,675 条暂不细分朝代</td><td>原 c_dy=1 标签与实际名称存在跨期问题。</td></tr><tr><td>异常编码行</td><td>1 行隔离</td><td>CBDB 202979 官名乱码且多出分隔栏；未猜测修复。</td></tr><tr><td>原始文件校验</td><td>Git blob 完全匹配</td><td>源文件以原始字节保存，与上游固定提交的文件哈希一致。</td></tr><tr><td>空原文献代码</td><td>${fmt(D.meta.unknownSourceCount)} 条</td><td>空值不自动填入 Hucker；非空代码也须与 TEXT_CODES 解析。</td></tr></tbody></table></article>
  <article class="method-panel"><h2>版本与可复现性</h2><p>数据快照：2024-08-13<br>界面 / 编辑版本：${esc(D.meta.version)} · ${esc(D.meta.updated)}<br>上游提交：<code>${esc(D.meta.sourceCommit)}</code></p><p>原始 TSV、构建脚本、关系型数据库结构及审计文件一并保留。SQLite 将名称、异名、译名、证据和关系拆分为独立表；尚无已核关系边。</p><div class="downloads"><a class="secondary" href="guanzhi.sqlite.gz" download>下载 SQLite（gzip 压缩）</a><a class="secondary" href="atlas-data.json" download>完整数据 JSON</a><a class="secondary" href="data-quality.json" download>质量审计 JSON</a></div></article>
  <article class="method-panel"><h2>引用与使用</h2><p>原始数据来自 China Biographical Database Project（CBDB）。采用早于当前单机版范围的固定历史快照，依 <a href="https://cbdb.hsites.harvard.edu/cbdb-data-licensing-terms" target="_blank" rel="noopener noreferrer">CBDB 数据授权条款</a>及 <a href="${D.meta.licenseUrl}" target="_blank" rel="noopener noreferrer">CC BY-NC-SA 4.0</a> 提供，须署名、限非商业使用并相同方式共享。编辑释义同样采用 CC BY-NC-SA 4.0；外链著作仍属其各自权利人。</p><p>书签与对照选择仅保存在当前浏览器；可用检索导出保留工作成果。当前版本是离线可读数据库，尚无多人在线编辑。</p><p>繁简检索使用 <a href="https://github.com/BYVoid/OpenCC" target="_blank" rel="noopener noreferrer">OpenCC 字符映射</a>（<a href="OpenCC-LICENSE.txt">Apache 2.0</a>），保留原文展示。字符归一不替代历史异体字考释。</p></article>
  <article class="method-panel full"><h2>下一阶段的学术编纂范围</h2><p>首先解析原文献代码及原始分类树；系统补充秦汉、魏晋南北朝、隋、五代十国和西夏。然后将中文断代研究逐项转化为有页码的证据：职掌、设置与废止、员额、品秩、选任、任官实例及争议。先秦部分加入甲骨号、金文著录号、释文和分期；中古以后逐条对读 Hucker、断代英译工具及实际学术用例。</p><p>女性相关职事、内廷、宦官、地方属吏、低级吏员、军职、散官、勋爵、宗教官署和多语官号均列入扩充范围。每个有争议的判断保留不同意见及依据；不会把本版索引条数称为“完整覆盖率”。</p></article></div>`;
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button,a');if(!b)return;
  if(b.dataset.view){e.preventDefault();showView(b.dataset.view);}
  else if(b.dataset.open)openRecord(b.dataset.open);
  else if(b.dataset.close)$('#'+b.dataset.close).close();
  else if(b.dataset.save)toggleSave(b.dataset.save);
  else if(b.dataset.compare)toggleCompare(b.dataset.compare);
  else if(b.dataset.cite)copyCitation(b.dataset.cite);
  else if(b.dataset.downloadRecord)exportJson([I.lookup.get(b.dataset.downloadRecord)],b.dataset.downloadRecord+'.json');
  else if(b.dataset.query){reset();state.q=b.dataset.query;syncControls();search();}
  else if(b.dataset.period){reset();state.period=b.dataset.period;syncControls();search();showView('search');}
  else if(b.dataset.page){page=Number(b.dataset.page);renderResults();$('.results-heading').scrollIntoView({block:'start',behavior:'smooth'});}
  else if(b.dataset.action==='reset')reset();
  else if(b.id==='export-compare')exportJson(compared.map(id=>I.lookup.get(id)),'guanzhi-comparison.json');
});
$('#detail-dialog').addEventListener('close',()=>{currentRecord='';updateUrl();});
$('#search-form').addEventListener('submit',e=>{e.preventDefault();clearTimeout(debounce);state.q=$('#query').value;search();});
$('#query').addEventListener('input',()=>{clearTimeout(debounce);debounce=setTimeout(()=>{state.q=$('#query').value;search();},180);});
for(const key of ['period','kind','scope','translation','field'])$('#'+key+'-filter').addEventListener('change',e=>{state[key]=e.target.value;search();});
$('#exact-filter').addEventListener('change',e=>{state.exact=e.target.checked;search();});
$('#reset').addEventListener('click',reset);
$('#saved-nav').addEventListener('click',()=>{reset();state.scope='saved';syncControls();search();});
$('#export-csv').addEventListener('click',exportCsv);$('#export-json').addEventListener('click',()=>{exportJson(results,'guanzhi-search-results.json');toast(`已导出 ${fmt(results.length)} 条记录。`);});
$('#compare-open').addEventListener('click',showComparison);$('#compare-top').addEventListener('click',showComparison);
$('#compare-clear').addEventListener('click',()=>{compared=[];persist();renderResults();});
renderStatic();syncControls();search();showView(state.view,false);
if(urlParams.has('record'))openRecord(urlParams.get('record'));
window.AtlasApp={state,getResults:()=>results.map(r=>r.id),getStats:()=>({...D.meta})};
})();
