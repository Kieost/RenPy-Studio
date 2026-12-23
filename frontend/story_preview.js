/* studio-ui-revision: 0.3.12 */
/* Click-through scene rehearsal. This is a literal, read-only simulation,
   not a Ren'Py interpreter. The selected dialogue remains the editing cursor. */
let storyPreview=null,storySelecting=false;
const storyReduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
const storyValid=p=>storyPreview===p&&!p.abort.signal.aborted&&p.epoch===projectEpoch&&p.path===activePath;
function storyAlive(p){if(!storyValid(p))throw new Error("preview cancelled");}
function storyWait(p,promise){
  return new Promise((resolve,reject)=>{
    if(!storyValid(p)){reject(new Error("preview cancelled"));return;}
    const abort=()=>reject(new Error("preview cancelled"));
    p.abort.signal.addEventListener("abort",abort,{once:true});
    Promise.resolve(promise).then(resolve,reject).finally(()=>p.abort.signal.removeEventListener("abort",abort));
  });
}
function storyDelay(p,ms){
  let timer;return storyWait(p,new Promise(resolve=>{timer=setTimeout(resolve,ms);})).finally(()=>clearTimeout(timer));
}
function storyTransition(effect){
  const e=effect?.trim()||"",id=e.split("(")[0].trim();
  if(!id||id==="None")return {id:"",ms:0};
  const args=e.match(/\(([^)]*)\)/)?.[1].split(",").map(x=>Number(x.trim()))||[];
  let seconds=id==="Dissolve"?args[0]:id==="Fade"?args.slice(0,3).reduce((a,b)=>a+b,0):id==="fade"?1.0:/punch/.test(id)?.35:/^(move|ease|slide|push|zoom)/.test(id)?.5:.35;
  if(!Number.isFinite(seconds))seconds=.35;
  const ms=storyReduced()?0:Math.min(60000,Math.max(0,seconds*1000));
  const fade=id==="Fade"&&args.length>=3&&args.slice(0,3).every(x=>Number.isFinite(x)&&x>=0)?args.slice(0,3).map(x=>x*1000):[ms/2,0,ms/2];
  return {id,ms,fade};
}
function storyAnimate(p,node,frames,ms,easing="ease-in-out"){
  if(!node||!ms||!node.animate)return Promise.resolve();
  const a=node.animate(frames,{duration:ms,easing,fill:"none"});
  p.animations.add(a);
  return storyWait(p,a.finished.catch(()=>{})).finally(()=>{a.cancel();p.animations.delete(a);});
}
function storyClone(p,node,host){
  if(!node)return null;
  const copy=node.cloneNode(true);copy.removeAttribute("id");copy.removeAttribute("data-sprite-tag");
  copy.classList.add("story-ghost");copy.setAttribute("aria-hidden","true");copy.style.pointerEvents="none";
  host.append(copy);p.ghosts.add(copy);return copy;
}
function storyClearGhosts(p){for(const n of p.ghosts)n.remove();p.ghosts.clear();}
function stopStoryPreview(){
  const p=storyPreview;if(!p)return;
  storyPreview=null;p.abort.abort();cancelAnimationFrame(p.raf);
  for(const a of p.animations)a.cancel();
  storyClearGhosts(p);
  for(const e of stageEntries.values())if(e.node){e.node._layoutKey=null;e.node._storyMotion=null;e.node.style.transformOrigin="";}
  $("storyCurtain").style.opacity="0";
  $("stage").classList.remove("story-playing","story-busy");
  $("storyCue").classList.add("hidden");
  updateStoryControls();
}
function updateStoryControls(){
  const p=storyPreview,r=selectedRow();
  $("storyPlayBtn").disabled=!r;
  $("storyPlayBtn").textContent=p?"■ 停止播放":"▶ 剧情播放";
  $("storyPlayBtn").setAttribute("aria-pressed",String(!!p));
  $("previewModeTag").textContent=p?"剧情播放":"静态预览";
  $("stage").classList.toggle("story-clickable",!!r);
  if(!p)return;
  $("stage").classList.add("story-playing");
  $("stage").classList.toggle("story-busy",p.busy);
  $("storyCue").classList.remove("hidden");
  $("storyCue").textContent=p.busy?"演出播放中…":p.ended?"预览结束":p.boundary?"点击结束 ▸":"点击继续 ▸";
  $("nextBtn").disabled=p.busy||p.ended;
  $("previewNote").textContent=p.ended?p.boundary||"已到当前预览末尾。":p.busy?"正在播放演出 · 请稍候。":p.boundary||"点击画面 / Enter / Space 继续 · 当前标签同分支 · ATL 与转场为近似效果。";
}
function storyUpdateUI(p){
  if(!storyValid(p))return;
  storySelecting=true;
  try{renderPreview();}finally{storySelecting=false;}
}
function storyCompatible(a,b){return a&&b&&a.labelId===b.labelId&&a.branch.length===b.branch.length&&prefixOf(a.branch,b.branch);}
function storyNext(r){
  const f=currentFile();filteredRows();const visible=filterMemo.index;
  for(let i=r.index+1;i<f.parsed.rows.length;i++){
    const n=f.parsed.rows[i];
    if(!storyCompatible(r,n))return {row:null,reason:"已到标签或分支边界，请手动选择后续对话。"};
    if(dialogueDeleted(n))continue;
    if(!visible.has(n.id))return {row:null,reason:"下一句被筛选隐藏，请清除筛选后继续。"};
    return {row:n,reason:""};
  }
  return {row:null,reason:"已到当前脚本末尾。"};
}
// Use the same original source offsets as the patch engine. At an identical
// offset, after-events precede before-events, then the original statement.
function storyCommands(row){
  const f=currentFile(),out=[],replace=new Map();
  for(const [id,e] of Object.entries(edits)){
    const r=f.rowMap.get(id);
    if(!r||r.labelId!==row.labelId||!prefixOf(r.branch,row.branch))continue;
    for(const [start,ev] of Object.entries(e.replace||{}))replace.set(+start,ev);
    for(const [pos,order,offset] of [["after",0,r.end],["before",1,r.start]]){
      for(const ev of e[pos])out.push({offset,order,ev});
    }
  }
  for(const s of f.parsed.events||[]){
    if(s.labelId!==row.labelId||!prefixOf(s.branch,row.branch))continue;
    const ev=replace.has(s.start)?replace.get(s.start):s;
    if(ev)out.push({offset:s.start,order:2,ev});
  }
  return out.sort((a,b)=>a.offset-b.offset||a.order-b.order);
}
function storyInitial(s){
  const x={left:.25,right:.75,center:.5,truecenter:.5,topleft:.25,topright:.75}[s.placement]??.5;
  const v={...ATL_DEFAULTS,xalign:x,yalign:s.placement==="truecenter"?.5:1,...s.atl};
  if(s.atl?.zoom===undefined)delete v.zoom;
  return v;
}
function storyTag(code){const v=visualParts(code);return v.tail.match(/\bas\s+(\S+)/)?.[1]||v.target.split(/\s+/)[0];}
function storyApply(p,ev,animate){
  const code=eventSource(ev),head=code.split("\n")[0].replace(/:$/,""),kind=eventKind(head);
  const tag=kind==="show"?storyTag(head):kind==="hide"?visualParts(head).target.split(/\s+/)[0]:null;
  const previous=tag?p.state.sprites[tag]:null;
  if(kind==="scene"){p.motions.clear();p.pendingMotions.clear();}
  if(kind==="hide"){p.motions.delete(tag);p.pendingMotions.delete(tag);}
  applyPreview(p.state,code,ev.atl);
  if(kind==="show"&&tag&&p.state.sprites[tag]){
    const s=p.state.sprites[tag],steps=code.includes("\n")?parseATL(code):null;
    if(steps?.length){
      const initial=storyInitial({...s,atl:previous?.atl&&!/\bat\s/.test(visualParts(head).tail)?previous.atl:null});
      const duration=atlDuration(steps),repeat=steps.at(-1)?.mode==="repeat";
      p.motions.delete(tag);p.pendingMotions.delete(tag);
      if(animate&&duration>0&&!storyReduced()){
        s.atl=atlFrame(steps,0,initial);
        p.pendingMotions.set(tag,{steps,initial,duration,repeat,started:0,natural:steps.some(x=>x.props.some(y=>y.name==="zoom"))||!!previous?.atl?.zoom});
      }else s.atl=atlFrame(steps,repeat?0:duration,initial);
    }else if(previous&&p.motions.has(tag)&&!/\bat\s/.test(visualParts(head).tail)){
      // Expression changes retain an ongoing ATL motion unless replaced by at/ATL.
      s.atl=previous.atl;
    }else{p.motions.delete(tag);p.pendingMotions.delete(tag);}
  }
}
function storyPaint(p,now){
  const stage=$("stage"),w=stage.clientWidth,h=stage.clientHeight,[rw,rh]=project.resolution||[1920,1080];
  for(const [tag,m] of p.motions){
    const s=p.state.sprites[tag],entry=stageEntries.get(tag),node=entry?.node;
    if(!s){p.motions.delete(tag);continue;}
    const t=Math.max(0,(now-m.started)/1000),v=atlFrame(m.steps,m.repeat?t%m.duration:Math.min(t,m.duration),m.initial);
    s.atl=v;
    if(node?.tagName==="IMG"&&entry.displayKey===entry.key){
      const ax=v.xalign??.5,ay=v.yalign??1;
      if(node._storyMotion!==m){
        node._storyMotion=m;node._layoutKey=null;
        node.style.left="0";node.style.top="0";node.style.bottom="auto";
        node.style.width=m.natural?`${node.naturalWidth/rw*100}%`:"";
        node.style.height=m.natural?"auto":"94%";node.style.maxWidth=m.natural?"none":"60%";
      }
      node.style.transformOrigin=`${ax*100}% ${ay*100}%`;
      node.style.transform=`translate3d(${(ax+(v.xoffset||0)/rw)*w}px,${(ay+(v.yoffset||0)/rh)*h}px,0) translate(${-ax*100}%,${-ay*100}%) rotate(${v.rotate||0}deg) scale(${(m.natural?v.zoom??1:1)*(v.xzoom??1)},${(m.natural?v.zoom??1:1)*(v.yzoom??1)})`;
      node.style.opacity=v.alpha??1;
    }
    if(!m.repeat&&t>=m.duration)m.done=true;
  }
}
function storyTick(p,now){
  p.raf=0;if(!storyValid(p))return;
  storyPaint(p,now);
  if([...p.motions.values()].some(m=>!m.done))p.raf=requestAnimationFrame(t=>storyTick(p,t));
}
function storyStartMotions(p){
  const now=performance.now();
  for(const [tag,m] of p.pendingMotions){m.started=now;p.motions.set(tag,m);}
  p.pendingMotions.clear();
  storyPaint(p,now);
  if([...p.motions.values()].some(m=>!m.done)&&!p.raf)p.raf=requestAnimationFrame(t=>storyTick(p,t));
}
function storyFrames(id,enter,opacity=1){
  const direction=id.match(/(left|right|top|bottom|up|down)$/)?.[1];
  const slide=/^(movein|moveout|easein|easeout|slide|push)/.test(id);
  const w=$("stage").clientWidth,h=$("stage").clientHeight;
  const shift=direction==="left"?`-${w}px 0`:direction==="right"?`${w}px 0`:["top","up"].includes(direction)?`0 -${h}px`:`0 ${h}px`;
  if(slide&&direction)return enter?[{translate:shift,opacity},{translate:"0 0",opacity}]:[{translate:"0 0",opacity},{translate:shift,opacity}];
  if(/^zoom/.test(id))return enter?[{scale:".65",opacity:0},{scale:"1",opacity}]:[{scale:"1",opacity},{scale:".65",opacity:0}];
  return enter?[{opacity:0},{opacity}]:[{opacity},{opacity:0}];
}
async function storyFlush(p,effect=""){
  storyAlive(p);
  const {id,ms,fade}=storyTransition(effect),before=p.rendered,after=p.state,host=$("stageSprites"),bg=$("stageBg");
  const outgoing=[],rects=new Map(),incoming=[],blackout=ms&&/^fade$/i.test(id),curtain=$("storyCurtain");
  if(blackout){
    await storyAnimate(p,curtain,[{opacity:0},{opacity:1}],Math.min(ms,fade[0]));
    storyAlive(p);curtain.style.opacity="1";
  }
  // Clone only removed/replaced visuals; untouched sprites retain their DOM node.
  if(ms&&!blackout){
    if(before.bg!==after.bg&&stageBackground?.visible){
      const n=storyClone(p,bg,bg.parentElement);if(n){n.style.zIndex="";bg.after(n);outgoing.push(n);}
    }
    for(const [tag,e] of stageEntries){
      const s=after.sprites[tag],old=before.sprites[tag],node=e.node;
      if(!node||!old)continue;
      if(!s||old.target!==s.target){
        const n=storyClone(p,node,host);if(n)outgoing.push(n);
      }else rects.set(tag,node.getBoundingClientRect());
    }
  }
  // Cancel stale layout keys for animated nodes before applying a new scene.
  for(const e of stageEntries.values())if(e.node?._storyMotion){e.node._layoutKey=null;e.node._storyMotion=null;e.node.style.transformOrigin="";}
  const loading=Promise.allSettled([renderStageBackground(after.bg),renderStageSprites(after.sprites)]);
  storyPaint(p,performance.now());
  await storyWait(p,loading);storyAlive(p);
  // Keep the active animation in its current pose after a renderer pass.
  storyPaint(p,performance.now());
  p.rendered=JSON.parse(JSON.stringify(after));
  const jobs=[];
  if(ms){
    if(blackout){
      if(fade[1])await storyDelay(p,Math.min(ms,fade[1]));
      jobs.push(storyAnimate(p,curtain,[{opacity:1},{opacity:0}],Math.min(ms,fade[2])).then(()=>{if(storyValid(p))curtain.style.opacity="0";}));
    }else if(/^[hv]punch$/.test(id)){
      const a=id==="hpunch"?"-8px 0":"0 -8px",b=id==="hpunch"?"8px 0":"0 8px";
      jobs.push(storyAnimate(p,$("stage"),[{translate:"0 0"},{translate:a},{translate:b},{translate:"0 0"}],ms));
    }else{
      if(before.bg!==after.bg)incoming.push(bg);
      for(const [tag,e] of stageEntries){
        const old=before.sprites[tag],s=after.sprites[tag],n=e.node;
        if(!n||!s)continue;
        if(!old||old.target!==s.target)incoming.push(n);
        else if(/^(move|ease)$/.test(id)&&rects.has(tag)&&!p.motions.has(tag)){
          const a=rects.get(tag),b=n.getBoundingClientRect();
          if(Math.abs(a.left-b.left)+Math.abs(a.top-b.top)>1)jobs.push(storyAnimate(p,n,[{translate:`${a.left-b.left}px ${a.top-b.top}px`},{translate:"0 0"}],ms));
        }
      }
      for(const n of outgoing)jobs.push(storyAnimate(p,n,storyFrames(id,false,Number(n.style.opacity||1)),ms));
      for(const n of incoming)jobs.push(storyAnimate(p,n,storyFrames(id,true,Number(n.style.opacity||1)),ms));
    }
  }
  try{await Promise.all(jobs);}finally{storyClearGhosts(p);}
  storyAlive(p);storyStartMotions(p);
}
async function storyRun(p,commands){
  let dirty=false;
  for(const {ev} of commands){
    storyAlive(p);
    const head=eventSource(ev).split("\n")[0].replace(/:$/,""),kind=eventKind(head);
    if(kind==="with"){await storyFlush(p,head.replace(/^with\s+/,""));dirty=false;continue;}
    if(kind==="pause"){
      if(dirty){await storyFlush(p);dirty=false;}
      const m=head.match(/^pause\s+(\d+(?:\.\d+)?)$/);
      if(m)await storyDelay(p,Math.min(600000,+m[1]*1000));
      continue;
    }
    storyApply(p,ev,true);dirty=true;
    const effect=["show","hide","scene"].includes(kind)?visualParts(head).effect:"";
    if(effect){await storyFlush(p,effect);dirty=false;}
  }
  if(dirty)await storyFlush(p);
}
function storyBoundary(p){
  const next=storyNext(p.row);p.boundary=next.reason;return next.row;
}
function storySession(r){
  stopStoryPreview();cancelEventEdit(true);afterPreview=false;
  const p={row:r,epoch:projectEpoch,path:activePath,abort:new AbortController(),state:{bg:null,sprites:{},music:null},rendered:{bg:null,sprites:{},music:null},motions:new Map(),pendingMotions:new Map(),animations:new Set(),ghosts:new Set(),raf:0,busy:true,ended:false,boundary:""};
  storyPreview=p;updateStoryControls();return p;
}
async function storyStart(replay){
  const r=selectedRow();if(!r||busy||document.querySelector("dialog[open]"))return;
  const p=storySession(r);
  try{
    const commands=storyCommands(r);
    const prior=currentFile().parsed.rows.slice(0,r.index).reverse().find(x=>x.labelId===r.labelId&&prefixOf(x.branch,r.branch));
    const start=prior?.end??r.labelId;
    const past=commands.filter(x=>x.offset<start),current=commands.filter(x=>x.offset>=start&&x.offset<=r.start);
    for(const x of past)storyApply(p,x.ev,false);
    if(!replay)for(const x of current)storyApply(p,x.ev,false);
    await storyFlush(p);
    storyUpdateUI(p);
    if(replay)await storyRun(p,current);
    storyAlive(p);p.busy=false;storyBoundary(p);storyUpdateUI(p);
    return p;
  }catch(e){if(storyValid(p)){stopStoryPreview();renderPreview();toast("剧情预览失败："+e.message,"error");}}
}
async function advanceStoryPreview(){
  if(busy||document.querySelector("dialog[open]")||!selectedRow())return;
  let p=storyPreview;
  if(!p){p=await storyStart(false);if(!p||!storyValid(p))return;}
  if(p.busy||p.ended)return;
  p.busy=true;updateStoryControls();
  try{
    const next=storyBoundary(p),r=p.row;
    if(!next){
      const after=getEdits(r.id).after.map(ev=>({ev}));
      const physical=currentFile().parsed.rows[r.index+1];
      if(!physical||physical.labelId!==r.labelId){
        const trailing=(currentFile().parsed.events||[]).filter(ev=>ev.start>=r.end&&ev.labelId===r.labelId&&ev.branch.length===r.branch.length&&prefixOf(ev.branch,r.branch));
        after.push(...trailing.map(ev=>({ev})));
      }
      await storyRun(p,after);storyAlive(p);
      p.ended=true;p.busy=false;storyUpdateUI(p);return;
    }
    const commands=storyCommands(next).filter(x=>x.offset>=r.end&&x.offset<=next.start);
    // The old dialogue stays on screen while intervening effects run.
    await storyRun(p,commands);storyAlive(p);
    p.row=next;p.busy=false;storyBoundary(p);
    storySelecting=true;
    try{selectRow(next.id);}finally{storySelecting=false;}
    storyUpdateUI(p);
  }catch(e){if(storyValid(p)){stopStoryPreview();renderPreview();toast("剧情预览失败："+e.message,"error");}}
}
$("storyPlayBtn").onclick=()=>{if(storyPreview){stopStoryPreview();renderPreview();}else storyStart(true);};
$("stage").addEventListener("click",e=>{
  if(e.button!==0||window.getSelection()?.toString()||e.target.closest("button,input,select,textarea,a"))return;
  advanceStoryPreview();
});
$("stage").addEventListener("keydown",e=>{
  if((e.key==="Enter"||e.key===" ")&&!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
    e.preventDefault();advanceStoryPreview();
  }
});
new ResizeObserver(()=>{if(storyPreview)storyPaint(storyPreview,performance.now());}).observe($("stage"));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&storyPreview&&!document.querySelector("dialog[open]")){
    stopStoryPreview();renderPreview();
  }
},true);
