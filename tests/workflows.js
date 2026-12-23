const {createApp,assert}=require('./harness.js');
(async()=>{
const app=createApp();
const pool=p=>{app.els.get('poolPicker').click();assert.equal(app.els.get('poolOptions').hidden,false);app.pools.find(b=>b.dataset.pool===p).click();assert.equal(app.els.get('poolOptions').hidden,true);assert.equal(app.run('state.settings.pool'),p)};
const scope=s=>app.scopes.find(b=>b.dataset.scope===s).click();
const tile=n=>app.els.get('groupGrid').children[n-1];
assert.deepEqual(app.pools.map(b=>b.dataset.pool),Array.from(app.run('POOLS')));
for (const name of ['core','extension']) {
 pool(name);scope('single');
 assert.equal(app.els.get('groupRange').hidden,false);
 assert.equal(app.els.get('groupGrid').children.length,2);
 for(let n=1;n<=2;n++){
  const b=tile(n);b.click();assert.strictEqual(tile(n),b);
  assert.equal(b.attributes['aria-pressed'],'true');
  assert.equal(app.run('state.settings.from'),n);
  assert.equal(app.run('currentPool().length'),30);
  app.sizes[2].click();app.els.get('start').click();
  assert.equal(app.run('session.questions.length'),30);
  assert(app.run('session.questions.every(q=>groupList(state.settings.pool)[state.settings.from-1].includes(q.word.w))'));
  app.els.get('exit').click();
 }
}
pool('newfamilies');assert(app.els.get('groupControls').hidden);
assert.equal(app.run("currentPool().length"),28);
assert(app.run("currentPool().every(w=>w.tier==='G'&&!Object.hasOwn(RELATED_FORMS,w.w))"));
pool('extension');scope('range');tile(2).click();assert(tile(1).disabled);
app.els.get('chooseFrom').click();tile(1).click();tile(2).click();
assert.equal(app.run('state.settings.from'),1);assert.equal(app.run('state.settings.to'),2);
console.log('PASS deck picker, individual groups, related forms and range endpoints.');
app.sizes[1].click();app.modes[2].click();app.els.get('recall').handlers.change({target:{checked:true}});
assert.equal(app.run('currentPool().length'),60);assert.equal(app.run('state.settings.size'),20);assert.equal(app.run('state.settings.mode'),'mw');assert(app.run('state.settings.recall'));
app.els.get('start').click();assert.equal(app.run('session.questions.length'),20);
let prevented=0;const press=(key,id='prompt')=>app.events.keydown({key,target:{id},preventDefault(){prevented++}});
press('1');assert.equal(app.run('session.answered'),false);
press('Enter');assert(app.run('session.revealed'));
const first=app.run('session.questions[0].word.w');
app.els.get('recallToggle').click();assert.equal(app.run('basketFor(session.questions[0].word.w)'),'recall');
const index=app.run('session.questions[0].options.findIndex(x=>x.w===session.questions[0].word.w)')+1;
press(String(index));assert.equal(app.run('session.correct'),1);
const before=prevented;press('Enter','recallToggle');assert.equal(prevented,before); // native Enter on basket buttons is not hijacked
press('Enter','next');assert.equal(app.run('session.index'),1);
assert.equal(app.run('session.revealed'),false);
app.els.get('exit').click();assert.equal(app.run('screen'),'home');assert.equal(app.run('session'),null);
assert.equal(app.run('Object.keys(state.words).length'),1);
app.els.get('export').click();assert.equal(app.downloads.length,1);assert(app.downloads[0].name.startsWith('RECALL_sample_'));const backup=JSON.parse(await app.blob().text());assert.equal(backup.baskets.recall.length,1);assert.equal(backup.words[first].seen,1);
console.log('PASS actual settings, groups, buttons, keyboard, exit, and JSON export handlers.');
const invalidBefore=app.store.get('recall-sample-v1');await app.els.get('importFile').handlers.change({target:{files:[{text:async()=>'{notJSON}'}],value:'test.json'}});assert.equal(app.store.get('recall-sample-v1'),invalidBefore);assert(app.alerts.at(-1).includes('existing progress is unchanged'));
const backup2={version:1,words:{},days:{},baskets:{recall:['lucid','lucid','invalid'],confident:['lucid','wary']},settings:{pool:'confidentbasket',size:10}};
await app.els.get('importFile').handlers.change({target:{files:[{text:async()=>JSON.stringify(backup2)}],value:'test.json'}});assert.equal(app.run('state.baskets.recall.length'),0);assert.equal(app.run('state.baskets.confident[0]'),'wary');assert(app.alerts.at(-1).includes('lucid'));assert.equal(app.run('currentPool().length'),1);
app.els.get('start').click();assert.equal(app.run('session.questions[0].word.w'),'wary');assert.equal(app.run('session.questions[0].options.length'),4);
app.els.get('confidentToggle').click();assert.equal(app.run('state.baskets.confident.length'),0);app.run('answer("wary");nextQuestion()');app.els.get('again').click();assert.equal(app.run('screen'),'home');assert(app.els.get('start').disabled);
console.log('PASS backup import, conflicting labels reported by name, empty-after-removal handling, and fallback options.');
const cancel=createApp(new Map(),{confirm:false});
cancel.els.get('start').click();cancel.els.get('exit').click();assert.equal(cancel.run('screen'),'game');
cancel.run('goHome()');await cancel.els.get('importFile').handlers.change({target:{files:[{text:async()=>JSON.stringify(backup2)}],value:'test.json'}});assert.equal(cancel.run('state.baskets.confident.length'),0);
console.log('PASS canceled exit and canceled import leave the game/progress unchanged.');
const race=createApp();let resolveFile;
const pending=race.els.get('importFile').handlers.change({target:{files:[{text:()=>new Promise(r=>resolveFile=r)}],value:'test.json'}});
race.els.get('start').click();resolveFile(JSON.stringify(backup2));await pending;assert.equal(race.run('screen'),'game');assert.equal(race.run('state.baskets.confident.length'),0);assert(race.alerts.at(-1).includes('Return to home'));
console.log('PASS pending import cannot replace state during a quiz.');
})().catch(e=>{console.error(e);process.exitCode=1});

