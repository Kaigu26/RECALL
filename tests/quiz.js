const {createApp,assert}=require('./harness.js');
const app=createApp();
app.run(`
function setSettings(v){Object.assign(state.settings,v);persist();goHome()}
let draws=0,questionTests=0,answerTests=0,groupTests=0,scenarios=0;
for(const p of ['core','extension']){
 const gs=groupList(p);
 for(let i=1;i<=gs.length;i++)for(let j=i;j<=gs.length;j++){
  Object.assign(state.settings,{pool:p,scope:'range',from:i,to:j});
  const expected=[...new Set(gs.slice(i-1,j).flat())];
  assert.deepEqual(currentPool().map(w=>w.w),expected);groupTests++;
  for(const n of [10,20,30]){
   const chosen=selectWords(n);assert.equal(chosen.length,Math.min(n,expected.length));assert.equal(new Set(chosen.map(w=>w.w)).size,chosen.length);assert(chosen.every(w=>expected.includes(w.w)));draws++;
  }
 }
}
console.log("PASS group ranges:",groupTests,"set draws:",draws);
for(const w of ACTIVE_WORDS){
 for(const dir of ["wm","mw"]){
  const choices=createChoices(w,dir);
  assert.equal(choices.length,4,w.w+" "+dir);assert.equal(choices.filter(v=>v.w===w.w).length,1);
  const labels=choices.map(v=>cleanText(dir==="wm"?v.m:v.w));
  assert.equal(new Set(labels).size,4);assert(choices.filter(v=>v.w!==w.w).every(v=>!overlaps(w,v)));
  questionTests++;
 }
}
console.log("PASS all",questionTests,"word/direction question combinations");
for(const p of ["all","core","extension","newfamilies","A","B","missed","recallbasket","confidentbasket"]){
 for(const size of [10,20,30])for(const mode of ["mixed","wm","mw"])for(const recall of [false,true]){
  state=initial();
  if(p==="missed")for(const w of ACTIVE_WORDS.slice(0,40))state.words[w.w]={seen:1,correct:0,run:0,missed:true,last:todayKey(),due:todayKey(),dir:'wm'};
  if(p==="recallbasket"||p==="confidentbasket")state.baskets[p==="recallbasket"?"recall":"confident"]=ACTIVE_WORDS.slice(0,40).map(w=>basketKey(w.w));
  setSettings({pool:p,scope:"mixed",size,mode,recall});
  const expected=currentPool().map(w=>w.w);
  startSession();
  const actual=Math.min(size,expected.length);assert.equal(session.questions.length,actual);
  assert.equal(new Set(session.questions.map(q=>q.word.w)).size,actual);
  assert(session.questions.every(q=>expected.includes(q.word.w)&&q.options.length===4));
  if(mode==="mixed")assert.equal(session.questions.filter(q=>q.direction==="wm").length,actual/2);
  else assert(session.questions.every(q=>q.direction===mode));
  const b0=JSON.stringify(state.baskets);
  for(let i=0;i<actual;i++){
   const q=session.questions[i], before=session.correct;
   if(recall){assert(!session.revealed);answer(q.word.w);assert(!session.answered);revealChoices();}
   answer('not a real answer');assert(!session.answered);
   const selected=i%3===0?q.options.find(v=>v.w!==q.word.w).w:q.word.w;
   answer(selected);const expectedCorrect=selected===q.word.w?before+1:before;assert.equal(session.correct,expectedCorrect);
   const oldSeen=progressFor(q.word).seen;answer(q.word.w);assert.equal(progressFor(q.word).seen,oldSeen);
   assert.equal(JSON.stringify(state.baskets),b0,"ordinary grading should never modify baskets");
   nextQuestion();answerTests++;
  }
  assert.equal(screen,'results');assert.equal(session.wrong.length,Math.ceil(actual/3));assert.equal(session.correct,actual-session.wrong.length);
  assert.equal($("rCorrect").textContent,String(session.correct));assert.equal($("rIncorrect").textContent,String(session.wrong.length));
  scenarios++;
 }
}
console.log("PASS full sessions:",scenarios,"graded scenarios:",answerTests);
state=initial();persist();goHome();
const expected=new Map();
let fuzzCount=0;
for(let i=0;i<1000;i++){
 const w=ACTIVE_WORDS[(i*113)%ACTIVE_WORDS.length];const key=basketKey(w.w);
 startSession([w]);const type=i%3===0?'confident':'recall';
 const previously=expected.get(key);
 toggleBasket(type);
 if(previously===type)expected.delete(key);else expected.set(key,type);
 assert.equal(basketFor(w.w),expected.get(key)||null);
 assert(!state.baskets.recall.some(x=>state.baskets.confident.includes(x)));
 if(i%7===0){toggleBasket(type);if(expected.get(key)===type)expected.delete(key);else expected.set(key,type)}
 assert.equal(state.baskets.recall.length,[...expected.values()].filter(x=>x==='recall').length);
 assert.equal(state.baskets.confident.length,[...expected.values()].filter(x=>x==='confident').length);
 if(i%31===0){state=readProgress();assert.equal(state.baskets.recall.length,[...expected.values()].filter(x=>x==='recall').length)}
 fuzzCount++;
}
console.log("PASS",fuzzCount,"basket transition fuzz cases, reload consistency, no duplicates/conflicts");
state=initial();persist();
const specimen=BY_WORD.get('lucid');
for(const [i,n] of [1,3,7,14,30,30].entries()){
 if(i){state.words[specimen.w].last=datePlus(-1);persist()}
 record(specimen,true,'wm');assert.equal(progressFor(specimen).due,datePlus(n));assert.equal(progressFor(specimen).run,i+1);
 const last=progressFor(specimen).due;record(specimen,true,'mw');assert.equal(progressFor(specimen).due,last);assert.equal(progressFor(specimen).run,i+1);
}
record(specimen,false,'wm');assert.equal(progressFor(specimen).run,0);assert.equal(progressFor(specimen).due,todayKey());assert(progressFor(specimen).missed);assert(!state.baskets.recall.includes(specimen.w));
record(specimen,true,'mw');assert.equal(progressFor(specimen).run,1);assert(!progressFor(specimen).missed);
console.log("PASS spacing intervals, same-day repeats, missed-word reset and re-learning");
const badSources=[null,[],{version:2,words:{},days:{}},{version:1,words:[],days:{}},{version:1,words:{},days:[]},{version:1,words:{},days:{},baskets:{recall:"oops"}},{version:1,words:{},days:{},settings:[]}];for(const raw of badSources)assert.throws(()=>normalise(raw));
const warnings=[];
const cleaned=normalise({version:1,words:{lucid:{seen:1,correct:100,run:20,missed:"false",due:"2026-02-30",last:"2026-99-99"},unknown:{seen:2}},days:{"2026-02-30":2},baskets:{recall:['lucid','lucid','fake',42,'unknown'],confident:['lucid','unknown']},settings:{scope:'range',pool:'extension',from:68,to:1,size:99,recall:'false'}},warnings);
assert.equal(cleaned.baskets.recall.length,0);assert.equal(cleaned.baskets.confident.length,0);assert(warnings.length);assert.equal(cleaned.settings.from,2);assert.equal(cleaned.settings.to,2);assert.equal(cleaned.settings.size,10);assert.equal(cleaned.settings.recall,false);assert.equal(cleaned.words.lucid.correct,1);assert.equal(cleaned.words.lucid.missed,false);assert.equal(cleaned.words.lucid.due,todayKey());assert.equal(Object.keys(cleaned.days).length,0);assert(!cleaned.words.unknown);
console.log("PASS malformed backup rejection, invalid date/count normalization, unknown-word and conflict removal");
`);
const shared=new Map(),a=createApp(shared),b=createApp(shared);
a.run("startSession([BY_WORD.get('lucid')]);toggleBasket('recall')");
b.run("startSession([BY_WORD.get('lucid')]);toggleBasket('confident')");
a.run("toggleBasket('recall')"); // stale 'remove recall' must not remove B's newer confident classification
assert.deepEqual(JSON.parse(shared.get('recall-sample-v1')).baskets,{recall:[],confident:['lucid']});
a.run("startSession([BY_WORD.get('wary')]);toggleBasket('recall');answer('wary')");
b.run("startSession([BY_WORD.get('lucid')]);answer('lucid')");
assert.deepEqual(JSON.parse(shared.get('recall-sample-v1')).baskets,{recall:['wary'],confident:['lucid']});
assert.equal(Object.keys(JSON.parse(shared.get('recall-sample-v1')).words).length,2);
console.log('PASS multi-tab stale state, stale click intention, progress read-before-write');
const corrupted=new Map([['recall-sample-v1','{invalid!']]),c=createApp(corrupted);
c.run("startSession([BY_WORD.get('lucid')]);answer('lucid');toggleBasket('recall')");
assert.equal(corrupted.get('recall-sample-v1'),'{invalid!');assert(c.run('recoveryRequired'));
c.els.get('recoverSave').click();assert.equal(corrupted.get('recall-sample-v1-recovery'),'{invalid!');assert(JSON.parse(corrupted.get('recall-sample-v1')).baskets.recall.includes('lucid'));
console.log('PASS unreadable save preserved; explicit recovery retains evidence and new progress');
const denied=createApp(new Map(),{deny:true});denied.run("startSession([BY_WORD.get('lucid')]);answer('lucid');toggleBasket('recall');assert(!saveOk);assert.equal(basketFor('lucid'),'recall');assert.equal(session.correct,1);assert.equal($('storageNotice').hidden,false)");
console.log('PASS storage-disabled browser continues in memory with warning');
