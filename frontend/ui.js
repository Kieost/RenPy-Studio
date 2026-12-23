/* studio-ui-revision: 0.3.12 */

"use strict";
const $=id=>{
  const el=document.getElementById(id);
  if(!el&&!["atlEditor","previewATL","toggleManual"].includes(id))window.__studioStartup?.record("缺少界面元素 #"+id);
  return el;
};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const paths={save:'<path d="M4 3h13l3 3v15H4zM8 3v7h8V3M8 21v-7h8v7"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',check:'<path d="m5 12 4 4 10-10"/>',play:'<path d="m7 4 14 8-14 8z"/>',
logo:'<path d="M4 18V6l8 5 8-5v12l-8-5z"/><path d="M12 11v2"/>',
folder:'<path d="M3 7V5h6l2 2h10v12H3z"/>',file:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h6"/>',
layers:'<path d="m12 3 9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
sliders:'<path d="M4 7h16M4 12h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="#202a38"/><circle cx="15" cy="12" r="2" fill="#202a38"/><circle cx="8" cy="17" r="2" fill="#202a38"/>',
undo:'<path d="m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12"/>',redo:'<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12"/>',
code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 1-1 1-1 3M12 18h.01"/>',
prev:'<path d="M6 5v14m13-14L9 12l10 7z"/>',next:'<path d="M18 5v14M5 5l10 7-10 7z"/>',
music:'<path d="M9 18V5l12-2v13M9 8l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',
sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m3 17 6-5 4 4 3-3 5 4"/>',
person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',
hide:'<path d="m3 3 18 18M10 10a3 3 0 0 0 4 4M6 6C3 8 2 12 2 12s4 7 10 7c2 0 4-1 5-2M10 5h2c6 0 10 7 10 7s-1 2-3 4"/>',
transition:'<path d="M3 5h10v10H3zM11 9h10v10H11z"/>',
pause:'<path d="M8 5v14M16 5v14"/>',stop:'<rect x="5" y="5" width="14" height="14" rx="2"/>',
voice:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/>',
plus:'<path d="M12 5v14M5 12h14"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>'
};
const icon=n=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${paths[n]||paths.file}</svg>`;
document.querySelectorAll("[data-icon]").forEach(e=>e.innerHTML=icon(e.dataset.icon));
const TYPES=[
["scene","背景","image"],["show","显示立绘","person"],["hide","隐藏立绘","hide"],
["music","背景音乐","music"],["sound","音效","sound"],["voice","语音","voice"],
["stop","停止音乐","stop"],["with","转场","transition"],["pause","等待","pause"]
];
const labels=Object.fromEntries(TYPES.map(([k,n])=>[k,n]));
const imageExt=/\.(png|jpe?g|webp|gif|bmp|avif)$/i, audioExt=/\.(ogg|opus|mp3|wav|flac|m4a)$/i;
const gamePath=p=>p.startsWith("game/")?p.slice(5):p;
const quote=s=>'"'+String(s).replace(/\\/g,"\\\\").replace(/"/g,'\\"').replace(/\r/g,"\\r").replace(/\n/g,"\\n")+'"';
const unquote=s=>s.replace(/\\(["'\\])/g,"$1").replace(/\\n/g,"\n").replace(/\\t/g,"\t");
const indentWidth=s=>[...s].reduce((n,c)=>c==="\t"?n+8-n%8:n+1,0);
function readString(s,start){
  const c=s[start];if(c!=='"'&&c!=="'")return null;
  const q=s.slice(start,start+3)===c.repeat(3)?c.repeat(3):c;
  for(let i=start+q.length;i<s.length;i++){
    if(s[i]==="\\"){i++;continue;}
    if(s.startsWith(q,i))return {text:unquote(s.slice(start+q.length,i)),end:i+q.length};
  }return null;
}
function eventKind(code){
  if(/^scene(?:\s|$)/.test(code))return "scene";
  if(/^show\s+(?!screen\b)/.test(code))return "show";
  if(/^hide\s+(?!screen\b)/.test(code))return "hide";
  if(/^play\s+music\b/.test(code))return "music";
  if(/^play\s+sound\b/.test(code))return "sound";
  if(/^voice\s/.test(code))return "voice";
  if(/^stop\s+music\b/.test(code))return "stop";
  if(/^with\s/.test(code))return "with";
  if(/^pause(?:\s|$)/.test(code))return "pause";
  return null;
}

const TRANSITIONS=[["", "不添加转场"], ["dissolve", "渐显 / 渐隐"], ["fade", "黑场淡出淡入"], ["move", "平滑移动"], ["ease", "缓动移动"], ["pixellate", "像素化"], ["zoomin", "缩放入场"], ["zoomout", "缩放退场"], ["zoominout", "缩放换场"], ["hpunch", "水平震动"], ["vpunch", "垂直震动"], ["blinds", "百叶窗"], ["squares", "方格切换"], ["irisin", "矩形展开"], ["irisout", "矩形收拢"], ["moveinleft", "从左侧滑入"], ["moveinright", "从右侧滑入"], ["moveintop", "从上方滑入"], ["moveinbottom", "从下方滑入"], ["moveoutleft", "向左侧滑出"], ["moveoutright", "向右侧滑出"], ["moveouttop", "向上方滑出"], ["moveoutbottom", "向下方滑出"], ["easeinleft", "从左侧缓动入场"], ["easeinright", "从右侧缓动入场"], ["easeintop", "从上方缓动入场"], ["easeinbottom", "从下方缓动入场"], ["easeoutleft", "向左侧缓动退场"], ["easeoutright", "向右侧缓动退场"], ["easeouttop", "向上方缓动退场"], ["easeoutbottom", "向下方缓动退场"], ["wipeleft", "向左擦除切换"], ["wiperight", "向右擦除切换"], ["wipeup", "向上擦除切换"], ["wipedown", "向下擦除切换"], ["slideleft", "向左滑动切换"], ["slideright", "向右滑动切换"], ["slideup", "向上滑动切换"], ["slidedown", "向下滑动切换"], ["slideawayleft", "向左旧画面滑出"], ["slideawayright", "向右旧画面滑出"], ["slideawayup", "向上旧画面滑出"], ["slideawaydown", "向下旧画面滑出"], ["pushleft", "向左推移切换"], ["pushright", "向右推移切换"], ["pushup", "向上推移切换"], ["pushdown", "向下推移切换"], ["Dissolve", "自定义渐显 / 渐隐"], ["Fade", "自定义黑场转场"], ["None", "无转场 · with None"]];
const transitionLabels=new Map(TRANSITIONS);
const nameOk=s=>/^[\p{L}_][\p{L}\p{N}_-]*(?: +[\p{L}\p{N}_-]+)*$/u.test(s);
const tagOk=s=>/^[\p{L}_][\p{L}\p{N}_]*$/u.test(s);
const sortNames=(a,b)=>a.localeCompare(b,"zh-CN",{numeric:true,sensitivity:"base"});
function splitWith(code){
  let depth=0;
  for(let i=0;i<code.length;i++){
    const c=code[i];
    if(c==="'"||c==='"'){const s=readString(code,i);if(!s)break;i=s.end-1;continue;}
    if("([{".includes(c))depth++;
    if(")]}".includes(c))depth=Math.max(0,depth-1);
    if(!depth&&i>0&&/\s/.test(code[i-1])&&/^with\s+/.test(code.slice(i))){
      return {base:code.slice(0,i).trim(),effect:code.slice(i+4).trim().replace(/:\s*$/,"")};
    }
  }
  return {base:code.trim(),effect:""};
}
function visualParts(code){
  code=code.split("\n")[0].replace(/:\s*$/,"");
  const {base,effect}=splitWith(code),k=eventKind(base);
  const rest=base.replace(/^(scene|show|hide)\s*/,"").trim().replace(/:\s*$/,"");
  let target="",tail="";
  if(rest.startsWith("expression ")){
    const s=rest.slice(11).trim(),st=readString(s,0);
    if(st){target=st.text;tail=s.slice(st.end);}else target=s;
  }else{
    const m=rest.match(/^(.+?)(?=\s+(?:at|as|onlayer|zorder|behind)\b|$)/s);
    if(m){target=m[1].trim();tail=rest.slice(m[0].length);}
  }
  return {k,target,tail,effect};
}
function effectInfo(effect,k){
  const e=effect.trim(),m=e.match(/^(\w+)\s*\(/),id=m?m[1]:e;
  const duration=e.match(/^Dissolve\(\s*(\d*\.?\d+)\s*\)$/)?.[1];
  const seconds=duration?`（${duration}秒）`:"";
  if(id==="dissolve"||id==="Dissolve")return (k==="show"?"逐渐显示":k==="hide"?"逐渐隐藏":k==="scene"?"渐变切换背景":"渐变转场")+seconds;
  if(id==="Fade"&&/\bcolor\s*=/.test(e))return "自定义颜色淡出淡入";
  if(id==="fade"||id==="Fade"){const m=e.match(/^Fade\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/);return "黑场淡出淡入"+(m?`（${+(+m[1]+ +m[2]+ +m[3]).toFixed(3)}秒）`:"");}
  if(id==="None")return "无转场";
  if(id==="move"||id==="ease")return id==="move"?"平滑移动":"缓动移动";
  return transitionLabels.get(id)||`自定义转场 · ${e}`;
}
function describeEvent(ev){
  const code=ev.code||"",k=ev.kind||eventKind(code);
  if(["show","hide","scene"].includes(k)){
    const v=visualParts(code),name=v.target||"画面",pos=v.tail.match(/\bat\s+(left|center|right|truecenter)\b/)?.[1];
    const p={left:"左侧",center:"中央",right:"右侧",truecenter:"画面中心"}[pos];
    const action=v.effect&&v.effect!=="None"?effectInfo(v.effect,k):k==="show"?"显示":k==="hide"?"隐藏":v.target?"切换背景":"清空背景";
    return `${name} · ${action}${p?" · "+p:""}${eventSource(ev).includes("\n")?" · ATL 动画":""}`;
  }
  if(k==="with")return effectInfo(code.replace(/^with\s+/,""),"with");
  const text=code.replace(/^(play music|play sound|stop music|voice|pause)\s*/,"");
  return `${labels[k]||k||"演出"}${text?" · "+text:""}`;
}
function buildImageCatalog(){
  const groups=new Map(),names=[...project.images.keys()].filter(nameOk).sort(sortNames);
  for(const name of names){
    const [tag,...attrs]=name.split(/\s+/);
    if(!tagOk(tag)||/^(bg|background|side|gui|cg|ui)$/i.test(tag))continue;
    if(!groups.has(tag))groups.set(tag,[]);
    groups.get(tag).push({name,state:attrs.join(" ")});
  }
  // Single-token graphics are not automatically assumed to be characters.
  for(const [tag,items] of groups)if(!items.some(x=>x.state)&&!(tag in project.characters))groups.delete(tag);
  project.spriteGroups=groups;
  project.imageOptions=names;
}
function setSpriteTarget(target){
  formValues.target=target;
  const tag=target.split(/\s+/)[0],group=project.spriteGroups?.get(tag);
  if(group?.some(x=>x.name===target)){formValues.role=tag;formValues.manual=false;}
  else{formValues.role="";formValues.manual=!!target;}
}

let project={name:"",demo:false,files:[],assets:[],characters:{},images:new Map(),warnings:[]};let projectEpoch=0,previewEpoch=0,assetRenderKey="";
let hideNonstory=true,assetFolder="",assetViewEpoch=0,fileLoadToken=0,filterMemo=null,visibleRange="",rowWindowFrame=0;
let selectedIds=new Set(),selectionAnchor="";
let effectClipboard=null,selectedEffect=null,pasteSide=null;
let activePath="",selectedId="",edits={},undoStack=[],redoStack=[],exportedState="{}",position="before",eventType="scene",assetTab="all",afterPreview=false,sourceMode="patched",audio=null,audioKey="",toastTimer;
const defaultForm=()=>({target:"",role:"",manual:false,placement:"center",alias:"",zorder:"",fade:"1.0",transition:"dissolve",visualTransition:"",transitionDuration:"0.5",duration:"1.0",atlSteps:[]});
let formValues=defaultForm(),editing=null;
const currentFile=()=>project.files.find(f=>f.path===activePath);
const selectedRow=()=>currentFile()?.rowMap?.get(selectedId);
function selectedRows(){
  const map=currentFile()?.rowMap;if(!map)return [];
  return [...selectedIds].map(id=>map.get(id)).filter(Boolean);
}
function setSingleSelection(id=""){
  selectedId=id;selectedIds=new Set(id?[id]:[]);selectionAnchor=id;
}
function reconcileSelection(rows){
  const visible=filterMemo.index;
  selectedIds=new Set([...selectedIds].filter(id=>visible.has(id)));
  if(!selectedIds.has(selectedId))selectedId=[...selectedIds].at(-1)||"";
  if(!selectedId&&rows.length)setSingleSelection(rows[0].id);
  if(!visible.has(selectionAnchor))selectionAnchor=selectedId;
  if(editing&&editing.row!==selectedId)cancelEventEdit(true);
  afterPreview=false;
}
function updateSelectionSummary(){
  const n=selectedIds.size,el=$("selectionSummary");
  el.textContent=n>1?`已选 ${n} 句 · Ctrl 增减 / Shift 连选`:n===1?"已选 1 句 · Ctrl 多选 / Shift 连选":"Ctrl 多选 · Shift 连选";
  el.parentElement.classList.toggle("multi",n>1);
  updateReturnToSelection();
  $("clearSelectionBtn").classList.toggle("hidden",n<=1);
}
const rowCount=f=>f?.rowCount??f?.parsed.rows.length??0;
const totalRows=()=>project.files.reduce((n,f)=>n+rowCount(f),0);
const normAsset=s=>String(s??"").replace(/\\/g,"/").replace(/^\.\//,"").toLowerCase();
const getEdits=id=>edits[id]||{before:[],after:[],replace:{}};
const ensureEdits=id=>edits[id]||(edits[id]={before:[],after:[],replace:{}});
const originalEvent=(r,ev)=>getEdits(r.id).replace?.[ev.start]||ev;
const eventDeleted=(r,ev)=>getEdits(r.id).replace?.[ev.start]===null;
const activeOriginal=r=>r.original.filter(ev=>!eventDeleted(r,ev));
const dialogueDeleted=r=>!!r&&getEdits(r.id).deleteText===true;
const eventSource=ev=>ev.atlCode||ev.code;
const replacementCount=e=>Object.keys(e.replace||{}).length;
const countEdits=()=>Object.values(edits).reduce((n,e)=>n+e.before.length+e.after.length+replacementCount(e)+(Object.hasOwn(e,"text")||e.deleteText?1:0),0);
const rowText=r=>dialogueDeleted(r)?"":getEdits(r.id).text??r.text;
const speakerName=r=>r?.speaker==="centered"?"居中文字":r?.speaker?(project.characters[r.speaker]||r.speaker):"旁白";
function toast(message,type=""){clearTimeout(toastTimer);$("toast").textContent=message;$("toast").className="toast "+type;toastTimer=setTimeout(()=>$("toast").className="toast hidden",3800);}
function stopAudio(){if(audio){audio.pause();audio=null;}audioKey="";}
async function resetProject(p,workspace={}){
  stopStoryPreview();endEffectDrag();closeContextMenu();setPreviewFocus(false);$("gameSayToggle").checked=false;
  if(p.root!==project.root||p.demo!==project.demo)effectClipboard=null;
  selectedEffect=null;pasteSide=null;updateEffectClipboard();
  stopAudio();previewEpoch++;fileLoadToken++;resetStageRenderer();resetATLAsset();
  clearAssetView();
  for(const a of project.assets){for(const url of [a.url,a.thumbUrl])if(url?.startsWith("blob:"))URL.revokeObjectURL(url);}
  projectEpoch++;assetRenderKey="";project=p;project.images=new Map(p.images);edits={};undoStack=[];redoStack=[];exportedState="{}";resetLiveState();
  project.assetByPath=new Map();project.assetByStem=new Map();project.imageNames=new Map();project.assetDisplay=new Map();
  project.assets.forEach((a,i)=>{
    a.index=i;project.assetByPath.set(normAsset(a.rel),a);project.assetByPath.set(normAsset(a.path),a);
    if(a.type==="image"){
      const stem=normAsset(a.rel.split("/").at(-1).replace(/\.[^.]+$/,""));
      project.assetByStem.set(stem,project.assetByStem.has(stem)?null:a);
    }
  });
  for(const [name,path] of project.images){
    project.imageNames.set(normAsset(name),path);
    if(path&&project.assetByPath.has(normAsset(path))){const rel=project.assetByPath.get(normAsset(path)).rel;if(!project.assetDisplay.has(rel))project.assetDisplay.set(rel,name);}
  }
  buildImageCatalog();
  const available=p.files.filter(f=>!hideNonstory||rowCount(f)>0);
  activePath="";setSingleSelection();position="before";eventType="scene";afterPreview=false;
  assetTab=["all","image","audio"].includes(workspace.tab)?workspace.tab:"all";
  const defaultFolder=p.assets.some(a=>a.rel.startsWith("images/"))?"images":"";
  assetFolder=typeof workspace.folder==="string"&&(!workspace.folder||p.assets.some(a=>a.rel.startsWith(workspace.folder+"/")))?workspace.folder:defaultFolder;
  formValues=defaultForm();editing=null;
  $("dialogueSearch").value="";$("assetSearch").value="";$("labelFilter").value="";
  document.body.classList.remove("library-mode");applyLayout();
  const target=available.find(f=>f.path===workspace.file)||available.find(f=>rowCount(f)>f.readonlyCount)||available[0];
  if(target)await selectFile(target.path,workspace.line,workspace.rowIndex);
  else renderAll(true);
  if(p.warnings?.length)toast(p.warnings.join("\n"),"error");
}
function assetFor(target){
  if(!target)return null;
  const mapped=project.imageNames?.get(normAsset(target))??target;
  return project.assetByPath?.get(normAsset(mapped))||project.assetByStem?.get(normAsset(target))||null;
}
function assetName(a){return project.assetDisplay?.get(a.rel)||a.rel;}
function prefixOf(a,b){return a.length<=b.length&&a.every((x,i)=>x===b[i]);}
function applyPreview(state,code,atl=null){
  if(code.includes("\n")){const steps=parseATL(code);if(steps)atl=atlFrame(steps,0,{});code=code.split("\n")[0].replace(/:$/,"");}
  const k=eventKind(code);if(!k)return;
  if(k==="scene"||k==="show"){
    const {target,tail}=visualParts(code);
    if(k==="scene"){state.sprites={};state.bg=target||null;return;}
    if(!target)return;
    const tag=tail.match(/\bas\s+([\p{L}_][\p{L}\p{N}_]*)/u)?.[1]||target.split(/\s+/)[0];
    const placement=tail.match(/\bat\s+([\w.]+)/)?.[1]||state.sprites[tag]?.placement||"center";
    const z=tail.match(/\bzorder\s+(-?\d+)/)?.[1];
    state.sprites[tag]={target,placement,zorder:z===undefined?(state.sprites[tag]?.zorder||0):Number(z),atl:atl||(!/\bat\s/.test(tail)?state.sprites[tag]?.atl:null)||null};
  }else if(k==="hide"){const tag=code.match(/^hide\s+(\S+)/)?.[1];if(tag)delete state.sprites[tag];}
  else if(k==="music"){const s=code.replace(/^play\s+music\s+/,""),st=readString(s,0);state.music=st?st.text:s.split(/\s+/)[0];}
  else if(k==="stop")state.music=null;
}
function previewState(row){
  const state={bg:null,sprites:{},music:null};if(!row)return state;
  const f=currentFile(),events=f.parsed.events||[];
  // Replay only actual scene events and edited rows, not every dialogue.
  const changed=[];
  for(const [id,e] of Object.entries(edits)){
    const r=f.rowMap.get(id);
    if(r&&r.start<=row.start&&r.labelId===row.labelId&&prefixOf(r.branch,row.branch))changed.push({r,e});
  }
  changed.sort((a,b)=>a.r.start-b.r.start);
  const replacements=new Map();for(const x of changed)for(const [start,ev] of Object.entries(x.e.replace||{}))replacements.set(+start,ev);
  let j=0;
  function applyEdit(x){x.e.before.forEach(e=>applyPreview(state,e.code));if(x.r.id!==row.id||afterPreview)x.e.after.forEach(e=>applyPreview(state,e.code));}
  for(const s of events){
    if(s.start>row.start)break;
    while(j<changed.length&&changed[j].r.start<s.start)applyEdit(changed[j++]);
    if(s.labelId===row.labelId&&prefixOf(s.branch,row.branch)){const ev=replacements.has(s.start)?replacements.get(s.start):s;if(ev)applyPreview(state,eventSource(ev),ev.atl);}
  }
  while(j<changed.length)applyEdit(changed[j++]);
  return state;
}
function commit(fn,merge=false,effectOnly=false){if(!merge){undoStack.push(JSON.stringify(edits));if(undoStack.length>100)undoStack.shift();}redoStack=[];fn();for(const [id,e] of Object.entries(edits))if(!e.before.length&&!e.after.length&&!replacementCount(e)&&!Object.hasOwn(e,"text")&&!e.deleteText)delete edits[id];if(effectOnly){
  $("undoBtn").disabled=!undoStack.length;$("redoBtn").disabled=!redoStack.length;
  $("statusInfo").textContent=`${totalRows()} 句对话 · ${countEdits()} 项本次会话修改 · UTF-8`;
  renderWindow(true);renderPreview();renderInspector();
}else{filterMemo=null;renderAll(false);}scheduleLiveWrite();}
function undo(){if(!undoStack.length)return;cancelEventEdit(true);redoStack.push(JSON.stringify(edits));edits=JSON.parse(undoStack.pop());filterMemo=null;renderAll(false);scheduleLiveWrite();}
function redo(){if(!redoStack.length)return;cancelEventEdit(true);undoStack.push(JSON.stringify(edits));edits=JSON.parse(redoStack.pop());filterMemo=null;renderAll(false);scheduleLiveWrite();}

function chip(ev,added=false,ref="",modified=false,movable=false){
  const k=ev.kind||eventKind(ev.code),style=k==="scene"?"scene":["show","hide"].includes(k)?"sprite":["music","sound","voice","stop"].includes(k)?"music":k==="with"?"transition":"";
  return `<span class="event-chip ${style} ${added?"added":""}" data-event-ref="${esc(ref)}" ${movable?'data-effect-movable="true"':""} title="${esc(eventSource(ev))} · 单击编辑 / Ctrl+C 复制${movable?" / 拖动移动":""}">${added?"+ ":modified?"✎ ":""}${esc(describeEvent(ev))}</span>`;
}
function renderFiles(){
  const list=project.files.filter(f=>!hideNonstory||rowCount(f)>0);
  $("fileTree").innerHTML=`<div class="tree-label">GAME SCRIPTS · ${list.length} / ${project.files.length}</div>`+list.map(f=>`<div class="tree-row ${f.path===activePath?"active":""}" role="button" tabindex="0" data-file-index="${project.files.indexOf(f)}" title="${esc(f.path)}">${icon("file")}<span class="ellipsis grow">${esc(f.path.replace(/^game\//,""))}</span><span class="count">${rowCount(f)}</span></div>`).join("")+(list.length?"":'<div class="empty">暂无已识别剧情。可在设置中显示全部脚本。</div>');
  $("fileTree").querySelectorAll("[data-file-index]").forEach(e=>{const go=()=>action(()=>selectFile(project.files[+e.dataset.fileIndex].path));e.onclick=go;e.onkeydown=x=>{if(x.key==="Enter"||x.key===" "){x.preventDefault();go();}};});
}
async function selectFile(path,line,rowIndex){
  stopStoryPreview();endEffectDrag();closeContextMenu();selectedEffect=null;pasteSide=null;
  const f=project.files.find(x=>x.path===path);if(!f)return;
  const token=++fileLoadToken,epoch=projectEpoch;
  cancelEventEdit(false);activePath=path;setSingleSelection();updateSelectionSummary();updateCommand();afterPreview=false;filterMemo=null;visibleRange="";
  $("labelFilter").value="";$("dialogueSearch").value="";
  $("activeFile").textContent=path;renderFiles();
  if(!f.loaded){
    $("dialogueList").innerHTML='<div class="empty">正在读取剧情…</div>';
    const parsed=await rpc("file",{path});
    if(token!==fileLoadToken||epoch!==projectEpoch)return;
    f.parsed=parsed;f.loaded=true;
    f.rowMap=new Map(parsed.rows.map((r,i)=>{r.index=i;return [r.id,r];}));
    // Keep a small cache of recently visited chapters.
    f.touched=Date.now();
    const loaded=project.files.filter(x=>x.loaded&&x!==f).sort((a,b)=>(b.touched||0)-(a.touched||0));
    for(const old of loaded.slice(2)){old.parsed={rows:[],events:[],labels:old.parsed.labels,diagnostics:old.parsed.diagnostics};old.loaded=false;old.rowMap=null;}
  }
  f.touched=Date.now();
  if(!f.rowMap)f.rowMap=new Map(f.parsed.rows.map((r,i)=>{r.index=i;return [r.id,r];}));
  let r=f.parsed.rows[0];
  if(Number.isInteger(rowIndex)&&f.parsed.rows[rowIndex])r=f.parsed.rows[rowIndex];
  else if(Number.isFinite(line)&&r)r=f.parsed.rows.reduce((best,x)=>Math.abs(x.line-line)<Math.abs(best.line-line)?x:best,r);
  setSingleSelection(r?.id||"");renderAll(true);
  if(r)scrollToRow(r.id);
  rememberWorkspace(true);
}
function renderBreadcrumb(){
  const parts=assetFolder?assetFolder.split("/"):[];
  const paths=["",...parts.map((_,i)=>parts.slice(0,i+1).join("/"))];
  $("assetBreadcrumb").innerHTML=paths.map((p,i)=>`${i?'<span class="crumb-sep">/</span>':""}<button data-crumb="${i}" class="${i===paths.length-1?"current":""}" title="${esc(p||"game")}">${esc(i?parts[i-1]:"game")}</button>`).join("");
  $("assetBreadcrumb").querySelectorAll("[data-crumb]").forEach(b=>b.onclick=()=>changeAssetFolder(paths[+b.dataset.crumb]));
  $("assetBreadcrumb").scrollLeft=$("assetBreadcrumb").scrollWidth;
}
function changeAssetFolder(folder){
  assetFolder=folder;$("assetSearch").value="";$("assetGrid").scrollTop=0;renderAssets();rememberWorkspace(true);
}
// Virtual material grid: only visible cards and one buffered row exist in the DOM.
const ASSET_PITCH=120,ASSET_GAP=8,ASSET_CACHE_LIMIT=192;
let assetItems=[],assetNodes=new Map(),assetFrame=0,assetIdleTimer=0,assetMovingUntil=0,assetColumns=2;
let thumbCache=new Map(),thumbInFlight=null,thumbErrors=new Map(),thumbGeneration=0,previewInfo=null;
function updateThumbNotice(){
  const missing=previewInfo?.ok===false,n=thumbErrors.size;
  $("thumbNotice").classList.toggle("hidden",!missing&&!n);
  $("thumbDetailsBtn").textContent=missing?"图片库异常 · 查看原因":`预览异常 (${n}) · 查看原因`;
}
function recordThumbError(path,error){
  const message=String(error||"未知预览错误");
  cacheThumb(path,{failed:true,error:message});
  thumbErrors.delete(path);thumbErrors.set(path,message);
  while(thumbErrors.size>ASSET_CACHE_LIMIT)thumbErrors.delete(thumbErrors.keys().next().value);
  updateThumbNotice();
}
function thumbDiagnosticReport(){
  const lines=[`Pillow：${previewInfo?.ok?previewInfo.pillow:previewInfo?.error||"尚未检测"}`];
  if(thumbErrors.size)lines.push("",...Array.from(thumbErrors,([path,error])=>`${path}\n  ${error}`));
  else lines.push("","暂无记录的缩略图失败。");
  return lines.join("\n");
}
function showThumbDetails(){
  $("thumbReport").value=thumbDiagnosticReport();if(!$("thumbDialog").open)$("thumbDialog").showModal();
}
async function retryFailedThumbs(){
  // Invalidate a request already in flight without launching a parallel request.
  thumbGeneration++;
  for(const [path,value] of thumbCache)if(value.failed)thumbCache.delete(path);
  thumbErrors.clear();
  for(const node of assetNodes.values()){
    const thumb=node.querySelector(".asset-thumb.failed"),img=thumb?.querySelector("img");
    if(!thumb||!img)continue;
    img.onload=img.onerror=null;img.removeAttribute("src");
    thumb.classList.remove("failed","loaded");thumb.removeAttribute("title");
    thumb.querySelector(".thumb-status").textContent="等待加载";
    const a=project.assets[+node.dataset.assetIndex];if(a)node.title=a.rel;
  }
  updateThumbNotice();
  try{previewInfo=await rpc("preview_info");}catch(e){previewInfo={ok:false,error:e.message};}
  if(previewInfo?.ok===false)for(const node of assetNodes.values())applyThumb(node,{failed:true,error:previewInfo.error});
  updateThumbNotice();$("thumbDialog").close();scheduleThumbs(0);
  if(previewInfo?.ok===false)toast("图片库仍不可用，请关闭程序后运行 setup.bat。","error");
  else toast("已重新排队加载失败的缩略图");
}
$("thumbDetailsBtn").onclick=showThumbDetails;
$("closeThumbDialog").onclick=()=>$("thumbDialog").close();
$("retryThumbBtn").onclick=retryFailedThumbs;
$("copyThumbReport").onclick=async()=>{
  try{await navigator.clipboard.writeText($("thumbReport").value);toast("诊断已复制","success");}
  catch(e){$("thumbReport").select();if(document.execCommand("copy"))toast("诊断已复制","success");else toast("请按 Ctrl+C 复制诊断。");}
};
function clearAssetView(){
  clearTimeout(assetIdleTimer);cancelAnimationFrame(assetFrame);assetFrame=0;
  assetItems=[];assetNodes.clear();thumbCache.clear();thumbErrors.clear();thumbGeneration++;updateThumbNotice();assetRenderKey="";assetViewEpoch++;
  $("assetCanvas").replaceChildren();$("assetCanvas").style.height="0px";
}
function cacheThumb(key,value){
  thumbCache.delete(key);thumbCache.set(key,value);
  while(thumbCache.size>ASSET_CACHE_LIMIT)thumbCache.delete(thumbCache.keys().next().value);
}
function cachedThumb(key){
  const v=thumbCache.get(key);
  if(v){thumbCache.delete(key);thumbCache.set(key,v);}
  return v;
}
function applyThumb(node,value){
  const img=node.querySelector("img"),status=node.querySelector(".thumb-status"),thumb=img?.parentElement;
  const a=project.assets[+node.dataset.assetIndex];
  if(!img||!value||!a)return;
  if(value.failed){
    thumb.classList.remove("loaded");thumb.classList.add("failed");
    status.textContent="无法预览";node.title=a.rel+"\n"+value.error;
    thumb.title=value.error;return;
  }
  if(img.getAttribute("src")===value.url)return;
  const epoch=projectEpoch;
  thumb.classList.remove("failed","loaded");thumb.removeAttribute("title");node.title=a.rel;
  status.textContent="加载中…";
  img.onload=()=>{if(epoch===projectEpoch&&img.getAttribute("src")===value.url)thumb.classList.add("loaded");};
  img.onerror=()=>{
    if(epoch!==projectEpoch||img.getAttribute("src")!==value.url)return;
    const error="缩略图已生成，但 WebView 无法解码返回的图片。";
    recordThumbError(a.path,error);applyThumb(node,{failed:true,error});
  };
  img.src=value.url;
}
function makeAssetCard(item,i){
  const node=document.createElement("button");node.className="asset-card";node.type="button";node.dataset.cardIndex=i;
  if(item.folder!==undefined){
    node.classList.add("asset-folder");node.dataset.folderIndex=i;node.title=item.folder;
    node.innerHTML=`<div class="asset-thumb folder">${icon("folder")}<span class="folder-count">${item.count} 项</span></div><div class="asset-name">${esc(item.name)}</div>`;
  }else{
    const a=item.asset,n=assetName(a),bg=/^bg\b|classroom|garden|background/i.test(n);
    node.dataset.assetIndex=a.index;node.title=a.rel;
    node.innerHTML=`<div class="asset-thumb ${a.type==="audio"?"audio":bg?"bg":"sprite"}">${a.type==="audio"?icon("music"):`<span class="thumb-status">等待加载</span><img data-thumb="${a.index}" alt="" decoding="async" draggable="false">`}</div><div class="asset-name">${esc(item.name)}</div>`;
    if(a.type==="image")applyThumb(node,previewInfo?.ok===false?{failed:true,error:previewInfo.error}:cachedThumb(a.path));
  }
  return node;
}
function renderAssetWindow(){
  const grid=$("assetGrid"),canvas=$("assetCanvas");
  if(!grid.clientWidth||document.body.classList.contains("library-mode"))return;
  const width=canvas.clientWidth,cols=Math.max(1,Math.floor((width+ASSET_GAP)/100));
  assetColumns=cols;
  const cardWidth=Math.max(1,(width-(cols-1)*ASSET_GAP)/cols);
  const rows=Math.ceil(assetItems.length/cols),height=rows?rows*ASSET_PITCH-ASSET_GAP:0;
  if(!assetItems.length)return;
  canvas.style.height=height+"px";
  const maxScroll=Math.max(0,grid.scrollHeight-grid.clientHeight);if(grid.scrollTop>maxScroll)grid.scrollTop=maxScroll;
  const start=Math.max(0,Math.floor(grid.scrollTop/ASSET_PITCH)-1)*cols;
  const end=Math.min(assetItems.length,(Math.ceil((grid.scrollTop+grid.clientHeight)/ASSET_PITCH)+1)*cols);
  for(const [i,node] of assetNodes)if(i<start||i>=end){node.remove();assetNodes.delete(i);}
  for(let i=start;i<end;i++){
    let node=assetNodes.get(i);
    if(!node){node=makeAssetCard(assetItems[i],i);assetNodes.set(i,node);canvas.append(node);}
    node.style.left=(i%cols*(cardWidth+ASSET_GAP))+"px";
    node.style.top=(Math.floor(i/cols)*ASSET_PITCH)+"px";
    node.style.width=cardWidth+"px";
  }
}
function scheduleAssetWindow(){
  if(assetFrame)return;
  assetFrame=requestAnimationFrame(()=>{assetFrame=0;renderAssetWindow();});
}
function scheduleThumbs(delay=140){
  clearTimeout(assetIdleTimer);
  if(document.body.classList.contains("library-mode")||document.body.classList.contains("resizing"))return;
  assetIdleTimer=setTimeout(loadNextThumb,delay);
}
async function loadNextThumb(){
  if(previewInfo?.ok===false||thumbInFlight||document.body.classList.contains("library-mode")||document.body.classList.contains("resizing"))return;
  const wait=assetMovingUntil-performance.now();
  if(wait>0){scheduleThumbs(wait+10);return;}
  if(typeof busy!=="undefined"&&busy){scheduleThumbs(180);return;}
  const grid=$("assetGrid"),top=grid.scrollTop,bottom=top+grid.clientHeight;
  // No backlog: select the next currently visible image only after the previous request finishes.
  const visible=[...assetNodes].filter(([i])=>{
    const y=Math.floor(i/assetColumns)*ASSET_PITCH;
    return y+112>top&&y<bottom;
  }).sort((a,b)=>a[0]-b[0]);
  let job=null;
  for(const [i,node] of visible){
    const a=assetItems[i]?.asset;if(a?.type!=="image")continue;
    const hit=cachedThumb(a.path);
    if(hit){applyThumb(node,hit);continue;}
    job={a,epoch:projectEpoch,generation:thumbGeneration};node.querySelector(".thumb-status").textContent="加载中…";break;
  }
  if(!job)return;
  thumbInFlight=job;
  try{
    const d=await rpc("thumbnail",{path:job.a.path,root:project.root});
    if(!d||d.mime!=="image/png"||typeof d.base64!=="string"||!d.base64)throw new Error("后端未返回有效的 PNG 缩略图");
    if(job.epoch===projectEpoch&&job.generation===thumbGeneration){
      thumbErrors.delete(job.a.path);cacheThumb(job.a.path,{url:`data:${d.mime};base64,${d.base64}`});updateThumbNotice();
    }
  }catch(e){
    if(job.epoch===projectEpoch&&job.generation===thumbGeneration)recordThumbError(job.a.path,e.message);
  }finally{
    thumbInFlight=null;
    // Old directory/scroll requests never update detached elements.
    scheduleThumbs(Math.max(24,assetMovingUntil-performance.now()));
  }
}
function renderAssets(){
  const q=$("assetSearch").value.trim().toLowerCase(),key=`${projectEpoch}:${assetTab}:${assetFolder}:${q}`;
  if(key===assetRenderKey)return;
  assetRenderKey=key;assetViewEpoch++;
  renderBreadcrumb();
  const prefix=assetFolder?assetFolder+"/":"",folders=new Map(),list=[];
  for(const a of project.assets){
    if(assetTab!=="all"&&a.type!==assetTab||!a.rel.startsWith(prefix))continue;
    const rest=a.rel.slice(prefix.length);
    if(q){
      if(a.rel.toLowerCase().includes(q)||assetName(a).toLowerCase().includes(q))list.push(a);
    }else if(rest.includes("/")){
      const name=rest.split("/")[0];folders.set(name,(folders.get(name)||0)+1);
    }else list.push(a);
  }
  const collator=new Intl.Collator("zh-CN",{numeric:true});
  const names=[...folders.keys()].sort(collator.compare);
  list.sort((a,b)=>collator.compare(a.rel,b.rel));
  $("assetCount").textContent=`${folders.size} 目录 · ${list.length} 素材`;
  $("assetTabs").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.tab===assetTab));
  assetItems=names.map(name=>({folder:prefix+name,name,count:folders.get(name)}));
  for(const a of list)assetItems.push({asset:a,name:q?a.rel:assetName(a).split("/").at(-1)});
  assetNodes.clear();const canvas=$("assetCanvas");canvas.replaceChildren();
  $("assetGrid").scrollTop=0;
  if(!assetItems.length){canvas.style.height="auto";canvas.innerHTML=`<div class="empty">当前目录没有匹配的素材。${assetFolder?"<br>点击上方 game 返回素材根目录。":""}</div>`;}
  else renderAssetWindow();
  scheduleThumbs();
}
$("assetGrid").addEventListener("scroll",()=>{
  assetMovingUntil=performance.now()+140;
  if(!document.body.classList.contains("resizing"))scheduleAssetWindow();scheduleThumbs();
},{passive:true});
$("assetGrid").addEventListener("click",e=>{
  const card=e.target.closest("[data-card-index]");if(!card)return;
  const item=assetItems[+card.dataset.cardIndex];if(!item)return;
  if(item.folder!==undefined){changeAssetFolder(item.folder);return;}
  const a=item.asset,n=assetName(a);
  if(editing&&((a.type==="audio"&&!["music","sound","voice"].includes(eventType))||(a.type==="image"&&!["scene","show","hide"].includes(eventType)))){toast("请先结束当前效果编辑，再选择其他类型素材","error");return;}
  if(a.type==="audio"){if(!["music","sound","voice"].includes(eventType))eventType="music";formValues.target=a.rel;}
  else{if(editing&&!["scene","show","hide"].includes(eventType))cancelEventEdit(false);if(!["scene","show","hide"].includes(eventType))eventType=/^bg\b|classroom|garden|background/i.test(n)?"scene":"show";if(eventType==="show")setSpriteTarget(n);else if(eventType==="hide"){const tag=n.split(/\s+/)[0];if(!tagOk(tag)){toast("请选择角色图像或手动输入图像标签","error");return;}setHideTarget(tag);}else formValues.target=n;if(!transitionOptions(eventType).some(x=>x[0]===formValues.visualTransition))formValues.visualTransition="";}
  renderForm(true);toast("已选择素材："+n);
});
if("ResizeObserver" in window)new ResizeObserver(()=>{
  if(document.body.classList.contains("resizing"))return;
  scheduleAssetWindow();scheduleThumbs();
}).observe($("assetGrid"));

