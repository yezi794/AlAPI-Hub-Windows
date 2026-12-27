'use strict';
// Catalogue-only benefit descriptions. Never write promotional values to a wallet or routing state.
const benefitDate='2026.12.26';
const benefits=(()=>{
 const rows=Object.create(null);
 function add(id,type,summary,detail,link,origin='官方',second=''){
  const s=siteBy(id);
  if(!s||rows[id])throw Error('Unexpected benefit ID '+id);
  rows[id]={type,summary,detail,origin,link:link||s.source,second};
 }
 function community(id,type,summary,detail,link,second){
  add(id,type,summary,detail,link,'社区',second)
 }
 function unknown(id,detail,link){
  const s=siteBy(id);
  add(id,'unknown','注册赠额未核实',detail||'暂未查到可靠的注册赠额说明。领取前请查看注册页或控制台公告。',link||s.join,'待核实')
 }
 function daily(id,detail){
  community(id,'daily','可签到 · 注册赠额未核实',detail+' 签到奖励以当天的领取页面为准。')
 }
 add('9527','claim','新人进群领试用额度','新用户可从官方文档进入 QQ 群，按群内说明领取试用额度。文档未给出固定金额。','https://doc.9527.codes/');
 unknown('ling','未核实注册赠额。充值时的限时加赠需要另看充值页。');
 unknown('dui','暂未核实注册赠额。模型的分时折扣只影响调用价格。');
 unknown('to');
 unknown('wk','暂未核实注册赠额。请在官网的钱包或公告中确认新用户活动。');
 unknown('cy');
 unknown('inai');
 unknown('yd');
 unknown('hao','未查到适用于所有新用户的 Credits 赠送数额，请查看账号的额度记录。');
 add('88','signup','注册送测试额度 · 金额未公布','官方说明注册后会自动发放测试额度。具体金额和可用分组请在控制台确认。','https://88api.ai/cn-models/');
 add('top','claim','填邀请码并进群领 ¥2','新用户需要填写邀请码并加入官方群，才能领取 2 元试用额度。应用不会代填邀请码。','https://topapi.io/docs');
 unknown('link');
 unknown('try');
 add('aia','trial','支持在线试用 · 赠额未核实','官网提供在线试用入口，暂无可核实的 API 注册赠额。','https://www.aiaimark.com/');
 add('dragon','claim','进群绑定用户名领 0.5 额度','加入官方 QQ 群后，私聊群内机器人绑定登录用户名。官网未标明币种，请按站内试用额度理解。','https://www.dragon3api.com/');
 unknown('share','暂未核实国际站的注册赠额。其他域名的活动可能不适用于此站。');

 community('km','signup','注册送 20 硬币 · 每日可签','社区记录为注册赠 20 个站内硬币，之后签到奖励随机。硬币只能在站内使用。','https://www.xianrenbing.com/welfare/api456');
 community('cm','signup','注册赠余额 · 须兑换订阅','社区记录显示，需在钱包用赠送余额兑换订阅，才能使用多数分组。赠额未公布，另可每日签到。');
 daily('vs','可尝试使用 GitHub 或站内账号登录，在个人中心查看签到入口。');
 daily('huan','社区有每日签到记录，旧内测活动的注册金额未计入。');
 daily('fac','可在个人中心查看签到入口。部分模型可能有限流或分组限制。');
 daily('hk','可在个人中心领取签到额度，登录方式和账号等级要求以站点为准。');
 daily('jm','邮箱注册可能需要人机验证，每个账号每天可签到一次。');
 community('sz','claim','进群可领试用额度 · 可签到','社区记录显示，可通过官网公布的 QQ 群申请试用，每日签到另计。两项均未核实固定数额。');
 community('nl','signup','注册有试用额度 · 每日可签','社区记录显示需通过 Linux DO 登录，注册和签到的具体奖励均未公布。');
 community('qd','signup','注册送试用额度 · 每日可签','社区记录显示，注册可获免费调用额度，另可登录签到。两项金额均未核实。');
 daily('pm','社区资料列出 Linux DO 信任等级至少为 1，注册前请核对最新门槛。');
 daily('yc','社区资料列出 Linux DO 信任等级至少为 1，注册前请核对最新门槛。');
 community('xc','claim','注册后进群领 1,000 额度','社区记录提到需进群自取或使用兑换码，具体方式以站方公告为准。另有每日签到 300 站内额度的记录。','https://m.mozhenzhen.com/free-relays/83','https://numowl.com/xingchi-api-checkin/');
 daily('tool','公开适配记录中有签到入口，能否领取需登录后确认。');
 community('fuli','signup','注册送 50 额度 · 每日可签','站方在社区介绍中提到，新账号有 50 站内额度，可每日签到。注册可能需要邀请码。','https://githubhelp.com/YoannDev90/awesome-free-ai-api/issues/32');
 community('casa','signup','注册送 20 额度 · 日签再领 20','注册与签到分别发放站内额度。社区用户反馈，注册时可能需要邀请码或邮箱验证。','https://m.mozhenzhen.com/free-relays/87');

 add('or','free','免费模型每天最多 50 次','未充值的新账号可用以 :free 结尾的模型，通常上限为每分钟 20 次、每天 50 次。失败请求也可能占次数。','https://openrouter.ai/collections/free-models');
 add('mart','conflict','注册赠额规则有分歧','旧教程提到新账号可获 $1，当前模型页则写明没有免费额度。请先在控制台确认实际到账金额。','https://apimart.ai/model/music','官方','https://apimart.ai/blog/kling-v2-6-beginner-tutorial');
 add('chat','free','绑定 GitHub · 每周 5 万点','免费 Key 每周 50,000 点、每天最多请求 100 次。需注册并绑定 GitHub，仅限个人非商业、教育或非营利科研等允许的用途。','https://github.com/chatanywhere/GPT_API_free');
 add('302','claim','注册后绑手机领 $1','官方常见问题写明，注册用户绑定手机号后可获得 $1 试用额度。请在账号内确认是否符合条件。','https://help.302.ai/docs/chang-jian-wen-ti');
 add('aiml','off','免费套餐已暂停','官方文档显示免费套餐暂停，目前未核实有单独的注册赠额。','https://docs.aimlapi.com/faq/free-tier');
 add('feather','off','官方套餐不含免费试用','官方说明直连套餐不提供免费档或试用。通过其他平台使用的免费配额另计。','https://featherless.ai/platform/hugging-face-inference-api');
 add('yi','signup','注册送 $0.05 试用额度','当前文档列出新账号自带 $0.05 试用额度，无需充值即可试用。首充活动另计。','https://docs.apiyi.com/');
 unknown('dmx','暂未核实统一的注册金额，请查看钱包中的赠送记录和站内活动。');
 add('comet','signup','新用户可领 $1 试用额度','官方教程列出 $1 新用户试用额度。登录后请查看控制台是否需手动领取，以及当前可用模型。','https://www.cometapi.com/how-to-use-claude-sonnet-5-api/','官方','https://www.cometapi.com/quickstart/');
 add('crazy','conflict','注册赠额规则有分歧','中文指南写明不送注册或体验额度，英文指南则列出 $0.20。请以账号实际到账为准。','https://apidocs.crazyrouter.com/api-%E5%BF%AB%E9%80%9F%E5%BC%80%E5%A7%8B%E6%8C%87%E5%8D%97-7892814m0','官方','https://apidocs.crazyrouter.com/en/api-quick-start-guide-7892814m0');
 unknown('burn');
 add('mix','signup','新账号共送 10 次试用','所有免费模型共享这 10 次调用，用完后不会每日补发。单次充值至少 $1 后可按另行规定的每日配额使用。','https://aihubmix.com/models/free');
 add('jarvis','claim','Astra 新人前 3 天每天至少 $100','仅限 gpt-6.3-astra 和 gpt-6-astra 共用的日额度，当天有效。新账号普通余额从 0 开始，需在官网签到，连签可增加奖励。签到累积上限为 $1,500。','https://jarvisai.to/guide/','官方','https://jarvisai.to/perks/');
 community('openminds','daily','每日领额度 · 北京时间零点重置','公开记录显示每天可领一次。不同记录的金额不一致，登录后以当天领取页为准。注册可能需要邮箱及人机验证。','https://compute.sinanlab.com/s/openminds.one','https://jliushi.github.io/ai-relay/relay-openminds.html');
 return rows
})();
const benefitFor=s=>benefits[s.id]||{type:'unknown',origin:'待核实',summary:'注册赠额未核实',detail:'请查看官网最新活动。',link:s.join};
function isWelcome(s){return ['signup','claim'].includes(benefitFor(s).type)}
function benefitRank(s){
 const b=benefitFor(s);
 return (b.origin==='官方'?0:4)+(/\d/.test(b.summary)?0:2)+(b.type==='signup'?0:1)
}
