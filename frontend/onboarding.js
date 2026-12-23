/* studio-ui-revision: 0.3.12 */
/* In-workspace guided tour. The real controls stay in place and are
   highlighted through a transparent modal. No game source is changed. */
const guideSteps=[
  {target:["#homeBtn"],group:["#homeBtn","#importFolderBtn"],title:"管理与切换工程",description:"顶部「工程库」可以返回最近工程列表，「打开工程」用于导入另一个 Ren'Py 工程。当前工程名称显示在左上方。",tip:"切换工程时会检查未保存修改，避免丢失工作。"},
  {target:["#fileTree .tree-row.active","#fileTree"],title:"选择剧情脚本",description:"左侧工程资源列出已识别的 RPY 文件。点击脚本即可切换章节，中央会显示该文件的对话和演出。",tip:"顶部「工程库」返回工程列表，「打开工程」可切换到其他游戏。"},
  {target:["#assetGrid","#assetSearch"],group:["#assetTabs","#assetSearch","#assetGrid"],title:"浏览与搜索素材",description:"素材库可以按目录浏览图片、立绘和音频，也可以使用上方分类和搜索框查找素材。点击素材会填入右侧演出参数。",tip:"拖动资源栏的分隔线，可以调整素材库大小。"},
  {target:["#dialogueList .dialogue-row.active","#dialogueList",".table-head"],title:"选择一句对话",description:"单击中间的对话行，预览与右侧检查器会同步定位。双击对话文字可修改台词；Ctrl 点击多选，Shift 点击连续选择。",tip:"前置演出在这句对话之前执行，后置演出在这句对话之后执行。"},
  {target:[".timeline-head"],group:["#labelFilter","#dialogueSearch","#returnSelectedBtn"],title:"筛选与定位对话",description:"使用标签下拉框筛选 label，或输入关键词搜索台词。轨道上方的「定位对话」可跳回当前选中的句子。",tip:"拖动已有演出标签可移动到其他对话；右键可以复制、删除等。"},
  {target:["#stage"],title:"查看当前场景",description:"这里显示当前对话的背景、立绘和文字。选择不同对话即可查看对应画面；直接点击画面可进入连续剧情预览。",tip:"预览是对 Ren'Py 常见演出的近似模拟，不执行真实游戏逻辑。"},
  {target:[".stage-controls"],title:"剧情播放与预览控制",description:"点击「剧情播放」重播当前句演出，再点击画面推进。上一句、下一句用于定位；试听可播放当前 BGM，「预览后置」查看本句之后的演出。",tip:"画面获得焦点后，Enter 或空格也可以推进。"},
  {target:[".preview-options"],title:"切换对话框与放大预览",description:"勾选「工程对话框」可尝试使用游戏自己的对话框样式；点击「放大预览」可暂时隐藏两侧工具栏和对话轨道。",tip:"按 Esc 或点击返回工作区，即可恢复编辑布局。"},
  {target:["#gameScreensBtn"],group:["#gameScreensBtn","#diagBtn"],title:"游戏界面与导入诊断",description:"「游戏界面预览」可查看工程中的主菜单、设置、存读档等 screen 的静态近似效果；「导入诊断」显示解析情况及跳过的内容。",tip:"真实界面与游戏逻辑仍需通过 Ren'Py SDK 运行确认。"},
  {target:["#positionTabs"],title:"选择演出的执行时机",description:"在右侧选择「对话前」或「对话后」，决定新增演出插入当前台词的哪个位置。",tip:"例如对话前显示立绘，对话后隐藏立绘。"},
  {target:["#typeGrid"],title:"选择演出类型",description:"这里可以添加背景、显示或隐藏立绘、音乐、音效、语音、转场和等待。选择类型后，下方会出现对应的参数。",tip:"显示立绘支持角色、表情、位置及 ATL 动画；隐藏立绘按角色标签执行。"},
  {target:["#eventFields .field","#eventFields","#commandPreview"],title:"设置演出参数",description:"选择素材并设置位置、转场、时长等参数。不同演出类型会显示不同选项；显示立绘还可以设置 ATL 动画。",tip:"下方代码预览会显示即将生成的 Ren'Py 指令。"},
  {target:["#addBtn","#eventEditorTitle"],title:"添加到当前对话",description:"参数设置完成后，点击添加按钮，即可把演出插入所选对话的前置或后置轨道。",tip:"如果已选多句可编辑对话，会批量添加同一演出。引导本身不会添加任何内容。"},
  {target:[".selection-actions","#selectedText"],title:"修改台词与返回选中对话",description:"右侧显示当前选中的台词。点击「修改对话文本」可编辑文字；「返回所选对话」可将轨道滚动到当前编辑位置。",tip:"翻看其他对话时，也可以随时找回当前编辑的句子。"},
  {target:["#stagedEvents .staged-event","#stagedEvents .event-group-title","#stagedEvents"],title:"修改已有演出",description:"单击轨道上的效果标签，或右侧当前对话的演出卡片，即可直接修改参数。有效修改自动应用，无需单独保存。",tip:"Ctrl+C / Ctrl+V 复制粘贴，右键删除，拖动移动；复杂原始代码会受到保护。"},
  {target:["#undoBtn"],group:["#undoBtn","#redoBtn","#saveBtn"],title:"撤销、重做与实时保存",description:"Ctrl+Z 撤销，Ctrl+Y 重做。默认实时写入 RPY，并在写入前备份；关闭实时写入后，点击保存或 Ctrl+S 手动写入。",tip:"软件会检测外部文件修改，避免直接覆盖冲突内容。"},
  {target:["#sourceBtn"],group:["#sourceBtn","#exportBtn"],title:"查看源码与导出",description:"点击「源码」查看修改前后的 RPY，或点击「导出」生成修改后的脚本 ZIP。",tip:"实时写入已开启时，不需要每次导出才能在游戏中生效。"},
  {target:["#sdkBtn"],group:["#sdkBtn","#lintBtn","#runBtn","#helpBtn"],title:"设置 SDK、检查与运行",description:"齿轮中可以设置 Ren'Py SDK、实时写入和布局。「检查」运行 Lint，「运行」启动游戏。右上角问号可查看帮助并重新开始本引导。",tip:"现在可以开始编辑了！建议先在演示工程或游戏副本中练习。"}
];
let guideIndex=0,guideSeen=false,guideRequested=false,guidePending=false;
let guideRAF=0,guideScroll=null,guideWasFocused=false,guideObserver=null;
const guideDialog=$("workspaceGuide");
function applyGuideConfig(c){guideSeen=guideSeen||c.workspaceGuideSeen===true;}
function guideVisible(el){
  if(!el||!el.isConnected||!el.getClientRects().length)return false;
  const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(el).visibility!=="hidden";
}
function guideTargets(){
  const step=guideSteps[guideIndex];
  const first=step.target.map(s=>document.querySelector(s)).find(guideVisible);
  if(!first)return [];
  const group=(step.group||[]).map(s=>document.querySelector(s)).filter(guideVisible);
  return group.length?group:[first];
}
function guideClip(el){
  const r=el.getBoundingClientRect();
  let left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom);
  for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){
    const cs=getComputedStyle(p),pr=p.getBoundingClientRect();
    if(/auto|scroll|hidden|clip/.test(cs.overflowX)){left=Math.max(left,pr.left+p.clientLeft);right=Math.min(right,pr.left+p.clientLeft+p.clientWidth);}
    if(/auto|scroll|hidden|clip/.test(cs.overflowY)){top=Math.max(top,pr.top+p.clientTop);bottom=Math.min(bottom,pr.top+p.clientTop+p.clientHeight);}
  }
  return right-left>1&&bottom-top>1?{left,top,right,bottom}:null;
}
const guideClamp=(v,min,max)=>Math.max(min,Math.min(v,Math.max(min,max)));
function guidePlace(){
  guideRAF=0;if(!guideDialog.open)return;
  const card=$("guideCard"),spot=$("guideSpotlight"),shade=$("guideShade");
  const rects=guideTargets().map(guideClip).filter(Boolean),W=innerWidth,H=innerHeight;
  const margin=12,gap=14;
  card.style.width=`${Math.min(365,W-margin*2)}px`;
  const w=card.offsetWidth,h=card.offsetHeight;
  if(!rects.length){
    spot.hidden=true;shade.hidden=false;
    card.style.left=`${Math.max(margin,(W-w)/2)}px`;card.style.top=`${Math.max(margin,(H-h)/2)}px`;
    card.dataset.side="center";return;
  }
  const pad=5;
  const r={left:Math.max(0,Math.min(...rects.map(x=>x.left))-pad),top:Math.max(0,Math.min(...rects.map(x=>x.top))-pad),
    right:Math.min(W,Math.max(...rects.map(x=>x.right))+pad),bottom:Math.min(H,Math.max(...rects.map(x=>x.bottom))+pad)};
  spot.hidden=false;shade.hidden=true;
  Object.assign(spot.style,{left:`${r.left}px`,top:`${r.top}px`,width:`${r.right-r.left}px`,height:`${r.bottom-r.top}px`});
  const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2;
  // Narrow the card when a side has just enough room. Prefer zero overlap
  // with the real control, then the shortest distance and comfortable width.
  const candidates=["right","left","bottom","top"].map(side=>{
    const room=side==="right"?W-margin-r.right-gap:side==="left"?r.left-gap-margin:w;
    const cw=room>=260?Math.min(w,room):w;
    card.style.width=`${cw}px`;
    const ch=card.offsetHeight;
    const px=side==="right"?r.right+gap:side==="left"?r.left-cw-gap:cx-cw/2;
    const py=side==="bottom"?r.bottom+gap:side==="top"?r.top-ch-gap:cy-ch/2;
    const x=guideClamp(px,margin,W-cw-margin),y=guideClamp(py,margin,H-ch-margin);
    const overlap=Math.max(0,Math.min(x+cw,r.right)-Math.max(x,r.left))*Math.max(0,Math.min(y+ch,r.bottom)-Math.max(y,r.top));
    return {side,x,y,w:cw,score:overlap*100+Math.abs(px-x)+Math.abs(py-y)+(w-cw)*.2};
  }).sort((a,b)=>a.score-b.score);
  const best=candidates[0];
  card.style.width=`${best.w}px`;card.style.left=`${best.x}px`;card.style.top=`${best.y}px`;
  card.dataset.side=best.side;
}
function scheduleGuidePlace(){
  if(guideDialog.open&&!guideRAF)guideRAF=requestAnimationFrame(guidePlace);
}
function renderGuide(){
  if(!guideDialog.open)return;
  const step=guideSteps[guideIndex];
  $("guideStep").textContent=`第 ${guideIndex+1} / ${guideSteps.length} 步`;
  $("guideTitle").textContent=step.title;$("guideDescription").textContent=step.description;$("guideTip").textContent=step.tip;
  $("guideProgress").style.width=`${(guideIndex+1)/guideSteps.length*100}%`;
  $("guideBack").disabled=guideIndex===0||guidePending;
  $("guideNext").disabled=guidePending;$("guideSkip").disabled=guidePending;
  $("guideNext").textContent=guideIndex===guideSteps.length-1?"我了解了 · 完成":"我了解了";
  const targets=guideTargets();
  targets[0]?.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
  guideObserver?.disconnect();
  if(targets.length){guideObserver=new ResizeObserver(scheduleGuidePlace);targets.forEach(t=>guideObserver.observe(t));}
  guidePlace();scheduleGuidePlace();
}
function startWorkspaceGuide(){
  if(guideDialog.open||guidePending||busy||document.body.classList.contains("library-mode")||document.querySelector("dialog[open]"))return false;
  guideRequested=false;guideIndex=0;
  closePicker();closeContextMenu();endEffectDrag(true);
  if(storyPreview){stopStoryPreview();renderPreview();}
  guideWasFocused=document.body.classList.contains("preview-focus");
  guideScroll=[...new Set([document.scrollingElement,...document.querySelectorAll(".workspace,.sidebar,.inspector,.center,#fileTree,#assetGrid,#dialogueList")])].filter(Boolean).map(el=>[el,el.scrollLeft,el.scrollTop]);
  if(guideWasFocused)setPreviewFocus(false);
  guideDialog.showModal();renderGuide();$("guideNext").focus({preventScroll:true});
  return true;
}
function maybeStartWorkspaceGuide(){
  if(guideSeen&&!guideRequested)return;
  if(document.body.classList.contains("library-mode"))return;
  guideRequested=true;
  startWorkspaceGuide();
}
async function finishGuide(){
  if(guidePending||!guideDialog.open)return;
  guidePending=true;guideSeen=true;guideRequested=false;
  // Close immediately so skipping never holds up editing.
  guideDialog.close();
  try{await rpc("preferences",{workspaceGuideSeen:true});}
  catch(e){toast("本次引导已结束，但完成状态保存失败："+e.message,"error");}
  finally{guidePending=false;}
}
guideDialog.addEventListener("close",()=>{
  cancelAnimationFrame(guideRAF);guideRAF=0;guideObserver?.disconnect();guideObserver=null;
  const saved=guideScroll,focused=guideWasFocused;guideScroll=null;guideWasFocused=false;
  if(focused)setPreviewFocus(true);
  if(saved)for(const [el,x,y] of saved)if(el.isConnected){el.scrollLeft=x;el.scrollTop=y;}
});
guideDialog.addEventListener("cancel",e=>{e.preventDefault();finishGuide();});
$("guideBack").onclick=()=>{if(guideIndex>0&&!guidePending){guideIndex--;renderGuide();$("guideNext").focus({preventScroll:true});}};
$("guideNext").onclick=()=>{if(guidePending)return;if(guideIndex===guideSteps.length-1)finishGuide();else{guideIndex++;renderGuide();$("guideNext").focus({preventScroll:true});}};
$("guideSkip").onclick=finishGuide;
$("libraryGuide").onclick=()=>{guideRequested=true;toast("打开任意工程或演示工程后，将开始新手引导。");};
$("reopenGuide").onclick=()=>{$("helpDialog").close();guideRequested=true;maybeStartWorkspaceGuide();};
$("diagDialog").addEventListener("close",()=>{if(guideRequested)maybeStartWorkspaceGuide();});
window.addEventListener("resize",()=>{if(guideDialog.open)renderGuide();});
document.addEventListener("scroll",scheduleGuidePlace,true);
