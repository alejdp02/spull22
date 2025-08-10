// ===== SECURITY NOTE =====
// This is CLIENT-SIDE ONLY auth/logging for demonstration.
// It is NOT secure. For real auth and server logs, use a backend (e.g., Supabase, Firebase, or Netlify Identity + Functions).

/* ------------------------- Data & Storage ------------------------- */
const STORE = {
  USERS: 'phoenix_users_v1',
  SESSION: 'phoenix_session_v1',
  LOGS: 'phoenix_logs_v1',
  DATA: 'phoenix_pull_list_mobile_v2',
};

// seed admin if missing
function seedAdmin(){
  const users = loadUsers();
  if (!users.length){
    users.push({
      id: crypto.randomUUID(),
      username: 'admin',
      password: encode('admin123'), // change this later
      role: 'admin',
      active: true,
      createdAt: Date.now(),
    });
    saveUsers(users);
  }
}
function loadUsers(){ try{ return JSON.parse(localStorage.getItem(STORE.USERS) || '[]') }catch{ return [] } }
function saveUsers(arr){ localStorage.setItem(STORE.USERS, JSON.stringify(arr)); }
function loadSession(){ try{ return JSON.parse(localStorage.getItem(STORE.SESSION) || 'null') }catch{ return null } }
function saveSession(s){ localStorage.setItem(STORE.SESSION, JSON.stringify(s)); }
function clearSession(){ localStorage.removeItem(STORE.SESSION); }
function loadLogs(){ try{ return JSON.parse(localStorage.getItem(STORE.LOGS) || '[]') }catch{ return [] } }
function saveLogs(l){ localStorage.setItem(STORE.LOGS, JSON.stringify(l)); }

function encode(str){ return btoa(unescape(encodeURIComponent(str))) }
function decode(str){ try{ return decodeURIComponent(escape(atob(str))) }catch{ return '' } }

/* ------------------------- UI Helpers ------------------------- */
function $(sel){ return document.querySelector(sel) }
function $all(sel){ return Array.from(document.querySelectorAll(sel)) }
function show(id){ document.getElementById(id).hidden = false }
function hide(id){ document.getElementById(id).hidden = true }
function toast(msg){
  const t=document.createElement('div'); t.textContent=msg; Object.assign(t.style,{
    position:'fixed',bottom:'18px',left:'50%',transform:'translateX(-50%)',
    background:'rgba(0,0,0,.85)',color:'#fff',padding:'10px 14px',borderRadius:'10px',zIndex:9999
  }); document.body.appendChild(t); setTimeout(()=>t.remove(),1400);
}

/* ------------------------- Auth Flow ------------------------- */
function currentUser(){ return loadSession() }
function login(username, password){
  const users = loadUsers();
  const u = users.find(x => x.username === username && x.active);
  if(!u) return {ok:false, msg:'User not found or inactive'};
  if(decode(u.password) !== password) return {ok:false, msg:'Wrong password'};
  const sess = { id:u.id, username:u.username, role:u.role, ts:Date.now() };
  saveSession(sess);
  log('login', { user: u.username });
  return {ok:true, user:sess};
}
function logout(){
  const u = currentUser();
  if(u) log('logout', { user: u.username });
  clearSession();
}

/* ------------------------- Logging ------------------------- */
function log(action, payload){
  const u = currentUser();
  const logs = loadLogs();
  logs.push({
    id: crypto.randomUUID(),
    ts: Date.now(),
    userId: u?.id || null,
    user: u?.username || 'anonymous',
    action,
    payload,
  });
  saveLogs(logs);
}

