# eMarkdown

**English** | [日本語](README.ja.md) | [Tiếng Việt](README.vi.md)

eMarkdown is a lightweight Markdown viewer and editor for Windows 10/11 x64. It runs fully **offline** and has two modes: **View** (default) and **Edit** (split screen). It supports Mermaid, Graphviz, KaTeX and Shift-JIS, and its UI is available in Japanese, Vietnamese and English.

<!-- Screenshot: uncomment the next line after adding docs/screenshot.png -->
<!-- ![eMarkdown](docs/screenshot.png) -->

**Download:** a prebuilt zip is on the [Releases](../../releases) page. Extract it and run `install.bat`, or just run `eMarkdown.exe`.

- **Shell:** C# WinForms on .NET Framework 4.8, which ships with Windows.
- **Rendering:** WebView2, which ships with Windows 10/11.
- **UI:** HTML/JS, bundled into the `web\` folder. The app never downloads anything from the Internet.

---

## 1. Build machine setup (once)

| Tool | Version | Notes |
|---|---|---|
| Node.js | 20 LTS or later | Bundles the JS (esbuild, mermaid, CodeMirror…) |
| .NET SDK | 8 or later | Builds `eMarkdown.exe` (targets .NET Framework 4.8) |

- The build machine needs Internet access **the first time**, for `npm install` and NuGet. After that you can build offline, because `node_modules` and the NuGet cache are already in place.
- You do **not** need Visual Studio, Rust or the .NET Framework Developer Pack. The `Microsoft.NETFramework.ReferenceAssemblies` package covers that.

## 2. Build

```bat
build.bat            :: normal build
build.bat clean      :: delete node_modules / build / dist and rebuild from scratch
build.bat nopause    :: do not wait for a key at the end (automation)
```

The script runs 4 steps:
1. `npm install`
2. `node scripts\check-i18n.mjs` (translation check), then `node scripts\build-web.mjs`
3. `dotnet build`
4. Collect the files and create the zip.

The **version** is declared in one place only: the `version` field in `package.json`. `build.bat` reads it and passes it to both the exe and the zip file name.

**Output:**

```
dist\eMarkdown\                    ← app folder (runs as is, portable)
dist\eMarkdown_x64_v1.0.0.zip      ← package to distribute
```

**Try it:** `dist\eMarkdown\eMarkdown.exe dist\eMarkdown\samples\sample.md`

**Debug the UI:** run `eMarkdown.exe --devtools`, then press `Ctrl+Shift+I` to open DevTools.

## 3. Installing on a user's PC

1. Extract the zip.
2. Run `install.bat`. No administrator rights are needed. The script:
   - Copies the app to `%LOCALAPPDATA%\Programs\eMarkdown`.
   - Registers `.md` / `.markdown` under HKCU.
   - Adds a Start menu shortcut.
3. **Make it the default for .md (once):** Windows 10/11 does not let an app make itself the default. The user picks **Settings > Apps > Default apps > eMarkdown**, or right-clicks a .md file > **Open with > eMarkdown > Always**. The app's **Help > Set as default app for .md** menu opens that settings page.

Uninstall with `uninstall.bat`.

> **PCs without WebView2** (old Windows 10, offline): download Microsoft's *Evergreen Standalone Installer x64*, save it as `redist\MicrosoftEdgeWebView2RuntimeInstallerX64.exe` and rebuild. `build.bat` puts it in the zip, and `install.bat` installs it when WebView2 is missing.

## 4. Features

| Area | Details |
|---|---|
| Modes | View (default) / split Edit (`Ctrl+E`), synchronized scrolling, draggable splitter (double-click to reset to 50%) |
| Tabs | One tab per file, drag to reorder, middle-click to close, context menu. Settings has a **one window per file** option |
| File | New, Open, Save, Save As, Save All, Recent files, Reload, Reopen with encoding, Print / Save as PDF, drag and drop files onto the window, auto-reload when the file changes outside, prompt to save on close |
| Edit (Notepad-style) | Undo/Redo, Cut/Copy/Paste/Delete, Find (`Ctrl+F`), Find next (`F3`/`Shift+F3`), Replace (`Ctrl+H`, with regex), Go to line (`Ctrl+G`), Select all, Insert date/time (`F5`) |
| Format / View | Word wrap, Font (Windows font dialog), Zoom (`Ctrl +/-/0`, `Ctrl+wheel`), Status bar, Line numbers, Light/dark/system theme, Full screen (`F11`) |
| Encoding | Detects UTF-8 / UTF-8 BOM / **Shift-JIS** / UTF-16. Change the encoding and line endings (CRLF/LF/CR) from the status bar. Warns when characters cannot be saved as Shift-JIS |
| Rendering | GFM (tables, task lists, footnotes, autolinks), GitHub alerts (`> [!NOTE]`), code highlighting, Copy button on code blocks |
| Diagrams | **Mermaid** (flowchart, sequence, gantt, class, ER, state, pie, mindmap, timeline…), **Graphviz** (` ```dot `), **KaTeX** (`$..$`, `$$..$$`, ` ```math `) |
| Images | Local images with relative or absolute paths are shown (served by an internal host, no network access) |
| UI language | 日本語 / Tiếng Việt / English: follows Windows by default, switch any time from **View > Language** or Settings, no restart needed. Message boxes from the app itself are translated too (the Yes/No buttons follow the Windows language) |
| Security | CSP blocks all network connections, DOMPurify sanitizes HTML, external links ask for confirmation before opening in the browser |

## 5. Performance

- **At startup** only markdown-it and DOMPurify are loaded.
- **Loaded on demand:**
  - CodeMirror: when entering Edit mode.
  - Mermaid: when the file has a mermaid diagram.
  - Graphviz: when the file has a dot diagram.
  - KaTeX: when the file has math.
  - highlight.js: when the file has code blocks.
- Diagrams are cached. While you type, the old diagram stays on screen until the new one is ready, so the view does not jump.
- A single process: opening a second file creates a new tab almost instantly. All windows share one WebView2 environment.

## 6. Project layout

```
eMarkdown/
├─ build.bat                 ← build + zip (version comes from package.json)
├─ package.json              ← JS libraries
├─ scripts/build-web.mjs     ← esbuild bundle + copy KaTeX + THIRD-PARTY-NOTICES
├─ scripts/check-i18n.mjs    ← fails the build if a translation is missing
├─ app/                      ← C# (.NET Framework 4.8, WinForms + WebView2)
│  ├─ Program.cs             ← entry point, single instance, --register/--unregister
│  ├─ Ipc.cs                 ← named pipe: hands files to the running process
│  ├─ AppHost.cs             ← windows, settings, WebView2 environment
│  ├─ MainForm.cs            ← 1 window = 1 WebView2, handles commands from JS (RPC)
│  ├─ FileService.cs         ← read/write, encoding & line-ending detection, safe save
│  ├─ FileWatch.cs           ← detects changes made outside the app
│  ├─ FileAssoc.cs           ← registers .md under HKCU
│  ├─ Strings.cs             ← ja/vi/en text for the app's own message boxes
│  └─ Json.cs, app.ico, app.manifest, eMarkdown.csproj
├─ src/                      ← UI JavaScript
│  ├─ main.js                ← controller: tabs, modes, files, menus, shortcuts
│  ├─ editor.js              ← CodeMirror 6 (lazy)
│  ├─ markdown.js            ← markdown-it + plugins (task, math, alert, data-line)
│  ├─ diagrams.js            ← Mermaid / Graphviz / KaTeX (lazy + cache)
│  ├─ preview.js, findbar.js, ui.js, i18n.js, settings.js, bridge.js
├─ web/                      ← index.html, css, icon
├─ installer/                ← install.bat, uninstall.bat, README.txt (go into the zip)
└─ samples/sample.md         ← test file with every kind of diagram
```

**User data:**
- Settings: `%APPDATA%\eMarkdown\settings.json`
- WebView2 cache: `%LOCALAPPDATA%\eMarkdown\WebView2`
- If a `portable.txt` file sits next to the exe, both go into `data\` next to the exe.

## 7. Test checklist after a build

- [ ] Double-click `sample.md`: it opens in View mode and every Mermaid diagram, dot graph and formula is shown.
- [ ] `Ctrl+E`: the screen splits, the preview updates as you type, both sides scroll together.
- [ ] Double-click a second file: it opens as a new tab in the existing window. With "one window per file" in Settings it opens a new window.
- [ ] A Shift-JIS file displays correctly and is still Shift-JIS after saving. Adding Vietnamese characters and saving shows a warning.
- [ ] Edit the file in another program: the app reloads it, or asks if there are unsaved changes.
- [ ] Closing a window with unsaved changes asks to save.
- [ ] **Unplug the network and run:** everything still renders.
- [ ] `install.bat` / `uninstall.bat` work as a normal user.

## 8. Common build problems

| Problem | Fix |
|---|---|
| `npm install` fails (network / corporate proxy) | Set the proxy: `npm config set proxy http://...` and `https-proxy`, then retry |
| NuGet cannot find `Microsoft.Web.WebView2 1.0.2792.45` | Change `Version` in `app\eMarkdown.csproj` to a version available on nuget.org (any 1.0.x from 1.0.1661 up) |
| The app opens to a white screen | Run `eMarkdown.exe --devtools`, press `Ctrl+Shift+I` and check the Console tab |
| WebView2 Runtime is reported missing | Install the *WebView2 Evergreen Runtime* (see section 3) |

## License

[MIT](LICENSE). Third-party libraries are listed in `THIRD-PARTY-NOTICES.txt`, which is generated at build time and included in the zip.