function filteredRows(){
  const q=$("dialogueSearch").value.trim().toLowerCase(),l=$("labelFilter").value,f=currentFile(),rows=f?.parsed.rows||[];
  if(filterMemo?.rows===rows&&filterMemo.q===q&&filterMemo.l===l)return filterMemo.shown;
  const shown=!q&&!l?rows:rows.filter(r=>(!l||r.label===l)&&(!q||`${speakerName(r)} ${rowText(r)} ${r.label}`.toLowerCase().includes(q)));
  filterMemo={rows,q,l,shown,index:new Map(shown.map((r,i)=>[r.id,i]))};return shown;
}
const ROW_HEIGHT=104,OVERSCAN=8;
function renderWindow(force=false){
  const list=$("dialogueList"),shown=filteredRows(),total=shown.length;
  updateReturnToSelection();
  if(!total){visibleRange="";list.innerHTML=`<div class="empty">${rowCount(currentFile())?"没有匹配的对话，请清除筛选条件。":"当前脚本没有可识别的对话。<br>可在设置中显示全部脚本，或查看导入诊断。"}</div>`;return;}
  const start=Math.max(0,Math.floor(list.scrollTop/ROW_HEIGHT)-OVERSCAN),end=Math.min(total,Math.ceil((list.scrollTop+Math.max(list.clientHeight,140))/ROW_HEIGHT)+OVERSCAN);
  const key=`${activePath}:${start}:${end}:${total}`;
  if(!force&&key===visibleRange)return;visibleRange=key;
  const cell=(r,pos)=>{
    const e=getEdits(r.id),events=pos==="before"?activeOriginal(r):[],added=e[pos];
    const all=[...events.map(x=>chip(originalEvent(r,x),false,"original:"+x.start,!!e.replace?.[x.start],r.editable!==false&&x.sourceSafe&&(!!e.replace?.[x.start]||x.copySafe===true))),...added.map((x,i)=>chip(x,true,pos+":"+i,false,r.editable!==false))];
    const full=[...events.map(x=>eventSource(originalEvent(r,x))),...added.map(eventSource)].join("\n");
    const visible=added.length?all.slice(-2):all.slice(0,2);
    const more=all.length>2?`<span class="event-more" title="${esc(full)}">+${all.length-2} 项 · 双击查看</span>`:"";
    return `<div class="event-cell" data-event-position="${pos}" title="${esc(full)}">${added.length?more:""}${visible.join("")}${added.length?"":more}${all.length?"":'<span class="event-empty">—</span>'}</div>`;
  };
  list.innerHTML=`<div class="virtual-spacer" style="height:${start*ROW_HEIGHT}px"></div>`+shown.slice(start,end).map(r=>{
    const e=getEdits(r.id);
    return `<div class="dialogue-row ${selectedIds.has(r.id)?"selected":""} ${r.id===selectedId?"active":""} ${dialogueDeleted(r)?"deleted-dialogue":""}" role="option" aria-selected="${selectedIds.has(r.id)}" tabindex="0" data-row="${r.index}" title="${esc(r.label)} · L${r.line}"><div class="line-no">L${r.line}<small>${r.editable===false?"只读":r.branch.length?"分支":"主线"}</small></div>${cell(r,"before")}<div><div class="say-speaker">${esc(speakerName(r))}</div><div class="say-text" title="双击修改 · 右键菜单">${dialogueDeleted(r)?"已删除对话 · 保留演出":esc(rowText(r))||"（空文本）"}</div></div>${cell(r,"after")}</div>`;
  }).join("")+`<div class="virtual-spacer" style="height:${(total-end)*ROW_HEIGHT}px"></div>`;
  paintEffectSelection();
  if(effectDrag?.active)paintDrag(effectDrag);
}
function renderTimeline(reset=false){
  const f=currentFile(),list=$("dialogueList"),scroll=list.scrollTop,prevLabel=$("labelFilter").value;
  $("labelFilter").innerHTML='<option value="">全部标签</option>'+ (f?.parsed.labels||[]).map(l=>`<option value="${esc(l)}">${esc(l)}</option>`).join("");
  if(f?.parsed.labels.includes(prevLabel))$("labelFilter").value=prevLabel;
  const shown=filteredRows();$("dialogueCount").textContent=`${shown.length} / ${rowCount(f)} 句`;
  if(reset)list.scrollTop=0;
  updateSelectionSummary();renderWindow(true);
  if(!reset)list.scrollTop=scroll;
  updateReturnToSelection();
}
function scrollToRow(id){
  filteredRows();const i=filterMemo?.index.get(id),list=$("dialogueList");
  if(i===undefined)return;
  const top=i*ROW_HEIGHT,bottom=top+ROW_HEIGHT;
  if(top<list.scrollTop)list.scrollTop=top;
  else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;
  renderWindow();
}
// Selection is independent of scroll position and the virtualized DOM.
function updateReturnToSelection(){
  const r=selectedRow(),list=$("dialogueList"),topBtn=$("returnSelectedBtn"),sideBtn=$("inspectorReturnBtn");
  if(!topBtn||!sideBtn)return;
  const i=r?filterMemo?.index.get(r.id):undefined;
  const outside=i!==undefined&&(i*ROW_HEIGHT+ROW_HEIGHT<=list.scrollTop||i*ROW_HEIGHT>=list.scrollTop+list.clientHeight);
  const line=r?"L"+r.line:"";
  for(const b of [topBtn,sideBtn]){
    b.disabled=!r||i===undefined;
    b.classList.toggle("selection-away",outside);
    const title=r?`定位当前选中对话 ${line}（保留多选与编辑状态）`:"尚未选择对话";
    if(b.title!==title){b.title=title;b.setAttribute("aria-label",title);}
  }
  const topText=r?`${outside?"返回":"定位"} ${line}`:"定位对话";
  const sideText=r?`返回所选对话 · ${line}`:"返回所选对话";
  if(topBtn.textContent!==topText)topBtn.textContent=topText;
  if(sideBtn.textContent!==sideText)sideBtn.textContent=sideText;
}
function returnToSelected(){
  const r=selectedRow(),list=$("dialogueList");if(!r)return;
  filteredRows();const i=filterMemo.index.get(r.id);if(i===undefined)return;
  // Center directly, without smooth-scrolling through thousands of virtual rows.
  list.scrollTop=Math.max(0,i*ROW_HEIGHT-(list.clientHeight-ROW_HEIGHT)/2);
  renderWindow(true);focusDialogue(r);updateReturnToSelection();
  const node=list.querySelector(`[data-row="${r.index}"]`);
  if(node&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&node.animate){
    node.animate([{boxShadow:"inset 0 0 0 2px #b7c7ff"},{boxShadow:"inset 0 0 0 2px transparent"}],{duration:650,easing:"ease-out"});
  }
}
$("returnSelectedBtn").onclick=$("inspectorReturnBtn").onclick=returnToSelected;
function refreshSelection(scroll=true){
  if(scroll&&selectedId)scrollToRow(selectedId);
  const f=currentFile();
  for(const node of $("dialogueList").querySelectorAll("[data-row]")){
    const id=f?.parsed.rows[+node.dataset.row]?.id,selected=selectedIds.has(id);
    node.classList.toggle("selected",selected);node.classList.toggle("active",id===selectedId);
    node.setAttribute("aria-selected",String(selected));
  }
  updateSelectionSummary();renderPreview();renderInspector();paintEffectSelection();rememberWorkspace();
}
function selectRow(id,modifiers={}){
  if(!currentFile()?.rowMap?.has(id))return;
  selectedEffect=null;pasteSide=null;
  if(editing&&editing.row!==id)cancelEventEdit(true);
  const rows=filteredRows(),index=filterMemo.index;
  if(!index.has(id))return;
  const toggle=!!(modifiers.ctrlKey||modifiers.metaKey);
  if(modifiers.shiftKey&&index.has(selectionAnchor)){
    const a=index.get(selectionAnchor),b=index.get(id);
    if(!toggle)selectedIds.clear();
    for(let i=Math.min(a,b);i<=Math.max(a,b);i++)selectedIds.add(rows[i].id);
    selectedId=id;
  }else if(toggle){
    if(selectedIds.has(id)){
      if(selectedIds.size>1){
        selectedIds.delete(id);
        if(selectedId===id)selectedId=[...selectedIds].at(-1);
      }
    }else{selectedIds.add(id);selectedId=id;}
    selectionAnchor=selectedId;
  }else setSingleSelection(id);
  if(editing&&editing.row!==selectedId)cancelEventEdit(true);
  afterPreview=false;refreshSelection(!modifiers.type);
}
$("clearSelectionBtn").onclick=()=>{setSingleSelection(selectedId);refreshSelection(false);};
function moveRow(dir){const rows=filteredRows();if(!rows.length)return;const i=filterMemo.index.get(selectedId)??-1;selectRow(rows[Math.max(0,Math.min(rows.length-1,i+dir))].id);}
$("dialogueList").addEventListener("scroll",()=>{
  if(rowWindowFrame)return;rowWindowFrame=requestAnimationFrame(()=>{rowWindowFrame=0;renderWindow();if(effectDrag?.active)paintDrag(effectDrag);});
});
$("dialogueList").addEventListener("click",e=>{
  const el=e.target.closest("[data-row]");if(!el)return;
  const r=currentFile()?.parsed.rows[+el.dataset.row],ref=e.target.closest("[data-event-ref]")?.dataset.eventRef,side=e.target.closest("[data-event-position]")?.dataset.eventPosition;
  if(!r)return;
  selectRow(r.id,e);
  if(selectedId===r.id){
    pasteSide=side||null;
    if(ref){
      selectEffect(r,ref);
      // Modifier clicks still select dialogue ranges; only a normal click edits.
      if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
        const [p,i]=ref.split(":");beginEventEdit(r,p,+i);
      }
    }
    if(!window.getSelection()?.toString())focusDialogue(r);
  }
});
$("dialogueList").addEventListener("dblclick",e=>{
  const el=e.target.closest("[data-row]");if(!el)return;
  const r=currentFile()?.parsed.rows[+el.dataset.row];if(!r)return;
  // Effects are already opened by click. Keep double-click for dialogue text.
  if(e.target.closest("[data-event-ref]"))return;
  selectRow(r.id);
  if(e.target.closest(".say-text,.say-speaker"))openDialogueEditor(r);
  else {const e=getEdits(r.id),refs=[...activeOriginal(r).map(x=>["original",x.start]),...e.before.map((_,i)=>["before",i]),...e.after.map((_,i)=>["after",i])];if(refs.length===1){beginEventEdit(r,...refs[0]);}else{cancelEventEdit(false);renderForm();$("stagedEvents").scrollIntoView({block:"nearest"});toast(refs.length?"请选择右侧需要修改的演出事件":"当前对话暂无演出，可在右侧添加");}}
});
$("dialogueList").addEventListener("keydown",e=>{const el=e.target.closest("[data-row]");if(el&&(e.key==="Enter"||e.key===" ")){e.preventDefault();selectRow(currentFile()?.parsed.rows[+el.dataset.row]?.id,e);}});
window.addEventListener("resize",()=>{if(!document.body.classList.contains("library-mode"))renderWindow(true);});
// Keyed scene renderer. A dialogue selection is not a new image instance.
const stageEntries=new Map();
let stageBackground=null;
function resetStageRenderer(){
  stageEntries.clear();stageBackground=null;
  $("stageSprites").replaceChildren();
  $("stageBg").style.backgroundImage="none";
  $("stageBg").style.backgroundColor="transparent";
  $("stageEmpty").classList.remove("hidden");
}
async function decodedAsset(a){
  // Share the decode barrier for simultaneous scene and animation requests.
  if(a.decoded)return a.decoded;
  const epoch=projectEpoch;
  const task=(async()=>{
    const url=await ensureAsset(a);
    const image=new Image();image.src=url;
    if(image.decode)await image.decode();
    else if(!image.complete)await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;});
    if(!image.naturalWidth||epoch!==projectEpoch)throw new Error("图片不可用或工程已切换");
    return url;
  })();
  a.decoded=task;
  try{return await task;}catch(e){if(a.decoded===task)a.decoded=null;throw e;}
}
function renderStageBackground(target){
  const a=assetFor(target),solid=project.solids?.[target],bg=$("stageBg"),empty=$("stageEmpty");
  const key=solid?"solid:"+solid:a?"asset:"+a.path:"empty:"+(target||"");
  if(stageBackground?.key===key)return stageBackground.pending;
  const old=stageBackground,entry={key,visible:!!old?.visible};stageBackground=entry;
  if(solid||!a){
    bg.style.backgroundImage="none";bg.style.backgroundColor=solid||"transparent";
    entry.visible=!!solid;empty.classList.toggle("hidden",entry.visible);
    empty.textContent=target?"未找到背景素材："+target:"暂无背景";return;
  }
  // Keep the last valid background while the next image is loading.
  if(!entry.visible){empty.classList.remove("hidden");empty.textContent="正在加载背景…";}
  entry.pending=decodedAsset(a).then(url=>{
    if(stageBackground!==entry)return;
    bg.style.backgroundImage=`url("${url}")`;bg.style.backgroundColor="transparent";
    entry.visible=true;empty.classList.add("hidden");
  }).catch(()=>{
    if(stageBackground!==entry)return;
    bg.style.backgroundImage="none";bg.style.backgroundColor="transparent";entry.visible=false;
    empty.classList.remove("hidden");empty.textContent="背景无法预览";
  });
  return entry.pending;
}
function spriteLayout(node,s,index){
  const places={left:25,right:75,center:50,truecenter:50,topleft:25,topright:75};
  const x=places[s.placement]??50,atl=s.atl,[rw,rh]=project.resolution||[1920,1080];
  // Avoid writing unchanged styles, including when selecting an effect on the same row.
  const key=JSON.stringify([s.placement,atl,index,rw,rh,node.naturalWidth||0]);
  if(node._layoutKey===key)return;
  node._layoutKey=key;node.style.zIndex=String(index);
  if(node.tagName!=="IMG"){node.style.left=x+"%";return;}
  node.style.left=x+"%";node.style.top="";node.style.bottom="";
  node.style.width="";node.style.height="";node.style.maxWidth="";
  node.style.transform="";node.style.opacity="";
  if(!atl)return;
  const ax=Number.isFinite(atl.xalign)?atl.xalign:x/100,ay=Number.isFinite(atl.yalign)?atl.yalign:1;
  node.style.left=`${(ax+(atl.xoffset||0)/rw)*100}%`;
  node.style.top=`${(ay+(atl.yoffset||0)/rh)*100}%`;node.style.bottom="auto";
  node.style.transform=`translate(${-ax*100}%,${-ay*100}%) rotate(${atl.rotate||0}deg) scale(${atl.xzoom??1},${atl.yzoom??1})`;
  node.style.opacity=atl.alpha??1;
  if(Number.isFinite(atl.zoom)&&atl.zoom>0&&node.naturalWidth){
    node.style.width=`${node.naturalWidth*atl.zoom/rw*100}%`;node.style.height="auto";node.style.maxWidth="none";
  }
}
function renderStageSprites(sprites){
  const tasks=[],host=$("stageSprites"),ordered=Object.entries(sprites).sort((a,b)=>(a[1].zorder||0)-(b[1].zorder||0));
  for(const [tag,entry] of stageEntries)if(!Object.hasOwn(sprites,tag)){entry.node?.remove();stageEntries.delete(tag);}
  for(const [index,[tag,s]] of ordered.entries()){
    const a=assetFor(s.target),key=a?"asset:"+a.path:"missing:"+s.target;
    let entry=stageEntries.get(tag);
    if(!entry){entry={node:null,key:null,displayKey:null,request:0};stageEntries.set(tag,entry);}
    entry.state=s;entry.index=index;
    if(entry.key===key){
      if(entry.node&&entry.displayKey===key){if(entry.node.tagName==="IMG"&&entry.node.alt!==s.target)entry.node.alt=s.target;spriteLayout(entry.node,s,index);}
      else if(entry.node)entry.node.style.zIndex=String(index);
      if(entry.pending)tasks.push(entry.pending);
      continue;
    }
    entry.key=key;const request=++entry.request;
    const valid=()=>stageEntries.get(tag)===entry&&entry.request===request;
    const mount=node=>{
      if(!valid())return;
      node.dataset.spriteTag=tag;spriteLayout(node,entry.state,entry.index);
      if(entry.node)entry.node.replaceWith(node);else host.append(node);
      entry.node=node;entry.displayKey=key;
    };
    // A -> B -> A while B is decoding: keep the original A node.
    if(entry.node&&entry.displayKey===key){spriteLayout(entry.node,s,index);continue;}
    if(!a){
      const node=document.createElement("div");node.className="stage-placeholder";node.textContent=s.target+" · 未找到立绘";mount(node);continue;
    }
    entry.pending=decodedAsset(a).then(async url=>{
      if(!valid())return;
      const node=document.createElement("img");node.className="stage-sprite";node.alt=entry.state.target;node.draggable=false;node.src=url;
      if(node.decode)await node.decode();
      if(!valid())return;
      mount(node);
    }).catch(()=>{
      if(!valid())return;
      const node=document.createElement("div");node.className="stage-placeholder";node.textContent=entry.state.target+" · 无法预览";mount(node);
    });
    tasks.push(entry.pending);
  }
  return Promise.allSettled(tasks);
}
function renderPreview(){
  fitPreviewStage();
  if(storyPreview&&!storySelecting)stopStoryPreview();
  const r=selectedRow(),state=storyPreview?.state||previewState(r);
  if(!storyPreview){renderStageBackground(state.bg);renderStageSprites(state.sprites);}
  $("stageChip").textContent=r?`label ${r.label} · L${r.line}${afterPreview?" · AFTER":""}`:"无对话";
  $("stage").classList.toggle("centered-say",r?.speaker==="centered");$("previewSpeaker").textContent=r?speakerName(r):"";
  $("previewSpeech").textContent=r?rowText(r):"请选择一个包含对话的脚本";
  const rows=filteredRows(),idx=filterMemo.index.get(selectedId)??-1;
  $("previewCounter").textContent=`${idx<0?0:idx+1} / ${rows.length}`;$("prevBtn").disabled=idx<=0;$("nextBtn").disabled=idx<0||idx>=rows.length-1;
  $("audioInfo").textContent=state.music?state.music.split("/").at(-1):"无 BGM";
  const music=assetFor(state.music);if(audioKey&&audioKey!==music?.rel)stopAudio();
  $("audioBtn").disabled=!music;$("audioBtn").innerHTML=icon("music")+(audio?"停止试听":"试听");
  $("afterPreviewBtn").disabled=!r;$("afterPreviewBtn").textContent=afterPreview?"返回前置":"预览后置";$("afterPreviewBtn").style.color=afterPreview?"var(--accent)":"";
  renderProjectSay();
  updateStoryControls();
  if(storyPreview)return;
  $("previewNote").textContent=r?.branch.length?"分支内静态预览 · 仅模拟当前分支的可识别指令，不执行条件。":"静态预览 · 支持 ATL 静态位置/缩放近似；不执行动画、跳转或分支合流；工程对话框为静态近似。";
}
function renderInspector(){
  const r=selectedRow(),e=r?getEdits(r.id):{before:[],after:[],replace:{}},n=selectedIds.size;
  $("selectedSpeaker").textContent=n>1?`已选 ${n} 句 · 当前预览：${speakerName(r)}`:r?speakerName(r):"当前对话";
  $("selectedText").textContent=r?(dialogueDeleted(r)?"已删除对话（可右键恢复）":rowText(r)):"请选择一句对话";
  $("editDialogueBtn").disabled=!r?.textSpan||r.editable===false||dialogueDeleted(r);
  $("selectedMeta").textContent=r?`${r.file} · L${r.line} · label ${r.label}${r.branch.length?" · 分支":""}`:"";
  $("stagedCount").textContent=(e.before.length+e.after.length+replacementCount(e))+" 项修改";
  $("stagedHint").textContent="单击效果直接编辑，Ctrl+C / Ctrl+V 复制粘贴；拖动到其他对话可移动，右键可删除。";
  const groups=[["original","原始前置演出",r?activeOriginal(r):[]],["before","新增前置",e.before],["after","新增后置",e.after]];
  $("stagedEvents").innerHTML=groups.map(([p,title,list])=>`<div class="event-group"><div class="event-group-title"><span>${title}</span><span>${list.length}</span></div>${list.length?list.map((old,i)=>{
    const x=p==="original"?originalEvent(r,old):old,idx=p==="original"?old.start:i,modified=p==="original"&&!!e.replace?.[idx],ref=p+":"+idx;
    return `<div class="staged-event ${modified?"modified":""}" data-inspect-ref="${ref}" ${r?.editable!==false&&(p!=="original"||old.sourceSafe&&(modified||old.copySafe===true))?'data-effect-movable="true"':""} tabindex="0"><div class="staged-copy" title="${esc(eventSource(x))}"><strong>${modified?"✎ ":""}${esc(describeEvent(x))}</strong><code>${esc(eventSource(x))}</code></div><button class="small ghost edit-event-btn" data-op="edit" data-p="${p}" data-i="${idx}" ${r?.editable===false?"disabled":""} title="修改效果">编辑</button>${p==="original"?(modified?`<button class="icon ghost" data-op="restore" data-p="${p}" data-i="${idx}" title="恢复原始效果">${icon("undo")}</button>`:"")+`<button class="icon ghost" data-op="delete" data-p="${p}" data-i="${idx}" ${!old.sourceSafe||r?.editable===false?"disabled":""} title="删除原始效果">${icon("x")}</button>`:`<button class="icon ghost" data-op="up" data-p="${p}" data-i="${i}" ${i===0?"disabled":""} title="上移">${icon("up")}</button><button class="icon ghost" data-op="down" data-p="${p}" data-i="${i}" ${i===list.length-1?"disabled":""} title="下移">${icon("down")}</button><button class="icon ghost" data-op="delete" data-p="${p}" data-i="${i}" title="删除">${icon("x")}</button>`}</div>`;
  }).join(""):'<div class="event-empty">无事件</div>'}</div>`).join("");
  $("stagedEvents").querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>{
    if(!r)return;const p=b.dataset.p,i=+b.dataset.i,op=b.dataset.op;
    if(op==="edit"){beginEventEdit(r,p,i);return;}
    if(op==="delete"){deleteEffect(r,p,i);return;}
    cancelEventEdit(false);commit(()=>{if(op==="restore"){delete edits[r.id].replace[i];return;}const a=edits[r.id][p];if(op==="delete")a.splice(i,1);else{const j=i+(op==="up"?-1:1);if(j>=0&&j<a.length)[a[i],a[j]]=[a[j],a[i]];}});
    renderForm();
  });
  updateCommand();
}

