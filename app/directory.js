'use strict';
// Public directory, 2026-12-26. No user credentials, tracking parameters or referral links.
const ratingsURL='aizhongzhuanzhan.github.io/',hive='www.aihivetools.com/deal/relay-',multi='github.com/connoryang331/magpie-auto-checkin',freeList='github.com/kirito8/free-newapi',monitorURL='try.moe/relay/monitor';
const catalog=[];
function entry(id,name,web,api,kind,group,note,source,join='',extra={}){
 const base=api||web,baseURL='https://'+base+(base.endsWith('/v1')?'':'/v1');
 catalog.push({id,name,web:'https://'+web,base:baseURL,kind,group,note,source:'https://'+source,join:'https://'+web+join,...extra})
}
function rated(id,name,web,base,kind,score,count,ref,note,join='',extra={}){
 entry(id,name,web,base,kind,'rated',note,ratingsURL+(ref===1?'':'page/'+ref+'/'),join,{score,count,...extra})
}
rated('9527','9527code','9527.codes','','new',4.9,61,1,'官网文档提供多条线路，这里使用默认 OpenAI 主线路。');
rated('ling','灵算','www.lingsuan.si','api.lingsuan.si','auto',4.2,18,1,'官网和调用域名不同，已预填官方兼容地址。');
rated('dui','DuiAPI','duiapi.com','','auto',4.6,14,4,'使用 OpenAI 兼容入口，模型以当前分组返回为准。');
rated('to','ToTokens','totokens.cc','drc.totokens.cc','sub',4.3,11,1,'预填公开调用线路，若控制台分配了专属线路，请使用控制台地址。','/register');
rated('wk','悟空 API','wukong.support','','new',4.2,9,2,'New API 站点，可在账户授权后读取站点日统计。');
rated('cy','词易','chiyicn.com','','auto',4.4,7,1,'聚合对话和多模态模型，使用公开兼容地址。');
rated('inai','银河算力实验室','inai.top','api.inai.top','auto',5,5,4,'InAI 的模型服务入口。使用公开 API 线路。');
rated('yd','云渡','yundu.lol','gd.yundu.lol','sub',5,4,1,'使用官方文档列出的线路。可在接入前更改地址。','/register');
rated('hao','hao.ai','hao.ai','api.hao.ai','hao',5,3,1,'支持用模型 Key 读取账户余额和累计消耗。');
rated('88','88API','88api.ai','api.88api.net','new',5,3,1,'官网在 .ai 域名，API 使用官方文档公布的 .net 线路。','/sign-up');
rated('top','Top-API','topapi.io','','auto',5,3,1,'使用同域 OpenAI 兼容入口。若官网提供分组地址，请以该地址为准。');
rated('link','Token Link','token-link.net','','auto',5,3,1,'预填同域兼容路径，实际调用线路以该站控制台显示为准。');
rated('try','TryAPI','api.tryaigc.cn','','auto',5,2,2,'公开调用记录使用该 OpenAI 兼容地址。评价样本较少。');
rated('aia','Aiaimark','www.aiaimark.com','ai.aiaimark.com','auto',5,2,1,'使用公开接口地址。评价样本有限，建议先用小额 Key 测试。');
rated('dragon','DragonAPI','newapi.dragon3api.com','','new',5,2,2,'New API 站点，账户统计需站点授权。');
rated('share','ShareLLM','sharellm.net','','auto',5,2,3,'站点模型和额度以账号权限为准。');
const uptime={'9527':99.5,ling:100,dui:null,to:98.4,wk:99.7,cy:99,inai:100,yd:100,hao:100,'88':96.6,top:95,link:90.8,try:96.9,aia:98.5,dragon:98.6,share:92.3};
for(const s of catalog)s.uptime=uptime[s.id];
catalog.sort((a,b)=>Number(b.uptime!=null)-Number(a.uptime!=null)||b.count-a.count||b.uptime-a.uptime);
function sign(id,name,web,src,join='',kind='new',extra={}){
 entry(id,name,web,'',kind,'sign','有公开签到记录。接入后复查站点开关和账户权限，可能需要登录或人机验证。',src.includes('/')?src:hive+src,join,extra)
}
sign('km','可萌云接口','api456.me','kemeng-daily-checkin','/sign-up');
sign('cm','CM-API','api.chengmo.cc.cd','cm-api-daily-checkin','/sign-up');
sign('vs','维云 VSLLM','vsllm.cc','vsllm-daily-checkin','/register');
sign('huan','Huan API','ai.huan666.de','huan-api-daily-checkin','/sign-up');
sign('fac','Factory.pub','factory.pub','factory-pub-daily-checkin','/sign-up');
sign('hk','hkai','share.hkai25.top','hkai-daily-checkin','/sign-up');
sign('jm','聚梦 API','api.jumengai.net','jumengai-daily-checkin');
sign('sz','算舟云','suanzhou.top','suanzhou-daily-checkin');
sign('nl','南梁 API','api.llm.pm','llm-pm-daily-checkin');
sign('qd','钱多多 API','aigcbest.top','aigcbest-signup-free-quota-checkin','','new',{join:'https://api2.aigcbest.top/',admin:'https://api2.aigcbest.top'});
sign('pm','Pomelo','api.67.si',freeList,'/sign-up');
sign('yc','月城公益站','52ccl.net',freeList,'/sign-up');
sign('xc','星驰 API','xingchiapi.com',multi,'','sub',{signType:'star'});
sign('tool','ToolCode','toolcode.top',multi,'/register','sub',{signType:'tool'});
sign('fuli','AI 福利站','apifuli.com',multi,'','sub',{signType:'fuli'});
sign('casa','大肥鱼','apikey.casa',multi,'','sub',{signType:'casa'});
function platform(id,name,web,api,kind,note,src=monitorURL,join=''){
 entry(id,name,web,api,kind,'platform',note,src,join)
}
platform('or','OpenRouter','openrouter.ai','openrouter.ai/api/v1','router','读取账户点数和当前 Key 今日消耗。组织账户可能需要更高的查询权限。','openrouter.ai/docs/api/api-reference/api-keys/get-current-key','/keys');
platform('mart','APIMart','apimart.ai','api.apimart.ai','mart','读取账户余额和日消耗。没有账户权限时优先读取密钥额度。','docs.apimart.ai/en/api-reference/account/usage');
platform('chat','ChatAnywhere','chatanywhere.tech','api.chatanywhere.tech','chat','余额按站点的 CA 币展示。免费 Key 的规则与付费账户不同。','docs.chatanywhere.tech/api-538258731');
platform('302','302.AI','302.ai','api.302.ai','302','需在站点为该 API Key 打开查询余额权限。','doc.302.ai/262796252e0');
platform('aiml','AI/ML API','aimlapi.com','api.aimlapi.com','aiml','通过账单接口查询账户余额。','docs.aimlapi.com/api-references/service-endpoints/account-balance');
platform('feather','Featherless','featherless.ai','api.featherless.ai','feather','余额接口需具备组织计费权限，订阅和预付费规则不同。','featherless.ai/docs/api-reference-credits');
platform('yi','API易','api.apiyi.com','','yi','余额需个人访问令牌。可在个人中心创建仅用于查询的令牌。','docs.apiyi.com/api-capabilities/balance-query');
platform('dmx','DMXAPI','www.dmxapi.cn','','dmx','账户余额需系统访问令牌和用户 ID，按官方人民币比例显示。','doc.dmxapi.cn/yuer.html');
platform('comet','CometAPI','www.cometapi.com','api.cometapi.com','comet','余额需要有 usage:read 权限的个人访问令牌。','apidoc.cometapi.com/pricing/balance-query');
platform('crazy','Crazyrouter','crazyrouter.com','api.crazyrouter.com','auto','使用官网公开的 API 线路，实际支持情况以 Key 测试为准。');
platform('burn','BurnCloud','www.burncloud.com','ai.burncloud.com','new','官方接入指南列出的 New API 调用地址。');
platform('mix','AIHubMix','aihubmix.com','','auto','兼容 OpenAI 协议。余额权限以账户控制台为准。','docs.aihubmix.com/cn/console/api-keys');
entry('jarvis','贾维斯 JarvisAI','jarvisai.to','','sub','sign','仅供本人编程使用。先到官网签到，再创建 Codex（GPT）分组的密钥。请选择 Responses 协议。','jarvisai.to/guide/','/keys',{signType:'jarvis',claimURL:'https://jarvisai.to/perks/',rules:'https://jarvisai.to/legal/data',manualClaim:true});
entry('openminds','OpenMinds 公益站','openminds.one','','sub','sign','登录并打开 API 密钥页，按站点提示创建 Codex 密钥。请核对控制台中的接口地址，优先使用 Responses 协议。','openminds.one/guide/','/login?redirect=/keys',{signType:'openminds',claimURL:'https://openminds.one/custom/claim'});
const siteBy=id=>catalog.find(s=>s.id===id);
const byURL=base=>catalog.find(s=>s.base===base);
function cleanURL(s){
 let raw=String(s||'').trim().replace(/\/+$/,'');
 if(!raw||/[\s\\]/.test(raw))throw Error('请填写有效的 HTTPS 地址');
 if(!raw.includes('://'))raw='https://'+raw;
 let u;try{u=new URL(raw)}catch{throw Error('地址格式不正确')}
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||!u.hostname.includes('.')||/^(?:127\.|0\.|169\.254\.)/.test(u.hostname))throw Error('请使用不含密钥或参数的 HTTPS 地址');
 let path=u.pathname.replace(/\/+$/,'').replace(/\/(chat\/completions|models|responses)$/i,'');
 return u.origin+path+(/\/v1$/i.test(path)?'':'/v1')
}
function profile(c){const base=cleanURL(c.url);return byURL(base)||{kind:'auto',web:new URL(base).origin,base}}
function accountOrigin(c){const s=profile(c);return s.admin||new URL(s.base).origin}
function apiSecret(s){
 const v=s.trim().replace(/^Bearer\s+/i,'');
 if(!v||/[\s\x00-\x1f\x7f]/.test(v)||v.length>4096||v.includes('://'))throw Error('请检查密钥，只粘贴密钥本身');
 return v
}
function openExternal(url){
 if(!/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/|$)/i.test(url))return toast('请核对官网地址');
 if(native){if(!native.browse(url)){native.clip(url);toast('浏览器未启动，已复制网址')}}
 else window.open(url,'_blank','noopener,noreferrer')
}
