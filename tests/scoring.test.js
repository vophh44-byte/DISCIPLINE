const test=require("node:test");const assert=require("node:assert/strict");require("../scoring.js");
test("students begin at 100 and deductions reduce the score",()=>assert.equal(CDScoring.calculate([{kind:"deduction",marks:5}]),95));
test("rewards increase the score",()=>assert.equal(CDScoring.calculate([{kind:"reward",marks:4}]),100));
test("scores clamp between zero and one hundred",()=>{assert.equal(CDScoring.calculate([{kind:"deduction",marks:150}]),0);assert.equal(CDScoring.calculate([{kind:"reward",marks:150}]),100)});
test("weekly period starts Monday",()=>assert.equal(CDScoring.weekStart("2026-12-12"),"2026-12-07"));
test("weekly period ends six days after Monday",()=>assert.equal(CDScoring.weekEnd("2026-12-07"),"2026-12-13"));