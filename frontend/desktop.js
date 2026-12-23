/* studio-ui-revision: 0.3.12 */
/* Desktop bridge: the UI never writes files or starts processes directly. */
let busy=false,sdkPath="",jobTimer=null,sourceToken=0,recentProjects=[],workspaceTimer=null,workspacePending=null,workspaceWrite=Promise.resolve();
async function rpc(op,data={},timeout=0){
  if(typeof window.pywebview?.api?.dispatch!=="function")throw new Error("本地 Python 接口尚未就绪");
  let timer;
  try{
    const pending=Promise.resolve(window.pywebview.api.dispatch(op,data));
    const res=timeout?await Promise.race([pending,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(op+"：本地接口响应超时")),timeout);})]):await pending;
    if(!res?.ok)throw new Error(res?.error||"后端操作失败");
    return res.data;
  }finally{clearTimeout(timer);}
}
async function ensureAsset(a){
  if(a.url)return a.url;
  if(a.loading)return a.loading;
  const epoch=projectEpoch;
  a.loading=rpc("asset",{path:a.path}).then(d=>{
    if(epoch!==projectEpoch)throw new Error("工程已切换");
    const binary=atob(d.base64),bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    a.url=URL.createObjectURL(new Blob([bytes],{type:d.mime}));
    return a.url;
  }).finally(()=>{a.loading=null;});
  return a.loading;
}
function diagnosticReport(){
  const d=project.diagnostics||{},rows=totalRows();
  const lines=["Ren'Py Studio Desktop 0.3.12 · 导入诊断",
    `工程：${project.name}`,`脚本：${project.files.length} · 对话：${rows} · 图片：${d.images??0} · 音频：${d.audio??0}`,
    `RPA 归档：${d.archives?.length??0} · RPYC：${d.compiled??0} · 无法读取的脚本：${d.unreadable?.length??0}`,""];
  lines.push("素材预览：",thumbDiagnosticReport(),"");
  if(project.warnings?.length)lines.push("导入警告：",...project.warnings,"");
  if(d.archives?.length)lines.push("未读取的 RPA：",...d.archives,"");
  for(const f of project.files){
    const p=f.parsed,x=p.diagnostics||{},readonly=f.readonlyCount??0;
    lines.push(`${f.path} — ${rowCount(f)} 句（${readonly} 句只读），${p.labels.length} 个标签`,
      `  逻辑语句 ${x.logical??0}；疑似未识别对话 ${x.skipped_candidates??0}；翻译块 ${x.translation_blocks??0}；未闭合 ${x.unclosed??0}；未支持块 ${x.unsupported_blocks??0}；菜单标题 ${x.menu_captions??0}`,
      `  顶层剧情对话 ${x.flat_rows??0}；ATL 演出块 ${x.atl_blocks??0}；跳过的非剧情块语句 ${x.blocked_lines??0}`);
    for(const sample of x.samples||[])lines.push(`  L${sample.line}: ${sample.reason}`);
  }
  return lines.join("\n");
}
function showDiagnostics(){
  $("diagText").value=diagnosticReport();
  if(!$("diagDialog").open)$("diagDialog").showModal();
}
async function action(fn){
  if(busy||confirmationResolve)return;
  busy=true;document.body.classList.add("busy");
  try{return await fn();}catch(e){toast(e.message||String(e),"error");}
  finally{busy=false;document.body.classList.remove("busy");}
}
let confirmationResolve=null;
function askConfirmation(title,message,ok="确定",danger=false){
  if(confirmationResolve)return Promise.resolve(false);
  const dialog=$("confirmDialog");
  $("confirmTitle").textContent=title;$("confirmMessage").textContent=message;
  $("confirmOk").textContent=ok;$("confirmOk").classList.toggle("danger",danger);
  return new Promise(resolve=>{
    confirmationResolve=resolve;dialog.showModal();$("confirmCancel").focus();
  });
}
function finishConfirmation(result){
  const resolve=confirmationResolve;confirmationResolve=null;
  if($("confirmDialog").open)$("confirmDialog").close();
  if(resolve)resolve(result);
}
$("confirmOk").onclick=()=>finishConfirmation(true);
$("confirmCancel").onclick=$("confirmClose").onclick=()=>finishConfirmation(false);
$("confirmDialog").addEventListener("cancel",e=>{e.preventDefault();finishConfirmation(false);});
$("confirmDialog").addEventListener("close",()=>{if(confirmationResolve&&!$("confirmDialog").open)finishConfirmation(false);});
let liveWrite=true,persistedState="{}",liveTimer=null,livePromise=null,liveError="",lastBackup="";
const hasUnsaved=()=>JSON.stringify(edits)!==persistedState;
function resetLiveState(){
  clearTimeout(liveTimer);liveTimer=null;persistedState="{}";liveError="";lastBackup="";
}
function updateWriteStatus(){
  const dirty=hasUnsaved(),label=liveError?"写入失败 · 待重试":livePromise?"正在写入 RPY…":dirty?(liveWrite?"即将写入 RPY…":"有未保存修改"):(liveWrite?"实时写入 · 已同步":"已保存");
  $("projectStatus").classList.toggle("dirty",dirty||!!liveError);
  $("dirtyText").textContent=label;$("projectStatus").title=liveError||lastBackup||label;
  $("saveBtn").disabled=!dirty&&!liveError;
}
function scheduleLiveWrite(){
  clearTimeout(liveTimer);
  if(liveWrite&&hasUnsaved()){liveError="";liveTimer=setTimeout(()=>{flushLiveWrite().catch(()=>{});},120);}
  updateWriteStatus();
}
async function flushLiveWrite(){
  clearTimeout(liveTimer);liveTimer=null;
  if(livePromise)return livePromise;
  if(!hasUnsaved()){liveError="";updateWriteStatus();return true;}
  const epoch=projectEpoch,root=project.root;
  livePromise=(async()=>{
    try{
      while(hasUnsaved()&&epoch===projectEpoch){
        const snapshot=JSON.stringify(edits);
        const result=await rpc("live_save",{root,edits:JSON.parse(snapshot)});
        if(epoch!==projectEpoch)throw new Error("工程已切换");
        persistedState=snapshot;if(result.backup)lastBackup=result.backup;
      }
      liveError="";return true;
    }catch(e){liveError=e.message;toast("实时写入失败："+e.message,"error");throw e;}
    finally{livePromise=null;updateWriteStatus();}
  })();
  updateWriteStatus();return livePromise;
}
async function canLeave(){
  if(livePromise||liveWrite&&hasUnsaved()){
    try{await flushLiveWrite();}catch(e){}
  }
  return !hasUnsaved()||await askConfirmation("未写入的修改","还有未写入原 RPY 的修改。离开将丢弃这些修改（已经写入的修改仍保留）。","放弃未写入修改",true);
}
let closingRequested=false;
window.requestStudioClose=async()=>{
  if(typeof booted!=="undefined"&&!booted){try{await rpc("close");}catch(e){toast(e.message,"error");}return;}
  if(closingRequested)return;
  if(busy){toast("当前操作尚未完成，请稍后退出。");return;}
  closingRequested=true;
  try{
    if(livePromise||liveWrite&&hasUnsaved()){try{await flushLiveWrite();}catch(e){}}
    const dirty=hasUnsaved();
    if(await askConfirmation("退出 Ren’Py Studio",dirty?"还有未写入 RPY 的修改。退出将丢弃未写入的修改，已经写入的修改仍保留。":"确定退出程序？工作区配置会自动保存。",dirty?"放弃并退出":"退出",dirty)){
      rememberWorkspace(true);await flushWorkspace();await flushLayout();await rpc("close");
    }
  }catch(e){toast(e.message,"error");}finally{closingRequested=false;}
};
function workspaceSnapshot(){
  return {file:activePath,line:selectedRow()?.line||0,rowIndex:selectedRow()?.index??0,folder:assetFolder,tab:assetTab};
}
function flushWorkspace(){
  clearTimeout(workspaceTimer);workspaceTimer=null;
  const pending=workspacePending;workspacePending=null;
  if(pending)workspaceWrite=workspaceWrite.catch(()=>{}).then(()=>rpc("workspace",pending)).catch(e=>toast("工作区配置保存失败："+e.message,"error"));
  return workspaceWrite;
}
function rememberWorkspace(immediate=false){
  if(!project.root||project.demo)return;
  workspacePending={root:project.root,workspace:workspaceSnapshot()};
  clearTimeout(workspaceTimer);
  if(immediate)flushWorkspace();else workspaceTimer=setTimeout(flushWorkspace,250);
}
// Workbench layout: global local preferences, clamped to the current window.
const layoutDefaults={left:210,right:300,files:160,preview:550};
let layoutPrefs={...layoutDefaults},layoutActual={...layoutDefaults},layoutTimer=0,layoutPending=false,layoutWrite=Promise.resolve(),dragState=null,layoutFrame=0;
const clamp=(n,lo,hi)=>Math.min(Math.max(n,lo),Math.max(lo,hi));
function applyLayout(){
  const work=document.querySelector(".workspace");
  if(document.body.classList.contains("library-mode")||document.body.classList.contains("preview-focus")||innerWidth<=900)return;
  const width=work.clientWidth,height=work.clientHeight;
  let left,right;
  if(dragState?.key==="left"){
    right=clamp(layoutPrefs.right,240,width-14-340-180);
    left=clamp(layoutPrefs.left,180,width-14-340-right);
  }else{
    left=clamp(layoutPrefs.left,180,width-14-340-240);
    right=clamp(layoutPrefs.right,240,width-14-340-left);
  }
  const sidebar=document.querySelector(".sidebar");
  let chrome=0;
  for(const el of sidebar.children)if(!["fileTree","assetGrid"].includes(el.id))chrome+=el.getBoundingClientRect().height;
  const files=clamp(layoutPrefs.files,64,height-chrome-90);
  const head=document.querySelector(".center-head").getBoundingClientRect().height;
  const preview=clamp(layoutPrefs.preview,190,height-head-7-(width<1200?235:200));
  layoutActual={left:Math.round(left),right:Math.round(right),files:Math.round(files),preview:Math.round(preview)};
  for(const [key,css] of Object.entries({left:"--left-width",right:"--right-width",files:"--files-height",preview:"--preview-height"}))work.style.setProperty(css,layoutActual[key]+"px");
  for(const [id,key] of [["splitLeft","left"],["splitRight","right"],["splitFiles","files"],["splitPreview","preview"]])$(id).setAttribute("aria-valuenow",layoutActual[key]);
}
function flushLayout(){
  clearTimeout(layoutTimer);layoutTimer=0;
  if(layoutPending){
    layoutPending=false;const value={...layoutPrefs};
    layoutWrite=layoutWrite.catch(()=>{}).then(()=>rpc("layout",{layout:value})).catch(e=>toast("布局保存失败："+e.message,"error"));
  }
  return layoutWrite;
}
function rememberLayout(){
  layoutPending=true;clearTimeout(layoutTimer);layoutTimer=setTimeout(flushLayout,180);
}
function refreshLayoutViews(){
  renderAssetWindow();renderWindow(true);scheduleThumbs();
}
function resetLayout(key=null){
  if(key)layoutPrefs[key]=layoutDefaults[key];else layoutPrefs={...layoutDefaults};
  applyLayout();refreshLayoutViews();rememberLayout();
}
function setupSplitter(id,key,axis,sign=1){
  const el=$(id);
  el.addEventListener("pointerdown",e=>{
    if(e.button!==0||dragState)return;e.preventDefault();
    applyLayout();
    dragState={key,axis,sign,start:axis==="x"?e.clientX:e.clientY,base:layoutActual[key],pointer:e.pointerId,el};
    document.body.classList.add("resizing");el.classList.add("dragging");el.setPointerCapture(e.pointerId);
    clearTimeout(assetIdleTimer);
  });
  el.addEventListener("pointermove",e=>{
    if(dragState?.el!==el||e.pointerId!==dragState.pointer)return;
    const pos=axis==="x"?e.clientX:e.clientY;
    layoutPrefs[key]=Math.round(dragState.base+(pos-dragState.start)*sign);
    if(!layoutFrame)layoutFrame=requestAnimationFrame(()=>{layoutFrame=0;applyLayout();});
  });
  const end=e=>{
    if(dragState?.el!==el||e.pointerId!==dragState.pointer)return;
    cancelAnimationFrame(layoutFrame);layoutFrame=0;applyLayout();
    layoutPrefs[key]=layoutActual[key];dragState=null;
    el.classList.remove("dragging");document.body.classList.remove("resizing");
    if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId);
    refreshLayoutViews();rememberLayout();
  };
  el.addEventListener("pointerup",end);el.addEventListener("pointercancel",end);el.addEventListener("lostpointercapture",end);
  el.addEventListener("dblclick",()=>resetLayout(key));
  el.addEventListener("keydown",e=>{
    const delta=axis==="x"?({ArrowLeft:-1,ArrowRight:1}[e.key]):({ArrowUp:-1,ArrowDown:1}[e.key]);
    if(delta===undefined)return;e.preventDefault();layoutPrefs[key]=layoutActual[key]+delta*sign*(e.shiftKey?40:10);
    applyLayout();layoutPrefs[key]=layoutActual[key];refreshLayoutViews();rememberLayout();
  });
}
setupSplitter("splitLeft","left","x");
setupSplitter("splitRight","right","x",-1);
setupSplitter("splitFiles","files","y");
setupSplitter("splitPreview","preview","y");
$("resetLayoutBtn").onclick=()=>{resetLayout();toast("已恢复默认布局","success");};
let windowResizeTimer;
window.addEventListener("resize",()=>{
  if(dragState)return;
  clearTimeout(windowResizeTimer);windowResizeTimer=setTimeout(()=>{applyLayout();refreshLayoutViews();},80);
});

