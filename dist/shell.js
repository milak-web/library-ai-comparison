const pages={codex:{src:'codex/',title:'Codex — Shelf'},deepseek:{src:'deepseek/',title:'DeepSeek — Athenaeum'},report:{src:'report.html',title:'Comparison results'}};
const workspace=document.getElementById('workspace');
const frames=new Map();
function showView(){
 const requested=new URLSearchParams(location.search).get('view');
 const view=Object.hasOwn(pages,requested)?requested:'home';
 const embedded=view!=='home';
 document.body.classList.toggle('shell-active',embedded);
 document.querySelector('main').hidden=embedded;
 document.querySelector('footer').hidden=embedded;
 workspace.hidden=!embedded;
 document.querySelectorAll('header [data-view]').forEach(link=>{
  const selected=link.dataset.view===view;
  link.classList.toggle('selected',selected);
  if(selected)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
 });
 if(embedded&&!frames.has(view)){
  const frame=document.createElement('iframe');
  frame.src=pages[view].src;
  frame.title=pages[view].title;
  frame.setAttribute('name',view+'-workspace');
  workspace.appendChild(frame);frames.set(view,frame);
 }
 frames.forEach((frame,name)=>frame.hidden=name!==view);
 document.title=embedded?pages[view].title+' | Library Bench':'Library Bench — Codex × DeepSeek';
}
document.addEventListener('click',event=>{
 const link=event.target.closest('a');
 if(!link||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0||link.target==='_blank')return;
 const url=new URL(link.href,location.href);
 if(url.origin!==location.origin||!url.searchParams.has('view'))return;
 event.preventDefault();
 if(url.search!==location.search){history.pushState({},'',url.pathname+url.search);showView();}
});
window.addEventListener('popstate',showView);
showView();
