// Firebase client configuration supplied for the IBM Tarapur / CRCW project.
const firebaseConfig = {
  apiKey: "AIzaSyALcM0goyyYpGOYBhiL2oOzWkIORDmDbAg",
  authDomain: "ibm-tarapur-crcw-roster-27edf.firebaseapp.com",
  projectId: "ibm-tarapur-crcw-roster-27edf",
  storageBucket: "ibm-tarapur-crcw-roster-27edf.firebasestorage.app",
  messagingSenderId: "187295715241",
  appId: "1:187295715241:web:16149f75925bbbf9177eb8",
  measurementId: "G-G6V39N57L5"
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const $ = id => document.getElementById(id);
let currentUser = null, currentProfile = null, rosterUnsub = null, ownRequestsUnsub = null, adminRequestsUnsub = null;
const people = [{"email":"rabindra@tatasteel.com","name":"Rabindra Murmu","role":"admin"},{"email":"mithilesh@tatastee.com","name":"Mithilesh Prasad","role":"admin"},{"email":"sandeep@tatasteel.com","name":"Sandeep Giri","role":"employee"},{"email":"ranjan@tatasteel.com","name":"Ranjan Nike","role":"employee"},{"email":"dinesh@tatasteel.com","name":"Dinesh (full name not provided)","role":"employee"},{"email":"sameer@tatasteel.com","name":"Sameer (full name not provided)","role":"employee"},{"email":"javed@tatasteel.com","name":"Javed Shaikh","role":"employee"},{"email":"pratik@tatastee.com","name":"Pratik Phatak","role":"employee"},{"email":"shoeb@tatasteel.com","name":"Shoeb Khan","role":"employee"}];
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function localDate(d){const x=new Date(d);return isNaN(x)?'':x.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'});}
function showMessage(id,msg,ok=false){$(id).textContent=msg;$(id).style.color=ok?'#167342':'#a33333';}
function tab(name){document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.tab===name));document.querySelectorAll('.tab-page').forEach(p=>p.classList.toggle('hidden',p.id!==name));}
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));

$('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  showMessage('login-message', 'Signing in…', true);

  try {
    await auth.signInWithEmailAndPassword(
      $('email').value.trim(),
      $('password').value
    );
  } catch (err) {
    console.error('Firebase Login Diagnostic:', {
      code: err.code,
      message: err.message,
      projectId: firebase.app().options.projectId,
      authDomain: firebase.app().options.authDomain
    });

    showMessage(
      'login-message',
      'Firebase error: ' + err.code + ' — ' + err.message
    );
  }
});

