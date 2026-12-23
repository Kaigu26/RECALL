"use strict";
// Quiz engine, storage and touch-friendly UI.
const $=id=>document.getElementById(id);
const hasOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
function clearChildren(el){
 if(typeof el.replaceChildren==="function"){el.replaceChildren();return}
 while(el.firstChild)el.removeChild(el.firstChild);
}
function focusSafe(el){
 if(!el)return;
 try{el.focus({preventScroll:true})}catch(e){try{el.focus()}catch(_){}}
}
// Hosted visits run entirely in memory. A downloaded copy can persist its own progress.
const DEMO = location.protocol !== "file:";
const DB="recall-sample-v1";
const BY_WORD=new Map(WORDS.map(w=>[w.w,w]));
// A parenthesized spelling variant already represented by the same base word
// shares one confidence label, while all original vocabulary records remain quiz-able.
const BASKET_ALIASES=new Map();
for(const w of WORDS){
 const base=w.w.match(/^(.+?)\s+\([^()]+\)$/)?.[1];
 if(base&&BY_WORD.has(base))BASKET_ALIASES.set(w.w,base);
}
const basketKey=w=>BASKET_ALIASES.get(w)||w;
const CORE_WORDS=WORDS.filter(w=>w.tier==="A"||w.tier==="B").sort((a,b)=>a.rank-b.rank);
const CORE_GROUPS=Array.from({length:Math.ceil(CORE_WORDS.length/30)},(_,i)=>CORE_WORDS.slice(i*30,i*30+30).map(w=>w.w));
const EXTENSION_WORDS=[...new Set([].concat(...EXTENSION_GROUPS))].map(w=>BY_WORD.get(w));
const ACTIVE_WORDS=WORDS.filter(w=>w.tier!=="legacy");
const NEW_FAMILIES=EXTENSION_WORDS.filter(w=>w.tier==="G"&&!hasOwn(RELATED_FORMS,w.w));
const POOLS=["all","core","extension","newfamilies","A","B","missed","recallbasket","confidentbasket"];
const groupList=pool=>pool==="core"?CORE_GROUPS:pool==="extension"?EXTENSION_GROUPS:null;
const clampGroup=(value,total)=>Math.max(1,Math.min(total,Number.isInteger(+value)?+value:1));
const todayKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
function datePlus(n){const d=new Date();d.setDate(d.getDate()+n);return todayKey(d)}
const initial=()=>({version:1,words:{},days:{},baskets:{recall:[],confident:[]},settings:{size:10,mode:"mixed",pool:"all",recall:false,scope:"mixed",from:1,to:1}});
let saveOk=true, recoveryRequired=false, hasStoredSnapshot=false, dataWarning="";
const isRecord=value=>value!==null&&typeof value==="object"&&!Array.isArray(value);
const validDay=d=>{
 if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
 const date=new Date(d+"T00:00:00Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===d;
};
function sampleState(){
 const s=initial();
 s.settings.recall=true;
 for(let d=0;d<3;d++)s.days[datePlus(-d)]=[8,7,3][d];
 WORDS.slice(0,12).forEach(({w},i)=>{
  const missed=i===0||i===2, run=missed?0:i>=9?3:1;
  s.words[w]={seen:Math.max(1,run),correct:run,missed,run,last:datePlus(i>=4?0:-1),
    due:datePlus(i<4?0:i>=9?7:1),dir:i%2?"wm":"mw"};
 });
 s.baskets.recall=["candid","frugal","dormant"];
 s.baskets.confident=["impartial","scarce","meticulous","bolster"];
 return s;
}
function readProgress(){
 if(DEMO)return sampleState();
 let raw;
 try{
  const probe="recall-sample-probe";localStorage.setItem(probe,"1");localStorage.removeItem(probe);
  raw=localStorage.getItem(DB);hasStoredSnapshot=raw!==null;
 }catch(e){saveOk=false;return initial()}
 if(raw===null)return initial();
 try{const notes=[];const parsed=normalise(JSON.parse(raw),notes);dataWarning=notes.join(" ");return parsed}
 catch(e){recoveryRequired=true;return initial()}
}
function normalise(raw,notes=[]){
 if(!isRecord(raw)||raw.version!==1||!isRecord(raw.words)||!isRecord(raw.days))throw new Error("Not a RECALL progress file.");
 if(raw.baskets!==undefined&&(!isRecord(raw.baskets)||["recall","confident"].some(k=>raw.baskets[k]!==undefined&&!Array.isArray(raw.baskets[k]))))throw new Error("Invalid basket data.");
 if(raw.settings!==undefined&&!isRecord(raw.settings))throw new Error("Invalid practice settings.");
 const cleaned=initial();
 const number=(n)=>Number.isFinite(n)?Math.max(0,Math.min(100000,Math.trunc(n))):0;
 for(const [key,value] of Object.entries(raw.words)){
  if(!BY_WORD.has(key)||!isRecord(value))continue;
  const seen=number(value.seen);if(seen===0)continue;
  const correct=Math.min(seen,number(value.correct)),missed=value.missed===true;
  cleaned.words[key]={seen,correct,run:missed?0:Math.min(correct,number(value.run)),missed,due:validDay(value.due)?value.due:todayKey(),last:validDay(value.last)?value.last:todayKey(),dir:value.dir==="wm"||value.dir==="mw"?value.dir:null};
 }
 for(const [key,value] of Object.entries(raw.days))if(validDay(key)&&Number.isFinite(value)&&value>0)cleaned.days[key]=Math.min(100000,Math.trunc(value));
 const baskets=raw.baskets||{};
 const cleanBasket=items=>Array.isArray(items)?[...new Set(items.filter(w=>typeof w==="string"&&BY_WORD.has(w)).map(basketKey))]:[];
 const recall=cleanBasket(baskets.recall),confident=cleanBasket(baskets.confident);
 const both=new Set(recall.filter(w=>confident.includes(w)));
 // Ambiguous historical labels are left unclassified instead of guessing Don't Recall.
 cleaned.baskets.recall=recall.filter(w=>!both.has(w));
 cleaned.baskets.confident=confident.filter(w=>!both.has(w));
 if(both.size){const names=[...both].slice(0,8).join(", ");notes.push(both.size+" conflicting basket label"+(both.size===1?" was":"s were")+" cleared: "+names+(both.size>8?", and others":"")+". Mark "+(both.size===1?"that word":"those words")+" again when you practise.");}
 const st=raw.settings||{};
 cleaned.settings={size:[10,20,30].includes(st.size)?st.size:10,mode:["mixed","wm","mw"].includes(st.mode)?st.mode:"mixed",pool:POOLS.includes(st.pool)?st.pool:"all",recall:st.recall===true,scope:["mixed","single","range"].includes(st.scope)?st.scope:"mixed",from:clampGroup(st.from,CORE_GROUPS.length),to:clampGroup(st.to,CORE_GROUPS.length)};
 const gs=groupList(cleaned.settings.pool);
 if(gs){cleaned.settings.from=clampGroup(cleaned.settings.from,gs.length);cleaned.settings.to=Math.max(cleaned.settings.from,clampGroup(cleaned.settings.to,gs.length));}
 return cleaned;
}
let state=readProgress(),session=null,screen="home";
function renderStorageNotice(){
 $("storageNotice").hidden=saveOk&&!recoveryRequired;
 $("recoverSave").hidden=!recoveryRequired;
 $("storageNoticeText").textContent=recoveryRequired?"The saved progress could not be read. It has not been overwritten. Import a valid backup, or explicitly save the progress currently in this tab.":"Progress can't be saved automatically in this browser. Export progress to save a backup before closing the tab.";
 $("dataNotice").hidden=!dataWarning;
 $("dataNotice").textContent=dataWarning;
}
// Refresh before every progress mutation so an older tab cannot overwrite
// changes saved by another tab in the meantime.
function syncLatest(){
 if(DEMO)return;
 if(!saveOk||recoveryRequired)return;
 let raw;
 try{raw=localStorage.getItem(DB)}catch(e){saveOk=false;renderStorageNotice();return}
 if(raw===null){if(hasStoredSnapshot){state=initial();hasStoredSnapshot=false;}return;}
 try{const notes=[];state=normalise(JSON.parse(raw),notes);hasStoredSnapshot=true;if(notes.length)dataWarning=notes.join(" ")}
 catch(e){recoveryRequired=true;renderStorageNotice();}
}
function persist(){
 if(DEMO)return true;
 if(recoveryRequired){renderStorageNotice();return false;}
 try{localStorage.setItem(DB,JSON.stringify(state));saveOk=true;hasStoredSnapshot=true}
 catch(e){saveOk=false}
 renderStorageNotice();return saveOk;
}
function updateSettings(change){syncLatest();change(state.settings);persist();updateHome();}
const shuffle=items=>{const a=items.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function dailyStreak(){let n=0, d=new Date();if(!state.days[todayKey(d)])d.setDate(d.getDate()-1);while(state.days[todayKey(d)]){n++;d.setDate(d.getDate()-1)}return n}
function progressFor(w){return state.words[w.w]}
function currentPool(){
 const {pool:p,scope,from,to}=state.settings, groups=groupList(p);
 if(groups){
  if(scope==="mixed")return p==="core"?CORE_WORDS:EXTENSION_WORDS;
  const first=clampGroup(from,groups.length), last=scope==="single"?first:Math.max(first,clampGroup(to,groups.length));
  return [...new Set([].concat(...groups.slice(first-1,last)))].map(w=>BY_WORD.get(w)).filter(Boolean);
 }
 return p==="all"?ACTIVE_WORDS:p==="newfamilies"?NEW_FAMILIES:p==="missed"?WORDS.filter(w=>progressFor(w)?.missed):p==="recallbasket"?state.baskets.recall.map(w=>BY_WORD.get(w)).filter(Boolean):p==="confidentbasket"?state.baskets.confident.map(w=>BY_WORD.get(w)).filter(Boolean):WORDS.filter(w=>w.tier===p);
}
function selectionName(){
 const {pool,scope,from,to}=state.settings;
 let name={all:"All words",core:"Core deck",extension:"Expansion deck",newfamilies:"New families",A:"Tier A",B:"Tier B",missed:"Mistakes",recallbasket:"Don’t recall",confidentbasket:"Confident"}[pool]||"Practice";
 const g=groupList(pool);
 if(g&&scope!=="mixed"){const start=clampGroup(from,g.length),end=scope==="single"?start:Math.max(start,clampGroup(to,g.length));name+=" · "+(start===end?"Group "+start:"Groups "+start+"–"+end);}
 else if(g)name+=" · Mixed groups";
 return name;
}
let poolOpen=false,groupEndpoint="from",groupGridPool=null,groupTiles=[];
function setPoolOpen(open){
 poolOpen=open;$("poolOptions").hidden=!open;$("poolPicker").setAttribute("aria-expanded",String(open));
}
function updatePoolControls(){
 const selected=state.settings.pool;
 document.querySelectorAll("[data-pool]").forEach(b=>{
  const active=b.dataset.pool===selected;b.setAttribute("aria-pressed",String(active));
  if(active)$("poolSelected").textContent=b.textContent;
 });
 setPoolOpen(poolOpen);
}
function chooseGroup(n){
 const pool=state.settings.pool, scope=state.settings.scope, endpoint=groupEndpoint;
 const gs=groupList(pool);if(!gs||scope==="mixed"||!Number.isInteger(n)||n<1||n>gs.length)return;
 if(scope==="range"&&endpoint==="to"&&n<state.settings.from)return;
 if(scope==="range"&&endpoint==="from")groupEndpoint="to";
 updateSettings(st=>{
  // Preserve the visible scope if progress was refreshed from another tab.
  st.pool=pool;st.scope=scope;
  if(scope==="single"||endpoint==="from"){st.from=n;st.to=Math.max(n,st.to)}
  else st.to=Math.max(st.from,n);
 });
}
function updateGroupControls(){
 const gs=groupList(state.settings.pool),st=state.settings;
 $("groupControls").hidden=!gs;
 if(!gs)return;
 st.from=clampGroup(st.from,gs.length);st.to=Math.max(st.from,clampGroup(st.to,gs.length));
 document.querySelectorAll("[data-scope]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.scope===st.scope)));
 $("groupRange").hidden=st.scope==="mixed";
 if(st.scope==="mixed")return;
 const isRange=st.scope==="range";
 if(!isRange)groupEndpoint="from";
 $("groupEndpoints").hidden=!isRange;
 $("fromNumber").textContent=String(st.from);$("toNumber").textContent=String(st.to);
 $("chooseFrom").setAttribute("aria-pressed",String(groupEndpoint==="from"));
 $("chooseTo").setAttribute("aria-pressed",String(groupEndpoint==="to"));
 $("gridLabel").textContent=!isRange?"Choose a group":groupEndpoint==="from"?"Choose the first group":"Choose the last group";
 if(groupGridPool!==st.pool){
  clearChildren($("groupGrid"));groupTiles=[];
  gs.forEach((words,i)=>{
   const b=document.createElement("button");b.type="button";b.className="group-tile";
   const n=i+1,unique=new Set(words).size;
   b.textContent=String(n);b.dataset.group=String(n);
   b.setAttribute("aria-label","Group "+n+" ("+unique+" words)");
   b.addEventListener("click",()=>chooseGroup(n));$("groupGrid").appendChild(b);groupTiles.push(b);
  });
  groupGridPool=st.pool;
 }
 const selected=groupEndpoint==="to"&&isRange?st.to:st.from;
 groupTiles.forEach((b,i)=>{
  const n=i+1;b.disabled=isRange&&groupEndpoint==="to"&&n<st.from;
  b.setAttribute("aria-pressed",String(n===selected));
  b.classList.toggle("in-range",isRange&&n>=st.from&&n<=st.to);
 });
 const count=currentPool().length;
 $("groupSelectionHint").textContent=(isRange&&st.from!==st.to?"Groups "+st.from+"–"+st.to:"Group "+st.from)+" selected · "+count+" unique words";
}
function basketFor(w){const key=basketKey(w);return state.baskets.recall.includes(key)?"recall":state.baskets.confident.includes(key)?"confident":null}
function renderBasket(){
 if(!session||screen!=="game")return;
 const w=session.questions[session.index].word.w, chosen=basketFor(w);
 for(const type of ["recall","confident"]){
  const b=$(type+"Toggle"), label=type==="recall"?"Don’t recall":"Confident", active=chosen===type;
  b.setAttribute("aria-pressed",String(active));
  b.textContent=active?"✓ "+label+" · Remove":label;
 }
}
function toggleBasket(type){
 if(screen!=="game"||!session||!["recall","confident"].includes(type))return;
 const w=basketKey(session.questions[session.index].word.w);
 // Respect the action the user saw (add vs. remove), even if another tab
 // updates the same word between the visible button and this click.
 const adding=basketFor(w)!==type;
 syncLatest();
 const prior=basketFor(w),name=type==="recall"?"Don’t recall":"Confident";
 if(adding){
  state.baskets.recall=state.baskets.recall.filter(x=>x!==w);
  state.baskets.confident=state.baskets.confident.filter(x=>x!==w);
  state.baskets[type].push(w);
 }else if(prior===type){
  state.baskets[type]=state.baskets[type].filter(x=>x!==w);
 }
 persist();renderBasket();
 $("basketStatus").textContent=adding?(prior===type?"Already in "+name+" basket.":prior?"Moved to "+name+" basket.":"Added to "+name+" basket."):prior===type?"Removed from "+name+" basket.":"Basket label changed in another tab; current label retained.";
}
function show(name){screen=name;for(const n of ["home","game","results"])$(n).hidden=n!==name;window.scrollTo(0,0);}
function updateHome(){
 const records=ACTIVE_WORDS.map(w=>progressFor(w)).filter(Boolean), today=todayKey();
 $("studied").textContent=records.length.toLocaleString()+" / "+ACTIVE_WORDS.length.toLocaleString();
 $("strongCount").textContent=records.filter(p=>p.run>=3).length.toLocaleString();
 $("dueCount").textContent=records.filter(p=>p.due<=today).length.toLocaleString();
 const streak=dailyStreak();
 $("dailyBadge").textContent=streak?streak+"-day streak":"Start a streak";
 document.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.size)===state.settings.size)));
 document.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===state.settings.mode)));
 const x=state.baskets.recall.length, y=state.baskets.confident.length;
 $("recallPool").textContent="Don’t recall basket ("+x+")";
 $("confidentPool").textContent="Confident basket ("+y+")";
 $("missedPool").textContent="Mistakes ("+WORDS.filter(w=>progressFor(w)?.missed).length+")";
 updatePoolControls();$("recall").checked=state.settings.recall;
 updateGroupControls();
 const eligible=currentPool();let count=eligible.length;
 $("sizeHint").textContent=count<state.settings.size&&count?"This set will use all "+count+" available words.":"";
 const details={core:"Choose a group or combine both groups.",extension:"Includes 30 words shared with the Core deck.",newfamilies:"Excludes shared words and related forms from the Core deck.",A:"The first 30 words in the Core deck.",B:"The second 30 words in the Core deck.",missed:"Your last answer to each of these words was incorrect.",recallbasket:"Words you flagged for more practice.",confidentbasket:"Words you marked as familiar."};
 $("poolHint").textContent=count?(details[state.settings.pool]||""):"This list is empty. Choose another deck or flag words during practice.";
 $("modeHint").textContent=state.settings.mode==="mixed"?"Practise in both directions.":state.settings.mode==="wm"?"See a word and choose its definition.":"See a definition and choose its word.";
 $("reviewRecall").textContent=x;
 $("reviewConfident").textContent=y;
 $("reviewMissed").textContent=records.filter(p=>p.missed).length;
 $("mastery").style.width=100*records.length/ACTIVE_WORDS.length+"%";
 $("start").disabled=count===0;
 $("start").textContent=count===0?"No words in this selection":"Start practice";
 renderStorageNotice();
}
function goHome(){poolOpen=false;show("home");updateHome()}
function selectWords(n){
 const pool=currentPool(), today=todayKey(), byRank=(a,b)=>a.rank-b.rank;
 const due=pool.filter(w=>progressFor(w)&&progressFor(w).due<=today).sort((a,b)=>Number(progressFor(b).missed)-Number(progressFor(a).missed)||progressFor(a).due.localeCompare(progressFor(b).due)||a.rank-b.rank);
 const unseen=pool.filter(w=>!progressFor(w));
 // A single group follows its source order. Mixed/range quizzes draw from the entire chosen set.
 const ranked=state.settings.pool==="A"||state.settings.pool==="B";
 const fresh=ranked?unseen.sort(byRank):groupList(state.settings.pool)&&state.settings.scope==="single"?unseen:shuffle(unseen);
 const later=pool.filter(w=>progressFor(w)&&progressFor(w).due>today).sort((a,b)=>progressFor(a).due.localeCompare(progressFor(b).due)||a.rank-b.rank);
 if(["missed","recallbasket","confidentbasket"].includes(state.settings.pool))return shuffle(pool).slice(0,n);
 // Keep some space for new ranked words, even if a large review backlog exists.
 const reserve=Math.min(fresh.length,Math.max(1,Math.floor(n*.3)));
 const first=due.slice(0,n-reserve);
 const result=[...first,...fresh.slice(0,n-first.length)];
 if(result.length<n)result.push(...due.slice(first.length,first.length+n-result.length));
 if(result.length<n)result.push(...later.slice(0,n-result.length));
 return shuffle(result.slice(0,n));
}
function cleanText(x){return x.toLowerCase().replace(/[^\p{L}\p{N} ]/gu," ").replace(/\s+/g," ").trim()}
function synParts(w){return new Set(w.s.split(/[,;\/]/).map(cleanText).filter(Boolean))}
const WORD_SIGNATURES=new Map(WORDS.map(w=>[w.w,{key:cleanText(w.w),meaning:cleanText(w.m),syn:synParts(w)}]));
function familyKey(w){return hasOwn(RELATED_FORMS,w)?RELATED_FORMS[w]:w}
function overlaps(a,b){
 if(basketKey(a.w)===basketKey(b.w)||familyKey(a.w)===familyKey(b.w))return true;
 if(a.c&&a.c===b.c)return true;
 const A=WORD_SIGNATURES.get(a.w),B=WORD_SIGNATURES.get(b.w);
 if(A.syn.has(B.key)||B.syn.has(A.key))return true;
 for(const x of A.syn)if(B.syn.has(x))return true;
 return A.meaning===B.meaning||A.key===B.key;
}
function createChoices(w,direction,preferredPool=ACTIVE_WORDS){
 const targetLen=direction==="wm"?w.m.length:w.w.length;
 const close=v=>Math.abs((direction==="wm"?v.m.length:v.w.length)-targetLen)<=Math.max(direction==="wm"?30:3,targetLen*.45);
 const choose=[],used=new Set([cleanText(direction==="wm"?w.m:w.w)]);
 function addFrom(pool){
  const available=shuffle(pool).filter(v=>v.w!==w.w&&!overlaps(w,v));
  for(const v of [...available.filter(close),...available]){
   const val=cleanText(direction==="wm"?v.m:v.w);
   if(used.has(val))continue;
   used.add(val);choose.push(v);if(choose.length===3)return;
  }
 }
 addFrom(preferredPool);
 // Only consult the full vocabulary if the current list cannot provide
 // three distinct, suitable distractors (e.g. a one-word review basket).
 if(choose.length<3&&preferredPool!==ACTIVE_WORDS)addFrom(ACTIVE_WORDS);
 return shuffle([w,...choose]);
}
function startSession(list=null){
 const words=list?shuffle(list):selectWords(state.settings.size);
 const choicePool=list?list:currentPool();
 if(!words.length)return;
 let mode=state.settings.mode;
 // Equal-sized direction groups where possible; favour reversing prior direction for the next review.
 const offset=Math.random()<.5?0:1;
 let directions=shuffle(words.map((_,i)=>(i+offset)%2?"wm":"mw"));
 if(mode==="mixed"){
  let left={wm:directions.filter(x=>x==="wm").length,mw:directions.filter(x=>x==="mw").length};
  directions=words.map(w=>{const preferred=progressFor(w)?.dir==="mw"?"wm":progressFor(w)?.dir==="wm"?"mw":null;const d=preferred&&left[preferred]>0?preferred:left.wm&&left.mw?(Math.random()<.5?"wm":"mw"):left.wm?"wm":"mw";left[d]--;return d;})
 }else directions=words.map(()=>mode);
 session={questions:words.map((w,i)=>({word:w,direction:directions[i],options:createChoices(w,directions[i],choicePool)})),source:list?"Retry missed words":selectionName(),recallFirst:state.settings.recall,index:0,correct:0,streak:0,best:0,wrong:[],answered:false,revealed:!state.settings.recall};
 show("game");renderQuestion();
}
function renderQuestion(){
 const q=session.questions[session.index], w=q.word, n=session.questions.length;
 session.answered=false;session.revealed=!session.recallFirst;
 $("sessionSource").textContent=session.source;
 $("qCount").textContent="Question "+(session.index+1)+" of "+n;
 updateBar();updateScore();
 $("qType").textContent=q.direction==="wm"?"Choose the meaning":"Choose the word";
 $("prompt").className="prompt "+(q.direction==="wm"?"word":"meaning");
 $("prompt").textContent=q.direction==="wm"?w.w:w.m;
 $("game").scrollIntoView?.({block:"start"});
 window.scrollTo(0,0);
 $("basketStatus").textContent="";renderBasket();
 $("feedback").hidden=true;$("feedback").classList.remove("bad");$("nextRow").hidden=true;
 clearChildren($("answers"));$("answers").hidden=!session.revealed;$("revealPanel").hidden=session.revealed;
 q.options.forEach((option,i)=>{
  const b=document.createElement("button");b.className="answer";b.dataset.word=option.w;
  const key=document.createElement("span");key.className="key";key.setAttribute("aria-hidden","true");key.textContent=i+1;
  const label=document.createElement("span");label.textContent=q.direction==="wm"?option.m:option.w;
  b.append(key,label);b.addEventListener("click",()=>answer(option.w));$("answers").append(b);
 });
 focusSafe($("prompt"));
}
function updateScore(){$("score").textContent=session.correct+" correct";$("streak").textContent=session.streak+" in a row"}
function updateBar(){const pct=100*(session.index+(session.answered?1:0))/session.questions.length;$("progressFill").style.width=pct+"%";document.querySelector(".progress-track").setAttribute("aria-valuenow",Math.round(pct))}
function revealChoices(){if(screen!=="game"||!session||session.answered||session.revealed)return;session.revealed=true;$("revealPanel").hidden=true;$("answers").hidden=false;focusSafe($("answers").querySelector("button"))}
function setDetail(id,label,value){const p=$(id);clearChildren(p);p.hidden=!value;if(value){const b=document.createElement("span");b.className="label";b.textContent=label;p.append(b,document.createTextNode(value))}}
function record(w,correct,direction){
 syncLatest();
 const p=progressFor(w)||{seen:0,correct:0,run:0,missed:false,due:todayKey(),last:todayKey(),dir:null};
 const sameDay=p.last===todayKey();
 p.seen++;p.last=todayKey();p.dir=direction;
 if(correct){p.correct++;p.missed=false;if(!sameDay||p.run===0){p.run++;const intervals=[1,3,7,14,30];p.due=datePlus(intervals[Math.min(p.run-1,intervals.length-1)])}}
 else{p.run=0;p.missed=true;p.due=todayKey()}
 // Repeated same-day correct attempts count as practice without advancing the spacing schedule.
 state.words[w.w]=p;state.days[todayKey()]=(state.days[todayKey()]||0)+1;persist();
}
function answer(selected){
 if(screen!=="game"||session.answered||!session.revealed)return;
 const q=session.questions[session.index], w=q.word;
 if(!q.options.some(v=>v.w===selected))return;
 const correct=selected===w.w;
 session.answered=true;
 if(correct){session.correct++;session.streak++;session.best=Math.max(session.best,session.streak)}else{session.streak=0;session.wrong.push(w)}
 record(w,correct,q.direction);updateScore();updateBar();
 for(const b of $("answers").querySelectorAll("button")){
  b.disabled=true;if(b.dataset.word===w.w){b.classList.add("correct");b.querySelector(".key").textContent="✓"}
  else if(b.dataset.word===selected){b.classList.add("wrong");b.querySelector(".key").textContent="×"}else b.classList.add("dim");
 }
 $("feedback").hidden=false;$("feedback").classList.toggle("bad",!correct);
 $("feedbackTitle").textContent=correct?"Correct!":"Not quite";
 setDetail("definition",w.w+" — ",w.m);
 setDetail("example","Example: ",w.e);setDetail("synonyms","Synonyms: ",w.s);setDetail("antonyms","Antonyms: ",w.a);
 $("dictionaryRef").hidden=!w.mw;
 if(w.mw)$("dictionaryLink").href=w.mw;else $("dictionaryLink").removeAttribute("href");
 $("nextRow").hidden=false;$("next").textContent=session.index===session.questions.length-1?"See results":"Next question";
 focusSafe($("next"));
}
function nextQuestion(){
 if(screen!=="game"||!session.answered)return;
 if(session.index+1===session.questions.length){endSession();return}
 session.index++;renderQuestion();
}
function endSession(){
 const n=session.questions.length, accuracy=Math.round(100*session.correct/n);
 $("resultTitle").textContent=accuracy===100?"Perfect set!":"Session complete!";
 $("resultScore").textContent=accuracy+"%";
 $("resultSubtitle").textContent="You answered "+session.correct+" out of "+n+" correctly.";
 $("rCorrect").textContent=session.correct;$("rIncorrect").textContent=session.wrong.length;$("rStreak").textContent=session.best;
 $("reviewList").hidden=session.wrong.length===0;clearChildren($("reviewItems"));
 for(const w of session.wrong){const item=document.createElement("div");item.className="reviewitem";const word=document.createElement("strong"), m=document.createElement("span");word.textContent=w.w;m.textContent=w.m;item.append(word,m);$("reviewItems").append(item)}
 $("retry").hidden=session.wrong.length===0;
 $("basketSummary").textContent="Don’t recall: "+state.baskets.recall.length+"  ·  Confident: "+state.baskets.confident.length;
 $("dailyBadge").textContent=dailyStreak()+"-day streak";
 show("results");focusSafe(session.wrong.length?$("retry"):$("again"));
}
document.querySelectorAll("[data-size]").forEach(b=>b.addEventListener("click",()=>updateSettings(st=>{st.size=Number(b.dataset.size)})));
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>updateSettings(st=>{st.mode=b.dataset.mode})));
$("poolPicker").addEventListener("click",()=>setPoolOpen(!poolOpen));
document.querySelectorAll("[data-pool]").forEach(b=>b.addEventListener("click",()=>{
 const value=b.dataset.pool;poolOpen=false;groupEndpoint="from";
 updateSettings(st=>{st.pool=value;st.scope="mixed";st.from=1;st.to=1});
}));
document.querySelectorAll("[data-scope]").forEach(b=>b.addEventListener("click",()=>{
 const value=b.dataset.scope;groupEndpoint="from";
 updateSettings(st=>{st.scope=value});
}));
$("chooseFrom").addEventListener("click",()=>{groupEndpoint="from";updateGroupControls()});
$("chooseTo").addEventListener("click",()=>{groupEndpoint="to";updateGroupControls()});
$("recall").addEventListener("change",e=>{const checked=e.target.checked;updateSettings(st=>{st.recall=checked})});
$("start").addEventListener("click",()=>{if(screen==="home")startSession()});
$("recallToggle").addEventListener("click",()=>toggleBasket("recall"));
$("confidentToggle").addEventListener("click",()=>toggleBasket("confident"));

