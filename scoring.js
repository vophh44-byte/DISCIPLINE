(function(root){
  function clamp(score){return Math.max(0,Math.min(100,Number(score)||0));}
  function calculate(entries){return clamp(100+(entries||[]).reduce((sum,e)=>sum+(e.kind==="reward"?1:-1)*Number(e.marks||0),0));}
  function weekStart(date){const d=new Date(date);d.setHours(12,0,0,0);const day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d.toISOString().slice(0,10);}
  function weekEnd(start){const d=new Date(start+"T12:00:00");d.setDate(d.getDate()+6);return d.toISOString().slice(0,10);}
  root.CDScoring={clamp,calculate,weekStart,weekEnd};
})(typeof globalThis!=="undefined"?globalThis:window);