/* ------------------------- Admin UI ------------------------- */
function renderUsers(){
  const users = loadUsers();
  const rows = users.map(u => `<tr>
    <td>${u.username}</td>
    <td><span class="badge ${u.role==='admin'?'admin':''}">${u.role}</span></td>
    <td>${u.active? '✅' : '⛔'}</td>
    <td>${new Date(u.createdAt).toLocaleString()}</td>
    <td class="inline">
      <button class="ghost small" data-act="toggle" data-id="${u.id}">${u.active?'Deactivate':'Activate'}</button>
      <button class="ghost small" data-act="reset" data-id="${u.id}">Reset PW</button>
      <button class="danger small" data-act="delete" data-id="${u.id}">Delete</button>
    </td>
  </tr>`).join('');
  $('#usersTable').innerHTML = `<table class="table">
    <thead><tr><th>User</th><th>Role</th><th>Active</th><th>Created</th><th>Actions</th></tr></thead>
    <tbody>${rows}</tbody></table>`;
}
function renderLogFilters(){
  // user filter
  const users = loadUsers();
  const optUsers = ['<option value="all">All users</option>']
    .concat(users.map(u=> `<option value="${u.username}">${u.username}</option>`));
  $('#logUserFilter').innerHTML = optUsers.join('');
}
function renderLogs(){
  const who = $('#logUserFilter').value;
  const act = $('#logActionFilter').value;
  const logs = loadLogs()
    .filter(l => (who==='all' || l.user===who))
    .filter(l => (act==='all' || l.action===act))
    .slice(-1000) // last 1000
    .reverse();
  const rows = logs.map(l => `<tr>
    <td>${new Date(l.ts).toLocaleString()}</td>
    <td>${l.user}</td>
    <td>${l.action}</td>
    <td><code>${escapeHtml(JSON.stringify(l.payload))}</code></td>
  </tr>`).join('');
  $('#logsTable').innerHTML = `<table class="table">
    <thead><tr><th>When</th><th>User</th><th>Action</th><th>Data</th></tr></thead>
    <tbody>${rows || '<tr><td colspan="4" class="muted">No logs</td></tr>'}</tbody>
  </table>`;
}
function escapeHtml(s){ return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }

