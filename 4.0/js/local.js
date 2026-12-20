/* =========================================================
   本地版桥接（4.0 r.c.2）
   CleanNight.exe 本地服务返回 index.html 时会注入 window.__CN_LOCAL__：
     { local:true, version:"v4.0 - r.c. 2", saveLabel:"data\\save.json", port:4173 }
   - 在线版（GitHub Pages / 任意静态托管）：没有注入，下面全部关闭，照旧走 localStorage。
   - 本地版：主存档从 data\save.json 读（同步请求本地服务，启动时完成），
            每次保存同步写回 JSON 文件；localStorage 只留一份同源热备。
   ========================================================= */
"use strict";
(function(){
  var inf = (typeof window !== 'undefined') ? window.__CN_LOCAL__ : null;
  var on = !!(inf && inf.local);
  window.CN_LOCAL = {
    on: on,
    info: on ? inf : null,
    saveLabel: (on && inf.saveLabel) || 'data\\save.json',
    lastOk: true,
    lastErr: '',

    /* 读 data\save.json：返回存档对象；文件不存在或不是对象返回 null（调用方回退默认档） */
    read(){
      if(!on) return null;
      try{
        const x = new XMLHttpRequest();
        x.open('GET', '/api/save?_=' + Date.now(), false);
        x.send(null);
        if(x.status !== 200) throw new Error('HTTP ' + x.status);
        const j = JSON.parse(x.responseText);
        return (j && j.ok && j.data && typeof j.data === 'object') ? j.data : null;
      }catch(e){ this.lastOk = false; this.lastErr = String((e && e.message) || e); return null; }
    },

    /* 写 data\save.json：同步 POST，写完即落盘（服务端原子替换 + 留一份 .bak） */
    write(data){
      if(!on) return false;
      try{
        const x = new XMLHttpRequest();
        x.open('POST', '/api/save', false);
        x.setRequestHeader('Content-Type', 'application/json');
        x.send(JSON.stringify({ data: data }));
        if(x.status !== 200) throw new Error('HTTP ' + x.status);
        this.lastOk = true; this.lastErr = '';
        return true;
      }catch(e){ this.lastOk = false; this.lastErr = String((e && e.message) || e); return false; }
    }
  };
})();