// Application-owned dropdown: a single floating panel, no native datalist or select.
let pickerState=null,pickerOptions=new Map();
function closePicker(restore=false){
  if(!pickerState)return;
  const {button}=pickerState;pickerState=null;
  $("eventPicker").classList.add("hidden");button.setAttribute("aria-expanded","false");
  if(restore&&button.isConnected)button.focus({preventScroll:true});
}
function placePicker(){
  if(!pickerState)return;
  const panel=$("eventPicker"),r=pickerState.button.getBoundingClientRect();
  if(!pickerState.button.isConnected||r.bottom<0||r.top>innerHeight){closePicker();return;}
  const width=Math.min(Math.max(r.width,270),innerWidth-16),below=innerHeight-r.bottom-12,above=r.top-12;
  const down=below>=Math.min(280,above),height=Math.max(100,Math.min(350,down?below:above));
  panel.style.width=width+"px";panel.style.left=Math.max(8,Math.min(r.left,innerWidth-width-8))+"px";
  panel.style.maxHeight=height+"px";
  panel.style.top=(down?r.bottom+5:Math.max(8,r.top-panel.offsetHeight-5))+"px";
}
function renderPicker(){
  const s=pickerState;if(!s)return;
  const q=$("pickerSearch").value.trim().toLowerCase(),matches=s.options.filter(x=>!q||`${x.value} ${x.label} ${x.detail||""}`.toLowerCase().includes(q));
  s.matches=matches.slice(0,150);s.index=Math.max(0,Math.min(s.index,s.matches.length-1));
  $("pickerList").innerHTML=s.matches.map((o,i)=>`<button type="button" role="option" aria-selected="${o.value===s.value}" data-pick="${i}" class="picker-option ${i===s.index?"focused":""} ${o.value===s.value?"chosen":""}"><span><strong>${esc(o.label)}</strong>${o.detail?`<small>${esc(o.detail)}</small>`:""}</span>${o.value===s.value?'<span class="picker-check">✓</span>':""}</button>`).join("")||'<div class="picker-empty">没有匹配项</div>';
  $("pickerCount").textContent=matches.length>150?`${matches.length} 项 · 继续搜索缩小范围`:`${matches.length} 项`;
  placePicker();
}
function choosePicker(i){
  const s=pickerState,o=s?.matches[i];if(!o)return;
  const key=s.key,id=s.button.id;closePicker();setField(key,o.value);renderForm(true);$(id)?.focus({preventScroll:true});
}
function openPicker(button){
  const key=button.dataset.picker;if(pickerState?.button===button){closePicker(true);return;}
  closePicker();
  const options=pickerOptions.get(key)||[];
  if(!options.length)return;
  pickerState={button,key,options,value:button.dataset.value,index:Math.max(0,options.findIndex(o=>o.value===button.dataset.value)),matches:[]};
  button.setAttribute("aria-expanded","true");
  $("pickerSearch").value="";$("eventPicker").classList.remove("hidden");renderPicker();$("pickerList").querySelector(".focused")?.scrollIntoView({block:"nearest"});$("pickerSearch").focus({preventScroll:true});
}
$("pickerSearch").oninput=()=>{if(pickerState){pickerState.index=0;renderPicker();$("pickerList").scrollTop=0;}};
$("pickerList").onclick=e=>{const b=e.target.closest("[data-pick]");if(b)choosePicker(+b.dataset.pick);};
$("eventPicker").addEventListener("keydown",e=>{
  if(!pickerState)return;
  if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closePicker(true);return;}
  if(e.key==="Enter"){e.preventDefault();choosePicker(pickerState.index);return;}
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault();const s=pickerState;s.index=Math.max(0,Math.min(s.matches.length-1,s.index+(e.key==="ArrowDown"?1:-1)));
    renderPicker();$("pickerList").querySelector(".focused")?.scrollIntoView({block:"nearest"});
  }
  if(e.key==="Tab")closePicker();
});
document.addEventListener("pointerdown",e=>{if(pickerState&&!$("eventPicker").contains(e.target)&&!pickerState.button.contains(e.target))closePicker();});
document.addEventListener("scroll",e=>{if(pickerState&&!$("eventPicker").contains(e.target))closePicker();},true);
window.addEventListener("resize",()=>closePicker());
function isSpriteType(type){return type==="show"||type==="hide";}
function canSwitchType(type){return !editing||type===eventType||(isSpriteType(eventType)&&isSpriteType(type));}
function hideRoleOptions(){
  const roles=new Map([...(project.spriteGroups||new Map())].map(([tag,items])=>[tag,`${items.length} 种表情 / 状态`]));
  for(const [tag,sprite] of Object.entries(previewState(selectedRow()).sprites)){
    if(tagOk(tag))roles.set(tag,`当前画面 · ${sprite.target}`);
  }
  if(tagOk(formValues.target)&&eventType==="hide"&&!roles.has(formValues.target))roles.set(formValues.target,"自定义图像标签");
  return [...roles].sort((a,b)=>sortNames(a[0],b[0])).map(([tag,detail])=>[tag,tag,detail]);
}
function setHideTarget(tag){
  formValues.target=tag;
  formValues.role=tagOk(tag)?tag:"";
  formValues.manual=!!tag&&!tagOk(tag);
}
function showImageTag(){
  const code=baseCommand();
  if(code){
    const v=visualParts(code);
    return v.tail.match(/\bas\s+(\S+)/)?.[1]||v.target.split(/\s+/)[0];
  }
  return formValues.alias.trim()||formValues.role||formValues.target.trim().split(/\s+/)[0];
}
function switchSpriteType(type){
  if(type==="hide"){
    const tag=showImageTag();
    formValues.showDraft={tag,target:formValues.target,role:formValues.role,manual:formValues.manual,placement:formValues.placement,alias:formValues.alias,zorder:formValues.zorder,atlSteps:formValues.atlSteps};
    eventType=type;setHideTarget(tagOk(tag)?tag:"");
    formValues.atlSteps=[];formValues.alias="";formValues.zorder="";formValues.placement="";
  }else{
    const tag=formValues.target.trim(),draft=formValues.showDraft;
    const sprite=previewState(selectedRow()).sprites[tag];
    eventType=type;
    if(draft&&draft.tag===tag){
      const {tag:unused,...values}=draft;Object.assign(formValues,values);
    }else{
      const items=project.spriteGroups?.get(tag)||[];
      formValues.atlSteps=[];formValues.placement="";formValues.zorder="";formValues.alias="";
      if(sprite?.target){
        setSpriteTarget(sprite.target);
        if(sprite.target.split(/\s+/)[0]!==tag)formValues.alias=tag;
      }else if(items.length){
        formValues.role=tag;formValues.manual=false;formValues.target=items.length===1?items[0].name:"";
      }else{
        formValues.role="";formValues.manual=true;formValues.target="";formValues.alias=tagOk(tag)?tag:"";
      }
    }
  }
  if(!transitionOptions(type).some(x=>x[0]===formValues.visualTransition))formValues.visualTransition="";
}
function setType(type){
  if(!canSwitchType(type))return;
  if(type!==eventType&&isSpriteType(type)&&isSpriteType(eventType)){
    switchSpriteType(type);renderForm(true);return;
  }
  if(type!==eventType){
    formValues.atlSteps=[];
    const old=eventType;eventType=type;
    if(!(["music","sound","voice"].includes(old)&&["music","sound","voice"].includes(type)))formValues.target="";
    if(type==="show")setSpriteTarget(formValues.target);
    if(type==="hide")setHideTarget(formValues.target);
    if(["show","hide","scene"].includes(type)&&!transitionOptions(type).some(x=>x[0]===formValues.visualTransition))formValues.visualTransition="";
  }
  renderForm(true);
}
function setField(key,value){
  if(key.startsWith("atl-")){const [,i,j,field]=key.split("-");const s=formValues.atlSteps[+i];if(field==="mode"){s.mode=value;if(value==="pause"||value==="repeat")s.props=[];else if(!s.props.length)s.props=[{name:"xalign",value:"0.5",knots:""}];if(value==="set")s.props.forEach(p=>p.knots="");}else if(field==="name"){s.props[+j].name=value;if(!ATL_CURVE.has(value))s.props[+j].knots="";}return;}
  if(key==="role"&&eventType==="hide"){setHideTarget(value);}
  else if(key==="role"){
    formValues.role=value;formValues.target="";formValues.manual=false;
    const items=project.spriteGroups?.get(value)||[];
    if(items.length===1)formValues.target=items[0].name;
  }else if(key==="state"){formValues.target=value;}
  else formValues[key]=value;
}
const field=(name,title,body)=>`<div class="field"><label for="field-${name}">${title}</label>${body}</div>`;
const input=(name,placeholder="",type="text",extra="")=>`<input id="field-${name}" data-field="${name}" type="${type}" value="${esc(formValues[name]??"")}" placeholder="${esc(placeholder)}" ${extra}>`;
function picker(name,options,value=formValues[name]??"",placeholder="请选择"){
  const items=options.map(x=>({value:String(x[0]),label:x[1],detail:x[2]||""}));
  pickerOptions.set(name,items);
  const chosen=items.find(x=>x.value===value);
  return `<button type="button" id="field-${name}" class="studio-picker ${chosen||value?"":"placeholder"}" data-picker="${name}" data-value="${esc(value)}" aria-haspopup="listbox" aria-expanded="false" ${items.length?"":"disabled"}><span>${esc(chosen?.label||value||placeholder)}</span><span class="picker-chevron">⌄</span></button>`;
}
function transitionOptions(type){
  return TRANSITIONS.filter(([v])=>{
    if(type==="with")return v!=="";
    if(type==="show")return !/^(?:moveout|easeout|zoomout$)/.test(v);
    if(type==="hide")return !/^(?:movein|easein|zoomin$)/.test(v);
    return true;
  });
}
function renderForm(apply=false){
  closePicker();pickerOptions.clear();
  $("editMode").classList.toggle("hidden",!editing);$("eventEditorTitle").textContent=editing?"修改演出事件":"添加演出事件";
  $("positionTabs").querySelectorAll("button").forEach(b=>b.disabled=!!editing);
  $("positionTabs").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.position===position));
  $("typeGrid").innerHTML=TYPES.map(([k,n,ic])=>`<button data-type="${k}" class="${k===eventType?"active":""}" ${!canSwitchType(k)?"disabled":""}>${icon(ic)}${n}</button>`).join("");
  $("typeGrid").querySelectorAll("button").forEach(b=>b.onclick=()=>setType(b.dataset.type));
  let html="";
  if(eventType==="show"){
    const groups=project.spriteGroups||new Map(),items=groups.get(formValues.role)||[];
    html+=`<div class="field-mode"><span>立绘选择</span><button type="button" id="toggleManual" class="ghost">${formValues.manual?"按角色选择":"手动名称 / 路径"}</button></div>`;
    if(formValues.manual){
      const opts=[...(project.imageOptions||[]),...project.assets.filter(a=>a.type==="image").map(a=>a.rel)];
      html+=field("target","图像名称或文件路径",input("target","例如 lan happy 或 images/lan.png"))+field("browse","从工程选择",picker("target",[...new Set(opts)].map(n=>[n,n]),formValues.target,"搜索全部图像").replace('id="field-target"','id="field-browse"'));
    }else{
      html+=field("role","角色 ID",picker("role",[...groups].map(([tag,list])=>[tag,tag,`${list.length} 种表情 / 状态`]),formValues.role,"选择角色"));
      html+=field("state","表情 / 状态",picker("state",items.map(x=>[x.name,x.state||"默认状态",x.name]),items.some(x=>x.name===formValues.target)?formValues.target:"",formValues.role?"选择表情或状态":"请先选择角色"));
      if(formValues.target)html+=`<div class="image-name-summary">${icon("image")}<span>${esc(formValues.target)}</span></div>`;
    }
    html+=field("placement","立绘位置",picker("placement",[["","保持原位置"],["left","左侧"],["center","中央"],["right","右侧"],["truecenter","画面中心"]]));
    html+=`<details class="advanced-fields" ${formValues.alias||formValues.zorder?"open":""}><summary>高级选项 · 标签与层级</summary>${field("alias","自定义标签（可选）",input("alias","例如 lan2"))}${field("zorder","显示层级（越大越靠前）",input("zorder","默认层级","number",'min="-9999" max="9999" step="1"'))}</details>`;
  }else if(eventType==="hide"){
    html+=`<div class="field-mode"><span>立绘选择</span><button type="button" id="toggleManual" class="ghost">${formValues.manual?"按角色选择":"手动图像标签"}</button></div>`;
    if(formValues.manual)html+=field("target","角色 / 图像标签",input("target","例如 lan 或 lan2"));
    else html+=field("role","角色 ID / 图像标签",picker("role",hideRoleOptions(),formValues.role,"选择角色"));
    if(formValues.target)html+=`<div class="image-name-summary">${icon("image")}<span>${esc(formValues.target)} · 隐藏全部状态</span></div>`;
    html+=`<p class="hint hide-tag-hint">隐藏按角色或自定义图像标签执行，不需要指定表情。</p>`;
  }else if(["scene","music","sound","voice"].includes(eventType)){
    const opts=eventType==="scene"?[...new Set([...(project.imageOptions||[]),...project.assets.filter(a=>a.type==="image").map(a=>a.rel)])]:project.assets.filter(a=>a.type==="audio").map(a=>a.rel);
    html+=field("target",eventType==="scene"?"背景素材":"音频文件路径",input("target",eventType==="scene"?"例如 bg classroom":"audio/morning.wav"));
    html+=field("browse","从工程选择",picker("target",opts.map(n=>[n,n]),formValues.target,"搜索素材").replace('id="field-target"','id="field-browse"'));
  }
  if(eventType==="music"||eventType==="stop")html+=field("fade",eventType==="music"?"淡入（秒）":"淡出（秒）",input("fade","1.0","number",'min="0" max="60" step="0.1"'));
  if(["scene","show","hide","with"].includes(eventType)){
    const key=eventType==="with"?"transition":"visualTransition",value=formValues[key];
    html+=field(key,"转场效果",picker(key,transitionOptions(eventType).map(([v,l])=>[v,l,v&&v!=="None"?v:""])));
    if(value==="Dissolve"||value==="Fade")html+=field("transitionDuration",value==="Fade"?"转场总时长（秒）":"渐变时长（秒）",input("transitionDuration","0.5","number",'min="0.1" max="60" step="0.1"'));
  }
  if(eventType==="pause")html+=field("duration","等待时间（秒）",input("duration","1.0","number",'min="0" max="600" step="0.1"'));
  if(["show","scene"].includes(eventType))html+=atlEditor();
  $("eventFields").innerHTML=html;
  $("toggleManual")?.addEventListener("click",()=>{formValues.manual=!formValues.manual;if(!formValues.manual){if(eventType==="hide"){setHideTarget(formValues.target);if(formValues.manual){formValues.manual=false;formValues.target="";formValues.role="";}}else{setSpriteTarget(formValues.target);if(formValues.manual){formValues.manual=false;formValues.target="";formValues.role="";}}}renderForm(true);});
  $("eventFields").querySelectorAll("[data-picker]").forEach(b=>b.onclick=()=>openPicker(b));
  $("eventFields").querySelectorAll("[data-field]").forEach(e=>{e.oninput=()=>{formValues[e.dataset.field]=e.value;applyEventChange();};e.onchange=e.oninput;});
  bindATL();if(apply)applyEventChange();else updateCommand();
}
function transitionExpression(value){
  if(!value)return "";
  if(!transitionLabels.has(value))return null;
  if(value==="Dissolve"||value==="Fade"){
    const n=Number(formValues.transitionDuration);
    if(!Number.isFinite(n)||n<0.1||n>60)return null;
    return value==="Dissolve"?`Dissolve(${n})`:`Fade(${n/2}, 0, ${n/2})`;
  }
  return value;
}
function baseCommand(){
  const t=formValues.target.trim(),p=formValues.placement,alias=formValues.alias.trim();
  const safePath=s=>s&&!/[\r\n\0]/.test(s)&&!s.startsWith("/")&&!/^[A-Za-z]:/.test(s)&&!s.split(/[\\/]/).includes("..");
  const num=(s,max)=>s!==""&&Number.isFinite(+s)&&+s>=0&&+s<=max?String(+s):null;
  const trans=transitionExpression(formValues.visualTransition),suffix=trans?" with "+trans:"";
  if(["scene","show","hide"].includes(eventType)&&trans===null)return null;
  if(eventType==="scene"||eventType==="show"){
    if(!t)return null;
    const isPath=imageExt.test(t);if(isPath?!safePath(t):!nameOk(t))return null;
    if(eventType==="scene")return "scene "+(isPath?"expression "+quote(t):t)+suffix;
    if(alias&&!tagOk(alias)||!["","left","center","right","truecenter"].includes(p))return null;
    const z=formValues.zorder.trim();if(z&&!/^-?\d{1,4}$/.test(z))return null;
    const fallback=t.split("/").at(-1).replace(/\.[^.]+$/,"").replace(/[^\p{L}\p{N}_]/gu,"_").replace(/^[^\p{L}_]+/u,"")||"sprite";
    return "show "+(isPath?"expression "+quote(t)+" as "+(alias||fallback):t+(alias?" as "+alias:""))+(p?" at "+p:"")+(z?" zorder "+Number(z):"")+suffix;
  }
  if(eventType==="hide")return tagOk(t)?"hide "+t+suffix:null;
  if(["music","sound","voice"].includes(eventType)){
    if(!safePath(t)||!audioExt.test(t))return null;
    if(eventType==="voice")return "voice "+quote(t);
    const fade=num(formValues.fade,60);if(eventType==="music"&&fade===null)return null;
    return "play "+eventType+" "+quote(t)+(eventType==="music"&&+fade>0?" fadein "+fade:"");
  }
  if(eventType==="stop"){const n=num(formValues.fade,60);return n===null?null:"stop music"+(+n>0?" fadeout "+n:"");}
  if(eventType==="with"){const e=transitionExpression(formValues.transition);return e?"with "+e:null;}
  if(eventType==="pause"){const n=num(formValues.duration,600);return n===null?null:"pause "+n;}
  return null;
}
function command(){
  const base=baseCommand();if(!base)return null;
  if(!["show","scene"].includes(eventType)||!formValues.atlSteps.length)return base;
  const body=atlCode(formValues.atlSteps);return body&&base.length+body.length+2<=16000?base+":\n"+body:null;
}

