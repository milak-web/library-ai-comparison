export const STORAGE_KEY = 'shelf-codex-v1';
export const LOAN_DAYS = 14;
export function initialState() {
  return { books: [
    {id:'b1',title:'The Midnight Library',author:'Matt Haig',category:'Fiction',copies:3,style:0},
    {id:'b2',title:'Atomic Habits',author:'James Clear',category:'Personal growth',copies:2,style:1},
    {id:'b3',title:'A Brief History of Time',author:'Stephen Hawking',category:'Science',copies:2,style:2},
    {id:'b4',title:'The Alchemist',author:'Paulo Coelho',category:'Fiction',copies:2,style:3},
    {id:'b5',title:'Clean Code',author:'Robert C. Martin',category:'Technology',copies:1,style:4},
    {id:'b6',title:'Sapiens',author:'Yuval Noah Harari',category:'History',copies:2,style:5},
    {id:'b7',title:'Pride and Prejudice',author:'Jane Austen',category:'Fiction',copies:2,style:6},
    {id:'b8',title:'The Psychology of Money',author:'Morgan Housel',category:'Personal growth',copies:1,style:7}
  ], loans: [] };
}
export const activeLoans = (state,bookId) => state.loans.filter(l=>!l.returnedAt && (!bookId || l.bookId===bookId));
export const availableCopies = (state,id) => {
  const book=state.books.find(b=>b.id===id);
  return book ? book.copies-activeLoans(state,id).length : 0;
};
export const isOverdue = (loan,now=new Date()) => !loan.returnedAt && loan.due < localDate(now);
export function localDate(date=new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
function uid(){return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;}
export function borrowBook(state,bookId,borrower,now=new Date()) {
  borrower=String(borrower||'').trim();
  if(!borrower || borrower.length>80) throw Error('Enter a borrower name between 1 and 80 characters.');
  if(!state.books.some(b=>b.id===bookId)) throw Error('This book is no longer in the catalog.');
  if(availableCopies(state,bookId)<1) throw Error('All copies are currently on loan.');
  if(activeLoans(state,bookId).some(l=>l.borrower.toLowerCase()===borrower.toLowerCase())) throw Error('This borrower already has a copy of this book.');
  const due=new Date(now);due.setDate(due.getDate()+LOAN_DAYS);
  const book=state.books.find(b=>b.id===bookId);
  const loan={id:uid(),bookId,title:book.title,author:book.author,borrower,borrowed:localDate(now),due:localDate(due),returnedAt:null};
  state.loans.push(loan);return loan;
}
export function returnBook(state,loanId,now=new Date()) {
  const loan=state.loans.find(l=>l.id===loanId);
  if(!loan || loan.returnedAt) throw Error('This loan has already been returned or no longer exists.');
  loan.returnedAt=localDate(now);return loan;
}
export function saveBook(state,input,id=null) {
  const title=String(input.title||'').trim(),author=String(input.author||'').trim(),category=String(input.category||'').trim();
  const copies=Number(input.copies);
  if(!title || title.length>120 || !author || author.length>100) throw Error('Enter a valid title and author.');
  if(!['Fiction','Science','Technology','History','Personal growth'].includes(category)) throw Error('Choose a valid category.');
  if(!Number.isInteger(copies)||copies<1||copies>100) throw Error('Copies must be a whole number between 1 and 100.');
  const existing=state.books.find(b=>b.id===id);
  if(id && !existing) throw Error('This book no longer exists.');
  if(existing && copies<activeLoans(state,id).length) throw Error('Copies cannot be lower than the number currently on loan.');
  if(existing){Object.assign(existing,{title,author,category,copies});return existing;}
  const book={id:uid(),title,author,category,copies,style:state.books.length%8};state.books.push(book);return book;
}
export function removeBook(state,id) {
  if(activeLoans(state,id).length) throw Error('Return all copies before removing this book.');
  if(!state.books.some(b=>b.id===id)) throw Error('This book no longer exists.');
  state.books=state.books.filter(b=>b.id!==id);
}
export function searchBooks(state,{query='',category='All',availability='All',sort='title'}={}) {
  const q=query.trim().toLowerCase();
  const books=state.books.filter(b=>(b.title+' '+b.author).toLowerCase().includes(q)&&(category==='All'||b.category===category)&&(availability==='All'||(availability==='Available'?availableCopies(state,b.id)>0:availableCopies(state,b.id)===0)));
  return books.sort((a,b)=>sort==='author'?a.author.localeCompare(b.author):sort==='availability'?availableCopies(state,b.id)-availableCopies(state,a.id)||a.title.localeCompare(b.title):a.title.localeCompare(b.title));
}
export function validateState(state) {
  if(!state || !Array.isArray(state.books) || !Array.isArray(state.loans)) return false;
  const ids=new Set();
  for(const b of state.books){if(!b||typeof b.id!=='string'||ids.has(b.id)||typeof b.title!=='string'||typeof b.author!=='string'||typeof b.category!=='string'||!Number.isInteger(b.copies)||b.copies<1||b.copies>100)return false;ids.add(b.id);}
  const loanIds=new Set(),counts={};
  const date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!Number.isNaN(Date.parse(d));
  for(const l of state.loans){if(!l||typeof l.id!=='string'||loanIds.has(l.id)||typeof l.bookId!=='string'||typeof l.borrower!=='string'||!date(l.borrowed)||!date(l.due)||(l.returnedAt!==null&&!date(l.returnedAt)))return false;loanIds.add(l.id);if(!l.returnedAt){if(!ids.has(l.bookId))return false;counts[l.bookId]=(counts[l.bookId]||0)+1;}}
  return state.books.every(b=>(counts[b.id]||0)<=b.copies);
}
