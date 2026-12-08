/* 服務層：資料從哪裡來、打勾存到哪裡。
   現在：讀 data/*.json、打勾存在這台手機。
   之後接後端（例如 Supabase）：只要改這個檔案，畫面和邏輯都不用動。 */
window.TripAPI = (function(){
  var FILES=["trip","places","lists","content","basemap"];
  function load(){
    if(window.__TRIP_DATA__) return Promise.resolve(window.__TRIP_DATA__);   /* 單檔版：資料已內嵌 */
    return Promise.all(FILES.map(function(n){
      return fetch("data/"+n+".json",{cache:"no-cache"}).then(function(r){
        if(!r.ok) throw new Error("讀不到 data/"+n+".json");
        return r.json();
      });
    })).then(function(a){ var o={}; FILES.forEach(function(n,i){ o[n]=a[i]; }); return o; });
  }
  /* 鍵值儲存（打勾、自己加的採購項目、偏好設定） */
  function store(k,v){
    try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,v); }catch(e){ return null; }
  }
  return {load:load,store:store};
})();
