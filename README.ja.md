# eMarkdown

[English](README.md) | **日本語** | [Tiếng Việt](README.vi.md)

eMarkdown は Windows 10/11 x64 向けの軽量な Markdown ビューアー / エディターです。完全に**オフライン**で動作し、**表示モード**（既定）と**編集モード**（画面分割）の 2 つのモードがあります。Mermaid、Graphviz、KaTeX、Shift-JIS に対応し、UI は日本語 / ベトナム語 / 英語に対応しています。

<!-- スクリーンショット: docs/screenshot.png を追加したら次の行のコメントを外してください -->
<!-- ![eMarkdown](docs/screenshot.png) -->

**ダウンロード:** ビルド済みの zip は [Releases](../../releases) ページにあります。展開して `install.bat` を実行するか、`eMarkdown.exe` をそのまま実行してください。

- **本体:** C# WinForms、.NET Framework 4.8（Windows に標準搭載）。
- **表示:** WebView2（Windows 10/11 に標準搭載）。
- **UI:** HTML/JS を `web\` フォルダーにバンドル済み。アプリはインターネットから何もダウンロードしません。

---

## 1. ビルド環境の準備（初回のみ）

| ツール | バージョン | 備考 |
|---|---|---|
| Node.js | 20 LTS 以降 | JS のバンドル用（esbuild、mermaid、CodeMirror など） |
| .NET SDK | 8 以降 | `eMarkdown.exe` のビルド用（ターゲットは .NET Framework 4.8） |

- `npm install` と NuGet のため、**初回のみ**インターネット接続が必要です。2 回目以降は `node_modules` と NuGet キャッシュがあるのでオフラインでビルドできます。
- Visual Studio、Rust、.NET Framework Developer Pack は**不要**です。`Microsoft.NETFramework.ReferenceAssemblies` パッケージで代替しています。

## 2. ビルド

```bat
build.bat            :: 通常ビルド
build.bat clean      :: node_modules / build / dist を削除して最初からビルド
build.bat nopause    :: 最後にキー入力を待たない（自動実行用）
```

スクリプトは次の 4 ステップを実行します。
1. `npm install`
2. `node scripts\check-i18n.mjs`（翻訳チェック）、続いて `node scripts\build-web.mjs`
3. `dotnet build`
4. ファイルを集めて zip を作成

**バージョン**は `package.json` の `version` フィールドの 1 か所だけで管理します。`build.bat` がこれを読み取り、exe と zip のファイル名の両方に反映します。

**出力:**

```
dist\eMarkdown\                    ← アプリフォルダー（そのまま実行可能・ポータブル）
dist\eMarkdown_x64_v1.0.0.zip      ← 配布用パッケージ
```

**すぐに試す:** `dist\eMarkdown\eMarkdown.exe dist\eMarkdown\samples\sample.md`

**UI のデバッグ:** `eMarkdown.exe --devtools` で起動し、`Ctrl+Shift+I` で DevTools を開きます。

## 3. ユーザーの PC へのインストール

1. zip を展開します。
2. `install.bat` を実行します。管理者権限は不要です。スクリプトは次を行います。
   - アプリを `%LOCALAPPDATA%\Programs\eMarkdown` にコピー。
   - `.md` / `.markdown` を HKCU に登録。
   - スタートメニューにショートカットを作成。
3. **.md の既定アプリにする（初回のみ）:** Windows 10/11 ではアプリが自分自身を既定に設定できません。**設定 > アプリ > 既定のアプリ > eMarkdown** を開くか、.md を右クリック > **プログラムから開く > eMarkdown > 常に使う** を選びます。アプリの **ヘルプ > .md の既定アプリに設定** メニューからもこの設定画面を開けます。

アンインストールは `uninstall.bat` で行います。

> **WebView2 がない PC**（古い Windows 10、オフライン環境）: Microsoft の *Evergreen Standalone Installer x64* をダウンロードし、`redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe` として保存してから再ビルドします。`build.bat` が zip に同梱し、WebView2 がない場合は `install.bat` が自動でインストールします。

## 4. 機能

| 分類 | 内容 |
|---|---|
| モード | 表示（既定）/ 分割編集（`Ctrl+E`）、スクロール同期、分割バーのドラッグ（ダブルクリックで 50% に戻る） |
| タブ | ファイルごとにタブ、ドラッグで並べ替え、中クリックで閉じる、右クリックメニュー。設定で**ファイルごとに別ウィンドウ**も選択可 |
| ファイル | 新規、開く、保存、名前を付けて保存、すべて保存、最近使ったファイル、再読み込み、エンコードを指定して開き直す、印刷 / PDF として保存、ウィンドウへのドラッグ＆ドロップ、外部で変更されたら自動再読み込み、閉じるときに保存確認 |
| 編集（メモ帳と同様） | 元に戻す/やり直し、切り取り/コピー/貼り付け/削除、検索（`Ctrl+F`）、次を検索（`F3`/`Shift+F3`）、置換（`Ctrl+H`、正規表現対応）、行へ移動（`Ctrl+G`）、すべて選択、日付と時刻（`F5`） |
| 書式 / 表示 | 右端で折り返す、フォント（Windows のフォントダイアログ）、ズーム（`Ctrl +/-/0`、`Ctrl+ホイール`）、ステータスバー、行番号、ライト/ダーク/システムのテーマ、全画面（`F11`） |
| エンコード | UTF-8 / UTF-8 BOM / **Shift-JIS** / UTF-16 を自動判定。ステータスバーでエンコードと改行コード（CRLF/LF/CR）を変更可。Shift-JIS で保存できない文字があると警告 |
| レンダリング | GFM（表、タスクリスト、脚注、自動リンク）、GitHub アラート（`> [!NOTE]`）、コードのハイライト、コードのコピーボタン |
| 図 | **Mermaid**（flowchart、sequence、gantt、class、ER、state、pie、mindmap、timeline など）、**Graphviz**（` ```dot `）、**KaTeX**（`$..$`、`$$..$$`、` ```math `） |
| 画像 | 相対パス・絶対パスのローカル画像を表示（内部ホスト経由、ネットワーク接続なし） |
| UI 言語 | 日本語 / Tiếng Việt / English。既定では Windows に合わせて自動選択。**表示 > 言語** または設定からいつでも切り替え可能（再起動不要）。アプリ自身のメッセージも翻訳済み（はい/いいえ ボタンは Windows の言語に従います） |
| セキュリティ | CSP ですべてのネットワーク接続をブロック、DOMPurify で HTML を無害化、外部リンクは確認してからブラウザーで開く |

## 5. 高速化の工夫

- **起動時**に読み込むのは markdown-it と DOMPurify だけです。
- **必要になったときに読み込むもの:**
  - CodeMirror: 編集モードに入ったとき。
  - Mermaid: ファイルに mermaid 図があるとき。
  - Graphviz: ファイルに dot 図があるとき。
  - KaTeX: ファイルに数式があるとき。
  - highlight.js: ファイルにコードブロックがあるとき。
- 図はキャッシュされます。入力中は新しい図が描き終わるまで古い図を表示し続けるので、画面がちらつきません。
- プロセスは 1 つだけなので、2 つ目のファイルはすぐにタブで開きます。すべてのウィンドウが 1 つの WebView2 環境を共有します。

## 6. プロジェクト構成

```
eMarkdown/
├─ build.bat                 ← ビルド + zip 作成（バージョンは package.json から取得）
├─ package.json              ← JS ライブラリ
├─ scripts/build-web.mjs     ← esbuild バンドル + KaTeX コピー + THIRD-PARTY-NOTICES
├─ scripts/check-i18n.mjs    ← 翻訳漏れがあるとビルドを失敗させる
├─ app/                      ← C#（.NET Framework 4.8、WinForms + WebView2）
│  ├─ Program.cs             ← エントリ、単一インスタンス、--register/--unregister
│  ├─ Ipc.cs                 ← 名前付きパイプ: 実行中のプロセスにファイルを渡す
│  ├─ AppHost.cs             ← ウィンドウ管理、設定、WebView2 環境
│  ├─ MainForm.cs            ← 1 ウィンドウ = 1 WebView2、JS からのコマンド処理（RPC）
│  ├─ FileService.cs         ← 読み書き、エンコード・改行コード判定、安全な保存
│  ├─ FileWatch.cs           ← 外部での変更を検知
│  ├─ FileAssoc.cs           ← .md を HKCU に登録
│  ├─ Strings.cs             ← アプリ自身のメッセージ (ja/vi/en)
│  └─ Json.cs, app.ico, app.manifest, eMarkdown.csproj
├─ src/                      ← UI の JavaScript
│  ├─ main.js                ← 制御: タブ、モード、ファイル、メニュー、ショートカット
│  ├─ editor.js              ← CodeMirror 6（遅延読み込み）
│  ├─ markdown.js            ← markdown-it + プラグイン（task、math、alert、data-line）
│  ├─ diagrams.js            ← Mermaid / Graphviz / KaTeX（遅延読み込み + キャッシュ）
│  ├─ preview.js, findbar.js, ui.js, i18n.js, settings.js, bridge.js
├─ web/                      ← index.html、css、アイコン
├─ installer/                ← install.bat、uninstall.bat、README.txt（zip に同梱）
└─ samples/sample.md         ← すべての図を含むテスト用ファイル
```

**ユーザーデータ:**
- 設定: `%APPDATA%\eMarkdown\settings.json`
- WebView2 キャッシュ: `%LOCALAPPDATA%\eMarkdown\WebView2`
- exe と同じフォルダーに `portable.txt` を置くと、どちらも exe の隣の `data\` に保存されます。

## 7. ビルド後のテスト項目

- [ ] `sample.md` をダブルクリック: 表示モードで開き、Mermaid、dot、数式がすべて表示される。
- [ ] `Ctrl+E`: 画面が分割され、入力するとプレビューが更新され、左右のスクロールが同期する。
- [ ] 2 つ目のファイルをダブルクリック: 開いているウィンドウに新しいタブとして開く。設定を「ファイルごとに別ウィンドウ」にすると新しいウィンドウで開く。
- [ ] Shift-JIS のファイルが正しく表示され、保存後も Shift-JIS のまま。ベトナム語の文字を追加して保存すると警告が出る。
- [ ] 別のプログラムでファイルを編集: 自動で再読み込みされる。未保存の変更がある場合は確認される。
- [ ] 未保存のままウィンドウを閉じる: 保存確認が出る。
- [ ] **ネットワークを切断して起動:** すべて正しく表示される。
- [ ] `install.bat` / `uninstall.bat` が一般ユーザー権限で動作する。

## 8. よくあるビルドエラー

| エラー | 対処 |
|---|---|
| `npm install` がネットワーク / 社内プロキシで失敗する | `npm config set proxy http://...` と `https-proxy` でプロキシを設定して再実行 |
| NuGet で `Microsoft.Web.WebView2 1.0.2792.45` が見つからない | `app\eMarkdown.csproj` の `Version` を nuget.org にあるバージョン（1.0.1661 以降の任意の 1.0.x）に変更 |
| アプリが真っ白な画面で開く | `eMarkdown.exe --devtools` で起動し、`Ctrl+Shift+I` で Console タブを確認 |
| WebView2 Runtime がないと表示される | *WebView2 Evergreen Runtime* をインストール（3 章参照） |

## ライセンス

[MIT](LICENSE)。サードパーティのライブラリは `THIRD-PARTY-NOTICES.txt` に記載されています。このファイルはビルド時に自動生成され、zip に同梱されます。
