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