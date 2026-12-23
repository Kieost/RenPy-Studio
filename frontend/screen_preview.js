/* studio-ui-revision: 0.3.12 */
/* Static Screen Language preview. Never evaluates project Python or actions. */
let screenModel=null,screenModelEpoch=-1,screenLoad=null,screenPreviewToken=0,sayRenderToken=0;
const SCREEN_LABELS={main_menu:"主菜单",preferences:"设置",save:"存档",load:"读档",say:"对话框",history:"历史记录",about:"关于",help:"帮助",quick_menu:"快捷菜单",navigation:"导航",game_menu:"游戏菜单",file_slots:"存档槽",choice:"选项",confirm:"确认窗口"};
const SCREEN_PROPS=new Set(("xpos ypos xalign yalign align pos xanchor yanchor anchor xoffset yoffset xsize ysize size xminimum yminimum xmaximum ymaximum minimum maximum xfill yfill spacing padding xpadding ypadding left_padding right_padding top_padding bottom_padding margin xmargin ymargin left_margin right_margin top_margin bottom_margin background foreground color text_color hover_color selected_color text_hover_color text_selected_color text_size font text_font bold italic text_bold text_italic text_align text_xalign text_yalign text_layout text_size outlines text_outlines text_align text_align style style_prefix id action alternate hovered unhovered sensitive selected focus_mask at idle hover selected_idle selected_hover auto ground insensitive crop zoom xzoom yzoom alpha rotate fit area draggable mousewheel scrollbars pagekeys arrowkeys child_size cols rows transpose order_reverse modal zorder tag variant key_events textbutton_style textbutton_text_style").split(" "));
const SCREEN_DRAW=new Set("add text textbutton imagebutton button label window frame fixed hbox vbox grid vpgrid viewport side imagemap hotspot bar vbar input null use transclude if elif else for has".split(" "));
function splitTop(s,sep=","){
  let q="",depth=0,start=0,out=[];
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==="\\")i++;else if(c===q)q="";continue;}if(c==="'"||c==='"'){q=c;continue;}if("([{".includes(c))depth++;else if(")]}".includes(c))depth--;else if(c===sep&&depth===0){out.push(s.slice(start,i).trim());start=i+1;}}
  out.push(s.slice(start).trim());return out.filter(Boolean);
}
function splitScreenProps(s){
  const marks=[];let q="",depth=0;
  for(let i=0;i<s.length;i++){const c=s[i];if(q){if(c==="\\")i++;else if(c===q)q="";continue;}if(c==="'"||c==='"'){q=c;continue;}if("([{".includes(c)){depth++;continue;}if(")]}".includes(c)){depth--;continue;}if(depth===0&&(i===0||/\s/.test(s[i-1]))){const m=s.slice(i).match(/^([A-Za-z_]\w*)\s+/);if(m&&SCREEN_PROPS.has(m[1])){marks.push([i,m[1],i+m[0].length]);i+=m[0].length-1;}}}
  const props={};for(let i=0;i<marks.length;i++){const [start,key,end]=marks[i];props[key]=s.slice(end,marks[i+1]?.[0]??s.length).trim();}
  return {arg:s.slice(0,marks[0]?.[0]??s.length).trim(),props};
}
function nodeProps(nodes){
  const p={};for(const n of nodes){const m=n.code.match(/^(\w+)\s+([\s\S]+)$/);if(m&&SCREEN_PROPS.has(m[1]))p[m[1]]=m[2];}return p;
}
function screenValue(expr,ctx,depth=0){
  if(expr===undefined||depth>14)return undefined;
  const s=String(expr).trim();
  if(!s)return undefined;
  if(s==="True")return true;if(s==="False")return false;if(s==="None")return null;
  if(/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))return Number(s);
  if(s[0]==="'"||s[0]==='"'){const st=readString(s,0);if(st&&st.end===s.length)return st.text.replace(/\[config\.name(?:!t)?\]/g,String(screenValue("config.name",ctx,depth+1)??project.name)).replace(/\[config\.version(?:!t)?\]/g,String(screenValue("config.version",ctx,depth+1)??"")).replace(/\[slot\]/g,String(ctx.slot??""));return undefined;}
  if(Object.hasOwn(ctx,s))return ctx[s];
  if(Object.hasOwn(screenModel?.values||{},s))return screenValue(screenModel.values[s],ctx,depth+1);
  const wrap=s.match(/^(?:_|__|Image|Frame|Solid|Transform|im\.Scale|im\.FactorScale)\(([\s\S]*)\)$/);
  if(wrap)return screenValue(splitTop(wrap[1])[0],ctx,depth+1);
  if(s.startsWith("(")&&s.endsWith(")")){const a=splitTop(s.slice(1,-1));return a.map(x=>screenValue(x,ctx,depth+1));}
  const ar=s.match(/^([\w.]+|\d+)\s*([*+/-])\s*([\w.]+|\d+)$/);
  if(ar){const a=screenValue(ar[1],ctx,depth+1),b=screenValue(ar[3],ctx,depth+1);if(typeof a==="number"&&typeof b==="number"){const v=ar[2]==="*"?a*b:ar[2]==="+"?a+b:ar[2]==="-"?a-b:a/b;return Number.isFinite(v)?v:undefined;}}
  if(/^FileScreenshot\(/.test(s))return {slotImage:true};
  if(/^FileTime\(/.test(s))return "空存档";
  if(/^FileSaveName\(/.test(s))return "";
  if(/^FilePageName\(/.test(s))return "1";
  if(/^renpy\.variant\(/.test(s))return false;
  return undefined;
}
function screenCondition(s,ctx){
  s=s.trim();if(s.startsWith("not ")){const v=screenCondition(s.slice(4),ctx);return v===undefined?undefined:!v;}
  const cmp=s.match(/^(.+?)\s+(is not|is|==|!=)\s+(.+)$/);
  if(cmp){const a=screenValue(cmp[1],ctx),b=screenValue(cmp[3],ctx);if(a===undefined||b===undefined)return undefined;return cmp[2]==="is not"||cmp[2]==="!="?a!==b:a===b;}
  const v=screenValue(s,ctx);return v===undefined?undefined:!!v;
}
function guiStyleProperties(nodes){
  const result={},values=screenModel?.values||{};
  const ref=(keys)=>keys.find(k=>Object.hasOwn(values,k));
  for(const n of nodes){
    const m=n.code.match(/^properties\s+gui\.(button|text)_properties\(\s*["']([^"']+)["']/);
    if(!m)continue;
    const [_,type,key]=m;
    if(type==="button"){
      for(const [prop,suffix] of [["xsize","width"],["ysize","height"]]){
        const k=ref([`gui.${key}_${suffix}`,`gui.button_${suffix}`]);if(k)result[prop]=k;
      }
      const bg=ref([`gui.${key}_background`,`gui.${key}_idle_background`]);
      if(bg)result.background=bg;
      else{
        const stem=key.replace(/_button$/,""),path=[`gui/button/${stem}_idle_background.png`,"gui/button/idle_background.png"].find(p=>assetFor(p));
        if(path)result.background=JSON.stringify(path);
      }
    }else{
      for(const [prop,suffix] of [["color","idle_color"],["size","size"],["font","font"],["text_align","xalign"]]){
        const k=ref([`gui.${key}_text_${suffix}`,`gui.button_text_${suffix}`,`gui.${key}_${suffix}`,`gui.text_${suffix}`]);if(k)result[prop]=k;
      }
    }
  }
  return result;
}
function screenStyle(name,seen=new Set()){
  if(!name||seen.has(name)||seen.size>20)return {};
  seen.add(name);const s=screenModel?.styles[name];if(!s)return {};
  return {...screenStyle(s.parent,seen),...guiStyleProperties(s.nodes),...nodeProps(s.nodes)};
}
function screenAsset(node,value,kind,env){
  if(value&&typeof value==="object"&&value.slotImage){node.classList.add("screen-slot-image");node.textContent="存档截图占位";const w=screenValue("gui.thumbnail_width",{}),h=screenValue("gui.thumbnail_height",{});if(typeof w==="number")node.style.width=w+"px";if(typeof h==="number")node.style.height=h+"px";return;}
  if(typeof value!=="string"||!value)return;
  if(/^#[0-9a-f]{3,8}$/i.test(value)){node.style.backgroundColor=value;return;}
  const a=assetFor(value);
  if(!a||a.type!=="image"){env.warnings.add("未找到图片："+value);if(kind==="image")node.textContent=value+"（缺少素材）";return;}
  const apply=url=>{if(kind==="background")node.style.backgroundImage=`url("${url}")`;else{const img=document.createElement("img");img.src=url;img.alt=value;img.draggable=false;node.append(img);}};
  if(a.url)apply(a.url);else ensureAsset(a).then(url=>{if(env.epoch===projectEpoch&&node.isConnected)apply(url);}).catch(()=>{env.warnings.add("无法读取图片："+value);});
}
function applyScreenProps(el,p,ctx,env,kind){
  const v=k=>screenValue(p[k],ctx),num=k=>{const x=v(k);return typeof x==="number"&&Number.isFinite(x)?x:undefined;};
  const px=n=>`${Math.max(-100000,Math.min(100000,n))}px`,dim=(n)=>Number.isInteger(n)?px(n):n>=0&&n<=1?`${n*100}%`:px(n);
  const pair=(k)=>{const a=v(k);return Array.isArray(a)&&a.length>=2?a:[];};
  const set=(key,n,dimension=false)=>{if(typeof n==="number"&&Number.isFinite(n))el.style[key]=dimension?dim(n):px(n);};
  const [sx,sy]=pair("size"),[ax,ay]=pair("align"),[xx,yy]=pair("pos"),[anx,any]=pair("anchor");
  set("width",num("xsize")??sx,true);set("height",num("ysize")??sy,true);
  set("minWidth",num("xminimum"),true);set("minHeight",num("yminimum"),true);set("maxWidth",num("xmaximum"),true);set("maxHeight",num("ymaximum"),true);
  if(v("xfill")===true)el.style.width="100%";if(v("yfill")===true)el.style.height="100%";
  const xalign=num("xalign")??ax,yalign=num("yalign")??ay,xpos=num("xpos")??xx,ypos=num("ypos")??yy;
  const xanchor=num("xanchor")??anx??xalign??0,yanchor=num("yanchor")??any??yalign??0;
  const parent=el.parentElement,flow=parent?.classList.contains("screen-flow");
  let tx=0,ty=0;
  if(flow){
    if(xalign!==undefined&&parent.classList.contains("screen-vbox"))el.style.alignSelf=xalign===0?"flex-start":xalign===1?"flex-end":"center";
    if(yalign!==undefined&&parent.classList.contains("screen-hbox"))el.style.alignSelf=yalign===0?"flex-start":yalign===1?"flex-end":"center";
  }else if(xalign!==undefined||yalign!==undefined||xpos!==undefined||ypos!==undefined){
    el.style.position="absolute";el.style.left=xalign!==undefined?`${xalign*100}%`:xpos!==undefined?dim(xpos):"0";
    el.style.top=yalign!==undefined?`${yalign*100}%`:ypos!==undefined?dim(ypos):"0";tx=-xanchor*100;ty=-yanchor*100;
  }
  const z=num("zoom")??1;el.style.transform=`translate(${tx}%,${ty}%) translate(${px(num("xoffset")??0)},${px(num("yoffset")??0)}) rotate(${num("rotate")??0}deg) scale(${z*(num("xzoom")??1)},${z*(num("yzoom")??1)})`;
  if(num("alpha")!==undefined)el.style.opacity=Math.max(0,Math.min(1,num("alpha")));
  if(num("spacing")!==undefined)el.style.gap=px(num("spacing"));
  for(const k of ["padding","margin"]){const a=v(k);if(Array.isArray(a)&&a.every(x=>typeof x==="number"))el.style[k]=(a.length===2?[a[1],a[0]]:a).map(px).join(" ");else if(typeof a==="number")el.style[k]=px(a);}
  for(const [k,prop] of [["xpadding","paddingInline"],["ypadding","paddingBlock"],["left_padding","paddingLeft"],["right_padding","paddingRight"],["top_padding","paddingTop"],["bottom_padding","paddingBottom"],["xmargin","marginInline"],["ymargin","marginBlock"],["left_margin","marginLeft"],["right_margin","marginRight"],["top_margin","marginTop"],["bottom_margin","marginBottom"]])set(prop,num(k));
  const color=v("text_color")??v("color");if(typeof color==="string"&&/^#[0-9a-f]{3,8}$/i.test(color))el.style.color=color;
  const fs=num("text_size")??num("size");if(fs>0&&fs<1000)el.style.fontSize=px(fs);
  if(v("bold")||v("text_bold"))el.style.fontWeight="bold";if(v("italic")||v("text_italic"))el.style.fontStyle="italic";
  const ta=num("text_align")??num("text_xalign");if(ta!==undefined)el.style.textAlign=ta===0?"left":ta===1?"right":"center";
  const bg=v("background");if(bg!==undefined&&bg!==null)screenAsset(el,bg,"background",env);
  if(bg===null)el.style.background="none";
  const fg=v("foreground");if(typeof fg==="string")env.warnings.add("foreground 叠层暂未模拟");
  const font=v("text_font")??v("font");if(typeof font==="string")env.warnings.add("字体使用系统替代："+font);
}
function renderRenText(el,text){
  const stack=[{node:el,tag:""}];let pos=0;
  const pattern=/\{\{|\{(\/?)(b|i|u|s|color|size|w|p)(?:=([^{}]+))?\}/g;
  for(const m of text.matchAll(pattern)){
    stack.at(-1).node.append(document.createTextNode(text.slice(pos,m.index)));pos=m.index+m[0].length;
    if(m[0]==="{{"){stack.at(-1).node.append(document.createTextNode("{"));continue;}
    const [,close,tag,value]=m;
    if(tag==="w")continue;if(tag==="p"){stack.at(-1).node.append(document.createTextNode("\n"));continue;}
    if(close){if(stack.length>1&&stack.at(-1).tag===tag)stack.pop();continue;}
    const span=document.createElement("span");
    if(tag==="b")span.style.fontWeight="bold";if(tag==="i")span.style.fontStyle="italic";if(tag==="u")span.style.textDecoration="underline";if(tag==="s")span.style.textDecoration="line-through";
    if(tag==="color"&&/^#[0-9a-f]{3,8}$/i.test(value||""))span.style.color=value;
    if(tag==="size"&&/^\d+$/.test(value||"")&&+value<1000)span.style.fontSize=value+"px";
    stack.at(-1).node.append(span);stack.push({node:span,tag});
  }
  stack.at(-1).node.append(document.createTextNode(text.slice(pos)));
}
function renderScreenTree(parent,nodes,ctx,env,prefix="",trans=null,depth=0){
  if(depth>30||env.count>1800){env.warnings.add("界面递归或组件数量超过预览限制");return;}
  let branchTaken=false,branchOpen=false;
  for(const n of nodes){
    if(env.count++>1800)break;
    let code=n.code.trim(),block=code.endsWith(":");if(block)code=code.slice(0,-1).trim();
    const m=code.match(/^(\S+)(?:\s+([\s\S]*))?$/);if(!m)continue;const kind=m[1],rest=m[2]||"";
    if(kind==="if"||kind==="elif"||kind==="else"){
      if(kind==="if"){branchTaken=false;branchOpen=true;}
      if(!branchOpen||branchTaken)continue;
      const ok=kind==="else"?true:screenCondition(rest,ctx);
      if(ok===undefined){env.warnings.add("动态条件未执行："+rest);continue;}
      if(ok){branchTaken=true;renderScreenTree(parent,n.children,{...ctx},env,prefix,trans,depth+1);}continue;
    }
    branchOpen=false;
    if(kind==="style_prefix"){prefix=screenValue(rest,ctx)||prefix;continue;}
    if(kind==="for"){
      const f=rest.match(/^(\w+)\s+in\s+range\(([\s\S]*)\)$/),count=f?screenValue(f[2],ctx):undefined;
      if(!Number.isInteger(count)||count<0){env.warnings.add("动态循环未执行："+rest);continue;}
      for(let i=0;i<Math.min(40,count);i++)renderScreenTree(parent,n.children,{...ctx,[f[1]]:i,slot:i+1},env,prefix,trans,depth+1);
      if(count>40)env.warnings.add("循环仅预览前 40 项");continue;
    }
    if(kind==="$"){const a=rest.match(/^(\w+)\s*=\s*(.+)$/);if(a){const value=screenValue(a[2],ctx);if(value!==undefined)ctx[a[1]]=value;}continue;}
    if(kind==="default"){const a=rest.match(/^(\w+)\s*=\s*(.+)$/);if(a&&!Object.hasOwn(ctx,a[1]))ctx[a[1]]=screenValue(a[2],ctx);continue;}
    if(kind==="use"){
      const u=rest.match(/^(\w+)(?:\(([\s\S]*)\))?$/),s=u&&screenModel.screens[u[1]];
      if(!s){env.warnings.add("未识别 use："+rest);continue;}
      const c={...ctx},params=splitTop(s.params),args=splitTop(u[2]||"");
      for(let i=0;i<params.length;i++){const [name,def]=params[i].split(/=(.*)/s);const key=name.trim();if(/^\w+$/.test(key))c[key]=def===undefined?undefined:screenValue(def,ctx);}
      let i=0;for(const a of args){const named=a.match(/^(\w+)\s*=\s*(.*)$/);if(named)c[named[1]]=screenValue(named[2],ctx);else{const key=params[i++]?.split("=")[0].trim();if(key)c[key]=screenValue(a,ctx);}}
      renderScreenTree(parent,s.nodes,c,env,prefix,n.children.length?{nodes:n.children,ctx:{...ctx},prefix}:trans,depth+1);continue;
    }
    if(kind==="transclude"){if(trans)renderScreenTree(parent,trans.nodes,{...trans.ctx},env,trans.prefix,null,depth+1);continue;}
    if(kind==="has"){const k=rest.split(/\s+/)[0];if(["hbox","vbox","grid","fixed"].includes(k))parent.classList.add("screen-"+k,...(k==="fixed"?[]:["screen-flow"]));continue;}
    if(SCREEN_PROPS.has(kind)||["tag","modal","zorder","variant","on","key","timer"].includes(kind))continue;
    if(!SCREEN_DRAW.has(kind)){env.warnings.add("未模拟组件："+kind);continue;}
    const {arg,props:inline}=splitScreenProps(rest),local={...nodeProps(n.children),...inline};
    const nextPrefix=screenValue(local.style_prefix,ctx)||prefix;
    const id=screenValue(local.id,ctx);
    const styleName=screenValue(local.style,ctx)|| (id==="window"?"window":id==="namebox"?"namebox":id==="who"?"say_label":id==="what"?"say_dialogue":nextPrefix?nextPrefix+"_"+(kind==="textbutton"||kind==="imagebutton"?"button":kind):kind);
    const p={...screenStyle(styleName),...local};
    const el=document.createElement("div");el.className="screen-node screen-"+kind;
    if(["vbox","hbox","grid","vpgrid"].includes(kind))el.classList.add("screen-flow");
    if(id)el.dataset.screenId=id;
    parent.append(el);
    if(kind==="fixed"||kind==="viewport"||kind==="imagemap")el.classList.add("screen-fill");
    if(kind==="grid"||kind==="vpgrid"){const a=arg.split(/\s+/),cols=screenValue(p.cols??a[0],ctx);el.style.gridTemplateColumns=`repeat(${Math.max(1,Math.min(12,Number(cols)||2))},minmax(0,1fr))`;}
    if(kind==="add"){
      const value=screenValue(arg,ctx)??(assetFor(arg)?arg:undefined);
      if(value===undefined){env.warnings.add("动态图片未执行："+arg);el.remove();continue;}
      screenAsset(el,value,"image",env);
      if(typeof value==="string"&&(/^#[0-9a-f]{3,8}$/i.test(value)||/background|main_menu|game_menu/.test(arg+" "+value))&&!p.xsize&&!p.ysize)el.classList.add("screen-background");
    }else if(["text","textbutton","label","input"].includes(kind)){
      const value=screenValue(arg,ctx);
      if(value!==undefined&&value!==null)renderRenText(el,String(value));
      else if(kind==="input")el.textContent="输入框";
      else{el.textContent=arg?`[${arg}]`:"";if(arg)env.warnings.add("动态文本占位："+arg);}
      if(kind==="textbutton"){const tp={...screenStyle(nextPrefix?nextPrefix+"_button_text":"button_text")};applyScreenProps(el,tp,ctx,env,kind);el.classList.add("screen-button");}
      if(kind==="label")el.classList.add("screen-label");
      if(kind==="textbutton"){
        const a=p.action?.match(/^ShowMenu\(\s*["'](\w+)["']\s*\)$/);
        if(a&&Object.hasOwn(screenModel.screens,a[1])){el.dataset.previewTarget=a[1];el.title="预览 "+a[1];}
      }
    }else if(kind==="imagebutton"){
      let value=screenValue(p.idle,ctx);const auto=screenValue(p.auto,ctx);if(!value&&typeof auto==="string")value=auto.replace("%s","idle");
      if(value)screenAsset(el,value,"image",env);else env.warnings.add("imagebutton 缺少静态 idle 图片");
    }else if(kind==="imagemap"){screenAsset(el,screenValue(p.ground,ctx),"background",env);}
    else if(kind==="hotspot"){const a=screenValue(arg,ctx);if(Array.isArray(a)&&a.length===4){el.style.position="absolute";el.style.left=a[0]+"px";el.style.top=a[1]+"px";el.style.width=a[2]+"px";el.style.height=a[3]+"px";}el.classList.add("screen-hotspot");}
    else if(kind==="bar"||kind==="vbar"){const b=document.createElement("div");b.className="screen-bar-fill";el.append(b);}
    else if(kind==="null"){const v=screenValue(arg,ctx);if(typeof v==="number")el.style.height=v+"px";}
    applyScreenProps(el,p,ctx,env,kind);
    if(kind==="window"&&id==="window"&&!p.ysize){const h=screenValue("gui.textbox_height",ctx);if(typeof h==="number")el.style.height=h+"px";else el.style.height="24%";el.style.width="100%";el.style.position="absolute";el.style.bottom="0";if(!p.background)screenAsset(el,"gui/textbox.png","background",env);}
    if(kind==="text"&&id==="what"&&!p.xpos&&!p.xalign){const x=screenValue("gui.dialogue_xpos",ctx),y=screenValue("gui.dialogue_ypos",ctx),w=screenValue("gui.dialogue_width",ctx);if(typeof x==="number"){el.style.position="absolute";el.style.left=x+"px";}if(typeof y==="number")el.style.top=y+"px";if(typeof w==="number")el.style.width=w+"px";}
    renderScreenTree(el,n.children,{...ctx},env,nextPrefix,trans,depth+1);
  }
}
async function getScreenModel(force=false){
  const epoch=projectEpoch;
  if(screenModelEpoch===epoch&&screenModel&&!force)return screenModel;
  if(screenLoad?.epoch===epoch&&!force)return screenLoad.promise;
  const promise=rpc("screens",{refresh:force}).then(m=>{if(epoch!==projectEpoch)throw new Error("工程已切换");screenModel=m;screenModelEpoch=epoch;return m;});
  screenLoad={epoch,promise};try{return await promise;}finally{if(screenLoad?.promise===promise)screenLoad=null;}
}
function buildScreenStage(host,name,ctx){
  host.replaceChildren();const s=screenModel?.screens[name];if(!s)return null;
  const [w,h]=project.resolution||[1920,1080],native=document.createElement("div");
  native.className="screen-native";native.style.width=w+"px";native.style.height=h+"px";host.append(native);
  const env={warnings:new Set(),count:0,epoch:projectEpoch};
  renderScreenTree(native,s.nodes,ctx,env);
  const resize=()=>{native.style.transform=`scale(${host.clientWidth/w},${host.clientHeight/h})`;};resize();
  return {env,native,resize};
}
function screenContext(name){
  const r=selectedRow();return {main_menu:name==="main_menu"||name==="navigation"||$("gameMenuContext").checked,who:r?(r.speaker?speakerName(r):null):"角色",what:r?rowText(r):"这里是对话文本预览。",title:SCREEN_LABELS[name]||name,scroll:null,spacing:0,yinitial:0,slot:1};
}
let modalScreenRender=null,sayScreenRender=null;
async function renderGameScreen(force=false){
  const token=++screenPreviewToken,host=$("gameScreenStage");
  try{
    const model=await getScreenModel(force);if(token!==screenPreviewToken||!$("gameScreensDialog").open)return;
    const names=Object.keys(model.screens).sort((a,b)=>(Object.keys(SCREEN_LABELS).indexOf(a)<0?99:Object.keys(SCREEN_LABELS).indexOf(a))-(Object.keys(SCREEN_LABELS).indexOf(b)<0?99:Object.keys(SCREEN_LABELS).indexOf(b))||a.localeCompare(b));
    const select=$("gameScreenSelect"),old=select.value;
    select.replaceChildren(...names.map(n=>{const o=document.createElement("option");o.value=n;o.textContent=(SCREEN_LABELS[n]?SCREEN_LABELS[n]+" · ":"")+n;return o;}));
    select.value=names.includes(old)?old:names.includes("main_menu")?"main_menu":names[0]||"";
    const name=select.value,s=model.screens[name];
    host.style.aspectRatio=(project.resolution||[1920,1080]).join("/");
    if(!s){host.textContent="未发现可读取的 screen 定义。请检查 screens.rpy 是否存在。";$("gameScreenWarnings").textContent="";$("gameScreenSource").textContent="";$("gameScreenLocation").textContent="";return;}
    $("gameScreenLocation").textContent=`${s.path} · L${s.line}`;$("gameScreenSource").textContent=s.source;
    modalScreenRender=buildScreenStage(host,name,screenContext(name));
    $("gameScreenWarnings").textContent=[...modalScreenRender.env.warnings].slice(0,12).join("；")||"已读取静态界面组件。";
  }catch(e){if(token===screenPreviewToken)host.textContent="界面读取失败："+e.message;}
}
async function renderProjectSay(){
  const token=++sayRenderToken,host=$("gameSayLayer"),fallback=$("defaultSayOverlay"),r=selectedRow();
  host.classList.add("hidden");fallback.classList.remove("hidden");sayScreenRender=null;
  if(dialogueDeleted(r)){fallback.classList.add("hidden");return;}
  if(!r||!$("gameSayToggle").checked)return;
  try{
    const model=await getScreenModel();if(token!==sayRenderToken||!model.screens.say)return;
    host.classList.remove("hidden");sayScreenRender=buildScreenStage(host,"say",screenContext("say"));
    if(!host.querySelector('[data-screen-id="what"]')&&(!rowText(r)||!host.textContent.includes(rowText(r)))){host.classList.add("hidden");return;}
    fallback.classList.add("hidden");
  }catch(e){host.classList.add("hidden");}
}
$("gameScreensBtn").onclick=()=>{$("gameScreensDialog").showModal();renderGameScreen();};
$("closeGameScreens").onclick=()=>$("gameScreensDialog").close();
$("gameScreenStage").onclick=e=>{const target=e.target.closest("[data-preview-target]")?.dataset.previewTarget;if(target){$("gameScreenSelect").value=target;renderGameScreen();}};
$("gameScreenSelect").onchange=()=>renderGameScreen();
$("gameMenuContext").onchange=()=>renderGameScreen();
$("refreshGameScreen").onclick=()=>renderGameScreen(true);
$("gameSayToggle").onchange=()=>renderProjectSay();
const screenResize=new ResizeObserver(()=>{modalScreenRender?.resize();sayScreenRender?.resize();});
screenResize.observe($("gameScreenStage"));screenResize.observe($("gameSayLayer"));
