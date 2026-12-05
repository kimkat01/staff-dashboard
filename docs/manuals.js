/* =============================================================
   規約・マニュアル 文書一覧（全園共通の設定ファイル）
   職員ダッシュボード（index.html）と PDF内検索（docs/viewer.html）の
   両方がこのファイルを読みます。一覧を直すときはここだけ直せばOKです。

   PDFの置き場所：
     docs/common/   … 全園共通の資料
     docs/○○/      … 園ごとの資料（○○＝下の GARDEN_FOLDERS のフォルダ名）
   園ごとのフォルダ内のファイル名は全園でそろえる（例：part-shugyo-kisoku.pdf）。

   園を追加するとき：
     ① GARDEN_FOLDERS に「園名：フォルダ名」を1行足す
     ② docs/フォルダ名/ にPDFを置く
     ③ MANUALS に「フォルダ名：一覧」を足す
   ============================================================= */

/* 園名（URLの ?garden= と同じ正式名）→ フォルダ名。
   フォルダ名はシフトデータ（data/○○.json）と同じキーにそろえる。 */
var GARDEN_FOLDERS = {
  "しおどめ保育園つくば":   "tsukuba",
  "ふれあいしおどめ保育園": "fureai_shiodome",
  "しおどめ保育園三郷中央": "misato_chuo",
  "守谷しおどめ保育園":     "moriya_shiodome",
  "しおどめ保育園春日部":   "kasukabe",
  "しおどめ保育園江戸川中央": "edogawa_chuo",
  "ふれあいしおどめ保育園八潮": "fureai_yashio",
  "しおどめ保育園八潮駅北": "yashio_ekikita",
  "しおどめ保育園越谷":     "koshigaya",
  "しおどめ保育園小規模認可": "shokibo_ninka",
  "八潮しおどめ保育園":     "yashio_shiodome",
  "しおどめ保育園稲城":     "inagi",
  "認定こども園しおどめの森": "shiodome_no_mori"
};

/* 園のダッシュボードが別のリポジトリにある園だけ、PDF内検索の「Home」の戻り先を書く。
   書いていない園は staff-dashboard（?garden=園名）に戻る。 */
var GARDEN_HOMES = {
  "ふれあいしおどめ保育園": "https://kimkat01.github.io/fureai-moriya-staff-dashboard/"
};

/* 文書一覧。common は全園に表示され、園の一覧の後ろに付く。
   title=表示名／file=PDFファイル名（半角英数字） */
