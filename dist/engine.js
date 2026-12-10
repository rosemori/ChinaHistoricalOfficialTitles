(function(root){
  'use strict';
  function normalize(value,map={}){return Array.from(String(value||'').normalize('NFKC').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()).map(c=>map[c]||c).join('').replace(/[\s·'’‘\-]/g,'');}
  function prepare(data){
    const norm=v=>normalize(v,data.charmap);
    const index=data.records.map(r=>({...r,research:false,hasEnglish:!!r.en,hucker:/hucker/i.test(r.en),checked:false}));
    const notes=data.notes.map(r=>({id:r.id,n:r.name,py:r.pinyin,a:'',pa:'',en:r.english,ea:'',p:r.period,k:r.type,cat:[],src:'',page:'',note:r.summary,review:r.status,quality:'释义待考证',research:true,hasEnglish:r.translationStatus==='verified',hucker:r.translationNote.includes('Hucker'),checked:r.translationStatus==='verified',detail:r}));
    const records=[...notes,...index], lookup=new Map(records.map(r=>[r.id,r]));
    for(const r of records){
      const names=[r.n,...r.a.split(/[;；]/)].filter(Boolean);
      const english=[r.en,r.ea].filter(Boolean);
      r._fields={name:names.map(norm),english:english.map(norm),pinyin:[norm(r.py),norm(r.pa)],id:[norm(r.id),norm(r.id.replace(/^cbdb-/,''))]};
      r._fields.all=[...r._fields.name,...r._fields.english,...r._fields.pinyin,...r._fields.id,norm(r.note),...r.cat.map(norm)];
    }
    return {records,lookup,norm};
  }
  function search(index,state,saved=new Set()){
    const q=index.norm(state.q),field=state.field||'all';
    return index.records.filter(r=>{
      if(state.period&&r.p!==state.period)return false;
      if(state.kind&&r.k!==state.kind)return false;
      if(state.scope==='research'&&!r.research)return false;
      if(state.scope==='index'&&r.research)return false;
      if(state.scope==='saved'&&!saved.has(r.id))return false;
      if(state.translation==='available'&&!r.hasEnglish)return false;
      if(state.translation==='missing'&&r.hasEnglish)return false;
      if(state.translation==='hucker'&&!r.hucker)return false;
      if(state.translation==='checked'&&!r.checked)return false;
      if(!q)return true;
      const fields=r._fields[field]||r._fields.all;
      if(state.exact){const exactFields=field==='all'?[...r._fields.name,...r._fields.english,...r._fields.pinyin,...r._fields.id]:fields;return exactFields.some(s=>s===q);}
      return fields.some(s=>s.includes(q));
    });
  }
  const api={normalize,prepare,search};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AtlasEngine=api;
})(typeof window!=='undefined'?window:globalThis);
