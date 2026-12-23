const fs=require('fs'),vm=require('vm'),assert=require('assert');
const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const vocabulary=fs.readFileSync(path.join(__dirname,'../demo/sample.js'),'utf8');
const code=fs.readFileSync(path.join(__dirname,'../app/game.js'),'utf8');
function createApp(store=new Map(),options={}){
 class El{
  constructor(){this.children=[];this.dataset={};this.style={};this.attributes={};this.hidden=false;this.handlers={};this.classList={add(){},remove(){},toggle(){}}}
  addEventListener(k,h){this.handlers[k]=h} setAttribute(k,v){this.attributes[k]=v} removeAttribute(k){delete this.attributes[k]} replaceChildren(...c){this.children=c} append(...c){this.children.push(...c)} appendChild(c){this.children.push(c);return c} querySelectorAll(){return this.children.filter(c=>c instanceof El)} querySelector(){return this.children.find(c=>c instanceof El)} focus(){} click(){if(!this.disabled)this.handlers.click?.()} remove(){}
 }
 const alerts=[],downloads=[];let downloadedBlob=null;
 const els=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new El()]));
 const sizes=[10,20,30].map(size=>Object.assign(new El(),{dataset:{size:String(size)}}));const modes=['mixed','wm','mw'].map(mode=>Object.assign(new El(),{dataset:{mode}}));const prog=new El();
 const pools=[...html.matchAll(/<button[^>]*data-pool="([^"]+)"([^>]*)>([^<]+)<\/button>/g)].map(m=>{const id=/id="([^"]+)"/.exec(m[2]);return Object.assign(id?els.get(id[1]):new El(),{dataset:{pool:m[1]},textContent:m[3]})});
 const scopes=['mixed','single','range'].map(scope=>Object.assign(new El(),{dataset:{scope}}));
 const reviews=[...html.matchAll(/data-review="([^"]+)"/g)].map(m=>Object.assign(new El(),{dataset:{review:m[1]}}));
 const events={},windowEvents={};
 const document={getElementById:id=>els.get(id),querySelectorAll:q=>q==='[data-size]'?sizes:q==='[data-mode]'?modes:q==='[data-pool]'?pools:q==='[data-scope]'?scopes:q==='[data-review]'?reviews:[],querySelector:()=>prog,createElement:tag=>{const el=new El();if(tag==="a"){el.click=()=>downloads.push({name:el.download,href:el.href})}return el},body:new El(),createTextNode:v=>v,addEventListener(k,h){events[k]=h}};
 const localStorage={getItem(k){if(options.deny)throw Error("storage denied");return store.get(k)||null},setItem(k,v){if(options.deny)throw Error("storage denied");store.set(k,v)},removeItem(k){if(options.deny)throw Error("storage denied");store.delete(k)}};
 const ctx=vm.createContext({location:{protocol:options.hosted?"https:":"file:"},document,localStorage,window:{scrollTo(){},addEventListener(k,h){windowEvents[k]=h}},console,confirm:()=>options.confirm!==false,alert:x=>alerts.push(x),assert,Intl,Date,Math,Blob,URL:{createObjectURL:b=>{downloadedBlob=b;return "blob:qa"},revokeObjectURL(){}},setTimeout:()=>{}});
 vm.runInContext(vocabulary,ctx);vm.runInContext(code,ctx);
 return {run:s=>vm.runInContext(s,ctx),events,windowEvents,els,store,sizes,modes,pools,scopes,reviews,alerts,downloads,blob:()=>downloadedBlob};
}
module.exports={createApp,assert};