// ATL builder: ordered steps, literal values, and one/two Bezier control points.
const ATL_PROPS=[
 ["xalign","水平对齐", -5,5],["yalign","垂直对齐",-5,5],["zoom","整体缩放",.001,20],
 ["xoffset","水平偏移(px)",-100000,100000],["yoffset","垂直偏移(px)",-100000,100000],
 ["alpha","透明度",0,1],["rotate","旋转(°)",-36000,36000],["xzoom","横向缩放",-20,20],["yzoom","纵向缩放",-20,20]
];
const ATL_MODES=[["set","立即设置"],["linear","匀速 linear"],["ease","两端缓动 ease"],["easein","先快后慢 easein"],["easeout","先慢后快 easeout"],["pause","等待 pause"],["repeat","循环 repeat"]];
const ATL_DEFAULTS={xalign:.5,yalign:1,zoom:1,xoffset:0,yoffset:0,alpha:1,rotate:0,xzoom:1,yzoom:1};
const ATL_CURVE=new Set(["xalign","yalign","xoffset","yoffset"]);
const propRow=(name,value,knots="")=>({name,value:String(value),knots});
const stepRow=(mode="set",props=[propRow("zoom",1)],duration="0.5")=>({mode,props,duration:String(duration)});
const numeric=(v,lo,hi)=>typeof v==="string"&&/^-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(v.trim())&&Number(v)>=lo&&Number(v)<=hi;
function propValue(name,v){
  const p=ATL_PROPS.find(x=>x[0]===name);if(!p||!numeric(v,p[2],p[3]))return null;
  const n=Number(v);
  if(name.endsWith("offset"))return Number.isInteger(n)?String(n):null;
  if(name.endsWith("align")&&Number.isInteger(n))return n.toFixed(1);
  return String(n);
}
function atlCode(steps){
  if(!steps.length||steps.length>100)return null;
  let total=0;const lines=[];
  for(let i=0;i<steps.length;i++){
    const s=steps[i];if(!ATL_MODES.some(x=>x[0]===s.mode))return null;
    if(s.mode==="repeat"){if(i!==steps.length-1||total<=0)return null;lines.push("    repeat");continue;}
    if(s.mode!=="set"){if(!numeric(s.duration,0,600))return null;total+=Number(s.duration);}
    if(s.mode==="pause"){lines.push("    pause "+Number(s.duration));continue;}
    if(!s.props.length)return null;
    const seen=new Set(),parts=[];
    for(const p of s.props){
      const v=propValue(p.name,p.value);if(v===null||seen.has(p.name))return null;seen.add(p.name);
      let str=p.name+" "+v;
      const knots=p.knots.trim()?p.knots.trim().split(/[\s,]+/):[];
      if(knots.length){if(s.mode==="set"||!ATL_CURVE.has(p.name)||knots.length>2)return null;
        for(const k of knots){const kv=propValue(p.name,k);if(kv===null)return null;str+=" knot "+kv;}
      }
      parts.push(str);
    }
    lines.push("    "+(s.mode==="set"?"":s.mode+" "+Number(s.duration)+" ")+parts.join(" "));
  }
  return lines.join("\n");
}
function parseATL(code){
  const lines=code.split("\n");if(lines.length===1)return [];
  if(!lines[0].endsWith(":"))return null;
  const steps=[];
  for(const line of lines.slice(1)){
    if(!/^ {4}\S/.test(line))return null;
    const t=line.trim().split(/\s+/),mode=ATL_MODES.some(x=>x[0]===t[0]&&x[0]!=="set")?t.shift():"set";
    const s=stepRow(mode,[],mode==="set"||mode==="repeat"?"0":t.shift()||"");
    if(mode==="pause"||mode==="repeat"){if(t.length)return null;steps.push(s);continue;}
    while(t.length){
      const name=t.shift(),value=t.shift();if(!ATL_PROPS.some(x=>x[0]===name)||value===undefined)return null;
      const knots=[];while(t[0]==="knot"){t.shift();if(!t.length)return null;knots.push(t.shift());}
      if(name.endsWith("offset")&&![value,...knots].every(x=>/^-?\d+$/.test(x)))return null;
      s.props.push(propRow(name,value,knots.join(", ")));
    }
    steps.push(s);
  }
  return atlCode(steps)?steps:null;
}
function atlDuration(steps){return steps.reduce((n,s)=>n+(!["set","repeat"].includes(s.mode)?Number(s.duration)||0:0),0);}
function atlFrame(steps,time,initial){
  const v={...initial};let t=Math.max(0,time);
  for(const s of steps){
    if(s.mode==="repeat")break;
    if(s.mode==="set"){for(const p of s.props)v[p.name]=Number(p.value);continue;}
    const d=Number(s.duration),f=d?Math.min(1,t/d):1;
    let u=f;if(s.mode==="ease")u=.5-Math.cos(Math.PI*f)/2;
    if(s.mode==="easein")u=Math.sin(Math.PI*f/2);
    if(s.mode==="easeout")u=1-Math.cos(Math.PI*f/2);
    if(s.mode!=="pause")for(const p of s.props){
      const a=v[p.name]??ATL_DEFAULTS[p.name],b=Number(p.value),knots=p.knots.trim()?p.knots.trim().split(/[\s,]+/).map(Number):[];
      const w=1-u;
      v[p.name]=knots.length===1?w*w*a+2*w*u*knots[0]+u*u*b:knots.length===2?w*w*w*a+3*w*w*u*knots[0]+3*w*u*u*knots[1]+u*u*u*b:a+(b-a)*u;
    }
    if(t<d)break;t-=d;
  }
  return v;
}
function atlEditor(){
  const steps=formValues.atlSteps;
  const html=steps.map((s,i)=>{
    const props=s.props.map((p,j)=>`<div class="atl-property"><div class="atl-prop-head">${picker(`atl-${i}-${j}-name`,ATL_PROPS.map(x=>[x[0],x[1],x[0]]),p.name)}<button class="icon ghost" data-atl-action="remove-prop" data-step="${i}" data-prop="${j}" title="删除属性">${icon("x")}</button></div><input aria-label="目标值 ${esc(p.name)}" data-atl-value="value" data-step="${i}" data-prop="${j}" value="${esc(p.value)}" placeholder="数值">${s.mode!=="set"&&ATL_CURVE.has(p.name)?`<label>曲线控制点（可选，1–2 个）</label><input data-atl-value="knots" data-step="${i}" data-prop="${j}" value="${esc(p.knots)}" placeholder="例如 0.2, 0.8">`:""}</div>`).join("");
    return `<div class="atl-step"><div class="atl-step-head"><strong>步骤 ${i+1}</strong><div class="flex"><button class="icon ghost" data-atl-action="up" data-step="${i}" ${i===0?"disabled":""} title="上移">${icon("up")}</button><button class="icon ghost" data-atl-action="down" data-step="${i}" ${i===steps.length-1?"disabled":""} title="下移">${icon("down")}</button><button class="icon ghost" data-atl-action="remove" data-step="${i}" title="删除步骤">${icon("x")}</button></div></div>${picker(`atl-${i}-0-mode`,ATL_MODES,s.mode)}${!["set","repeat"].includes(s.mode)?`<label>时长（秒）</label><input data-atl-value="duration" data-step="${i}" value="${esc(s.duration)}" type="number" min="0" max="600" step="0.1">`:""}${!["pause","repeat"].includes(s.mode)?props+`<button class="small atl-wide" data-atl-action="add-prop" data-step="${i}">＋ 同时变化的属性</button>`:""}</div>`;
  }).join("");
  return `<details id="atlEditor" class="atl-editor" ${steps.length?"open":""}><summary>ATL 动画与变换 <small>${steps.length?steps.length+" 步":"可选"}</small></summary><div class="atl-body"><p class="hint">立即设置初始值，再添加带时长的变化步骤。对齐值 0–1 对应画面两端，偏移为像素；允许负值。</p><div class="atl-presets"><button class="small" data-atl-action="preset-slide">左右移动</button><button class="small" data-atl-action="preset-curve">弧线移动</button><button class="small" data-atl-action="preset-zoom">缩放渐显</button></div>${html}<button class="atl-wide" data-atl-action="add">＋ 添加动画步骤</button><button class="atl-wide" id="previewATL" ${steps.length?"":"disabled"}>${icon("play")} 预览动画</button><div class="hint">曲线控制点是 Bézier 控制值，不一定是经过的点。预览为近似效果，实际以 Ren'Py 为准。</div></div></details>`;
}
function bindATL(){
  const el=$("atlEditor");if(!el)return;
  el.querySelectorAll("[data-atl-value]").forEach(e=>e.oninput=()=>{
    const s=formValues.atlSteps[+e.dataset.step],k=e.dataset.atlValue;
    if(k==="duration")s.duration=e.value;else s.props[+e.dataset.prop][k]=e.value;
    applyEventChange();
  });
  el.querySelectorAll("[data-atl-action]").forEach(b=>b.onclick=()=>{
    const a=b.dataset.atlAction,i=+b.dataset.step,steps=formValues.atlSteps,s=steps[i];
    if(a.startsWith("preset")){
      const preset=a==="preset-slide"?[stepRow("set",[propRow("xalign",0),propRow("yalign",1)]),stepRow("ease",[propRow("xalign",1)],"1.0")]:
        a==="preset-curve"?[stepRow("set",[propRow("xalign",0),propRow("yalign",.8)]),stepRow("ease",[propRow("xalign",1),propRow("yalign",.8,"0.0")],"1.5")]:
        [stepRow("set",[propRow("zoom",.5),propRow("alpha",0)]),stepRow("ease",[propRow("zoom",1),propRow("alpha",1)],".8")];
      if(steps.length+preset.length>100){toast("动画最多 100 步","error");return;}if(steps.length){steps.splice(steps.at(-1)?.mode==="repeat"?steps.length-1:steps.length,0,...preset);}else formValues.atlSteps=preset;
    }else if(a==="add"){if(steps.length<100)steps.splice(steps.at(-1)?.mode==="repeat"?steps.length-1:steps.length,0,stepRow(steps.length?"ease":"set", [propRow(steps.length?"xalign":"zoom",steps.length?.5:1)]));}
    else if(a==="remove")steps.splice(i,1);
    else if(a==="up"||a==="down"){const j=i+(a==="up"?-1:1);if(j>=0&&j<steps.length)[steps[i],steps[j]]=[steps[j],steps[i]];}
    else if(a==="remove-prop")s.props.splice(+b.dataset.prop,1);
    else if(a==="add-prop"){const name=ATL_PROPS.find(x=>!s.props.some(p=>p.name===x[0]))?.[0];if(name)s.props.push(propRow(name,ATL_DEFAULTS[name]));}
    renderForm(true);if($("atlEditor"))$("atlEditor").open=true;
  });
  $("previewATL").onclick=openATLPreview;
}
let atlPreviewRAF=0,atlPreviewSteps=[],atlPreviewInitial={},atlPreviewToken=0,atlPreviewReady=false,atlPreviewAssetKey=null,atlPreviewDuration=0,atlPreviewSize={w:0,h:0,iw:0,ih:0};
function atlPoint(v){
  const [rw,rh]=project.resolution||[1920,1080];
  return [(v.xalign+v.xoffset/rw)*1000,(v.yalign+v.yoffset/rh)*1000];
}
function drawATLPath(){
  const points=Array.from({length:81},(_,i)=>atlPoint(atlFrame(atlPreviewSteps,atlPreviewDuration*i/80,atlPreviewInitial)));
  $("atlPath").setAttribute("points",points.map(p=>p.join(",")).join(" "));
}
function measureATL(){
  const stage=$("atlPreviewStage"),im=$("atlPreviewImage"),[rw]=project.resolution||[1920,1080];
  const w=stage.clientWidth,h=stage.clientHeight,iw=im.naturalWidth*w/rw,ih=im.naturalHeight*w/rw;
  atlPreviewSize={w,h,iw,ih};im.style.width=iw+"px";
}
function paintATL(t){
  const v=atlFrame(atlPreviewSteps,t,atlPreviewInitial),im=$("atlPreviewImage");
  const [rw,rh]=project.resolution||[1920,1080],{w,h,iw,ih}=atlPreviewSize;
  // Equivalent to anchor translation + zoom, but without per-frame layout changes.
  const x=(v.xalign+v.xoffset/rw)*w-v.xalign*iw*v.zoom+(iw*v.zoom-iw)/2;
  const y=(v.yalign+v.yoffset/rh)*h-v.yalign*ih*v.zoom+(ih*v.zoom-ih)/2;
  im.style.transform=`translate3d(${x}px,${y}px,0) rotate(${v.rotate}deg) scale(${v.zoom*v.xzoom},${v.zoom*v.yzoom})`;
  im.style.opacity=v.alpha;
  const [px,py]=atlPoint(v);$("atlPathDot").setAttribute("cx",px);$("atlPathDot").setAttribute("cy",py);
  $("atlScrub").value=t;
  const text=`${t.toFixed(2)} / ${atlPreviewDuration.toFixed(2)} 秒`;
  if($("atlTime").textContent!==text)$("atlTime").textContent=text;
}
function stopATLPreview(){cancelAnimationFrame(atlPreviewRAF);atlPreviewRAF=0;$("atlPlay").textContent="播放";}
function playATLPreview(){
  if(!atlPreviewReady||!$("atlPreviewDialog").open)return;
  stopATLPreview();const d=atlPreviewDuration;if(!d){paintATL(0);return;}
  const loop=atlPreviewSteps.at(-1)?.mode==="repeat",start=performance.now(),from=+$("atlScrub").value>=d?0:+$("atlScrub").value;
  $("atlPlay").textContent="暂停";
  function tick(now){
    if(!atlPreviewReady||!$("atlPreviewDialog").open){stopATLPreview();return;}
    let t=from+(now-start)/1000;if(loop)t%=d;else if(t>=d){paintATL(d);stopATLPreview();return;}
    paintATL(t);atlPreviewRAF=requestAnimationFrame(tick);
  }
  atlPreviewRAF=requestAnimationFrame(tick);
}
function setATLReady(ready,message=""){
  atlPreviewReady=ready;
  for(const id of ["atlPlay","atlRestart","atlScrub"])$(id).disabled=!ready;
  $("atlLoading").textContent=message;$("atlLoading").classList.toggle("hidden",!message);
  $("atlPreviewImage").style.visibility=ready?"visible":"hidden";
}
function resetATLAsset(){
  atlPreviewToken++;stopATLPreview();atlPreviewAssetKey=null;setATLReady(false);
  $("atlPreviewImage").removeAttribute("src");
}
async function openATLPreview(){
  if(!command()||!atlCode(formValues.atlSteps)){toast("请先修正动画参数","error");return;}
  const a=assetFor(formValues.target);if(!a){toast("此图像没有可直接预览的素材文件","error");return;}
  stopATLPreview();
  atlPreviewSteps=JSON.parse(JSON.stringify(formValues.atlSteps));atlPreviewDuration=atlDuration(atlPreviewSteps);
  atlPreviewInitial={...ATL_DEFAULTS,xalign:{left:0,right:1,center:.5,truecenter:.5}[formValues.placement]??.5,yalign:formValues.placement==="truecenter"?.5:1};
  const token=++atlPreviewToken,im=$("atlPreviewImage"),key=projectEpoch+":"+a.path;
  const reuse=atlPreviewAssetKey===key&&im.naturalWidth>0&&im.getAttribute("src")===a.url;
  $("atlPreviewName").textContent=formValues.target;
  $("atlPreviewStage").style.aspectRatio=(project.resolution||[1920,1080]).join("/");
  $("atlScrub").max=atlPreviewDuration;$("atlScrub").value=0;
  if(!reuse)setATLReady(false,"正在准备动画素材…");
  if(!$("atlPreviewDialog").open)$("atlPreviewDialog").showModal();
  drawATLPath();
  try{
    if(!reuse){
      const url=await decodedAsset(a);
      if(token!==atlPreviewToken||!$("atlPreviewDialog").open)return;
      atlPreviewAssetKey=null;
      if(im.getAttribute("src")!==url)im.src=url;
      if(im.decode)await im.decode();
      if(token!==atlPreviewToken||!$("atlPreviewDialog").open)return;
      atlPreviewAssetKey=key;
    }
    measureATL();paintATL(0);setATLReady(true);playATLPreview();
  }catch(e){
    if(token!==atlPreviewToken)return;
    setATLReady(false,"素材无法预览："+e.message);atlPreviewAssetKey=null;
  }
}
$("atlPathToggle").onchange=()=>$("atlPathOverlay").classList.toggle("hidden",!$("atlPathToggle").checked);
$("atlPlay").onclick=()=>atlPreviewRAF?stopATLPreview():playATLPreview();
$("atlRestart").onclick=()=>{if(!atlPreviewReady)return;stopATLPreview();paintATL(0);playATLPreview();};
$("atlScrub").oninput=()=>{if(!atlPreviewReady)return;stopATLPreview();paintATL(+$("atlScrub").value);};
$("closeATLPreview").onclick=()=>$("atlPreviewDialog").close();
$("atlPreviewDialog").addEventListener("close",()=>{if($("atlPreviewDialog").open)return;atlPreviewToken++;stopATLPreview();});
new ResizeObserver(()=>{if($("atlPreviewDialog").open&&atlPreviewReady){measureATL();paintATL(+$("atlScrub").value);}}).observe($("atlPreviewStage"));
function cancelEventEdit(render=true){
  if(!editing)return;
  editing=null;formValues=defaultForm();
  if(render)renderForm();
}
function finishEventEdit(){
  const invalid=editing&&!command();
  cancelEventEdit();
  if(invalid)toast("无效参数未写入，已保留最后一次有效修改");
}
$("cancelEdit").onclick=finishEventEdit;
function loadTransition(value,key){
  if(transitionLabels.has(value)){formValues[key]=value;return true;}
  let m=value.match(/^Dissolve\(([\d.]+)\)$/);
  if(m){formValues[key]="Dissolve";formValues.transitionDuration=m[1];return true;}
  m=value.match(/^Fade\(([\d.]+), 0, ([\d.]+)\)$/);
  if(m&&+m[1]===+m[2]){formValues[key]="Fade";formValues.transitionDuration=String(+m[1]+ +m[2]);return true;}
  return false;
}
function beginEventEdit(r,pos,index){
  // Re-clicking the current effect must not discard its form or undo group.
  if(r&&editing?.row===r.id&&editing.pos===pos&&editing.index===index){
    selectEffect(r,pos+":"+index);return;
  }
  // Never leave an unrelated effect editable if the new target is protected.
  if(editing)cancelEventEdit(true);
  if(!r||r.editable===false){toast("此对话为只读，不能修改","error");return;}
  const old=pos==="original"?r.original.find(x=>x.start===index):getEdits(r.id)[pos]?.[index];
  if(!old||pos==="original"&&eventDeleted(r,old))return;
  if(pos==="original"&&(!old.sourceSafe||old.copySafe!==true)){toast("原始事件包含注释、复杂块或未支持的语法，已保护，请使用源码编辑器","error");return;}
  const ev=pos==="original"?originalEvent(r,old):old,source=eventSource(ev),head=source.split("\n")[0].replace(/:$/,""),steps=parseATL(source);
  const prev={formValues,eventType,position,editing};
  formValues=defaultForm();eventType=ev.kind;position=pos==="after"?"after":"before";
  let ok=steps!==null;
  if(["show","scene","hide"].includes(eventType)){
    const v=visualParts(head);formValues.target=v.target;
    if(eventType==="show"){
      setSpriteTarget(v.target);formValues.placement=v.tail.match(/\bat\s+(left|center|right|truecenter)\b/)?.[1]||"";
      formValues.alias=v.tail.match(/\bas\s+(\S+)/)?.[1]||"";formValues.zorder=v.tail.match(/\bzorder\s+(-?\d+)/)?.[1]||"";
    }
    if(eventType==="hide")setHideTarget(v.target);
    ok=loadTransition(v.effect,"visualTransition")&&ok;
  }else if(eventType==="with")ok=loadTransition(head.slice(5),"transition")&&ok;
  else if(eventType==="pause")formValues.duration=head.slice(6);
  else if(eventType==="stop")formValues.fade=head.match(/fadeout\s+(\S+)$/)?.[1]||"0";
  else if(["music","sound","voice"].includes(eventType)){
    const rest=head.replace(/^(play music|play sound|voice)\s+/,""),s=readString(rest,0);
    if(s){formValues.target=s.text;formValues.fade=rest.slice(s.end).match(/fadein\s+(\S+)$/)?.[1]||"0";}else ok=false;
  }else ok=false;
  // Round-trip header check prevents dropping custom clauses or unsupported transitions.
  if(!ok||baseCommand()!==head){
    ({formValues,eventType,position,editing}=prev);toast("此事件含未支持的语法，已保留原始源码，暂不能可视化修改","error");return;
  }
  formValues.atlSteps=steps;editing={row:r.id,pos,index,lastCommand:command(),initialCommand:command(),initialKind:ev.kind,initialSource:source,lastEdit:0,undoDepth:-1};
  if(selectedId!==r.id||selectedIds.size!==1){setSingleSelection(r.id);refreshSelection(false);}
  renderForm();selectEffect(r,pos+":"+index);
  $("eventEditorTitle").scrollIntoView({block:"start"});
}

