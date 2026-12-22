// ============================================================
// UQ checker - Google Apps Script バックエンド v4.3（全園共通）
// スプレッドシート：「UQchecker」（cryk0289@gmail.com）
// スプレッドシートID: 197yLc-CxuIAomrtAoTPXY1cROu8hWfsxjCbmi7YGIno
//
// 2026-12-22 v4.3（遅刻の申請を追加）
//  ・申請ログに カテゴリ「遅刻」 で登録する。種別＝「遅刻 08:30〜09:10」（出勤予定の時刻〜出勤した時刻、5分単位）、
//    消化数＝0、メモ＝遅刻の理由（必須）。事前もあとからも申請できる。パートを含む全職員が対象
//  ・残業と同じ扱い：残日数を動かさない／休みの重なりチェック・休み予定カレンダーに入れない／種別の変更はできない
//  ・requestChange に kind=chikoku を追加：遅刻の時刻を変える
//
// 2026-12-14 v4.2（変更のお願い・修正のお願いの種類を増やす）
//  ・requestChange の kind=type を広げる：申請の種類（カテゴリ）も変えられる
//      有給（全日・半休）→ 時間休／時間休 → 有給（全日・半休）／時間休の時間数を変える
//      有給 → 夏季休暇／夏季休暇 → 有給（全日）
//      data に category・type を入れて送る（日数はサーバーで計算し直す）
//  ・requestChange に kind=zangyo を追加：残業の時間（開始〜終了）を変える
//  ・approveChange：種類が変わるときは、元の種類の取得済みを戻してから新しい種類で足す
//  ・requestHistFix に kind=half（半休だった：0.5日）、kind=notYukyu（有給ではなかった：夏季休暇・特別休暇・欠勤）を追加
//      notYukyu を受付すると、その記録は有給の記録から外す（状態＝取消、メモに何の休みだったかを残す）
//
// 2026-12-11 v4.1（申請の取消・変更のお願い）
//  ・申請ログに2列追加（無ければ自動で足す）：O列「変更のお願い」・P列「変更の返事」（どちらも中身はJSON）
//  ・状態（J列）に「取消」が増える。取消は残日数・カレンダー・重なりチェック・月次締めに数えない
//  ・cancelRequest … 職員が自分の「申請中」を取り消す（園長の受付はいらない）
//  ・requestChange … 職員が自分の「受付済」について、変更・取消のお願いを出す
//      kind＝cancel（取り消す）／type（有給の 全日・午前半休・午後半休 を変える）／date（別の日に変える）
//      園長が受付するまでは元の予定のまま。お願いは1件の申請に1つまで
//  ・withdrawChange … 職員が出したお願いを取り下げる
//  ・approveChange … 園長がお願いを受付する。取消なら使った日数を戻す。半休⇔1日は差の分を戻す・足す
//  ・rejectChange … 園長がお願いに「相談」で返す（元の予定のまま）
//  ・cancelByEncho … 園長が申請（申請中・受付済）を取り消す。受付済なら使った日数を戻す
//  ・取得履歴（入職からの取得の記録）にも「修正のお願い」を追加（2026-12-14）
//      取得履歴シートに2列追加（無ければ自動で足す）：R列「修正のお願い」・S列「修正の返事」（JSON）
//      requestHistFix … 職員が自分の「確定」の記録について修正をお願いする
//          kind＝delete（この日は休んでいない）／date（日付が違う）／kind（1日・時間休が違う）。理由は必須
//      withdrawHistFix … 職員がお願いを取り下げる
//      approveHistFix … 園長が受付する。本人入力の記録は、前に残日数へ反映した分を戻してから直した内容で反映し直す
//          取り込んだ記録（コドモン・休暇管理簿）は記録だけ直す（残日数は取り込み時点で入っているため、自動では変えない）
//      rejectHistFix … 園長が「相談」で返す（記録は元のまま）
//  ・園長が日付・種別を直接変えたとき（updateRequestDate・updateRequestType）も、P列に「園長が変更」と残す
//    （職員の画面に「園長が変更しました」と出すため）。出ていたお願いは取り下げ扱いにする
//
// 2026-12-10 v4.0（残業の申請を追加）
//  ・申請ログに カテゴリ「残業」 で登録する。種別＝「残業 17:30〜18:45」（15分単位）、消化数＝0、メモ＝残業の理由（必須）
//  ・事前の申請も、あとからの申請（事後報告）もできる。パートを含む全職員が対象
//  ・残業は休みではないので、有給などの残日数は動かさない。同じ日の休みとの重なりチェックにも入れない
//  ・休み予定カレンダー（getGardenCalendar）には出さない。園長画面での種別変更はできない
//
// 2026-12-09 v3.9（取得履歴：入職からの有休の取得記録を見る・職員が過去の取得を入力する）
//  ・新しいシート「取得履歴」を使う（無ければ自動で作る）
//      列：履歴ID／職員ID／氏名／園名／取得日／区分（1日・時間休）／時間／日数／出所（コドモン・本人入力）／
//          状態（確定・確認待ち・差し戻し・取消）／入力者／入力日時／確認者／確認日時／メモ／差し戻し理由／反映先
//  ・getLeaveHistory … 職員1人分（staffId）、または園の全員分（staffIdが空）の記録を返す（取消は返さない）
//  ・addLeaveHistory … 職員が過去の取得を入力する。状態は「確認待ち」。残日数はまだ変えない
//      今日より先の日・入職日より前の日・同じ日にすでに記録や申請（申請中・受付済）がある日は入力できない
//  ・cancelLeaveHistory … 職員が自分の「確認待ち」「差し戻し」を取り消す
//  ・confirmLeaveHistory … 園長が受付すると「確定」になり、残日数に反映する
//      基準日以降の日 … 取得済み（G列）に足す。時間休なら時間休取得済（K列）にも足す
//      基準日の1年前〜基準日の前日 … 繰越（F列）から引く（0より下にはしない）
//      それより前の日 … 記録だけ（すでに失効した分なので残日数は変えない）
//      変更は「変更履歴」シートに残す
//  ・returnLeaveHistory … 園長が差し戻す（理由を付けられる）。職員が直して入力し直せる
//  ・コドモンから取り込んだ記録（出所＝コドモン）は、すでに残日数に入っているので「確定」のまま入れてある
//
// 2026-12-09 v3.8（職員の申請カレンダーに「誰が休む予定か」を出す）
//  ・getGardenCalendar を追加。指定した園・期間の「申請中」「受付済」の休みを返す
//  ・返すのは 日付・職員ID・氏名・全日／午前／午後／時間・状態 だけ。
//    休みの種類（有給・夏期・忌引）やメモ・相談理由は返さない（同僚に見せる必要がないため）
//  ・「相談」になった申請は出さない
//
// 2026-11-16 v3.7（同じ日に有給と夏期休暇などが重なって取れてしまう不具合の対策）
//  ・同じ職員・同じ日に、合わせて1日を超える休みは登録・受付できないようにした
//    例：有給（全日）と夏期（全日）、全日と半休、午前半休を2回 … はNG
//        午前半休＋午後半休、半休＋時間休（合わせて1日以内）はOK
//  ・チェックするのは「申請中」「受付済（承認済）」の申請。「相談（却下）」は対象外
//  ・チェックする場面：職員の申請（addRequest）／園長の受付（approveRequest）／
//    園長の取得日変更（updateRequestDate）／園長の種別変更（updateRequestType）
//  ・受付のときは、同じ日にすでに「受付済」の休みがあると受付しない（申請中どうしは受付の時点で判定）
//
// 2026-11-12 v3.6
//  ・園長画面から、申請の種別（有給全日／午前半休／午後半休／夏期／時間休）を後から変更できる updateRequestType を追加
//    （例：夏期休暇で申請したものを有給に変える。受付済の申請は職員マスタの取得済み日数も付け替える）
//  ・変更は「変更履歴」シートに記録。他の園の申請は変更できない
//
// 2026-10-26 v3.5（セキュリティ対策・段階1）
//  ・職員一覧（getStaff）は、指定された園の職員だけを返すようにした（今までは全園分）
//    ※画面側も同じ園名で絞り込んでいたので、表示は変わらない。園の指定がないときは空で返す
//  ・画面へ返す職員情報から、メールアドレス・園長メールを外し、基本給・手当・時給は0で返す
//    （画面ではメールは使っていない。給与欄はもともと全員0なので「手当の計算」の表示も変わらない）
//    ※メール送信（受付・相談の通知）はGASの中で職員マスタを直接読むので、これまでどおり届く
//  ・シートの初期化（initSheets）は外から呼べないようにした（必要なときはエディタから実行）
//
// 2026-10-14 v3.4（つくば園：申請ボタン1回で2件・4件登録される不具合の対策）
//  ・同じ職員・同じ日・同じ種類の申請が「申請中」か「受付済」で既にあれば、新しく登録しない（二重登録防止）
//    ※「相談」になった申請は対象外（同じ日でもう一度申請し直せる）
//  ・申請の登録中は他の登録を待たせる（ほぼ同時に届いた同じ申請が両方入らないように）
//  ・申請IDが同じ秒にかぶっても重ならないよう、かぶったときは末尾に -2, -3 … を付ける
//  ・二重だった申請は園長へのメールも送らない
//
// 2026-10-14 v3.3
//  ・表示とメールの言葉を変更：「承認」→「受付」、「却下」→「相談」（年次有給休暇は職員の権利で、許可・却下するものではないため）
//    ※スプレッドシートに保存する値（承認済／却下）は従来のまま。画面側で言い換えて表示する
//
// 2026-10-14 v3.2
//  ・職員マスタ W列「1日の所定時間」を追加（空欄なら8時間）。短時間勤務の職員の時間休を正しく日数に直すため
//  ・園長画面の「職員の編集」から W列も変更できるようにした
//
// 2026-10-06 v3.1
//  ・園長画面「全申請履歴」から申請の取得日を変更できる updateRequestDate を追加
//  ・日付の形が正しくないときは、元の日付を消さずにそのまま残す
//  ・空欄と0は同じとみなし、「変更履歴」に余計な記録を残さない
//
// 2026-10-06 v3
//  ・園長画面「職員の残日数一覧」から職員マスタを変更できる updateStaff を追加
//    （変更内容は「変更履歴」シートに自動記録。他園の職員は変更不可）
//  ・職員マスタの T列「次回付与日」・U列「次回付与日数」・V列「状態」を読み込む
//  ・時間休の承認時は「時間休取得済」と「取得済み（年休）」の両方に加算（時間休は年休の一部）
//  ・同じ申請を二重に承認しても、日数が二重に引かれないようにした
//  ・取得済みの丸めを小数1桁→3桁に変更（0.125日＝1時間が0.1にならないように）
//
// 2026-12-02 v3.8（忌引休暇の申請を追加）
//  ・カテゴリ「忌引」を追加。種別は「全日（忌引）」、1件＝1日
//  ・忌引は特別休暇（有給扱い）。年次有給休暇・夏期・時間休の取得済み日数は動かさない
//  ・パート職員は対象外（申請を受け付けない）
//  ・日数の上限は就業規則「特別休暇」のとおり（全園共通）
//      父母・配偶者・子 … 7日（休日を含む＝亡くなった方ごとに、連続7日の中で取る）
//      祖父母・配偶者の父母 … 2日／兄弟姉妹 … 3日／孫・伯父・伯母・配偶者の祖父母・兄弟 … 1日
//      その他（法人が必要と認めたとき）… 上限なし（園長が判断）
//  ・亡くなった日から3ヶ月を過ぎた日は申請できない（請求権は死亡日から3ヶ月）。事後の申請はOK
//  ・続柄と亡くなった日は、申請ログのメモ欄の先頭に「【忌引】続柄・死亡日yyyy-mm-dd」の形で残す
//    （申請ログの列は増やさない）
// ============================================================