var MANUALS = {
  /* law:"s" のグループは学校法人柴学園の園だけに出す（社会福祉法人雄雅会＝園コードがYの園には出さない）。
     law を書かないグループは全園に出る。 */
  /* enchoOnly:true のグループは、園長ダッシュボード（ナレッジボード）の「規約・マニュアル」にだけ出る。
     職員ダッシュボードには出ない。 */
  common: [
    { label:"法人規程", enchoOnly:true, law:"s", docs:[
      { title:"経理規程（法人）", file:"keiri-kitei.pdf" }
    ]},
    /* カスタマーハラスメント防止マニュアル：法人ごとに版が違うので law で出し分け（2026-10-01作成版） */
    { label:"マニュアル", law:"s", docs:[
      { title:"カスタマーハラスメント防止マニュアル", file:"customer-harassment-shiba.pdf" }
    ]},
    { label:"マニュアル", law:"y", docs:[
      { title:"カスタマーハラスメント防止マニュアル", file:"customer-harassment-yuga.pdf" }
    ]},
    { label:"参考資料", docs:[
      { title:"こども性暴力防止法の施行について", file:"kodomo-seibouryoku-hou.pdf" }
    ]}
  ],
  shiodome_no_mori: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正社員）",     file:"seiki-shugyo-kisoku.pdf" },
      { title:"就業規則（パートタイム社員）", file:"part-shugyo-kisoku.pdf" }
    ]}
  ],
  fureai_shiodome: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" }
    ]}
  ],
  inagi: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"管理職手当等支給基準",   file:"kanrishoku-teate-kijun.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  yashio_shiodome: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  moriya_shiodome: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  misato_chuo: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]},
    { label:"BCP・防災", docs:[
      { title:"業務継続計画（BCP）", file:"bcp.pdf" }
    ]}
  ],
  kasukabe: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]},
    /* こども性暴力防止法（2026-12-01制定、春日部園版） */
    { label:"こども性暴力防止法", docs:[
      { title:"性暴力の疑いを把握した場合の報告ルール", file:"seiboryoku-hokoku-rule.pdf" },
      { title:"性暴力の疑いを把握した場合の対応ルール", file:"seiboryoku-taio-rule.pdf" },
      { title:"対応フロー（別紙）",                     file:"seiboryoku-taio-flow.pdf" }
    ]}
  ],
  shokibo_ninka: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  koshigaya: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  edogawa_chuo: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  yashio_ekikita: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  fureai_yashio: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]}
  ],
  tsukuba: [
    { label:"規約・マニュアル", docs:[
      { title:"就業規則（正規職員）",   file:"seiki-shugyo-kisoku.pdf" },
      { title:"給与規程（正規職員）",   file:"seiki-kyuyo-kitei.pdf" },
      { title:"管理職手当支給基準",     file:"kanrishoku-teate-kijun.pdf" },
      { title:"就業規則（パート職員）", file:"part-shugyo-kisoku.pdf" },
      { title:"育児介護休業規程",       file:"ikuji-kaigo-kyugyo-kitei.pdf" }
    ]},
    { label:"BCP・防災", docs:[
      { title:"業務継続計画（BCP）", file:"bcp.pdf" },
      { title:"防災・防犯マニュアル", file:"bousai-bouhan-manual.pdf" }
    ]}
  ]
};

/* 社会福祉法人雄雅会（園コードY）の園キー。gardens.js を読み込んでいないページ
   （例：ふれあいしおどめ保育園の専用リポジトリ）でも法人を判定できるようにするための予備。
   これ以外の園キーは学校法人柴学園として扱う。 */
var LAW_Y_FOLDERS = ["yashio_shiodome", "moriya_shiodome", "shiodome_nakayoshi"];

/* 園名（または園キー）から、表示するグループ一覧を作る（file は docs/ からの相対パスに変換済み）
   opts.encho=true のときは園長向け（enchoOnly のグループも含める）。 */
function manualGroupsFor(garden, opts){
  opts = opts || {};
  var folder = GARDEN_FOLDERS[garden] || (MANUALS[garden] && garden !== "common" ? garden : "");
  if(!folder && typeof findGarden === "function"){       // 園マスタ（gardens.js）があれば、そちらでも探す
    var m = findGarden(garden);
    if(m && MANUALS[m.key]) folder = m.key;
  }
  // 園の法人（園マスタ gardens.js の園コードの頭文字：S＝柴学園／Y＝雄雅会）
  var gm = (typeof findGarden === "function") ? findGarden(garden) : null;
  var law = gm && gm.code ? gm.code.charAt(0).toLowerCase() : "";
  if(!law && folder) law = LAW_Y_FOLDERS.indexOf(folder) >= 0 ? "y" : "s";   // gardens.js を読まないページ用の予備判定
  var sets = [];
  if(folder && MANUALS[folder]) sets.push({ dir:folder, groups:MANUALS[folder] });
  sets.push({ dir:"common", groups:MANUALS.common || [] });
  var out = [];
  sets.forEach(function(s){
    s.groups.forEach(function(g){
      if(g.enchoOnly && !opts.encho) return;             // 園長専用は職員には出さない
      if(g.law && law && g.law !== law) return;          // 別法人の規程は出さない
      out.push({ label:g.label, docs:g.docs.map(function(d){
        return { title:d.title, file:s.dir + "/" + d.file };
      })});
    });
  });
  return out;
}