function updateCommand(){
  const c=command(),rows=selectedRows(),writable=rows.filter(r=>r.editable!==false),n=writable.length,skipped=rows.length-n;
  $("addBtn").classList.toggle("hidden",!!editing);
  if(editing){
    $("commandPreview").textContent=c||"参数无效 · 保留最后一次有效修改";
    $("addBtn").disabled=true;
    $("editModeStatus").textContent=c?(liveWrite?"实时编辑 · 自动写入":"实时编辑 · 待项目保存"):"参数无效 · 未写入";
    $("eventHint").textContent=c?"有效修改自动应用，可撤销。结束编辑无需保存。"+(eventType==="hide"?" 隐藏不包含显示位置或 ATL 动画。":""):"请修正参数；不会将无效指令写入脚本。";
    return;
  }
  const limit=writable.some(r=>getEdits(r.id)[position].length>=500);
  $("commandPreview").textContent=c||"请输入有效的素材名称、路径或参数";
  $("addBtn").disabled=!c||!n||limit;
  $("addBtn").innerHTML=icon("plus")+(rows.length>1?`添加到 ${n} 句对话`:"添加到当前对话");
  const hint=eventType==="scene"?"scene 会清空当前默认图层的立绘。":eventType==="voice"&&position==="after"?"后置语音会作用于后续对话；通常应选择对话前。":eventType==="show"?"同标签立绘自动替换表情。入场转场只作用于新登场图像；更换表情建议使用渐变。":eventType==="music"?"音乐路径相对于 game 目录。":eventType==="with"?"转场应用于此前的场景变化。":"事件将按当前对话的原始缩进插入。";
  $("eventHint").textContent=limit?"选中对话中有事件数量达到上限（500），请先删除部分事件。":!n&&skipped?"翻译对话仅供浏览，请在原始剧情脚本添加演出。":rows.length>1?`将分别插入 ${n} 句对话${position==="before"?"前":"后"}，可一次撤销。${skipped?` 跳过 ${skipped} 句只读对话。`:""} ${hint}`:hint;
}

