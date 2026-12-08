/* 邏輯層：純計算，不碰畫面。之後接後端時，這些規則可以原封不動搬到伺服器。 */
window.TripLogic = (function(){
  function pad2(n){ return (n<10?"0":"")+n; }
  function parseDate(s){ var p=s.split("-"); return new Date(+p[0],+p[1]-1,+p[2]); }
  function md(s){ var p=s.split("-"); return p[1]+"/"+p[2]; }
  /* 曼谷時間（UTC+7）。網址加 ?now=2026-12-27T14:05 可以模擬某個時間 */
  function bkkNow(){
    var q=/[?&]now=(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/.exec(location.search);
    if(q) return {y:+q[1],mo:+q[2]-1,d:+q[3],h:+(q[4]||9),mi:+(q[5]||0)};
    var n=new Date(Date.now()+7*3600000);
    return {y:n.getUTCFullYear(),mo:n.getUTCMonth(),d:n.getUTCDate(),h:n.getUTCHours(),mi:n.getUTCMinutes()};
  }
  function today0(){ var b=bkkNow(); return new Date(b.y,b.mo,b.d); }
  function toMin(s){ var p=s.split(":"); return (+p[0])*60+(+p[1]); }
  /* tz:8 的行程點是台灣時間，換成曼谷時間要減 60 分 */
  function itMin(it){ return toMin(it.t)-(it.tz===8?60:0); }
  function fmtDur(m){ return m>=60?Math.floor(m/60)+" 小時"+(m%60?" "+(m%60)+" 分":""):m+" 分"; }
  /* 現在在哪一天、哪一站 */
  function nowInfo(days){
    var b=bkkNow(), ds=b.y+"-"+pad2(b.mo+1)+"-"+pad2(b.d), di=-1;
    days.forEach(function(d,k){ if(d.date===ds) di=k; });
    if(di<0) return {b:b,di:-1};
    var nm=b.h*60+b.mi, its=days[di].items, cur=-1;
    its.forEach(function(it,k){ if(itMin(it)<=nm) cur=k; });
    return {b:b,di:di,nm:nm,cur:cur,next:cur+1<its.length?cur+1:-1};
  }
  /* 行程點分類：景點／美食／購物／交通／住宿 */
  function catOf(it){
    var p=it.p||"";
    if(/^前往|^Grab →|→ ?Grab|包車出發|JX\d|火車出發|巴士 →|巴士站|機場捷運|搭船前往|^抵達|^板橋|MuvMi/.test(p)) return "move";
    if(/寺|古蹟|穴|Shrine|宮|Palace|Railway Station|貓貓船|天王|鱷魚頭|Song Wat|MITR|市集/.test(p)) return "spot";
    if(/早餐|午餐|吃|麵|捲餅|蝦|咖啡|Cafe|Kafak|Jek Pia|甜點|Korea|Air Space|陶鍋|覓食/.test(p)) return "food";
    if(/Big C|TOFU|CentralWorld|Terminal 21|Scholl|Market Village|SuperRich|市場|Siam/.test(p)) return "shop";
    if(/入住|退房|行李|梳妝|梳洗|休息|重新出發|泳池玩耍|Z Wash|收拾/.test(p)) return "stay";
    return "spot";
  }
  /* 停留時間：只在景點、必去的站顯示，且至少 30 分鐘（有結束時間就用結束時間，否則用下一站開始時間） */
  function stayMin(day,k){
    var it=day.items[k], nx=day.items[k+1];
    if(it.move||catOf(it)==="move"||!(it.key||catOf(it)==="spot")) return 0;
    var end=it.e&&/^\d\d:\d\d$/.test(it.e)?toMin(it.e):(nx?itMin(nx):0);
    var m=end-itMin(it); return (m>=30&&m<=300)?m:0;
  }
  function fmtStay(m){ return m%60===0?(m/60)+"h":(m>=60?Math.floor(m/60)+"h"+(m%60)+"m":m+"m"); }
  /* 交通方式標籤 */
  function trTag(tr){
    tr=tr||""; if(!tr||tr==="—") return null;
    if(/下船就到|過馬路/.test(tr)) return ["walk","🚶"];
    if(/快船|搭船|碼頭/.test(tr)) return ["boat","🚤"];
    if(/飛行|返台/.test(tr)) return ["fly","✈️"];
    if(/火車/.test(tr)) return ["rail","🚆"];
    if(/巴士/.test(tr)) return ["bus","🚌"];
    if(/BTS|MRT|直達車/.test(tr)) return ["metro","🚇"];
    if(/車程|包車|放車上/.test(tr)) return ["van","🚐"];
    if(/Grab|計程車|嘟嘟車|MuvMi/.test(tr)) return ["car","🚕"];
    if(/步行/.test(tr)) return ["walk","🚶"];
    if(/停留/.test(tr)) return ["stay","⏳"];
    return null;
  }
  var SHOPRE=/^Big C：|^TOFU|^CentralWorld：|^Terminal 21|Scholl Shoes|^Market Village|^Siam：/;
  function isShopStop(it){ return SHOPRE.test(it.p||""); }
  /* 當天門票：清單與每人合計 */
  function fees(day){
    var list=day.items.filter(function(it){ return it.fee; });
    return {list:list,total:list.reduce(function(a,it){ return a+it.fee; },0)};
  }
  return {pad2:pad2,parseDate:parseDate,md:md,bkkNow:bkkNow,today0:today0,toMin:toMin,itMin:itMin,fmtDur:fmtDur,
          nowInfo:nowInfo,stayMin:stayMin,fmtStay:fmtStay,catOf:catOf,trTag:trTag,isShopStop:isShopStop,fees:fees};
})();