const SS_ID = '197yLc-CxuIAomrtAoTPXY1cROu8hWfsxjCbmi7YGIno';
const SS = SpreadsheetApp.openById(SS_ID);

const SHEET_STAFF    = '職員マスタ';
const SHEET_REQUESTS = '申請ログ';
const SHEET_EDITLOG  = '変更履歴';
const SHEET_HISTORY  = '取得履歴';   // v3.9

// ============================================================
// 忌引（v3.8）：就業規則「特別休暇」の日数（全園共通）
//  max … 上限日数（0＝上限なし）
//  span … true なら「休日を含む」＝ 1件目から数えて連続 max 日の中で取る
// ============================================================
const KIBIKI_RULES = {
  p: { label: '父母・配偶者・子',                     max: 7, span: true  },
  g: { label: '祖父母・配偶者の父母',                 max: 2, span: false },
  b: { label: '兄弟姉妹',                             max: 3, span: false },
  o: { label: '孫・伯父・伯母・配偶者の祖父母・兄弟', max: 1, span: false },
  x: { label: 'その他（法人が必要と認めたとき）',     max: 0, span: false },
};
const KIBIKI_TYPE = '全日（忌引）';
function catName_(c) {
  return c === '夏期' ? '夏季休暇' : c === '時間単位' ? '時間休' : c === '忌引' ? '忌引休暇' : c === '残業' ? '残業' : c === '遅刻' ? '遅刻' : '有給';
}
function kibikiTag_(rel, death) { return '【忌引】' + KIBIKI_RULES[rel].label + '・死亡日' + death; }
function isPartType_(t) { return String(t || '').indexOf('パート') >= 0; }
// v4.0：残業の種別「残業 17:30〜18:45」から時間（時間単位の数）を出す。形が正しくなければ 0
function zangyoHours_(type) {
  const m = String(type || '').match(/^残業\s*(\d{1,2}):(\d{2})\s*[〜~～-]\s*(\d{1,2}):(\d{2})$/);
  if (!m) return 0;
  const a = (+m[1]) * 60 + (+m[2]), b = (+m[3]) * 60 + (+m[4]);
  if (a % 15 || b % 15 || b <= a || b > 24 * 60) return 0;
  return (b - a) / 60;
}
// v4.3：遅刻の種別「遅刻 08:30〜09:10」から分数を出す。形が正しくなければ 0
function chikokuMin_(type) {
  const m = String(type || '').match(/^遅刻\s*(\d{1,2}):(\d{2})\s*[〜~～-]\s*(\d{1,2}):(\d{2})$/);
  if (!m) return 0;
  const a = (+m[1]) * 60 + (+m[2]), b = (+m[3]) * 60 + (+m[4]);
  if (+m[2] > 59 || +m[4] > 59 || a % 5 || b % 5 || b <= a || b > 24 * 60) return 0;
  return b - a;
}
// v4.3：休みではない申請（残業・遅刻）か。残日数・重なり・カレンダーの対象外にする
function isNotLeave_(c) { return String(c) === '残業' || String(c) === '遅刻'; }
function ymd_(s) {
  const m = String(s || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
// 忌引の申請チェック。問題なければ null、だめなら理由の文を返す
function checkKibiki_(rows, data, staff) {
  if (staff && isPartType_(staff.type)) return 'パートの方は忌引休暇（特別休暇）の対象外です';
  const rel = String(data.kibikiRel || '');
  if (!KIBIKI_RULES[rel]) return '亡くなった方（続柄）を選んでください';
  const death = ymd_(data.kibikiDeath), day = ymd_(data.date);
  if (!death) return '亡くなった日を入れてください';
  if (!day) return '取得日の形が正しくありません';
  if (day < death) return '亡くなった日より前の日は、忌引休暇として申請できません';
  const limit = new Date(death.getFullYear(), death.getMonth() + 3, death.getDate());
  if (day > limit) return '忌引休暇は亡くなった日から3ヶ月以内の日に限られます（就業規則）';
  const rule = KIBIKI_RULES[rel];
  if (!rule.max) return null;
  // 同じ方（同じ続柄・同じ死亡日）の忌引で、申請中・受付済のもの
  const tag = kibikiTag_(rel, Utilities.formatDate(death, 'Asia/Tokyo', 'yyyy-MM-dd'));
  const dates = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[0] === '' || String(r[1]) !== String(data.staffId)) continue;
    if (String(r[7]) !== '忌引' || String(r[8] || '').indexOf(tag) !== 0) continue;
    if (r[9] !== '申請中' && r[9] !== '承認済') continue;
    dates.push(formatDate(r[4]));
  }
  dates.push(Utilities.formatDate(day, 'Asia/Tokyo', 'yyyy-MM-dd'));
  if (dates.length > rule.max) return rule.label + 'の忌引休暇は' + rule.max + '日までです（すでに' + (dates.length - 1) + '日申請済み）';
  if (rule.span) {
    dates.sort();
    const diff = Math.round((ymd_(dates[dates.length - 1]) - ymd_(dates[0])) / 86400000);
    if (diff >= rule.max) return rule.label + 'の忌引休暇は、休日を含めて連続' + rule.max + '日の中で取ってください（就業規則）';
  }
  return null;
}