function renderAll(full){
  closeContextMenu();selectedEffect=null;pasteSide=null;
  $("projectTitle").textContent=project.name;$("projectSubtitle").textContent=project.demo?"内置演示工程":`${project.files.length} 个脚本 · ${totalRows()} 句对话 · ${project.assets.length} 个素材`;
  updateWriteStatus();
  $("undoBtn").disabled=!undoStack.length;$("redoBtn").disabled=!redoStack.length;
  $("sourceBtn").disabled=!currentFile();$("exportBtn").disabled=!project.files.length;
  $("activeFile").textContent=activePath||"未打开脚本";$("fileSummary").textContent=(currentFile()?.parsed.labels.length||0)+" 个标签 · "+rowCount(currentFile())+" 句";
  $("statusInfo").textContent=`${totalRows()} 句对话 · ${countEdits()} 项本次会话修改 · UTF-8`;
  renderFiles();renderAssets();renderTimeline(full);renderPreview();if(full)renderForm();renderInspector();
}
// User-initiated valid changes update the existing event in place. Rendering
// alone never rewrites imported code. The live writer debounces disk I/O.
function applyEventChange(){
  const ref=editing,c=command(),r=selectedRow();
  if(!ref||!c||!r||r.id!==ref.row||r.editable===false||c===ref.lastCommand){updateCommand();return;}
  const x=effectAt(r,ref.pos+":"+ref.index);
  if(!x){cancelEventEdit(true);toast("效果已失效，请重新选择","error");return;}
  if(ref.pos==="original"&&!Object.hasOwn(getEdits(r.id).replace||{},ref.index)&&replacementCount(getEdits(r.id))>=500){toast("当前对话修改数量已达上限","error");return;}
  const ev={kind:eventType,code:c===ref.initialCommand&&eventType===ref.initialKind?ref.initialSource:c},now=performance.now();
  const merge=ref.undoDepth===undoStack.length&&now-ref.lastEdit<700;
  ref.lastCommand=c;ref.lastEdit=now;
  commit(()=>{
    const e=ensureEdits(r.id);
    if(ref.pos==="original"){
      e.replace=e.replace||{};
      const old=r.original.find(x=>x.start===ref.index);
      if(ev.code===eventSource(old)&&eventType===old.kind)delete e.replace[ref.index];
      else e.replace[ref.index]=ev;
    }else e[ref.pos][ref.index]=ev;
  },merge,true);
  ref.undoDepth=undoStack.length;
  selectEffect(r,ref.pos+":"+ref.index);
  updateCommand();
}
function addEvent(){
  if(editing)return;
  const shown=filteredRows();if([...selectedIds].some(id=>!filterMemo.index.has(id))){reconcileSelection(shown);renderTimeline(true);refreshSelection();toast("筛选条件已变化，请确认选中的对话后再添加。");return;}
  const c=command(),rows=selectedRows(),targets=rows.filter(r=>r.editable!==false);
  if(!c||!targets.length)return;
  if(targets.some(r=>getEdits(r.id)[position].length>=500)){toast("选中对话中有事件数量达到上限，未添加任何事件。","error");return;}
  const p=position,kind=eventType;
  commit(()=>{for(const r of targets){if(!edits[r.id])edits[r.id]={before:[],after:[]};edits[r.id][p].push({kind,code:c});}});
  toast(`已为 ${targets.length} 句对话添加${p==="before"?"前置":"后置"}演出${rows.length>targets.length?`，跳过 ${rows.length-targets.length} 句只读对话`:""}`,"success");
}

