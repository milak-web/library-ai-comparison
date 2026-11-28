import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import * as codex from '../dist/codex/library.js';
const inputPath='originals/deepseek-submitted.html';
const html=fs.readFileSync(inputPath,'utf8');
const code=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n');
const asOf=new Date(2026,10,28,12);
const baseBooks=()=>[{id:'t1',title:'Alpha Story',author:'Alice Writer',category:'Fiction',copies:2,style:0},{id:'t2',title:'Beta Science',author:'Bob Researcher',category:'Science',copies:1,style:1},{id:'t3',title:'Gamma History',author:'Cara Historian',category:'History',copies:2,style:2}];
class FixedDate extends Date{constructor(...args){super(...(args.length?args:[asOf.getTime()]));}static now(){return asOf.getTime();}}
function deepseekAdapter(){
 const elements=new Map(),storage=new Map();
 const el=selector=>{if(!elements.has(selector))elements.set(selector,{dataset:{},classList:{toggle(){}},style:{},value:'',innerHTML:'',textContent:'',addEventListener(){},querySelector:s=>el(s),querySelectorAll:()=>[],appendChild(){},focus(){}});return elements.get(selector);};
 const context=vm.createContext({Date:FixedDate,Math,console,setTimeout:()=>0,confirm:()=>true,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{querySelector:el,querySelectorAll:()=>[],body:{style:{}},addEventListener(){},createElement:()=>({style:{},remove(){}})},window:{scrollTo(){}}});
 vm.runInContext(code,context);
 vm.runInContext(`render=()=>{};toast=()=>{};closeModal=()=>{};let testForm;openModal=()=>{testForm={elements:Object.fromEntries(['name','email','days','title','author','genre','year','isbn','copies','desc'].map(n=>[n,{value:n==='days'?'14':'',focus(){},addEventListener(){}}])),addEventListener:(type,fn)=>{if(type==='submit')testForm.submit=fn;}};return {querySelector:s=>s==='#duePreview'?{textContent:''}:testForm};};`,context);
 const run=s=>vm.runInContext(s,context),read=s=>JSON.parse(JSON.stringify(run(s)));
 function bookAction(id,data){context.__id=id;context.__data=data;run(`openBookModal(__id);for(const [key,value] of Object.entries(__data)){if(testForm.elements[key])testForm.elements[key].value=String(value);}testForm.submit({preventDefault(){}});`);}
 return {name:'DeepSeek',reset(){context.__fixture=baseBooks().map(b=>({...b,genre:b.category,year:2020,isbn:'test-isbn',desc:'Test fixture'}));run(`state.books=JSON.parse(JSON.stringify(__fixture));state.loans=[];state.q='';state.genre='all';state.avail='all';state.sort='title';`);},books:()=>read('state.books'),loans:()=>read('state.loans').map(l=>({...l,borrower:l.name,returnedAt:l.returned})),available:id=>{context.__id=id;return run('availCount(getBook(__id))');},search(query='',category='All',availability='All'){context.__q=query;context.__category=category;context.__avail=availability;run(`state.q=__q;state.genre=__category==='All'?'all':__category;state.avail=__avail==='All'?'all':__avail==='Available'?'available':'out';`);return read('visibleBooks()');},borrow(id,name){context.__id=id;context.__name=name;run(`testForm=null;openBorrowModal(__id);if(testForm){testForm.elements.name.value=__name;testForm.elements.email.value='';testForm.submit({preventDefault(){}});}`);},return(id){context.__id=id;run('returnLoan(__id)');},add(data){bookAction(null,{...data,genre:data.category,year:2020,isbn:'test-isbn',desc:''});},edit(id,data){bookAction(id,{...data,genre:data.category,year:2020,isbn:'test-isbn',desc:''});},remove(id){context.__id=id;run('deleteBook(__id)');},roundtrip(){run('save();state.books=[];state.loans=[];load();');},overdue(id){context.__id=id;return run(`state.loans.some(l=>l.id===__id&&!l.returned&&l.due<todayStr())`);},setDue(id,due){context.__id=id;context.__due=due;run('state.loans.find(l=>l.id===__id).due=__due');},historyTitle:()=>read(`state.loans.map(l=>getBook(l.bookId)?.title||null)`),invalidSaved(){storage.set('athenaeum.library.v1',JSON.stringify({books:[{id:'bad'}],loans:[]}));run('load()');return read('state.books').some(b=>!b.title);}};
}
function codexAdapter(){let state;return {name:'Codex',reset:()=>state={books:baseBooks(),loans:[]},books:()=>state.books,loans:()=>state.loans,available:id=>codex.availableCopies(state,id),search:(query='',category='All',availability='All')=>codex.searchBooks(state,{query,category,availability}),borrow(id,name){try{codex.borrowBook(state,id,name,asOf);}catch{}},return:id=>codex.returnBook(state,id,asOf),add:data=>codex.saveBook(state,data),edit(id,data){try{codex.saveBook(state,data,id);}catch{}},remove(id){try{codex.removeBook(state,id);}catch{}},roundtrip(){const saved=JSON.stringify(state);state=JSON.parse(saved);assert(codex.validateState(state));},overdue:id=>codex.isOverdue(state.loans.find(l=>l.id===id),asOf),setDue(id,due){state.loans.find(l=>l.id===id).due=due;},historyTitle:()=>state.loans.map(l=>state.books.find(b=>b.id===l.bookId)?.title||l.title||null),invalidSaved:()=>codex.validateState({books:[{id:'bad'}],loans:[]})};}
const checks=[
 ['Title search',a=>assert.equal(a.search(' ALPHA ')[0].id,'t1')],
 ['Author search',a=>assert.equal(a.search('bob researcher')[0].id,'t2')],
 ['Category filter',a=>assert.deepEqual(a.search('','Science').map(b=>b.id),['t2'])],
 ['No-result search',a=>assert.equal(a.search('not-present').length,0)],
 ['Availability filter',a=>{a.borrow('t2','Reader');assert.deepEqual(a.search('','All','On loan').map(b=>b.id),['t2']);}],
 ['Borrow updates stock',a=>{a.borrow('t1','Reader');assert.equal(a.available('t1'),1);assert.equal(a.loans().length,1);}],
 ['Multiple copies for different borrowers',a=>{a.borrow('t1','Reader A');a.borrow('t1','Reader B');assert.equal(a.available('t1'),0);assert.equal(a.loans().length,2);}],
 ['Exhausted stock blocks another loan',a=>{a.borrow('t2','Reader A');a.borrow('t2','Reader B');assert.equal(a.loans().length,1);assert.equal(a.available('t2'),0);}],
 ['Default fourteen-day due date',a=>{a.borrow('t1','Reader');assert.equal(a.loans()[0].due,'2026-12-12');}],
 ['Return restores stock and records history',a=>{a.borrow('t2','Reader');a.return(a.loans()[0].id);assert.equal(a.available('t2'),1);assert.equal(a.loans()[0].returnedAt,'2026-11-28');}],
 ['Persistence serialization/reload',a=>{a.borrow('t1','Reader');a.roundtrip();assert.equal(a.loans().length,1);assert.equal(a.available('t1'),1);}],
 ['Admin adds a book',a=>{a.add({title:'New Book',author:'New Author',category:'Fiction',copies:2});assert.equal(a.books().length,4);assert.equal(a.books().at(-1).title,'New Book');}],
 ['Admin edits a book',a=>{a.edit('t1',{title:'Revised Title',author:'Alice Writer',category:'Fiction',copies:3});assert.equal(a.books().find(b=>b.id==='t1').title,'Revised Title');assert.equal(a.available('t1'),3);}],
 ['Admin removes an unborrowed book',a=>{a.remove('t3');assert.equal(a.books().length,2);assert(!a.books().some(b=>b.id==='t3'));}],
 ['Active loan prevents deletion',a=>{a.borrow('t1','Reader');a.remove('t1');assert(a.books().some(b=>b.id==='t1'));assert.equal(a.loans().length,1);}],
 ['Copies cannot fall below active loans',a=>{a.borrow('t1','Reader A');a.borrow('t1','Reader B');a.edit('t1',{title:'Alpha Story',author:'Alice Writer',category:'Fiction',copies:1});assert.equal(a.books().find(b=>b.id==='t1').copies,2);}],
 ['Overdue and due-today distinction',a=>{a.borrow('t1','Reader');const id=a.loans()[0].id;a.setDue(id,'2026-11-28');assert.equal(a.overdue(id),false);a.setDue(id,'2026-11-27');assert.equal(a.overdue(id),true);}]
];
const optional=[
 ['Blocks same borrower borrowing the same title twice',a=>{a.borrow('t1','Reader');a.borrow('t1','reader');return a.loans().length===1;}],
 ['Preserves returned loan title after removing its book',a=>{a.borrow('t1','Reader');a.return(a.loans()[0].id);a.remove('t1');return a.historyTitle().includes('Alpha Story');}],
 ['Rejects malformed saved book records',a=>a.invalidSaved()===false]
];
const runs=[];
for(const adapter of [codexAdapter(),deepseekAdapter()]){
 const required=checks.map(([name,fn])=>{adapter.reset();try{fn(adapter);return {name,passed:true};}catch(e){return {name,passed:false,error:e.message};}});
 const robustness=optional.map(([name,fn])=>{adapter.reset();try{return {name,passed:fn(adapter)};}catch(e){return {name,passed:false,error:e.message};}});
 runs.push({name:adapter.name,required,robustness});
}
function fileStats(dir){const files=fs.readdirSync(dir).filter(n=>/\.(html|css|js)$/.test(n));return {files:files.length,bytes:files.reduce((n,f)=>n+fs.statSync(dir+'/'+f).size,0),sha256:Object.fromEntries(files.map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(dir+'/'+f)).digest('hex')]))};}
const results={date:'2026-11-28',method:'Node.js business-logic tests; identical three-title, five-copy fixture; fixed local date 28 November 2026; DeepSeek actual form submission handlers executed with DOM stubs. UI and performance are evaluated separately.',requiredTests:checks.length,optionalTests:optional.length,runs,source:{codex:{...fileStats('dist/codex'),baselineCommit:'ad61608c734abc1df6d203ba35abbdb6a879b5f7'},deepseek:fileStats('dist/deepseek')},originalDeepSeekSha256:crypto.createHash('sha256').update(fs.readFileSync(inputPath)).digest('hex')};
assert.equal(results.originalDeepSeekSha256,results.source.deepseek.sha256['index.html'],'DeepSeek source must remain byte-for-byte unchanged');
fs.writeFileSync('dist/results.json',JSON.stringify(results,null,2));
console.log(JSON.stringify({required:checks.length,runs:runs.map(r=>({name:r.name,passed:r.required.filter(t=>t.passed).length,optional:r.robustness})),source:results.source},null,2));
if(runs.some(r=>r.required.some(t=>!t.passed)))process.exitCode=1;