// ============================================================
// レスポンス（JSONP対応でCORS回避）
// ============================================================
function response(data, callback) {
  const json = JSON.stringify(data);
  if (callback) {
    // JSONPモード
    return ContentService
      .createTextOutput(callback + '(' + json + ')')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService
    .createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// GETリクエスト（JSONPでCORS回避）
// ============================================================
function doGet(e) {
  try {
    const action   = e.parameter.action;
    const callback = e.parameter.callback; // JSONPコールバック

    if (action === 'getStaff') {
      return response({ ok: true, data: getStaffForGarden_(e.parameter.garden) }, callback);
    }
    if (action === 'getStaffById') {
      return response({ ok: true, data: publicStaff_(getStaffById(e.parameter.id)) }, callback);
    }
    if (action === 'getRequests') {
      return response({ ok: true, data: getAllRequests(e.parameter.staffId) }, callback);
    }
    // 取得履歴（v3.9）
    if (action === 'getLeaveHistory') {
      return response(getLeaveHistory_(e.parameter.staffId, e.parameter.garden), callback);
    }
    if (action === 'addLeaveHistory') {
      return response(addLeaveHistory_(JSON.parse(e.parameter.data || '{}')), callback);
    }
    if (action === 'cancelLeaveHistory') {
      return response(cancelLeaveHistory_(e.parameter.id, e.parameter.staffId, e.parameter.garden), callback);
    }
    if (action === 'confirmLeaveHistory') {
      return response(confirmLeaveHistory_(e.parameter.id, e.parameter.garden, e.parameter.approver), callback);
    }
    // v4.1：取得の記録の修正のお願い
    if (action === 'requestHistFix') {
      return response(requestHistFix_(e.parameter.id, e.parameter.staffId, e.parameter.garden, JSON.parse(e.parameter.data || '{}')), callback);
    }
    if (action === 'withdrawHistFix') {
      return response(withdrawHistFix_(e.parameter.id, e.parameter.staffId, e.parameter.garden), callback);
    }
    if (action === 'approveHistFix') {
      return response(approveHistFix_(e.parameter.id, e.parameter.garden, e.parameter.approver), callback);
    }
    if (action === 'rejectHistFix') {
      return response(rejectHistFix_(e.parameter.id, e.parameter.garden, e.parameter.approver, e.parameter.reason), callback);
    }
    if (action === 'returnLeaveHistory') {
      return response(returnLeaveHistory_(e.parameter.id, e.parameter.garden, e.parameter.approver, e.parameter.reason), callback);
    }
    if (action === 'getPending') {
      return response({ ok: true, data: getPendingRequests() }, callback);
    }
    // initSheets（シート初期化）は外から呼べないようにした（v3.5）。必要なときはエディタで直接実行する
    // POSTをGETで受け付ける（ローカルファイル用）
    if (action === 'addRequest') {
      const data = JSON.parse(e.parameter.data);
      const req = addRequest(data);
      if (req.duplicate) return response({ ok: true, duplicate: true, data: req }, callback);
      if (req.conflict) return response({ ok: false, conflict: true, error: req.error }, callback);
      sendMailToEncho(req);
      return response({ ok: true, data: req }, callback);
    }
    if (action === 'approveRequest') {
      const req = updateRequestStatus(e.parameter.reqId, '承認済', e.parameter.approver, '');
      if (req && req.conflict) return response({ ok: false, conflict: true, error: req.error }, callback);
      if(req) sendMailToStaff(req, '受付');
      return response({ ok: true, data: req }, callback);
    }
    if (action === 'rejectRequest') {
      const req = updateRequestStatus(e.parameter.reqId, '却下', e.parameter.approver, e.parameter.reason || '');
      if(req) sendMailToStaff(req, '相談');
      return response({ ok: true, data: req }, callback);
    }
    // 園長画面「職員の残日数一覧」からの変更（v3）
    if (action === 'updateStaff') {
      const result = updateStaffFields(e.parameter.id, e.parameter.garden, e.parameter.editor,
                                       JSON.parse(e.parameter.data || '{}'));
      return response(result, callback);
    }
    // 園長画面「全申請履歴」からの取得日変更（v3.1）
    if (action === 'updateRequestDate') {
      const result = updateRequestDate(e.parameter.reqId, e.parameter.garden, e.parameter.editor, e.parameter.date);
      return response(result, callback);
    }
    // 園長画面からの申請の種別変更（v3.6）
    if (action === 'updateRequestType') {
      const result = updateRequestType(e.parameter.reqId, e.parameter.garden, e.parameter.editor,
                                       e.parameter.category, e.parameter.type, e.parameter.days);
      return response(result, callback);
    }

    // v4.1：申請の取消・変更のお願い
    if (action === 'cancelRequest') {
      return response(cancelRequest_(e.parameter.reqId, e.parameter.staffId, e.parameter.garden), callback);
    }
    if (action === 'requestChange') {
      return response(requestChange_(e.parameter.reqId, e.parameter.staffId, e.parameter.garden,
                                     JSON.parse(e.parameter.data || '{}')), callback);
    }
    if (action === 'withdrawChange') {
      return response(withdrawChange_(e.parameter.reqId, e.parameter.staffId, e.parameter.garden), callback);
    }
    if (action === 'approveChange') {
      return response(approveChange_(e.parameter.reqId, e.parameter.garden, e.parameter.approver), callback);
    }
    if (action === 'rejectChange') {
      return response(rejectChange_(e.parameter.reqId, e.parameter.garden, e.parameter.approver, e.parameter.reason), callback);
    }
    if (action === 'cancelByEncho') {
      return response(cancelByEncho_(e.parameter.reqId, e.parameter.garden, e.parameter.approver, e.parameter.reason), callback);
    }

    // 職員の申請カレンダー用：同じ園の誰がいつ休む予定か（v3.8）
    if (action === 'getGardenCalendar') {
      return response({ ok: true, data: getGardenCalendar_(e.parameter.garden, e.parameter.from, e.parameter.to) }, callback);
    }

    return response({ ok: false, error: 'Unknown action' }, callback);
  } catch(err) {
    return response({ ok: false, error: err.message }, (e.parameter||{}).callback);
  }
}

// POSTも念のため残す
function doPost(e) {
  try {
    const body   = JSON.parse(e.postData.contents);
    const action = body.action;
    if (action === 'addRequest') {
      const req = addRequest(body.data);
      if (req.duplicate) return response({ ok: true, duplicate: true, data: req });
      if (req.conflict) return response({ ok: false, conflict: true, error: req.error });
      sendMailToEncho(req);
      return response({ ok: true, data: req });
    }
    if (action === 'approveRequest') {
      const req = updateRequestStatus(body.reqId, '承認済', body.approver, '');
      if (req && req.conflict) return response({ ok: false, conflict: true, error: req.error });
      if(req) sendMailToStaff(req, '受付');
      return response({ ok: true, data: req });
    }
    if (action === 'rejectRequest') {
      const req = updateRequestStatus(body.reqId, '却下', body.approver, body.reason || '');
      if(req) sendMailToStaff(req, '相談');
      return response({ ok: true, data: req });
    }
    if (action === 'updateStaff') {
      return response(updateStaffFields(body.id, body.garden, body.editor, body.data || {}));
    }
    if (action === 'updateRequestDate') {
      return response(updateRequestDate(body.reqId, body.garden, body.editor, body.date));
    }
    if (action === 'updateRequestType') {
      return response(updateRequestType(body.reqId, body.garden, body.editor, body.category, body.type, body.days));
    }
    return response({ ok: false, error: 'Unknown action' });
  } catch(err) {
    return response({ ok: false, error: err.message });
  }
}

// ============================================================
// シート初期化（シートが無いときだけ作る。既存データには触らない）
// ============================================================
function initSheets() {
  let staffSheet = SS.getSheetByName(SHEET_STAFF);
  if (!staffSheet) staffSheet = SS.insertSheet(SHEET_STAFF);
  if (staffSheet.getLastRow() === 0) {
    staffSheet.appendRow([
      '職員ID','氏名','雇用形態','採用日',
      '今年度付与','繰越','取得済み',
      '夏季付与','夏季取得済',
      '時間休付与','時間休取得済',
      '基本給','手当','月平均所定時間','時給',
      'メールアドレス','園名','園長メール','基準日',
      '次回付与日','次回付与日数','状態','1日の所定時間'
    ]);
    staffSheet.getRange(1,1,1,23).setFontWeight('bold').setBackground('#4169e1').setFontColor('#ffffff');
  }
  let reqSheet = SS.getSheetByName(SHEET_REQUESTS);
  if (!reqSheet) reqSheet = SS.insertSheet(SHEET_REQUESTS);
  if (reqSheet.getLastRow() === 0) {
    reqSheet.appendRow([
      '申請ID','職員ID','氏名','園名',
      '取得希望日','種別','消化数','カテゴリ','メモ',
      'ステータス','承認者','承認日時','却下理由','申請日時'
    ]);
    reqSheet.getRange(1,1,1,14).setFontWeight('bold').setBackground('#4169e1').setFontColor('#ffffff');
  }
}

// ============================================================
// 職員マスタ
// ============================================================
function getAllStaff() {
  const sheet = SS.getSheetByName(SHEET_STAFF);
  if (!sheet) return [];
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];
  return rows.slice(1).filter(row => row[0] !== '').map(row => rowToStaff(row));
}

function getStaffById(id) {
  return getAllStaff().find(s => s.id === id) || null;
}

// ------------------------------------------------------------
// 画面へ返す用（v3.5）
//  ・その園の職員だけ
//  ・メールアドレス・園長メールは返さない。基本給・手当・時給は0で返す
//  ※GAS内部のメール送信は getStaffById / getAllStaff をそのまま使うので影響しない
// ------------------------------------------------------------
function getStaffForGarden_(garden) {
  const g = String(garden || '').trim();
  if (!g) return [];
  return getAllStaff()
    .filter(s => String(s.garden || '').trim() === g)
    .map(publicStaff_);
}

function publicStaff_(s) {
  if (!s) return null;
  const o = Object.assign({}, s);
  o.email = '';
  o.enchoEmail = '';
  o.basicPay = 0;
  o.allowance = 0;
  o.hourlyWage = 0;
  return o;
}

function rowToStaff(row) {
  return {
    id: row[0], name: row[1], type: row[2],
    hire: formatDate(row[3]),
    grant: Number(row[4])||0, carry: Number(row[5])||0, used: Number(row[6])||0,
    summerTotal: Number(row[7])||0, summerUsed: Number(row[8])||0,
    // 時間休付与：空欄なら5日、0と入っていれば0日
    hourLeaveGrant: (row[9] === '' || row[9] === null) ? 5 : (Number(row[9])||0),
    hourLeaveUsed: Number(row[10])||0,
    basicPay: Number(row[11])||0, allowance: Number(row[12])||0,
    avgMonthlyHours: Number(row[13])||160, hourlyWage: Number(row[14])||0,
    email: row[15]||'', garden: row[16]||'', enchoEmail: row[17]||'',
    grantDate: formatDate(row[18]),
    nextGrantDate: formatDate(row[19]),
    nextGrant: Number(row[20])||0,
    status: row[21] ? String(row[21]) : '',
    // 1日の所定時間（W列）：空欄・0なら8時間
    dailyHours: (Number(row[22]) > 0) ? Number(row[22]) : 8,
  };
}

function formatDate(val) {
  if (!val) return '';
  if (val instanceof Date) return Utilities.formatDate(val, 'Asia/Tokyo', 'yyyy-MM-dd');
  return String(val);
}

// ------------------------------------------------------------
// 園長画面からの職員マスタ変更（v3）
// ------------------------------------------------------------
// 変更できる項目と、職員マスタの列番号（A=1）
const STAFF_EDIT_COLS = {
  type:           { col: 3,  label: '雇用形態',     kind: 'text' },
  grant:          { col: 5,  label: '今年度付与',   kind: 'num'  },
  carry:          { col: 6,  label: '繰越',         kind: 'num'  },
  used:           { col: 7,  label: '取得済み',     kind: 'num'  },
  summerTotal:    { col: 8,  label: '夏季付与',     kind: 'num'  },
  summerUsed:     { col: 9,  label: '夏季取得済',   kind: 'num'  },
  hourLeaveGrant: { col: 10, label: '時間休付与',   kind: 'num'  },
  hourLeaveUsed:  { col: 11, label: '時間休取得済', kind: 'num'  },
  grantDate:      { col: 19, label: '基準日',       kind: 'date' },
  nextGrantDate:  { col: 20, label: '次回付与日',   kind: 'date' },
  nextGrant:      { col: 21, label: '次回付与日数', kind: 'num'  },
  status:         { col: 22, label: '状態',         kind: 'text' },
  dailyHours:     { col: 23, label: '1日の所定時間', kind: 'num'  },
};

function updateStaffFields(staffId, garden, editor, data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SS.getSheetByName(SHEET_STAFF);
    const rows = sheet.getDataRange().getValues();
    let r = -1;
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) === String(staffId)) { r = i; break; }
    }
    if (r < 0) return { ok: false, error: '職員が見つかりません：' + staffId };
    // 他の園の職員は変更できない（園名＝Q列で確認）
    if (String(rows[r][16]) !== String(garden || '')) {
      return { ok: false, error: 'この園の職員ではないため変更できません' };
    }

    const logs = [];
    Object.keys(STAFF_EDIT_COLS).forEach(key => {
      if (!(key in data)) return;
      const def = STAFF_EDIT_COLS[key];
      let v = data[key];
      if (def.kind === 'num') {
        v = Number(v);
        if (isNaN(v) || v < 0) return;
      } else if (def.kind === 'date') {
        const t = String(v || '').trim();
        if (t === '') {
          v = '';                                  // 空欄にしたいとき
        } else {
          const m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
          if (!m) return;                          // 形が正しくない日付は書かない（元の日付を残す）
          v = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
        }
      } else {
        v = String(v || '').trim();
      }
      const before = (def.col - 1 < rows[r].length) ? rows[r][def.col - 1] : '';
      const b = (before instanceof Date) ? Utilities.formatDate(before, 'Asia/Tokyo', 'yyyy-MM-dd') : String(before);
      const a = (v instanceof Date) ? Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd') : String(v);
      if (b === a) return;                       // 変わっていない項目は書かない
      if (def.kind === 'num' && (Number(before) || 0) === v) return;   // 空欄と0は同じとみなす
      sheet.getRange(r + 1, def.col).setValue(v);
      logs.push([new Date(), garden, staffId, rows[r][1], def.label, b, a, editor || '園長']);
    });

    writeEditLog(logs);
    return { ok: true, changed: logs.length };
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------
// 園長画面からの申請の取得日変更（v3.1）
// ------------------------------------------------------------
function updateRequestDate(reqId, garden, editor, date) {
  const m = String(date || '').trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!m) return { ok: false, error: '日付の形が正しくありません' };
  const newDate = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SS.getSheetByName(SHEET_REQUESTS);
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) !== String(reqId)) continue;
      // 他の園の申請は変更できない（申請ログのD列＝園名で確認）
      if (String(rows[i][3]) !== String(garden || '')) {
        return { ok: false, error: 'この園の申請ではないため変更できません' };
      }
      const before = formatDate(rows[i][4]);
      if (before === newDate) return { ok: true, changed: 0 };
      // v3.7：変更先の日に、合わせて1日を超える休みがあれば変更しない
      if ((rows[i][9] === '申請中' || rows[i][9] === '承認済') && !isNotLeave_(rows[i][7])) {
        const hit = findDayConflict_(rows, rows[i][1], newDate, rows[i][5], rows[i][6], i, false);
        if (hit) return { ok: false, conflict: true, error: dayConflictMessage_(hit) };
      }
      const cell = sheet.getRange(i + 1, 5);
      cell.setNumberFormat('@');                 // 文字の日付として保存（形がくずれないように）
      cell.setValue(newDate);
      // v4.1：職員の画面に「園長が変更しました」と出す。出ていたお願いは取り下げ扱い
      setChangeCells_(sheet, i, null, { result: '園長が変更', text: mdOf_(before) + ' → ' + mdOf_(newDate), by: editor || '園長', at: nowTs_() });
      writeEditLog([[new Date(), garden, rows[i][1], rows[i][2],
                     '申請の取得日（' + reqId + '）', before, newDate, editor || '園長']]);
      return { ok: true, changed: 1, data: rowToRequest(sheet.getRange(i + 1, 1, 1, reqWidth_(sheet)).getValues()[0]) };
    }
    return { ok: false, error: '申請が見つかりません：' + reqId };
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------
// 園長画面からの申請の種別変更（v3.6）
//  ・例：夏期休暇 → 有給（全日）、有給（全日）→ 有給（午前半休）、有給 → 時間休 など
//  ・申請ログの F列（種別）・G列（消化数）・H列（カテゴリ）を書き換える
//  ・受付済（承認済）の申請は、職員マスタの取得済み日数も付け替える
//    （元の種類の取得済みを減らし、新しい種類の取得済みを増やす）
//  ・申請中の申請は申請ログだけを書き換える（受付したときに新しい種類で引かれる）
//  ・変更は「変更履歴」シートに記録。他の園の申請は変更できない
// ------------------------------------------------------------
function updateRequestType(reqId, garden, editor, category, type, days) {
  const cat = String(category || '');
  if (['有給', '夏期', '時間単位', '忌引'].indexOf(cat) < 0) return { ok: false, error: '種別が正しくありません' };
  const newType = String(type || '').trim();
  if (!newType) return { ok: false, error: '種別が正しくありません' };
  const newDays = parseFloat(Number(days).toFixed(3));
  if (!(newDays > 0) || newDays > 1) return { ok: false, error: '日数が正しくありません' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SS.getSheetByName(SHEET_REQUESTS);
    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][0]) !== String(reqId)) continue;
      // 他の園の申請は変更できない（申請ログのD列＝園名で確認）
      if (String(rows[i][3]) !== String(garden || '')) {
        return { ok: false, error: 'この園の申請ではないため変更できません' };
      }
      const status = String(rows[i][9] || '');
      if (status !== '承認済' && status !== '申請中') {
        return { ok: false, error: '受付済・申請中の申請だけ種別を変更できます（現在：' + status + '）' };
      }
      const oldCat  = String(rows[i][7] || '有給');
      if (isNotLeave_(oldCat)) return { ok: false, error: oldCat + 'の申請は種別を変更できません（「相談」で戻して、出し直してもらってください）' };
      const oldType = String(rows[i][5] || '');
      const oldDays = Number(rows[i][6]) || 0;
      if (oldCat === cat && oldType === newType && Math.abs(oldDays - newDays) < 0.0005) {
        return { ok: true, changed: 0 };
      }
      // v3.7：変更後の種別で、同じ日の他の休みと合わせて1日を超えるなら変更しない
      const hit = findDayConflict_(rows, rows[i][1], formatDate(rows[i][4]), newType, newDays, i, false);
      if (hit) return { ok: false, conflict: true, error: dayConflictMessage_(hit) };
      // 受付済なら、職員マスタの取得済み日数を付け替える（元を戻してから新しい種類で引く）
      if (status === '承認済') {
        updateStaffUsed(rows[i][1], -oldDays, oldCat);
        updateStaffUsed(rows[i][1], newDays, cat);
      }
      sheet.getRange(i + 1, 6, 1, 3).setValues([[newType, newDays, cat]]);   // F列 種別・G列 消化数・H列 カテゴリ
      // v4.1：職員の画面に「園長が変更しました」と出す。出ていたお願いは取り下げ扱い
      setChangeCells_(sheet, i, null, { result: '園長が変更', text: catName_(oldCat) + '・' + oldType + ' → ' + catName_(cat) + '・' + newType, by: editor || '園長', at: nowTs_() });
      const name = catName_;
      writeEditLog([[new Date(), garden, rows[i][1], rows[i][2],
                     '申請の種別（' + reqId + '）',
                     name(oldCat) + '・' + oldType + '・' + oldDays + '日',
                     name(cat) + '・' + newType + '・' + newDays + '日',
                     editor || '園長']]);
      return { ok: true, changed: 1, data: rowToRequest(sheet.getRange(i + 1, 1, 1, reqWidth_(sheet)).getValues()[0]) };
    }
    return { ok: false, error: '申請が見つかりません：' + reqId };
  } finally {
    lock.releaseLock();
  }
}

