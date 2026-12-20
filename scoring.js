(function(root){
  function clamp(score){
    const value=Number(score);
    if(!Number.isFinite(value)) return 0;
    return Math.max(0,Math.min(100,value));
  }
  function calculate(entries){
    const delta=(entries||[]).reduce((sum,entry)=>{
      if(!entry || (entry.kind!=="reward" && entry.kind!=="deduction")) return sum;
      const marks=Number(entry.marks);
      if(!Number.isFinite(marks) || marks<=0) return sum;
      return sum+(entry.kind==="reward"?marks:-marks);
    },0);
    return clamp(100+delta);
  }
  function parseLocalDate(value){
    if(value instanceof Date){ if(Number.isNaN(value.getTime())) throw new TypeError("A valid date is required"); return new Date(value.getFullYear(),value.getMonth(),value.getDate(),12); }
    const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
    if(match){ const parts=match.slice(1).map(Number); const date=new Date(parts[0],parts[1]-1,parts[2],12); if(date.getFullYear()!==parts[0]||date.getMonth()!==parts[1]-1||date.getDate()!==parts[2]) throw new TypeError("A valid date is required"); return date; }
    const date=new Date(value);
    if(Number.isNaN(date.getTime())) throw new TypeError("A valid date is required");
    return new Date(date.getFullYear(),date.getMonth(),date.getDate(),12);
  }
  function formatLocalDate(date){
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  }
  function weekStart(date){
    const d=parseLocalDate(date);
    d.setDate(d.getDate()-((d.getDay()+6)%7));
    return formatLocalDate(d);
  }
  function weekEnd(start){
    const d=parseLocalDate(start);
    d.setDate(d.getDate()+6);
    return formatLocalDate(d);
  }
  function isRoutePublished(publications,week,route){
    if(!publications || typeof publications!=="object" || !week || !route) return false;
    const routes=publications[week];
    return Array.isArray(routes) && routes.includes(route);
  }
  function validateFeeEntry(entry,studentIds){
    if(!entry || !Array.isArray(studentIds) || !studentIds.includes(String(entry.studentId||""))) return null;
    if(entry.type!=="charge" && entry.type!=="payment") return null;
    const amount=Number(entry.amount);
    if(!Number.isSafeInteger(amount) || amount<=0) return null;
    const date=String(entry.date||"");
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    try{ parseLocalDate(date); }catch{return null;}
    const note=String(entry.note||"").trim();
    if(note.length<3 || note.length>200) return null;
    return {studentId:String(entry.studentId),type:entry.type,amount,date,note};
  }
  function validateStudentRecord(input,students,excludeId){
    if(!input || !Array.isArray(students)) return null;
    const fields=["name","code","className","seat","parent","route"];
    const value={};
    for(const field of fields){
      value[field]=String(input[field]||"").trim();
      if(value[field].length<1 || value[field].length>(field==="name"||field==="parent"?80:field==="code"?30:field==="className"?40:field==="seat"?20:60)) return null;
    }
    if(students.some(s=>s.id!==excludeId&&String(s.code||"").trim().toLowerCase()===value.code.toLowerCase())) return null;
    if(students.some(s=>s.id!==excludeId&&String(s.route||"").trim().toLowerCase()===value.route.toLowerCase()&&String(s.seat||"").trim().toLowerCase()===value.seat.toLowerCase())) return null;
    return value;
  }
  function validatePortalAccount(input,students,accounts,excludeId){
    if(!input || !Array.isArray(students) || !Array.isArray(accounts)) return null;
    const name=String(input.name||"").trim(),role=input.role;
    if(name.length<2 || name.length>80 || (role!=="parent"&&role!=="driver")) return null;
    if(accounts.some(a=>a.id!==excludeId&&a.role===role&&String(a.name||"").trim().toLowerCase()===name.toLowerCase())) return null;
    if(role==="driver"){
      const route=String(input.route||"").trim();
      if(!route || !students.some(s=>s.active!==false&&String(s.route||"").trim()===route)) return null;
      return {name,role,route,children:[]};
    }
    const children=Array.isArray(input.children)?[...new Set(input.children.map(String))]:[];
    if(!children.length || children.some(id=>!students.some(s=>s.id===id&&s.active!==false))) return null;
    return {name,role,route:"",children};
  }
  root.CDScoring={clamp,calculate,weekStart,weekEnd,isRoutePublished,validateFeeEntry,validateStudentRecord,validatePortalAccount};
})(typeof globalThis!=="undefined"?globalThis:window);
