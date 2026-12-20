const test=require("node:test");
const assert=require("node:assert/strict");
require("../scoring.js");

test("students begin at 100 and deductions reduce the score",()=>assert.equal(CDScoring.calculate([{kind:"deduction",marks:5}]),95));
test("rewards increase the score but never exceed 100",()=>assert.equal(CDScoring.calculate([{kind:"reward",marks:4}]),100));
test("scores clamp between zero and one hundred",()=>{assert.equal(CDScoring.calculate([{kind:"deduction",marks:150}]),0);assert.equal(CDScoring.calculate([{kind:"reward",marks:150}]),100)});
test("invalid ledger entries cannot change a score",()=>assert.equal(CDScoring.calculate([{kind:"deduction",marks:-50},{kind:"unknown",marks:20},{kind:"reward",marks:"not-a-number"}]),100));
test("weekly period starts Monday",()=>assert.equal(CDScoring.weekStart("2026-12-12"),"2026-12-07"));
test("weekly period ends six days after Monday",()=>assert.equal(CDScoring.weekEnd("2026-12-07"),"2026-12-13"));
test("date-only week calculations do not shift with timezone parsing",()=>assert.equal(CDScoring.weekStart("2026-01-01"),"2025-12-29"));
test("invalid dates are rejected",()=>assert.throws(()=>CDScoring.weekStart("not-a-date"),/valid date/));
test("impossible calendar dates are rejected",()=>assert.throws(()=>CDScoring.weekStart("2026-02-31"),/valid date/));
test("Monday remains the start when input is already Monday",()=>assert.equal(CDScoring.weekStart("2026-12-07"),"2026-12-07"));

test("route publication is isolated to the requested week and route",()=>{
  const publications={"2026-12-14":["North Route"]};
  assert.equal(CDScoring.isRoutePublished(publications,"2026-12-14","North Route"),true);
  assert.equal(CDScoring.isRoutePublished(publications,"2026-12-14","East Route"),false);
  assert.equal(CDScoring.isRoutePublished(publications,"2026-12-21","North Route"),false);
});
test("missing or malformed route publication data is treated as unpublished",()=>{
  assert.equal(CDScoring.isRoutePublished(null,"2026-12-14","North Route"),false);
  assert.equal(CDScoring.isRoutePublished({"2026-12-14":"North Route"},"2026-12-14","North Route"),false);
  assert.equal(CDScoring.isRoutePublished({"2026-12-14":["North Route"]},"","North Route"),false);
});

test("fee entries require a known student, valid type, positive whole amount, date and note",()=>{
  const valid={studentId:"s1",type:"charge",amount:"1500",date:"2026-12-20",note:"December transport fee"};
  assert.deepEqual(CDScoring.validateFeeEntry(valid,["s1"]),{studentId:"s1",type:"charge",amount:1500,date:"2026-12-20",note:"December transport fee"});
  for(const patch of [{studentId:"missing"},{type:"refund"},{amount:"0"},{amount:"2.5"},{amount:"Infinity"},{date:"2026-02-31"},{date:"20-12-2026"},{note:"no"},{note:"x".repeat(201)}]) assert.equal(CDScoring.validateFeeEntry({...valid,...patch},["s1"]),null);
});
test("fee entry validator rejects malformed inputs and missing student lists",()=>{
  assert.equal(CDScoring.validateFeeEntry(null,["s1"]),null);
  assert.equal(CDScoring.validateFeeEntry({studentId:"s1"},null),null);
});
test("student validation rejects duplicate student IDs and route seats",()=>{
  const current=[{id:"s1",code:"CD-001",route:"North",seat:"A1"}];
  const input={name:"New Student",code:"cd-001",className:"Grade 4",seat:"A2",parent:"Family",route:"North"};
  assert.equal(CDScoring.validateStudentRecord(input,current),null);
  assert.equal(CDScoring.validateStudentRecord({...input,code:"CD-002",seat:"A1"},current),null);
  assert.deepEqual(CDScoring.validateStudentRecord({...input,code:"CD-002"},current),{name:"New Student",code:"CD-002",className:"Grade 4",seat:"A2",parent:"Family",route:"North"});
});
test("student validation permits editing its own ID and seat but rejects incomplete records",()=>{
  const current=[{id:"s1",code:"CD-001",route:"North",seat:"A1"}];
  const input={name:"Updated Student",code:"CD-001",className:"Grade 4",seat:"A1",parent:"Family",route:"North"};
  assert.ok(CDScoring.validateStudentRecord(input,current,"s1"));
  assert.equal(CDScoring.validateStudentRecord({...input,name:""},current,"s1"),null);
});
test("parent account validation requires unique active child links",()=>{
  const students=[{id:"s1",active:true},{id:"s2",active:true},{id:"s3",active:false}];
  const accounts=[];
  assert.deepEqual(CDScoring.validatePortalAccount({name:"Rahman Family",role:"parent",children:["s1","s2","s1"]},students,accounts),{name:"Rahman Family",role:"parent",route:"",children:["s1","s2"]});
  assert.equal(CDScoring.validatePortalAccount({name:"Family",role:"parent",children:["s3"]},students,accounts),null);
  assert.equal(CDScoring.validatePortalAccount({name:"Family",role:"parent",children:[]},students,accounts),null);
});
test("driver account validation requires an existing active route and prevents duplicates",()=>{
  const students=[{id:"s1",active:true,route:"North"},{id:"s2",active:false,route:"South"}];
  assert.deepEqual(CDScoring.validatePortalAccount({name:"Driver One",role:"driver",route:"North"},students,[]),{name:"Driver One",role:"driver",route:"North",children:[]});
  assert.equal(CDScoring.validatePortalAccount({name:"Driver One",role:"driver",route:"South"},students,[]),null);
  assert.equal(CDScoring.validatePortalAccount({name:"Driver One",role:"driver",route:"North"},students,[{id:"a1",role:"driver",name:"driver one"}]),null);
});