// ------------------------------------------------------------
// v3.7：同じ職員・同じ日の休みの重なりチェック
//  rows      … 申請ログの全行（getValues の結果）
//  skipIndex … 自分自身の行番号（rows の添字）。新規申請なら ''
//  onlyApproved … true なら「受付済」だけと比べる（受付のとき）。false なら「申請中」「受付済」と比べる
//  ルール：どちらかが全日（全日・全日（夏季））ならNG／同じ半休（午前と午前、午後と午後）はNG／
//          合わせて1日を超えたらNG。重なった相手の行を返す（無ければ null）
// ------------------------------------------------------------
function findDayConflict_(rows, staffId, date, type, days, skipIndex, onlyApproved) {
  const t = String(type || '');
  const isFull = x => String(x || '').indexOf('全日') === 0;
  const half = x => String(x || '').indexOf('午前') >= 0 ? '午前' : String(x || '').indexOf('午後') >= 0 ? '午後' : '';
  let total = Number(days) || 0;
  for (let j = 1; j < rows.length; j++) {
    if (j === skipIndex) continue;
    const r = rows[j];
    if (r[0] === '') continue;
    if (String(r[1]) !== String(staffId)) continue;
    if (isNotLeave_(r[7])) continue;   // v4.0：残業、v4.3：遅刻は休みではないので重なりに数えない
    if (formatDate(r[4]) !== String(date)) continue;
    const st = String(r[9] || '');
    if (onlyApproved ? st !== '承認済' : (st !== '申請中' && st !== '承認済')) continue;
    if (isFull(t) || isFull(r[5])) return r;
    if (half(t) && half(t) === half(r[5])) return r;
    total += Number(r[6]) || 0;
    if (total > 1.0005) return r;
  }
  return null;
}
function dayConflictMessage_(r) {
  const name = catName_(String(r[7] || '有給'));
  const st = String(r[9]) === '承認済' ? '受付済' : '申請中';
  return formatDate(r[4]) + ' はすでに ' + name + '（' + r[5] + '・' + st + '）があります。同じ日に重ねて休みは取れません。';
}

// 変更履歴シートに記録（無ければ自動で作る）
function writeEditLog(logs) {
  if (!logs || !logs.length) return;
  let logSheet = SS.getSheetByName(SHEET_EDITLOG);
  if (!logSheet) {
    logSheet = SS.insertSheet(SHEET_EDITLOG);
    logSheet.appendRow(['日時', '園名', '職員ID', '氏名', '項目', '変更前', '変更後', '変更者']);
    logSheet.getRange(1, 1, 1, 8).setFontWeight('bold').setBackground('#4169e1').setFontColor('#ffffff');
  }
  logSheet.getRange(logSheet.getLastRow() + 1, 1, logs.length, 8).setValues(logs);
}

// ============================================================
// 申請ログ
// ============================================================
function getAllRequests(staffId) {
  const sheet = SS.getSheetByName(SHEET_REQUESTS);
  if (!sheet) return [];
  const rows = sheet.getDataRange().getValues();
  if (rows.length <= 1) return [];
  let reqs = rows.slice(1).filter(row => row[0] !== '').map(row => rowToRequest(row));
  if (staffId) reqs = reqs.filter(r => r.staffId === staffId);
  return reqs.reverse();
}

function getPendingRequests() {
  return getAllRequests().filter(r => r.status === '申請中');
}

function rowToRequest(row) {
  return {
    id: row[0], staffId: row[1], name: row[2], garden: row[3],
    date: formatDate(row[4]), type: row[5],
    days: Number(row[6])||0, category: row[7], memo: row[8],
    status: row[9], approver: row[10],
    approvedAt: row[11] ? Utilities.formatDate(new Date(row[11]),'Asia/Tokyo','yyyy-MM-dd HH:mm') : '',
    rejectedReason: row[12]||'',
    createdAt: row[13] ? Utilities.formatDate(new Date(row[13]),'Asia/Tokyo','yyyy-MM-dd HH:mm') : '',
    change: jsonOf_(row[14]),   // v4.1：職員からの変更・取消のお願い（無ければ null）
    reply: jsonOf_(row[15]),    // v4.1：お願いへの返事・園長が変えたときの知らせ（無ければ null）
  };
}

// v3.4：二重登録を防ぐ
//  ・登録中は LockService で他の登録を待たせる（ほぼ同時に届いた同じ申請が両方入らないように）
//  ・同じ職員・同じ日・同じカテゴリ・同じ種別の申請が「申請中」か「承認済（受付済）」で既にあれば、
//    新しく登録せずに既存の申請を返す（duplicate: true）。「却下（相談）」は対象外
//  ・申請IDが同じ秒にかぶったら末尾に -2, -3 … を付けて重ならないようにする
function addRequest(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = SS.getSheetByName(SHEET_REQUESTS);
    const rows = sheet.getDataRange().getValues();
    const category = data.category || '有給';
    if (category === '忌引') { data.type = KIBIKI_TYPE; data.days = 1; }   // v3.8：忌引は必ず全日・1日
    if (category === '残業') {                                              // v4.0：残業は時刻と理由を確認、消化数は0
      data.type = String(data.type || '').replace(/[~～-]/, '〜');
      if (!zangyoHours_(data.type)) return { conflict: true, error: '残業の時刻が正しくありません（15分単位で、終わりは始まりより後にしてください）' };
      if (!String(data.memo || '').trim()) return { conflict: true, error: '残業の理由を入力してください' };
      data.days = 0;
    }
    if (category === '遅刻') {                                              // v4.3：遅刻も時刻と理由を確認、消化数は0
      data.type = String(data.type || '').replace(/[~～-]/, '〜');
      if (!chikokuMin_(data.type)) return { conflict: true, error: '遅刻の時刻が正しくありません（5分単位で、出勤した時刻は出勤予定より後にしてください）' };
      if (!String(data.memo || '').trim()) return { conflict: true, error: '遅刻の理由を入力してください' };
      data.days = 0;
    }

    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      if (r[0] === '') continue;
      if (String(r[1]) !== String(data.staffId)) continue;
      if (formatDate(r[4]) !== String(data.date)) continue;
      if (String(r[7] || '有給') !== String(category)) continue;
      if (String(r[5]) !== String(data.type)) continue;
      if (r[9] === '申請中' || r[9] === '承認済') {
        const dup = rowToRequest(r);
        dup.duplicate = true;
        return dup;
      }
    }

    // v3.7：同じ日に、合わせて1日を超える休みは登録しない（有給と夏期の重複など）
    const hit = isNotLeave_(category) ? null : findDayConflict_(rows, data.staffId, String(data.date), data.type, data.days, '', false);
    if (hit) return { conflict: true, error: dayConflictMessage_(hit) };

    // v3.8：忌引は種別・日数をサーバー側で決め直し、就業規則の上限などを確認する
    let memo = String(data.memo || '');
    if (category === '忌引') {
      const ng = checkKibiki_(rows, data, getStaffById(data.staffId));
      if (ng) return { conflict: true, error: ng };
      const death = Utilities.formatDate(ymd_(data.kibikiDeath), 'Asia/Tokyo', 'yyyy-MM-dd');
      const tag = kibikiTag_(String(data.kibikiRel), death);
      memo = memo.indexOf(tag) === 0 ? memo : (tag + (memo ? ' ／ ' + memo : ''));
    }

    const now = new Date();
    const base = 'REQ' + Utilities.formatDate(now, 'Asia/Tokyo', 'yyyyMMddHHmmss');
    const ids = {};
    for (let i = 1; i < rows.length; i++) ids[String(rows[i][0])] = true;
    let id = base, n = 2;
    while (ids[id]) { id = base + '-' + n; n++; }

    const ts = Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
    const staff = getStaffById(data.staffId);
    const garden = staff ? staff.garden : (data.garden || '');
    sheet.appendRow([id,data.staffId,data.name,garden,data.date,data.type,data.days,
      category,memo,'申請中','','','',ts]);
    SpreadsheetApp.flush();   // 次の登録が来る前に確実に書き込む
    return {id,staffId:data.staffId,name:data.name,garden,date:data.date,type:data.type,
      days:data.days,category:category,memo:memo,
      status:'申請中',approver:'',approvedAt:'',rejectedReason:'',createdAt:ts};
  } finally {
    lock.releaseLock();
  }
}

function updateRequestStatus(reqId, status, approver, reason) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SS.getSheetByName(SHEET_REQUESTS);
    const rows = sheet.getDataRange().getValues();
    const now = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === reqId) {
        const prevStatus = rows[i][9];
        // v3.7：受付するとき、同じ日にすでに受付済の休みがあって合わせて1日を超えるなら受付しない
        if (status === '承認済' && prevStatus !== '承認済' && !isNotLeave_(rows[i][7])) {
          const hit = findDayConflict_(rows, rows[i][1], formatDate(rows[i][4]), rows[i][5], rows[i][6], i, true);
          if (hit) return { conflict: true, error: dayConflictMessage_(hit) };
        }
        sheet.getRange(i+1,10).setValue(status);
        sheet.getRange(i+1,11).setValue(approver);
        sheet.getRange(i+1,12).setValue(now);
        sheet.getRange(i+1,13).setValue(reason);
        // すでに承認済みの申請をもう一度承認しても、日数は二重に引かない
        if (status === '承認済' && prevStatus !== '承認済') {
          updateStaffUsed(rows[i][1], Number(rows[i][6]), rows[i][7]);
        }
        return rowToRequest(sheet.getRange(i+1,1,1,reqWidth_(sheet)).getValues()[0]);
      }
    }
    return null;
  } finally {
    lock.releaseLock();
  }
}

