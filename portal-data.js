(() => {
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const weekStart=()=>{const d=new Date();d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
  const week=weekStart();
  const style=document.createElement("style");
  style.textContent=`
    #cd-live-portal{min-height:100vh;background:#f4f6f9;padding:28px;box-sizing:border-box;font-family:"DM Sans",sans-serif;color:#18263b}
    .cd-live-wrap{max-width:1180px;margin:auto}.cd-live-head{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-bottom:22px}
    .cd-live-head h1{font:800 27px Manrope,sans-serif;margin:0}.cd-live-head p{color:#738197;margin:7px 0 0}
    .cd-live-actions{display:flex;gap:8px}.cd-live-btn{border:0;border-radius:9px;padding:11px 15px;background:#15263d;color:#fff;font-weight:700;cursor:pointer}
    .cd-live-btn.alt{background:#fff;color:#35455d;border:1px solid #dfe5ec}.cd-live-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-bottom:18px}
    .cd-live-card{background:white;border:1px solid #e4e9ef;border-radius:13px;padding:18px}.cd-live-card small{color:#758297}.cd-live-num{font:800 26px Manrope;margin-top:8px}
    .cd-live-panel{background:#fff;border:1px solid #e4e9ef;border-radius:13px;padding:20px;margin:0 0 16px;overflow:auto}
    .cd-live-panel h2{font:800 16px Manrope;margin:0 0 14px}.cd-live-table{width:100%;border-collapse:collapse;white-space:nowrap}
    .cd-live-table th,.cd-live-table td{text-align:left;padding:12px 10px;border-bottom:1px solid #edf0f4;font-size:12px}
    .cd-live-table th{font-size:10px;color:#8390a2;text-transform:uppercase;letter-spacing:.8px}
    .cd-live-pill{display:inline-block;border-radius:20px;padding:5px 8px;background:#e8f5ef;color:#237b5e;font-size:10px;font-weight:700}
    .cd-live-muted{color:#7c899b;font-size:12px;line-height:1.6}.cd-live-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
    .cd-live-form label{display:grid;gap:6px;font-size:11px;font-weight:700;color:#526176}
    .cd-live-form input,.cd-live-form select,.cd-live-form textarea{padding:11px;border:1px solid #dce3eb;border-radius:8px;font:inherit;min-width:0}
    .cd-live-form .wide{grid-column:1/-1}.cd-live-status{margin:10px 0;color:#596a80;font-size:12px;min-height:18px}
    @media(max-width:720px){#cd-live-portal{padding:16px}.cd-live-grid{grid-template-columns:1fr}.cd-live-head{align-items:flex-start;flex-direction:column}.cd-live-form{grid-template-columns:1fr}}
  `;
  document.head.appendChild(style);
  const root=document.createElement("section");root.id="cd-live-portal";root.hidden=true;document.body.appendChild(root);
  const client=()=>window.cdSupabase;
  const card=(label,value)=>'<article class="cd-live-card"><small>'+label+'</small><div class="cd-live-num">'+value+'</div></article>';
  const table=(headers,rows)=>'<div style="overflow:auto"><table class="cd-live-table"><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join("")+'</tr></thead><tbody>'+(rows.length?rows.join(""):'<tr><td colspan="'+headers.length+'" class="cd-live-muted">No live records yet.</td></tr>')+'</tbody></table></div>';
  let cache={};
  async function load(profile,user){
    const sb=client(),status=document.querySelector("#cd-auth-message");
    status.textContent="Loading your live institute records…";
    const [routesQ,studentsQ,conductQ,feesQ,pubsQ]=await Promise.all([
      sb.from("routes").select("id,name,is_active").eq("is_active",true),
      sb.from("students").select("id,student_code,full_name,class_name,seat_label,route_id,parent_label,is_active").eq("is_active",true),
      sb.from("conduct_records").select("id,student_id,route_id,category,kind,marks,note,journey,week_start,observed_on").eq("week_start",week),
      sb.from("fee_entries").select("id,student_id,entry_type,amount_inr,description,entry_date"),
      sb.from("weekly_publications").select("route_id,week_start,published_at").eq("week_start",week)
    ]);
    const failed=[routesQ,studentsQ,conductQ,feesQ,pubsQ].find(x=>x.error);
    if(failed){status.textContent="Could not load live records: "+failed.error.message;return;}
    const routes=routesQ.data||[],students=studentsQ.data||[],conduct=conductQ.data||[],fees=feesQ.data||[],pubs=pubsQ.data||[];
    cache={routes,students,conduct,fees,pubs,profile,user};
    const routeName=id=>routes.find(r=>r.id===id)?.name||"Unassigned";
    const visibleRoutes=profile.role==="driver"
      ? (await sb.from("driver_routes").select("route_id").eq("driver_user_id",user.id)).data||[]
      : routes.map(r=>({route_id:r.id}));
    const routeIds=new Set(visibleRoutes.map(x=>x.route_id));
    const shown=profile.role==="admin"?students:students.filter(s=>routeIds.has(s.route_id));
    const scoreOf=s=>Math.max(0,Math.min(100,100+conduct.filter(c=>c.student_id===s.id).reduce((n,c)=>n+(c.kind==="reward"?c.marks:-c.marks),0)));
    const published=routeId=>pubs.some(p=>p.route_id===routeId);
    const parentLinks=profile.role==="parent"?(await sb.from("parent_student_links").select("student_id").eq("parent_user_id",user.id)).data||[]:[];
    const parentIds=new Set(parentLinks.map(x=>x.student_id));
    const audience=profile.role==="parent"?students.filter(s=>parentIds.has(s.id)&&published(s.route_id)):shown;
    const parentNotice=profile.role==="parent"&&!audience.length?'<p class="cd-live-muted">Your children will appear here after the institute links them to your account and publishes their route results.</p>':"";
    const studentRows=audience.map(s=>'<tr><td><b>'+esc(s.full_name)+'</b><br><span class="cd-live-muted">'+esc(s.student_code)+'</span></td><td>'+esc(s.class_name)+'</td><td>'+esc(s.seat_label)+'</td><td>'+esc(routeName(s.route_id))+'</td><td><b>'+scoreOf(s)+'/100</b></td><td>'+(published(s.route_id)?'<span class="cd-live-pill">Published</span>':'<span class="cd-live-muted">Not published</span>')+'</td></tr>');
    const conductRows=conduct.filter(c=>audience.some(s=>s.id===c.student_id)).map(c=>'<tr><td>'+esc(students.find(s=>s.id===c.student_id)?.full_name||"Student")+'</td><td>'+esc(c.category)+'</td><td>'+esc(c.note)+'</td><td>'+(c.kind==="reward"?"+":"−")+c.marks+'</td><td>'+esc(c.observed_on)+'</td></tr>');
    const feeRows=fees.filter(f=>audience.some(s=>s.id===f.student_id)).map(f=>'<tr><td>'+esc(students.find(s=>s.id===f.student_id)?.full_name||"Student")+'</td><td>'+esc(f.entry_type)+'</td><td>₹'+Number(f.amount_inr).toLocaleString("en-IN")+'</td><td>'+esc(f.description)+'</td><td>'+esc(f.entry_date)+'</td></tr>');
    const adminManage=profile.role==="admin"?'<section class="cd-live-panel"><h2>Institute management</h2><p class="cd-live-muted">Create real routes and student records in the secure database.</p><form id="cd-live-route" class="cd-live-form"><label>New route name<input name="name" maxlength="100" required placeholder="e.g. North Route"></label><label>Route description<input name="description" maxlength="300" placeholder="Pickup area / notes"></label><div><button class="cd-live-btn">Add route</button></div></form><div class="cd-live-status" id="cd-live-route-status"></div><hr style="border:0;border-top:1px solid #edf0f4;margin:18px 0"><form id="cd-live-student" class="cd-live-form"><label>Student full name<input name="full_name" maxlength="120" required></label><label>Student ID / code<input name="student_code" maxlength="40" required></label><label>Class<input name="class_name" maxlength="50" required></label><label>Assigned seat<input name="seat_label" maxlength="30" required></label><label>Route<select name="route_id" required>'+routes.map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join("")+'</select></label><label>Parent / family label<input name="parent_label" maxlength="120" placeholder="Optional"></label><div class="wide"><button class="cd-live-btn">Add student</button></div></form><div class="cd-live-status" id="cd-live-student-status"></div><hr style="border:0;border-top:1px solid #edf0f4;margin:18px 0"><form id="cd-live-parent-link" class="cd-live-form"><label>Parent account email<input name="parent_email" type="email" required placeholder="parent@example.com"></label><label>Child to link<select name="student_id" required>'+students.map(s=>'<option value="'+s.id+'">'+esc(s.full_name)+' · '+esc(s.student_code)+'</option>').join("")+'</select></label><div><button class="cd-live-btn">Link parent to child</button></div></form><div class="cd-live-status" id="cd-live-parent-link-status"></div></section>':"";
    const form=profile.role==="driver"||profile.role==="admin"?'<section class="cd-live-panel"><h2>Record conduct</h2><form id="cd-live-conduct" class="cd-live-form"><label>Student<select name="student_id" required>'+shown.map(s=>'<option value="'+s.id+'">'+esc(s.full_name)+' · '+esc(s.student_code)+'</option>').join("")+'</select></label><label>Behaviour category<input name="category" maxlength="120" required placeholder="e.g. Keeping quiet and orderly"></label><label>Record type<select name="kind"><option value="deduction">Deduction</option><option value="reward">Reward</option></select></label><label>Marks<input name="marks" type="number" min="1" max="20" value="5" required></label><label>Journey<select name="journey"><option value="morning">Morning pickup</option><option value="evening">Evening drop-off</option></select></label><label>Observed on<input name="observed_on" type="date" value="'+new Date().toISOString().slice(0,10)+'" required></label><label class="wide">Explanation<textarea name="note" minlength="3" maxlength="500" required></textarea></label><div class="wide"><button class="cd-live-btn">Save live record</button></div></form><div class="cd-live-status" id="cd-live-conduct-status"></div></section>':"";
    const publish=profile.role==="driver"||profile.role==="admin"?'<section class="cd-live-panel"><h2>Publish route results</h2><p class="cd-live-muted">Publishing makes this week’s route results visible to linked parents. It does not send SMS messages.</p><form id="cd-live-publish" class="cd-live-form"><label>Route<select name="route_id" required>'+routes.filter(r=>profile.role==="admin"||routeIds.has(r.id)).map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join("")+'</select></label><div><button class="cd-live-btn">Publish this week</button></div></form><div class="cd-live-status" id="cd-live-publish-status"></div></section>':"";
    root.innerHTML='<div class="cd-live-wrap"><header class="cd-live-head"><div><h1>Car Discipline · '+esc(profile.role[0].toUpperCase()+profile.role.slice(1))+' Portal</h1><p>'+esc(profile.full_name||user.email)+' · Live database · Week of '+week+'</p></div><div class="cd-live-actions"><button class="cd-live-btn alt" id="cd-live-refresh">Refresh</button><button class="cd-live-btn" id="cd-live-signout">Sign out</button></div></header><div class="cd-live-grid">'+card("Visible students",audience.length)+card("Conduct records this week",conduct.filter(c=>audience.some(s=>s.id===c.student_id)).length)+card("Published routes",new Set(pubs.map(p=>p.route_id)).size)+'</div>'+adminManage+'<section class="cd-live-panel"><h2>Student standings</h2>'+parentNotice+table(["Student","Class","Seat","Route","Score","Result"],studentRows)+'</section><section class="cd-live-panel"><h2>Conduct feedback · this week</h2>'+table(["Student","Observation","Feedback","Marks","Date"],conductRows)+'</section><section class="cd-live-panel"><h2>Transport fee ledger</h2>'+table(["Student","Entry","Amount","Description","Date"],feeRows)+'</section>'+form+publish+'<p class="cd-live-muted">This portal displays records from the connected Supabase database. Only permitted records are returned by database row-level security.</p></div>';
    root.hidden=false;document.querySelector(".app").hidden=true;document.querySelector("#cd-auth-gate").hidden=true;
    document.querySelector("#cd-live-signout").onclick=async()=>{await sb.auth.signOut();location.reload()};
    document.querySelector("#cd-live-refresh").onclick=()=>load(profile,user);
    document.querySelector("#cd-live-route")?.addEventListener("submit",async e=>{
      e.preventDefault();const d=new FormData(e.currentTarget),status=document.querySelector("#cd-live-route-status");status.textContent="Saving route…";
      const {error}=await sb.from("routes").insert({name:String(d.get("name")).trim(),description:String(d.get("description")||"").trim()||null});
      if(error){status.textContent="Could not add route: "+error.message;return}status.textContent="Route created.";await load(profile,user);
    });
    document.querySelector("#cd-live-student")?.addEventListener("submit",async e=>{
      e.preventDefault();const d=new FormData(e.currentTarget),status=document.querySelector("#cd-live-student-status");status.textContent="Saving student…";
      const {error}=await sb.from("students").insert({full_name:String(d.get("full_name")).trim(),student_code:String(d.get("student_code")).trim(),class_name:String(d.get("class_name")).trim(),seat_label:String(d.get("seat_label")).trim(),route_id:d.get("route_id"),parent_label:String(d.get("parent_label")||"").trim()||null});
      if(error){status.textContent="Could not add student: "+error.message;return}status.textContent="Student added to the live registry.";await load(profile,user);
    });

    document.querySelector("#cd-live-conduct")?.addEventListener("submit",async e=>{
      e.preventDefault();const f=new FormData(e.currentTarget),s=students.find(x=>x.id===f.get("student_id"));
      const status=document.querySelector("#cd-live-conduct-status");status.textContent="Saving…";
      const {error}=await sb.from("conduct_records").insert({student_id:s.id,route_id:s.route_id,recorded_by:user.id,category:String(f.get("category")).trim(),kind:f.get("kind"),marks:Number(f.get("marks")),note:String(f.get("note")).trim(),journey:f.get("journey"),week_start:week,observed_on:f.get("observed_on")});
      if(error){status.textContent="Could not save: "+error.message;return}status.textContent="Conduct record saved.";await load(profile,user);
    });
    document.querySelector("#cd-live-parent-link")?.addEventListener("submit",async e=>{
      e.preventDefault();const d=new FormData(e.currentTarget),status=document.querySelector("#cd-live-parent-link-status");status.textContent="Linking parent account…";
      const {error}=await sb.rpc("admin_link_parent_by_email",{parent_email:String(d.get("parent_email")).trim(),target_student_id:d.get("student_id")});
      if(error){status.textContent="Could not link parent: "+error.message;return}status.textContent="Parent account linked to this child.";await load(profile,user);
    });
    document.querySelector("#cd-live-publish")?.addEventListener("submit",async e=>{
      e.preventDefault();const routeId=new FormData(e.currentTarget).get("route_id"),status=document.querySelector("#cd-live-publish-status");status.textContent="Publishing…";
      const {error}=await sb.from("weekly_publications").insert({route_id:routeId,week_start:week,published_by:user.id});
      if(error){status.textContent="Could not publish: "+error.message;return}status.textContent="Route results published to linked parent accounts.";await load(profile,user);
    });
    status.textContent="";
  }
  window.CDLivePortal={load};
})();