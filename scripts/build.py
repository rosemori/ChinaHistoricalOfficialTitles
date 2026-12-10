#!/usr/bin/env python3
"""Reproducible, offline build from a pinned CBDB snapshot; no network calls."""
import collections, csv, gzip, hashlib, json, re, sqlite3, shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA, DIST = ROOT / 'data', ROOT / 'dist'
COMMIT = '8f8f0b02d1050e721a077953fff90571ce29eeb8'
DY_MAP = {'1':'early','6':'tang','15':'song','16':'liao','17':'jin','18':'yuan','19':'ming','20':'qing'}
FIELDS = ['c_office_id','c_dy','c_office_pinyin','c_office_chn','c_office_pinyin_alt','c_office_chn_alt','c_office_trans','c_office_trans_alt','c_source','c_pages','c_notes','c_category_1','c_category_2','c_category_3','c_category_4','c_office_id_old']

def clean(value):
    value = value.strip()
    return '' if value.lower() in ['[not yet translated]','not yet translated','null'] else value

def build():
    DIST.mkdir(exist_ok=True)
    research = json.loads((DATA/'research.json').read_text())
    provenance = json.loads((DATA/'provenance.json').read_text())
    for source in provenance['cbdb']['files']:
        raw = (DATA/source['path'].replace('.txt','.tsv')).read_bytes()
        blob = hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
        assert blob == source['blob'], 'Source bytes changed: '+source['path']
    charmap = {}
    for line in (DATA/'TSCharacters.txt').read_text().splitlines():
        if not line.startswith('#') and '\t' in line:
            key,value = line.split('\t',1)
            charmap[key] = value.split(' ')[0]
    records, issues = [], []
    original = (DATA/'OFFICE_CODES.tsv').read_bytes()
    for line_no, line in enumerate(original.decode().splitlines(),1):
        row = line.split('\t')
        if len(row) == 11:
            issues.append({'line':line_no,'id':row[0],'action':'padded_empty_trailing_fields','reason':'原行仅11栏；保留现存字段，末尾5栏留空。','raw':line})
            row += ['']*5
        elif len(row) != 16:
            issues.append({'line':line_no,'id':row[0],'action':'quarantined','reason':'栏数异常且官名乱码，不猜测修复。','raw':line})
            continue
        if row[0] == '0':
            issues.append({'line':line_no,'id':row[0],'action':'excluded_placeholder','reason':'未详占位记录。'})
            continue
        if row[1] not in DY_MAP:
            raise ValueError('Unmapped dynasty: '+row[1])
        kind = '机构' if row[11] in ['機構','機構統稱'] else '未分类'
        records.append({'id':'cbdb-'+row[0], 'n':row[3].strip(), 'py':row[2].strip(), 'a':row[5].strip(), 'pa':row[4].strip(), 'en':clean(row[6]), 'ea':clean(row[7]), 'p':DY_MAP[row[1]], 'k':kind, 'cat':[clean(v) for v in row[11:15] if clean(v)], 'src':row[8].strip(), 'page':row[9].strip(), 'note':row[10].strip(), 'rawDy':row[1], 'line':line_no, 'review':'原始索引', 'quality':'年代待校' if row[1]=='1' else ('原行缺尾栏' if len(line.split('\t'))==11 else '')})
    assert len({r['id'] for r in records}) == len(records)
    meta = {'version':research['version'],'updated':research['updated'],'sourceCommit':COMMIT,'sourceDate':'2024-08-13','sourceSha256':hashlib.sha256(original).hexdigest(),'license':'CC BY-NC-SA 4.0','licenseUrl':'https://creativecommons.org/licenses/by-nc-sa/4.0/','rawCount':len(original.decode().splitlines()),'indexCount':len(records),'noteCount':len(research['notes']),'translatedCount':sum(bool(r['en']) for r in records),'huckerAttributedCount':sum('hucker' in r['en'].lower() for r in records),'periodCounts':dict(collections.Counter(r['p'] for r in records)),'quarantineCount':sum(i['action']=='quarantined' for i in issues),'unknownSourceCount':sum(not r['src'] for r in records),'issues':issues}
    payload = {'meta':meta,'periods':research['periods'],'sources':research['sources'],'notes':research['notes'],'records':records,'charmap':charmap}
    serialized = json.dumps(payload,ensure_ascii=False,separators=(',',':'))
    (DIST/'data.js').write_text('window.ATLAS_DATA='+serialized+';\n')
    (DIST/'atlas-data.json').write_text(serialized)
    (DIST/'data-quality.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2))
    (DIST/'OpenCC-LICENSE.txt').write_text((DATA/'OpenCC-LICENSE.txt').read_text())
    dbpath = DIST/'guanzhi.sqlite'
    if dbpath.exists(): dbpath.unlink()
    con=sqlite3.connect(dbpath)
    con.execute('PRAGMA foreign_keys=ON')
    con.executescript((ROOT/'schema.sql').read_text())
    con.execute('INSERT INTO dataset_versions VALUES (?,?,?,?,?)',(research['version'],'2026-12-09',COMMIT,meta['sourceSha256'],'CC BY-NC-SA 4.0'))
    con.executemany('INSERT INTO periods VALUES (?,?,?,?)',[(p['id'],p['name'],p['dates'],p['note']) for p in research['periods']])
    con.executemany('INSERT INTO sources VALUES (?,?,?,?,?,?)',[(s['id'],s['title'],s['author'],s['year'],s['url'],s['status']) for s in research['sources']])
    for r in records:
        con.execute('INSERT INTO offices VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',(r['id'],r['n'],r['py'],r['p'],r['k'],None,None,None,None,r['review'],r['quality'],json.dumps(r,ensure_ascii=False)))
        for a in re.split('[;；]',r['a']):
            if a.strip(): con.execute('INSERT INTO aliases(office_id,name,source_id) VALUES (?,?,?)',(r['id'],a.strip(),'cbdb'))
        if r['en']:
            con.execute('INSERT INTO translations(office_id,label,source_id,locator,status) VALUES (?,?,?,?,?)',(r['id'],r['en'],'cbdb','OFFICE_CODES '+r['id'][5:],'转引未逐条核对'))
        con.execute('INSERT INTO evidence(office_id,claim_field,source_id,locator,status,note) VALUES (?,?,?,?,?,?)',(r['id'],'source_record','cbdb','OFFICE_CODES '+r['id'][5:],'imported',f'原源代码：{r["src"] or "空"}；原页码：{r["page"] or "空"}；不得推测未解析源代码的书名。'))
    for r in research['notes']:
        con.execute('INSERT INTO offices VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',(r['id'],r['name'],r['pinyin'],r['period'],r['type'],r['validFrom'],r['validTo'],r['rank'] or None,r['affiliation'] or None,r['status'],'待逐条考证',json.dumps(r,ensure_ascii=False)))
        con.execute('INSERT INTO research_notes VALUES (?,?,?)',(r['id'],r['summary'],r['warning']))
        if r['english']:
            status='已核译名' if r['translationStatus']=='verified' else '暂用拼音或待核'
            source='mingdict' if r['id'].startswith('research-ming') else ('hucker' if 'Hucker' in r['translationNote'] else None)
            con.execute('INSERT INTO translations(office_id,label,source_id,locator,status) VALUES (?,?,?,?,?)',(r['id'],r['english'],source,r['translationNote'],status))
        for src in r['refs']:
            con.execute('INSERT INTO evidence(office_id,claim_field,source_id,locator,status,note) VALUES (?,?,?,?,?,?)',(r['id'],'research_lead',src,None,'待逐条核实','参考路径，不等于该书已证实本条全部表述。'))
    con.commit()
    assert con.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    assert con.execute('PRAGMA foreign_key_check').fetchall()==[]
    con.close()
    (DIST/'guanzhi.sqlite.gz').write_bytes(gzip.compress(dbpath.read_bytes(), compresslevel=9, mtime=0))
    print(json.dumps({k:v for k,v in meta.items() if k!='issues'},ensure_ascii=False,indent=2))

if __name__=='__main__': build()