function updateStaffUsed(staffId, days, category) {
  if (category === '忌引') return;   // v3.8：忌引は特別休暇。職員マスタの取得済み日数は動かさない
  if (isNotLeave_(category)) return;   // v4.0：残業、v4.3：遅刻は休みではない
  const sheet = SS.getSheetByName(SHEET_STAFF);
  const rows = sheet.getDataRange().getValues();
  const add = (v) => parseFloat(((Number(v)||0) + days).toFixed(3));
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === staffId) {
      if (category === '夏期') {
        sheet.getRange(i+1,9).setValue(add(rows[i][8]));        // I列 夏季取得済
      } else if (category === '時間単位') {
        sheet.getRange(i+1,11).setValue(add(rows[i][10]));      // K列 時間休取得済
        sheet.getRange(i+1,7).setValue(add(rows[i][6]));        // G列 取得済み（時間休は年休の一部）
      } else {
        sheet.getRange(i+1,7).setValue(add(rows[i][6]));        // G列 取得済み
      }
      break;
    }
  }
}

// ============================================================
// メール通知（メールアドレスが入っていない職員・園長には送らない）
// ============================================================
function isMail(v) { return String(v || '').indexOf('@') > 0; }

function sendMailToEncho(req) {
  try {
    const staff = getStaffById(req.staffId);
    if (!staff || !isMail(staff.enchoEmail)) return;
    const cat = req.category==='夏期'?'夏季休暇':req.category==='時間単位'?'時間単位有給':req.category==='忌引'?'忌引休暇（特別休暇）':isNotLeave_(req.category)?req.category:'年次有給休暇';
    GmailApp.sendEmail(staff.enchoEmail,
      `【UQ checker】${req.category==='忌引'?'忌引休暇':isNotLeave_(req.category)?req.category:'有給'}申請 - ${req.name} (${req.date})`,
      `${staff.garden} 園長 様\n\n${req.name}さんから${cat}の申請が届きました。\n\n` +
      (req.category==='残業'
        ? `■ 残業する日：${req.date}\n■ 時間：${req.type}（${zangyoHours_(req.type)}時間）\n■ 理由：${req.memo||''}\n■ 申請日時：${req.createdAt}\n\n`
        : req.category==='遅刻'
        ? `■ 遅刻の日：${req.date}\n■ 時刻：${req.type}（${chikokuMin_(req.type)}分）\n■ 理由：${req.memo||''}\n■ 申請日時：${req.createdAt}\n\n`
        : `■ 取得希望日：${req.date}\n■ 種別：${req.type}（${req.days}日/時間）\n` +
      `■ メモ：${req.memo||'なし'}\n■ 申請日時：${req.createdAt}\n\n`) +
      `園長画面から受付をお願いします（別の日をお願いしたい場合は「相談」を使ってください）。\n\n──\nUQ checker`);
  } catch(e) { Logger.log('メール送信エラー: '+e.message); }
}

function sendMailToStaff(req, result) {
  try {
    const staff = getStaffById(req.staffId);
    if (!staff || !isMail(staff.email)) return;
    const kind = req.category === '忌引' ? '忌引休暇' : isNotLeave_(req.category) ? req.category : '有給';
    GmailApp.sendEmail(staff.email,
      result==='相談' ? `【UQ checker】園長から相談があります - ${req.date}` : `【UQ checker】申請受付のお知らせ - ${req.date}`,
      (result==='相談'
        ? `${req.name} さん\n\n${req.date}の${kind}申請について、園長から相談があります。\n園長と話して、必要なら別の日で申請し直してください。\n\n`
        : `${req.name} さん\n\n${req.date}の${kind}申請を受け付けました。\n\n`) +
      `■ 取得希望日：${req.date}\n■ 種別：${req.type}\n■ 受付者：${req.approver}\n` +
      (req.rejectedReason?`■ 相談内容：${req.rejectedReason}\n`:'') +
      `\n──\nUQ checker`);
  } catch(e) { Logger.log('メール送信エラー: '+e.message); }
}

// ------------------------------------------------------------
// 職員の申請カレンダー用（v3.8）
//  garden … 園名（必須。空なら何も返さない）
//  from, to … 'yyyy-MM-dd'（その日を含む）。省略時は制限なし
// ------------------------------------------------------------
function getGardenCalendar_(garden, from, to) {
  garden = String(garden || '');
  if (!garden) return [];
  const sheet = SS.getSheetByName(SHEET_REQUESTS);
  if (!sheet) return [];
  const rows = sheet.getDataRange().getValues();
  const norm = v => {
    if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd');
    const m = String(v || '').match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
    return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : '';
  };
  from = String(from || ''); to = String(to || '');
  const out = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[0] === '' || String(r[3]) !== garden) continue;
    const st = String(r[9] || '');
    if (st !== '申請中' && st !== '承認済') continue;
    if (isNotLeave_(r[7])) continue;   // v4.0：残業、v4.3：遅刻は休みではない
    const d = norm(r[4]);
    if (!d || (from && d < from) || (to && d > to)) continue;
    const t = String(r[5] || '');
    const part = String(r[7]) === '時間単位' ? t
               : t.indexOf('午前') >= 0 ? '午前'
               : t.indexOf('午後') >= 0 ? '午後' : '1日';
    out.push({ date: d, staffId: String(r[1]), name: String(r[2]), part: part, status: st === '承認済' ? '受付済' : '申請中' });
  }
  return out;
}


// ============================================================
// 取得履歴（v3.9）
// ============================================================
const HIST_HEAD = ['履歴ID','職員ID','氏名','園名','取得日','区分','時間','日数','出所','状態',
                   '入力者','入力日時','確認者','確認日時','メモ','差し戻し理由','反映先'];
function histSheet_() {
  let sh = SS.getSheetByName(SHEET_HISTORY);
  if (!sh) {
    sh = SS.insertSheet(SHEET_HISTORY);
    sh.appendRow(HIST_HEAD);
    sh.getRange(1, 1, 1, HIST_HEAD.length).setFontWeight('bold').setBackground('#4169e1').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  }
  return sh;
}
function histTs_(v) {
  if (!v) return '';
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd HH:mm');
  return String(v);
}
function histDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Tokyo', 'yyyy-MM-dd');
  const m = String(v || '').match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : String(v || '');
}
function rowToHist_(r) {
  return {
    id: String(r[0]), staffId: String(r[1]), name: r[2], garden: r[3], date: histDate_(r[4]),
    kind: r[5], hours: Number(r[6]) || 0, days: Number(r[7]) || 0, source: r[8], status: r[9],
    inputBy: r[10], inputAt: histTs_(r[11]), confirmBy: r[12], confirmAt: histTs_(r[13]),
    memo: r[14] || '', reason: r[15] || '', applied: r[16] || '',
    fix: jsonOf_(r[17]),        // v4.1：職員からの修正のお願い（無ければ null）
    fixReply: jsonOf_(r[18])    // v4.1：修正のお願いへの返事（無ければ null）
  };
}
function getLeaveHistory_(staffId, garden) {
  const g = String(garden || '').trim();
  if (!g) return { ok: true, data: [] };
  const sh = SS.getSheetByName(SHEET_HISTORY);
  if (!sh || sh.getLastRow() < 2) return { ok: true, data: [] };
  const rows = sh.getDataRange().getValues().slice(1);
  const list = rows.filter(r => r[0] !== '' && String(r[3]) === g && String(r[9]) !== '取消' &&
                                (!staffId || String(r[1]) === String(staffId)))
                   .map(rowToHist_)
                   .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return { ok: true, data: list };
}
function addLeaveHistory_(data) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const staff = getStaffById(String(data.staffId || ''));
    if (!staff) return { ok: false, error: '職員が見つかりません' };
    if (String(staff.garden) !== String(data.garden || '')) return { ok: false, error: 'この園の職員ではありません' };
    const date = histDate_(data.date);
    const d = ymd_(date);
    if (!d) return { ok: false, error: '日付の形が正しくありません' };
    const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
    if (date > today) return { ok: false, error: '今日より先の日は「申請」から申請してください' };
    if (staff.hire && date < histDate_(staff.hire)) return { ok: false, error: '入職日より前の日は入力できません' };
    const kind = data.kind === '時間休' ? '時間休' : '1日';
    const daily = Number(staff.dailyHours) > 0 ? Number(staff.dailyHours) : 8;
    let hours = kind === '1日' ? daily : Number(data.hours);
    if (kind === '時間休' && (!(hours > 0) || hours >= daily)) return { ok: false, error: '時間休は1日の所定時間（' + daily + '時間）より短い時間で入力してください' };
    const days = kind === '1日' ? 1 : Math.round(hours / daily * 1000) / 1000;
    // 同じ日の重なりチェック（取得履歴の確定・確認待ち／申請ログの申請中・受付済）
    const sh = histSheet_();
    const hr = sh.getDataRange().getValues();
    for (let i = 1; i < hr.length; i++) {
      if (hr[i][0] === '' || String(hr[i][1]) !== String(staff.id)) continue;
      if (histDate_(hr[i][4]) !== date) continue;
      if (hr[i][9] === '確定' || hr[i][9] === '確認待ち') return { ok: false, error: date + ' はすでに記録があります（' + hr[i][9] + '）' };
    }
    const rq = SS.getSheetByName(SHEET_REQUESTS);
    if (rq) {
      const rr = rq.getDataRange().getValues();
      for (let i = 1; i < rr.length; i++) {
        if (rr[i][0] === '' || String(rr[i][1]) !== String(staff.id)) continue;
        if (formatDate(rr[i][4]) !== date) continue;
        if (rr[i][9] === '申請中' || rr[i][9] === '承認済') return { ok: false, error: date + ' は有休チェッカーで申請済みです（申請の履歴を見てください）' };
      }
    }
    const id = 'H' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMddHHmmss') + '-' + Math.floor(Math.random() * 1000);
    sh.appendRow([id, staff.id, staff.name, staff.garden, date, kind, hours, days, '本人入力', '確認待ち',
                  staff.name, new Date(), '', '', String(data.memo || '').slice(0, 200), '', '']);
    return { ok: true, data: { id: id, date: date, kind: kind, hours: hours, days: days, status: '確認待ち' } };
  } finally {
    lock.releaseLock();
  }
}
function findHistRow_(sh, id) {
  const rows = sh.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) if (String(rows[i][0]) === String(id)) return { i: i, row: rows[i] };
  return null;
}
function cancelLeaveHistory_(id, staffId, garden) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = histSheet_();
    const f = findHistRow_(sh, id);
    if (!f) return { ok: false, error: '記録が見つかりません' };
    if (String(f.row[1]) !== String(staffId) || String(f.row[3]) !== String(garden || '')) return { ok: false, error: 'ご本人の記録ではありません' };
    if (f.row[9] !== '確認待ち' && f.row[9] !== '差し戻し') return { ok: false, error: '確定した記録は取り消せません（園長に相談してください）' };
    sh.getRange(f.i + 1, 10).setValue('取消');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
