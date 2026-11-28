import {STORAGE_KEY,initialState,validateState,activeLoans,availableCopies,isOverdue,borrowBook,returnBook,saveBook,removeBook,searchBooks} from './library.js';
const $=id=>document.getElementById(id);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories=['All','Fiction','Science','Technology','History','Personal growth'];
let state=initialState(),category='All',selectedBook=null,editingId=null,deleteId=null,toastTimer;
let savedBorrower='';
function warning(text){$('storage-warning').textContent=text;$('storage-warning').hidden=false;}
try{const raw=localStorage.getItem(STORAGE_KEY);if(raw){const data=JSON.parse(raw);if(validateState(data))state=data;else warning('Saved library data could not be read. The sample catalog is shown; the original saved data has not been changed.');}savedBorrower=localStorage.getItem('shelf-borrower')||'';}catch{warning('Browser storage is unavailable or unreadable. You can use the library, but changes may not survive a refresh.');}
function persist(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}catch{warning('Changes are kept for this visit only because browser storage is unavailable.');}}
function toast(text){clearTimeout(toastTimer);$('toast').textContent=text;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,5000);}
function dateText(value){const [year,month,day]=value.split('-').map(Number);return new Date(year,month-1,day).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});}
function empty(title,description,action=''){return `<div class="empty"><h3>${escape(title)}</h3><p>${escape(description)}</p>${action}</div>`;}
function renderCatalog(){
 const books=searchBooks(state,{query:$('search').value,category,availability:$('availability').value,sort:$('sort').value});
 $('result-count').textContent=`${books.length} ${books.length===1?'title':'titles'}`;
 $('categories').innerHTML=categories.map(c=>`<button class="category ${category===c?'active':''}" data-category="${escape(c)}" aria-pressed="${category===c}">${c==='All'?'All books':escape(c)}</button>`).join('');
 $('books').innerHTML=books.length?books.map(book=>{
 const available=availableCopies(state,book.id),style=Number.isInteger(book.style)?Math.abs(book.style)%8:0;
 return `<article class="book-card"><div class="cover-wrap bg${style}" aria-hidden="true"><div class="book-cover s${style}"><small>The shelf collection</small><b>${escape(book.title)}</b><span>${escape(book.author)}</span></div></div><div class="book-meta"><p class="genre">${escape(book.category)}</p><h3>${escape(book.title)}</h3><p class="author">${escape(book.author)}</p><div class="book-bottom"><span class="stock ${available?'':'unavailable'}">${available?`${available} of ${book.copies} available`:'All copies on loan'}</span><button class="borrow-button" data-borrow="${escape(book.id)}" ${available?'':'disabled'} aria-label="Borrow ${escape(book.title)}">${available?'Borrow book':'Unavailable'}</button></div></div></article>`;
 }).join(''):empty('No books found.','Try a different title, author, or category.','<button class="primary" id="clear-filters">Clear filters</button>');
}
function renderLoans(){
 const active=activeLoans(state),returned=state.loans.filter(l=>l.returnedAt),q=$('loan-search').value.trim().toLowerCase(),filter=$('loan-filter').value;
 $('active-count').textContent=active.length;$('overdue-count').textContent=active.filter(l=>isOverdue(l)).length;$('returned-count').textContent=returned.length;
 const records=state.loans.filter(l=>filter==='returned'?!!l.returnedAt:filter==='overdue'?isOverdue(l):!l.returnedAt).filter(l=>{
 const book=state.books.find(b=>b.id===l.bookId);return `${book?.title||l.title||''} ${l.borrower}`.toLowerCase().includes(q);
 }).sort((a,b)=>filter==='returned'?b.returnedAt.localeCompare(a.returnedAt):a.due.localeCompare(b.due));
 $('loan-list').innerHTML=records.length?records.map(l=>{
 const book=state.books.find(b=>b.id===l.bookId),late=isOverdue(l);
 return `<article class="loan-card"><div class="loan-details"><h3>${escape(book?.title||l.title||'Removed title')}</h3><p>Borrowed by ${escape(l.borrower)}</p></div><div class="loan-dates"><span>Borrowed ${dateText(l.borrowed)}</span><strong class="${late?'late':''}">${l.returnedAt?`Returned ${dateText(l.returnedAt)}`:`${late?'Overdue · ':''}Due ${dateText(l.due)}`}</strong></div>${l.returnedAt?'<span class="loan-status">Returned</span>':`<button class="primary" data-return="${escape(l.id)}" aria-label="Return ${escape(book?.title||l.title)} for ${escape(l.borrower)}">Return book</button>`}</article>`;
 }).join(''):empty(filter==='returned'?'No returns yet.':filter==='overdue'?'All caught up.':'No loans to show.',q?'Try another book or borrower.':filter==='active'?'Find something you love in the collection.':'Records will appear here when available.');
}
function renderAdmin(){
 const books=searchBooks(state,{query:$('admin-search').value});
 $('admin-books').innerHTML=books.length?books.map(b=>`<tr><td><strong>${escape(b.title)}</strong><small>${escape(b.author)}</small></td><td>${escape(b.category)}</td><td>${b.copies}</td><td>${availableCopies(state,b.id)}</td><td><button class="text-button" data-edit="${escape(b.id)}" aria-label="Edit ${escape(b.title)}">Edit</button><button class="text-button remove" data-delete="${escape(b.id)}" aria-label="Remove ${escape(b.title)}" ${activeLoans(state,b.id).length?'disabled title="Return all copies before removing this book"':''}>Remove</button></td></tr>`).join(''):'<tr><td colspan="5">No books match your search.</td></tr>';
}
function render(){const available=state.books.reduce((n,b)=>n+availableCopies(state,b.id),0);$('title-count').textContent=state.books.length;$('copy-count').textContent=available;$('hero-count').textContent=`${state.books.length} titles`;$('loan-badge').textContent=activeLoans(state).length;renderCatalog();renderLoans();renderAdmin();}
function route(){const page=['catalog','loans','admin'].includes(location.hash.slice(1))?location.hash.slice(1):'catalog';document.querySelectorAll('.page').forEach(el=>el.hidden=el.id!=='page-'+page);document.querySelectorAll('[data-page]').forEach(btn=>{btn.classList.toggle('active',btn.dataset.page===page);if(btn.dataset.page===page)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');});document.title=`Shelf — ${page==='catalog'?'Discover':page==='loans'?'Loans':'Manage library'}`;}
document.querySelectorAll('[data-page]').forEach(btn=>btn.addEventListener('click',()=>{location.hash=btn.dataset.page;window.scrollTo({top:0,behavior:'instant'});}));
window.addEventListener('hashchange',route);
document.querySelectorAll('[data-close]').forEach(btn=>btn.addEventListener('click',()=>btn.closest('dialog').close()));
$('search').addEventListener('input',renderCatalog);$('availability').addEventListener('change',renderCatalog);$('sort').addEventListener('change',renderCatalog);$('loan-search').addEventListener('input',renderLoans);$('loan-filter').addEventListener('change',renderLoans);$('admin-search').addEventListener('input',renderAdmin);
function openBook(id=null){editingId=id;$('book-form').reset();$('book-error').textContent='';$('book-dialog-title').textContent=id?'Edit this book.':'Add a new book.';if(id){const b=state.books.find(b=>b.id===id);$('book-title').value=b.title;$('book-author').value=b.author;$('book-category').value=b.category;$('book-copies').value=b.copies;}$('book-dialog').showModal();}
$('add-book').addEventListener('click',()=>openBook());
document.addEventListener('click',event=>{
 const btn=event.target.closest('button');if(!btn)return;
 if(btn.hasAttribute('data-category')){category=btn.dataset.category;renderCatalog();const replacement=[...document.querySelectorAll('[data-category]')].find(b=>b.dataset.category===category);replacement?.focus();}
 if(btn.id==='clear-filters'){$('search').value='';$('availability').value='All';category='All';renderCatalog();$('search').focus();}
 if(btn.dataset.borrow){selectedBook=btn.dataset.borrow;$('borrow-title').textContent=state.books.find(b=>b.id===selectedBook)?.title||'';$('borrow-error').textContent='';$('borrower').value=savedBorrower;$('borrow-dialog').showModal();}
 if(btn.dataset.return){try{returnBook(state,btn.dataset.return);persist();render();toast('Book returned. Thank you for sharing the shelf.');}catch(error){toast(error.message);}}
 if(btn.dataset.edit)openBook(btn.dataset.edit);
 if(btn.dataset.delete){deleteId=btn.dataset.delete;$('delete-title').textContent=state.books.find(b=>b.id===deleteId)?.title||'';$('delete-error').textContent='';$('delete-dialog').showModal();}
});
$('borrow-form').addEventListener('submit',event=>{event.preventDefault();try{const loan=borrowBook(state,selectedBook,$('borrower').value);savedBorrower=loan.borrower;try{localStorage.setItem('shelf-borrower',savedBorrower);}catch{}persist();$('borrow-dialog').close();render();toast(`Borrowed successfully. Due ${dateText(loan.due)}.`);}catch(error){$('borrow-error').textContent=error.message;}});
$('book-form').addEventListener('submit',event=>{event.preventDefault();try{saveBook(state,Object.fromEntries(new FormData(event.target)),editingId);persist();$('book-dialog').close();render();toast(editingId?'Book updated.':'A new chapter added to the collection.');}catch(error){$('book-error').textContent=error.message;}});
$('confirm-delete').addEventListener('click',()=>{try{removeBook(state,deleteId);persist();$('delete-dialog').close();render();toast('Book removed from the catalog.');}catch(error){$('delete-error').textContent=error.message;}});
window.addEventListener('storage',event=>{if(event.key===STORAGE_KEY){try{const updated=JSON.parse(event.newValue);if(validateState(updated)){state=updated;render();toast('Library updated in another tab.');}}catch{}}});
render();route();