function applyConfig(c){
  applyGuideConfig(c);
  liveWrite=c.liveWrite!==false;$("liveWriteToggle").checked=liveWrite;
  if(c.preview){previewInfo=c.preview;updateThumbNotice();}
  if(c.layout&&!layoutPending&&!dragState){layoutPrefs={...layoutDefaults,...c.layout};applyLayout();}
  sdkPath=c.sdk||"";hideNonstory=c.hideNonstory!==false;recentProjects=Array.isArray(c.recent)?c.recent:[];
  $("hideNonstory").checked=hideNonstory;$("sdkLocation").textContent=sdkPath||"尚未设置";
  $("sdkBtn").title=sdkPath?"设置 · SDK: "+sdkPath:"设置";
  renderLibrary();
  // The core configuration is already applied. An optional update UI error
  // cannot interrupt project opening or configuration rendering.
  try{if(typeof applyUpdateConfig==="function")applyUpdateConfig(c);}
  catch(e){window.__studioStartup?.record("更新模块："+e.message);toast("更新模块暂不可用，编辑器可正常使用。","error");}
}
function renderLibrary(){
  $("recentCount").textContent=`${recentProjects.length} 个工程`;
  $("recentProjects").innerHTML=recentProjects.length?recentProjects.map((p,i)=>`<article class="recent-card"><button class="recent-open" data-recent="${i}" title="${esc(p.root)}"><div class="recent-icon">${icon("folder")}</div><div class="grow" style="min-width:0"><div class="recent-name ellipsis">${esc(p.name||p.root)}</div><div class="recent-path">${esc(p.root)}</div><div class="recent-meta">${Number(p.scripts)||0} 个脚本 · ${Number(p.dialogues)||0} 句 · ${Number(p.assets)||0} 个素材<br>最近打开 ${esc(String(p.opened||"").replace("T"," ").slice(0,16))}</div></div></button><button class="icon ghost recent-remove" data-forget="${i}" title="仅从工程库移除">${icon("x")}</button></article>`).join(""):'<div class="library-empty"><strong>还没有最近工程</strong><br>点击「打开工程」添加你的 Ren’Py 游戏。<br>之后可直接从这里继续编辑。</div>';
  $("recentProjects").querySelectorAll("[data-recent]").forEach(b=>b.onclick=()=>openProject(recentProjects[+b.dataset.recent].root));
  $("recentProjects").querySelectorAll("[data-forget]").forEach(b=>b.onclick=()=>action(async()=>{
    const p=recentProjects[+b.dataset.forget];if(!(await askConfirmation("移除工程记录","仅从最近工程列表移除「"+(p.name||p.root)+"」？不会删除任何游戏文件。","移除",true)))return;
    applyConfig(await rpc("forget",{root:p.root}));
  }));
}
async function openProject(root=null){
  if(!booted){await ensureStudioReady();if(!booted)return;}
  if(busy||!(await canLeave()))return;
  let opened=false;
  await action(async()=>{
    await flushWorkspace();await flushLayout();
    const result=await rpc(typeof root==="string"?"open_recent":"open",typeof root==="string"?{root}:{});
    if(result){
      applyConfig(result.config);await resetProject(result.project,result.workspace);opened=true;
      if(!totalRows())showDiagnostics();else toast("已打开本地工程","success");
    }
  });
  if(opened)maybeStartWorkspaceGuide();
}
async function openDemo(){
  if(!booted){await ensureStudioReady();if(!booted)return;}
  if(busy||!(await canLeave()))return;
  let opened=false;
  await action(async()=>{await flushWorkspace();await resetProject(await rpc("demo"));if(currentFile()?.parsed.rows[1])selectRow(currentFile().parsed.rows[1].id);opened=true;});
  if(opened)maybeStartWorkspaceGuide();
}
async function returnLibrary(){
  if(busy||!(await canLeave()))return;
  await action(async()=>{
    rememberWorkspace(true);await flushWorkspace();await flushLayout();stopStoryPreview();stopAudio();previewEpoch++;assetViewEpoch++;
    clearAssetView();
    for(const a of project.assets)for(const url of [a.url,a.thumbUrl])if(url?.startsWith("blob:"))URL.revokeObjectURL(url);
    projectEpoch++;project={name:"",files:[],assets:[],characters:{},images:new Map()};activePath="";setSingleSelection();edits={};undoStack=[];redoStack=[];filterMemo=null;resetLiveState();
    document.body.classList.add("library-mode");applyConfig(await rpc("config"));
  });
}
async function saveProject(){
  if(liveWrite){await flushLiveWrite();return true;}
  if(!hasUnsaved())return true;
  if(!(await askConfirmation("保存演出修改",`将当前修改写入原工程？原始脚本会先备份，检测到外部修改时将取消保存。`,"保存")))return false;
  const workspace={...workspaceSnapshot(),rowIndex:selectedRow()?.index};await flushWorkspace();
  const result=await rpc("save",{edits});
  await resetProject(result.project,workspace);
  toast(`已保存 ${result.count} 个脚本。\n备份：${result.backup||"无修改"}`,"success");
  return true;
}
async function exportProject(){
  if(livePromise){try{await livePromise;}catch(e){}}
  const path=await rpc("export",{edits});
  if(path)toast("已导出："+path,"success");
}
async function renderSource(){
  const token=++sourceToken;
  $("sourcePath").textContent=activePath;
  $("sourceNote").textContent="当前会话源码：修改后视图包含已写入及待写入内容；原始视图是打开工程时的版本。";
  $("sourceTabs").querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.source===sourceMode));
  $("sourceText").value="加载中…";
  try{
    const text=await rpc("source",{path:activePath,edits,original:sourceMode==="original"});
    if(token===sourceToken)$("sourceText").value=text;
  }catch(e){if(token===sourceToken)$("sourceText").value="读取失败："+e.message;}
}
async function chooseSDK(){
  const p=await rpc("sdk");if(p){sdkPath=p;$("sdkBtn").title="设置 · SDK: "+p;$("sdkLocation").textContent=p;toast("SDK 已设置","success");}
  return !!sdkPath;
}
async function startSDK(mode){
  if((hasUnsaved()||livePromise)&&!(await saveProject()))return;
  if(!sdkPath){if(!(await askConfirmation("设置 Ren’Py SDK","尚未设置 SDK。请选择 SDK 根目录，例如 renpy-8.x.x-sdk。Windows 中应直接包含 renpy.exe。","选择目录")))return;if(!(await chooseSDK()))return;}
  if(!(await askConfirmation(mode==="run"?"运行游戏":"执行 Lint","此操作会调用本机 Ren’Py SDK 并加载工程代码。请确认工程和 SDK 可信。",mode==="run"?"运行":"检查")))return;
  await rpc(mode);
  $("jobTitle").textContent=mode==="run"?"Ren'Py 游戏运行":"Ren'Py Lint 检查";
  $("jobStatus").textContent="SDK 正在运行…";$("jobOutput").value="";
  if(!$("jobDialog").open)$("jobDialog").showModal();
  clearTimeout(jobTimer);
  const poll=async()=>{
    try{
      const j=await rpc("job");if(!j)return;
      $("jobOutput").value=(j.command?"命令："+j.command.join(" ")+"\n日志："+j.log+"\n\n":"")+(j.output||"（暂时无标准输出）");
      if(j.running){jobTimer=setTimeout(poll,1000);return;}
      $("jobStatus").textContent=`任务已结束 · 退出码 ${j.code}`;

      toast(j.code===0?"SDK 任务结束":"SDK 返回错误，请查看输出",j.code===0?"success":"error");
    }catch(e){$("jobStatus").textContent=e.message;}
  };poll();
}
$("diagBtn").onclick=showDiagnostics;
$("closeDiag").onclick=$("okDiag").onclick=()=>$("diagDialog").close();
$("copyDiag").onclick=async()=>{
  try{await navigator.clipboard.writeText($("diagText").value);toast("诊断报告已复制","success");}
  catch(e){$("diagText").select();if(document.execCommand("copy"))toast("诊断报告已复制","success");else toast("请按 Ctrl+C 复制选中的报告。");}
};
$("importFolderBtn").onclick=()=>openProject();
$("libraryOpen").onclick=()=>openProject();
$("libraryDemo").onclick=openDemo;
$("homeBtn").onclick=returnLibrary;
async function openSettings(){if(!booted){await ensureStudioReady();if(!booted)return;}$("liveWriteToggle").checked=liveWrite;$("hideNonstory").checked=hideNonstory;$("sdkLocation").textContent=sdkPath||"尚未设置";$("settingsDialog").showModal();}
$("librarySettings").onclick=$("sdkBtn").onclick=openSettings;
$("closeSettings").onclick=$("okSettings").onclick=()=>$("settingsDialog").close();
$("chooseSdkBtn").onclick=()=>action(chooseSDK);
$("hideNonstory").onchange=()=>action(async()=>{
  const requested=$("hideNonstory").checked;
  try{
    applyConfig(await rpc("preferences",{hideNonstory:requested}));
    if(!document.body.classList.contains("library-mode")){
      if(hideNonstory&&currentFile()&&!rowCount(currentFile())){
        const next=project.files.find(f=>rowCount(f)>0);
        if(next)await selectFile(next.path);else{activePath="";setSingleSelection();filterMemo=null;renderAll(true);}
      }else renderFiles();
    }
    $("settingsStatus").textContent="已保存";
  }catch(e){$("hideNonstory").checked=hideNonstory;throw e;}
});
$("liveWriteToggle").onchange=()=>action(async()=>{
  const wanted=$("liveWriteToggle").checked;
  try{
    if(livePromise)await livePromise;
    applyConfig(await rpc("preferences",{liveWrite:wanted}));
    if(liveWrite&&hasUnsaved())await flushLiveWrite();
    else {clearTimeout(liveTimer);liveTimer=null;}
    $("settingsStatus").textContent="已保存";updateWriteStatus();
  }catch(e){$("liveWriteToggle").checked=liveWrite;throw e;}
});
$("saveBtn").onclick=()=>action(saveProject);
$("exportBtn").onclick=()=>action(exportProject);

