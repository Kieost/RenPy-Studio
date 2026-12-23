/* studio-ui-revision: 0.3.12 */
/* Start only after every editor module has been parsed. */
let booted=false,bootPromise=null,bootRetryTimer=null,bootAttempts=0,bootWaitStart=Date.now();
const startup=window.__studioStartup;
const bridgeReady=()=>typeof window.pywebview?.api?.dispatch==="function";
function scheduleBoot(delay){
  clearTimeout(bootRetryTimer);
  if(!booted)bootRetryTimer=setTimeout(()=>{void boot();},delay);
}
async function boot(){
  if(booted)return true;
  if(bootPromise)return bootPromise;
  if(!bridgeReady()){
    if(Date.now()-bootWaitStart>=10000){
      startup.fail("未收到 Python 桌面接口（dispatch）");
      return false;
    }
    startup.show("正在连接本地编辑器…","等待 Python 桌面接口就绪。");
    scheduleBoot(200);
    return false;
  }
  clearTimeout(bootRetryTimer);
  bootAttempts++;
  startup.show("正在读取本地配置…","连接已建立，正在加载最近工程和设置。");
  // Keep the existing busy semantics, but never hold them indefinitely.
  busy=true;document.body.classList.add("busy");
  bootPromise=(async()=>{
    try{
      const config=await rpc("boot",{},8000);
      if(!config||typeof config!=="object"||!Array.isArray(config.recent))throw new Error("本地配置响应格式无效");
      applyConfig(config);
      booted=true;startup.done();
      return true;
    }catch(e){
      if(e.stack)startup.record(e.stack);
      startup.fail(e.message||String(e));
      if(bootAttempts<2)scheduleBoot(700);
      return false;
    }finally{
      busy=false;document.body.classList.remove("busy");
      bootPromise=null;
    }
  })();
  const ok=await bootPromise;
  if(ok){
    // Optional services never participate in the startup busy state.
    void (async()=>{
      try{previewInfo=await rpc("preview_info",{},8000);updateThumbNotice();}
      catch(e){startup.record("图片库检测："+e.message);}
    })();
    void (async()=>{
      try{if(typeof bootUpdates==="function")await bootUpdates();}
      catch(e){startup.record("更新模块："+e.message);}
    })();
  }
  return ok;
}
window.retryStudioStartup=()=>{
  if(bootPromise)return bootPromise;
  bootAttempts=0;bootWaitStart=Date.now();
  return boot();
};
async function ensureStudioReady(){
  if(booted)return true;
  const ok=await (bootPromise||window.retryStudioStartup());
  if(!ok)toast("本地编辑器尚未连接，请查看工程库的启动诊断。","error");
  return ok;
}
window.addEventListener("pywebviewready",()=>{if(!booted)void boot();});
// Also handles the event firing before script registration, or an initially
// empty api object. Only a callable dispatch can begin the handshake.
void boot();
