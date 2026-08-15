(() => {
  const STORAGE = {
    providers: 'aihub.providers.v1', chats: 'aihub.chats.v1', settings: 'aihub.settings.v1'
  };
  const $ = id => document.getElementById(id);
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const now = () => new Date().toISOString();
  const clone = x => JSON.parse(JSON.stringify(x));

  const BUILT_INS = [
    { id:'openai', name:'OpenAI', type:'openai', baseUrl:'https://api.openai.com/v1', auth:'bearer', models:['gpt-5','gpt-5-mini','gpt-4.1','gpt-4.1-mini'], defaultModel:'gpt-5-mini', supportsVision:true, enabled:true, builtin:true, note:'OpenAI Chat Completions' },
    { id:'deepseek', name:'DeepSeek', type:'openai', baseUrl:'https://api.deepseek.com/v1', auth:'bearer', models:['deepseek-chat','deepseek-reasoner'], defaultModel:'deepseek-chat', supportsVision:false, enabled:true, builtin:true, note:'OpenAI-compatible' },
    { id:'siliconflow', name:'硅基流动', type:'openai', baseUrl:'https://api.siliconflow.cn/v1', auth:'bearer', models:['Qwen/Qwen2.5-72B-Instruct','Pro/zai-org/GLM-4.7','deepseek-ai/DeepSeek-V3','Qwen/Qwen2.5-VL-32B-Instruct'], defaultModel:'Qwen/Qwen2.5-72B-Instruct', supportsVision:true, enabled:true, builtin:true, note:'OpenAI-compatible' },
    { id:'spark', name:'讯飞星火', type:'openai', baseUrl:'https://spark-api-open.xf-yun.com/v1', auth:'bearer', models:['4.0Ultra','generalv3.5','pro-128k','lite'], defaultModel:'4.0Ultra', supportsVision:false, enabled:true, builtin:true, note:'HTTP OpenAI-compatible；APIPassword 作为 Bearer Key' },
    { id:'zhipu', name:'智谱 AI', type:'openai', baseUrl:'https://open.bigmodel.cn/api/paas/v4', auth:'bearer', models:['glm-4.5','glm-4.5-air','glm-4.5v'], defaultModel:'glm-4.5-air', supportsVision:true, enabled:true, builtin:true, note:'OpenAI-compatible' },
    { id:'moonshot', name:'Moonshot / Kimi', type:'openai', baseUrl:'https://api.moonshot.cn/v1', auth:'bearer', models:['kimi-k2.5','kimi-k2','moonshot-v1-128k'], defaultModel:'kimi-k2.5', supportsVision:true, enabled:true, builtin:true, note:'OpenAI-compatible' },
    { id:'qwen', name:'阿里通义千问', type:'openai', baseUrl:'https://dashscope.aliyuncs.com/compatible-mode/v1', auth:'bearer', models:['qwen-max','qwen-plus','qwen-turbo','qwen-vl-max'], defaultModel:'qwen-plus', supportsVision:true, enabled:true, builtin:true, note:'DashScope OpenAI-compatible mode' },
    { id:'openrouter', name:'OpenRouter', type:'openai', baseUrl:'https://openrouter.ai/api/v1', auth:'bearer', models:['openai/gpt-4.1-mini','google/gemini-2.5-flash','anthropic/claude-sonnet-4','deepseek/deepseek-chat-v3-0324'], defaultModel:'openai/gpt-4.1-mini', supportsVision:true, enabled:true, builtin:true, note:'聚合多家模型' }
  ];

  let providers = [...BUILT_INS, ...(JSON.parse(localStorage.getItem(STORAGE.providers) || '[]'))];
  let chats = JSON.parse(localStorage.getItem(STORAGE.chats) || '[]');
  let settings = Object.assign({providerId:'siliconflow', model:'Qwen/Qwen2.5-72B-Instruct', temperature:.7,maxTokens:4096,stream:true,systemPrompt:'',topP:1,historyLimit:30,showReasoning:true,safeMode:true}, JSON.parse(localStorage.getItem(STORAGE.settings) || '{}'));
  let currentChatId = chats[0]?.id || null;
  let attachments = [];
  let controller = null;
  let editingProviderId = null;
  let keyProviderId = null;

  function save(){ localStorage.setItem(STORAGE.providers, JSON.stringify(providers.filter(p=>!p.builtin))); localStorage.setItem(STORAGE.chats, JSON.stringify(chats)); localStorage.setItem(STORAGE.settings, JSON.stringify(settings)); }
  function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('show'); clearTimeout(window.__toast); window.__toast=setTimeout(()=>t.classList.remove('show'),2200); }
  function getProvider(){ return providers.find(p=>p.id===settings.providerId) || providers[0]; }
  function getChat(){ return chats.find(c=>c.id===currentChatId); }
  function ensureChat(){ if(!currentChatId || !getChat()){ const c={id:uid(),title:'新对话',created:now(),updated:now(),messages:[]}; chats.unshift(c); currentChatId=c.id; save(); } return getChat(); }
  function formatTime(s){const d=new Date(s);return d.toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});}
  function escapeHtml(s){return String(s??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
  function md(s){let x=escapeHtml(s);x=x.replace(/```([\s\S]*?)```/g,(_,c)=>`<pre>${c}</pre>`);x=x.replace(/`([^`]+)`/g,'<code>$1</code>');x=x.replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');x=x.replace(/^### (.*)$/gm,'<strong>$1</strong>');x=x.replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g,'<a target="_blank" rel="noreferrer" href="$2">$1</a>');return x;}
  function renderProviders(){
    $('providerSelect').innerHTML=providers.filter(p=>p.enabled!==false).map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`).join('');
    $('providerSelect').value=settings.providerId;
    renderModels();
  }
  function renderModels(){const p=getProvider();$('modelSelect').innerHTML=(p.models||[]).map(m=>`<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('');$('modelSelect').value=settings.model && (p.models||[]).includes(settings.model)?settings.model:p.defaultModel;settings.model=$('modelSelect').value;save();}
  function renderChatList(){const q=$('chatSearch').value.trim().toLowerCase();const list=chats.filter(c=>!q || c.title.toLowerCase().includes(q) || c.messages.some(m=>String(m.content).toLowerCase().includes(q)));$('chatList').innerHTML=list.map(c=>`<div class="chat-item ${c.id===currentChatId?'active':''}" data-id="${c.id}"><div style="min-width:0;flex:1"><div class="chat-title-small">${escapeHtml(c.title)}</div><div class="chat-meta">${formatTime(c.updated)} · ${c.messages.length} 条</div></div><button class="chat-del" title="删除" data-del="${c.id}">×</button></div>`).join('') || '<div style="font-size:12px;color:#64748b;padding:10px">还没有历史对话</div>';}
  function renderChat(){
    const c=ensureChat(); $('chatTitle').textContent=c.title; $('welcome').style.display=c.messages.length?'none':'block';
    $('messages').innerHTML='';
    c.messages.forEach((m,i)=>appendMessage(m,i,false));
    $('chatArea').scrollTop=$('chatArea').scrollHeight;
  }
  function attachmentHtml(a){if(a.kind==='image') return `<div class="attachment-chip"><img src="${a.dataUrl}" alt="${escapeHtml(a.name)}"><span>${escapeHtml(a.name)}</span></div>`;return `<div class="attachment-chip">📄 ${escapeHtml(a.name)}</div>`}
  function appendMessage(m,index,scroll=true){
    const el=document.createElement('div');el.className=`message ${m.role}`;el.dataset.index=index;
    const head=m.role==='user'?'你':getProvider().name; const reason=m.reasoning&&settings.showReasoning?`<div class="reasoning">${md(m.reasoning)}</div>`:'';
    const files=(m.attachments||[]).map(attachmentHtml).join('');
    el.innerHTML=`<div class="avatar">${m.role==='user'?'你':'AI'}</div><div class="bubble"><div class="message-head">${escapeHtml(head)} · ${formatTime(m.time||now())}</div>${reason}<div class="message-text">${md(m.content||'')}</div>${files}<div class="message-actions">${m.role==='assistant'?`<button class="mini-btn" data-copy="${index}">复制</button><button class="mini-btn" data-regen="${index}">重新生成</button>`:''}</div></div>`;
    $('messages').appendChild(el); if(scroll)$('chatArea').scrollTop=$('chatArea').scrollHeight;
  }
  function setBusy(b){ $('sendBtn').disabled=b; $('stopBtn').disabled=!b; $('statusBadge').textContent=b?'生成中':'就绪'; $('statusBadge').style.background=b?'#fff7ed':'#ecfdf5';$('statusBadge').style.color=b?'#c2410c':'#047857'; }
  function buildMessagesForApi(){
    const c=getChat(); const msgs=[]; if(settings.systemPrompt.trim())msgs.push({role:'system',content:settings.systemPrompt.trim()});
    const history=c.messages.slice(-settings.historyLimit);
    history.forEach(m=>{ if(m.role==='user'){msgs.push({role:'user',content:messageContentForApi(m,getProvider())});} else {msgs.push({role:'assistant',content:m.content||''});} }); return msgs;
  }
  function messageContentForApi(m,p){
    if(!m.attachments?.length) return m.content||'';
    const parts=[]; if(m.content)parts.push({type:'text',text:m.content});
    m.attachments.forEach(a=>{ if(a.kind==='image' && p.supportsVision){parts.push({type:'image_url',image_url:{url:a.dataUrl}});} else if(a.textContent){parts.push({type:'text',text:`\n[附件 ${a.name}]\n${a.textContent}`});} else {parts.push({type:'text',text:`\n[用户上传附件：${a.name}，当前服务商未启用二进制文件直传能力]`});} });
    return parts;
  }
  async function send(){
    const text=$('promptInput').value.trim(); if(!text && !attachments.length)return;
    const p=getProvider(); if(p.builtin || p.custom){
      let key=localStorage.getItem('aihub.key.'+p.id)||sessionStorage.getItem('aihub.key.'+p.id)||''; if(!key){openKeyModal(p);return;}
    }
    const c=ensureChat(); const user={role:'user',content:text,attachments:clone(attachments),time:now()};c.messages.push(user); if(c.title==='新对话')c.title=text.slice(0,36)||attachments[0]?.name||'新对话';c.updated=now();$('promptInput').value='';attachments=[];renderAttachments();renderChatList();appendMessage(user,c.messages.length-1);save();
    setBusy(true); controller=new AbortController();
    const assistant={role:'assistant',content:'',reasoning:'',time:now()};c.messages.push(assistant);appendMessage(assistant,c.messages.length-1);
    try{await callProvider(p,c,assistant);assistant.time=now();c.updated=now();save();renderChatList();renderChat();}
    catch(e){assistant.content=`请求失败：${e.name==='AbortError'?'已停止':e.message}`;save();renderChat();toast('请求失败');}
    finally{controller=null;setBusy(false);}
  }
  async function regenerateFromUser(userMsg){
    const p=getProvider();const key=localStorage.getItem('aihub.key.'+p.id)||sessionStorage.getItem('aihub.key.'+p.id)||'';if(!key){openKeyModal(p);return;}
    const c=getChat();const assistant={role:'assistant',content:'',reasoning:'',time:now()};c.messages.push(assistant);renderChat();setBusy(true);controller=new AbortController();
    try{await callProvider(p,c,assistant);c.updated=now();save();renderChatList();renderChat();}catch(e){assistant.content=`请求失败：${e.name==='AbortError'?'已停止':e.message}`;save();renderChat();}finally{controller=null;setBusy(false);}
  }
  async function callProvider(p,c,assistant){
    if(p.type!=='openai') throw new Error('当前版本仅实现 OpenAI-compatible 服务商驱动；你可以在“服务商管理”中配置自己的 REST 适配接口。');
    const base=p.baseUrl.replace(/\/$/,''); const url=base+'/chat/completions'; const key=localStorage.getItem('aihub.key.'+p.id)||sessionStorage.getItem('aihub.key.'+p.id)||'';
    const body={model:settings.model,messages:buildMessagesForApi(),temperature:Number(settings.temperature),top_p:Number(settings.topP),max_tokens:Number(settings.maxTokens),stream:Boolean(settings.stream)};
    const headers={'Content-Type':'application/json','Authorization':'Bearer '+key};
    const res=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),signal:controller.signal});
    if(!res.ok){let detail='';try{detail=JSON.stringify(await res.json())}catch{detail=await res.text()};throw new Error(`HTTP ${res.status}：${detail.slice(0,700)}`)}
    if(settings.stream && res.body){await readSSE(res.body,assistant);}
    else{const data=await res.json();const msg=data?.choices?.[0]?.message||{};assistant.content=msg.content||'';assistant.reasoning=msg.reasoning_content||msg.reasoning||'';renderChat();}
  }
  async function readSSE(stream,assistant){
    const reader=stream.getReader(), decoder=new TextDecoder();let buf='';
    while(true){const {value,done}=await reader.read();if(done)break;buf+=decoder.decode(value,{stream:true});const lines=buf.split(/\r?\n/);buf=lines.pop()||'';for(const line of lines){if(!line.startsWith('data:'))continue;const raw=line.slice(5).trim();if(raw==='[DONE]')continue;try{const d=JSON.parse(raw), delta=d?.choices?.[0]?.delta||{};if(delta.content)assistant.content+=delta.content;if(delta.reasoning_content)assistant.reasoning+=delta.reasoning_content;if(delta.reasoning)assistant.reasoning+=delta.reasoning;refreshLastAssistant(assistant);}catch{}}}
  }
  function refreshLastAssistant(a){const last=$('messages').querySelector('.message:last-child .bubble');if(!last)return;const txt=last.querySelector('.message-text');if(txt)txt.innerHTML=md(a.content||'');const r=last.querySelector('.reasoning');if(a.reasoning&&settings.showReasoning){if(r)r.innerHTML=md(a.reasoning);else{const n=document.createElement('div');n.className='reasoning';n.innerHTML=md(a.reasoning);last.insertBefore(n,txt);}}$('chatArea').scrollTop=$('chatArea').scrollHeight;}
  function openKeyModal(p){keyProviderId=p.id;$('keyModalTitle').textContent=`设置 API Key · ${p.name}`;$('keyInput').value='';$('rememberKey').checked=true;$('keyModal').classList.remove('hidden');setTimeout(()=>$('keyInput').focus(),50);}
  function closeKey(){keyProviderId=null;$('keyModal').classList.add('hidden');}
  function renderAttachments(){$('attachmentStrip').innerHTML=attachments.map((a,i)=>`<span class="attachment-chip">${a.kind==='image'?`<img src="${a.dataUrl}">`:'📄'} ${escapeHtml(a.name)} <button class="mini-btn" data-rm-attach="${i}">×</button></span>`).join('');}
  async function handleFiles(files){for(const file of files){if(file.size>4*1024*1024){toast(`${file.name} 超过 4MB，已跳过`);continue;}const a={id:uid(),name:file.name,size:file.size,type:file.type};if(file.type.startsWith('image/')){a.kind='image';a.dataUrl=await fileToDataUrl(file);}else{a.kind='file';a.textContent=await tryReadText(file);}attachments.push(a);}renderAttachments();}
  function fileToDataUrl(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
  async function tryReadText(file){const ext=file.name.split('.').pop().toLowerCase();if(['txt','md','json','csv','html','css','js','py','xml','yaml','yml','log'].includes(ext)&&file.size<=512*1024){return await file.text();}return '';}
  function newChat(){const c={id:uid(),title:'新对话',created:now(),updated:now(),messages:[]};chats.unshift(c);currentChatId=c.id;attachments=[];renderAttachments();save();renderChatList();renderChat();}
  function providerModal(show){$('providerModal').classList.toggle('hidden',!show); if(show){editingProviderId=null;renderProviderManager();}}
  function renderProviderManager(){const list=$('providerList');list.innerHTML=providers.map(p=>`<div class="provider-card ${p.id===editingProviderId?'active':''}"><div style="min-width:0"><div class="provider-card-title">${escapeHtml(p.name)} ${p.builtin?'<span style="font-size:9px;color:#2563eb">内置</span>':''}</div><div class="provider-card-meta">${escapeHtml(p.note||p.baseUrl)}</div></div><div class="provider-card-actions"><button class="mini-btn" data-edit-provider="${p.id}">编辑</button>${!p.builtin?'<button class="mini-btn" data-del-provider="'+p.id+'">删除</button>':''}</div></div>`).join('')+`<button class="primary-btn full" style="margin-top:3px" id="addProviderBtn">＋ 新增自定义服务商</button>`;renderProviderEditor();}
  function renderProviderEditor(){const p=providers.find(x=>x.id===editingProviderId);const box=$('providerEditor');if(!p){box.innerHTML='<div class="editor-empty">选择左侧服务商，或点击“新增自定义服务商”。</div>';return;}box.innerHTML=`<div><h3 style="margin-top:0">${escapeHtml(p.name)} ${p.builtin?'<small style="color:#64748b">（内置配置可调整）</small>':''}</h3><div class="editor-grid"><div class="field"><label>名称</label><input id="ep_name" class="text-input" value="${escapeHtml(p.name)}"></div><div class="field"><label>默认模型</label><input id="ep_default" class="text-input" value="${escapeHtml(p.defaultModel||'')}"></div><div class="field wide"><label>Base URL</label><input id="ep_url" class="text-input" value="${escapeHtml(p.baseUrl)}"></div><div class="field wide"><label>模型列表（每行一个）</label><textarea id="ep_models" rows="6">${escapeHtml((p.models||[]).join('\n'))}</textarea></div><div class="field"><label>接口类型</label><select id="ep_type"><option value="openai">OpenAI-compatible Chat Completions</option></select></div><div class="field"><label>支持图片</label><label class="switch-label"><input id="ep_vision" type="checkbox" ${p.supportsVision?'checked':''}><span class="switch"></span></label></div><div class="field wide"><label>说明</label><textarea id="ep_note" rows="2">${escapeHtml(p.note||'')}</textarea></div></div><div class="provider-save-row"><button class="ghost-btn" id="setKeyBtn">设置 API Key</button><button class="primary-btn" id="saveProviderBtn">保存修改</button></div></div>`;}
  function saveProviderEditor(){const p=providers.find(x=>x.id===editingProviderId);if(!p)return;p.name=$('ep_name').value.trim()||p.name;p.defaultModel=$('ep_default').value.trim();p.baseUrl=$('ep_url').value.trim().replace(/\/$/,'');p.models=$('ep_models').value.split(/\n/).map(x=>x.trim()).filter(Boolean);if(p.defaultModel&&!p.models.includes(p.defaultModel))p.models.unshift(p.defaultModel);p.supportsVision=$('ep_vision').checked;p.note=$('ep_note').value.trim();save();renderProviders();renderProviderManager();toast('服务商配置已保存');}
  function addProvider(){const p={id:'custom_'+uid(),name:'自定义服务商',type:'openai',baseUrl:'https://example.com/v1',auth:'bearer',models:['your-model'],defaultModel:'your-model',supportsVision:false,enabled:true,builtin:false,note:'自定义 OpenAI-compatible 服务商'};providers.push(p);editingProviderId=p.id;save();renderProviderManager();}
  function deleteProvider(id){const p=providers.find(x=>x.id===id);if(!p||p.builtin)return;if(!confirm(`确定删除“${p.name}”？`))return;providers=providers.filter(x=>x.id!==id);localStorage.removeItem('aihub.key.'+id);if(settings.providerId===id)settings.providerId=BUILT_INS[0].id;save();renderProviders();renderProviderManager();}
  function exportChat(){const c=getChat();const blob=new Blob([JSON.stringify(c,null,2)],{type:'application/json'});downloadBlob(blob,`${(c.title||'chat').replace(/\W+/g,'_')}.json`);}
  function downloadBlob(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}

  // Events
  $('providerSelect').addEventListener('change',()=>{settings.providerId=$('providerSelect').value;const p=getProvider();settings.model=p.defaultModel;save();renderModels();renderChat();});
  $('modelSelect').addEventListener('change',()=>{settings.model=$('modelSelect').value;save();});
  $('temperature').addEventListener('input',e=>{$('tempValue').textContent=e.target.value;settings.temperature=Number(e.target.value);save();});
  $('maxTokens').addEventListener('change',e=>{settings.maxTokens=Number(e.target.value)||4096;save();});
  $('streamToggle').addEventListener('change',e=>{settings.stream=e.target.checked;save();});
  $('topP').addEventListener('change',e=>{settings.topP=Math.min(1,Math.max(.01,Number(e.target.value)||1));save();});
  $('historyLimit').addEventListener('change',e=>{settings.historyLimit=Math.min(100,Math.max(1,Number(e.target.value)||30));save();});
  $('systemPrompt').addEventListener('change',e=>{settings.systemPrompt=e.target.value;save();});
  $('showReasoning').addEventListener('change',e=>{settings.showReasoning=e.target.checked;save();renderChat();});
  $('safeMode').addEventListener('change',e=>{settings.safeMode=e.target.checked;save();});
  $('advancedBtn').onclick=()=>$('advancedPanel').classList.toggle('hidden');
  $('newChatBtn').onclick=newChat;
  $('chatSearch').oninput=renderChatList;
  $('sendBtn').onclick=send;
  $('stopBtn').onclick=()=>controller?.abort();
  $('fileInput').addEventListener('change',e=>handleFiles([...e.target.files]));
  $('promptInput').addEventListener('input',e=>{e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,170)+'px';});
  $('promptInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send();}});
  $('chatList').addEventListener('click',e=>{const del=e.target.closest('[data-del]');if(del){e.stopPropagation();const id=del.dataset.del;if(confirm('删除此对话？')){chats=chats.filter(c=>c.id!==id);if(currentChatId===id)currentChatId=chats[0]?.id||null;save();renderChatList();renderChat();}}else{const item=e.target.closest('.chat-item');if(item){currentChatId=item.dataset.id;attachments=[];renderAttachments();renderChatList();renderChat();}}});
  $('messages').addEventListener('click',e=>{const copy=e.target.closest('[data-copy]');if(copy){const m=getChat().messages[Number(copy.dataset.copy)];navigator.clipboard?.writeText(m.content||'');toast('已复制');}const regen=e.target.closest('[data-regen]');if(regen){const c=getChat();const idx=Number(regen.dataset.regen);const prev=c.messages[idx-1];if(!prev||prev.role!=='user'||controller)return;c.messages.splice(idx,1);save();renderChat();regenerateFromUser(prev);}});
  document.querySelectorAll('.quick').forEach(b=>b.onclick=()=>{$('promptInput').value=b.dataset.prompt;$('promptInput').focus();});
  $('providerBtn').onclick=()=>providerModal(true);$('closeProviderModal').onclick=()=>providerModal(false);
  $('providerList').addEventListener('click',e=>{if(e.target.id==='addProviderBtn')return;const ed=e.target.closest('[data-edit-provider]');if(ed){editingProviderId=ed.dataset.editProvider;renderProviderManager();}const del=e.target.closest('[data-del-provider]');if(del)deleteProvider(del.dataset.delProvider);});
  $('providerModal').addEventListener('click',e=>{if(e.target.id==='addProviderBtn')addProvider();});
  $('providerEditor').addEventListener('click',e=>{if(e.target.id==='saveProviderBtn')saveProviderEditor();if(e.target.id==='setKeyBtn'){const p=providers.find(x=>x.id===editingProviderId);if(p)openKeyModal(p);}});
  $('closeKeyModal').onclick=closeKey;$('cancelKey').onclick=closeKey;$('saveKey').onclick=()=>{const key=$('keyInput').value.trim();if(!key){toast('API Key 不能为空');return;}if($('rememberKey').checked)localStorage.setItem('aihub.key.'+keyProviderId,key);else sessionStorage.setItem('aihub.key.'+keyProviderId,key);closeKey();toast('API Key 已保存');};
  $('renameBtn').onclick=()=>{const c=getChat();const n=prompt('输入新的对话标题',c.title);if(n?.trim()){c.title=n.trim();c.updated=now();save();renderChatList();renderChat();}};
  $('clearBtn').onclick=()=>{const c=getChat();if(confirm('清空当前对话？')){c.messages=[];c.title='新对话';c.updated=now();save();renderChat();renderChatList();}};
  $('exportBtn').onclick=exportChat;
  $('menuBtn').onclick=()=> $('sidebar').classList.toggle('open');
  $('attachmentStrip').addEventListener('click',e=>{const b=e.target.closest('[data-rm-attach]');if(b){attachments.splice(Number(b.dataset.rmAttach),1);renderAttachments();}});

  // Import via Ctrl+O (simple hidden input)
  window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='o'){e.preventDefault();$('importInput').click();}});
  $('importInput').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{const c=JSON.parse(await f.text());if(!c.id)c.id=uid();c.updated=now();chats.unshift(c);currentChatId=c.id;save();renderChatList();renderChat();toast('已导入对话');}catch{toast('导入失败：JSON 格式无效');}});

  // Initialize
  $('temperature').value=settings.temperature;$('tempValue').textContent=settings.temperature;$('maxTokens').value=settings.maxTokens;$('streamToggle').checked=settings.stream;$('topP').value=settings.topP;$('historyLimit').value=settings.historyLimit;$('systemPrompt').value=settings.systemPrompt;$('showReasoning').checked=settings.showReasoning;$('safeMode').checked=settings.safeMode;
  renderProviders();renderChatList();ensureChat();renderChat();save();
})();