$('reset-password').addEventListener('click',async()=>{const email=$('email').value.trim();if(!email)return showMessage('login-message','Enter your email address first.');try{await auth.sendPasswordResetEmail(email);showMessage('login-message','Password reset email sent. Check your inbox.',true);}catch(err){showMessage('login-message',friendly(err));}});
$('logout').addEventListener('click',()=>auth.signOut());
function friendly(e){const map={'auth/invalid-credential':'Email or password is incorrect.','auth/user-not-found':'No account exists for this email.','auth/too-many-requests':'Too many attempts. Try again later.','auth/network-request-failed':'Network error. Check your internet connection.'};return map[e.code]||e.message||'Something went wrong.';}
auth.onAuthStateChanged(async user=>{
  clearListeners();currentUser=user;currentProfile=null;
  if(!user){$('login-view').classList.remove('hidden');$('app-view').classList.add('hidden');$('session-label').textContent='Not signed in';return;}
  try{const snap=await db.collection('users').doc(user.uid).get();if(!snap.exists)throw new Error('Your account is not configured. Ask an administrator to finish account setup.');currentProfile=snap.data();
    $('login-view').classList.add('hidden');$('app-view').classList.remove('hidden');$('session-label').textContent='Signed in';$('welcome-name').textContent=currentProfile.name||user.email;$('welcome-email').textContent=user.email;
    const isAdmin=currentProfile.role==='admin';document.querySelectorAll('.admin-only').forEach(el=>el.classList.toggle('hidden',!isAdmin));
    $('roster-month').value=new Date().toISOString().slice(0,7);loadRoster();loadOwnRequests();if(isAdmin){loadAdminRequests();renderEmployeeDirectory();}tab('my-roster');
  }catch(err){await auth.signOut();$('login-view').classList.remove('hidden');showMessage('login-message',err.message);}
});
function clearListeners(){[rosterUnsub,ownRequestsUnsub,adminRequestsUnsub].forEach(fn=>{if(fn)fn();});rosterUnsub=ownRequestsUnsub=adminRequestsUnsub=null;}
$('roster-month').addEventListener('change',loadRoster);
function loadRoster(){if(!currentUser)return;if(rosterUnsub)rosterUnsub();const month=$('roster-month').value;if(!month)return;const start=month+'-01',end=month+'-31';
  rosterUnsub=db.collection('roster').where('employeeEmail','==',currentUser.email.toLowerCase()).where('date','>=',start).where('date','<=',end).orderBy('date').onSnapshot(s=>{
    const rows=s.docs.map(d=>({id:d.id,...d.data()}));$('roster-list').innerHTML=rows.length?rows.map(r=>`<div class="shift-row"><div><div class="shift-date">${esc(localDate(r.date))}</div><div class="shift-meta">${esc(r.shift||'Shift not specified')}${r.startTime?' · '+esc(r.startTime):''}${r.endTime?' – '+esc(r.endTime):''}${r.location?' · '+esc(r.location):''}</div>${r.remarks?`<div class="shift-meta">${esc(r.remarks)}</div>`:''}</div><span class="pill">${esc(r.shift||'Shift')}</span></div>`).join(''):'<div class="empty">No roster entries found for this month.</div>';
    const today=new Date().toISOString().slice(0,10),next=rows.find(r=>r.date>=today);$('next-shift').innerHTML=`<span class="muted">Your next shift</span><strong>${next?`${esc(localDate(next.date))} · ${esc(next.shift||'Shift not specified')}`:'No upcoming shift in this month'}</strong>${next&&next.startTime?`<span>${esc(next.startTime)}${next.endTime?' – '+esc(next.endTime):''}</span>`:''}`;
  },e=>showMessage('request-message','Could not load roster: '+e.message));
}
$('request-form').addEventListener('submit',async e=>{e.preventDefault();const from=$('request-from').value,to=$('request-to').value;if(to<from)return showMessage('request-message','To date cannot be earlier than From date.');try{await db.collection('requests').add({employeeEmail:currentUser.email.toLowerCase(),employeeName:currentProfile.name,type:$('request-type').value,fromDate:from,toDate:to,reason:$('request-reason').value.trim(),status:'Pending',createdAt:firebase.firestore.FieldValue.serverTimestamp(),reviewedBy:null,reviewedAt:null,adminNote:''});$('request-form').reset();showMessage('request-message','Request submitted to the administrators.',true);}catch(err){showMessage('request-message','Could not submit request: '+err.message);}});
function requestCard(r,admin=false){return `<article class="request-card"><div class="request-card-top"><b>${esc(r.employeeName||r.employeeEmail)} · ${esc(r.type)}</b><span class="pill ${esc(r.status)}">${esc(r.status)}</span></div><p>${esc(localDate(r.fromDate))} to ${esc(localDate(r.toDate))}</p><p>${esc(r.reason||'No reason provided')}</p>${r.adminNote?`<p><b>Admin note:</b> ${esc(r.adminNote)}</p>`:''}${admin&&r.status==='Pending'?`<div class="request-actions"><button class="primary" onclick="decideRequest('${r.id}','Approved')">Approve</button><button class="secondary" onclick="decideRequest('${r.id}','Rejected')">Reject</button></div>`:''}</article>`;}
function loadOwnRequests(){if(ownRequestsUnsub)ownRequestsUnsub();ownRequestsUnsub=db.collection('requests').where('employeeEmail','==',currentUser.email.toLowerCase()).orderBy('createdAt','desc').onSnapshot(s=>{$('employee-requests').innerHTML=s.empty?'<div class="empty">You have not submitted any requests.</div>':s.docs.map(d=>requestCard({id:d.id,...d.data()})).join('');},e=>$('employee-requests').innerHTML=`<p class="message">${esc(e.message)}</p>`);}
function loadAdminRequests(){if(adminRequestsUnsub)adminRequestsUnsub();adminRequestsUnsub=db.collection('requests').orderBy('createdAt','desc').onSnapshot(s=>renderAdminRequests(s.docs.map(d=>({id:d.id,...d.data()}))),e=>$('admin-requests').innerHTML=`<p class="message">${esc(e.message)}</p>`);}
let cachedAdminRequests=[];function renderAdminRequests(rows){cachedAdminRequests=rows;const f=$('request-filter').value;const filtered=f==='All'?rows:rows.filter(r=>r.status===f);$('admin-requests').innerHTML=filtered.length?filtered.map(r=>requestCard(r,true)).join(''):'<div class="empty">No requests in this category.</div>';}
$('request-filter').addEventListener('change',()=>renderAdminRequests(cachedAdminRequests));
window.decideRequest=async(id,status)=>{if(!currentProfile||currentProfile.role!=='admin')return alert('Administrator access required.');let note=prompt(`${status} this request. Optional note for employee:`);if(note===null)return;try{await db.collection('requests').doc(id).update({status,adminNote:note.trim(),reviewedBy:currentUser.email,reviewedAt:firebase.firestore.FieldValue.serverTimestamp()});}catch(e){alert('Could not update request: '+e.message);}};
function renderEmployeeDirectory(){$('admin-employee-list').innerHTML=people.map(p=>`<div class="employee-row"><div><b>${esc(p.name)}</b><small>${esc(p.email)}</small></div><span class="pill">${p.role==='admin'?'Administrator':'Employee'}</span></div>`).join('');}
$('download-template').addEventListener('click',()=>{const data=[['Employee Email','Employee Name','Date','Shift','Start Time','End Time','Location','Remarks'],['rabindra@tatasteel.com','Rabindra Murmu','2026-12-01','Morning','07:00','15:00','CRCW','Example row - replace with actual roster']];const ws=XLSX.utils.aoa_to_sheet(data),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Monthly Roster');XLSX.writeFile(wb,'CRCW_Roster_Template.xlsx');});
$('import-roster').addEventListener('click',async()=>{const file=$('roster-file').files[0];if(!file)return showMessage('import-message','Choose an Excel or CSV file first.');try{showMessage('import-message','Reading file…',true);const buf=await file.arrayBuffer(),wb=XLSX.read(buf,{type:'array',cellDates:true}),sheet=wb.Sheets[wb.SheetNames[0]],raw=XLSX.utils.sheet_to_json(sheet,{defval:''});if(!raw.length)throw new Error('The selected sheet is empty.');const normalized=raw.map(row=>{const out={};Object.keys(row).forEach(k=>out[k.toLowerCase().replace(/[^a-z]/g,'')]=row[k]);return out;});const get=(r,...keys)=>{for(const k of keys){const v=r[k];if(v!==undefined&&v!=='')return v;}return '';};const records=normalized.map((r,i)=>{let date=get(r,'date','shiftdate');if(date instanceof Date)date=date.toISOString().slice(0,10);else if(typeof date==='number')date=XLSX.SSF.format('yyyy-mm-dd',date);else date=String(date).trim().slice(0,10);const email=String(get(r,'employeeemail','email')).trim().toLowerCase();const name=String(get(r,'employeename','name')).trim();const shift=String(get(r,'shift','shifttype')).trim();if(!email||!name||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!shift)throw new Error(`Row ${i+2}: Employee Email, Employee Name, valid Date (YYYY-MM-DD) and Shift are required.`);return {employeeEmail:email,employeeName:name,date,shift,startTime:String(get(r,'starttime')).trim(),endTime:String(get(r,'endtime')).trim(),location:String(get(r,'location')).trim(),remarks:String(get(r,'remarks')).trim(),updatedAt:firebase.firestore.FieldValue.serverTimestamp()};});
    for(let i=0;i<records.length;i+=400){const batch=db.batch();records.slice(i,i+400).forEach(r=>{const id=`${r.employeeEmail}_${r.date}`.replace(/[/.#$[\]]/g,'_');batch.set(db.collection('roster').doc(id),r,{merge:true});});await batch.commit();}showMessage('import-message',`${records.length} roster rows imported successfully.`,true);$('roster-file').value='';
  }catch(e){showMessage('import-message','Import failed: '+e.message);}});
