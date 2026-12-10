// Unit-level DOM stubs only: not a substitute for a rendered-browser review.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(root+'/dist/index.html','utf8');
class Element{
  constructor(id){this.id=id;this.innerHTML='';this.textContent='';this.value='';this.hidden=false;this.checked=false;this.open=false;this.handlers={};this.dataset={};this.classList={toggle(){}};}
  addEventListener(name,fn){this.handlers[name]=fn;}
  setAttribute(){} scrollIntoView(){} append(){} remove(){} click(){}
  showModal(){this.open=true;}close(){this.open=false;this.handlers.close?.();}
}
const els=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>['#'+m[1],new Element(m[1])]));
for(const key of ['.table-wrap','.results-heading'])els.set(key,new Element(key));
const events={};
const doc={querySelector(s){if(!els.has(s))throw Error('Missing element '+s);return els.get(s);},querySelectorAll(s){if(s==='.view')return ['search','periods','sources','method'].map(x=>els.get('#'+x+'-view'));return [];},addEventListener(n,f){events[n]=f;},createElement:()=>new Element('created'),body:new Element('body')};
const history={replaceState(){}},mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
const win={ATLAS_DATA:JSON.parse(fs.readFileSync(root+'/dist/atlas-data.json','utf8')),AtlasEngine:require('../dist/engine.js'),scrollTo(){}};
const context={window:win,document:doc,localStorage:storage,location:{href:'https://example.invalid/'},history,URL,Blob,navigator:{},setTimeout:()=>0,clearTimeout(){},console};
vm.runInNewContext(fs.readFileSync(root+'/dist/app.js','utf8'),context);
assert.equal(win.AtlasApp.getResults().length,34002);
assert(els.get('#results').innerHTML.includes('小臣'));
const click=(dataset={},id='')=>events.click({target:{closest:()=>({dataset,id})},preventDefault(){}});
click({query:'刺史'});assert(win.AtlasApp.getResults().includes('research-han-cishi'));
click({open:'research-ming-grandsecretary'});assert(els.get('#detail-dialog').open);assert(els.get('#detail-content').innerHTML.includes('Grand Secretary'));
click({save:'research-han-cishi'});assert.equal(els.get('#saved-count').textContent,1);
click({compare:'research-han-cishi'});click({compare:'research-tang-cishi'});
els.get('#compare-open').handlers.click();assert(els.get('#compare-dialog').open);assert(els.get('#compare-content').innerHTML.includes('research-han-cishi'));assert(els.get('#compare-content').innerHTML.includes('research-tang-cishi'));
click({view:'sources'});assert(!els.get('#sources-view').hidden);assert(els.get('#search-view').hidden);
click({period:'xia'});assert.equal(win.AtlasApp.getResults().length,0);assert.equal(els.get('#empty').hidden,false);
console.log(JSON.stringify({result:'passed',checks:['initial render','name search','detail','bookmark','comparison','navigation','empty coverage'],verification:'DOM-stub unit checks; browser layout and native downloads unverified'}));