function returnLeaveHistory_(id, garden, approver, reason) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = histSheet_();
    const f = findHistRow_(sh, id);
    if (!f) return { ok: false, error: '記録が見つかりません' };
    if (String(f.row[3]) !== String(garden || '')) return { ok: false, error: 'この園の記録ではありません' };
    if (f.row[9] !== '確認待ち') return { ok: false, error: '確認待ちの記録ではありません' };
    sh.getRange(f.i + 1, 10).setValue('差し戻し');
    sh.getRange(f.i + 1, 13, 1, 2).setValues([[approver || '園長', new Date()]]);
    sh.getRange(f.i + 1, 16).setValue(String(reason || '').slice(0, 200));
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
function confirmLeaveHistory_(id, garden, approver) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = histSheet_();
    const f = findHistRow_(sh, id);
    if (!f) return { ok: false, error: '記録が見つかりません' };
    if (String(f.row[3]) !== String(garden || '')) return { ok: false, error: 'この園の記録ではありません' };
    if (f.row[9] !== '確認待ち') return { ok: false, error: '確認待ちの記録ではありません（すでに受付済みかもしれません）' };
    const res = applyHistToMaster_(String(f.row[1]), garden, histDate_(f.row[4]), String(f.row[5]), Number(f.row[7]) || 0, approver);
    if (res.error) return { ok: false, error: res.error };
    const applied = res.applied;
    sh.getRange(f.i + 1, 10).setValue('確定');
    sh.getRange(f.i + 1, 13, 1, 2).setValues([[approver || '園長', new Date()]]);
    sh.getRange(f.i + 1, 17).setValue(applied);
    return { ok: true, applied: applied };
  } finally {
    lock.releaseLock();
  }
}


// ============================================================
// v4.1：申請の取消・変更のお願い
// ============================================================
const REQ_CHANGE_COL = 15;   // O列：変更のお願い（JSON）
const REQ_REPLY_COL  = 16;   // P列：変更の返事（JSON）
const HALF_TYPES = { '全日': 1, '午前半休': 0.5, '午後半休': 0.5 };

function jsonOf_(v) {
  if (v === '' || v == null) return null;
  try { return JSON.parse(String(v)); } catch (e) { return null; }
}
function nowTs_() { return Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm'); }
function mdOf_(d) { const m = String(d || '').match(/^\d{4}-(\d{2})-(\d{2})/); return m ? Number(m[1]) + '/' + Number(m[2]) : String(d || ''); }
// 申請ログが16列そろっているか（足りなければ列と見出しを足す）
function ensureReqCols_(sheet) {
  if (sheet.getMaxColumns() < REQ_REPLY_COL) sheet.insertColumnsAfter(sheet.getMaxColumns(), REQ_REPLY_COL - sheet.getMaxColumns());
  const h = sheet.getRange(1, REQ_CHANGE_COL, 1, 2).getValues()[0];
  if (h[0] !== '変更のお願い' || h[1] !== '変更の返事') {
    sheet.getRange(1, REQ_CHANGE_COL, 1, 2).setValues([['変更のお願い', '変更の返事']])
         .setFontWeight('bold').setBackground('#4169e1').setFontColor('#ffffff');
  }
}
function reqWidth_(sheet) { return Math.max(14, Math.min(REQ_REPLY_COL, sheet.getMaxColumns())); }
// O列・P列を書く（undefined の側は触らない。null は空にする）
function setChangeCells_(sheet, i, change, reply) {
  ensureReqCols_(sheet);
  if (change !== undefined) sheet.getRange(i + 1, REQ_CHANGE_COL).setValue(change ? JSON.stringify(change) : '');
  if (reply !== undefined) sheet.getRange(i + 1, REQ_REPLY_COL).setValue(reply ? JSON.stringify(reply) : '');
}
// お願いの中身を文章にする（例：「12/20 → 12/22」「全日 → 午前半休」「取り消し」）
function changeText_(r, ch) {
  if (!ch) return '';
  if (ch.kind === 'cancel') return '取り消し';
  if (ch.kind === 'type') {
    const oc = String(r[7] || '有給'), nc = ch.category || oc;
    return oc === nc ? String(r[5] || '') + ' → ' + ch.type
                     : catName_(oc) + '・' + String(r[5] || '') + ' → ' + catName_(nc) + '・' + ch.type;
  }
  if (ch.kind === 'zangyo') return String(r[5] || '').replace('残業 ', '') + ' → ' + String(ch.type).replace('残業 ', '');
  if (ch.kind === 'chikoku') return String(r[5] || '').replace('遅刻 ', '') + ' → ' + String(ch.type).replace('遅刻 ', '');
  if (ch.kind === 'date') return mdOf_(formatDate(r[4])) + ' → ' + mdOf_(ch.date);
  return '';
}
// 申請を探す。見つからない・園が違う・本人でないときはエラーを返す
function findReqRow_(rows, reqId, garden, staffId) {
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) !== String(reqId)) continue;
    if (String(rows[i][3]) !== String(garden || '')) return { error: 'この園の申請ではありません' };
    if (staffId != null && String(rows[i][1]) !== String(staffId)) return { error: '本人の申請ではありません' };
    return { i: i };
  }
  return { error: '申請が見つかりません：' + reqId };
}
function withReqLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = SS.getSheetByName(SHEET_REQUESTS);
    ensureReqCols_(sheet);
    return fn(sheet, sheet.getDataRange().getValues());
  } finally {
    lock.releaseLock();
  }
}

// 職員：自分の「申請中」を取り消す
function cancelRequest_(reqId, staffId, garden) {
  return withReqLock_((sheet, rows) => {
    const f = findReqRow_(rows, reqId, garden, staffId);
    if (f.error) return { ok: false, error: f.error };
    const r = rows[f.i];
    if (String(r[9]) !== '申請中') return { ok: false, error: 'まだ受付されていない申請だけ、ここで取り消せます（受付済は「変更・取消をお願いする」から）' };
    sheet.getRange(f.i + 1, 10, 1, 4).setValues([['取消', '本人', nowTs_(), '本人が取り消し']]);
    setChangeCells_(sheet, f.i, null, undefined);
    writeEditLog([[new Date(), garden, r[1], r[2], '申請の取消（' + reqId + '）', '申請中', '取消', '本人']]);
    return { ok: true, data: reqRow_(sheet, f.i) };
  });
}
function reqRow_(sheet, i) { return rowToRequest(sheet.getRange(i + 1, 1, 1, reqWidth_(sheet)).getValues()[0]); }

// 職員：自分の「受付済」について、変更・取消のお願いを出す
function requestChange_(reqId, staffId, garden, data) {
  const res = withReqLock_((sheet, rows) => {
    const f = findReqRow_(rows, reqId, garden, staffId);
    if (f.error) return { ok: false, error: f.error };
    const r = rows[f.i];
    if (String(r[9]) !== '承認済') return { ok: false, error: '受付済の申請だけ、変更・取消のお願いを出せます' };
    if (jsonOf_(r[14])) return { ok: false, error: 'この申請には、すでに変更のお願いを出しています（取り下げてから出し直してください）' };
    const cat = String(r[7] || '有給');
    const kind = String(data.kind || '');
    const ch = { kind: kind, reason: String(data.reason || '').slice(0, 200), at: nowTs_() };
    if (kind === 'cancel') {
      // そのまま
    } else if (kind === 'type') {
      // v4.2：種類（カテゴリ）も変えられる。日数はここで計算し直す
      const to = chgTypeTarget_(r, cat, data);
      if (to.error) return { ok: false, error: to.error };
      const hit = findDayConflict_(rows, r[1], formatDate(r[4]), to.type, to.days, f.i, false);
      if (hit) return { ok: false, conflict: true, error: dayConflictMessage_(hit) };
      ch.category = to.category; ch.type = to.type; ch.days = to.days;
    } else if (kind === 'zangyo') {
      // v4.2：残業の時間を変える
      if (cat !== '残業') return { ok: false, error: '残業の申請ではありません' };
      const t = String(data.type || '').replace(/[~～]/g, '〜').trim();
      if (!(zangyoHours_(t) > 0)) return { ok: false, error: '残業の時刻が正しくありません（15分単位で、終わりは始まりより後にしてください）' };
      if (t === String(r[5])) return { ok: false, error: 'いまと同じ時間です' };
      ch.type = t;
    } else if (kind === 'chikoku') {
      // v4.3：遅刻の時刻を変える
      if (cat !== '遅刻') return { ok: false, error: '遅刻の申請ではありません' };
      const t = String(data.type || '').replace(/[~～]/g, '〜').trim();
      if (!(chikokuMin_(t) > 0)) return { ok: false, error: '遅刻の時刻が正しくありません（5分単位で、出勤した時刻は出勤予定より後にしてください）' };
      if (t === String(r[5])) return { ok: false, error: 'いまと同じ時刻です' };
      ch.type = t;
    } else if (kind === 'date') {
      if (isNotLeave_(cat)) return { ok: false, error: cat + 'の申請は、日付を変えられません（取り消して出し直してください）' };
      const d = ymd_(data.date);
      if (!d) return { ok: false, error: '変更したい日を選んでください' };
      const nd = Utilities.formatDate(d, 'Asia/Tokyo', 'yyyy-MM-dd');
      if (nd === formatDate(r[4])) return { ok: false, error: 'いまと同じ日です' };
      const hit = findDayConflict_(rows, r[1], nd, r[5], r[6], f.i, false);
      if (hit) return { ok: false, conflict: true, error: dayConflictMessage_(hit) };
      ch.date = nd;
    } else {
      return { ok: false, error: 'お願いの内容を選んでください' };
    }
    setChangeCells_(sheet, f.i, ch, null);
    writeEditLog([[new Date(), garden, r[1], r[2], '変更のお願い（' + reqId + '）', '', changeText_(r, ch), '本人']]);
    return { ok: true, data: reqRow_(sheet, f.i), _mail: { r: r, ch: ch } };
  });
  if (res.ok && res._mail) { sendChangeMailToEncho_(res.data, changeText_(res._mail.r, res._mail.ch), res._mail.ch.reason); }
  delete res._mail;
  return res;
}

// 職員：出したお願いを取り下げる
function withdrawChange_(reqId, staffId, garden) {
  return withReqLock_((sheet, rows) => {
    const f = findReqRow_(rows, reqId, garden, staffId);
    if (f.error) return { ok: false, error: f.error };
    if (!jsonOf_(rows[f.i][14])) return { ok: true, data: reqRow_(sheet, f.i) };
    setChangeCells_(sheet, f.i, null, undefined);
    writeEditLog([[new Date(), garden, rows[f.i][1], rows[f.i][2], '変更のお願いの取り下げ（' + reqId + '）', '', '', '本人']]);
    return { ok: true, data: reqRow_(sheet, f.i) };
  });
}

