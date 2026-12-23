/* First-run onboarding. The flag is stored by the local Python bridge. */
const guideSteps=[
  {title:"从一个 Ren'Py 工程开始",description:"选择包含 game 文件夹的工程目录，或者直接打开 game 文件夹。编辑器会识别 RPY 剧情、角色与素材。",tip:"还没有工程？打开内置演示，放心练习，不会修改你的游戏。",art:"project"},
  {title:"在对话轨道上安排演出",description:"左侧选脚本，中央选一句对话。右侧选择前置或后置、背景、立绘、音乐或转场，设置参数后添加。",tip:"单击已有演出直接修改；拖动效果到其他对话，Ctrl+C / Ctrl+V 复制。",art:"timeline"},
  {title:"像玩游戏一样检查剧情",description:"点击「剧情播放」重播当前句的演出，再点击预览画面进入下一句。支持常见立绘转场、ATL 移动与缩放。",tip:"放大预览更方便；Esc 返回。遇到标签、分支或筛选边界会停止。",art:"preview"},
  {title:"放心修改，随时撤销",description:"有效的效果修改默认实时写入 RPY，写入前自动备份。Ctrl+Z 撤销，Ctrl+Y 重做；双击对话文字可修改台词。",tip:"设置中可关闭实时写入；真正的游戏逻辑请通过 Ren'Py SDK 检查和运行。",art:"save"}
];
let guideIndex=0,guideSeen=false,guideForced=false,guidePending=false;
function guideArt(type){
  const common='<rect x="8" y="8" width="224" height="144" rx="10" fill="#141e2d" stroke="#50617b"/><path d="M8 32H232" stroke="#50617b"/><circle cx="22" cy="20" r="3" fill="#e5bd8b"/><circle cx="34" cy="20" r="3" fill="#9bd9c2"/><circle cx="46" cy="20" r="3" fill="#a6b9ff"/>';
  const art={
    project:'<path d="M53 64h44l9 11h77v50H53z" fill="#324763" stroke="#a6b9ff" stroke-width="2"/><path d="M53 75h130l-10 50H43z" fill="#6e85b4"/><path d="M82 99h62m-31-11v22" stroke="#e4edff" stroke-width="3" stroke-linecap="round"/>',
    timeline:'<path d="M72 32v120m110-120v120" stroke="#50617b"/><rect x="18" y="45" width="43" height="10" rx="3" fill="#536989"/><rect x="18" y="62" width="43" height="10" rx="3" fill="#2c3c55"/><rect x="82" y="45" width="90" height="48" rx="4" fill="#34485c"/><path d="M82 105h90m-90 16h90m-90 16h90" stroke="#50617b"/><rect x="84" y="109" width="35" height="9" rx="3" fill="#a6b9ff"/><rect x="191" y="45" width="31" height="18" rx="3" fill="#5b709c"/><rect x="191" y="70" width="31" height="9" rx="3" fill="#354860"/><path d="M120 114Q151 144 189 87" stroke="#9bd9c2" stroke-width="2" fill="none" stroke-dasharray="4 3"/>',
    preview:'<rect x="21" y="43" width="198" height="96" rx="5" fill="#49617a"/><path d="M21 100L68 64l38 29 42-35 71 48v33H21z" fill="#7798a5"/><circle cx="120" cy="73" r="13" fill="#e7c6a1"/><path d="M98 110q0-26 22-26t22 26v12H98z" fill="#a6b9ff"/><rect x="33" y="107" width="174" height="23" rx="4" fill="#182333" opacity=".95"/><path d="M44 116h79m-79 6h54" stroke="#dce7fa" stroke-width="2"/><path d="m190 115 7 4-7 4z" fill="#9bd9c2"/>',
    save:'<rect x="56" y="45" width="88" height="92" rx="6" fill="#30445e" stroke="#6c86a9"/><path d="M72 65h55m-55 14h55m-55 14h37m-37 14h30" stroke="#a6b9ff" stroke-width="3" stroke-linecap="round"/><circle cx="158" cy="103" r="29" fill="#2d5148" stroke="#9bd9c2" stroke-width="2"/><path d="m144 103 10 10 18-21" stroke="#9bd9c2" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  return `<svg viewBox="0 0 240 160" width="100%" height="100%">${common}${art[type]}</svg>`;
}
function renderGuide(){
  const show=guideForced||!guideSeen;
  $("welcomeGuide").classList.toggle("hidden",!show);
  if(!show)return;
  const step=guideSteps[guideIndex];
  $("guideStep").textContent=`第 ${guideIndex+1} / ${guideSteps.length} 步`;
  $("guideTitle").textContent=step.title;$("guideDescription").textContent=step.description;$("guideTip").textContent=step.tip;
  $("guideArt").innerHTML=guideArt(step.art);
  $("guideProgress").innerHTML=guideSteps.map((_,i)=>`<span class="${i<=guideIndex?"done":""}"></span>`).join("");
  $("guideBack").disabled=guideIndex===0||guidePending;
  $("guideNext").disabled=guidePending;$("guideSkip").disabled=guidePending;$("guideDemo").disabled=guidePending;
  $("guideNext").textContent=guideIndex===guideSteps.length-1?"完成引导":"下一步";
}
function applyGuideConfig(c){guideSeen=c.guideSeen===true;renderGuide();}
async function finishGuide(){
  if(guidePending)return false;
  guidePending=true;renderGuide();
  try{const c=await rpc("preferences",{guideSeen:true});guideSeen=c.guideSeen===true;guideForced=false;return true;}
  catch(e){toast("引导设置保存失败："+e.message,"error");return false;}
  finally{guidePending=false;renderGuide();}
}
function showGuide(){guideIndex=0;guideForced=true;renderGuide();$("welcomeGuide").scrollIntoView({block:"nearest"});}
$("guideBack").onclick=()=>{guideIndex=Math.max(0,guideIndex-1);renderGuide();};
$("guideNext").onclick=()=>{if(guideIndex===guideSteps.length-1)finishGuide();else{guideIndex++;renderGuide();}};
$("guideSkip").onclick=finishGuide;
$("guideDemo").onclick=async()=>{if(await finishGuide())openDemo();};
$("libraryGuide").onclick=showGuide;
$("reopenGuide").onclick=async()=>{
  $("helpDialog").close();await returnLibrary();
  if(document.body.classList.contains("library-mode"))showGuide();
};
