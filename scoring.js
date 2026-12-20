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
    if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) return null;
    try{ parseLocalDate(date); }catch{return null;}
    const note=String(entry.note||"").trim();
    if(note.length<3 || note.length>200) return null;
    return {studentId:String(entry.studentId),type:entry.type,amount,date,note};
  }
  root.CDScoring={clamp,calculate,weekStart,weekEnd,isRoutePublished,validateFeeEntry};
})(typeof globalThis!=="undefined"?globalThis:window);
