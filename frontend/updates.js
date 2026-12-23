/* studio-ui-revision: 0.3.12 */
/* GitHub release checks run outside the editor's busy state. */
let updateConfig={repo:"",autoCheck:true,autoDownload:false,version:""};
let updateStatus=null,updatePollTimer=null,updatePollBusy=false,updateAutoArmed=false,updateCommandBusy=false;
let updateAnnounced="",updateResultShown=false;
const updateDialog=$("updateDialog");
function applyUpdateConfig(c){
  const previous=updateConfig.repo;
  updateConfig={repo:c.updateRepository||"",autoCheck:c.autoCheckUpdates!==false,autoDownload:c.autoDownloadUpdates===true,version:c.version||updateConfig.version};
  if(previous!==updateConfig.repo){updateStatus=null;updateAnnounced="";}
  $("officialUpdateRepository").textContent=updateConfig.repo;
  $("autoCheckUpdates").checked=updateConfig.autoCheck;$("autoDownloadUpdates").checked=updateConfig.autoDownload;
  renderUpdate();
}
function updateMB(n){return (Math.max(0,n||0)/1048576).toFixed(1)+" MB";}
function renderUpdate(){
  const s=updateStatus||{},r=s.release,p=s.phase||"idle",mode=s.mode;
  const active=["checking","downloading","installing"].includes(p),available=!!r?.newer;
  const labels={idle:"等待检查",checking:"正在连接 GitHub…",current:"已是最新正式版本",available:"发现新版本",downloading:"正在下载更新…",ready:"更新已下载并通过校验",installing:"正在准备重启…",error:"更新操作未完成"};
  $("updateCurrent").textContent="v"+(s.current||updateConfig.version||"—");
  $("updateLatest").textContent=r?"v"+r.version:"—";
  $("updateState").textContent=labels[p]||labels.idle;
  let detail=s.error||"";
  if(!detail&&p==="available"){
    detail=mode==="source"?"当前为源码运行模式，请从发布页面下载新版；自动替换适用于 Windows EXE。":!s.downloadable?"该 Release 缺少符合要求的 RenPyStudio.exe 或 SHA-256 摘要，请从发布页面手动下载。":"可以下载新版，安装前会校验文件。";
  }
  if(!detail&&p==="ready")detail="确认后保存工作区、退出软件并替换 EXE，保留旧版备份。";
  $("updateDetail").textContent=detail;
  $("updateNotesArea").classList.toggle("hidden",!r);
  $("updateNotes").textContent=r?.notes||"";
  $("updateProgressArea").classList.toggle("hidden",p!=="downloading"&&p!=="ready");
  const percent=s.total?Math.min(100,100*(s.received||0)/s.total):0;
  $("updateProgress").value=percent;
  $("updateProgressText").textContent=`${updateMB(s.received)} / ${updateMB(s.total)} · ${percent.toFixed(0)}%`;
  $("checkUpdateBtn").disabled=active||updateCommandBusy||!updateConfig.repo||p==="ready";
  $("downloadUpdateBtn").classList.toggle("hidden",!s.downloadable||!["available","error"].includes(p));
  $("downloadUpdateBtn").disabled=updateCommandBusy;
  $("installUpdateBtn").classList.toggle("hidden",p!=="ready");
  $("installUpdateBtn").disabled=updateCommandBusy;
  $("cancelUpdateDownload").classList.toggle("hidden",p!=="downloading");
  $("cancelUpdateDownload").disabled=updateCommandBusy;
  $("updatePage").disabled=!updateConfig.repo;
  $("autoCheckUpdates").disabled=updateCommandBusy;
  $("autoDownloadUpdates").disabled=updateCommandBusy||mode==="source";
  const summary=p==="ready"?"新版本已下载，等待重启安装":available?`发现新版 v${r.version}`:p==="checking"?"正在检查更新…":p==="current"?"当前已是最新正式版本":"通过 GitHub Releases 获取新版";
  $("settingsUpdateSummary").textContent=summary;
  $("libraryUpdateLabel").textContent=p==="ready"?"安装更新":available?"有新版本":"检查更新";
  $("libraryUpdateBtn").classList.toggle("update-available",available);
  $("settingsUpdateBtn").classList.toggle("update-available",available);
}
function scheduleUpdatePoll(){
  clearTimeout(updatePollTimer);
  if(["checking","downloading","installing"].includes(updateStatus?.phase))updatePollTimer=setTimeout(pollUpdate,350);
}
function acceptUpdateStatus(s){
  if(s.repo!==updateConfig.repo)return;
  updateStatus=s;renderUpdate();scheduleUpdatePoll();
  if(s.result&&!updateResultShown){updateResultShown=true;toast(s.result.message,s.result.ok?"success":"error");}
  if(s.phase==="available"&&s.downloadable&&updateAutoArmed&&updateConfig.autoDownload){
    updateAutoArmed=false;setTimeout(()=>{if(updateStatus?.phase==="available"&&!updateCommandBusy)void downloadUpdate();},0);return;
  }
  if(!["checking","downloading"].includes(s.phase))updateAutoArmed=false;
  if(!updateDialog.open&&s.release?.newer&&["available","ready"].includes(s.phase)){
    const key=s.phase+":"+s.release.tag;
    if(key!==updateAnnounced){updateAnnounced=key;toast(s.phase==="ready"?"新版已下载，打开设置 → 软件更新即可重启安装。":`发现 Ren'Py Studio v${s.release.version}，可在设置中检查更新。`,"success");}
  }
}
async function pollUpdate(){
  if(updatePollBusy)return;
  updatePollBusy=true;
  try{acceptUpdateStatus(await rpc("update_status",{},8000));}
  catch(e){clearTimeout(updatePollTimer);window.__studioStartup?.record("更新状态："+e.message);if(updateDialog.open){$("updateState").textContent="更新服务暂不可用";$("updateDetail").textContent=e.message;}}
  finally{updatePollBusy=false;}
}
async function updateCall(op,data={}){
  if(updateCommandBusy)return false;
  updateCommandBusy=true;renderUpdate();
  try{acceptUpdateStatus(await rpc(op,data,10000));return true;}
  catch(e){toast(e.message,"error");return false;}
  finally{updateCommandBusy=false;renderUpdate();}
}
async function checkUpdate(){
  if(!updateConfig.repo)return;
  updateAutoArmed=updateConfig.autoDownload;
  if(!(await updateCall("update_check")))updateAutoArmed=false;
}
async function downloadUpdate(){
  updateAutoArmed=false;
  await updateCall("update_download");
}
async function saveUpdatePreferences(){
  if(updateCommandBusy)return;
  updateCommandBusy=true;renderUpdate();
  try{
    const c=await rpc("update_preferences",{autoCheck:$("autoCheckUpdates").checked,autoDownload:$("autoDownloadUpdates").checked},10000);
    applyUpdateConfig(c);
    await pollUpdate();
  }catch(e){
    $("autoCheckUpdates").checked=updateConfig.autoCheck;$("autoDownloadUpdates").checked=updateConfig.autoDownload;
    toast(e.message,"error");
  }finally{updateCommandBusy=false;renderUpdate();}
}
async function openUpdateDialog(){
  if(!booted){await ensureStudioReady();if(!booted)return;}
  if($("settingsDialog").open)$("settingsDialog").close();
  if(!updateDialog.open)updateDialog.showModal();
  renderUpdate();
  void (async()=>{await pollUpdate();if(updateConfig.repo&&(!updateStatus||updateStatus.phase==="idle"))await checkUpdate();})();
}
async function bootUpdates(){
  await pollUpdate();
  if(updateConfig.repo&&updateConfig.autoCheck)await checkUpdate();
}
$("libraryUpdateBtn").onclick=$("settingsUpdateBtn").onclick=openUpdateDialog;
$("closeUpdate").onclick=()=>{if(updateStatus?.phase!=="installing")updateDialog.close();};
updateDialog.addEventListener("cancel",e=>{if(updateStatus?.phase==="installing")e.preventDefault();});
$("autoCheckUpdates").onchange=$("autoDownloadUpdates").onchange=()=>saveUpdatePreferences();
$("checkUpdateBtn").onclick=checkUpdate;
$("downloadUpdateBtn").onclick=downloadUpdate;
$("cancelUpdateDownload").onclick=()=>{updateAutoArmed=false;updateCall("update_cancel");};
$("updatePage").onclick=async()=>{try{await rpc("update_page");}catch(e){toast(e.message,"error");}};
$("installUpdateBtn").onclick=()=>action(async()=>{
  if(updateStatus?.phase!=="ready")return;
  if(!(await askConfirmation("重启并安装更新","将保存当前工作区并关闭 Ren’Py Studio。只替换软件 EXE，旧版会备份，不修改游戏工程。是否继续？","重启并安装")))return;
  if(livePromise)await livePromise;
  if(hasUnsaved()&&!(await saveProject()))return;
  if(hasUnsaved())throw new Error("仍有未保存修改，请先保存");
  rememberWorkspace(true);await flushWorkspace();await flushLayout();
  updateStatus={...updateStatus,phase:"installing"};renderUpdate();
  try{await rpc("update_install");}
  catch(e){await pollUpdate();$("updateDetail").textContent=e.message;throw e;}
});