let dialogueEditRef=null;
function openDialogueEditor(r=selectedRow()){
  if(dialogueDeleted(r)){toast("请右键恢复对话后再编辑");return;}
  if(!r?.textSpan||r.editable===false){toast("该对话受保护，不能安全修改","error");return;}
  dialogueEditRef={row:r.id,epoch:projectEpoch};
  $("dialogueEditMeta").textContent=`${speakerName(r)} · ${r.file} · L${r.line}`;
  $("dialogueEditText").value=rowText(r);
  $("dialogueEditOriginal").textContent=r.text;
  $("dialogueEditHint").textContent=liveWrite?"应用后立即写入原 RPY 文件，并自动备份。":"应用后进入待保存修改列表。";
  $("dialogueEditDialog").showModal();$("dialogueEditText").focus();
}
function applyDialogueText(){
  const ref=dialogueEditRef,r=currentFile()?.rowMap?.get(ref?.row),v=$("dialogueEditText").value;
  if(!r||ref.epoch!==projectEpoch||!r.textSpan)return;
  if(v.length>100000||/[\x00-\x08\x0b-\x1f]/.test(v)){toast("文本包含不支持的控制字符或过长","error");return;}
  $("dialogueEditDialog").close();
  if(v===rowText(r))return;
  commit(()=>{const e=ensureEdits(r.id);if(v===r.text)delete e.text;else e.text=v;});
  toast("对话文本已修改","success");
}
$("editDialogueBtn").onclick=()=>openDialogueEditor();
$("applyDialogueText").onclick=applyDialogueText;
$("cancelDialogueText").onclick=$("closeDialogueEdit").onclick=()=>$("dialogueEditDialog").close();
$("restoreDialogueText").onclick=()=>{$("dialogueEditText").value=$("dialogueEditOriginal").textContent;};
$("dialogueEditText").onkeydown=e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();applyDialogueText();}};
$("dialogueEditDialog").addEventListener("close",()=>{dialogueEditRef=null;});

