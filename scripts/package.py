#!/usr/bin/env python3
"""Package the offline UI with no dependency downloads."""
from pathlib import Path
import json,re,zipfile

ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'
html=(DIST/'index.html').read_text()
html=html.replace('<link rel="stylesheet" href="styles.css">','<style>'+(DIST/'styles.css').read_text()+'</style>')
scripts=[]
for name in ['data.js','engine.js','app.js']:
    html=html.replace(f'<script src="{name}" defer></script>','')
    code=(DIST/name).read_text()
    code=re.sub(r'</script',r'<\\/script',code,flags=re.I)
    scripts.append('<script>'+code+'</script>')
license_text=json.dumps((DIST/'OpenCC-LICENSE.txt').read_text())
extra='''<script>
(function(){
const full=document.querySelector('a[href="guanzhi.sqlite.gz"]');
if(full){const s=document.createElement('span');s.className='muted';s.textContent='SQLite 数据库见完整项目包 dist/guanzhi.sqlite.gz；解压后打开';full.replaceWith(s);}
const data=window.ATLAS_DATA;
const payloads={'atlas-data.json':JSON.stringify(data),'data-quality.json':JSON.stringify(data.meta,null,2),'OpenCC-LICENSE.txt':LICENSE_TEXT};
document.addEventListener('click',function(e){const a=e.target.closest('a');if(!a)return;const key=a.getAttribute('href');if(!(key in payloads))return;e.preventDefault();const u=URL.createObjectURL(new Blob([payloads[key]],{type:key.endsWith('.json')?'application/json':'text/plain'}));const d=document.createElement('a');d.href=u;d.download=key;document.body.append(d);d.click();d.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);});
})();
</script>'''.replace('LICENSE_TEXT',license_text)
html=html.replace('</body>','\n'.join(scripts)+extra+'\n</body>')
(ROOT/'Guanzhi_Atlas.html').write_text(html)
archive=ROOT.parent/'Guanzhi_Atlas_v0.1.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for p in sorted(ROOT.rglob('*')):
        rel=p.relative_to(ROOT)
        if not p.is_file() or rel.as_posix()=='dist/guanzhi.sqlite' or any(part.startswith('.') or part=='__pycache__' for part in rel.parts):continue
        z.write(p,'Guanzhi_Atlas/'+str(rel))
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
print(json.dumps({'html':str(ROOT/'Guanzhi_Atlas.html'),'html_bytes':(ROOT/'Guanzhi_Atlas.html').stat().st_size,'archive':str(archive),'archive_bytes':archive.stat().st_size},ensure_ascii=False))
