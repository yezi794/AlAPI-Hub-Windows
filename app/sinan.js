'use strict';
// Public directory only. Credentials, local queries and the account list never enter this request.
const sinanOrigin='https://compute.sinanlab.com';
const sinanState={items:[],loading:false,failed:false,limit:20};
function sinanHost(h){
 if(typeof h!=='string'||h.length>253)return '';
 h=h.toLowerCase();
 if(!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(h)||/\.(?:local|localdomain|localhost|home|internal|invalid|test|example|arpa|lan|onion)$/.test(h))return '';
 return h
}
function sinanParse(data){
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('目录格式不符');
 const out=new Map(),local=new Map();
 for(const s of catalog)local.set(host(s.web),s);
 for(const [name,row] of Object.entries(data)){
  const domain=sinanHost(name);
  if(!domain||out.has(domain)||domain==='compute.sinanlab.com')continue;
  const raw=typeof row==='string'?row:row?.url;
  if(typeof raw!=='string')continue;
  // Only allow same-domain HTTPS homepages. Discard all redirects, query parameters and referral codes.
  let home='';
  try{
   const u=new URL(raw);
   if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&sinanHost(u.hostname)&&
      (u.hostname===domain||u.hostname.endsWith('.'+domain)))home=u.origin
  }catch{}
  const site=local.get(domain.replace(/^www\./,''))||(home&&local.get(host(home)))||null;
  out.set(domain,{domain,home:site?.web||home,site});
  if(out.size>=12000)break
 }
 if(!out.size)throw Error('暂无站点');
 return [...out.values()].sort((a,b)=>Number(!!b.site)-Number(!!a.site)||a.domain.localeCompare(b.domain))
}
function sinanSheet(){
 const block=act('sinanWeb','打开司南网站'+icons.ArrowUpRight,'link');
 openSheet('司南查站','<div class="row"><small>数据来自司南实验室</small>'+block+'</div>'+
 '<p class="sinanIntro">按域名搜索，点「测评」看价格、可用率和延迟。目录不接收密钥，收录不代表推荐。</p>'+
 search('sinanQuery','','搜索域名或内置站名')+'<div id="sinanStatus" class="row" aria-live="polite"></div><div id="sinanList"></div><small>数据来源 · compute.sinanlab.com</small>','sinan');
 sinanState.limit=20;
 $('#sinanQuery').addEventListener('input',()=>{sinanState.limit=20;sinanRender()});
 sinanRender();
 if(!sinanState.items.length&&!sinanState.loading)sinanLoad()
}
async function sinanLoad(){
 const st=sinanState;
 if(st.loading)return;
 st.loading=true;st.failed=false;sinanRender();
 try{
  const r=await request({url:sinanOrigin+'/v1',timeout:12},'/go_links.json',null,false,null,{public:true});
  if(r.code!==200||r.text.length>4e6)throw Error('暂时无法加载');
  st.items=sinanParse(JSON.parse(r.text));st.limit=20
 }catch{st.failed=true}
 finally{st.loading=false;sinanRender()}
}
function sinanShowMore(){sinanState.limit+=20;sinanRender()}
function sinanRows(){
 return sinanState.items.length?sinanState.items:catalog.map(site=>({domain:host(site.web),home:site.web,site}))
}
function sinanRender(){
 if(sheetName!=='sinan'||!$('#sinanList'))return;
 const st=sinanState,q=$('#sinanQuery').value.trim().toLowerCase().replace(/^https?:\/\//,'').split(/[/?#]/)[0];
 const rows=sinanRows(),result=[];
 for(const [i,item] of rows.entries()){
  if(!q||[item.domain,item.home,item.site?.name].join(' ').toLowerCase().includes(q))result.push([i,item])
 }
 const amount=result.length+' / '+rows.length;
 const message=st.loading?'正在读取公开目录…':st.failed?(st.items.length?'更新失败，显示上次结果':'联网失败，显示内置站点')+' · '+amount:'目录匹配 '+amount;
 $('#sinanStatus').innerHTML='<small>'+html(message)+'</small>'+(st.loading?'':act('sinanReload','刷新','link','RefreshCw'));
 $('#sinanList').innerHTML=result.slice(0,st.limit).map(([i,r])=>
  '<div class="sinanRow"><div class="row"><b class="grow">'+html(r.domain)+'</b>'+act('sinanInfo:'+i,'测评'+icons.ArrowUpRight,'link')+'</div>'+
  '<div class="row"><small class="grow">'+(r.site?'内置 · '+html(r.site.name):'外部站点')+'</small>'+
  (r.home?act('sinanGo:'+i,'官网','bare'):'')+act('sinanAdd:'+i,r.site?'接入':'手动接入','tint')+'</div></div>'
 ).join('')+(!result.length?'<p>没有匹配的域名，可打开司南网站继续查找。</p>':'')+
 (result.length>st.limit?act('sinanMore','再看 20 家','wide soft','ChevronDown'):'')
}
function sinanAction(action,id){
 const r=sinanRows()[Number(id)];if(!r)return;
 if(action==='sinanInfo')return openExternal(sinanOrigin+'/s/'+r.domain);
 if(action==='sinanGo')return r.home&&openExternal(r.home);
 if(r.site)return connect(r.site);
 // An external site's marketing domain does not establish its API host.
 connect();
 $('#connect').insertAdjacentHTML('beforebegin','<div class="notice">司南目录 · <b>'+html(r.domain)+'</b><br>请从该站控制台复制实际 API 地址和它签发的专属密钥。'+(r.home?act('sinanGo:'+id,'前往官网'+icons.ArrowUpRight,'link'):'')+'</div>')
}
