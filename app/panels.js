function routes(){
 const p=state.policy;
 return title('自动路由',act('policy','调整策略','tint','SlidersHorizontal'))+`<div class="panel"><div class="row"><b>默认策略</b>${tag(modes[p.mode],'orange')}</div><div class="details"><small>重试 ${p.retries} 次</small><small>失败 ${p.threshold} 次熔断</small><small>冷却 ${p.cool} 秒</small></div></div>
 ${section('路由试算')}<div class="panel"><form id="preview"><input name="model" required list="route-models" placeholder="输入或选择模型"><datalist id="route-models">${[...new Set(state.channels.flatMap(x=>x.models))].map(m=>'<option value="'+html(m)+'">').join('')}</datalist><button class="primary wide">查看通道顺序 ${icons.ArrowRight}</button></form><div id="result"></div></div>
 ${section('模型规则',act('rule','添加规则','link','Plus'))}<p>从上到下匹配，支持 * 通配符。指定的首选通道不可用时，将继续尝试其他可用通道。</p>`+
 p.rules.map((r,i)=>`<button class="panel row full" data-act="rule:${i}"><b>${html(r.model)}</b>${tag(modes[r.mode])}${icons.ChevronRight}</button>`).join('')
}
function logItem(x){
 const trail=x.attempts.map(a=>html(a.name)).join(' → ')||'无匹配通道';
 return `<button class="panel log" data-act="log:${state.logs.indexOf(x)}"><div class="row"><b>${html(x.model)}</b>${tag(x.code,good(x.code)?'green':'red')}</div><p>${trail}</p><div class="row"><small>${time(x.time)}</small><small>${x.ms} ms ${x.tokens!=null?' · '+x.tokens+' Token':''}</small></div></button>`
}
function logs(){
 const list=state.logs.filter(x=>filter==='all'||(filter==='fail'?!good(x.code):filter==='api'?!x.action:x.action));
 return title('请求日志',act('csv','复制 CSV','link','Copy'))+`<div class="filters">${Object.entries({all:'全部',api:'模型请求',tasks:'账户与测试',fail:'失败'}).map(([k,t])=>act('filter:'+k,t,filter===k?'sel':'')).join('')}</div><p>保留最近 300 条记录，不保存对话正文。</p>`+(list.map(logItem).join('')||'<div class="panel blank">暂无匹配记录</div>')
}
function access(){
 return title('网关密钥',act('create','新建','primary','Plus'))+`<div class="panel"><small>客户端 Base URL</small><div class="row url"><b>${endpoint}</b>${icon('url','Copy','复制地址','tint')}</div><p>将此地址和下方新建的密钥填入这台电脑的 AI 客户端。请先在网关页启动服务。</p><div class="code">GET　/v1/models<br>POST　/v1/chat/completions<br>POST　/v1/responses</div></div>
 ${section('访问控制')}<p>各密钥独立限流。上游 API Key 仅用于连接中转站。</p>`+
 (state.keys.map(k=>`<div class="panel"><div class="row"><b>${html(k.name)}</b>${tag(k.enabled?'启用中':'已停用',k.enabled?'green':'')}</div><p>${html(k.preview)} · ${k.rpm} 次/分钟 · 已用 ${k.count} 次</p><div class="bar">${act('key:'+k.id,k.enabled?'停用':'启用','','Power')}${act('keyEdit:'+k.id,'修改','','Pencil')}${act('keyDel:'+k.id,'删除','danger','Trash2')}</div></div>`).join('')||'<div class="panel blank">尚未创建网关密钥</div>')
}
function input(k,label,v='',extra='',type='text'){return `<label>${label}<input type="${type}" name="${k}" autocomplete="off" value="${html(v)}" ${extra}></label>`}
const num=(k,t,v,min,max)=>input(k,t,v,'required min="'+min+'" max="'+max+'"','number');
const select=(k,label,v,opts)=>`<label>${label}<select name="${k}">${Object.entries(opts).map(([n,t])=>'<option value="'+html(n)+'" '+(n===v?'selected':'')+'>'+html(t)+'</option>').join('')}</select></label>`;
const submit=(name='保存')=>`<button class="primary wide">${name}</button>`;
function keyForm(k){openSheet(k?'修改密钥':'创建网关密钥',`<form id="key" data-id="${k?.id||''}">${input('name','使用方',k?.name||'','required maxlength="36" placeholder="如 桌面聊天客户端"')}${num('rpm','每分钟请求上限',k?.rpm||60,1,10000)}${submit(k?'保存':'生成密钥')}</form>`)}
function ruleForm(i){
 const r=state.policy.rules[i]||{};
 openSheet('模型规则',`<form id="rule" data-id="${i??''}">${input('model','匹配模型',r.model,'required placeholder="如 gpt-*"')}${select('mode','调度策略',r.mode,modes)}${select('first','首选通道',r.first,{'':'自动',...Object.fromEntries(state.channels.map(c=>[c.id,c.name]))})}${submit()}${r.model?act('ruleDel:'+i,'删除规则','danger wide'):''}</form>`)
}
function confirmAction(text,action){openSheet('确认删除',`<p>${text}</p>`+act(action,'确认删除','primary wide')+act('close','取消','wide'))}
function finish(message='已保存'){if(save()){closeSheet();render();toast(message)}}
function policyForm(){
 const p=state.policy;openSheet('调整路由策略',`<form id="policy">${select('mode','调度策略',p.mode,modes)}<p>所有策略都会跳过额度不足和冷却中的账号。开启重试后，缺额与密钥失效不占用故障重试次数。智能调度综合优先级、延迟、权重和近期失败次数。加权分配在相同优先级内生效。</p>${num('retries','失败后最多重试次数',p.retries,0,10)}${num('threshold','连续失败熔断阈值',p.threshold,1,20)}${num('cool','熔断冷却时间（秒）',p.cool,5,3600)}${submit()}</form>`)
}
function csv(){
 const quote=v=>'"'+String(v).replace(/^[=+\-@\t\r]/,"'$&").replace(/"/g,'""')+'"';
 const rows=state.logs.map(l=>[new Date(l.time).toISOString(),l.model,l.code,l.attempts.map(a=>a.name).join(' > '),l.ms,l.tokens??'',l.note||''].map(quote).join(','));
 copy(['时间,模型或任务,状态,通道,耗时ms,Token,备注',...rows].join('\r\n'))
}

async function legacyForm(f,d,id){
  if(f.id==='policy'){Object.assign(state.policy,{mode:d.mode,retries:+d.retries,threshold:+d.threshold,cool:+d.cool})}
  else if(f.id==='rule'){
   if(!d.model)return toast('请填写匹配模型');
   if(id==='')state.policy.rules.push(d);else state.policy.rules[+id]=d
  }else if(f.id==='preview'){
   const {list,mode}=rank(d.model,true);$('#result').innerHTML='<p>'+modes[mode]+' · '+list.length+' 条可用通道</p>'+list.map((c,i)=>`<div class="row line"><b>${i+1}. ${html(c.name)}</b>${tag(html(Object.prototype.hasOwnProperty.call(c.map,d.model)?c.map[d.model]:d.model))}</div>`).join('');return
  }else if(f.id==='key'){
   if(id)Object.assign(state.keys.find(x=>x.id===id),{name:d.name,rpm:+d.rpm});
   else{
    const raw='sk-gw-'+rnd();f.querySelector('button').disabled=true;
    const digest=await hash(raw);if(!f.isConnected)return;
    state.keys.push({id:rnd(),name:d.name,hash:digest,preview:raw.slice(0,9)+'…'+raw.slice(-4),enabled:true,count:0,rpm:+d.rpm});
    if(!save()){state.keys.pop();f.querySelector('button').disabled=false;return}
    render();secret=raw;openSheet('密钥已创建','<p>完整密钥仅显示这一次，请立即复制保存。</p><div class="code">'+raw+'</div>'+act('secret','复制密钥','primary wide','Copy'));return
   }
  }
  finish()

}

async function legacyAction(action,id,k){ switch(action){
  case 'policy':policyForm();break;
  case 'rule':ruleForm(id);break;
  case 'ruleDel':state.policy.rules.splice(+id,1);finish('规则已移除');break;
  case 'filter':filter=id;render();break;
  case 'csv':csv();break;
  case 'log':{const l=state.logs[+id];openSheet('请求详情',`<h3>${html(l.model)}</h3><p>${time(l.time)} · HTTP ${l.code} · ${l.ms} ms</p><p>${html(l.path)} ${modes[l.mode]||''} ${l.stream?' · SSE':''}</p>${l.action?'':`<p>总 Token　${l.tokens??'上游未返回'}</p>`}${l.attempts.map(a=>`<div class="row line"><div class="grow"><b>${html(a.name)}</b>${a.why?'<small>'+html(a.why)+'</small>':''}</div><small>${a.ms} ms</small>${tag(a.code,good(a.code)?'green':'red')}</div>`).join('')}<p>${html(l.note)}</p>`);break}
  case 'key':k.enabled=!k.enabled;finish();break;
  case 'create':keyForm();break;
  case 'keyEdit':keyForm(k);break;
  case 'keyDel':confirmAction('删除后，使用此密钥的客户端将失去访问权限。','removeKey:'+id);break;
  case 'removeKey':state.keys=state.keys.filter(x=>x.id!==id);finish('已删除');break;

}}