// 園長：お願いを受付する（中身のとおりに変える）
function approveChange_(reqId, garden, approver) {
  const res = withReqLock_((sheet, rows) => {
    const f = findReqRow_(rows, reqId, garden, null);
    if (f.error) return { ok: false, error: f.error };
    const r = rows[f.i], i = f.i;
    const ch = jsonOf_(r[14]);
    if (!ch) return { ok: false, error: 'この申請には変更のお願いがありません（取り下げられた可能性があります）' };
    if (String(r[9]) !== '承認済') { setChangeCells_(sheet, i, null, undefined); return { ok: false, error: 'この申請は受付済ではなくなっています' }; }
    const cat = String(r[7] || '有給'), days = Number(r[6]) || 0;
    const text = changeText_(r, ch);
    const by = approver || '園長';
    if (ch.kind === 'cancel') {
      updateStaffUsed(r[1], -days, cat);
      // 受付したとき（K列・L列）はそのまま残し、状態と理由だけ変える
      sheet.getRange(i + 1, 10).setValue('取消');
      sheet.getRange(i + 1, 13).setValue('変更のお願いで取り消し' + (ch.reason ? '（' + ch.reason + '）' : ''));
    } else if (ch.kind === 'type') {
      const nc = ch.category || cat;
      const hit = findDayConflict_(rows, r[1], formatDate(r[4]), ch.type, ch.days, i, false);
      if (hit) return { ok: false, conflict: true, error: dayConflictMessage_(hit) };
      updateStaffUsed(r[1], -days, cat);              // 元の種類の取得済みを戻す
      updateStaffUsed(r[1], Number(ch.days), nc);     // 新しい種類で足す
      sheet.getRange(i + 1, 6, 1, 3).setValues([[ch.type, Number(ch.days), nc]]);
    } else if (ch.kind === 'zangyo' || ch.kind === 'chikoku') {
      sheet.getRange(i + 1, 6).setValue(ch.type);
    } else if (ch.kind === 'date') {
      const hit = findDayConflict_(rows, r[1], ch.date, r[5], r[6], i, false);
      if (hit) return { ok: false, conflict: true, error: dayConflictMessage_(hit) };
      const cell = sheet.getRange(i + 1, 5);
      cell.setNumberFormat('@');
      cell.setValue(ch.date);
    } else {
      return { ok: false, error: 'お願いの内容が読み取れません' };
    }
    setChangeCells_(sheet, i, null, { result: '受付', text: text, by: by, at: nowTs_() });
    writeEditLog([[new Date(), garden, r[1], r[2], '変更のお願いを受付（' + reqId + '）', '', text, by]]);
    return { ok: true, data: reqRow_(sheet, i), _text: text };
  });
  if (res.ok) sendChangeResultMail_(res.data, '受付', res._text, '');
  delete res._text;
  return res;
}

// 園長：お願いに「相談」で返す（元の予定のまま）
function rejectChange_(reqId, garden, approver, reason) {
  const res = withReqLock_((sheet, rows) => {
    const f = findReqRow_(rows, reqId, garden, null);
    if (f.error) return { ok: false, error: f.error };
    const r = rows[f.i];
    const ch = jsonOf_(r[14]);
    if (!ch) return { ok: false, error: 'この申請には変更のお願いがありません' };
    const text = changeText_(r, ch), by = approver || '園長';
    setChangeCells_(sheet, f.i, null, { result: '相談', text: text, reason: String(reason || ''), by: by, at: nowTs_() });
    writeEditLog([[new Date(), garden, r[1], r[2], '変更のお願いに相談（' + reqId + '）', text, String(reason || ''), by]]);
    return { ok: true, data: reqRow_(sheet, f.i), _text: text };
  });
  if (res.ok) sendChangeResultMail_(res.data, '相談', res._text, reason || '');
  delete res._text;
  return res;
}

// 園長：申請（申請中・受付済）を取り消す。受付済なら使った日数を戻す
function cancelByEncho_(reqId, garden, approver, reason) {
  const res = withReqLock_((sheet, rows) => {
    const f = findReqRow_(rows, reqId, garden, null);
    if (f.error) return { ok: false, error: f.error };
    const r = rows[f.i], st = String(r[9]);
    if (st !== '申請中' && st !== '承認済') return { ok: false, error: '申請中・受付済の申請だけ取り消せます' };
    const by = approver || '園長';
    if (st === '承認済') updateStaffUsed(r[1], -(Number(r[6]) || 0), String(r[7] || '有給'));
    if (st === '承認済') {   // 受付したとき（K列・L列）はそのまま残す
      sheet.getRange(f.i + 1, 10).setValue('取消');
      sheet.getRange(f.i + 1, 13).setValue('園長が取り消し' + (reason ? '（' + reason + '）' : ''));
    } else {
      sheet.getRange(f.i + 1, 10, 1, 4).setValues([['取消', by, nowTs_(), '園長が取り消し' + (reason ? '（' + reason + '）' : '')]]);
    }
    setChangeCells_(sheet, f.i, null, { result: '園長が取消', text: '取り消し', reason: String(reason || ''), by: by, at: nowTs_() });
    writeEditLog([[new Date(), garden, r[1], r[2], '申請の取消（' + reqId + '）', st === '承認済' ? '受付済' : '申請中', '取消', by]]);
    return { ok: true, data: reqRow_(sheet, f.i) };
  });
  if (res.ok) sendChangeResultMail_(res.data, '園長が取消', '取り消し', reason || '');
  return res;
}

function sendChangeMailToEncho_(req, text, reason) {
  try {
    const staff = getStaffById(req.staffId);
    if (!staff || !isMail(staff.enchoEmail)) return;
    GmailApp.sendEmail(staff.enchoEmail,
      `【UQ checker】変更・取消のお願い - ${req.name} (${req.date})`,
      `${staff.garden} 園長 様\n\n${req.name}さんから、受付済の休みについて変更・取消のお願いが届きました。\n\n` +
      `■ 対象の休み：${req.date}　${req.type}\n■ お願い：${text}\n■ 理由：${reason || 'なし'}\n\n` +
      `園長画面の「受付待ち」から受付をお願いします（難しい場合は「相談」を使ってください）。\n\n──\nUQ checker`);
  } catch (e) { Logger.log('メール送信エラー: ' + e.message); }
}
function sendChangeResultMail_(req, result, text, reason) {
  try {
    const staff = getStaffById(req.staffId);
    if (!staff || !isMail(staff.email)) return;
    const head = result === '受付' ? '変更・取消のお願いを受け付けました'
               : result === '相談' ? '変更・取消のお願いについて、園長から相談があります'
               : '園長が休みの予定を取り消しました';
    GmailApp.sendEmail(staff.email, `【UQ checker】${head} - ${req.date}`,
      `${req.name} さん\n\n${head}。\n\n■ 対象の休み：${req.date}　${req.type}\n■ 内容：${text}\n` +
      (reason ? `■ 園長から：${reason}\n` : '') + `\n──\nUQ checker`);
  } catch (e) { Logger.log('メール送信エラー: ' + e.message); }
}


// ============================================================
// v4.1：取得の記録（取得履歴）の修正のお願い（2026-12-14）
// ============================================================
const HIST_FIX_COL = 18;     // R列：修正のお願い（JSON）
const HIST_REPLY_COL = 19;   // S列：修正の返事（JSON）
function ensureHistCols_(sh) {
  if (sh.getMaxColumns() < HIST_REPLY_COL) sh.insertColumnsAfter(sh.getMaxColumns(), HIST_REPLY_COL - sh.getMaxColumns());
  const h = sh.getRange(1, HIST_FIX_COL, 1, 2).getValues()[0];
  if (h[0] !== '修正のお願い' || h[1] !== '修正の返事') {
    sh.getRange(1, HIST_FIX_COL, 1, 2).setValues([['修正のお願い', '修正の返事']])
      .setFontWeight('bold').setBackground('#4169e1').setFontColor('#ffffff');
  }
}
function setHistFixCells_(sh, i, fix, reply) {
  ensureHistCols_(sh);
  if (fix !== undefined) sh.getRange(i + 1, HIST_FIX_COL).setValue(fix ? JSON.stringify(fix) : '');
  if (reply !== undefined) sh.getRange(i + 1, HIST_REPLY_COL).setValue(reply ? JSON.stringify(reply) : '');
}
function histKindText_(kind, hours) { return kind === '時間休' ? '時間休 ' + (Math.round(Number(hours) * 100) / 100) + '時間' : kind === '半日' ? '半休' : '1日'; }
function histFixText_(row, fix) {
  if (!fix) return '';
  if (fix.kind === 'delete') return 'この日の記録を取り消す';
  if (fix.kind === 'date') return mdOf_(histDate_(row[4])) + ' → ' + mdOf_(fix.date);
  if (fix.kind === 'kind') return histKindText_(row[5], row[6]) + ' → ' + histKindText_(fix.newKind, fix.hours);
  if (fix.kind === 'half') return histKindText_(row[5], row[6]) + ' → 半休';
  if (fix.kind === 'notYukyu') return '有給ではなく' + fix.as + 'だった（有給の記録から外す）';
  return '';
}
// 記録1件分を職員マスタ（残日数）に反映する。sign＝1で足す、-1で戻す
//  基準日以降 … 取得済み（G列）。時間休なら時間休取得済（K列）も
//  基準日の1年前〜前日 … 繰越（F列）から引く（戻すときは足す）
//  それより前 … 反映なし
function applyHistToMaster_(staffId, garden, date, kind, days, approver, sign, forceLabel) {
  sign = sign === -1 ? -1 : 1;
  const ms = SS.getSheetByName(SHEET_STAFF);
  const rows = ms.getDataRange().getValues();
  let r = -1;
  for (let i = 1; i < rows.length; i++) if (String(rows[i][0]) === String(staffId)) { r = i; break; }
  if (r < 0) return { error: '職員マスタに職員が見つかりません' };
  const grant = histDate_(rows[r][18]);   // S列 基準日
  let prevStart = '';
  if (grant) { const g = ymd_(grant); prevStart = Utilities.formatDate(new Date(g.getFullYear() - 1, g.getMonth(), g.getDate()), 'Asia/Tokyo', 'yyyy-MM-dd'); }
  const r3 = v => Math.round(v * 1000) / 1000;
  const who = (approver || '園長') + '（取得履歴 ' + date + (sign < 0 ? ' の修正で戻し' : '') + '）';
  const logs = [];
  // 戻すときは、前に反映したときの区分（反映先）に合わせる
  let where = forceLabel || ((grant && date >= grant) ? '今期' : (grant && date >= prevStart) ? '前期' : 'なし');
  if (String(where).indexOf('今期') === 0) where = '今期';
  else if (String(where).indexOf('前期') === 0) where = '前期';
  else where = 'なし';
  let applied;
  if (where === '今期') {
    const b = Number(rows[r][6]) || 0, a = Math.max(0, r3(b + sign * days));
    ms.getRange(r + 1, 7).setValue(a);
    logs.push([new Date(), garden, staffId, rows[r][1], '取得済み', String(b), String(a), who]);
    if (kind === '時間休') {
      const bh = Number(rows[r][10]) || 0, ah = Math.max(0, r3(bh + sign * days));
      ms.getRange(r + 1, 11).setValue(ah);
      logs.push([new Date(), garden, staffId, rows[r][1], '時間休取得済', String(bh), String(ah), who]);
    }
    applied = '今期（取得済みに加算）';
  } else if (where === '前期') {
    const b = Number(rows[r][5]) || 0, a = Math.max(0, r3(b - sign * days));
    ms.getRange(r + 1, 6).setValue(a);
    logs.push([new Date(), garden, staffId, rows[r][1], '繰越', String(b), String(a), who]);
    applied = '前期（繰越から減算）';
  } else {
    applied = '反映なし（失効済みの期間）';
  }
  writeEditLog(logs);
  return { applied: applied };
}
function withHistLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = histSheet_();
    ensureHistCols_(sh);
    return fn(sh, sh.getDataRange().getValues());
  } finally {
    lock.releaseLock();
  }
}
function findHistIn_(rows, id, garden, staffId) {
  for (let i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) !== String(id)) continue;
    if (String(rows[i][3]) !== String(garden || '')) return { error: 'この園の記録ではありません' };
    if (staffId != null && String(rows[i][1]) !== String(staffId)) return { error: 'ご本人の記録ではありません' };
    return { i: i };
  }
  return { error: '記録が見つかりません' };
}
// 同じ人・同じ日に、ほかの記録や申請（申請中・受付済）がないか
function histDayTaken_(rows, staffId, date, skipI) {
  for (let i = 1; i < rows.length; i++) {
    if (i === skipI || rows[i][0] === '' || String(rows[i][1]) !== String(staffId)) continue;
    if (histDate_(rows[i][4]) !== date) continue;
    if (rows[i][9] === '確定' || rows[i][9] === '確認待ち') return date + ' はすでに記録があります（' + rows[i][9] + '）';
  }
  const rq = SS.getSheetByName(SHEET_REQUESTS);
  if (rq) {
    const rr = rq.getDataRange().getValues();
    for (let i = 1; i < rr.length; i++) {
      if (rr[i][0] === '' || String(rr[i][1]) !== String(staffId) || formatDate(rr[i][4]) !== date) continue;
      if ((rr[i][9] === '申請中' || rr[i][9] === '承認済') && !isNotLeave_(rr[i][7])) return date + ' は有休チェッカーで申請済みです';
    }
  }
  return '';
}
function isImportedHist_(row) { return String(row[8] || '') !== '本人入力'; }

