/* 畫面層：把資料畫成頁面、處理點擊與翻頁。資料與規則分別來自 TripAPI、TripLogic。 */
function startApp(D){
  var TL=TripLogic;   /* 注意：L 是 Leaflet 地圖函式庫的名字，不能拿來用 */
  "use strict";
  var MAP = "https://www.google.com/maps/search/?api=1&query=";
  var MAPQ=D.places.mapQuery;
  function mapUrl(q){ return MAP + encodeURIComponent(MAPQ[q]||q); }
  function gsearch(q){ return "https://www.google.com/search?q=" + encodeURIComponent(q); }
  function esc(s){ return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];}); }

  var CITY = D.trip.city;

  var HOTELS = D.trip.hotels;

  var BOOK = D.trip.bookings;
  var TAGTXT = {todo:"待訂",chk:"待確認",okay:"已訂"};

  var DAYS = D.trip.days;

  /* ---------- helpers ---------- */
  var parseDate=TL.parseDate;
  var bkkNow=TL.bkkNow;
  var today0=TL.today0;
  var RM=!!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var md=TL.md;
  var store=TripAPI.store;

  var OOTD=D.trip.dresscode;
  /* weather icons */
  var ICON={
    sun:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="9" fill="var(--saffron)"/><g stroke="var(--saffron)" stroke-width="3" stroke-linecap="round"><path d="M24 5v6M24 37v6M5 24h6M37 24h6M10.6 10.6l4.2 4.2M33.2 33.2l4.2 4.2M10.6 37.4l4.2-4.2M33.2 14.8l4.2-4.2"/></g></svg>',
    cloud:'<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="18" cy="17" r="7" fill="var(--saffron)"/><path d="M14 36h20a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 1 13z" fill="var(--muted)" opacity=".85"/></svg>',
    rain:'<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M13 30h21a8 8 0 0 0 0-16 11 11 0 0 0-21 3 6.5 6.5 0 0 0 0 13z" fill="var(--muted)" opacity=".85"/><g stroke="var(--rain)" stroke-width="3" stroke-linecap="round"><path d="M17 35l-2 6M25 35l-2 6M33 35l-2 6"/></g></svg>'
  };
  function codeInfo(c,p){
    if(c==null){ return p>=40?["rain","可能有陣雨"]:p>=20?["cloud","晴時多雲"]:["sun","晴朗乾燥"]; }
    if(c===0) return ["sun","晴"];
    if(c<=3) return ["cloud","晴時多雲"];
    if(c<=48) return ["cloud","霧／陰"];
    if(c<=67||(c>=80&&c<=82)) return ["rain","陣雨"];
    if(c>=95) return ["rain","雷雨"];
    return ["cloud","多雲"];
  }
  function wxHTML(d,data){
    var c=CITY[d.city], live=!!data;
    var hi=live?Math.round(data.hi):c.hi, lo=live?Math.round(data.lo):c.lo, p=live?data.p:c.rain;
    var ci=codeInfo(live?data.code:null,p);
    var rainTxt = p==null? "—" : p+"%";
    var src = live ? "Open-Meteo 即時預報・"+c.name
                   : "12 月下旬氣候平均・"+c.name+"（行前 16 天內自動換成預報）";
    return '<div class="dl">'+ICON[ci[0]]+'天氣</div><div class="dv">'+hi+'°<span> / '+lo+'°</span></div>'+
      '<div class="dd">'+ci[1]+'・降雨 <b>'+rainTxt+'</b>'+(p!=null&&p>=40?'，記得帶傘':'')+'</div>'+
      '<div class="ds">'+(live?'即時預報':'氣候平均')+'・<a target="_blank" rel="noopener" href="'+gsearch(c.q+" "+md(d.date))+'">最新天氣 ↗</a></div>';
  }


  var t0=today0();

  /* 每個行程點的拍照提示（依地點名稱對應） */
  var PHOTO=D.places.photoTips;
  /* 行程點對應的景點故事 */
  var SPOTQ=D.places.spotOf;

  /* ---------- day pages ---------- */
  /* ---------- 今日路線 ---------- */
  var RNAME=D.places.routeName, ENAME=D.places.englishName||{};
  /* Google 地圖路線用的地點名稱；null 代表 Google 找不到，路線跳過這一站 */
  /* 路線用：有座標就用座標（Google 一定找得到）；沒有就用唯一店名；null＝不放進路線 */
  var RQ=D.places.routeQuery;
  function shortName(p){ return (p.split(/[：:]/)[0].replace(/（[^）]*）/g,"").trim())||p; }
  function modeOf(tr){
    tr=tr||"";
    if(/快船|搭船/.test(tr)) return "搭船";
    if(/火車/.test(tr)) return "火車";
    if(/巴士/.test(tr)) return "巴士";
    if(/BTS/.test(tr)) return "BTS";
    if(/MRT/.test(tr)) return "MRT";
    if(/車程|包車/.test(tr)) return "包車";
    if(/Grab|計程車|嘟嘟車|MuvMi/.test(tr)) return "Grab／車";
    if(/步行|過馬路|下船就到/.test(tr)) return "步行";
    return "";
  }

  /* 地圖示意用的經緯度；第三個值 1 = 位置約略 */
  var LL=D.places.latlng;
  function numTxt(a){ a=a.slice().sort(function(x,y){return x-y;}); var o=[],i=0;
    while(i<a.length){ var j=i; while(j+1<a.length&&a[j+1]===a[j]+1) j++; o.push(j-i>=2?a[i]+"–"+a[j]:(j>i?a[i]+"・"+a[j]:""+a[i])); i=j+1; }
    return o.join("・"); }
  function mapSVG(stops){
    var pts=[],seq=[];
    stops.forEach(function(s,k){
      var ll=LL[s.q]; if(!ll) return;
      var kx0=111.32*Math.cos(ll[0]*Math.PI/180), hit=-1;
      pts.forEach(function(p,i){ var dx=(p.lng-ll[1])*kx0, dy=(p.lat-ll[0])*110.57; if(hit<0&&Math.sqrt(dx*dx+dy*dy)<0.2) hit=i; });
      if(hit<0){ hit=pts.length; var ic=iconOf(s); pts.push({lat:ll[0],lng:ll[1],nums:[],names:[],ap:!!ll[2],times:[],ic:ic[1],cat:ic[2]}); }
      var p=pts[hit]; p.nums.push(k+1); if(p.names.indexOf(s.name)<0) p.names.push(s.name); if(s.t&&p.times.indexOf(s.t)<0) p.times.push(s.t); seq.push({i:hit,mode:s.mode||""});
    });
    if(pts.length<2) return "";
    var res=drawMap(pts,seq,stops.length,true), out=res.svg;
    res.groups.forEach(function(g,gi){
      var sub=g.map(function(i){return pts[i];}), map={}; g.forEach(function(i,j){map[i]=j;});
      var sseq=seq.filter(function(q){return q.i in map;}).map(function(q){return {i:map[q.i],mode:q.mode};});
      var allN=[]; sub.forEach(function(p){allN=allN.concat(p.nums);});
      out+='<div class="mzoom">放大圖'+(res.groups.length>1?" "+"ABCDEF"[gi]:"")+'｜第 '+numTxt(allN)+' 站</div>'+drawMap(sub,sseq,stops.length,false).svg;
    });
    var miss=[]; stops.forEach(function(st){ if(!LL[st.q]&&miss.indexOf(st.name)<0) miss.push(st.name); });
    var real={p:pts.map(function(p){ return [p.lat,p.lng,numTxt(p.nums),p.names.join("／"),p.nums.indexOf(1)>=0?1:(p.nums.indexOf(stops.length)>=0?2:0),p.ap?1:0,p.nums.join(","),p.ic,(p.times.length?p.times.join("・")+"｜":"")+p.cat]; }),
      z:res.groups.map(function(g){ var n=[]; g.forEach(function(i){ n=n.concat(pts[i].nums); }); return [g,numTxt(n)]; }),
      s:seq.map(function(q){ return [q.i,/船/.test(q.mode)?"boat":(/火車|巴士/.test(q.mode)?"rail":(/步行/.test(q.mode)&&!/車|Grab/.test(q.mode)?"walk":"car")),q.mode.replace(/約/g,"").replace(/／車/g,"").slice(0,10).replace(/[／＋]$/,"")]; })};
    return '<div class="rmapw" data-real="'+esc(JSON.stringify(real))+'"><div class="lmap"><div class="lload">真實地圖載入中…</div></div><div class="vnote">這是手冊內建的簡化地圖（海岸線、河流、主要公路、城市），城市裡的小路不會顯示；GitHub 網頁版會自動換成完整街道地圖。</div><div class="lzb"></div>'+
      '<div class="schem"><div class="mzoom fb">這裡無法載入真實地圖底圖（Claude 預覽會擋外部地圖圖片），先顯示方位示意圖；放到 GitHub 網頁上就會是真實地圖。</div>'+out+'</div>'+
      '<div class="mleg"><span><i class="lg car"></i>車</span><span><i class="lg walk"></i>步行</span><span><i class="lg rail"></i>火車／巴士</span><span><i class="lg boat"></i>船</span><span><i class="lg ap"></i>虛線圈＝位置約略</span>'+
      (miss.length?'<span>未標在圖上：'+esc(miss.join("、"))+'</span>':'')+'</div></div>';
  }
  function drawMap(pts0,seq0,total,allowZoom){
    var lat0=pts0.reduce(function(a,p){return a+p.lat;},0)/pts0.length, kx=111.32*Math.cos(lat0*Math.PI/180), ky=110.57;
    var P=pts0.map(function(p){return {kx:p.lng*kx,ky:-p.lat*ky,src:[p]};});
    function proj(list){
      var xs=list.map(function(p){return p.kx;}), ys=list.map(function(p){return p.ky;});
      var minx=Math.min.apply(0,xs),maxx=Math.max.apply(0,xs),miny=Math.min.apply(0,ys),maxy=Math.max.apply(0,ys);
      var dx=Math.max(maxx-minx,0.5), dy=Math.max(maxy-miny,0.35), W=640, pad=62, s=(W-2*pad)/dx, H=dy*s+2*pad;
      if(H>440){ s=(440-2*pad)/dy; H=440; } if(H<230) H=230;
      var ox=(W-(maxx-minx)*s)/2, oy=(H-(maxy-miny)*s)/2;
      list.forEach(function(p){ p.x=ox+(p.kx-minx)*s; p.y=oy+(p.ky-miny)*s; });
      return {W:W,H:H,s:s};
    }
    var G=proj(P), W=G.W, H=G.H, s=G.s;
    /* 太近（畫面上 30px 內）的點合併成一顆；總覽圖上合併的區域另外畫放大圖 */
    var owner=P.map(function(_,i){return i;});
    function root(i){ while(owner[i]!==i) i=owner[i]; return i; }
    for(var a=0;a<P.length;a++) for(var b=a+1;b<P.length;b++){
      var dx=P[a].x-P[b].x, dy=P[a].y-P[b].y; if(Math.sqrt(dx*dx+dy*dy)<34) owner[root(b)]=root(a); }
    var gmap={}, nodes=[], groups=[];
    P.forEach(function(p,i){ var r=root(i); if(gmap[r]==null){ gmap[r]=nodes.length; nodes.push({members:[]}); } nodes[gmap[r]].members.push(i); });
    nodes.forEach(function(n){
      var m=n.members.map(function(i){return P[i];});
      n.x=m.reduce(function(a,p){return a+p.x;},0)/m.length; n.y=m.reduce(function(a,p){return a+p.y;},0)/m.length;
      n.nums=[]; n.names=[]; n.ap=false;
      n.members.forEach(function(i){ var p=pts0[i]; n.nums=n.nums.concat(p.nums); n.names=n.names.concat(p.names); if(p.ap) n.ap=true; });
      n.zoom=allowZoom&&n.members.length>1;
      if(n.zoom) groups.push(n.members);
      n.label=n.zoom?(n.names.length<=2?n.names.join("／"):n.names[0]+" 等 "+n.names.length+" 站")+"（看放大圖）":n.names.join("／");
      n.t=numTxt(n.nums); n.w=n.t.length>2?14+n.t.length*7.6:26;
    });
    var ni=P.map(function(_,i){return gmap[root(i)];});
    var o=['<rect x="0" y="0" width="'+W+'" height="'+H.toFixed(0)+'" rx="14" class="mbg"/>'];
    for(var g=1;g<8;g++) o.push('<line x1="'+(g*W/8)+'" y1="0" x2="'+(g*W/8)+'" y2="'+H.toFixed(0)+'" class="mgrid"/>');
    for(var g2=1;g2*80<H;g2++) o.push('<line x1="0" y1="'+(g2*80)+'" x2="'+W+'" y2="'+(g2*80)+'" class="mgrid"/>');
    var drawn={};
    for(var k=1;k<seq0.length;k++){
      var A=nodes[ni[seq0[k-1].i]], B=nodes[ni[seq0[k].i]]; if(A===B) continue;
      var vx=B.x-A.x, vy=B.y-A.y, L=Math.sqrt(vx*vx+vy*vy); if(L<4) continue;
      var key=nodes.indexOf(A)+">"+nodes.indexOf(B), rep=drawn[key]=(drawn[key]||0)+1;
      var ux=vx/L, uy=vy/L, ra=Math.min(A.w/2+5,L/3), rb=Math.min(B.w/2+8,L/3);
      var x1=A.x+ux*ra, y1=A.y+uy*ra, x2=B.x-ux*rb, y2=B.y-uy*rb;
      var bend=Math.min(L*0.12,26)*(1+0.6*(rep-1)), cx=(x1+x2)/2-uy*bend, cy=(y1+y2)/2+ux*bend;
      var m=seq0[k].mode, cls=/船/.test(m)?"boat":(/火車|巴士/.test(m)?"rail":(/步行/.test(m)&&!/車|Grab/.test(m)?"walk":"car"));
      o.push('<path d="M'+x1.toFixed(1)+' '+y1.toFixed(1)+' Q'+cx.toFixed(1)+' '+cy.toFixed(1)+' '+x2.toFixed(1)+' '+y2.toFixed(1)+'" class="mline '+cls+'" marker-end="url(#mh)"/>');
    }
    var boxes=nodes.map(function(n){ return [n.x-n.w/2-2,n.y-15,n.x+n.w/2+2,n.y+15]; }), labels=[];
    function hit(r){ if(r[0]<6||r[2]>W-6||r[1]<6||r[3]>H-30) return true;
      return boxes.some(function(q){ return !(r[2]<q[0]||r[0]>q[2]||r[3]<q[1]||r[1]>q[3]); }); }
    nodes.forEach(function(n){
      var t=n.label, tw=0; for(var c=0;c<t.length;c++) tw+=t.charCodeAt(c)>255?13.5:7.6;
      var hw=n.w/2, cand=[[hw+6,0],[-hw-6-tw,0],[-tw/2,-26],[-tw/2,26],[hw+2,-22],[hw+2,22],[-hw-2-tw,-22],[-hw-2-tw,22],[-tw/2,-48],[-tw/2,48]];
      for(var c2=0;c2<cand.length;c2++){
        var lx=n.x+cand[c2][0], ly=n.y+cand[c2][1], r=[lx-3,ly-10,lx+tw+3,ly+10];
        if(!hit(r)){ boxes.push(r); labels.push('<rect x="'+r[0].toFixed(1)+'" y="'+r[1].toFixed(1)+'" width="'+(r[2]-r[0]).toFixed(1)+'" height="20" rx="6" class="mlb"/><text x="'+lx.toFixed(1)+'" y="'+(ly+4.5).toFixed(1)+'" class="mlt">'+esc(t)+'</text>'); return; }
      }
    });
    o.push(labels.join(""));
    nodes.forEach(function(n){
      var first=n.nums.indexOf(1)>=0, last=n.nums.indexOf(total)>=0;
      var cls="mpin"+(first?" first":"")+(last&&!first?" last":"")+(n.ap?" ap":"")+(n.zoom?" zm":"");
      o.push('<g class="'+cls+'"><rect x="'+(n.x-n.w/2).toFixed(1)+'" y="'+(n.y-13).toFixed(1)+'" width="'+n.w.toFixed(1)+'" height="26" rx="13"/><text x="'+n.x.toFixed(1)+'" y="'+(n.y+4.5).toFixed(1)+'">'+n.t+'</text></g>');
    });
    var nice=[0.1,0.2,0.5,1,2,5,10,20,50,100], km=nice[0]; nice.forEach(function(v){ if(v*s<=150) km=v; });
    var bl=km*s, by=H-14;
    o.push('<line x1="16" y1="'+by.toFixed(0)+'" x2="'+(16+bl).toFixed(1)+'" y2="'+by.toFixed(0)+'" class="mscale"/><text x="'+(20+bl).toFixed(1)+'" y="'+(by+4).toFixed(0)+'" class="msc">'+(km<1?Math.round(km*1000)+" 公尺":km+" 公里")+'</text>');
    o.push('<g class="mnorth"><path d="M'+(W-24)+' 14 l7 18 l-7 -5 l-7 5 z"/><text x="'+(W-24)+'" y="46">N</text></g>');
    return {groups:groups, svg:'<svg class="rmap" viewBox="0 0 '+W+' '+H.toFixed(0)+'" role="img" aria-label="路線地圖示意，數字是順序">'+
      '<defs><marker id="mh" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M1 1L9 5L1 9z" class="mhd"/></marker></defs>'+o.join("")+'</svg>'};
  }

  var REAL_COL={car:"#B07A45",walk:"#B07A45",rail:"#8A6BBE",boat:"#3C9BB5"}, REAL_DASH={car:null,walk:"2 8",rail:"14 8",boat:"9 7"};

  var NEBASE=D.basemap.naturalEarth;
  function addVectorBase(map){
    if(!map.getPane("nebase")){ map.createPane("nebase").style.zIndex=250; map.createPane("nelab").style.zIndex=350; }
    var R=L.canvas({pane:"nebase"});
    function lyr(list,st){ return L.geoJSON({type:"FeatureCollection",features:list.map(function(f){return {type:"Feature",geometry:f.g,properties:f.p||{}};})},
      {pane:"nebase",renderer:R,interactive:false,style:st}).addTo(map); }
    lyr(NEBASE.land,{stroke:true,color:"#B9D3DE",weight:1,fillColor:"#F4F1E8",fillOpacity:1});
    lyr(NEBASE.urban,{stroke:false,fillColor:"#E8DCC8",fillOpacity:1});
    lyr(NEBASE.river,{color:"#8FC3DD",weight:5,opacity:1});
    lyr(NEBASE.rail,{color:"#9A9A9A",weight:1.5,dashArray:"5 4"});
    lyr(NEBASE.road,function(f){ var t=f.properties.t; return {color:t==="Major Highway"||f.properties.r<=4?"#E9A94A":"#D9C9A8",weight:t==="Major Highway"||f.properties.r<=4?3:2,opacity:.9}; });
    NEBASE.place.forEach(function(p){
      L.marker([p[0],p[1]],{pane:"nelab",interactive:false,icon:L.divIcon({className:"neplace"+(p[4]<=1?" big":""),iconSize:[0,0],html:'<span>'+esc(p[2])+'</span>'})}).addTo(map);
    });
    L.marker([13.72,100.49],{pane:"nelab",interactive:false,icon:L.divIcon({className:"neriver",iconSize:[0,0],html:"<span>昭披耶河</span>"})}).addTo(map);
    L.marker([12.95,100.25],{pane:"nelab",interactive:false,icon:L.divIcon({className:"nesea",iconSize:[0,0],html:"<span>泰國灣</span>"})}).addTo(map);
    map.setMinZoom(8); map.setMaxBounds(L.latLngBounds([11.9,99.0],[15.1,101.5]));
    map.attributionControl.addAttribution("底圖：Natural Earth（簡化）");
  }

  var MAPTAB="google"; try{ if(/claude/.test(location.hostname)) MAPTAB="num"; }catch(e){}
  function gEmbed(stops){
    var a=[]; stops.forEach(function(s){ if(s.rq===null||s.rq===undefined) return;
      var v=GQ[s.q]||(/^-?\d+\.\d+,-?\d+\.\d+$/.test(s.rq)?s.q:s.rq); if(a[a.length-1]!==v) a.push(v); });
    if(a.length<2) return "";
    return "https://maps.google.com/maps?saddr="+encodeURIComponent(a[0])+"&daddr="+a.slice(1).map(encodeURIComponent).join("+to:")+"&hl=zh-TW&output=embed";
  }
  var GQ=D.places.googleQuery;
  document.addEventListener("click",function(ev){ var b=ev.target.closest&&ev.target.closest(".mtbar button"); if(b) setMapTab(b.getAttribute("data-t")); });
  document.addEventListener("click",function(ev){
    if(!ev.target.closest) return;
    var back=ev.target.closest(".gback");
    if(back){ var tg=back.closest(".tgoogle"), fr=tg.querySelector("iframe.gframe");
      fr.src=fr.getAttribute("data-route"); tg.classList.remove("sel");
      var rb0=tg.closest(".routebox"); if(rb0) rb0.querySelectorAll("a.rs.on").forEach(function(a){a.classList.remove("on");}); return; }
    var a=ev.target.closest("a.rs"); if(!a) return;
    var rb=a.closest(".routebox"), mt=rb&&rb.querySelector(".mtabs"); if(!mt) return;
    ev.preventDefault();
    rb.querySelectorAll("a.rs.on").forEach(function(x){x.classList.remove("on");}); a.classList.add("on");
    var k=+a.getAttribute("data-k"), name=a.querySelector("span").textContent;
    var tgt;
    if(mt.getAttribute("data-on")==="google"){
      var tg=mt.querySelector(".tgoogle"), fr=tg.querySelector("iframe.gframe");
      if(!fr.getAttribute("data-route")) fr.setAttribute("data-route",fr.src);
      fr.src="https://maps.google.com/maps?q="+encodeURIComponent(a.getAttribute("data-g"))+"&z=16&hl=zh-TW&output=embed";
      tg.querySelector(".gselt").textContent="第 "+k+" 站："+name; tg.classList.add("sel"); tgt=fr;
    }else{
      var el=mt.querySelector(".lmap");
      if(el&&el._lmap&&el._d){ var i=-1; el._d.p.forEach(function(p,j){ if(i<0&&(","+p[6]+",").indexOf(","+k+",")>=0) i=j; });
        if(i>=0){ el._focus=i; if(RM) el._lmap.setView([el._d.p[i][0],el._d.p[i][1]],16,{animate:false}); else el._lmap.flyTo([el._d.p[i][0],el._d.p[i][1]],16,{duration:.8}); } tgt=el; }
      else tgt=mt;
    }
    if(tgt){ var r=tgt.getBoundingClientRect(); if(r.top<60||r.bottom>window.innerHeight) tgt.scrollIntoView({behavior:RM?"auto":"smooth",block:"center"}); }
  });
  function setMapTab(t){
    MAPTAB=t;
    document.querySelectorAll(".mtabs").forEach(function(b){ b.setAttribute("data-on",t); });
    setTimeout(initRealMaps,60);
  }

  /* ===== 插畫風路線圖 ===== */
  var ICONS=[
    [/機場|Airport/i,"✈️","機場"],[/火車站|Railway/i,"🚉","火車站"],[/巴士|Bus|Sombat/i,"🚌","巴士站"],[/碼頭|Pier/i,"⛴️","搭船"],
    [/貓貓船/,"🛶","夕陽貓貓船"],[/洗衣|Wash/i,"🫧","自助洗衣"],    [/象神|Ganesha/i,"🐘","祈福・事業"],[/愛神|Trimurti/i,"💞","祈福・愛情"],[/四面佛|Erawan/i,"🙏","祈福"],[/吉祥天女|Lakshmi/i,"🌸","祈福・穿粉紅"],
    [/SuperRich/i,"💱","換錢"],[/韓/,"🍲","韓式午餐"],[/Scholl/i,"👟","買鞋"],[/穴|Khao Luang/i,"⛰️","洞穴佛光"],[/宮|Palace/i,"🏛️","海邊宮殿"],
    [/古蹟|Prasat/i,"🏯","古蹟"],[/寺|Wat /i,"🛕","古寺巡禮"],[/捲餅|Roti/i,"🫓","糖絲捲餅"],[/船麵|Noodle/i,"🍜","船麵午餐"],[/蝦|Kung/i,"🦐","河蝦大餐"],
    [/Jek Pia/i,"🥘","小陶鍋"],[/Kafak/i,"🍮","甜點"],[/MITR/i,"🍷","晚餐約會"],[/崧越|Song Wat/i,"📸","老街散步"],[/王朗|Wang Lang/i,"🍢","市場小吃"],
    [/市集|市場|Market(?! Village)/i,"🧺","逛市場"],[/Mayura|Chaplu|Air Space|Skoop|Cafe|咖啡/i,"☕","咖啡廳"],
    [/Hotel|Kunst|Moment|Jace|Kiang|Omo|GO /i,"🏨","住宿"],
    [/Big C|TOFU|CentralWorld|Terminal|Robinson|Market Village|Siam|商場/i,"🛍️","逛街"]];
  function iconOf(s){ var ts=[s.name,s.p,s.q]; for(var j=0;j<3;j++) for(var i=0;i<ICONS.length;i++) if(ICONS[i][0].test(ts[j]||"")) return ICONS[i]; return [null,"📍","景點"]; }
  var MODEICON={car:"🚗",walk:"🚶",rail:"🚆",boat:"⛴️"};
  function tw(t,px){ var w=0; for(var i=0;i<t.length;i++) w+=t.charCodeAt(i)>255?px:px*0.56; return w; }
  function illusSVG(stops,d){
    var nodes=[],seq=[];
    stops.forEach(function(s,k){
      var ll=LL[s.q]; if(!ll) return;
      var hit=-1, kx0=111.32*Math.cos(ll[0]*Math.PI/180);
      nodes.forEach(function(n,i){ var dx=(n.lng-ll[1])*kx0, dy=(n.lat-ll[0])*110.57; if(hit<0&&n.name===s.name) hit=i; });
      if(hit<0){ hit=nodes.length; var ic=iconOf(s); nodes.push({lat:ll[0],lng:ll[1],nums:[],times:[],name:s.name,ic:ic[1],cat:ic[2]}); }
      var n=nodes[hit]; n.nums.push(k+1); if(s.t&&n.times.indexOf(s.t)<0) n.times.push(s.t);
      var m=s.mode||"", cls=/船/.test(m)?"boat":(/火車|巴士/.test(m)?"rail":(/步行/.test(m)&&!/車|Grab/.test(m)?"walk":"car"));
      seq.push({i:hit,mode:m,cls:cls});
    });
    if(nodes.length<2) return "";
    var W=440, top=78, pad=58;
    var lat0=nodes.reduce(function(a,n){return a+n.lat;},0)/nodes.length, kx=111.32*Math.cos(lat0*Math.PI/180);
    nodes.forEach(function(n){ n.gx=n.lng*kx; n.gy=-n.lat*110.57; });
    var xs=nodes.map(function(n){return n.gx;}), ys=nodes.map(function(n){return n.gy;});
    var minx=Math.min.apply(0,xs),maxx=Math.max.apply(0,xs),miny=Math.min.apply(0,ys),maxy=Math.max.apply(0,ys);
    var dx=Math.max(maxx-minx,0.3), dy=Math.max(maxy-miny,0.3);
    var H=Math.round(Math.min(Math.max((W-2*pad)*dy/dx+top+2*pad, 520), 820));
    var iw=W-2*pad, ih=H-top-2*pad;
    /* 用名次（rank）混合真實比例，避免擠成一團，但保留東西南北的相對位置 */
    function rank(arr){ var idx=arr.map(function(v,i){return i;}).sort(function(a,b){return arr[a]-arr[b];}), r=[]; idx.forEach(function(i,j){ r[i]=arr.length>1?j/(arr.length-1):0.5; }); return r; }
    var rx=rank(xs), ry=rank(ys);
    nodes.forEach(function(n,i){
      var fx=(n.gx-minx)/dx, fy=(n.gy-miny)/dy;
      n.ox=pad+iw*(0.45*fx+0.55*rx[i]); n.oy=top+pad+ih*(0.45*fy+0.55*ry[i]); n.x=n.ox; n.y=n.oy;
    });
    var D=118;
    for(var it=0;it<400;it++){
      for(var a=0;a<nodes.length;a++) for(var b=a+1;b<nodes.length;b++){
        var A=nodes[a],B=nodes[b],vx=B.x-A.x,vy=B.y-A.y,L=Math.sqrt(vx*vx+vy*vy)||0.01;
        if(L<D){ var f=(D-L)/2/L; A.x-=vx*f; A.y-=vy*f; B.x+=vx*f; B.y+=vy*f; }
      }
      nodes.forEach(function(n){ n.x+=(n.ox-n.x)*0.02; n.y+=(n.oy-n.y)*0.02;
        n.x=Math.max(pad-20,Math.min(W-pad+20,n.x)); n.y=Math.max(top+pad-20,Math.min(H-pad+10,n.y)); });
    }
    var o=[], hh=d.city==="hh", city={ayu:"大城",bkk:"曼谷",bkkair:"曼谷・機場周邊",hh:"華欣"}[d.city]||"";
    var multi=nodes.some(function(n){return n.lng<100.2;})&&nodes.some(function(n){return n.lng>100.3;});
    o.push('<rect x="0" y="0" width="'+W+'" height="'+H+'" rx="26" fill="#F5EFE0"/>');
    /* 水域裝飾：華欣在海邊（東側是泰國灣）；其他天放河流 */
    if(hh){ o.push('<path d="M'+(W-70)+' 0 C'+(W-30)+' '+H*0.25+' '+(W-95)+' '+H*0.5+' '+(W-45)+' '+H*0.78+' S'+(W-70)+' '+H+' '+(W-60)+' '+H+' L'+W+' '+H+' L'+W+' 0Z" fill="#CFE5EE"/>');
      o.push('<text x="'+(W-34)+'" y="'+(H*0.42)+'" class="ilsea">泰國灣</text>'); }
    else { o.push('<path d="M-10 '+H*0.12+' C'+W*0.25+' '+H*0.2+' '+W*0.1+' '+H*0.45+' '+W*0.3+' '+H*0.6+' S'+W*0.15+' '+H*0.9+' '+W*0.35+' '+(H+10)+'" fill="none" stroke="#D3E7EF" stroke-width="26" stroke-linecap="round"/>');
      o.push('<path d="M'+(W+10)+' '+H*0.05+' C'+W*0.85+' '+H*0.2+' '+(W*0.95)+' '+H*0.35+' '+(W+10)+' '+H*0.5+'" fill="none" stroke="#D3E7EF" stroke-width="40" stroke-linecap="round"/>'); }
    o.push('<path d="M20 '+H*0.68+' C'+W*0.3+' '+H*0.62+' '+W*0.6+' '+H*0.75+' '+(W-20)+' '+H*0.66+'" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity=".75"/>');
    o.push('<path d="M'+W*0.55+' '+(top-10)+' C'+W*0.5+' '+H*0.35+' '+W*0.7+' '+H*0.55+' '+W*0.62+' '+(H-10)+'" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity=".7"/>');
    var cityAt=o.length; if(city) o.push('<text x="'+(hh?24:W-24)+'" y="'+(H-22)+'" class="ilcity" text-anchor="'+(hh?"start":"end")+'">'+esc(city)+'</text>');
    /* 標題 */
    var dn=DAYS.indexOf(d)+1, ttl=d.title||"";
    o.push('<rect x="20" y="18" width="70" height="30" rx="15" fill="#3E8E8A"/><text x="55" y="38.5" class="ilday">Day '+dn+'</text>');
    o.push('<text x="102" y="39" class="ilttl">'+esc(ttl)+'</text>');
    /* 路線 */
    var COL={car:"#B07A45",walk:"#B07A45",rail:"#8A6BBE",boat:"#3C9BB5"}, DASH={car:"",walk:"2 9",rail:"10 7",boat:"9 7"};
    var labels=[], used={};
    for(var k=1;k<seq.length;k++){
      var A=nodes[seq[k-1].i],B=nodes[seq[k].i]; if(A===B) continue;
      var vx=B.x-A.x,vy=B.y-A.y,L=Math.sqrt(vx*vx+vy*vy), key=seq[k-1].i+">"+seq[k].i;
      used[key]=(used[key]||0)+1;
      var sg=(k%2?1:-1)*(used[key]>1?1.8:1), bend=Math.min(L*0.2,46)*sg;
      var cx=(A.x+B.x)/2-vy/L*bend, cy=(A.y+B.y)/2+vx/L*bend, c=seq[k].cls;
      o.push('<path d="M'+A.x.toFixed(1)+' '+A.y.toFixed(1)+' Q'+cx.toFixed(1)+' '+cy.toFixed(1)+' '+B.x.toFixed(1)+' '+B.y.toFixed(1)+'" fill="none" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity=".9"/>');
      o.push('<path d="M'+A.x.toFixed(1)+' '+A.y.toFixed(1)+' Q'+cx.toFixed(1)+' '+cy.toFixed(1)+' '+B.x.toFixed(1)+' '+B.y.toFixed(1)+'" fill="none" stroke="'+COL[c]+'" stroke-width="4" stroke-linecap="round" stroke-dasharray="'+DASH[c]+'"/>');
      var mx=.25*A.x+.5*cx+.25*B.x, my=.25*A.y+.5*cy+.25*B.y, ang=Math.atan2(B.y-A.y,B.x-A.x)*180/Math.PI;
      o.push('<path d="M-6 -5 L5 0 L-6 5" transform="translate('+mx.toFixed(1)+' '+my.toFixed(1)+') rotate('+ang.toFixed(0)+')" fill="none" stroke="'+COL[c]+'" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>');
      var mt=(seq[k].mode||"").replace(/約/g,"").replace(/／車/g,"").slice(0,10).replace(/[／＋]$/,"");
      if(mt) labels.push({x:mx,y:my,t:MODEICON[c]+" "+mt,c:COL[c]});
    }
    /* 卡片 */
    nodes.forEach(function(n){ var t=numTxt(n.nums); n.pw=t.length>2?12+t.length*7.2:28; n.x=Math.max(n.pw/2+8,Math.min(W-n.pw/2-8,n.x)); });
    var boxes=nodes.map(function(n){ return [n.x-n.pw/2-3,n.y-17,n.x+n.pw/2+3,n.y+17]; });
    function ov(r){ var s=0; boxes.forEach(function(q){ var w=Math.min(r[2],q[2])-Math.max(r[0],q[0]), h=Math.min(r[3],q[3])-Math.max(r[1],q[1]); if(w>0&&h>0) s+=w*h; });
      if(r[0]<8) s+=(8-r[0])*60; if(r[2]>W-8) s+=(r[2]-W+8)*60; if(r[1]<top-14) s+=(top-14-r[1])*60; if(r[3]>H-8) s+=(r[3]-H+8)*60; return s; }
    var cards=[];
    nodes.forEach(function(n){
      var title=n.name.length>13?n.name.slice(0,12)+"…":n.name, sub=(n.times.length?n.times.join("・")+"｜":"")+n.cat;
      var cw=Math.max(tw(title,13.5),tw(sub,11.5))+56, ch=48;
      var hp=n.pw/2+6, cand=[[hp,-ch/2],[-hp-cw,-ch/2],[-cw/2,20],[-cw/2,-20-ch],[14,6],[14,-ch-6],[-14-cw,6],[-14-cw,-ch-6]], best=null, bs=1e12;
      cand.forEach(function(c){ var r=[n.x+c[0],n.y+c[1],n.x+c[0]+cw,n.y+c[1]+ch], s=ov(r); if(s<bs){bs=s;best=r;} });
      boxes.push(best); cards.push({r:best,n:n,title:title,sub:sub});
    });
    /* 交通標籤（放不下就省略） */
    labels.forEach(function(l){ var w=tw(l.t,11)+14, r=[l.x-w/2,l.y+8,l.x+w/2,l.y+28];
      if(ov(r)>0){ r=[l.x-w/2,l.y-28,l.x+w/2,l.y-8]; if(ov(r)>0) return; }
      boxes.push(r); o.push('<rect x="'+r[0].toFixed(1)+'" y="'+r[1].toFixed(1)+'" width="'+w.toFixed(1)+'" height="20" rx="10" fill="#FFFDF7" stroke="'+l.c+'" stroke-width="1" opacity=".95"/><text x="'+l.x.toFixed(1)+'" y="'+(r[1]+14).toFixed(1)+'" class="ilmode">'+esc(l.t)+'</text>'); });
    if(city){ var cwid=tw(city,26)*1.15, cr=hh?[16,H-50,16+cwid,H-12]:[W-16-cwid,H-50,W-16,H-12]; if(ov(cr)>0) o[cityAt]=""; }
    cards.forEach(function(c){ var r=c.r, n=c.n;
      o.push('<g class="ilcard"><rect x="'+(r[0]+1.5).toFixed(1)+'" y="'+(r[1]+3).toFixed(1)+'" width="'+(r[2]-r[0]).toFixed(1)+'" height="48" rx="14" fill="#E6DCC6"/>'+
        '<rect x="'+r[0].toFixed(1)+'" y="'+r[1].toFixed(1)+'" width="'+(r[2]-r[0]).toFixed(1)+'" height="48" rx="14" fill="#FFFDF8"/>'+
        '<text x="'+(r[0]+24).toFixed(1)+'" y="'+(r[1]+32).toFixed(1)+'" class="ilic">'+n.ic+'</text>'+
        '<text x="'+(r[0]+46).toFixed(1)+'" y="'+(r[1]+21).toFixed(1)+'" class="ilt">'+esc(c.title)+'</text>'+
        '<text x="'+(r[0]+46).toFixed(1)+'" y="'+(r[1]+38).toFixed(1)+'" class="ils">'+esc(c.sub)+'</text></g>'); });
    nodes.forEach(function(n){
      var t=numTxt(n.nums), w=t.length>2?12+t.length*7.2:28, first=n.nums.indexOf(1)>=0, last=n.nums.indexOf(stops.length)>=0;
      var f=first?"#E9B949":(last?"#E78FA6":"#B07A45");
      o.push('<rect x="'+(n.x-w/2).toFixed(1)+'" y="'+(n.y-14).toFixed(1)+'" width="'+w.toFixed(1)+'" height="28" rx="14" fill="'+f+'" stroke="#FFFFFF" stroke-width="3"/><text x="'+n.x.toFixed(1)+'" y="'+(n.y+5).toFixed(1)+'" class="ilnum">'+t+'</text>');
    });
    o.push('<g transform="translate('+(W-34)+' 34)"><circle r="15" fill="#FFFDF8" stroke="#D8CBB0"/><path d="M0 -10 L5 4 L0 1 L-5 4Z" fill="#B07A45"/><text y="-17" class="ilN">N</text></g>');
    var miss=[]; stops.forEach(function(st){ if(!LL[st.q]&&miss.indexOf(st.name)<0) miss.push(st.name); });
    return '<div class="ilw"><svg class="ilmap" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Day '+dn+' 插畫路線圖，數字是順序">'+o.join("")+'</svg>'+
      '<div class="ilnote">插畫示意圖：東西南北的相對位置照真實地圖，距離不是實際比例；黃色是起點、粉紅色是終點。'+(miss.length?'未畫在圖上：'+esc(miss.join("、"))+'。':'')+'</div></div>';
  }
  function initRealMaps(){
    document.querySelectorAll(".rmapw").forEach(function(w){
      if(w.getAttribute("data-init")||!w.offsetParent) return;
      w.setAttribute("data-init","1");
      var el=w.querySelector(".lmap");
      function fail(){
        if(w.classList.contains("real")||w.classList.contains("vec")||w.classList.contains("noreal")) return;
        if(el&&el._lmap&&typeof NEBASE!=="undefined"){
          try{ el._lmap.removeLayer(el._tl); addVectorBase(el._lmap); w.classList.add("vec"); w.classList.add("real"); return; }catch(e){}
        }
        w.classList.add("noreal"); if(el&&el._lmap){ try{el._lmap.remove();}catch(e){} } }
      if(typeof L==="undefined"||!el){ fail(); return; }
      var d; try{ d=JSON.parse(w.getAttribute("data-real")); }catch(e){ fail(); return; }
      var map=L.map(el,{scrollWheelZoom:false,zoomControl:true,attributionControl:true}); el._lmap=map;
      var tl=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
      el._tl=tl; var loaded=0, errs=0;
      tl.on("tileload",function(){ if(!loaded){ loaded=1; w.classList.add("real"); } });
      tl.on("tileerror",function(){ errs++; if(!loaded&&errs>=3) fail(); });
      setTimeout(function(){ if(!loaded) fail(); },6000);
      tl.addTo(map);
      var ll=d.p.map(function(p){ return L.latLng(p[0],p[1]); });
      map.fitBounds(L.latLngBounds(ll),{padding:[46,46],maxZoom:16});
      var Z=14, cnt={};
      for(var k=1;k<d.s.length;k++){
        var ia=d.s[k-1][0], ib=d.s[k][0]; if(ia===ib) continue;
        var key=ia+">"+ib; cnt[key]=(cnt[key]||0)+1;
        var A=map.project(ll[ia],Z), B=map.project(ll[ib],Z), vx=B.x-A.x, vy=B.y-A.y, Ln=Math.sqrt(vx*vx+vy*vy);
        var bend=0.14*cnt[key], C=L.point((A.x+B.x)/2-vy*bend,(A.y+B.y)/2+vx*bend), line=[];
        for(var t=0;t<=16;t++){ var u=t/16, x=(1-u)*(1-u)*A.x+2*u*(1-u)*C.x+u*u*B.x, y=(1-u)*(1-u)*A.y+2*u*(1-u)*C.y+u*u*B.y; line.push(map.unproject(L.point(x,y),Z)); }
        var m=d.s[k][1];
        L.polyline(line,{color:"#FFFFFF",weight:8,opacity:.85}).addTo(map);
        L.polyline(line,{color:REAL_COL[m],weight:4.5,opacity:.95,dashArray:REAL_DASH[m],lineCap:"round"}).addTo(map);
        var M=map.unproject(L.point(.25*A.x+.5*C.x+.25*B.x,.25*A.y+.5*C.y+.25*B.y),Z);
        var ang=Math.atan2(B.y-A.y,B.x-A.x)*180/Math.PI;
        L.marker(M,{interactive:false,icon:L.divIcon({className:"larr",iconSize:[0,0],html:'<i style="transform:translate(-50%,-50%) rotate('+ang.toFixed(0)+'deg);background:'+REAL_COL[m]+'"></i>'})}).addTo(map);
        var mt=d.s[k][2]; if(mt){ var lm=L.marker(M,{interactive:false,icon:L.divIcon({className:"lmodew",iconSize:[0,0],html:'<span class="lmode" style="border-color:'+REAL_COL[m]+'">'+MODEICON[m]+' '+esc(mt)+'</span>'})}).addTo(map); (w._lm=w._lm||[]).push(lm); }
      }
      var mk=[];
      d.p.forEach(function(p,i){
        var cls="lp2"+(p[4]===1?" first":(p[4]===2?" last":""))+(p[5]?" ap":"");
        var nm=p[3].length>16?p[3].slice(0,15)+"…":p[3];
        var m0=L.marker(ll[i],{icon:L.divIcon({className:"lpin",iconSize:[0,0],html:'<div class="'+cls+'">'+esc(p[2])+'</div><div class="lcard"><i>'+(p[7]||"📍")+'</i><b>'+esc(nm)+'</b><small>'+esc(p[8]||"")+'</small></div>'}),
          zIndexOffset:1000-i}).on("click",function(){ el._focus=i; declutter(); }).addTo(map);
        mk.push(m0);
        el._mk=mk; el._d=d;
      });
      function declutter(){
        var placed=[];
        var box=el.getBoundingClientRect();
        function bad(r){ if(r.left<box.left+4||r.right>box.right-4||r.top<box.top+4||r.bottom>box.bottom-4) return true;
          return placed.some(function(q){ return !(r.right<q.left||r.left>q.right||r.bottom<q.top||r.top>q.bottom); }); }
        mk.forEach(function(m){ var e=m.getElement(); if(!e) return; var p=e.querySelector(".lp2"); if(p) placed.push(p.getBoundingClientRect()); });
        var order=mk.slice(); if(el._focus!=null&&mk[el._focus]){ order.splice(el._focus,1); order.unshift(mk[el._focus]); }
        order.forEach(function(m){ var e=m.getElement(); if(!e) return; var n=e.querySelector(".lcard"); if(!n) return;
          n.style.visibility="visible"; var ok=false;
          ["r","l","b","t"].some(function(pos){ n.className="lcard "+pos; var r=n.getBoundingClientRect(); if(!bad(r)){ placed.push(r); ok=true; return true; } return false; });
          if(!ok) n.style.visibility="hidden"; });
        (w._lm||[]).forEach(function(m){ var e=m.getElement(); if(!e) return; var n=e.querySelector(".lmode"); if(!n) return;
          n.style.visibility="visible"; var r=n.getBoundingClientRect(); if(bad(r)) n.style.visibility="hidden"; else placed.push(r); });
      }
      map.on("zoomend moveend",declutter); setTimeout(declutter,50);
      var zb=w.querySelector(".lzb"), all=L.latLngBounds(ll);
      if(zb&&d.z&&d.z.length){
        zb.innerHTML='<button type="button" data-g="-1">看全部</button>'+d.z.map(function(g,gi){ return '<button type="button" data-g="'+gi+'">放大第 '+esc(g[1])+' 站</button>'; }).join("");
        zb.addEventListener("click",function(ev){ var b=ev.target.closest("button"); if(!b) return; var gi=+b.getAttribute("data-g");
          if(gi<0) map.fitBounds(all,{padding:[46,46],maxZoom:16});
          else map.fitBounds(L.latLngBounds(d.z[gi][0].map(function(i){return ll[i];})),{padding:[56,56],maxZoom:17}); });
      }
    });
  }
  function dirUrl(a,b){ return "https://www.google.com/maps/dir/?api=1&travelmode=driving&origin="+encodeURIComponent(a)+"&destination="+encodeURIComponent(b); }
  function routeHTML(d){
    var stops=[], last="", pend="";
    d.items.forEach(function(it){
      var m=modeOf(it.tr)||modeOf(it.p);
      if(it.move || !it.q){ if(m) pend=m; return; }
      if(/Taoyuan/.test(it.q)) return;
      var name=RNAME[it.q]||shortName(it.p);
      if(name===last){ if(m) pend=m; return; }
      var mode=pend&&m&&m!==pend?pend+"＋"+m:(pend||m);
      stops.push({q:it.q,rq:(it.q in RQ)?RQ[it.q]:it.q,name:name,mode:mode,t:it.t,p:it.p||""}); last=name; pend="";
    });
    if(stops.length<2) return "";
    var rs=[];
    stops.forEach(function(s){ if(s.rq && (!rs.length || rs[rs.length-1].q!==s.rq)) rs.push({q:s.rq}); });
    if(rs.length<2) rs=[{q:stops[0].q},{q:stops[stops.length-1].q}];
    var mid=rs.slice(1,-1);
    if(mid.length>9){ var pick=[]; for(var k=0;k<9;k++) pick.push(mid[Math.round(k*(mid.length-1)/8)]); mid=pick; }
    var url="https://www.google.com/maps/dir/?api=1&travelmode=driving&origin="+encodeURIComponent(rs[0].q)+
      "&destination="+encodeURIComponent(rs[rs.length-1].q)+
      (mid.length?"&waypoints="+mid.map(function(s){return encodeURIComponent(s.q);}).join("%7C"):"");
    var li=stops.map(function(s,k){
      var cls=k===0?" first":(k===stops.length-1?" last":"");
      var pr=""; for(var j=k-1;j>=0;j--){ if(stops[j].rq){ pr=stops[j].rq; break; } }
      var leg=(k>0&&pr&&s.rq&&pr!==s.rq)?dirUrl(pr,s.rq):"";
      return (k>0?'<li>'+(leg?'<a class="ra" target="_blank" rel="noopener" title="這一段的導航" href="'+leg+'">'+esc(s.mode||"下一站")+'</a>':'<span class="ra">'+esc(s.mode||"")+'</span>')+'</li>':'')+
        '<li><a class="rs'+cls+'" data-k="'+(k+1)+'" data-g="'+esc(GQ[s.q]||(s.rq&&!/^-?\d+\.\d+,-?\d+\.\d+$/.test(s.rq)?s.rq:s.q))+'" target="_blank" rel="noopener" href="'+mapUrl(s.q)+'"><b>'+(k+1)+'</b><span>'+esc(s.name)+'</span></a></li>';
    }).join("");
    var go='<a class="mtgo" target="_blank" rel="noopener" href="'+url+'" aria-label="在 Google 地圖開啟整天路線">導航 ↗</a>';
    var g=gEmbed(stops), m=mapSVG(stops);
    return '<div class="routebox"><div class="rh"><span class="en" aria-hidden="true">ROUTE</span>'+(g?'':go)+'</div>'+
      (g?'<div class="mtabs" data-on="'+MAPTAB+'"><div class="mtbar"><button type="button" data-t="google" >Google 地圖</button><button type="button" data-t="num">編號路線圖</button>'+go+'</div>'+
          '<div class="tgoogle"><div class="gsel"><span class="gselt"></span><button type="button" class="gback">↩ 回到整天路線</button></div><iframe class="gframe" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Google 地圖路線" src="'+esc(g)+'"></iframe></div>'+
          '<div class="tnum">'+m+'</div></div>':m)+
      '<details class="rtd"><summary>展開 '+stops.length+' 個站點</summary><ol class="rt">'+li+'</ol></details>'+
      '<details class="mhelp"><summary>ⓘ 地圖說明</summary>'+
        '<p>Google 地圖：地點由 Google 直接搜尋，位置跟 Google 地圖 App 一樣；站點用 A、B、C… 依序標示（自助洗衣這類查不到的站不在內）。展開站點後點站名，地圖會跳到那一站並插上標記；看不到地圖的話請切到「編號路線圖」。</p>'+
        '<p>編號路線圖：真實地圖可放大縮小、點數字看站名；線是用直線／弧線把站點依序連起來，不是實際行車道路。底圖載不出來時，會改顯示方位示意圖。</p>'+
        '<p>站點清單：點站名＝看單一地點；點站與站中間的虛線小框（例如「包車 →」）＝只開這一段的導航，整天路線打不開時用這個。</p>'+
        '<p>「導航 ↗」會開整天路線。路線大多用經緯度定位，所以 Google 上會顯示數字座標而不是店名，位置可能差幾十公尺，實際找店請點站名；Google 預設顯示開車路線，搭船、火車的路段以當天實際交通為準。</p>'+
      '</details></div>';
  }

  function spotById(id){ var r=null; D.content.spots.forEach(function(g){ g.spots.forEach(function(c){ if("spot-"+c.id===id) r=c; }); }); return r; }
  var CATS=[["all","全部"],["spot","📸 景點"],["food","🍜 美食"],["shop","🛍️ 購物"],["move","🚕 交通"],["stay","🛏️ 住宿"]];
  var catOf=TL.catOf;
  var trTag=TL.trTag;
  var SCENE={"catboat": "<g class=\"s-drift-slow\"><g transform=\"translate(40 14) scale(1.0)\"><path d=\"M0 14 q0 -10 10 -10 q4 -8 14 -6 q10 -4 14 6 q10 0 10 10z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"21.2\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"26.8\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"19.1\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"28.9\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M22.6 10.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><g class=\"s-fly\"><g transform=\"translate(250 26) rotate(0)\"><path d=\"M-22 0 q0 -9 14 -9 h18 q12 0 16 9 q-4 9 -16 9 h-18 q-14 0 -14 -9z\" fill=\"#BFE0F2\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-2 -8 l-8 -12 h8 l10 12z M-2 8 l-6 9 h7 l8 -9z M-20 -4 l-6 -10 h6 l6 8z\" fill=\"#F8C8D4\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"11.2\" cy=\"-1.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"16.8\" cy=\"-1.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"9.1\" cy=\"0.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"18.9\" cy=\"0.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M12.6 0.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><rect x=\"-600\" y=\"80\" width=\"1560\" height=\"60\" fill=\"#BFE3F5\"/><path class=\"s-wave\" d=\"M-640 86 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 \" stroke=\"#FFFFFF\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><path class=\"s-wave2\" d=\"M-640 102 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 \" stroke=\"#E9F6FF\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><g class=\"s-bob\"><path d=\"M126 82 h86 q-6 18 -20 18 h-46 q-14 0 -20 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g transform=\"translate(152 82) scale(0.9)\"><path d=\"M-14 0 q0 -16 14 -16 q14 0 14 16z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -10 l2 -12 8 7z M12 -10 l-2 -12 -8 7z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"-4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"-7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-2.0 -5.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g><g transform=\"translate(186 82) scale(0.9)\"><path d=\"M-14 0 q0 -16 14 -16 q14 0 14 16z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -10 l2 -12 8 7z M12 -10 l-2 -12 -8 7z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"-4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"-7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-2.0 -5.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g>", "van": "<g class=\"s-pulse\"><path d=\"M318.0 26.0 l5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M282.0 26.0 l-5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M300.0 44.0 l0.0 5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M300.0 8.0 l0.0 -5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M312.6 38.6 l3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M287.4 38.6 l-3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M312.6 13.4 l3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M287.4 13.4 l-3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><circle cx=\"300\" cy=\"26\" r=\"14\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"295.0\" cy=\"25.0\" r=\"1.7\" fill=\"#5A4636\"/><circle cx=\"305.0\" cy=\"25.0\" r=\"1.7\" fill=\"#5A4636\"/><ellipse cx=\"291.0\" cy=\"28.5\" rx=\"2.8\" ry=\"1.7\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"309.0\" cy=\"28.5\" rx=\"2.8\" ry=\"1.7\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M297.5 27.5 q2.5 2.5 5.0 0\" stroke=\"#5A4636\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/></g></g><g class=\"s-drift-slow\"><g transform=\"translate(60 12) scale(1.0)\"><path d=\"M0 14 q0 -10 10 -10 q4 -8 14 -6 q10 -4 14 6 q10 0 10 10z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"21.2\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"26.8\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"19.1\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"28.9\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M22.6 10.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><g class=\"s-scroll\"><g transform=\"translate(-40 86) scale(0.9)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g transform=\"translate(60 86) scale(0.9)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g transform=\"translate(160 86) scale(0.9)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g transform=\"translate(260 86) scale(0.9)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g transform=\"translate(360 86) scale(0.9)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g transform=\"translate(460 86) scale(0.9)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g></g><rect x=\"-600\" y=\"86\" width=\"1560\" height=\"54\" fill=\"#F3E3C3\"/><path class=\"s-road\" d=\"M-600 100 h1560\" stroke=\"#FFFFFF\" stroke-width=\"3\" stroke-dasharray=\"14 12\" stroke-linecap=\"round\"/><g class=\"s-bounce\"><rect x=\"140\" y=\"60\" width=\"82\" height=\"28\" rx=\"10\" fill=\"#BDE7D7\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"150\" y=\"65\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"170\" y=\"65\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"190\" y=\"65\" width=\"12\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"204.5\" cy=\"79.0\" r=\"1.2\" fill=\"#5A4636\"/><circle cx=\"211.5\" cy=\"79.0\" r=\"1.2\" fill=\"#5A4636\"/><ellipse cx=\"201.7\" cy=\"81.5\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"214.3\" cy=\"81.5\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M206.2 80.8 q1.8 1.8 3.5 0\" stroke=\"#5A4636\" stroke-width=\"1.0\" fill=\"none\" stroke-linecap=\"round\"/></g><circle cx=\"154\" cy=\"89\" r=\"6\" fill=\"#5A4636\"/><circle cx=\"208\" cy=\"89\" r=\"6\" fill=\"#5A4636\"/></g>", "train": "<g class=\"s-drift-slow\"><g transform=\"translate(250 12) scale(1.0)\"><path d=\"M0 14 q0 -10 10 -10 q4 -8 14 -6 q10 -4 14 6 q10 0 10 10z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"21.2\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"26.8\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"19.1\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"28.9\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M22.6 10.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><g transform=\"translate(300 86) scale(1.0)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><rect x=\"-600\" y=\"86\" width=\"1560\" height=\"54\" fill=\"#D8F0C8\"/><path d=\"M-600 94 h1560\" stroke=\"#C9A27A\" stroke-width=\"2.5\"/><path d=\"M-600 94 h1560\" stroke=\"#C9A27A\" stroke-width=\"7\" stroke-dasharray=\"3 9\"/><g class=\"s-train\"><g class=\"s-puff\"><path d=\"M52 34 c-4 -6 -12 -1 -8 5 l8 7 8 -7 c4 -6 -4 -11 -8 -5z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><rect x=\"30\" y=\"56\" width=\"52\" height=\"30\" rx=\"10\" fill=\"#F8C8D4\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"44\" y=\"44\" width=\"10\" height=\"14\" rx=\"3\" fill=\"#F8C8D4\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"58.0\" cy=\"70.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"66.0\" cy=\"70.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"54.8\" cy=\"72.8\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"69.2\" cy=\"72.8\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M60.0 72.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g><rect x=\"-30\" y=\"60\" width=\"54\" height=\"26\" rx=\"8\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-22\" y=\"65\" width=\"12\" height=\"9\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-4\" y=\"65\" width=\"12\" height=\"9\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><circle cx=\"42\" cy=\"88\" r=\"5\" fill=\"#5A4636\"/><circle cx=\"70\" cy=\"88\" r=\"5\" fill=\"#5A4636\"/><circle cx=\"-18\" cy=\"88\" r=\"5\" fill=\"#5A4636\"/><circle cx=\"12\" cy=\"88\" r=\"5\" fill=\"#5A4636\"/></g>", "river": "<g class=\"s-pulse\"><path d=\"M74.0 26.0 l5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M38.0 26.0 l-5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M56.0 44.0 l0.0 5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M56.0 8.0 l0.0 -5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M68.6 38.6 l3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M43.4 38.6 l-3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M68.6 13.4 l3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M43.4 13.4 l-3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><circle cx=\"56\" cy=\"26\" r=\"14\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"51.0\" cy=\"25.0\" r=\"1.7\" fill=\"#5A4636\"/><circle cx=\"61.0\" cy=\"25.0\" r=\"1.7\" fill=\"#5A4636\"/><ellipse cx=\"47.0\" cy=\"28.5\" rx=\"2.8\" ry=\"1.7\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"65.0\" cy=\"28.5\" rx=\"2.8\" ry=\"1.7\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M53.5 27.5 q2.5 2.5 5.0 0\" stroke=\"#5A4636\" stroke-width=\"1.4\" fill=\"none\" stroke-linecap=\"round\"/></g></g><g transform=\"translate(310 74) scale(0.8)\"><path d=\"M0 -38 q3 10 5 18 h-10 q2 -8 5 -18z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -12 q0 -10 12 -10 q12 0 12 10z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-16\" y=\"-12\" width=\"32\" height=\"10\" rx=\"3\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><rect x=\"-600\" y=\"74\" width=\"1560\" height=\"66\" fill=\"#A9D6EE\"/><path class=\"s-wave\" d=\"M-640 82 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 \" stroke=\"#FFFFFF\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><path class=\"s-wave2\" d=\"M-640 98 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 \" stroke=\"#DDF0FA\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><g class=\"s-jump\"><path d=\"M260 92 q8 -10 18 0 q-8 8 -18 0z M276 92 l6 -5 v10z\" fill=\"#FFB38A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g class=\"s-bob\"><path d=\"M120 78 h100 q-8 16 -22 16 h-56 q-14 0 -22 -16z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"140\" y=\"60\" width=\"58\" height=\"18\" rx=\"6\" fill=\"#BFE0F2\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M140 64 h58\" stroke=\"#F7A8B8\" stroke-width=\"3\"/><g><circle cx=\"164.0\" cy=\"84.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"172.0\" cy=\"84.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"160.8\" cy=\"86.8\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"175.2\" cy=\"86.8\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M166.0 86.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g>", "shrine": "<g class=\"s-twinkle\"><path transform=\"translate(40 24) scale(1)\" d=\"M0 -8 l2.4 5.6 6 .6 -4.6 4 1.4 6 -5.2 -3.2 -5.2 3.2 1.4 -6 -4.6 -4 6 -.6z\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"1.4\" stroke-linejoin=\"round\"/></g><g class=\"s-twinkle d2\"><path transform=\"translate(320 20) scale(0.8)\" d=\"M0 -8 l2.4 5.6 6 .6 -4.6 4 1.4 6 -5.2 -3.2 -5.2 3.2 1.4 -6 -4.6 -4 6 -.6z\" fill=\"#F8C8D4\" stroke=\"#5A4636\" stroke-width=\"1.4\" stroke-linejoin=\"round\"/></g><g class=\"s-twinkle d3\"><path transform=\"translate(90 56) scale(0.7)\" d=\"M0 -8 l2.4 5.6 6 .6 -4.6 4 1.4 6 -5.2 -3.2 -5.2 3.2 1.4 -6 -4.6 -4 6 -.6z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"1.4\" stroke-linejoin=\"round\"/></g><rect x=\"-600\" y=\"92\" width=\"1560\" height=\"48\" fill=\"#FBE2D8\"/><g transform=\"translate(180 0)\"><rect x=\"-30\" y=\"52\" width=\"60\" height=\"40\" rx=\"6\" fill=\"#FFF6E6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-42 56 q42 -36 84 0z\" fill=\"#F7A8B8\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-9\" y=\"64\" width=\"18\" height=\"28\" rx=\"5\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g class=\"s-swing\"><path d=\"M146 60 q34 18 68 0\" stroke=\"#F7A8B8\" stroke-width=\"5\" fill=\"none\" stroke-linecap=\"round\" stroke-dasharray=\"1 7\"/></g><g class=\"s-bob\"><g transform=\"translate(262 92)\"><path d=\"M-18 0 q-2 -26 18 -26 q20 0 18 26z\" fill=\"#D9CCF2\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-18 -16 q-12 -2 -10 10 q8 2 10 -2z M18 -16 q12 -2 10 10 q-8 2 -10 -2z\" fill=\"#E9E1F8\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M0 -10 q2 10 -4 14\" stroke=\"#5A4636\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><g><circle cx=\"-3.5\" cy=\"-16.0\" r=\"1.2\" fill=\"#5A4636\"/><circle cx=\"3.5\" cy=\"-16.0\" r=\"1.2\" fill=\"#5A4636\"/><ellipse cx=\"-6.3\" cy=\"-13.6\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"6.3\" cy=\"-13.6\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-1.8 -14.2 q1.8 1.8 3.5 0\" stroke=\"#5A4636\" stroke-width=\"1.0\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g>", "sunrise": "<g class=\"s-rise\"><g ><path d=\"M280.0 70.0 l5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M240.0 70.0 l-5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M260.0 90.0 l0.0 5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M260.0 50.0 l0.0 -5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M274.0 84.0 l3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M246.0 84.0 l-3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M274.0 56.0 l3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M246.0 56.0 l-3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><circle cx=\"260\" cy=\"70\" r=\"16\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"254.3\" cy=\"69.0\" r=\"1.9\" fill=\"#5A4636\"/><circle cx=\"265.7\" cy=\"69.0\" r=\"1.9\" fill=\"#5A4636\"/><ellipse cx=\"249.7\" cy=\"73.0\" rx=\"3.2\" ry=\"1.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"270.3\" cy=\"73.0\" rx=\"3.2\" ry=\"1.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M257.1 71.9 q2.9 2.9 5.7 0\" stroke=\"#5A4636\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><rect x=\"-600\" y=\"80\" width=\"1560\" height=\"60\" fill=\"#BFE3F5\"/><path class=\"s-wave\" d=\"M-640 88 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 \" stroke=\"#FFFFFF\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><g class=\"s-sway\"><path d=\"M60 82 q4 -30 10 -46\" stroke=\"#C9A27A\" stroke-width=\"5\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M70 36 q-20 -2 -28 10 M70 36 q18 -8 30 4 M70 36 q-8 -16 -22 -16 M70 36 q12 -16 26 -12\" stroke=\"#9AD3A8\" stroke-width=\"6\" fill=\"none\" stroke-linecap=\"round\"/></g><g class=\"s-bounce\"><rect x=\"130\" y=\"54\" width=\"74\" height=\"26\" rx=\"10\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"139\" y=\"59\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"159\" y=\"59\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"186.5\" cy=\"71.0\" r=\"1.2\" fill=\"#5A4636\"/><circle cx=\"193.5\" cy=\"71.0\" r=\"1.2\" fill=\"#5A4636\"/><ellipse cx=\"183.7\" cy=\"73.5\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"196.3\" cy=\"73.5\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M188.2 72.8 q1.8 1.8 3.5 0\" stroke=\"#5A4636\" stroke-width=\"1.0\" fill=\"none\" stroke-linecap=\"round\"/></g><circle cx=\"144\" cy=\"81\" r=\"6\" fill=\"#5A4636\"/><circle cx=\"190\" cy=\"81\" r=\"6\" fill=\"#5A4636\"/></g>", "fireworks": "<g class=\"s-burst\"><path d=\"M76.0 30.0 l8.0 0.0\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M64.0 30.0 l-8.0 0.0\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M70.0 36.0 l0.0 8.0\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M70.0 24.0 l0.0 -8.0\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M74.2 34.2 l5.6 5.6\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M65.8 34.2 l-5.6 5.6\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M74.2 25.8 l5.6 -5.6\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M65.8 25.8 l-5.6 -5.6\" stroke=\"#F7A8B8\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"70\" cy=\"30\" r=\"3\" fill=\"#F7A8B8\"/></g><g class=\"s-burst d2\"><path d=\"M176.0 22.0 l8.0 0.0\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M164.0 22.0 l-8.0 0.0\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M170.0 28.0 l0.0 8.0\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M170.0 16.0 l0.0 -8.0\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M174.2 26.2 l5.6 5.6\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M165.8 26.2 l-5.6 5.6\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M174.2 17.8 l5.6 -5.6\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M165.8 17.8 l-5.6 -5.6\" stroke=\"#FFE07A\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"170\" cy=\"22\" r=\"3\" fill=\"#FFE07A\"/></g><g class=\"s-burst d3\"><path d=\"M296.0 34.0 l8.0 0.0\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M284.0 34.0 l-8.0 0.0\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M290.0 40.0 l0.0 8.0\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M290.0 28.0 l0.0 -8.0\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M294.2 38.2 l5.6 5.6\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M285.8 38.2 l-5.6 5.6\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M294.2 29.8 l5.6 -5.6\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M285.8 29.8 l-5.6 -5.6\" stroke=\"#BFE0F2\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"290\" cy=\"34\" r=\"3\" fill=\"#BFE0F2\"/></g><rect x=\"-600\" y=\"92\" width=\"1560\" height=\"48\" fill=\"#FBE2D8\"/><g transform=\"translate(180 0)\"><rect x=\"-34\" y=\"58\" width=\"68\" height=\"24\" rx=\"12\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><text x=\"0\" y=\"76\" text-anchor=\"middle\" font-size=\"16\" font-weight=\"900\" fill=\"#5A4636\" font-family=\"inherit\">2027</text></g><g class=\"s-bob\"><g transform=\"translate(96 92) scale(1)\"><path d=\"M-14 0 q0 -16 14 -16 q14 0 14 16z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -10 l2 -12 8 7z M12 -10 l-2 -12 -8 7z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"-4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"-7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-2.0 -5.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><g class=\"s-bob d2\"><g transform=\"translate(266 92) scale(1)\"><path d=\"M-14 0 q0 -16 14 -16 q14 0 14 16z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -10 l2 -12 8 7z M12 -10 l-2 -12 -8 7z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"-4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"-7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-2.0 -5.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g>", "anniversary": "<g class=\"s-pulse\"><path d=\"M319.0 30.0 l5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M281.0 30.0 l-5.0 0.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M300.0 49.0 l0.0 5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M300.0 11.0 l0.0 -5.0\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M313.3 43.3 l3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M286.7 43.3 l-3.5 3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M313.3 16.7 l3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><path d=\"M286.7 16.7 l-3.5 -3.5\" stroke=\"#F6B93B\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><circle cx=\"300\" cy=\"30\" r=\"15\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"294.6\" cy=\"29.0\" r=\"1.8\" fill=\"#5A4636\"/><circle cx=\"305.4\" cy=\"29.0\" r=\"1.8\" fill=\"#5A4636\"/><ellipse cx=\"290.4\" cy=\"32.8\" rx=\"3.0\" ry=\"1.8\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"309.6\" cy=\"32.8\" rx=\"3.0\" ry=\"1.8\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M297.3 31.7 q2.7 2.7 5.4 0\" stroke=\"#5A4636\" stroke-width=\"1.5\" fill=\"none\" stroke-linecap=\"round\"/></g><text x=\"300\" y=\"34\" text-anchor=\"middle\" font-size=\"0\" fill=\"none\">7</text></g><rect x=\"-600\" y=\"84\" width=\"1560\" height=\"56\" fill=\"#BFE3F5\"/><path class=\"s-wave\" d=\"M-640 92 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 q10 -5 20 0 t20 0 \" stroke=\"#FFFFFF\" stroke-width=\"2.2\" fill=\"none\" stroke-linecap=\"round\"/><g transform=\"translate(0 0)\"><path d=\"M120 84 h120 v-2 q-60 -10 -120 0z\" fill=\"#FBE2D8\"/></g><g transform=\"translate(160 86) scale(1.05)\"><path d=\"M-14 0 q0 -16 14 -16 q14 0 14 16z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -10 l2 -12 8 7z M12 -10 l-2 -12 -8 7z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"-4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"-7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-2.0 -5.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g><g transform=\"translate(200 86) scale(1.05)\"><path d=\"M-14 0 q0 -16 14 -16 q14 0 14 16z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-12 -10 l2 -12 8 7z M12 -10 l-2 -12 -8 7z\" fill=\"#FFE7A0\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"-4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><circle cx=\"4.0\" cy=\"-7.0\" r=\"1.4\" fill=\"#5A4636\"/><ellipse cx=\"-7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"7.2\" cy=\"-4.2\" rx=\"2.2\" ry=\"1.4\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-2.0 -5.0 q2.0 2.0 4.0 0\" stroke=\"#5A4636\" stroke-width=\"1.1\" fill=\"none\" stroke-linecap=\"round\"/></g></g><g class=\"s-heart\"><path transform=\"translate(180 22) scale(0.9)\" d=\"M0 4 c-6 -8 -16 -2 -11 6 l11 10 11 -10 c5 -8 -5 -14 -11 -6z\" fill=\"#F7A8B8\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g class=\"s-heart d2\"><path transform=\"translate(150 40) scale(0.6)\" d=\"M0 4 c-6 -8 -16 -2 -11 6 l11 10 11 -10 c5 -8 -5 -14 -11 -6z\" fill=\"#FFC9D6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g class=\"s-heart d3\"><path transform=\"translate(212 42) scale(0.6)\" d=\"M0 4 c-6 -8 -16 -2 -11 6 l11 10 11 -10 c5 -8 -5 -14 -11 -6z\" fill=\"#F48FA8\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g><g transform=\"translate(300 30)\"><circle r=\"9\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><text y=\"5\" text-anchor=\"middle\" font-size=\"13\" font-weight=\"900\" fill=\"#5A4636\" font-family=\"inherit\">7</text></g>", "bus": "<g class=\"s-drift-slow\"><g transform=\"translate(40 12) scale(1.0)\"><path d=\"M0 14 q0 -10 10 -10 q4 -8 14 -6 q10 -4 14 6 q10 0 10 10z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"21.2\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"26.8\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"19.1\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"28.9\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M22.6 10.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><rect x=\"220\" y=\"40\" width=\"26\" height=\"50\" rx=\"6\" fill=\"#D9CCF2\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"250\" y=\"24\" width=\"30\" height=\"66\" rx=\"6\" fill=\"#BFE0F2\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"284\" y=\"46\" width=\"22\" height=\"44\" rx=\"6\" fill=\"#F8C8D4\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"310\" y=\"32\" width=\"30\" height=\"58\" rx=\"6\" fill=\"#BDE7D7\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"-600\" y=\"90\" width=\"1560\" height=\"50\" fill=\"#F3E3C3\"/><path class=\"s-road\" d=\"M-600 104 h1560\" stroke=\"#FFFFFF\" stroke-width=\"3\" stroke-dasharray=\"14 12\" stroke-linecap=\"round\"/><g class=\"s-bounce\"><rect x=\"110\" y=\"58\" width=\"96\" height=\"32\" rx=\"10\" fill=\"#FFE07A\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"120\" y=\"63\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"140\" y=\"63\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><rect x=\"160\" y=\"63\" width=\"16\" height=\"10\" rx=\"3\" fill=\"#E9F6FF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"188.5\" cy=\"81.0\" r=\"1.2\" fill=\"#5A4636\"/><circle cx=\"195.5\" cy=\"81.0\" r=\"1.2\" fill=\"#5A4636\"/><ellipse cx=\"185.7\" cy=\"83.5\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"198.3\" cy=\"83.5\" rx=\"2.0\" ry=\"1.2\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M190.2 82.8 q1.8 1.8 3.5 0\" stroke=\"#5A4636\" stroke-width=\"1.0\" fill=\"none\" stroke-linecap=\"round\"/></g><circle cx=\"124\" cy=\"91\" r=\"6\" fill=\"#5A4636\"/><circle cx=\"192\" cy=\"91\" r=\"6\" fill=\"#5A4636\"/></g>", "homeward": "<g class=\"s-drift-slow\"><g transform=\"translate(40 14) scale(1.0)\"><path d=\"M0 14 q0 -10 10 -10 q4 -8 14 -6 q10 -4 14 6 q10 0 10 10z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"21.2\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"26.8\" cy=\"9.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"19.1\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"28.9\" cy=\"10.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M22.6 10.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><g class=\"s-takeoff\"><g transform=\"translate(170 60) rotate(-14)\"><path d=\"M-22 0 q0 -9 14 -9 h18 q12 0 16 9 q-4 9 -16 9 h-18 q-14 0 -14 -9z\" fill=\"#FFFFFF\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-2 -8 l-8 -12 h8 l10 12z M-2 8 l-6 9 h7 l8 -9z M-20 -4 l-6 -10 h6 l6 8z\" fill=\"#F8C8D4\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><g><circle cx=\"11.2\" cy=\"-1.0\" r=\"0.9\" fill=\"#5A4636\"/><circle cx=\"16.8\" cy=\"-1.0\" r=\"0.9\" fill=\"#5A4636\"/><ellipse cx=\"9.1\" cy=\"0.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"18.9\" cy=\"0.9\" rx=\"1.5\" ry=\"0.9\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M12.6 0.4 q1.4 1.4 2.8 0\" stroke=\"#5A4636\" stroke-width=\"0.8\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><rect x=\"-600\" y=\"92\" width=\"1560\" height=\"48\" fill=\"#F3E3C3\"/><g class=\"s-bob\"><g transform=\"translate(290 92)\"><rect x=\"-20\" y=\"-34\" width=\"40\" height=\"34\" rx=\"8\" fill=\"#FFD3B6\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M-8 -34 v-6 q0 -4 4 -4 h8 q4 0 4 4 v6\" stroke=\"#5A4636\" stroke-width=\"2.6\" fill=\"none\"/><g><circle cx=\"-3.8\" cy=\"-18.0\" r=\"1.3\" fill=\"#5A4636\"/><circle cx=\"3.8\" cy=\"-18.0\" r=\"1.3\" fill=\"#5A4636\"/><ellipse cx=\"-6.8\" cy=\"-15.4\" rx=\"2.1\" ry=\"1.3\" fill=\"#F7A8B8\" opacity=\".85\"/><ellipse cx=\"6.8\" cy=\"-15.4\" rx=\"2.1\" ry=\"1.3\" fill=\"#F7A8B8\" opacity=\".85\"/><path d=\"M-1.9 -16.1 q1.9 1.9 3.8 0\" stroke=\"#5A4636\" stroke-width=\"1.0\" fill=\"none\" stroke-linecap=\"round\"/></g></g></g><g class=\"s-heart\"><path transform=\"translate(250 40) scale(0.6)\" d=\"M0 4 c-6 -8 -16 -2 -11 6 l11 10 11 -10 c5 -8 -5 -14 -11 -6z\" fill=\"#F7A8B8\" stroke=\"#5A4636\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/></g>"};
  var FOCUS={catboat:170,van:181,train:28,river:170,shrine:212,sunrise:183,fireworks:180,anniversary:180,bus:170,homeward:200};
  function dayPage(d,i){
    var o=OOTD[i], n=i+1, isToday=parseDate(d.date).getTime()===t0.getTime(), seen={};
    var cnt={};
    /* 兩站之間的交通小框：只放真正的移動方式（車、步行、船、火車…），放在上一站的最下面，圓點才會和時間對齊 */
    var legs=d.items.map(function(it,ii){
      var tg=trTag(it.tr), prev=d.items[ii-1];
      if(it.move||!tg||tg[0]==="stay"||(prev&&prev.move)) return "";
      return '<div class="leg m-'+tg[0]+'"><span>'+tg[1]+' '+esc(it.tr)+'</span></div>';
    });
    var li=d.items.map(function(it,ii){
      var cls=it.move?"move":(it.key?"key":""), cat=catOf(it), tg=trTag(it.tr);
      cnt[cat]=(cnt[cat]||0)+1;
      var place=it.q?'<a target="_blank" rel="noopener" href="'+mapUrl(it.q)+'">'+esc(it.p)+'</a>':esc(it.p);
      var ph=PHOTO[it.p], sp=(it.q&&SPOTQ[it.q]&&!seen[SPOTQ[it.q]])?SPOTQ[it.q]:null;
      if(sp) seen[sp]=1;
      var trs=(it.tr&&it.tr!=="—")?it.tr:"";
      var stayTxt=(tg&&tg[0]==="stay")?trs:(TL.stayMin(d,ii)?"停留 "+TL.fmtStay(TL.stayMin(d,ii)):"");
      var note=(!it.move&&trs&&!tg)?trs:"";               /* 不是交通方式的備註，例如「行李直接放車上」 */
      var isMust=it.key&&(cat==="spot"||cat==="food"||cat==="shop");
      var lsp=sp?spotById(sp):null, must=(isMust&&lsp&&lsp.see&&lsp.see.length)?lsp.see[0]:"";
      return '<li'+(cls?' class="'+cls+'"':'')+' data-i="'+ii+'" data-cat="'+cat+'">'+
        (ii===0?legs[0]:'')+
        '<div class="tm">'+esc(it.t)+(it.e?'<small>– '+esc(it.e)+'</small>':'')+(it.tz===8?'<small class="tz">台灣時間</small>':'')+'</div>'+
        '<div class="it"><div class="pl">'+place+'</div>'+
        (it.move&&trs?'<div class="mvline">'+(tg?tg[1]+' ':'')+esc(trs)+'</div>':'')+
        ((isMust||it.fee||stayTxt)?'<div class="chips">'+(isMust?'<span class="must">必去</span>':'')+(it.fee?'<span class="feeb">🎟️ '+esc(it.feeT)+'</span>':'')+(stayTxt?'<span class="stay">⏳ '+esc(stayTxt.replace(/^停留 /,""))+'</span>':'')+'</div>':'')+
        (note?'<div class="trn">'+esc(note)+'</div>':'')+
        (must?'<div class="ib ib-must"><b>⭐ 必做 MUST-DO</b>'+esc(must)+'</div>':'')+
        (ph?'<div class="ib ib-photo"><b>📸 拍照 PHOTO TIPS</b>'+esc(ph)+'</div>':'')+
        (it.loc?'<div class="ib ib-loc"><b>📍 櫃台位置 WHERE</b>'+esc(it.loc)+'</div>':'')+
        (it.tip?'<div class="ib '+(it.warn?'ib-warn"><b>⚠️ 注意 CAUTION</b>':'ib-tip"><b>💡 小提醒 TIP</b>')+esc(it.tip)+'</div>':'')+
        (it.planB?'<div class="ib ib-planb"><b>☂️ 備案 PLAN B</b>'+esc(it.planB)+'</div>':'')+
        ((it.q||sp||TL.isShopStop(it))?'<div class="acts">'+(it.q?'<a class="mapb" target="_blank" rel="noopener" href="'+mapUrl(it.q)+'">📍 地圖 ↗</a>':'')+
          (sp?'<a class="story" href="#'+sp+'">📖 景點故事 →</a>':'')+(TL.isShopStop(it)?'<a class="story" href="#shop">🛒 採購清單 →</a>':'')+'</div>':'')+
        '</div>'+(legs[ii+1]||'')+'</li>';
    }).join("");
    var flt='<div class="tlf" role="group" aria-label="行程分類篩選">'+CATS.filter(function(c){return c[0]==="all"||cnt[c[0]];}).map(function(c){
      return '<button type="button" data-f="'+c[0]+'" aria-pressed="'+(c[0]==="all")+'">'+c[1].replace(/^(\S+) /,'<span class="ce" aria-hidden="true">$1</span>')+(c[0]!=="all"?'<small>'+cnt[c[0]]+'</small>':'')+'</button>';
    }).join("")+'</div>';
    var ootd='<div class="dcline"><div class="dcrow"><span class="dclab">DRESS CODE</span>'+
      '<span class="dcs">'+o.dc.map(function(c){return '<span class="sw"><i style="background:'+c[1]+'"></i>'+esc(c[0])+'</span>';}).join('<span class="plus">＋</span>')+'</span></div>'+
      (o.rule?'<div class="dcrule">👗 '+esc(o.rule)+'</div>':'')+'</div>';
    var fz=TL.fees(d), fees=fz.list;
    var feesum=fees.length?'<div class="feesum">🎟️ 今天要買門票（每人，準備現金）：'+fees.map(function(it){return esc(it.p.split(/[ ・（]/)[0])+' '+esc(it.feeT);}).join('、')+
      '｜合計約 ฿'+fz.total+'</div>':'';
    var hotel;
    if(d.hotel){
      var h=HOTELS[d.hotel];
      hotel='<div class="hotel"><div class="lab">今晚住宿</div>'+
        '<h3><a target="_blank" rel="noopener" href="'+mapUrl(h.q)+'">'+esc(h.name)+' ↗</a></h3>'+
        '<div class="st">'+(h.todo?'<span class="tag todo">待訂</span> ':'')+'訂房狀態：'+esc(h.st)+'</div>'+
        '<div class="row">'+
          '<a class="btn solid" target="_blank" rel="noopener" href="'+mapUrl("convenience store near "+(MAPQ[h.q]||h.q))+'">附近便利商店</a>'+
          '<a class="btn" target="_blank" rel="noopener" href="'+mapUrl("supermarket near "+(MAPQ[h.q]||h.q))+'">附近超市</a>'+
          (h.todo?'<a class="btn warm" target="_blank" rel="noopener" href="'+gsearch(h.q+" 訂房")+'">搜尋訂房 ↗</a>':'')+
        '</div></div>';
    } else {
      hotel='<div class="hotel"><div class="lab">今晚</div><h3>搭機返台，平安回家</h3><div class="st">22:30 抵達桃園 TPE</div></div>';
    }
    return '<section class="page" id="pg-day'+n+'" data-view="day'+n+'" hidden>'+
      '<div class="chead'+(SCENE[d.scene]?' scn':'')+'"><div class="chtx"><span class="en" aria-hidden="true">DAY <span class="b">'+n+'</span></span><h2>'+esc(d.slogan||d.title)+'</h2>'+
      (d.slogan2?'<p class="slogan2">'+esc(d.slogan2)+'</p>':'')+
      '<p class="dmeta">週'+d.w+'・'+esc(CITY[d.city].name)+(isToday?'<span class="tdy">今天</span>':'')+'</p></div>'+
      (SCENE[d.scene]?'<div class="sticker" aria-hidden="true"><svg viewBox="'+(FOCUS[d.scene]-55)+' 0 110 110" preserveAspectRatio="xMidYMid slice">'+SCENE[d.scene]+'</svg></div>':'')+'</div>'+
      '<div class="nowcard" id="now-'+i+'" hidden></div>'+
      '<div class="dash"><div class="wx" id="wx-'+i+'">'+wxHTML(d,null)+'</div>'+
      '<div class="leave"><div class="dl"><span class="dli">⏰</span>出門</div><div class="dv">'+esc(d.leave.time)+'</div>'+
      '<div class="dd">'+esc(d.leave.what)+'</div>'+(d.leave.extra?'<div class="ds">'+esc(d.leave.extra)+'</div>':'')+'</div></div>'+
      ootd+
      routeHTML(d)+'<h3 class="sub">今日行程</h3>'+feesum+flt+'<div class="tllegend"><span><i class="dk"></i>重要時間點</span><span><i class="dn"></i>一般行程</span><span><i class="dm"></i>移動中</span></div>'+'<div class="tlbox"><ol class="tl">'+li+'</ol></div>'+
      (d.side?'<div class="sideq"><div class="sqh"><span class="sqt">⭐ 支線任務</span>'+(d.sideT?'<span class="sqtime">'+esc(d.sideT)+' 之後</span>':'')+'</div><ul>'+d.side.split("、").map(function(x){return '<li>'+esc(x)+'</li>';}).join("")+'</ul></div>':'')+
      '<div class="notes"><h3>當天注意事項</h3><ul>'+d.notes.map(function(x){return '<li>'+esc(x)+'</li>';}).join("")+'</ul></div>'+
      hotel+'</section>';
  }
  document.getElementById("dayPages").innerHTML=DAYS.map(dayPage).join("");
  /* booking list */
  function tagHTML(b,done){
    if(done) return '<span class="tag okay">'+(b.doneTxt||"已訂")+'</span>';
    var t=b.tag==="okay"?"todo":b.tag;
    return '<span class="tag '+t+'">'+TAGTXT[t]+'</span>';
  }
  (function(){
    var box=document.getElementById("bookList"), html="";
    BOOK.forEach(function(b){
      var saved=store("bk-"+b.id), done=(saved==="1"||saved==="0")?saved==="1":b.tag==="okay";
      html+='<div class="bk'+(done?' done':'')+'" id="bk-'+b.id+'">'+
        '<input type="checkbox" id="cb-'+b.id+'" aria-label="完成：'+esc(b.t)+'"'+(done?' checked':'')+'>'+
        '<div class="t"><b>'+esc(b.t)+'</b> '+tagHTML(b,done)+'<small>'+esc(b.s)+'</small></div>'+
        '<div class="act">'+(b.url?'<a class="btn warm" target="_blank" rel="noopener" href="'+esc(b.url)+'">'+esc(b.btn)+' ↗</a>':'')+'</div></div>';
    });
    box.innerHTML=html;
    box.addEventListener("change",function(e){
      if(e.target.type!=="checkbox") return;
      var id=e.target.id.slice(3), row=document.getElementById("bk-"+id);
      row.classList.toggle("done",e.target.checked);
      store("bk-"+id,e.target.checked?"1":"0");
      var b=BOOK.filter(function(x){return x.id===id;})[0], tg=row.querySelector(".tag");
      if(b&&tg) tg.outerHTML=tagHTML(b,e.target.checked);
    });
  })();

  /* packing list */
  var FITGROUP={g:"每日搭配",hl:1,items:OOTD.map(function(o,i){return ["Day"+(i+1)+"（"+o.d+"）"+o.dc.map(function(c){return c[0];}).join("＋"),o.rule?"服儀："+o.rule:""];})};
  var PACK=D.lists.packing;
  PACK.push(FITGROUP);
  var box=document.getElementById("pack"), html="", total=0;
  PACK.forEach(function(gr,gi){
    html+='<div class="pgroup'+(gr.hl?' hl':'')+'"><h3>'+esc(gr.g)+'</h3>';
    gr.items.forEach(function(it,ii){
      var id="p"+gi+"-"+ii, on=store("pk-"+id)==="1"; total++;
      html+='<label for="'+id+'"'+(on?' class="done"':'')+'><input type="checkbox" id="'+id+'"'+(on?' checked':'')+'><span>'+esc(it[0])+(it[1]?'<small>'+esc(it[1])+'</small>':'')+'</span></label>';
    });
    html+='</div>';
  });
  box.innerHTML=html;
  function upd(){
    var n=box.querySelectorAll("input:checked").length;
    document.getElementById("packNum").textContent=n+" / "+total+" 已備妥";
    document.getElementById("meter").style.width=(total?n/total*100:0)+"%";
  }
  box.addEventListener("change",function(e){
    var cb=e.target; if(cb.type!=="checkbox") return;
    cb.parentNode.classList.toggle("done",cb.checked); store("pk-"+cb.id,cb.checked?"1":"0"); upd();
  });
  document.getElementById("packReset").addEventListener("click",function(){
    box.querySelectorAll("input").forEach(function(cb){ cb.checked=false; cb.parentNode.classList.remove("done"); store("pk-"+cb.id,"0"); }); upd();
  });
  upd();


  /* ---------- shopping list ---------- */

  var SHOPICON={
    seaweed:'<rect x="9" y="8" width="30" height="34" rx="5" fill="#2F6B3F"/><rect x="13" y="14" width="22" height="16" rx="2" fill="#1C3D27"/><path d="M15 22h18M15 26h18" stroke="#3E8A52" stroke-width="1.5"/><rect x="13" y="33" width="22" height="5" rx="2" fill="#F6C431"/>',
    squid:'<rect x="9" y="7" width="30" height="36" rx="5" fill="#E2573A"/><path d="M24 13c-6 0-8 6-8 10h16c0-4-2-10-8-10z" fill="#FBE3C8"/><path d="M17 24l-2 9M21 24l-1 10M24 24v10M27 24l1 10M31 24l2 9" stroke="#FBE3C8" stroke-width="2" stroke-linecap="round"/>',
    tea:'<path d="M13 12h22l-3 28H16z" fill="#E06A2C"/><rect x="11" y="8" width="26" height="6" rx="2" fill="#B5461C"/><circle cx="24" cy="26" r="6" fill="#FFF3DF"/><path d="M21 26c2-3 4-3 6 0" stroke="#B5461C" stroke-width="1.5" fill="none"/>',
    milk:'<rect x="10" y="9" width="28" height="32" rx="5" fill="#FFFFFF" stroke="#8EC3E6" stroke-width="2"/><circle cx="18" cy="21" r="4" fill="#F4EEDC"/><circle cx="29" cy="21" r="4" fill="#F4EEDC"/><circle cx="23" cy="31" r="4" fill="#F4EEDC"/><rect x="10" y="9" width="28" height="6" rx="3" fill="#8EC3E6"/>',
    mango:'<path d="M14 30c-2-10 6-19 16-17 7 2 7 11 2 18-5 7-16 8-18-1z" fill="#F5B731"/><path d="M28 13c1-3 4-4 6-3" stroke="#4E8A5E" stroke-width="2.5" fill="none" stroke-linecap="round"/><ellipse cx="21" cy="24" rx="3" ry="5" fill="#FFD66B" transform="rotate(-30 21 24)"/>',
    sticks:'<rect x="11" y="16" width="26" height="26" rx="3" fill="#D9473F"/><path d="M15 16V6M19 16V5M23 16V7M27 16V5M31 16V6" stroke="#E7B36A" stroke-width="2.5" stroke-linecap="round"/><path d="M15 9V6M19 8V5M23 10V7M27 8V5M31 9V6" stroke="#6B3E22" stroke-width="2.5" stroke-linecap="round"/><rect x="15" y="25" width="18" height="8" rx="2" fill="#FFFFFF" opacity=".85"/>',
    nuts:'<rect x="10" y="9" width="28" height="33" rx="6" fill="#F0A93B"/><ellipse cx="19" cy="25" rx="4" ry="6" fill="#C98A4B"/><ellipse cx="29" cy="25" rx="4" ry="6" fill="#C98A4B"/><ellipse cx="24" cy="33" rx="4" ry="5" fill="#B47A3E"/>',
    plum:'<rect x="10" y="9" width="28" height="33" rx="6" fill="#7A3E8F"/><circle cx="24" cy="26" r="8" fill="#C0485E"/><path d="M24 18c1-3 3-4 5-4" stroke="#4E8A5E" stroke-width="2" fill="none"/>',
    mascara:'<rect x="21" y="6" width="6" height="15" rx="2" fill="#2B2B2B"/><rect x="19" y="20" width="10" height="23" rx="3" fill="#E36A92"/><path d="M22 8h4M22 11h4M22 14h4" stroke="#777" stroke-width="1"/>',
    sun:'<rect x="16" y="13" width="16" height="29" rx="4" fill="#FFFFFF" stroke="#8EC3E6" stroke-width="2"/><rect x="19" y="6" width="10" height="8" rx="2" fill="#2F5DA8"/><circle cx="24" cy="28" r="5" fill="#F6C431"/>',
    powder:'<ellipse cx="24" cy="30" rx="16" ry="9" fill="#E9D3BE"/><ellipse cx="24" cy="27" rx="16" ry="9" fill="#F7E6D4"/><ellipse cx="24" cy="27" rx="10" ry="5" fill="#FFFFFF"/><path d="M8 22c0-8 32-8 32 0" fill="#C9A98A"/>',
    bottle:'<rect x="15" y="15" width="18" height="27" rx="5" fill="#C9B6E4"/><rect x="20" y="7" width="8" height="9" rx="2" fill="#7C5CB5"/><rect x="18" y="24" width="12" height="10" rx="2" fill="#FFFFFF" opacity=".8"/>',
    balm:'<path d="M13 10h22l-4 32H17z" fill="#FFFFFF" stroke="#C8383F" stroke-width="2"/><rect x="12" y="6" width="24" height="6" rx="2" fill="#C8383F"/><rect x="17" y="21" width="14" height="9" rx="2" fill="#C8383F"/>',
    inhaler:'<rect x="19" y="5" width="10" height="38" rx="5" fill="#2E8FB8"/><rect x="19" y="20" width="10" height="9" fill="#FFFFFF"/><rect x="21" y="5" width="6" height="6" rx="3" fill="#BFE0F2"/>',
    jar:'<rect x="12" y="18" width="24" height="22" rx="5" fill="#4E8A5E"/><rect x="10" y="12" width="28" height="8" rx="3" fill="#2F6B3F"/><rect x="16" y="25" width="16" height="8" rx="2" fill="#E8F4E2"/>',
    pills:'<rect x="9" y="12" width="30" height="26" rx="4" fill="#FFFFFF" stroke="#8C8174" stroke-width="2"/><path d="M24 18v14M17 25h14" stroke="#C8383F" stroke-width="4" stroke-linecap="round"/>',
    shoe:'<path d="M7 30c0-6 4-12 9-12 3 0 4 4 9 5l11 3c4 1 6 3 6 6v3H7z" fill="#F2B8C6"/><rect x="7" y="34" width="35" height="5" rx="2" fill="#8A5A33"/>',
    gem:'<path d="M12 18l6-8h12l6 8-12 20z" fill="#BFE0F2" stroke="#2F5DA8" stroke-width="2" stroke-linejoin="round"/><path d="M12 18h24M18 10l6 28 6-28" stroke="#2F5DA8" stroke-width="1.5" fill="none"/>',
    basket:'<path d="M8 20h32l-4 20H12z" fill="#E7B36A"/><path d="M15 20l5-10M33 20l-5-10" stroke="#8A5A33" stroke-width="2.5" stroke-linecap="round"/><rect x="18" y="13" width="6" height="9" rx="1" fill="#C8383F"/><circle cx="29" cy="17" r="4" fill="#F6C431"/>',
    shirt:'<path d="M17 8l-9 6 4 7 4-2v21h16V19l4 2 4-7-9-6c-1 3-4 5-7 5s-6-2-7-5z" fill="#2F5DA8"/>',
    bag:'<rect x="10" y="17" width="28" height="24" rx="3" fill="#C8701A"/><path d="M17 17v-4a7 7 0 0 1 14 0v4" stroke="#8A5A33" stroke-width="3" fill="none"/>',
    gift:'<rect x="9" y="19" width="30" height="21" rx="3" fill="#E36A92"/><rect x="7" y="14" width="34" height="7" rx="2" fill="#F2B8C6"/><path d="M24 14v26" stroke="#F6C431" stroke-width="4"/><path d="M24 14c-4-6-10-6-9-1s9 1 9 1c4-6 10-6 9-1s-9 1-9 1" fill="none" stroke="#F6C431" stroke-width="2.5"/>'
  };
  var SHOPPIC=D.lists.shopPhoto;
  function shopThumb(name,mine,note){
    var p=SHOPPIC[name]||["gift",mine?name:""];
    if(p[2]) return '<button type="button" class="sthw" data-zoom="'+esc(p[3]||p[2])+'" data-cap="'+esc(name)+'" data-note="'+esc(note||"")+'" aria-label="放大 '+esc(name)+' 的照片"><img class="sth sthimg" src="'+esc(p[2])+'" alt="" loading="lazy"><i aria-hidden="true">🔍</i></button>';
    return '<svg class="sth" viewBox="0 0 48 48" aria-hidden="true">'+(SHOPICON[p[0]]||SHOPICON.gift)+'</svg>';
  }
  function shopPhoto(name,mine){
    var p=SHOPPIC[name], q=p?p[1]:(mine?name:"");
    return q?'<a class="sph" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&amp;q='+encodeURIComponent(q)+'">📷 更多照片 ↗</a>':'';
  }
  var SHOP=D.lists.shopping;
  (function(){
    var box=document.getElementById("shopList"); if(!box) return;
    function custom(){ try{ return JSON.parse(store("shop-custom")||"[]")||[]; }catch(e){ return []; } }
    /* 地點篩選：把「7-11・Big C」拆開，相近的店歸成同一類 */
    var PLACES=[["7-11",/7-11/],["Big C",/Big C/],["藥妝店",/藥妝|Watsons|Boots|Eveandboy/],["超市",/超市/],["伴手禮店",/伴手禮|OTOP/],["Donki",/Donki/],["King Power",/King Power/],["Mayalens",/Mayalens/],["大城",/大城/],["其他",/IG|^其他$/]];
    var shopF="all", fbar=document.getElementById("shopFilter");
    function placesOf(w){ return PLACES.filter(function(p){ return p[1].test(w||""); }).map(function(p){ return p[0]; }); }
    function paintFilter(){
      if(!fbar) return; var cnt={}, all=0;
      SHOP.forEach(function(gr){ gr.items.forEach(function(it){ all++; placesOf(it[2]).forEach(function(p){ cnt[p]=(cnt[p]||0)+1; }); }); });
      fbar.innerHTML=[["all","全部",all]].concat(PLACES.filter(function(p){return cnt[p[0]];}).map(function(p){return [p[0],p[0],cnt[p[0]]];})).map(function(c){
        return '<button type="button" data-sf="'+esc(c[0])+'" aria-pressed="'+(shopF===c[0])+'">'+esc(c[1])+' <small>'+c[2]+'</small></button>'; }).join("");
    }
    function applyFilter(){
      box.querySelectorAll(".pgroup").forEach(function(g){
        var any=0; g.querySelectorAll("label.sit").forEach(function(l){ var ok=shopF==="all"||(l.getAttribute("data-pl")||"").split("|").indexOf(shopF)>=0; l.hidden=!ok; if(ok) any=1; });
        g.hidden=!any;
      });
    }
    if(fbar) fbar.addEventListener("click",function(e){
      var b=e.target.closest("button[data-sf]"); if(!b) return;
      shopF=b.getAttribute("data-sf"); fbar.querySelectorAll("button").forEach(function(x){ x.setAttribute("aria-pressed",x===b?"true":"false"); }); applyFilter();
    });
    function render(){
      var html="", total=0, groups=SHOP.slice(), cu=custom();
      if(cu.length) groups.push({g:"🎁 自己加的",mine:1,items:cu.map(function(t){return [t,"","",""];})});
      groups.forEach(function(gr,gi){
        html+='<div class="pgroup'+(gr.hl?' hl':'')+'"><h3>'+esc(gr.g)+'</h3>';
        gr.items.forEach(function(it,ii){
          var id=gr.mine?"sc-"+ii:"s"+gi+"-"+ii, on=store("sh-"+(gr.mine?"c:"+it[0]:id))==="1"; total++;
          html+='<label class="sit'+(on?' done':'')+'" for="'+id+'" data-pl="'+esc(placesOf(it[2]).join("|"))+'"><input type="checkbox" id="'+id+'" data-k="'+esc(gr.mine?"c:"+it[0]:id)+'"'+(on?' checked':'')+'>'+shopThumb(it[0],gr.mine,it[1])+'<span>'+esc(it[0])+
            (it[5]?'<span class="dg">'+esc(it[5])+'</span>':'')+
            (it[3]?'<span class="pr">'+esc(it[3])+'</span>':'')+(it[2]?'<span class="wh">'+esc(it[2])+'</span>':'')+(it[4]?'<span class="wh ck">'+esc(it[4])+'</span>':'')+
            (gr.mine?'<button type="button" class="del" data-del="'+ii+'" aria-label="刪除 '+esc(it[0])+'">✕</button>':'')+
            ((it[1]&&!SHOPPIC[it[0]])?'<small>'+esc(it[1])+'</small>':'')+shopPhoto(it[0],gr.mine)+'</span></label>';
        });
        html+='</div>';
      });
      box.innerHTML=html; box._total=total; upd(); applyFilter();
    }
    function upd(){
      var n=box.querySelectorAll("input:checked").length, t=box._total||0;
      document.getElementById("shopNum").textContent=n+" / "+t+" 已買";
      document.getElementById("shopMeter").style.width=(t?n/t*100:0)+"%";
    }
    box.addEventListener("change",function(e){
      var cb=e.target; if(cb.type!=="checkbox") return;
      cb.parentNode.classList.toggle("done",cb.checked); store("sh-"+cb.getAttribute("data-k"),cb.checked?"1":"0"); upd();
    });
    var lb=document.getElementById("lightbox");
    function lbClose(){ lb.hidden=true; document.body.classList.remove("lbopen"); }
    lb.addEventListener("click",function(e){ if(e.target===lb||e.target.closest(".lbx")) lbClose(); });
    document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&!lb.hidden) lbClose(); });
    box.addEventListener("click",function(e){
      var z=e.target.closest&&e.target.closest("[data-zoom]");
      if(z){ e.preventDefault(); lb.querySelector("img").src=z.getAttribute("data-zoom"); var fc=lb.querySelector("figcaption"), nt=z.getAttribute("data-note"); fc.innerHTML="<b>"+esc(z.getAttribute("data-cap"))+"</b>"+(nt?"<span>"+esc(nt)+"</span>":"");
        lb.hidden=false; document.body.classList.add("lbopen"); lb.querySelector(".lbx").focus(); return; }
      var d=e.target.closest&&e.target.closest("[data-del]"); if(!d) return;
      e.preventDefault(); var cu=custom(); cu.splice(+d.getAttribute("data-del"),1); store("shop-custom",JSON.stringify(cu)); render();
    });
    document.getElementById("shopAdd").addEventListener("submit",function(e){
      e.preventDefault(); var inp=document.getElementById("shopIn"), v=inp.value.trim(); if(!v) return;
      var cu=custom(); cu.push(v); store("shop-custom",JSON.stringify(cu)); inp.value=""; render();
    });
    document.getElementById("shopReset").addEventListener("click",function(){
      box.querySelectorAll("input").forEach(function(cb){ store("sh-"+cb.getAttribute("data-k"),"0"); }); render();
    });
    paintFilter(); render();
  })();

  /* phrases: k = "s" 陳述句、"q" 問句、"" 不加句尾 */
  var PH=D.lists.phrases;
  var SEX=D.lists.phraseVoice;
  var sex="f"; try{ if(localStorage.getItem("thai-sex")==="m") sex="m"; }catch(e){}
  var play='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5L13 8L4 13.5Z" fill="currentColor"/></svg>';
  function build(p){
    var S=SEX[sex], th=p[1].replace("{I}",S.I[0]), rm=p[2].replace("{Ir}",S.I[1]), cn=p[3].replace("{Ic}",S.I[2]);
    var pt=p[4]?S[p[4]]:null;
    return {say:th+(pt?pt[0]:""),
      th:esc(th)+(pt?'<span class="pt">'+pt[0]+'</span>':''),
      rm:esc(rm)+(pt?' <span class="pt">'+pt[1]+'</span>':''),
      cn:esc(cn)+(pt?' <span class="pt">'+pt[2]+'</span>':'')};
  }
  var tbody=document.getElementById("phrases");
  function renderPH(){
    tbody.innerHTML=PH.map(function(p,i){
      if(p.length===1) return '<tr class="phg"><th colspan="5" scope="colgroup">'+esc(p[0].slice(1))+'</th></tr>';
      var b=build(p);
      return '<tr><td class="zh">'+esc(p[0])+'</td><td class="th" lang="th">'+b.th+'</td><td class="rm">'+b.rm+'</td><td class="cn">'+b.cn+'</td>'+
        '<td><button class="say" type="button" data-i="'+i+'" aria-label="播放「'+esc(p[0])+'」的泰語發音">'+play+'</button></td></tr>';
    }).join("");
    document.getElementById("sexNote").innerHTML=SEX[sex].note;
    var f=document.getElementById("sexF"), m=document.getElementById("sexM");
    f.classList.toggle("on",sex==="f"); m.classList.toggle("on",sex==="m");
    f.setAttribute("aria-pressed",sex==="f"); m.setAttribute("aria-pressed",sex==="m");
  }
  document.getElementById("sexF").addEventListener("click",function(){ sex="f"; try{localStorage.setItem("thai-sex","f");}catch(e){} renderPH(); });
  document.getElementById("sexM").addEventListener("click",function(){ sex="m"; try{localStorage.setItem("thai-sex","m");}catch(e){} renderPH(); });
  renderPH();
  tbody.addEventListener("click",function(e){
    var b=e.target.closest(".say"); if(!b) return;
    try{
      var u=new SpeechSynthesisUtterance(build(PH[+b.dataset.i]).say);
      u.lang="th-TH"; u.rate=0.8;
      var v=(speechSynthesis.getVoices()||[]).filter(function(x){return /^th/i.test(x.lang);})[0];
      if(v) u.voice=v;
      speechSynthesis.cancel(); speechSynthesis.speak(u);
    }catch(err){}
  });

  /* copy buttons */
  document.querySelectorAll("[data-copy]").forEach(function(b){
    b.addEventListener("click",function(){
      var t=b.getAttribute("data-copy");
      function ok(){ b.textContent="已複製"; setTimeout(function(){ b.textContent="複製"; },1500); }
      try{
        navigator.clipboard.writeText(t).then(ok,function(){ sel(b); });
      }catch(e){ sel(b); }
    });
  });
  function sel(b){
    var n=b.parentNode.querySelector(".num"); if(!n) return;
    var r=document.createRange(); r.selectNodeContents(n);
    var s=window.getSelection(); s.removeAllRanges(); s.addRange(r);
    b.textContent="已選取，請長按複製";
  }


  /* ---------- 景點故事與必吃清單（資料來自 data/content.json） ---------- */
  (function(){
    var C=D.content;
    document.getElementById("spotsList").innerHTML=C.spots.map(function(r){
      return '<div class="region">'+esc(r.region)+'</div>\n  <div class="spots">'+r.spots.map(function(c){
        return '<article class="spot" id="spot-'+c.id+'"><div class="pic">'+c.ill+'</div><div class="body">'+
          '<div class="day">'+esc(c.day)+'</div><h3>'+esc(c.title)+'<small>'+esc(c.sub)+'</small></h3>'+
          (c.fee?'<div class="fee'+(c.free?' free':'')+'">🎟️ '+esc(c.fee)+'</div>':'')+
          '<h4>由來</h4><p>'+esc(c.origin)+'</p><h4>必看重點</h4><ul class="see">'+c.see.map(function(x){return '<li>'+esc(x)+'</li>';}).join("")+'</ul>'+
          '<h4>怎麼玩</h4><div class="tip'+(c.warn?' warn':'')+'">'+esc(c.howto)+'</div>'+
          '<div class="links">'+c.links.map(function(l){return '<a class="btn'+(l.cls?' '+l.cls:'')+'" target="_blank" rel="noopener" href="'+esc(l.href)+'">'+esc(l.label)+' ↗</a>';}).join("")+'</div>'+
          '<div class="src">'+(c.sources.length?'資料來源：'+c.sources.map(function(x){return '<a target="_blank" rel="noopener" href="'+esc(x.href)+'">'+esc(x.label)+' ↗</a>';}).join(""):esc(c.srcNote||""))+'</div>'+
          '</div></article>';
      }).join("\n")+'</div>';
    }).join("\n");
    document.getElementById("foodList").innerHTML=C.food.map(function(f){
      return '<div class="m"><div class="day">'+esc(f.when)+'</div><h4>'+esc(f.name)+'</h4><p>'+esc(f.text)+'</p></div>';
    }).join("");
  })();
  /* ---------- 日期文字連到當天行程頁 ---------- */
  function dayIdxByMD(t){
    var m=/(\d\d)\/(\d\d)/.exec(t); if(!m) return -1;
    for(var k=0;k<DAYS.length;k++){ if(md(DAYS[k].date)===m[1]+"/"+m[2]) return k; }
    return -1;
  }
  document.querySelectorAll(".spot .day, .mini .day").forEach(function(el){
    var k=dayIdxByMD(el.textContent); if(k<0) return;
    el.innerHTML='<a class="daylink" href="#day'+(k+1)+'">'+esc(el.textContent)+'・DAY '+(k+1)+' →</a>';
  });

  /* ---------- pages, table of contents, router ---------- */
  var PAGES=[{v:"toc",t:"封面・目錄"},{v:"todo",t:"航班與訂位"},{v:"packing",t:"行李清單"},
    {v:"culture",t:"泰國文化與禮儀"},{v:"thai",t:"常用泰語"},{v:"help",t:"入境與緊急資訊"}];
  DAYS.forEach(function(d,i){ PAGES.push({v:"day"+(i+1),t:"DAY "+(i+1)+"・"+md(d.date)+" "+d.title,day:i}); });
  PAGES.push({v:"spots",t:"特色景點"},{v:"food",t:"必吃清單"},{v:"shop",t:"採購清單"},{v:"pose",t:"拍照姿勢參考"});
  function idxOf(v){ for(var k=0;k<PAGES.length;k++){ if(PAGES[k].v===v) return k; } return -1; }

  var GROUPS=[
    {c:"g-before",zh:"行前準備",v:["todo","packing"],sub:{todo:"機票、住宿、交通預訂進度",packing:"打勾清單＋每日搭配"}},
    {c:"g-know",zh:"出發預備",v:["culture","thai","help"],sub:{culture:"寺廟禮儀、買酒時段、小費",thai:"女生版／男生版，可聽發音、五聲調",help:"TDAC 入境卡、緊急電話"}},
    {c:"g-daily",zh:"每日行程・穿搭・拍照",v:PAGES.filter(function(p){return p.day!=null;}).map(function(p){return p.v;})},
    {c:"g-eat",zh:"景點・美食・購物・拍照",v:["spots","food","shop","pose"],sub:{pose:"10 個雙人姿勢＋適合的景點",spots:"15 個景點的故事與插圖",food:"大城河蝦、船麵、Jek Pia",shop:"50 樣商品，可依購買地點篩選"}}
  ];
  document.getElementById("tocGrid").innerHTML=GROUPS.map(function(g){
    return '<div class="tg '+g.c+'"><h3>'+g.zh+'</h3>'+g.v.map(function(v){
      var k=idxOf(v), p=PAGES[k], nm;
      if(p.day!=null){
        var d=DAYS[p.day], today=parseDate(d.date).getTime()===t0.getTime();
        nm='<span class="dn">DAY '+(p.day+1)+'</span>'+md(d.date)+'（'+d.w+'）'+(today?'<span class="tdy">今天</span>':'')+'<small>'+esc(d.title)+'</small>';
      } else {
        nm=esc(p.t)+(g.sub&&g.sub[v]?'<small>'+esc(g.sub[v])+'</small>':'');
      }
      return '<a href="#'+v+'"><span class="nm">'+nm+'</span><span class="dots"></span><span class="pg">p.'+(k+1)+'</span></a>';
    }).join("")+'</div>';
  }).join("");

  /* 頁底的上一頁／下一頁卡片已拿掉：上方列的 ‹ › 就能翻頁 */

  var curIdx=0;
  function defaultIdx(){
    for(var k=0;k<PAGES.length;k++){
      if(PAGES[k].day!=null && parseDate(DAYS[PAGES[k].day].date).getTime()===t0.getTime()) return k;
    }
    return 0;
  }
  function show(hash,anim){
    var v=hash||"", target=null;
    if(/^spot-/.test(v)){ target=v; v="spots"; }
    var k=idxOf(v); if(k<0) k=defaultIdx();
    curIdx=k;
    document.querySelectorAll(".page").forEach(function(pg){ pg.hidden=(pg.getAttribute("data-view")!==PAGES[k].v); });
    var pg=document.getElementById("pg-"+PAGES[k].v);
    if(anim){ pg.classList.remove("turn"); void pg.offsetWidth; pg.classList.add("turn"); }
    var dm=/^day(\d+)$/.exec(PAGES[k].v);
    document.getElementById("curName").textContent=dm?DAYS[+dm[1]-1].title:PAGES[k].t;
    paintStrip(PAGES[k].v);
    paintTabs(PAGES[k].v);
    document.getElementById("curNo").textContent="p."+(k+1)+" / "+PAGES.length;
    var pb=document.getElementById("prevB"), nb=document.getElementById("nextB");
    pb.classList.toggle("off",k===0); nb.classList.toggle("off",k===PAGES.length-1);
    pb.href="#"+(PAGES[k-1]||PAGES[0]).v; nb.href="#"+(PAGES[k+1]||PAGES[k]).v;
    if(target){
      var t=document.getElementById(target);
      setTimeout(function(){ if(t) t.scrollIntoView({block:"start"}); },40);
    } else { window.scrollTo(0,0); }
  }
  window.addEventListener("hashchange",function(){ show(location.hash.slice(1),true); });
  window.addEventListener("hashchange",function(){ setTimeout(initRealMaps,120); });
  setTimeout(initRealMaps,400);
  document.addEventListener("keydown",function(e){
    if(e.altKey||e.ctrlKey||e.metaKey) return;
    var tg=e.target&&e.target.tagName; if(tg==="INPUT"||tg==="TEXTAREA"||tg==="SELECT") return;
    if(e.key==="ArrowRight"&&PAGES[curIdx+1]) location.hash=PAGES[curIdx+1].v;
    if(e.key==="ArrowLeft"&&PAGES[curIdx-1]) location.hash=PAGES[curIdx-1].v;
  });
  show(location.hash.slice(1),false);


  /* ---------- DAY 切換列（固定在上方） ---------- */
  (function(){
    var bar=document.querySelector(".bar"); if(!bar) return;
    var nav=document.createElement("nav"); nav.className="dstrip"; nav.id="dstrip"; nav.setAttribute("aria-label","切換天數"); nav.hidden=true;
    nav.innerHTML='<div class="wrap">'+DAYS.map(function(d,i){
      return '<a href="#day'+(i+1)+'" data-d="'+(i+1)+'"><span>DAY</span><b>'+(i+1)+'</b><small>'+md(d.date)+'</small></a>';
    }).join("")+'</div>';
    bar.appendChild(nav);
    var cur=document.querySelector(".page:not([hidden])"); if(cur) setTimeout(function(){ paintStrip(cur.getAttribute("data-view")); },0);
  })();
  function paintStrip(v){
    var nav=document.getElementById("dstrip"); if(!nav) return;
    var m=/^day(\d+)$/.exec(v||""); nav.hidden=!m;
    var n=nowInfo(), today=n.di>=0?n.di+1:0;
    nav.querySelectorAll("a").forEach(function(a){
      var k=+a.getAttribute("data-d"); a.classList.toggle("on",!!m&&k===+m[1]); a.classList.toggle("today",k===today);
      if(m&&k===+m[1]){ a.setAttribute("aria-current","page"); var w=nav.querySelector(".wrap"); w.scrollLeft=Math.max(0,a.offsetLeft-w.clientWidth/2+a.offsetWidth/2); } else a.removeAttribute("aria-current");
    });
  }
  /* ---------- 底部導覽列 ---------- */
  function paintTabs(v){
    var bar=document.getElementById("tabbar"); if(!bar) return;
    var n=nowInfo(), today=n.di>=0?n.di+1:0;
    var t=document.getElementById("tabToday");
    /* 旅途中跳到今天；出發前和回國後打開 Day 1 */
    t.setAttribute("href","#day"+(today||1));
    t.classList.toggle("live",!!today);
    var key=/^day\d+$/.test(v||"")?"today":v;
    bar.querySelectorAll("a").forEach(function(a){
      var on=a.getAttribute("data-tab")===key;
      a.classList.toggle("on",on);
      if(on) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current");
    });
  }
  /* ---------- now: what to do right now (Bangkok time) ---------- */
  var pad2=TL.pad2;
  var toMin=TL.toMin;
  var itMin=TL.itMin;
  var fmtDur=TL.fmtDur;
  function nowInfo(){ return TL.nowInfo(DAYS); }
  function nowCard(n,onToc){
    var its=DAYS[n.di].items;
    var h='<div class="nh"><span class="nt">⏰ 現在 '+pad2(n.b.h)+':'+pad2(n.b.mi)+'</span><small>曼谷時間・Day '+(n.di+1)+'・'+esc(DAYS[n.di].title)+'</small></div>';
    if(n.cur>=0){ var c=its[n.cur]; h+='<div class="nrow cur"><span class="nl">進行中</span><b>'+esc(c.p)+'</b>'+(c.e?'<small>到 '+esc(c.e)+'</small>':'')+(c.tip?'<small>'+esc(c.tip)+'</small>':'')+'</div>'; }
    if(n.next>=0){
      var x=its[n.next], left=itMin(x)-n.nm;
      h+='<div class="nrow nx"><span class="nl">'+(n.cur<0?'第一站':'下一站')+'</span><b>'+esc(x.p)+'</b>'+
        '<small>'+esc(x.t)+(x.tz===8?'（台灣時間）':'')+'・還有 '+fmtDur(left)+'</small>'+
        ((x.tr&&x.tr!=="—")?'<small>'+esc(x.tr)+'</small>':'')+'</div>';
    } else h+='<div class="nrow done">這是今天最後一站，玩得開心、早點休息 🌙</div>';
    h+='<div class="nact">'+(onToc?'<a class="btn solid" href="#day'+(n.di+1)+'">打開今天 Day '+(n.di+1)+' →</a>':'<button type="button" class="btn solid" data-jump="1">跳到進行中 ↓</button>')+
      ((n.next>=0&&its[n.next].q)?'<a class="btn" target="_blank" rel="noopener" href="'+mapUrl(its[n.next].q)+'">下一站地圖 ↗</a>':'')+'</div>';
    return h;
  }
  function prepState(){ try{ return JSON.parse(store("prep-v1")||"{}")||{}; }catch(e){ return {}; } }
  function updateNow(){
    var n=nowInfo(), toc=document.getElementById("nowToc");
    document.querySelectorAll("ol.tl li.now,ol.tl li.next").forEach(function(li){ li.classList.remove("now","next"); });
    document.querySelectorAll(".nowcard").forEach(function(c){ c.hidden=true; });
    if(n.di<0){
      var b=n.b, dd=Math.round((parseDate(DAYS[0].date)-new Date(b.y,b.mo,b.d))/86400000);
      if(toc&&dd>0){
        var st=prepState(), tot=document.querySelectorAll("#prep .step").length, done=0;
        document.querySelectorAll("#prep .step").forEach(function(s){ if(st[s.getAttribute("data-s")]) done++; });
        toc.innerHTML='<div class="nh"><span class="nt">🛂 出發前準備</span><small>已完成 '+done+' / '+tot+' 項</small></div>'+
          '<div class="prog"><i style="width:'+(tot?Math.round(done/tot*100):0)+'%"></i></div>'+
          '<div class="nrow done">'+(done>=tot?'都準備好了，出發吧！':(dd<=3?'TDAC 已經可以填了，記得用官網！':'簽證、TDAC 入境卡、要帶的文件，一步一步列好了。'))+'</div>'+
          '<div class="nact"><a class="btn solid" href="#help">打開準備步驟 →</a></div>';
        toc.hidden=false;
      }
      return;
    }
    var pg=document.getElementById("pg-day"+(n.di+1)), lis=pg?pg.querySelectorAll("ol.tl li"):[];
    if(n.cur>=0&&lis[n.cur]) lis[n.cur].classList.add("now");
    if(n.next>=0&&lis[n.next]) lis[n.next].classList.add("next");
    var c=document.getElementById("now-"+n.di); if(c){ c.innerHTML=nowCard(n,false); c.hidden=false; }
    if(toc){ toc.innerHTML=nowCard(n,true); toc.hidden=false; }
  }
  /* prep steps (help page) */
  (function(){
    var box=document.getElementById("prep"); if(!box) return;
    function paint(){
      var st=prepState(), steps=box.querySelectorAll(".step"), done=0;
      steps.forEach(function(s){ var k=s.getAttribute("data-s"), on=!!st[k]; s.classList.toggle("done",on); s.querySelector("input").checked=on; if(on) done++; });
      document.getElementById("prepBar").style.width=Math.round(done/steps.length*100)+"%";
      document.getElementById("prepCount").textContent="已完成 "+done+" / "+steps.length+(done===steps.length?"・全部準備好了 🎉":"");
    }
    box.addEventListener("change",function(e){
      var s=e.target.closest(".step"); if(!s) return;
      var st=prepState(); st[s.getAttribute("data-s")]=e.target.checked?1:0; store("prep-v1",JSON.stringify(st)); paint(); updateNow();
    });
    paint();
  })();
  /* timeline filters + jump to "now" */
  document.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest(".tlf:not(.shf) button");
    if(b){
      var bar=b.parentNode, f=b.getAttribute("data-f"), ol=bar.closest(".page").querySelector("ol.tl");
      bar.querySelectorAll("button").forEach(function(x){ x.setAttribute("aria-pressed",x===b?"true":"false"); });
      ol.querySelectorAll("li").forEach(function(li){ li.hidden=(f!=="all"&&li.getAttribute("data-cat")!==f); });
      return;
    }
    var j=e.target.closest&&e.target.closest("[data-jump]");
    if(j){
      var pg=j.closest(".page"), li=pg&&(pg.querySelector("ol.tl li.now")||pg.querySelector("ol.tl li.next"));
      if(li){ var bar2=pg.querySelector(".tlf button[data-f='all']"); if(bar2) bar2.click(); li.scrollIntoView({behavior:RM?"auto":"smooth",block:"center"}); }
    }
  });
  updateNow();
  setInterval(updateNow,60000);
  document.addEventListener("visibilitychange",function(){ if(!document.hidden) updateNow(); });
  /* add to home screen (works on the GitHub Pages copy) */
  (function(){
    var h=location.hostname, ok=location.protocol==="https:"&&/github\.io$/.test(h);
    var btn=document.getElementById("installBtn"), note=document.getElementById("appNote");
    if(ok){
      [["manifest","manifest.webmanifest"],["apple-touch-icon","icons/apple-touch-icon.png"]].forEach(function(x){
        var l=document.createElement("link"); l.rel=x[0]; l.href=x[1]; document.head.appendChild(l); });
      if("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function(){});
      if(note) note.textContent="照上面的步驟加到主畫面就好；之後從主畫面圖示打開，就像 App 一樣。";
    }
    var dp=null;
    window.addEventListener("beforeinstallprompt",function(e){ e.preventDefault(); dp=e; if(btn) btn.hidden=false; });
    if(btn) btn.addEventListener("click",function(){ if(!dp) return; dp.prompt(); dp=null; btn.hidden=true; });
    if((window.matchMedia&&window.matchMedia("(display-mode: standalone)").matches)||navigator.standalone){ if(note) note.textContent="妳現在就是從主畫面打開的 👍"; }
  })();
  /* countdown */
  (function(){
    var start=parseDate("2026-12-25"), end=parseDate("2027-01-03"), d=Math.round((start-t0)/86400000);
    var el=document.getElementById("count"); if(!el) return;
    if(d>0){ document.getElementById("countN").textContent=d; }
    else if(t0<=end){ el.innerHTML="旅程進行中，第 <b>"+(Math.round((t0-start)/86400000)+1)+"</b> 天"; }
    else { el.textContent="旅程已結束，歡迎回家"; }
  })();
  /* live forecast (works when hosted, e.g. GitHub Pages; falls back to averages) */
  var groups={};
  DAYS.forEach(function(d,i){
    var diff=Math.round((parseDate(d.date)-t0)/86400000);
    if(diff<0||diff>15) return;
    (groups[d.city]=groups[d.city]||[]).push(i);
  });
  Object.keys(groups).forEach(function(k){
    var c=CITY[k], idx=groups[k];
    var s=DAYS[idx[0]].date, e=DAYS[idx[idx.length-1]].date;
    var url="https://api.open-meteo.com/v1/forecast?latitude="+c.lat+"&longitude="+c.lon+
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FBangkok&start_date="+s+"&end_date="+e;
    try{
      fetch(url).then(function(r){return r.ok?r.json():null;}).then(function(j){
        if(!j||!j.daily) return;
        idx.forEach(function(i){
          var at=j.daily.time.indexOf(DAYS[i].date); if(at<0) return;
          var el=document.getElementById("wx-"+i);
          el.innerHTML=wxHTML(DAYS[i],{hi:j.daily.temperature_2m_max[at],lo:j.daily.temperature_2m_min[at],
            p:j.daily.precipitation_probability_max[at],code:j.daily.weather_code[at]});
        });
      }).catch(function(){});
    }catch(err){}
  });

}

TripAPI.load().then(startApp).catch(function(e){
  var m=document.getElementById("loadErr");
  if(m){ m.hidden=false; m.textContent="手冊資料讀取失敗："+e.message+"。請確認網路後重新整理。"; }
  if(window.console) console.error(e);
});