/* ------------------------- Admin Events ------------------------- */
function wireAdmin(){
  // add user
  $('#addUserForm').addEventListener('submit', e=>{
    e.preventDefault();
    const username = $('#newUserName').value.trim();
    const password = $('#newUserPass').value.trim();
    const role = $('#newUserRole').value;
    if(!username || !password) return;
    const users = loadUsers();
    if(users.some(u=>u.username===username)) return toast('Username exists');
    users.push({ id:crypto.randomUUID(), username, password:encode(password), role, active:true, createdAt:Date.now() });
    saveUsers(users);
    $('#newUserName').value=''; $('#newUserPass').value='';
    renderUsers(); renderLogFilters();
    toast('User added');
  });

  // users table actions
  $('#usersTable').addEventListener('click', e=>{
    const btn = e.target.closest('button'); if(!btn) return;
    const id = btn.dataset.id; const act = btn.dataset.act;
    const users = loadUsers(); const u = users.find(x=>x.id===id); if(!u) return;
    if(act==='toggle'){ u.active = !u.active; saveUsers(users); renderUsers(); toast('Updated'); }
    if(act==='reset'){ const pw = prompt('New password for '+u.username+':'); if(!pw) return; u.password = encode(pw); saveUsers(users); toast('Password reset'); }
    if(act==='delete'){ if(!confirm('Delete user '+u.username+'?')) return; const ix = users.findIndex(x=>x.id===id); users.splice(ix,1); saveUsers(users); renderUsers(); renderLogFilters(); toast('Deleted'); }
  });

  // logs filters
  $('#logUserFilter').addEventListener('change', renderLogs);
  $('#logActionFilter').addEventListener('change', renderLogs);

  // export CSV
  $('#exportCSV').addEventListener('click', ()=>{
    const logs = loadLogs();
    const header = ['ts','user','action','payload'];
    const rows = logs.map(l=> [new Date(l.ts).toISOString(), l.user, l.action, JSON.stringify(l.payload).replaceAll('\n',' ')]);
    const csv = [header.join(','), ...rows.map(r=> r.map(v=>`"${String(v).replaceAll('"','""')}"`).join(','))].join('\n');
    const blob = new Blob([csv], {type:'text/csv'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download='logs.csv'; a.click();
    URL.revokeObjectURL(a.href);
  });

  // clear logs
  $('#clearLogs').addEventListener('click', ()=>{
    if(!confirm('Clear ALL logs?')) return;
    saveLogs([]);
    renderLogs();
    toast('Logs cleared');
  });

  // nav
  $('#gotoApp').addEventListener('click', ()=> { hide('view-admin'); show('view-app'); });
  $('#logoutA').addEventListener('click', ()=> { logout(); route(); });
}

/* ------------------------- App (Pull List) ------------------------- */
const DATA = {
  Pastries:[
    {name:'Croissant', note:'10–12 (depending on day)', shelf:'2 Days'},
    {name:'Chocolate Croissant', note:'6', shelf:'2 Days'},
    {name:'Cheese Danish', note:'6', shelf:'2 Days'},
    {name:'Birthday Cake Pop', note:'3 packs', shelf:'2 Days'},
    {name:'Dog Cake Pop', note:'3 packs', shelf:'2 Days'},
    {name:'Chocolate Cake Pop', note:'3 packs', shelf:'2 Days'},
    {name:'Cookies and Cream Cake Pop', note:'2 packs', shelf:'2 Days'},
    {name:'Vanilla Bean Danish', note:'6', shelf:'2 Days'},
    {name:'Vanilla Bean Scone', note:'1 pack', shelf:'2 Days'},
    {name:'Chocolate Chip Cookie', note:'5', shelf:'2 Days'},
    {name:'Blueberry Muffin', note:'1', shelf:'2 Days'},
    {name:'Banana Bread', note:'6', shelf:'2 Days'},
    {name:'Lemon Loaf', note:'5', shelf:'2 Days'},
    {name:'Pumpkin Loaf', note:'5', shelf:'2 Days'},
    {name:'Coffee Cake', note:'5', shelf:'2 Days'},
    {name:'Dog Cookies', note:'Have 5 at all times', shelf:'12 Days'}
  ],
  Sandwiches:[
    {name:'Bacon Gouda', note:'6', shelf:'3 Days'},
    {name:'Sausage Cheddar', note:'6', shelf:'3 Days'},
    {name:'Impossible', note:'4', shelf:'3 Days'},
    {name:'Double Smoked', note:'6', shelf:'3 Days'},
    {name:'Chicken Maple', note:'3', shelf:'3 Days'},
    {name:'Turkey Bacon', note:'4', shelf:'3 Days'},
    {name:'Spinach Feta', note:'6', shelf:'3 Days'},
    {name:'Ham and Cheese Croissant', note:'6–8 (depending on day)', shelf:'2 Days'},
    {name:'Tomato Mozz', note:'4', shelf:'2 Days'},
    {name:'Turkey Pesto', note:'4', shelf:'2 Days'},
    {name:'Grilled Cheese', note:'4', shelf:'2 Days'},
    {name:'Pepper Egg Bites', note:'8', shelf:'7 Days'},
    {name:'Bacon Egg Bites', note:'8', shelf:'7 Days'},
    {name:'Potato Chive Bites', note:'8', shelf:'7 Days'},
    {name:'Egg Pesto Mozzarella', note:'5', shelf:'3 Days'},
    {name:'Bacon Sausage and Egg Wrap', note:'3', shelf:'3 Days'}
  ]
};

const chips = document.getElementById('chips');
function makeChip(label, cat){
  const btn = document.createElement('button');
  btn.className = 'chip' + (cat==='all' ? ' active' : '');
  btn.dataset.cat = cat;
  btn.textContent = label;
  return btn;
}
function buildChips(){
  chips.innerHTML = '';
  chips.appendChild(makeChip('All', 'all'));
  Object.keys(DATA).forEach(cat => chips.appendChild(makeChip(cat, cat)));
}
const list = document.getElementById('list');

function getQty(cat,name){ return Number(state()[key(cat,name)]?.qty||0) }
function setQty(cat,name,val){
  const s = state(); s[key(cat,name)] = { ...(s[key(cat,name)]||{}), qty: Math.max(0, Number(val)||0) }; saveState(s);
  updateTotal();
  log('qty_change', { cat, name, qty: s[key(cat,name)].qty });
}
function getFlag(cat,name){ return !!(state()[key(cat,name)]?.restock) }
function setFlag(cat,name,val){
  const s = state(); s[key(cat,name)] = { ...(s[key(cat,name)]||{}), restock: !!val }; saveState(s);
  log('restock_toggle', { cat, name, restock: !!val });
}
const STORAGE_STATE = 'phoenix-pull-mobile-state-v2';
function state(){ try{ return JSON.parse(localStorage.getItem(STORAGE_STATE)||'{}') }catch{ return {} } }
function saveState(s){ localStorage.setItem(STORAGE_STATE, JSON.stringify(s)); }
function key(cat,name){ return `${cat}__${name}` }

function card(cat, item){
  const qty = getQty(cat,item.name);
  const restock = getFlag(cat,item.name);
  return `<div class="card" data-cat="${cat}" data-name="${item.name}">
    <div class="top">
      <div>
        <div class="title">${item.name}</div>
        <div class="meta">${item.note||''} · ${item.shelf||''}</div>
      </div>
      <label class="flag"><input type="checkbox" class="restock" ${restock ? 'checked' : ''}> Restock</label>
    </div>
    <div class="hr"></div>
    <div class="ctrl">
      <div class="meta">Pull</div>
      <div class="qty">
        <button class="btn dec" aria-label="decrease">–</button>
        <input class="num" type="number" inputmode="numeric" min="0" step="1" value="${qty}" />
        <button class="btn inc" aria-label="increase">+</button>
      </div>
    </div>
  </div>`
}

function renderApp(){
  let html = '';
  for(const cat of Object.keys(DATA)){
    html += `<div class="section" data-section="${cat}">`;
    DATA[cat].forEach(it=> html += card(cat,it));
    html += `</div>`;
  }
  list.innerHTML = html;
  updateTotal();
  applyFilters();
  // attach repeaters
  setTimeout(()=>{
    document.querySelectorAll('.inc').forEach(b=> withRepeat(b, +1));
    document.querySelectorAll('.dec').forEach(b=> withRepeat(b, -1));
  },0);
  $('#who').textContent = `@${currentUser()?.username || ''}`;
}

function withRepeat(button, step){
  let t; let rep;
  const fire = ()=>{
    const card = button.closest('.card');
    const input = card.querySelector('.num');
    input.value = Math.max(0, Number(input.value||0) + step);
    setQty(card.dataset.cat, card.dataset.name, input.value);
    vibrate(10);
  }
  const start = ()=>{ fire(); t = setTimeout(()=> rep = setInterval(fire, 90), 350) };
  const end = ()=>{ clearTimeout(t); clearInterval(rep); };
  button.addEventListener('mousedown', start); document.addEventListener('mouseup', end);
  button.addEventListener('touchstart', (e)=>{ e.preventDefault(); start(); }, {passive:false});
  button.addEventListener('touchend', end);
}
function vibrate(ms){ if(navigator.vibrate) try{ navigator.vibrate(ms); }catch{} }

// events for app
document.addEventListener('click', (e)=>{
  // chips
  if(e.target.classList.contains('chip')){
    $all('.chip').forEach(c=>c.classList.remove('active')); e.target.classList.add('active'); applyFilters();
  }
  const cardEl = e.target.closest('.card');
  if(cardEl){
    if(e.target.classList.contains('inc')){
      const input = cardEl.querySelector('.num'); input.value = Number(input.value||0) + 1; setQty(cardEl.dataset.cat, cardEl.dataset.name, input.value); vibrate(10);
    }
    if(e.target.classList.contains('dec')){
      const input = cardEl.querySelector('.num'); input.value = Math.max(0, Number(input.value||0) - 1); setQty(cardEl.dataset.cat, cardEl.dataset.name, input.value); vibrate(10);
    }
    if(e.target.classList.contains('restock')){
      setFlag(cardEl.dataset.cat, cardEl.dataset.name, e.target.checked);
    }
  }
});
document.addEventListener('input', (e)=>{
  if(e.target.classList.contains('num')){
    const card = e.target.closest('.card');
    const v = Math.max(0, Number(e.target.value||0)); e.target.value = v; setQty(card.dataset.cat, card.dataset.name, v);
  }
  if(e.target.id==='search' || e.target.id==='onlyQty') applyFilters();
});

function currentCat(){ const a=document.querySelector('.chip.active'); return a?a.dataset.cat:'all'; }
function applyFilters(){
  const q = $('#search').value.trim().toLowerCase();
  const onlyQty = $('#onlyQty').checked;
  const cat = currentCat();
  document.querySelectorAll('.card').forEach(c=>{
    const name = c.dataset.name.toLowerCase();
    const qty = Number(c.querySelector('.num').value || 0);
    const matchQ = !q || name.includes(q);
    const matchQty = !onlyQty || qty>0;
    const matchCat = cat==='all' || c.dataset.cat===cat;
    c.style.display = (matchQ && matchQty && matchCat) ? '' : 'none';
  });
}

function itemsToPull(){
  const items = [];
  document.querySelectorAll('.card').forEach(c=>{
    const qty = Number(c.querySelector('.num').value||0);
    if(qty>0) items.push({name:c.dataset.name, qty});
  });
  items.sort((a,b)=> a.name.localeCompare(b.name));
  return items;
}
function itemsToRestock(){
  const items = [];
  document.querySelectorAll('.card').forEach(c=>{
    const restock = c.querySelector('.restock').checked;
    if(restock) items.push({name:c.dataset.name});
  });
  items.sort((a,b)=> a.name.localeCompare(b.name));
  return items;
}
function updateTotal(){
  const total = itemsToPull().reduce((s,i)=> s+i.qty, 0);
  $('#total').textContent = total;
}

function openModal(){
  const pulls = itemsToPull();
  const restocks = itemsToRestock();
  const s = $('#summary');
  const pullHtml = pulls.length ? pulls.map(i=>`<div class='row'><div>${i.name}</div><div class='qtyNum'>${i.qty}</div></div>`).join('') : '<p class="meta">No pull items.</p>';
  const restockHtml = restocks.length ? restocks.map(i=>`<div class='row'><div>${i.name}</div><div class='qtyNum'>✓</div></div>`).join('') : '<p class="meta">No restock items.</p>';
  s.innerHTML = `<div class="block"><h4>Items to Pull</h4>${pullHtml}</div>
                 <div class="block"><h4>Items to Restock</h4>${restockHtml}</div>`;
  $('#modal').classList.add('open');
  log('send_summary', { pulls, restocks });
}
function closeModal(){ $('#modal').classList.remove('open'); }

$('#send').addEventListener('click', openModal);
$('#close').addEventListener('click', closeModal);
$('#modal').addEventListener('click', (e)=>{ if(e.target.id==='modal') closeModal(); });

$('#copy').addEventListener('click', ()=>{
  const pulls = itemsToPull().map(i=> `${i.name}: ${i.qty}`).join('\n');
  const restocks = itemsToRestock().map(i=> `${i.name}`).join('\n');
  const text = (pulls ? `Items to Pull\n${pulls}` : 'Items to Pull\n(none)') + '\n\n' +
               (restocks ? `Items to Restock\n${restocks}` : 'Items to Restock\n(none)');
  navigator.clipboard.writeText(text).then(()=> toast('Copied')).catch(()=> alert('Copy failed'));
});
$('#copyPull').addEventListener('click', ()=>{
  const pulls = itemsToPull().map(i=> `${i.name}: ${i.qty}`).join('\n') || '(none)';
  navigator.clipboard.writeText(pulls).then(()=> toast('Copied Pull')).catch(()=> alert('Copy failed'));
});
$('#copyRestock').addEventListener('click', ()=>{
  const restocks = itemsToRestock().map(i=> `${i.name}`).join('\n') || '(none)';
  navigator.clipboard.writeText(restocks).then(()=> toast('Copied Restock')).catch(()=> alert('Copy failed'));
});
$('#clear').addEventListener('click', ()=>{
  const s = state();
  Object.keys(s).forEach(k=> s[k].qty = 0);
  saveState(s);
  $all('.num').forEach(n=> n.value = 0);
  updateTotal(); applyFilters(); toast('Cleared');
});
$('#print').addEventListener('click', ()=> window.print());

/* ------------------------- Routing ------------------------- */
function route(){
  const sess = currentUser();
  hide('view-login'); hide('view-admin'); hide('view-app');
  if(!sess){
    show('view-login');
    // Show hint only when admin is default
    const users = loadUsers();
    const hasDefault = users.length===1 && users[0].username==='admin' && decode(users[0].password)==='admin123';
    $('#loginHint').textContent = hasDefault ? 'First-time setup: username "admin", password "admin123". Change it after login.' : '';
    return;
  }
  if(sess.role==='admin' && location.hash==='#admin'){
    show('view-admin');
    renderUsers(); renderLogFilters(); renderLogs();
  }else{
    show('view-app');
    buildChips(); renderApp();
  }
}

/* ------------------------- Wire global events ------------------------- */
// login form
$('#loginForm').addEventListener('submit', e=>{
  e.preventDefault();
  const res = login($('#loginUser').value.trim(), $('#loginPass').value);
  if(res.ok){ route(); } else { toast(res.msg || 'Login failed'); }
});
// header buttons
$('#adminBtn').addEventListener('click', ()=>{ location.hash = '#admin'; route(); });
$('#logout').addEventListener('click', ()=>{ logout(); route(); });

/* ------------------------- Init ------------------------- */
seedAdmin();
wireAdmin();
route();