// 職員：自分の「確定」の記録について、修正をお願いする
function requestHistFix_(id, staffId, garden, data) {
  return withHistLock_((sh, rows) => {
    const f = findHistIn_(rows, id, garden, staffId);
    if (f.error) return { ok: false, error: f.error };
    const row = rows[f.i];
    if (String(row[9]) !== '確定') return { ok: false, error: '確定した記録だけ、修正をお願いできます（確認待ちは取り消して入力し直してください）' };
    if (jsonOf_(row[17])) return { ok: false, error: 'この記録には、すでに修正のお願いを出しています' };
    const reason = String(data.reason || '').trim().slice(0, 200);
    if (!reason) return { ok: false, error: '修正の理由を入力してください' };
    const fix = { kind: String(data.kind || ''), reason: reason, at: nowTs_() };
    const staff = getStaffById(String(staffId));
    if (fix.kind === 'delete') {
      // そのまま
    } else if (fix.kind === 'date') {
      const nd = histDate_(data.date);
      if (!ymd_(nd)) return { ok: false, error: '正しい日付を選んでください' };
      const today = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
      if (nd > today) return { ok: false, error: '今日より先の日にはできません' };
      if (staff && staff.hire && nd < histDate_(staff.hire)) return { ok: false, error: '入職日より前の日にはできません' };
      if (nd === histDate_(row[4])) return { ok: false, error: 'いまと同じ日です' };
      const t = histDayTaken_(rows, staffId, nd, f.i);
      if (t) return { ok: false, error: t };
      fix.date = nd;
    } else if (fix.kind === 'kind') {
      const nk = data.newKind === '時間休' ? '時間休' : '1日';
      const daily = staff && Number(staff.dailyHours) > 0 ? Number(staff.dailyHours) : 8;
      const h = nk === '1日' ? daily : Number(data.hours);
      if (nk === '時間休' && (!(h > 0) || h >= daily)) return { ok: false, error: '時間休は1日の所定時間（' + daily + '時間）より短くしてください' };
      if (nk === '時間休' && staff && String(staff.type || '').indexOf('パート') >= 0) return { ok: false, error: 'パートの方は時間休の対象外です' };
      if (nk === String(row[5]) && Number(h) === Number(row[6])) return { ok: false, error: 'いまと同じ内容です' };
      fix.newKind = nk; fix.hours = h; fix.days = nk === '1日' ? 1 : Math.round(h / daily * 1000) / 1000;
    } else if (fix.kind === 'half') {
      // v4.2：半休だった（0.5日）
      const daily = staff && Number(staff.dailyHours) > 0 ? Number(staff.dailyHours) : 8;
      if (String(row[5]) === '半日') return { ok: false, error: 'いまと同じ内容です' };
      fix.newKind = '半日'; fix.hours = daily / 2; fix.days = 0.5;
    } else if (fix.kind === 'notYukyu') {
      // v4.2：有給ではなかった（夏季休暇・特別休暇・欠勤）
      const as = String(data.as || '');
      if (['夏季休暇', '特別休暇', '欠勤'].indexOf(as) < 0) return { ok: false, error: '何の休みだったかを選んでください' };
      fix.as = as;
    } else {
      return { ok: false, error: '修正の内容を選んでください' };
    }
    setHistFixCells_(sh, f.i, fix, null);
    writeEditLog([[new Date(), garden, row[1], row[2], '取得の記録の修正のお願い（' + id + '）', '', histFixText_(row, fix), '本人']]);
    sendHistFixMailToEncho_(row, histFixText_(row, fix), reason);
    return { ok: true, data: rowToHist_(sh.getRange(f.i + 1, 1, 1, HIST_REPLY_COL).getValues()[0]) };
  });
}
function withdrawHistFix_(id, staffId, garden) {
  return withHistLock_((sh, rows) => {
    const f = findHistIn_(rows, id, garden, staffId);
    if (f.error) return { ok: false, error: f.error };
    setHistFixCells_(sh, f.i, null, undefined);
    return { ok: true, data: rowToHist_(sh.getRange(f.i + 1, 1, 1, HIST_REPLY_COL).getValues()[0]) };
  });
}
// 園長：修正のお願いを受付する
function approveHistFix_(id, garden, approver) {
  return withHistLock_((sh, rows) => {
    const f = findHistIn_(rows, id, garden, null);
    if (f.error) return { ok: false, error: f.error };
    const i = f.i, row = rows[i], fix = jsonOf_(row[17]);
    if (!fix) return { ok: false, error: 'この記録には修正のお願いがありません（取り下げられた可能性があります）' };
    if (String(row[9]) !== '確定') return { ok: false, error: '確定の記録ではなくなっています' };
    const by = approver || '園長';
    const staffId = String(row[1]), oldDate = histDate_(row[4]), oldKind = String(row[5]), oldDays = Number(row[7]) || 0;
    const text = histFixText_(row, fix);
    const imported = isImportedHist_(row);
    let note = '';
    if (fix.kind === 'date') {
      const t = histDayTaken_(rows, staffId, fix.date, i);
      if (t) return { ok: false, error: t };
    }
    // 本人入力の記録は、前に反映した分を戻してから、直した内容で反映し直す
    let applied = String(row[16] || '');
    if (!imported) {
      const back = applyHistToMaster_(staffId, garden, oldDate, oldKind, oldDays, by, -1, applied);
      if (back.error) return { ok: false, error: back.error };
    } else {
      note = '取り込んだ記録のため、残日数は自動では変えていません';
    }
    if (fix.kind === 'delete') {
      sh.getRange(i + 1, 10).setValue('取消');
    } else if (fix.kind === 'notYukyu') {
      // 有給の記録から外す。何の休みだったかはメモ（O列）に残す
      sh.getRange(i + 1, 10).setValue('取消');
      sh.getRange(i + 1, 15).setValue(('有給ではなく' + fix.as + '（' + (fix.reason || '') + '）' + (row[14] ? '／' + row[14] : '')).slice(0, 300));
    } else {
      const nd = fix.kind === 'date' ? fix.date : oldDate;
      const chg = fix.kind === 'kind' || fix.kind === 'half';
      const nk = chg ? fix.newKind : oldKind;
      const nh = chg ? Number(fix.hours) : Number(row[6]);
      const nds = chg ? Number(fix.days) : oldDays;
      const c = sh.getRange(i + 1, 5); c.setNumberFormat('@'); c.setValue(nd);
      sh.getRange(i + 1, 6, 1, 3).setValues([[nk, nh, nds]]);
      if (!imported) {
        const res = applyHistToMaster_(staffId, garden, nd, nk, nds, by, 1);
        if (res.error) return { ok: false, error: res.error };
        applied = res.applied;
        sh.getRange(i + 1, 17).setValue(applied);
      }
    }
    setHistFixCells_(sh, i, null, { result: '受付', text: text, note: note, by: by, at: nowTs_() });
    writeEditLog([[new Date(), garden, staffId, row[2], '取得の記録の修正を受付（' + id + '）', '', text, by]]);
    return { ok: true, applied: imported ? note : applied, data: rowToHist_(sh.getRange(i + 1, 1, 1, HIST_REPLY_COL).getValues()[0]) };
  });
}
// 園長：修正のお願いに「相談」で返す（記録は元のまま）
function rejectHistFix_(id, garden, approver, reason) {
  return withHistLock_((sh, rows) => {
    const f = findHistIn_(rows, id, garden, null);
    if (f.error) return { ok: false, error: f.error };
    const row = rows[f.i], fix = jsonOf_(row[17]);
    if (!fix) return { ok: false, error: 'この記録には修正のお願いがありません' };
    const by = approver || '園長';
    setHistFixCells_(sh, f.i, null, { result: '相談', text: histFixText_(row, fix), reason: String(reason || ''), by: by, at: nowTs_() });
    writeEditLog([[new Date(), garden, row[1], row[2], '取得の記録の修正に相談（' + id + '）', histFixText_(row, fix), String(reason || ''), by]]);
    return { ok: true, data: rowToHist_(sh.getRange(f.i + 1, 1, 1, HIST_REPLY_COL).getValues()[0]) };
  });
}
function sendHistFixMailToEncho_(row, text, reason) {
  try {
    const staff = getStaffById(String(row[1]));
    if (!staff || !isMail(staff.enchoEmail)) return;
    GmailApp.sendEmail(staff.enchoEmail,
      `【UQ checker】取得の記録の修正のお願い - ${row[2]} (${histDate_(row[4])})`,
      `${staff.garden} 園長 様\n\n${row[2]}さんから、取得の記録（入職からの有休の取得）について修正のお願いが届きました。\n\n` +
      `■ 対象の記録：${histDate_(row[4])}　${histKindText_(row[5], row[6])}（${row[8]}）\n■ お願い：${text}\n■ 理由：${reason}\n\n` +
      `園長画面の「取得の記録」から受付をお願いします（難しい場合は「相談」を使ってください）。\n\n──\nUQ checker`);
  } catch (e) { Logger.log('メール送信エラー: ' + e.message); }
}


// v4.2：「種類を変える」お願いの行き先を決める（日数はここで計算する）
//  有給（全日・午前半休・午後半休）／時間休（N時間）／夏季休暇（全日）の間で変えられる
//  忌引・残業・遅刻は対象外。夏季は有給とだけ行き来できる。パートは時間休にできない
function chgTypeTarget_(r, cat, data) {
  const nc = String(data.category || cat);
  const t = String(data.type || '').trim();
  if (['有給', '時間単位', '夏期'].indexOf(cat) < 0) return { error: 'この申請は種類を変えられません（取り消して申請し直してください）' };
  if (['有給', '時間単位', '夏期'].indexOf(nc) < 0) return { error: '変更先の種類が正しくありません' };
  if (cat === '夏期' && nc !== '有給') return { error: '夏季休暇は有給（全日）にだけ変えられます' };
  if (nc === '夏期' && cat !== '有給') return { error: '夏季休暇には有給からだけ変えられます' };
  const staff = getStaffById(String(r[1]));
  let days;
  if (nc === '有給') {
    if (!(t in HALF_TYPES)) return { error: '種別が正しくありません' };
    days = HALF_TYPES[t];
  } else if (nc === '夏期') {
    if (t !== '全日（夏季）') return { error: '種別が正しくありません' };
    days = 1;
  } else {
    const m = t.match(/^(\d+(?:\.\d+)?)時間$/);
    const daily = staff && Number(staff.dailyHours) > 0 ? Number(staff.dailyHours) : 8;
    if (!m || !(Number(m[1]) > 0) || Number(m[1]) >= daily) return { error: '時間休は1日の所定時間（' + daily + '時間）より短くしてください' };
    if (staff && String(staff.type || '').indexOf('パート') >= 0) return { error: 'パートの方は時間休の対象外です' };
    days = Math.round(Number(m[1]) / daily * 1000) / 1000;
  }
  if (nc === cat && t === String(r[5])) return { error: 'いまと同じ内容です' };
  return { category: nc, type: t, days: days };
}