$("exit").addEventListener("click",()=>{if(confirm("Leave this set? Your answers will count, but you won’t be able to resume this set.")){session=null;goHome()}});
$("reveal").addEventListener("click",revealChoices);
$("next").addEventListener("click",nextQuestion);
$("retry").addEventListener("click",()=>{if(screen==="results"&&session?.wrong.length)startSession(session.wrong)});
$("again").addEventListener("click",()=>{if(screen!=="results")return;if(currentPool().length)startSession();else goHome()});
$("homeBtn").addEventListener("click",goHome);
$("export").addEventListener("click",()=>{if(DEMO)return;const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});const u=URL.createObjectURL(blob);const a=document.createElement("a");a.download="RECALL_sample_"+todayKey()+".json";a.href=u;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)});
$("import").addEventListener("click",()=>{if(!DEMO)$("importFile").click()});
$("recoverSave").addEventListener("click",()=>{
 if(DEMO||!recoveryRequired||!confirm("Replace the unreadable saved progress with the progress currently in this tab? Export anything you want to keep first."))return;
 // Best-effort preserve the unreadable raw backup before explicitly replacing it.
 try{const raw=localStorage.getItem(DB);if(raw!==null)localStorage.setItem(DB+"-recovery",raw)}catch(e){}
 recoveryRequired=false;persist();updateHome();
});
$("importFile").addEventListener("change",async e=>{
 if(DEMO)return;
 const f=e.target.files[0];e.target.value="";if(!f)return;
 try{
  const notes=[],imported=normalise(JSON.parse(await f.text()),notes);
  if(screen!=="home"){alert("Return to home and import again after finishing the set.");return;}
  if(confirm("Replace the current progress with this backup?")){
   state=imported;poolOpen=false;groupEndpoint="from";recoveryRequired=false;dataWarning=notes.join(" ");
   const saved=persist();updateHome();
   alert((saved?"Progress imported.":"Progress imported into this tab. Automatic saving is unavailable; export a new backup.")+(notes.length?" "+notes.join(" "):""));
  }
 }catch(e){alert("Could not import this progress file. Choose a valid game backup. Your existing progress is unchanged.")}
});
window.addEventListener("storage",e=>{
 if(DEMO||(e.key!==DB&&e.key!==null))return;
 syncLatest();
 if(screen==="home")updateHome();
 else if(screen==="game"){renderBasket();renderStorageNotice();}
 else if(screen==="results"){$("basketSummary").textContent="Don’t recall: "+state.baskets.recall.length+"  ·  Confident: "+state.baskets.confident.length;renderStorageNotice();}
});
document.addEventListener("keydown",e=>{
 if(e.key==="Escape"&&poolOpen){setPoolOpen(false);focusSafe($("poolPicker"));return}
 if(screen!=="game"||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==="Enter"&&["reset","recallToggle","confidentToggle","exit","recoverSave"].includes(e.target?.id))return;
 if(e.key==="Enter"&&!session.revealed){e.preventDefault();revealChoices();return}
 if(e.key==="Enter"&&session.answered){e.preventDefault();nextQuestion();return}
 if(!session.answered&&session.revealed&&/^[1-4]$/.test(e.key)){e.preventDefault();$("answers").children[Number(e.key)-1]?.click()}
});
// Review shortcuts select the same pools as the deck picker.
document.querySelectorAll("[data-review]").forEach(button=>button.addEventListener("click",()=>{
 const pool=button.dataset.review;
 setPoolOpen(false);
 updateSettings(st=>{st.pool=pool;st.scope="mixed";st.from=1;st.to=1});
 if(currentPool().length)startSession();
 else focusSafe($("poolPicker"));
}));
$("offlineTools").hidden=DEMO;
$("demoTools").hidden=!DEMO;
$("demoNote").hidden=!DEMO;
$("reset").addEventListener("click",()=>{
 if(!DEMO)return;
 state=sampleState();session=null;groupEndpoint="from";goHome();
 $("resetStatus").textContent="Demo reset";
 setTimeout(()=>{$("resetStatus").textContent="";},1800);
});
goHome();
