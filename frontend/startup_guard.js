/* studio-ui-revision: 0.3.12 */
/* Runs before the editor modules; remains usable if a later script fails. */
(()=>{
  const byId=id=>document.getElementById(id);
  const errors=[];
  let stage="等待桌面连接",ready=false,failed=false;
  function record(message){
    const entry=String(message||"未知错误").slice(0,1200);
    if(errors.includes(entry))return;
    if(errors.length>=12)errors.splice(1,1);
    errors.push(entry);
  }
  function report(){
    return ["Ren'Py Studio Desktop 0.3.12 · 启动诊断",
      "时间："+new Date().toISOString(),"阶段："+stage,
      "pywebview："+typeof window.pywebview,
      "dispatch："+typeof window.pywebview?.api?.dispatch,
      "浏览器："+navigator.userAgent,
      ...errors.map((e,i)=>`错误 ${i+1}: ${e}`),
      "后端日志：%LOCALAPPDATA%\\RenPyStudio\\startup-diagnostics.log"].join("\n");
  }
  function show(title,detail,error=false){
    if(ready)return;
    stage=title;failed=error;
    if(byId("startupTitle"))byId("startupTitle").textContent=title;
    if(byId("startupDetail"))byId("startupDetail").textContent=detail;
    byId("startupActions")?.classList.toggle("hidden",!error);
    byId("startupPanel")?.classList.toggle("startup-error",error);
  }
  function fail(message){
    record(message);
    show("本地编辑器连接未完成",String(message)+"。可重试连接，或复制诊断信息。",true);
  }
  window.__studioStartup={show,fail,record,report,done(){ready=true;failed=false;},get ready(){return ready;},get failed(){return failed;}};
  window.addEventListener("error",e=>{
    if(e.message){record(e.error?.stack||e.message+" (line "+e.lineno+")");if(!ready)show("启动脚本出现错误",e.message+"。可复制诊断信息。",true);}
  });
  window.addEventListener("unhandledrejection",e=>{
    const message=e.reason?.message||String(e.reason);record(e.reason?.stack||message);
    if(!ready)show("启动操作出现错误",message+"。可重试连接。",true);
  });
  byId("startupRetry").onclick=()=>{
    if(typeof window.retryStudioStartup==="function")window.retryStudioStartup();
    else fail("核心启动脚本未加载，请退出程序后重新打开；如仍失败，请发送诊断");
  };
  byId("startupCopy").onclick=async()=>{
    const text=report();
    try{await navigator.clipboard.writeText(text);byId("startupCopy").textContent="已复制";}
    catch(e){
      const field=byId("startupReport");field.value=text;field.classList.remove("hidden");field.focus();field.select();
      try{if(document.execCommand("copy"))byId("startupCopy").textContent="已复制";}catch(e){}
    }
  };
  setTimeout(()=>{
    if(!ready&&!failed&&typeof window.retryStudioStartup!=="function")fail("核心启动脚本未加载");
  },10000);
})();