// Context actions use stable source offsets for original effects and
// the clicked row only; never implicitly delete a multiselection.
let contextTarget=null;
function closeContextMenu(restore=false){
  const old=contextTarget;contextTarget=null;$("contextMenu").classList.add("hidden");
  if(restore&&old?.focus?.isConnected)old.focus.focus({preventScroll:true});
}
function canDeleteEffect(r,p,i){
  if(!r||r.editable===false)return false;
  if(p==="original"){const ev=r.original.find(x=>x.start===i);return !!ev?.sourceSafe&&!eventDeleted(r,ev);}
  return ["before","after"].includes(p)&&!!getEdits(r.id)[p]?.[i];
}
function deleteEffect(r,p,i){
  if(!canDeleteEffect(r,p,i)){toast("该效果受保护，不能安全删除","error");return;}
  cancelEventEdit(false);
  commit(()=>{const e=ensureEdits(r.id);if(p==="original"){e.replace=e.replace||{};e.replace[i]=null;}else e[p].splice(i,1);});
  renderForm();toast("效果已删除 · 可撤销","success");
}
async function deleteDialogue(r,clear=false){
  if(!r?.textSpan||r.editable===false||dialogueDeleted(r))return;
  const epoch=projectEpoch,path=activePath;
  if(!clear&&!(await askConfirmation("删除这句对话",`L${r.line} · ${speakerName(r)}\n删除整句对话（保留前后演出与注释）。游戏中将跳过该句，可撤销。`,"删除对话",true)))return;
  if(epoch!==projectEpoch||path!==activePath)return;
  cancelEventEdit(false);
  commit(()=>{const e=ensureEdits(r.id);if(clear){e.text="";}else{delete e.text;e.deleteText=true;}});
  renderForm();toast(clear?"文本已清空 · 可撤销":"对话已删除 · 可撤销","success");
}
function restoreDialogue(r){
  if(!dialogueDeleted(r))return;
  commit(()=>{delete edits[r.id].deleteText;});toast("已恢复原始对话","success");
}
// The effect clipboard is project-local and contains an immutable source snapshot.
function effectAt(r,ref){
  if(!r||!ref)return null;
  const [p,i0]=ref.split(":"),i=Number(i0);
  if(p==="original"){
    const old=r.original.find(x=>x.start===i);
    if(!old||eventDeleted(r,old))return null;
    const ev=originalEvent(r,old);
    return {p,i,ev,copyable:ev===old?old.copySafe===true:true};
  }
  const ev=["before","after"].includes(p)?getEdits(r.id)[p]?.[i]:null;
  return ev?{p,i,ev,copyable:true}:null;
}
function focusDialogue(r){
  if(!r)return;
  $("dialogueList").querySelector(`[data-row="${r.index}"]`)?.focus({preventScroll:true});
}
function paintEffectSelection(){
  for(const node of $("dialogueList").querySelectorAll("[data-event-ref]")){
    const row=currentFile()?.parsed.rows[+node.closest("[data-row]").dataset.row];
    node.classList.toggle("effect-selected",!!selectedEffect&&row?.id===selectedEffect.row&&node.dataset.eventRef===selectedEffect.ref);
  }
  for(const node of $("stagedEvents").querySelectorAll("[data-inspect-ref]")){
    node.classList.toggle("effect-selected",!!selectedEffect&&selectedEffect.row===selectedId&&node.dataset.inspectRef===selectedEffect.ref);
  }
}
function selectEffect(r,ref){
  const x=effectAt(r,ref);if(!x||r.id!==selectedId)return;
  selectedEffect={row:r.id,ref};pasteSide=x.p==="after"?"after":"before";
  paintEffectSelection();
}
function updateEffectClipboard(){
  const el=$("effectClipboardStatus");
  if(!el)return;
  el.classList.toggle("hidden",!effectClipboard);
  el.textContent=effectClipboard?"已复制："+describeEvent(effectClipboard.event):"";
  el.title=effectClipboard?effectClipboard.event.code+"\n选择目标对话后 Ctrl+V 粘贴":"";
}
function copyEffect(r,ref,cut=false){
  const x=effectAt(r,ref);
  if(!x?.copyable){toast("该效果包含暂不支持安全复制的语法","error");return;}
  if(cut&&!canDeleteEffect(r,x.p,x.i)){toast("该效果受保护，不能剪切","error");return;}
  effectClipboard={event:{kind:x.ev.kind,code:eventSource(x.ev)},side:x.p==="after"?"after":"before"};
  updateEffectClipboard();
  if(cut)deleteEffect(r,x.p,x.i);
  toast((cut?"已剪切":"已复制")+"效果 · 选择目标对话后 Ctrl+V","success");
  focusDialogue(r);
}
function canPasteEffect(r,p){
  return !!effectClipboard&&!!r&&r.editable!==false&&["before","after"].includes(p)&&getEdits(r.id)[p].length<500;
}
function pasteEffect(r,p=null){
  if(!effectClipboard){toast("请先复制一个效果");return;}
  p=p||effectClipboard.side;
  if(!canPasteEffect(r,p)){toast("当前对话只读或效果数量已达上限","error");return;}
  const event={...effectClipboard.event},i=getEdits(r.id)[p].length;
  cancelEventEdit(false);
  commit(()=>ensureEdits(r.id)[p].push(event));
  selectEffect(r,p+":"+i);
  renderForm();focusDialogue(r);
  toast(`已粘贴到 L${r.line} · ${p==="before"?"前置":"后置"}演出，可撤销`,"success");
}
// Pointer-based effect drag: the source row can leave the virtual window.
let effectDrag=null,dragFrame=0,dropPaint=null,suppressDragClick=false;
function movableEffect(r,ref){
  const x=effectAt(r,ref);
  if(!x?.copyable||!canDeleteEffect(r,x.p,x.i))return null;
  if(x.p==="original"&&!Object.hasOwn(getEdits(r.id).replace||{},x.i)&&replacementCount(getEdits(r.id))>=500)return null;
  return x;
}
function dragDestination(d,x,y){
  const list=$("dialogueList"),rect=list.getBoundingClientRect();
  if(x<rect.left||x>=rect.right||y<rect.top||y>=rect.bottom)return null;
  const el=document.elementFromPoint(x,y),node=el?.closest("[data-row]");
  if(!node||!list.contains(node))return null;
  const r=currentFile()?.parsed.rows[+node.dataset.row];if(!r)return null;
  const side=el.closest("[data-event-position]")?.dataset.eventPosition||d.side;
  const cell=node.querySelector(`[data-event-position="${side}"]`);
  const same=r.id===d.row&&side===d.side;
  const valid=r.editable!==false&&!same&&getEdits(r.id)[side].length<500;
  return {r,side,cell,valid,same};
}
function clearDropPaint(){
  if(dropPaint){dropPaint.cell?.classList.remove("effect-drop-ok","effect-drop-no");dropPaint=null;}
}
function paintDrag(d){
  const target=dragDestination(d,d.x,d.y),ghost=$("effectDragGhost");
  if(dropPaint?.cell!==target?.cell||dropPaint?.valid!==target?.valid){
    clearDropPaint();
    if(target){target.cell?.classList.add(target.valid?"effect-drop-ok":"effect-drop-no");dropPaint=target;}
  }
  ghost.style.transform=`translate3d(${Math.min(d.x+14,Math.max(8,innerWidth-ghost.offsetWidth-8))}px,${Math.min(d.y+16,Math.max(8,innerHeight-ghost.offsetHeight-8))}px,0)`;
  const status=target?(target.same?"原位置 · 不移动":target.valid?`移动到 L${target.r.line} · ${target.side==="before"?"前置":"后置"}`:"此处不可移动"):"拖到目标对话 · 边缘自动滚动";
  if($("effectDragStatus").textContent!==status)$("effectDragStatus").textContent=status;
  ghost.classList.toggle("invalid",!!target&&!target.valid);
}
function dragTick(){
  dragFrame=0;const d=effectDrag;if(!d?.active)return;
  const list=$("dialogueList"),rect=list.getBoundingClientRect(),edge=Math.min(52,rect.height/3);
  if(d.x>=rect.left&&d.x<rect.right&&d.y>=rect.top-12&&d.y<=rect.bottom+12&&edge>0){
    const up=Math.max(0,Math.min(1,(rect.top+edge-d.y)/edge)),down=Math.max(0,Math.min(1,(d.y-rect.bottom+edge)/edge));
    const delta=(down-up)*24;
    if(Math.abs(delta)>.5){const old=list.scrollTop;list.scrollTop+=delta;if(list.scrollTop!==old){renderWindow();paintDrag(d);}}
  }
  dragFrame=requestAnimationFrame(dragTick);
}
function endEffectDrag(suppress=false){
  const d=effectDrag;effectDrag=null;
  cancelAnimationFrame(dragFrame);dragFrame=0;clearDropPaint();
  document.body.classList.remove("effect-dragging");$("effectDragGhost").classList.add("hidden");
  if(d?.active&&suppress)suppressDragClick=true;
  if(d?.capture?.hasPointerCapture(d.pointer))d.capture.releasePointerCapture(d.pointer);
}
function beginEffectDrag(e){
  if(e.button!==0||!e.isPrimary||effectDrag||e.target.closest("button,input,textarea,select"))return;
  const chip=e.target.closest("[data-event-ref],[data-inspect-ref]");if(!chip)return;
  const row=chip.closest("[data-row]"),r=row?currentFile()?.parsed.rows[+row.dataset.row]:selectedRow();
  const ref=chip.dataset.eventRef||chip.dataset.inspectRef,x=movableEffect(r,ref);
  if(!x)return;
  effectDrag={pointer:e.pointerId,capture:e.currentTarget,epoch:projectEpoch,path:activePath,row:r.id,ref,side:x.p==="after"?"after":"before",event:x.ev,code:eventSource(x.ev),kind:x.ev.kind,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,active:false};
}
function moveEffectDrag(e){
  const d=effectDrag;if(!d||e.pointerId!==d.pointer)return;
  if(d.epoch!==projectEpoch||d.path!==activePath||!(e.buttons&1)){endEffectDrag(d.active);return;}
  d.x=e.clientX;d.y=e.clientY;
  if(!d.active){
    if(Math.hypot(d.x-d.startX,d.y-d.startY)<6)return;
    if(editing)cancelEventEdit(true);
    if(document.body.classList.contains("busy")||document.querySelector("dialog[open]")){endEffectDrag();return;}
    d.active=true;closeContextMenu();closePicker();
    d.capture.setPointerCapture(d.pointer);
    document.body.classList.add("effect-dragging");
    $("effectDragTitle").textContent=describeEvent(d.event);
    $("effectDragGhost").classList.remove("hidden");
    dragFrame=requestAnimationFrame(dragTick);
  }
  e.preventDefault();paintDrag(d);
}
function dropEffectDrag(e){
  const d=effectDrag;if(!d||e.pointerId!==d.pointer)return;
  if(!d.active){endEffectDrag();return;}
  e.preventDefault();
  const target=dragDestination(d,e.clientX,e.clientY);
  endEffectDrag(true);
  if(!target?.valid){if(target&&!target.same)toast("目标对话只读或演出数量已达上限","error");return;}
  if(d.epoch!==projectEpoch||d.path!==activePath||editing)return;
  const source=currentFile()?.rowMap?.get(d.row),x=movableEffect(source,d.ref);
  if(!x||x.ev!==d.event||eventSource(x.ev)!==d.code){toast("原效果已变化，请重新拖动","error");return;}
  const r=target.r,p=target.side,ev={kind:d.kind,code:d.code};
  // Source removal and destination insertion must be one undoable write.
  setSingleSelection(r.id);afterPreview=false;
  commit(()=>{
    const from=ensureEdits(source.id);
    if(x.p==="original"){from.replace=from.replace||{};from.replace[x.i]=null;}
    else from[x.p].splice(x.i,1);
    ensureEdits(r.id)[p].push(ev);
  });
  const i=getEdits(r.id)[p].length-1;
  selectEffect(r,p+":"+i);scrollToRow(r.id);focusDialogue(r);rememberWorkspace();
  toast(`已移动 L${source.line} → L${r.line} · ${p==="before"?"前置":"后置"}演出，可撤销`,"success");
}
for(const id of ["dialogueList","stagedEvents"]){
  const host=$(id);host.addEventListener("pointerdown",beginEffectDrag);
  host.addEventListener("lostpointercapture",e=>{if(effectDrag?.pointer===e.pointerId)endEffectDrag(true);});
  host.addEventListener("dragstart",e=>{if(e.target.closest("[data-event-ref],[data-inspect-ref]"))e.preventDefault();});
}
document.addEventListener("pointerdown",()=>{suppressDragClick=false;},true);
document.addEventListener("pointermove",moveEffectDrag,{passive:false});
document.addEventListener("pointerup",dropEffectDrag);
document.addEventListener("pointercancel",e=>{if(effectDrag?.pointer===e.pointerId)endEffectDrag(true);});
document.addEventListener("click",e=>{if(suppressDragClick&&e.detail>0){suppressDragClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
document.addEventListener("keydown",e=>{if(effectDrag?.active&&e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();endEffectDrag(true);}},true);
window.addEventListener("blur",()=>endEffectDrag(true));
function openContextMenu(e,r,ref=null,side=null){
  if(!r)return;e.preventDefault();closeContextMenu();
  selectRow(r.id,{type:"contextmenu"});
  pasteSide=side;
  if(ref)selectEffect(r,ref);
  const menu=$("contextMenu"),items=[];
  const dest=pasteSide||effectClipboard?.side||"before";
  if(ref){
    const x=effectAt(r,ref);if(!x)return;
    const {p,i,ev}=x;
    const old=p==="original"?r.original.find(x=>x.start===i):ev;
    items.push(["复制效果",()=>copyEffect(r,ref),!x.copyable,false,"Ctrl+C"]);
    items.push(["剪切效果",()=>copyEffect(r,ref,true),!x.copyable||!canDeleteEffect(r,p,i),false,"Ctrl+X"]);
    items.push(["粘贴效果",()=>pasteEffect(r,dest),!canPasteEffect(r,dest),false,"Ctrl+V"]);
    items.push(["修改效果",()=>beginEventEdit(r,p,i),r.editable===false||p==="original"&&!old.sourceSafe,false]);
    items.push(["删除效果",()=>deleteEffect(r,p,i),!canDeleteEffect(r,p,i),true]);
  }else{
    items.push(["粘贴效果",()=>pasteEffect(r,dest),!canPasteEffect(r,dest),false,"Ctrl+V"]);
    items.push(["粘贴到前置演出",()=>pasteEffect(r,"before"),!canPasteEffect(r,"before"),false]);
    items.push(["粘贴到后置演出",()=>pasteEffect(r,"after"),!canPasteEffect(r,"after"),false]);
    if(dialogueDeleted(r)){
      items.push(["恢复原始对话",()=>restoreDialogue(r),false,false]);
    }else{
      const disabled=!r.textSpan||r.editable===false;
      items.push(["修改对话文本",()=>openDialogueEditor(r),disabled,false]);
      items.push(["清空文本（保留对话）",()=>deleteDialogue(r,true),disabled||rowText(r)==="",false]);
      items.push(["删除整句对话",()=>deleteDialogue(r,false),disabled,true]);
    }
  }
  menu.replaceChildren();
  const title=document.createElement("div");title.className="context-title";title.textContent=ref?"演出效果":"对话 · L"+r.line;menu.append(title);
  contextTarget={epoch:projectEpoch,path:activePath,focus:$("dialogueList").querySelector(`[data-row="${r.index}"]`)||$("selectedText")};
  for(const [label,fn,disabled,danger,shortcut] of items){
    const b=document.createElement("button");b.type="button";b.role="menuitem";b.disabled=disabled;
    const name=document.createElement("span");name.textContent=label;b.append(name);
    if(shortcut){const k=document.createElement("kbd");k.textContent=shortcut;b.append(k);}
    if(danger)b.classList.add("context-danger");
    b.onclick=()=>{const t=contextTarget;closeContextMenu(true);if(t?.epoch===projectEpoch&&t.path===activePath)Promise.resolve(fn()).catch(err=>toast(err.message,"error"));};
    menu.append(b);
  }
  menu.classList.remove("hidden");
  menu.style.left=Math.max(8,Math.min(e.clientX,innerWidth-menu.offsetWidth-8))+"px";
  menu.style.top=Math.max(8,Math.min(e.clientY,innerHeight-menu.offsetHeight-8))+"px";
  menu.querySelector("button:not(:disabled)")?.focus({preventScroll:true});
}
$("dialogueList").addEventListener("contextmenu",e=>{
  const el=e.target.closest("[data-row]");if(!el)return;
  openContextMenu(e,currentFile()?.parsed.rows[+el.dataset.row],e.target.closest("[data-event-ref]")?.dataset.eventRef,e.target.closest("[data-event-position]")?.dataset.eventPosition||null);
});
$("stagedEvents").addEventListener("contextmenu",e=>{
  const ref=e.target.closest("[data-inspect-ref]")?.dataset.inspectRef;if(ref)openContextMenu(e,selectedRow(),ref);
});
$("stagedEvents").addEventListener("click",e=>{
  if(e.target.closest("button"))return;
  const el=e.target.closest("[data-inspect-ref]");if(!el)return;
  const r=selectedRow(),ref=el.dataset.inspectRef;
  selectEffect(r,ref);
  if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&!window.getSelection()?.toString()){
    const [p,i]=ref.split(":");beginEventEdit(r,p,+i);
  }
  // The inspector may have been rebuilt when the active effect changed.
  [...$("stagedEvents").querySelectorAll("[data-inspect-ref]")].find(n=>n.dataset.inspectRef===ref)?.focus({preventScroll:true});
});
$("selectedText").addEventListener("contextmenu",e=>openContextMenu(e,selectedRow()));
$("selectedText").addEventListener("click",()=>{selectedEffect=null;pasteSide=null;paintEffectSelection();$("selectedText").focus({preventScroll:true});});
document.addEventListener("keydown",e=>{
  if(!(e.ctrlKey||e.metaKey)||e.altKey||e.shiftKey||e.repeat||document.body.classList.contains("library-mode")||document.querySelector("dialog[open]")||document.body.classList.contains("busy"))return;
  const k=e.key.toLowerCase(),active=document.activeElement;
  if(!["c","x","v"].includes(k)||active?.closest("input,textarea,select,[contenteditable=true]"))return;
  if(window.getSelection()?.toString())return;
  if(!contextTarget&&!active?.closest("#dialogueList,#stagedEvents,#selectedText"))return;
  const r=selectedRow();if(!r)return;
  if(k==="v"){
    if(!effectClipboard)return;
    e.preventDefault();e.stopImmediatePropagation();closeContextMenu(true);pasteEffect(r,pasteSide);return;
  }
  if(selectedEffect?.row!==r.id)return;
  e.preventDefault();e.stopImmediatePropagation();closeContextMenu(true);copyEffect(r,selectedEffect.ref,k==="x");
},true);
document.addEventListener("pointerdown",e=>{if(contextTarget&&!e.target.closest("#contextMenu"))closeContextMenu();},true);
document.addEventListener("wheel",e=>{if(contextTarget&&!e.target.closest?.("#contextMenu"))closeContextMenu();},true);
window.addEventListener("resize",()=>closeContextMenu());
document.addEventListener("keydown",e=>{
  if(!contextTarget)return;
  if(e.key==="Escape"){e.preventDefault();e.stopImmediatePropagation();closeContextMenu(true);return;}
  if(["ArrowUp","ArrowDown"].includes(e.key)){
    e.preventDefault();const a=[...$("contextMenu").querySelectorAll("button:not(:disabled)")],i=a.indexOf(document.activeElement);
    a[(i+(e.key==="ArrowDown"?1:-1)+a.length)%a.length]?.focus();
  }
},true);

// Fit the stage to the actual available rectangle, preserving game aspect ratio.
function fitPreviewStage(){
  const fit=$("stageFit"),stage=$("stage"),[w,h]=project.resolution||[1920,1080];
  if(!fit.clientWidth||!fit.clientHeight)return;
  const scale=Math.min(fit.clientWidth/w,fit.clientHeight/h);
  stage.style.width=Math.max(1,Math.floor(w*scale))+"px";
  stage.style.height=Math.max(1,Math.floor(h*scale))+"px";
}
function setPreviewFocus(on){
  document.body.classList.toggle("preview-focus",on);
  $("focusPreviewBtn").setAttribute("aria-pressed",String(on));
  $("focusPreviewBtn").textContent=on?"⛶ 返回工作区":"⛶ 放大预览";
  if(!on&&typeof applyLayout==="function")applyLayout();
  requestAnimationFrame(()=>{fitPreviewStage();if(!on&&typeof refreshLayoutViews==="function")refreshLayoutViews();});
}
$("focusPreviewBtn").onclick=()=>setPreviewFocus(!document.body.classList.contains("preview-focus"));
new ResizeObserver(fitPreviewStage).observe($("stageFit"));
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&document.body.classList.contains("preview-focus")&&!document.querySelector("dialog[open]")){
    e.preventDefault();setPreviewFocus(false);
  }
});
