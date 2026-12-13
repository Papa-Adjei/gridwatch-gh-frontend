const $=s=>document.querySelector(s);
let token=localStorage.getItem("gw_token")||"", user=JSON.parse(localStorage.getItem("gw_user")||"null");
let currentTab="feed", saved=[], reports=[], tips=[], advisories=[], searchText="", areaFilter="All areas",statusFilter="All statuses",sort="recent";
const statuses=["Power On","Outage","Low Voltage","Fluctuating"];
const API_URL = "https://gridwatch-gh-backend.onrender.com";
const headers = () => token
  ? {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    }
  : {
      "Content-Type": "application/json"
    };

async function api(url,options={}) {
  const res=await fetch(API_URL+"/api"+url,{
    ...options,
    headers:{...headers(),...(options.headers||{})}
  });

  const data=await res.json().catch(()=>({}));

  if(!res.ok)throw new Error(data.error||"Request failed");

  return data;
}
 
function message(text,error=false){const el=$("#message");el.textContent=text;el.className="message"+(error?" error":"");el.classList.remove("hidden");window.scrollTo({top:0,behavior:"smooth"});}
function escapeHtml(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function ago(d){let m=Math.floor((Date.now()-new Date(d).getTime())/60000);return m<1?"just now":m<60?`${m} min ago`:m<1440?`${Math.floor(m/60)} hr ago`:`${Math.floor(m/1440)} day(s) ago`;}
function setAuth(t,u){token=t;user=u;localStorage.setItem("gw_token",t);localStorage.setItem("gw_user",JSON.stringify(u));updateHeader();}
function logout(){token="";user=null;saved=[];localStorage.removeItem("gw_token");localStorage.removeItem("gw_user");updateHeader();show("feed");}
function updateHeader(){
  $("#account").innerHTML=user?`<span class="muted">${escapeHtml(user.full_name)}</span><button class="btn dark" id="logout">Sign out</button>`:`<button class="btn dark" data-tab="login">Sign in</button>`;
  $("#logout")?.addEventListener("click",logout);
  document.querySelectorAll(".signed").forEach(x=>x.classList.toggle("hidden",!user));
  document.querySelectorAll(".admin").forEach(x=>x.classList.toggle("hidden",user?.role!=="admin"));
}
function go(tab){show(tab);}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tab]");if(b)go(b.dataset.tab);});
function setView(html){$("#view").innerHTML=html;}
async function loadShared(){
  const [r,t,a]=await Promise.all([api("/reports"),api("/tips"),api("/advisories")]);
  reports=r.reports;tips=t.tips;advisories=a.advisories;
  $("#heroCount").textContent=reports.length;$("#statReports").textContent=reports.length;
  const areas=new Set(reports.filter(x=>x.status!=="Power On").map(x=>x.area));
  $("#heroAreas").textContent=`${areas.size} areas reporting issues`;$("#statAreas").textContent=areas.size;
}
async function show(tab){
  currentTab=tab;document.querySelectorAll("nav [data-tab]").forEach(b=>b.classList.toggle("selected",b.dataset.tab===tab));
  try{
    if(["report","profile","admin"].includes(tab)&&!user){return show("login");}
    if(tab==="feed"){await loadShared();renderFeed();}
    if(tab==="tips"){await loadShared();if(user){saved=(await api("/saved-tips")).saved;}renderTips();}
    if(tab==="login")renderAuth();
    if(tab==="report")renderReport();
    if(tab==="profile")renderProfile();
    if(tab==="admin")await renderAdmin();
  }catch(e){message(e.message,true);}
}
function renderFeed(){
  const areas=[...new Set(reports.map(r=>r.area))].sort();
  const list=reports.filter(r=>(areaFilter==="All areas"||r.area===areaFilter)&&(statusFilter==="All statuses"||r.status===statusFilter)&&(`${r.area} ${r.status} ${r.notes||""}`).toLowerCase().includes(searchText.toLowerCase())).sort((a,b)=>sort==="recent"?new Date(b.created_at)-new Date(a.created_at):new Date(a.created_at)-new Date(b.created_at));
  setView(`<section class="layout"><div><div class="heading"><div><small class="eyebrow-dark">POWER STATUS</small><h2>Community power feed</h2><p>See what's happening in your area.</p></div><button class="btn dark" data-tab="${user?"report":"login"}">＋ New report</button></div>
  <div class="filters"><input id="search" placeholder="Search area or report..." value="${escapeHtml(searchText)}"><select id="area"><option>All areas</option>${areas.map(a=>`<option ${a===areaFilter?"selected":""}>${escapeHtml(a)}</option>`).join("")}</select><select id="status"><option>All statuses</option>${statuses.map(s=>`<option ${s===statusFilter?"selected":""}>${s}</option>`).join("")}</select><select id="sort"><option value="recent">Most recent</option><option value="oldest" ${sort==="oldest"?"selected":""}>Oldest first</option></select></div>
  ${list.length?list.map(r=>`<article class="card"><span class="pill ${r.status.replaceAll(" ","_")}">${escapeHtml(r.status)}</span>${r.is_verified?'<span class="muted"> ✓ Verified</span>':""}<time class="time">${ago(r.created_at)}</time><h3>${escapeHtml(r.area)}</h3><p>${escapeHtml(r.notes||"No additional notes provided.")}</p><small class="muted">${r.estimated_duration?"Estimated: "+escapeHtml(r.estimated_duration)+" · ":""}Reported by ${escapeHtml(r.full_name||"Community member")}</small><div class="card-bottom"><span>Does this match your experience?</span><button ${user?"":"disabled"} onclick="vote('${r.id}')">↑ Confirm ${r.vote_count||0}</button></div></article>`).join(""):'<div class="empty">No reports found. Change the filters or post the first update.</div>'}</div>
  <aside><div class="side"><h3>Official advisories</h3>${advisories.length?advisories.slice(0,5).map(a=>`<div class="advisory"><b>${escapeHtml(a.title)}</b><p>${escapeHtml(a.body)}</p><small class="muted">${ago(a.created_at)}</small></div>`).join(""):'<p>No official advisories at the moment.</p>'}</div><div class="side"><h3>Areas in the feed</h3>${areas.map(a=>`<p>${escapeHtml(a)} <b style="float:right">${reports.filter(r=>r.area===a).length}</b></p>`).join("")||"<p>Area summaries appear as people report.</p>"}</div><div class="side"><h3>Prepare for the next outage</h3><p>Learn how to protect appliances and make backup power last longer.</p><button class="plain" data-tab="tips">View safety tips →</button></div></aside></section>`);
  $("#search").oninput=e=>{searchText=e.target.value;renderFeed();const el=$("#search");el.focus();el.setSelectionRange(el.value.length,el.value.length);};
  $("#area").onchange=e=>{areaFilter=e.target.value;renderFeed();};
  $("#status").onchange=e=>{statusFilter=e.target.value;renderFeed();};
  $("#sort").onchange=e=>{sort=e.target.value;renderFeed();};
}
window.vote=async id=>{try{await api(`/reports/${id}/vote`,{method:"POST"});await loadShared();renderFeed();}catch(e){message(e.message,true);}};
function renderAuth(){setView(`<section class="panel"><small class="eyebrow-dark">JOIN THE COMMUNITY</small><h2 id="authTitle">Welcome back</h2><p>Sign in to report outages, confirm updates and save helpful tips.</p><form id="authForm" class="form-grid"><label class="field hidden" id="nameField">Full name<input name="full_name"></label><label class="field">Email address<input name="email" type="email" required></label><label class="field">Password<input name="password" type="password" minlength="8" required></label><button class="btn dark" id="authSubmit">Sign in</button></form><p class="muted"><span id="authPrompt">New to GridWatch?</span> <button class="plain" id="switchAuth">Create an account</button></p></section>`);
let mode="login";$("#switchAuth").onclick=()=>{mode=mode==="login"?"register":"login";$("#authTitle").textContent=mode==="login"?"Welcome back":"Create your account";$("#nameField").classList.toggle("hidden",mode==="login");$("#authSubmit").textContent=mode==="login"?"Sign in":"Create account";$("#authPrompt").textContent=mode==="login"?"New to GridWatch?":"Already registered?";$("#switchAuth").textContent=mode==="login"?"Create an account":"Sign in";};
$("#authForm").onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));try{const result=await api(`/auth/${mode}`,{method:"POST",body:JSON.stringify(d)});setAuth(result.token,result.user);message(mode==="login"?"Welcome back.":"Your account has been created.");show("feed");}catch(err){message(err.message,true);}};
}
function renderReport(){setView(`<section class="panel"><small class="eyebrow-dark">COMMUNITY UPDATE</small><h2>Report a power issue</h2><p>Share what you're experiencing so neighbours can stay informed.</p><form id="reportForm" class="form-grid"><label class="field">Area / neighbourhood<input name="area" placeholder="e.g. Madina, East Legon, Kumasi" required></label><label class="field">Current status<select name="status">${statuses.map(s=>`<option>${s}</option>`).join("")}</select></label><label class="field">Estimated duration<input name="estimated_duration" placeholder="e.g. 2 hours, since morning"></label><label class="field">Additional notes<textarea name="notes" rows="4" placeholder="Describe the situation in your area"></textarea></label><button class="btn dark">Publish report</button></form></section>`);
$("#reportForm").onsubmit=async e=>{e.preventDefault();try{await api("/reports",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});message("Your report has been published.");show("feed");}catch(err){message(err.message,true);}};}
function renderProfile(){setView(`<section class="panel"><small class="eyebrow-dark">YOUR ACCOUNT</small><h2>Location & backup profile</h2><p>Keep your neighbourhood and backup setup up to date.</p><form id="profileForm" class="form-grid"><label class="field">City / area / neighbourhood<input name="area" value="${escapeHtml(user.area||"")}" placeholder="e.g. Madina, Accra"></label><label class="field">Preferred backup setup<select name="backup_setup">${["None","Inverter","Solar","Power bank","Generator","Multiple options"].map(x=>`<option ${user.backup_setup===x?"selected":""}>${x}</option>`).join("")}</select></label><button class="btn dark">Save profile</button></form></section>`);
$("#profileForm").onsubmit=async e=>{e.preventDefault();try{const r=await api("/me",{method:"PUT",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});user=r.user;localStorage.setItem("gw_user",JSON.stringify(user));message("Profile saved.");}catch(err){message(err.message,true);}};}
function renderTips(){setView(`<section><div class="heading"><div><small class="eyebrow-dark">BE PREPARED</small><h2>Safety & energy-saving tips</h2><p>Practical ways to protect your home, appliances and backup power.</p></div></div><div class="tip-grid">${tips.map(t=>`<article class="tip"><small>${escapeHtml(t.category)}</small><h3>${escapeHtml(t.title)}</h3><p>${escapeHtml(t.body)}</p><button class="plain" ${user?"":"disabled"} onclick="saveTip('${t.id}')">${saved.includes(t.id)?"✓ Saved":"☆ Save tip"}</button></article>`).join("")||'<div class="empty">No tips published yet.</div>'}</div></section>`);}
window.saveTip=async id=>{try{await api(`/tips/${id}/save`,{method:"POST"});saved=(await api("/saved-tips")).saved;renderTips();}catch(e){message(e.message,true);}};
async function renderAdmin(){
  const [m,r]=await Promise.all([api("/admin/metrics"),api("/admin/reports")]);
  $("#statUsers").textContent=m.registered_users;
  setView(`<section><small class="eyebrow-dark">ADMINISTRATION</small><h2>Moderation & insights</h2><p class="muted">Review community reports and publish official information.</p><div class="admin-metrics"><span><b>${m.total_reports}</b> Total reports</span><span><b>${m.active_areas}</b> Active areas</span><span><b>${m.registered_users}</b> Registered users</span><span><b>${m.advisories}</b> Advisories</span></div><div class="admin-grid"><form id="tipForm" class="panel"><h3>Publish safety tip</h3><div class="form-grid"><label class="field">Title<input name="title" required></label><label class="field">Category<select name="category"><option>Energy saving</option><option>Surge protection</option><option>Appliance safety</option><option>Battery care</option><option>Generator safety</option></select></label><label class="field">Guidance<textarea name="body" rows="4" required></textarea></label><button class="btn dark">Publish tip</button></div></form><form id="advisoryForm" class="panel"><h3>Publish official advisory</h3><div class="form-grid"><label class="field">Title<input name="title" required></label><label class="field">Advisory<textarea name="body" rows="6" required></textarea></label><button class="btn dark">Publish advisory</button></div></form></div><h3>Recent reports to review</h3>${r.reports.map(x=>`<div class="report-admin"><span><b>${escapeHtml(x.area)}</b> · ${escapeHtml(x.status)} ${x.is_verified?"· Verified":""}</span><span><button class="plain" onclick="moderate('${x.id}','verify',${!x.is_verified})">${x.is_verified?"Unverify":"Verify"}</button> <button class="plain" onclick="moderate('${x.id}','remove',true)">Remove</button></span></div>`).join("")}</section>`);
  $("#tipForm").onsubmit=async e=>{e.preventDefault();try{await api("/admin/tips",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});message("Safety tip published.");show("admin");}catch(err){message(err.message,true);}};
  $("#advisoryForm").onsubmit=async e=>{e.preventDefault();try{await api("/admin/advisories",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(e.target)))});message("Official advisory published.");show("admin");}catch(err){message(err.message,true);}};
}
window.moderate=async(id,action,value)=>{try{await api(`/admin/reports/${id}`,{method:"PATCH",body:JSON.stringify(action==="verify"?{is_verified:value}:{is_removed:value})});message("Report updated.");show("admin");}catch(e){message(e.message,true);}};
$("#year").textContent=new Date().getFullYear();
updateHeader();
(async()=>{try{await api("/health");await show("feed");}catch(e){message("Cannot connect to the database or server: "+e.message,true);}})();
