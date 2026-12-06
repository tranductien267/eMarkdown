# eMarkdown サンプル / Tệp mẫu

eMarkdown は **軽量・オフライン** の Markdown ビューアー / エディターです。
`Ctrl+E` で編集モード（左：編集、右：プレビュー）に切り替えます。

> [!NOTE]
> Đây là tệp mẫu để kiểm tra hiển thị: tiếng Việt có dấu, 日本語、English.

## 目次

- [テキスト装飾](#テキスト装飾)
- [表とタスク](#表とタスク)
- [Mermaid](#mermaid)
- [Graphviz](#graphviz)
- [数式](#数式)
- [コード](#コード)

## テキスト装飾

*斜体*、**太字**、~~取り消し線~~、`インラインコード`、<kbd>Ctrl</kbd>+<kbd>S</kbd>、<mark>マーカー</mark>。
自動リンク: https://example.com （クリックすると確認してからブラウザーで開きます）

脚注の例です[^1]。

[^1]: これは脚注です。

## 表とタスク

| 項目 | 状態 | 担当 |
|:-----|:----:|-----:|
| 図面読み取り | 完了 | Tien |
| 見積計算 | 作業中 | Vu |
| レビュー | 未着手 | — |

- [x] View mode
- [x] Edit mode (split)
- [ ] Xuất PDF bằng Ctrl+P → "Save as PDF"

## Mermaid

### フローチャート

```mermaid
flowchart LR
    A[PDF 図面] --> B{スキャン画像?}
    B -- Yes --> C[OCR]
    B -- No --> D[テキスト抽出]
    C --> E[材料・寸法の特定]
    D --> E
    E --> F[(単価 DB)]
    F --> G[見積書]
```

### シーケンス図

```mermaid
sequenceDiagram
    participant U as User
    participant E as eMarkdown
    participant W as WebView2
    U->>E: Double-click sample.md
    E->>W: Render Markdown
    W-->>U: Preview (offline)
```

### ガントチャート

```mermaid
gantt
    title eMarkdown plan
    dateFormat  YYYY-MM-DD
    section Core
    Viewer          :done,    a1, 2026-12-01, 3d
    Editor          :active,  a2, after a1, 4d
    section Package
    build.bat / zip :         a3, after a2, 2d
```

### クラス図 / ER 図 / 状態遷移 / 円グラフ / マインドマップ

```mermaid
classDiagram
    class Tab {
      +string path
      +string encoding
      +bool dirty
      +save()
    }
    class Window
    Window "1" --> "*" Tab
```

```mermaid
erDiagram
    CUSTOMER ||--o{ QUOTE : requests
    QUOTE ||--|{ LINE_ITEM : contains
    MATERIAL ||--o{ LINE_ITEM : "used in"
```

```mermaid
stateDiagram-v2
    [*] --> View
    View --> Edit: Ctrl+E
    Edit --> View: Ctrl+E
    Edit --> [*]: Close
```

```mermaid
pie title 材料比率
    "SS400" : 55
    "SUS304" : 30
    "AL" : 15
```

```mermaid
mindmap
  root((eMarkdown))
    View
      Mermaid
      KaTeX
    Edit
      Find / Replace
      Encoding
    Windows
      Tabs
      Default app
```

## Graphviz

```dot
digraph G {
  rankdir=LR;
  node [shape=box, style=rounded];
  "eMarkdown.exe" -> "WebView2" -> "index.html";
  "index.html" -> {"markdown-it" "Mermaid" "KaTeX"};
}
```

## 数式

インライン: $E = mc^2$、ブロック:

$$
\int_0^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

```math
\text{重量} = \rho \times t \times W \times L
```

## コード

```csharp
// C#
var form = new MainForm(host, files, bounds, maximized);
form.Show();
```

```js
// JavaScript
const html = renderMarkdown(text, dir);
```

```bat
@echo off
build.bat
```

<details>
<summary>折りたたみ (details)</summary>

ここに詳細を書きます。

</details>

---

画像（相対パス）: `![図](./images/figure.png)` のように書くと、この md ファイルのフォルダーから読み込みます。