$("lintBtn").onclick=()=>action(()=>startSDK("lint"));
$("runBtn").onclick=()=>action(()=>startSDK("run"));
$("closeJob").onclick=$("jobOk").onclick=()=>$("jobDialog").close();
$("demoBtn").onclick=openDemo;
$("assetTabs").querySelectorAll("button").forEach(b=>b.onclick=()=>{
  assetTab=b.dataset.tab;
  if(assetTab!=="all"&&!project.assets.some(a=>a.type===assetTab&&a.rel.startsWith(assetFolder?assetFolder+"/":""))){
    const preferred=assetTab==="image"?"images":"audio";
    assetFolder=project.assets.some(a=>a.type===assetTab&&a.rel.startsWith(preferred+"/"))?preferred:"";
  }
  $("assetGrid").scrollTop=0;renderAssets();rememberWorkspace(true);
});
let assetSearchTimer,dialogueSearchTimer;
$("assetSearch").oninput=()=>{clearTimeout(assetSearchTimer);assetSearchTimer=setTimeout(()=>{$("assetGrid").scrollTop=0;renderAssets();},100);};
function onFilter(){
  endEffectDrag(true);const rows=filteredRows();
  reconcileSelection(rows);
  renderTimeline(true);scrollToRow(selectedId);renderPreview();renderInspector();rememberWorkspace();
}
$("labelFilter").onchange=onFilter;
$("dialogueSearch").oninput=()=>{clearTimeout(dialogueSearchTimer);dialogueSearchTimer=setTimeout(onFilter,100);};
$("prevBtn").onclick=()=>{stopStoryPreview();moveRow(-1);};$("nextBtn").onclick=()=>storyPreview?advanceStoryPreview():moveRow(1);
$("afterPreviewBtn").onclick=()=>{stopStoryPreview();afterPreview=!afterPreview;renderPreview();};
$("audioBtn").onclick=()=>action(async()=>{
  if(audio){stopAudio();renderPreview();return;}
  const a=assetFor(previewState(selectedRow()).music);if(!a)return;
  try{const url=await ensureAsset(a);audio=new Audio(url);audioKey=a.rel;audio.loop=true;audio.volume=.55;await audio.play();renderPreview();}
  catch(e){stopAudio();renderPreview();throw e;}
});
$("positionTabs").querySelectorAll("button").forEach(b=>b.onclick=()=>{position=b.dataset.position;renderForm();});
$("addBtn").onclick=addEvent;$("undoBtn").onclick=undo;$("redoBtn").onclick=redo;
$("sourceBtn").onclick=()=>{sourceMode="patched";$("sourceDialog").showModal();renderSource();};
$("closeSource").onclick=()=>$("sourceDialog").close();
$("sourceTabs").querySelectorAll("button").forEach(b=>b.onclick=()=>{sourceMode=b.dataset.source;renderSource();});
$("copySource").onclick=async()=>{try{await navigator.clipboard.writeText($("sourceText").value);toast("代码已复制","success");}catch(e){$("sourceText").select();if(document.execCommand("copy"))toast("代码已复制","success");else toast("请按 Ctrl+C 复制选中的代码。");}};
$("exportSource").onclick=()=>action(exportProject);
$("helpBtn").onclick=()=>$("helpDialog").showModal();$("closeHelp").onclick=$("okHelp").onclick=()=>$("helpDialog").close();
document.addEventListener("keydown",e=>{
  if(document.body.classList.contains("library-mode")||document.querySelector("dialog[open]")||!(e.ctrlKey||e.metaKey))return;
  const k=e.key.toLowerCase();
  if(k==="s"){e.preventDefault();action(saveProject);return;}
  if(["INPUT","TEXTAREA","SELECT"].includes(document.activeElement?.tagName))return;
  if(k==="z"){e.preventDefault();e.shiftKey?redo():undo();}if(k==="y"){e.preventDefault();redo();}
});
