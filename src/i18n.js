// UI strings: Japanese / Vietnamese / English
const S = {
  ja: {
    'menu.file': 'ファイル(F)', 'menu.edit': '編集(E)', 'menu.format': '書式(O)', 'menu.view': '表示(V)', 'menu.help': 'ヘルプ(H)',
    'file.newTab': '新しいタブ', 'file.newWindow': '新しいウィンドウ', 'file.open': '開く...', 'file.recent': '最近使ったファイル',
    'file.recentEmpty': '(なし)', 'file.clearRecent': '履歴をクリア', 'file.save': '上書き保存', 'file.saveAs': '名前を付けて保存...',
    'file.saveAll': 'すべて保存', 'file.reload': '再読み込み', 'file.reopenEnc': 'エンコードを指定して開き直す', 'file.print': '印刷...',
    'file.closeTab': 'タブを閉じる', 'file.closeWindow': 'ウィンドウを閉じる', 'file.reveal': 'エクスプローラーで表示',
    'edit.undo': '元に戻す', 'edit.redo': 'やり直し', 'edit.cut': '切り取り', 'edit.copy': 'コピー', 'edit.paste': '貼り付け',
    'edit.delete': '削除', 'edit.find': '検索...', 'edit.findNext': '次を検索', 'edit.findPrev': '前を検索', 'edit.replace': '置換...',
    'edit.goto': '行へ移動...', 'edit.selectAll': 'すべて選択', 'edit.timeDate': '日付と時刻',
    'format.wordWrap': '右端で折り返す', 'format.font': 'フォント...', 'format.encoding': '保存時のエンコード', 'format.eol': '改行コード',
    'view.editMode': '編集モード (分割表示)', 'view.zoom': 'ズーム', 'view.zoomIn': '拡大', 'view.zoomOut': '縮小', 'view.zoomReset': '既定のズームに戻す',
    'view.statusBar': 'ステータス バー', 'view.lineNumbers': '行番号', 'view.syncScroll': 'スクロール同期', 'view.theme': 'テーマ',
    'view.themeSystem': 'システム設定に従う', 'view.themeLight': 'ライト', 'view.themeDark': 'ダーク', 'view.fullscreen': '全画面表示',
    'view.settings': '設定...',
    'help.shortcuts': 'キーボード ショートカット', 'help.setDefault': '.md の既定アプリに設定...', 'help.about': 'バージョン情報',
    'tab.close': '閉じる', 'tab.closeOthers': '他のタブを閉じる', 'tab.closeRight': '右側のタブを閉じる', 'tab.copyPath': 'パスをコピー',
    'tab.newWindow': '新しいウィンドウで開く',
    'mode.view': '表示', 'mode.edit': '編集',
    'untitled': '無題',
    'dlg.saveChanges': '{name} への変更内容を保存しますか?',
    'dlg.fileChanged': '{name} は別のプログラムで変更されました。\n再読み込みしますか?',
    'dlg.fileChangedDirty': '{name} は別のプログラムで変更されました。\n再読み込みすると、このウィンドウでの変更は失われます。再読み込みしますか?',
    'dlg.encodingLoss': '一部の文字は {enc} で保存できません。\nUTF-8 で保存しますか?',
    'dlg.openLink': '外部リンクをブラウザーで開きますか?\n\n{url}',
    'dlg.openError': 'ファイルを開けませんでした。\n{path}\n\n{msg}',
    'dlg.saveError': 'ファイルを保存できませんでした。\n{path}\n\n{msg}',
    'err.notFound': 'ファイルまたはフォルダーが見つかりません。', 'err.access': 'アクセスが拒否されました (権限がないか、読み取り専用です)。',
    'err.locked': 'ファイルは別のプログラムで使用中です。', 'err.tooLarge': 'ファイルが大きすぎます (64 MB 超)。',
    'dlg.reloadDirty': '変更内容は失われます。再読み込みしますか?',
    'dlg.setDefault': 'eMarkdown を登録しました。\n次に開く Windows の「既定のアプリ」画面で、.md の既定アプリとして eMarkdown を選択してください。\n(または .md ファイルを右クリック →「プログラムから開く」→ eMarkdown →「常に使う」)',
    'filter.md': 'Markdown ファイル', 'filter.txt': 'テキスト ファイル', 'filter.all': 'すべてのファイル',
    'status.pos': '{l} 行、{c} 列', 'status.sel': '({n} 文字選択)', 'status.chars': '{n} 文字', 'status.viewMode': '表示モード',
    'find.placeholder': '検索', 'find.case': '大/小文字', 'find.notFound': '見つかりません',
    'diagram.error': '図を描画できませんでした', 'diagram.loading': '図を描画しています...',
    'copy': 'コピー', 'copied': 'コピーしました', 'saved': '保存しました', 'reloaded': '再読み込みしました',
    'empty.title': 'Markdown ファイルを開いてください',
    'empty.body': '<b>Ctrl+O</b> で開く ・ ファイルをここにドラッグ ・ <b>Ctrl+E</b> で編集モード',
    'set.title': '設定', 'set.lang': '言語', 'set.langAuto': '自動 (Windows の言語)', 'set.theme': 'テーマ',
    'set.openMode': 'ファイルの開き方', 'set.openTabs': 'タブで開く', 'set.openWindows': 'ファイルごとに別ウィンドウ',
    'set.openModeDesc': 'ダブルクリックや「開く」で開いたファイルの表示方法',
    'set.syncScroll': '編集モードでスクロールを同期', 'set.autoReload': '外部で変更されたファイルを自動で再読み込み',
    'set.autoReloadDesc': '未保存の変更がある場合は確認します', 'set.lineNumbers': '行番号を表示', 'set.wordWrap': '右端で折り返す',
    'set.defEnc': '新規ファイルのエンコード', 'set.defEol': '新規ファイルの改行コード', 'set.defaultApp': '.md の既定アプリ',
    'set.defaultAppBtn': '既定のアプリに設定...', 'set.close': '閉じる',
    'about.desc': '軽量・オフラインの Markdown ビューアー / エディター', 'about.offline': 'インターネット接続は使用しません。',
    'about.libs': '使用ライブラリ', 'ok': 'OK',
    'sc.title': 'キーボード ショートカット'
  },
  vi: {
    'menu.file': 'Tệp', 'menu.edit': 'Sửa', 'menu.format': 'Định dạng', 'menu.view': 'Xem', 'menu.help': 'Trợ giúp',
    'file.newTab': 'Tab mới', 'file.newWindow': 'Cửa sổ mới', 'file.open': 'Mở...', 'file.recent': 'Tệp gần đây',
    'file.recentEmpty': '(trống)', 'file.clearRecent': 'Xóa lịch sử', 'file.save': 'Lưu', 'file.saveAs': 'Lưu thành...',
    'file.saveAll': 'Lưu tất cả', 'file.reload': 'Tải lại', 'file.reopenEnc': 'Mở lại với encoding', 'file.print': 'In...',
    'file.closeTab': 'Đóng tab', 'file.closeWindow': 'Đóng cửa sổ', 'file.reveal': 'Mở trong Explorer',
    'edit.undo': 'Hoàn tác', 'edit.redo': 'Làm lại', 'edit.cut': 'Cắt', 'edit.copy': 'Sao chép', 'edit.paste': 'Dán',
    'edit.delete': 'Xóa', 'edit.find': 'Tìm...', 'edit.findNext': 'Tìm tiếp', 'edit.findPrev': 'Tìm ngược', 'edit.replace': 'Thay thế...',
    'edit.goto': 'Đi tới dòng...', 'edit.selectAll': 'Chọn tất cả', 'edit.timeDate': 'Ngày giờ',
    'format.wordWrap': 'Tự động xuống dòng', 'format.font': 'Phông chữ...', 'format.encoding': 'Encoding khi lưu', 'format.eol': 'Kiểu xuống dòng',
    'view.editMode': 'Chế độ chỉnh sửa (chia đôi)', 'view.zoom': 'Thu phóng', 'view.zoomIn': 'Phóng to', 'view.zoomOut': 'Thu nhỏ', 'view.zoomReset': 'Về mặc định',
    'view.statusBar': 'Thanh trạng thái', 'view.lineNumbers': 'Số dòng', 'view.syncScroll': 'Đồng bộ cuộn', 'view.theme': 'Giao diện',
    'view.themeSystem': 'Theo hệ thống', 'view.themeLight': 'Sáng', 'view.themeDark': 'Tối', 'view.fullscreen': 'Toàn màn hình',
    'view.settings': 'Cài đặt...',
    'help.shortcuts': 'Phím tắt', 'help.setDefault': 'Đặt làm ứng dụng mặc định cho .md...', 'help.about': 'Thông tin',
    'tab.close': 'Đóng', 'tab.closeOthers': 'Đóng các tab khác', 'tab.closeRight': 'Đóng các tab bên phải', 'tab.copyPath': 'Sao chép đường dẫn',
    'tab.newWindow': 'Mở trong cửa sổ mới',
    'mode.view': 'Hiển thị', 'mode.edit': 'Chỉnh sửa',
    'untitled': 'Không tên',
    'dlg.saveChanges': 'Bạn có muốn lưu thay đổi của {name} không?',
    'dlg.fileChanged': '{name} đã bị chương trình khác thay đổi.\nTải lại không?',
    'dlg.fileChangedDirty': '{name} đã bị chương trình khác thay đổi.\nNếu tải lại, các thay đổi trong cửa sổ này sẽ mất. Tải lại không?',
    'dlg.encodingLoss': 'Một số ký tự không thể lưu bằng {enc}.\nLưu bằng UTF-8 không?',
    'dlg.openLink': 'Mở liên kết ngoài bằng trình duyệt?\n\n{url}',
    'dlg.openError': 'Không mở được tệp.\n{path}\n\n{msg}',
    'dlg.saveError': 'Không lưu được tệp.\n{path}\n\n{msg}',
    'err.notFound': 'Không tìm thấy tệp hoặc thư mục.', 'err.access': 'Không có quyền truy cập (thiếu quyền hoặc tệp chỉ đọc).',
    'err.locked': 'Tệp đang được chương trình khác sử dụng.', 'err.tooLarge': 'Tệp quá lớn (trên 64 MB).',
    'dlg.reloadDirty': 'Các thay đổi sẽ bị mất. Tải lại không?',
    'dlg.setDefault': 'Đã đăng ký eMarkdown.\nTrong màn hình "Ứng dụng mặc định" của Windows sắp mở, hãy chọn eMarkdown cho .md.\n(Hoặc chuột phải tệp .md → Open with → eMarkdown → Always)',
    'filter.md': 'Tệp Markdown', 'filter.txt': 'Tệp văn bản', 'filter.all': 'Tất cả tệp',
    'status.pos': 'Dòng {l}, Cột {c}', 'status.sel': '(chọn {n} ký tự)', 'status.chars': '{n} ký tự', 'status.viewMode': 'Chế độ hiển thị',
    'find.placeholder': 'Tìm', 'find.case': 'Hoa/thường', 'find.notFound': 'Không tìm thấy',
    'diagram.error': 'Không vẽ được biểu đồ', 'diagram.loading': 'Đang vẽ biểu đồ...',
    'copy': 'Sao chép', 'copied': 'Đã sao chép', 'saved': 'Đã lưu', 'reloaded': 'Đã tải lại',
    'empty.title': 'Hãy mở một tệp Markdown',
    'empty.body': '<b>Ctrl+O</b> để mở ・ Kéo thả tệp vào đây ・ <b>Ctrl+E</b> để chỉnh sửa',
    'set.title': 'Cài đặt', 'set.lang': 'Ngôn ngữ', 'set.langAuto': 'Tự động (theo Windows)', 'set.theme': 'Giao diện',
    'set.openMode': 'Cách mở tệp', 'set.openTabs': 'Mở thành tab', 'set.openWindows': 'Mỗi tệp một cửa sổ',
    'set.openModeDesc': 'Áp dụng khi mở tệp bằng double-click hoặc lệnh Mở',
    'set.syncScroll': 'Đồng bộ cuộn ở chế độ chỉnh sửa', 'set.autoReload': 'Tự tải lại khi tệp bị sửa bên ngoài',
    'set.autoReloadDesc': 'Sẽ hỏi trước nếu còn thay đổi chưa lưu', 'set.lineNumbers': 'Hiện số dòng', 'set.wordWrap': 'Tự động xuống dòng',
    'set.defEnc': 'Encoding cho tệp mới', 'set.defEol': 'Xuống dòng cho tệp mới', 'set.defaultApp': 'Ứng dụng mặc định cho .md',
    'set.defaultAppBtn': 'Đặt làm mặc định...', 'set.close': 'Đóng',
    'about.desc': 'Trình xem / soạn thảo Markdown nhẹ, chạy offline', 'about.offline': 'Không sử dụng kết nối Internet.',
    'about.libs': 'Thư viện sử dụng', 'ok': 'OK',
    'sc.title': 'Phím tắt'
  },
  en: {
    'menu.file': 'File', 'menu.edit': 'Edit', 'menu.format': 'Format', 'menu.view': 'View', 'menu.help': 'Help',
    'file.newTab': 'New tab', 'file.newWindow': 'New window', 'file.open': 'Open...', 'file.recent': 'Recent files',
    'file.recentEmpty': '(none)', 'file.clearRecent': 'Clear list', 'file.save': 'Save', 'file.saveAs': 'Save as...',
    'file.saveAll': 'Save all', 'file.reload': 'Reload', 'file.reopenEnc': 'Reopen with encoding', 'file.print': 'Print...',
    'file.closeTab': 'Close tab', 'file.closeWindow': 'Close window', 'file.reveal': 'Show in Explorer',
    'edit.undo': 'Undo', 'edit.redo': 'Redo', 'edit.cut': 'Cut', 'edit.copy': 'Copy', 'edit.paste': 'Paste',
    'edit.delete': 'Delete', 'edit.find': 'Find...', 'edit.findNext': 'Find next', 'edit.findPrev': 'Find previous', 'edit.replace': 'Replace...',
    'edit.goto': 'Go to line...', 'edit.selectAll': 'Select all', 'edit.timeDate': 'Time/Date',
    'format.wordWrap': 'Word wrap', 'format.font': 'Font...', 'format.encoding': 'Save encoding', 'format.eol': 'Line endings',
    'view.editMode': 'Edit mode (split view)', 'view.zoom': 'Zoom', 'view.zoomIn': 'Zoom in', 'view.zoomOut': 'Zoom out', 'view.zoomReset': 'Restore default zoom',
    'view.statusBar': 'Status bar', 'view.lineNumbers': 'Line numbers', 'view.syncScroll': 'Sync scrolling', 'view.theme': 'Theme',
    'view.themeSystem': 'Use system setting', 'view.themeLight': 'Light', 'view.themeDark': 'Dark', 'view.fullscreen': 'Full screen',
    'view.settings': 'Settings...',
    'help.shortcuts': 'Keyboard shortcuts', 'help.setDefault': 'Set as default app for .md...', 'help.about': 'About eMarkdown',
    'tab.close': 'Close', 'tab.closeOthers': 'Close other tabs', 'tab.closeRight': 'Close tabs to the right', 'tab.copyPath': 'Copy path',
    'tab.newWindow': 'Open in new window',
    'mode.view': 'View', 'mode.edit': 'Edit',
    'untitled': 'Untitled',
    'dlg.saveChanges': 'Do you want to save changes to {name}?',
    'dlg.fileChanged': '{name} was changed by another program.\nReload it?',
    'dlg.fileChangedDirty': '{name} was changed by another program.\nReloading will discard your changes in this window. Reload?',
    'dlg.encodingLoss': 'Some characters cannot be saved in {enc}.\nSave as UTF-8 instead?',
    'dlg.openLink': 'Open this external link in your browser?\n\n{url}',
    'dlg.openError': 'Could not open the file.\n{path}\n\n{msg}',
    'dlg.saveError': 'Could not save the file.\n{path}\n\n{msg}',
    'err.notFound': 'The file or folder was not found.', 'err.access': 'Access denied (no permission, or the file is read-only).',
    'err.locked': 'The file is being used by another program.', 'err.tooLarge': 'The file is too large (over 64 MB).',
    'dlg.reloadDirty': 'Your changes will be lost. Reload?',
    'dlg.setDefault': 'eMarkdown has been registered.\nIn the Windows "Default apps" page that opens next, choose eMarkdown for .md.\n(Or right-click a .md file → Open with → eMarkdown → Always)',
    'filter.md': 'Markdown files', 'filter.txt': 'Text files', 'filter.all': 'All files',
    'status.pos': 'Ln {l}, Col {c}', 'status.sel': '({n} selected)', 'status.chars': '{n} characters', 'status.viewMode': 'View mode',
    'find.placeholder': 'Find', 'find.case': 'Match case', 'find.notFound': 'Not found',
    'diagram.error': 'Could not render diagram', 'diagram.loading': 'Rendering diagram...',
    'copy': 'Copy', 'copied': 'Copied', 'saved': 'Saved', 'reloaded': 'Reloaded',
    'empty.title': 'Open a Markdown file',
    'empty.body': '<b>Ctrl+O</b> to open ・ Drop a file here ・ <b>Ctrl+E</b> to edit',
    'set.title': 'Settings', 'set.lang': 'Language', 'set.langAuto': 'Automatic (Windows language)', 'set.theme': 'Theme',
    'set.openMode': 'Open files in', 'set.openTabs': 'Tabs', 'set.openWindows': 'A separate window per file',
    'set.openModeDesc': 'Used when files are opened by double-click or Open',
    'set.syncScroll': 'Sync scrolling in edit mode', 'set.autoReload': 'Auto reload files changed outside',
    'set.autoReloadDesc': 'Asks first when there are unsaved changes', 'set.lineNumbers': 'Show line numbers', 'set.wordWrap': 'Word wrap',
    'set.defEnc': 'Encoding for new files', 'set.defEol': 'Line endings for new files', 'set.defaultApp': 'Default app for .md',
    'set.defaultAppBtn': 'Set as default...', 'set.close': 'Close',
    'about.desc': 'Lightweight offline Markdown viewer / editor', 'about.offline': 'No Internet connection is used.',
    'about.libs': 'Libraries', 'ok': 'OK',
    'sc.title': 'Keyboard shortcuts'
  }
};

