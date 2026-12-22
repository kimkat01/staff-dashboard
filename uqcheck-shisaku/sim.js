/* ============================================================
   試作版の練習モード（2026-12-11）
   ・試作版（uqcheck-shisaku）だけで読み込む。本番（uqcheck）では使わない
   ・本番のデータを読み込んで表示しつつ、取消・変更のお願い・受付などの操作は
     GAS に送らず、この端末の localStorage の中だけで再現する（本番のスプレッドシートは変わらない）
   ・職員画面と園長画面は同じ kimkat01.github.io なので、同じブラウザなら練習の結果が両方に出る
   ・残日数（職員マスタの数字）は練習では動かない
   ・バナーの「試した操作をリセット」で、練習した内容を全部消す
   ============================================================ */
(function(){
  var KEY = 'uq_shisaku_sim_v1';
  function load(){ try{ return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }catch(e){ return {}; } }
  function save(st){ try{ localStorage.setItem(KEY, JSON.stringify(st)); }catch(e){} }
  var st;
  // もう一方の画面（職員⇔園長）で試した内容も拾えるよう、使うたびに読み直す
  function refresh(){ st = load(); st.patch = st.patch || {}; st.orig = st.orig || {}; st.seen = st.seen || {}; }
  refresh();

  function ts(){ var d=new Date(), p=function(n){ return String(n).padStart(2,'0'); };
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }
  function md(d){ var m=String(d||'').match(/^\d{4}[-\/](\d{1,2})[-\/](\d{1,2})/); return m ? Number(m[1])+'/'+Number(m[2]) : String(d||''); }
  function partOf(r){ var t=String(r.type||''); return r.category==='時間単位' ? t : t.indexOf('午前')>=0 ? '午前' : t.indexOf('午後')>=0 ? '午後' : '1日'; }
  function cur(id){ var b = st.seen[id]; if(!b) return null; return Object.assign({}, b, st.patch[id] || {}); }
  function setPatch(id, fields){
    var b = st.seen[id]; if(!b) return;
    if(!st.orig[id]) st.orig[id] = { date:String(b.date||'').slice(0,10), staffId:String(b.staffId), status:b.status, part:partOf(b) };
    st.patch[id] = Object.assign({}, st.patch[id] || {}, fields);
    save(st);
  }
  function chgText(r, ch){
    if(!ch) return '';
    if(ch.kind==='cancel') return '取り消し';
    if(ch.kind==='type'){ var cn = function(c){ return c==='夏期'?'夏季休暇':c==='時間単位'?'時間休':'有給'; };
      return (ch.category && ch.category!==(r.category||'有給')) ? cn(r.category||'有給')+'・'+r.type+' → '+cn(ch.category)+'・'+ch.type : r.type + ' → ' + ch.type; }
    if(ch.kind==='chikoku') return String(r.type).replace('遅刻 ','') + ' → ' + String(ch.type).replace('遅刻 ','');
    if(ch.kind==='zangyo') return String(r.type).replace('残業 ','') + ' → ' + String(ch.type).replace('残業 ','');
    if(ch.kind==='date') return md(r.date) + ' → ' + md(ch.date);
    return '';
  }
  function histKt(k, h){ return k==='時間休' ? '時間休 '+(Math.round(Number(h)*100)/100)+'時間' : '1日'; }
  function histText(r, x){
    if(x.kind==='delete') return 'この日の記録を取り消す';
    if(x.kind==='date') return md(r.date) + ' → ' + md(x.date);
    if(x.kind==='kind') return histKt(r.kind, r.hours) + ' → ' + histKt(x.newKind, x.hours);
    if(x.kind==='half') return histKt(r.kind, r.hours) + ' → 半休';
    if(x.kind==='notYukyu') return '有給ではなく' + x.as + 'だった（有給の記録から外す）';
    return '';
  }
  function ok(id){ return Promise.resolve({ ok:true, data: cur(id), simulated:true }); }
  function ng(msg){ return Promise.resolve({ ok:false, error: msg }); }

  // ---- 読み込み結果に練習の内容を重ねる ----
  function patchList(list){
    refresh();
    (list || []).forEach(function(r){ if(r && r.id && !st.patch[r.id]) st.seen[r.id] = r; });
    save(st);
    return (list || []).map(function(r){ return (r && st.patch[r.id]) ? Object.assign({}, r, st.patch[r.id]) : r; });
  }
  function patchCal(list){
    refresh();
    list = (list || []).slice();
    Object.keys(st.patch).forEach(function(id){
      var o = st.orig[id], c = cur(id); if(!o || !c) return;
      var oLabel = o.status==='承認済' ? '受付済' : '申請中';
      var k = list.findIndex(function(x){ return String(x.staffId)===o.staffId && String(x.date).slice(0,10)===o.date && x.part===o.part && x.status===oLabel; });
      if(k >= 0) list.splice(k, 1);
      if(c.status==='申請中' || c.status==='承認済'){
        list.push({ date:String(c.date).slice(0,10), staffId:String(c.staffId), name:c.name, part:partOf(c), status: c.status==='承認済' ? '受付済' : '申請中' });
      }
    });
    return list;
  }

  // ---- 書き込みの操作をこの端末の中で再現する ----
  var WRITE_BLOCK = ['addRequest','updateStaff','addLeaveHistory','cancelLeaveHistory','confirmLeaveHistory','returnLeaveHistory'];   // 取得の記録の「修正のお願い」は下で再現する
  function simulate(p){
    refresh();
    var id = p.reqId || p.id, r = id ? cur(id) : null, by = p.approver || p.editor || "園長";
    switch(p.action){
      case 'cancelRequest':
        if(!r) return ng('申請が見つかりません');
        if(r.status!=='申請中') return ng('まだ受付されていない申請だけ、ここで取り消せます');
        setPatch(id, { status:'取消', approver:'本人', approvedAt:ts(), rejectedReason:'本人が取り消し', change:null });
        return ok(id);
      case 'requestChange': {
        if(!r) return ng('申請が見つかりません');
        if(r.status!=='承認済') return ng('受付済の申請だけ、変更・取消のお願いを出せます');
        if(r.change) return ng('この申請には、すでに変更のお願いを出しています');
        var d = {}; try{ d = JSON.parse(p.data || '{}'); }catch(e){}
        var ch = { kind:d.kind, reason:String(d.reason||''), at:ts() };
        if(d.kind==='type'){
          ch.category = d.category || r.category || '有給'; ch.type = d.type;
          var hm = String(d.type).match(/^(\d+(?:\.\d+)?)時間$/);
          ch.days = hm ? Math.round(Number(hm[1])/8*1000)/1000 : (d.type==='午前半休' || d.type==='午後半休') ? 0.5 : 1;
          if(ch.category===(r.category||'有給') && ch.type===r.type) return ng('いまと同じ内容です');
        }
        else if(d.kind==='zangyo' || d.kind==='chikoku'){ if(d.type===r.type) return ng('いまと同じ時間です'); ch.type = d.type; }
        else if(d.kind==='date'){ if(!d.date) return ng('変更したい日を選んでください'); ch.date = d.date; }
        else if(d.kind!=='cancel') return ng('お願いの内容を選んでください');
        setPatch(id, { change:ch, reply:null });
        return ok(id);
      }
      case 'withdrawChange':
        if(!r) return ng('申請が見つかりません');
        setPatch(id, { change:null });
        return ok(id);
      case 'approveChange': {
        if(!r || !r.change) return ng('この申請には変更のお願いがありません');
        var c = r.change, f = { change:null, reply:{ result:'受付', text:chgText(r, c), by:by, at:ts() } };
        if(c.kind==='cancel'){ f.status = '取消'; f.rejectedReason = '変更のお願いで取り消し' + (c.reason ? '（'+c.reason+'）' : ''); }
        if(c.kind==='type'){ f.type = c.type; f.days = c.days; if(c.category) f.category = c.category; }
        if(c.kind==='zangyo' || c.kind==='chikoku'){ f.type = c.type; }
        if(c.kind==='date'){ f.date = c.date; }
        setPatch(id, f);
        return ok(id);
      }
      case 'rejectChange':
        if(!r || !r.change) return ng('この申請には変更のお願いがありません');
        setPatch(id, { change:null, reply:{ result:'相談', text:chgText(r, r.change), reason:String(p.reason||''), by:by, at:ts() } });
        return ok(id);
      case 'cancelByEncho':
        if(!r) return ng('申請が見つかりません');
        if(r.status!=='申請中' && r.status!=='承認済') return ng('申請中・受付済の申請だけ取り消せます');
        setPatch(id, { status:'取消', rejectedReason:'園長が取り消し' + (p.reason ? '（'+p.reason+'）' : ''), change:null,
                       reply:{ result:'園長が取消', text:'取り消し', reason:String(p.reason||''), by:by, at:ts() } });
        return ok(id);
      // 取得の記録の修正のお願い（2026-12-14）
      case 'requestHistFix': {
        if(!r) return ng('記録が見つかりません');
        if(r.status!=='確定') return ng('確定した記録だけ、修正をお願いできます');
        if(r.fix) return ng('この記録には、すでに修正のお願いを出しています');
        var hd = {}; try{ hd = JSON.parse(p.data || '{}'); }catch(e){}
        if(!String(hd.reason||'').trim()) return ng('修正の理由を入力してください');
        var fx = { kind:hd.kind, reason:String(hd.reason), at:ts() };
        if(hd.kind==='date'){ if(!hd.date) return ng('正しい日付を選んでください'); fx.date = hd.date; }
        else if(hd.kind==='kind'){ fx.newKind = hd.newKind==='時間休' ? '時間休' : '1日'; fx.hours = fx.newKind==='1日' ? 8 : Number(hd.hours); fx.days = fx.newKind==='1日' ? 1 : Math.round(fx.hours/8*1000)/1000; }
        else if(hd.kind==='half'){ fx.newKind = '半日'; fx.hours = 4; fx.days = 0.5; }
        else if(hd.kind==='notYukyu'){ fx.as = hd.as; }
        else if(hd.kind!=='delete') return ng('修正の内容を選んでください');
        setPatch(id, { fix:fx, fixReply:null });
        return ok(id);
      }
      case 'withdrawHistFix':
        if(!r) return ng('記録が見つかりません');
        setPatch(id, { fix:null });
        return ok(id);
      case 'approveHistFix': {
        if(!r || !r.fix) return ng('この記録には修正のお願いがありません');
        var x = r.fix, hf = { fix:null, fixReply:{ result:'受付', text:histText(r, x), by:by, at:ts() } };
        if(x.kind==='delete' || x.kind==='notYukyu') hf.status = '取消';
        if(x.kind==='half'){ hf.kind = '半日'; hf.hours = x.hours; hf.days = 0.5; }
        if(x.kind==='date') hf.date = x.date;
        if(x.kind==='kind'){ hf.kind = x.newKind; hf.hours = x.hours; hf.days = x.days; }
        setPatch(id, hf);
        return Promise.resolve({ ok:true, data:cur(id), applied:'（試作版のため、残日数は変わりません）' });
      }
      case 'rejectHistFix':
        if(!r || !r.fix) return ng('この記録には修正のお願いがありません');
        setPatch(id, { fix:null, fixReply:{ result:'相談', text:histText(r, r.fix), reason:String(p.reason||''), by:by, at:ts() } });
        return ok(id);
      case 'approveRequest':
        if(!r) return ng('申請が見つかりません');
        setPatch(id, { status:'承認済', approver:by, approvedAt:ts() });
        return ok(id);
      case 'rejectRequest':
        if(!r) return ng('申請が見つかりません');
        setPatch(id, { status:'却下', approver:by, approvedAt:ts(), rejectedReason:String(p.reason||'') });
        return ok(id);
      case 'updateRequestDate':
        if(!r) return ng('申請が見つかりません');
        setPatch(id, { date:p.date, change:null, reply:{ result:'園長が変更', text:md(r.date)+' → '+md(p.date), by:by, at:ts() } });
        return ok(id);
      case 'updateRequestType':
        if(!r) return ng('申請が見つかりません');
        setPatch(id, { category:p.category, type:p.type, days:Number(p.days), change:null,
                       reply:{ result:'園長が変更', text:r.type+' → '+p.type, by:by, at:ts() } });
        return ok(id);
    }
    return null;
  }

  function wrap(obj, fn){
    if(!obj || typeof obj[fn] !== 'function' || obj[fn]._sim) return;
    var orig = obj[fn];
    var w = function(params){
      var a = params && params.action;
      if(a && WRITE_BLOCK.indexOf(a) >= 0){
        alert('試作版では、この操作（新しい申請・残日数の編集など）は送れません。\n取消・変更のお願い・受付・相談は試せます。');
        return Promise.resolve({ ok:false, error:'試作版のため送信していません' });
      }
      var sim = a ? simulate(params) : null;
      if(sim) return sim;
      var self = this, args = arguments;
      return Promise.resolve(orig.apply(self, args)).then(function(res){
        if(res && res.ok && Array.isArray(res.data)){
          if(a==='getRequests' || a==='getPending') res.data = patchList(res.data);
          else if(a==='getLeaveHistory') res.data = patchList(res.data).filter(function(x){ return x.status!=='取消'; });
          else if(a==='getGardenCalendar') res.data = patchCal(res.data);
        }
        return res;
      });
    };
    w._sim = true;
    obj[fn] = w;
  }
  if(typeof API !== 'undefined'){ wrap(API,'jsonp'); wrap(API,'request'); }
  if(typeof DEMO_API !== 'undefined'){ wrap(DEMO_API,'request'); wrap(DEMO_API,'jsonp'); }

  window.SIM = {
    reset: function(){
      if(!confirm('この端末で試した操作（取消・変更のお願い・受付など）を全部消して、本番のデータの表示に戻しますか？')) return;
      try{ localStorage.removeItem(KEY); }catch(e){}
      location.reload();
    }
  };
  // 読み込み直して、練習の内容を画面に反映する
  setTimeout(function(){
    try{ if(typeof syncProd === 'function') syncProd(); }catch(e){}
    try{ if(typeof loadGardenCal === 'function') loadGardenCal(); }catch(e){}
    try{ if(typeof syncDemo === 'function') syncDemo(); }catch(e){}
  }, 300);
})();