const demo=createApp(new Map(),{hosted:true});
assert.equal(demo.run('DEMO'),true);
assert(demo.els.get('offlineTools').hidden);
assert.equal(demo.run('ACTIVE_WORDS.length'),90);
assert.equal(demo.run('new Set(WORDS.map(w=>w.w)).size'),90);
assert(demo.run('WORDS.every(w=>w.w&&w.m&&w.e&&w.s&&w.a)'));
for (const button of demo.reviews){
  const before=demo.run('JSON.stringify(state)');
  button.click();assert.equal(demo.run('screen'),'game');
  assert(demo.run('session.questions.every(q=>currentPool().includes(q.word))'));
  demo.run('revealChoices();answer(session.questions[0].word.w);toggleBasket("recall")');
  demo.els.get('reset').click();
  assert.equal(demo.run('JSON.stringify(state)'),before);
}
assert.equal(demo.store.size,0);
console.log('PASS demo isolation, quick review shortcuts and reset.');

// A correct guess must survive in the self-assessed list, while Retry
// should contain only the other word, which was answered incorrectly.
const walkthrough = createApp(new Map(), {hosted:true});
const run = walkthrough.run;
walkthrough.reviews.find(button=>button.dataset.review==='missed').click();
const guessed = run('session.questions[0].word.w');
const missed = run('session.questions[1].word.w');
walkthrough.els.get('recallToggle').click();
run('revealChoices(); answer(session.questions[0].word.w); nextQuestion()');
run('revealChoices(); answer(session.questions[1].options.find(w=>w.w!==session.questions[1].word.w).w); nextQuestion()');
assert.equal(run('screen'),'results');
assert.equal(run('session.correct'),1);
assert.equal(run('state.baskets.recall.length'),4);
assert(run('state.baskets.recall').includes(guessed));
walkthrough.els.get('retry').click();
assert.equal(run('session.questions.length'),1);
assert.equal(run('session.questions[0].word.w'),missed);
run('revealChoices(); answer(session.questions[0].word.w); nextQuestion()');
walkthrough.els.get('homeBtn').click();
assert.equal(Number(walkthrough.els.get('reviewMissed').textContent),0);
assert.equal(Number(walkthrough.els.get('reviewRecall').textContent),4);
console.log('PASS a correct guess stays flagged and a successful retry clears the mistake.');