// Phrases for the CodeMirror search / go-to-line panels
const CM = {
  ja: {
    'Find': '検索', 'Replace': '置換', 'next': '次へ', 'previous': '前へ', 'all': 'すべて', 'match case': '大/小文字を区別',
    'regexp': '正規表現', 'by word': '単語単位', 'replace': '置換', 'replace all': 'すべて置換', 'close': '閉じる',
    'Go to line': '行へ移動', 'go': '移動', 'current match': '現在の一致', 'on line': '行',
    'replaced match on line $': '$ 行目を置換しました', 'replaced $ matches': '$ 件置換しました'
  },
  vi: {
    'Find': 'Tìm', 'Replace': 'Thay thế', 'next': 'Tiếp', 'previous': 'Trước', 'all': 'Tất cả', 'match case': 'Phân biệt hoa/thường',
    'regexp': 'Regex', 'by word': 'Cả từ', 'replace': 'Thay', 'replace all': 'Thay tất cả', 'close': 'Đóng',
    'Go to line': 'Đi tới dòng', 'go': 'Đi', 'current match': 'Kết quả hiện tại', 'on line': 'dòng',
    'replaced match on line $': 'Đã thay ở dòng $', 'replaced $ matches': 'Đã thay $ kết quả'
  },
  en: {}
};

// For scripts/check-i18n.mjs (runs at build time)
export { S as STRINGS, CM as CM_PHRASES };

let lang = 'ja';

export function resolveLang(pref) {
  if (pref && S[pref]) return pref;
  const n = (navigator.language || 'ja').toLowerCase();
  if (n.startsWith('vi')) return 'vi';
  if (n.startsWith('ja')) return 'ja';
  return 'en';
}

export function setLang(pref) {
  lang = resolveLang(pref);
  document.documentElement.lang = lang;
}

export function getLang() { return lang; }

export function t(key, vars) {
  let s = (S[lang] && S[lang][key]) ?? S.en[key] ?? key;
  if (vars) for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  return s;
}

/** Message for an error from the host: a translated err.<code> when one exists, else the raw message. */
export function errorText(code, message) {
  const key = 'err.' + code;
  return code && S.en[key] ? t(key) : (message || '');
}

export function cmPhrases() { return CM[lang] || {}; }

export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
}
