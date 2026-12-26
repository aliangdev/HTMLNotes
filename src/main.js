'use strict';

const { app, BrowserWindow, Menu, dialog, ipcMain, shell, session, WebContentsView } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL, fileURLToPath } = require('node:url');
const vault = require('./vault');
const notes_index = require('./notes_index');

const DEFAULT_TITLE = '无标题';

let main_window = null;
let vault_path = '';
let allow_close = false;
let config = {};
let index_cache = null;
let index_cache_vault = '';
let index_write_chain = Promise.resolve();
let browse_view = null;
let browse_session = null;
let browse_note_id = '';
let script_edit_active = false;
let script_request_id = 0;
const script_requests = new Map();

const WELCOME_CONTENT = [
    '<p>这是一款本地 HTML 笔记工具：每一篇笔记都是一个独立的 <code>.html</code> 文件，双击即可用浏览器打开。</p>',
    '<h2>浏览模式</h2>',
    '<p>外部网页默认以「浏览」模式打开：页面在独立的浏览器视图中以本地文件地址加载，脚本正常执行，页面上下文与本机 Edge 打开同一个 HTML 文件一致。浏览模式只读，不会修改文件。</p>',
    '<h2>直接编辑</h2>',
    '<p>切到「编辑」即可所见即所得地修改正文。点选文字即可修改，选中文字后使用上方工具栏设置标题、加粗、列表、引用等格式。图片可以直接粘贴、拖入，也可以点击工具栏的图片按钮插入。编辑外部网页时脚本会被关闭，显示可能与浏览模式略有差异，保存后切回浏览即可看到最终效果。</p>',
    '<h2>源码模式</h2>',
    '<p>点击右上角的「源码」，可以在 HTML 源码与实时预览之间切换。保存时会保留你写的 HTML 结构。</p>',
    '<h2>文件夹与导入</h2>',
    '<p>左侧可以新建文件夹、新建 HTML 文件，也可以导入外部的 HTML 文件或整个文件夹。导入的完整 HTML 文档会按浏览器方式渲染。</p>',
    '<h2>小技巧</h2>',
    '<ul>',
    '<li><code>Ctrl + N</code> 新建文件，<code>Ctrl + S</code> 立即保存，停止输入后会自动保存。</li>',
    '<li>点击图片可以设置对齐方式或删除；选中图片后按 <code>Delete</code> 也能删除。</li>',
    '<li>左侧底部的文件夹按钮可以切换笔记库，笔记库就是一个普通文件夹。</li>',
    '</ul>',
    '<blockquote><p>所有数据都保存在本地，不会上传到任何服务器。</p></blockquote>',
    '<hr>',
    '<p>准备好了吗？点击左上角的「新建文件」开始记录。</p>',
].join('\n');

function config_file_path()
{
    return path.join(app.getPath('userData'), 'config.json');
}

function default_vault_path()
{
    try
    {
        return path.join(app.getPath('documents'), 'HTMLNotes');
    }
    catch (err)
    {
        return path.join(app.getPath('userData'), 'vault');
    }
}

async function read_config()
{
    try
    {
        const raw = await fs.readFile(config_file_path(), 'utf8');
        return JSON.parse(raw);
    }
    catch (err)
    {
        return null;
    }
}

async function write_config()
{
    const target = config_file_path();
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, JSON.stringify(config, null, 2), 'utf8');
}

function hidden_paths_map()
{
    if (!config.hiddenPaths || typeof config.hiddenPaths !== 'object' || Array.isArray(config.hiddenPaths))
    {
        config.hiddenPaths = {};
    }
    return config.hiddenPaths;
}

function get_hidden_paths()
{
    const map = hidden_paths_map();
    const list = map[vault_path];
    return Array.isArray(list) ? list.filter((item) => typeof item === 'string') : [];
}

async function set_hidden_paths(paths)
{
    const map = hidden_paths_map();
    map[vault_path] = paths;
    await write_config();
}

function is_hidden_item(item_path, hidden_paths)
{
    return hidden_paths.some((hidden) => item_path === hidden || item_path.startsWith(hidden + '/'));
}

function filter_library(library, hidden_paths)
{
    return {
        folders: library.folders.filter((folder) => !is_hidden_item(folder.path, hidden_paths)),
        notes: library.notes.filter((note) => !is_hidden_item(note.id, hidden_paths)),
        hidden_count: hidden_paths.length,
    };
}

async function current_library()
{
    const hidden_paths = get_hidden_paths();
    const library = filter_library(await vault.list_library(vault_path), hidden_paths);
    await write_index_for_library(library, hidden_paths);
    return library;
}

function index_file_path()
{
    if (app.isPackaged)
    {
        return path.join(app.getPath('userData'), 'notes-index.json');
    }
    return path.join(__dirname, '..', 'notes-index.json');
}

function save_index(index)
{
    if (!index)
    {
        return index_write_chain;
    }
    const text = JSON.stringify(index, null, 2) + '\n';
    index_write_chain = index_write_chain.then(async () =>
    {
        const target = index_file_path();
        try
        {
            await fs.writeFile(target, text, 'utf8');
        }
        catch (err)
        {
            const fallback = path.join(app.getPath('userData'), 'notes-index.json');
            if (fallback === target)
            {
                return;
            }
            try
            {
                await fs.mkdir(path.dirname(fallback), { recursive: true });
                await fs.writeFile(fallback, text, 'utf8');
            }
            catch (inner)
            {
                /* 清单写入失败不影响应用 */
            }
        }
    }).catch(() => {});
    return index_write_chain;
}

async function write_index_for_library(library, hidden_paths)
{
    const index = notes_index.build_index(vault_path, library, hidden_paths);
    index_cache = index;
    index_cache_vault = vault_path;
    await save_index(index);
}

async function update_index_note(meta)
{
    if (!meta || !index_cache || index_cache_vault !== vault_path)
    {
        return;
    }
    const note = index_cache.notes.find((item) => item.id === meta.id);
    if (!note)
    {
        return;
    }
    note.title = meta.title || note.title;
    note.updated = meta.updated ? new Date(meta.updated).toISOString() : new Date().toISOString();
    if (typeof meta.size === 'number')
    {
        note.size = meta.size;
    }
    index_cache.generated_at = new Date().toISOString();
    await save_index(index_cache);
}

async function ensure_welcome_note()
{
    const library = await vault.list_library(vault_path);
    if (library.notes.length > 0)
    {
        return;
    }
    await vault.create_app_note(vault_path, '', '欢迎使用 HTMLNotes', {
        title: '欢迎使用 HTMLNotes',
        content: WELCOME_CONTENT,
    });
}

async function init_vault()
{
    const loaded = await read_config();
    const is_first_run = loaded === null;
    config = loaded || {};

    let target_path = config.vaultPath || default_vault_path();
    try
    {
        await fs.mkdir(target_path, { recursive: true });
    }
    catch (err)
    {
        target_path = default_vault_path();
        await fs.mkdir(target_path, { recursive: true });
    }
    vault_path = target_path;

    if (is_first_run)
    {
        await ensure_welcome_note();
    }

    if (config.vaultPath !== vault_path)
    {
        config.vaultPath = vault_path;
        await write_config();
    }
}

async function choose_vault()
{
    const result = await dialog.showOpenDialog(main_window, {
        title: '选择笔记库文件夹',
        defaultPath: vault_path,
        properties: ['openDirectory', 'createDirectory'],
        buttonLabel: '使用此文件夹',
    });

    if (result.canceled || result.filePaths.length === 0)
    {
        return null;
    }

    const chosen = result.filePaths[0];
    await fs.mkdir(chosen, { recursive: true });
    vault_path = chosen;
    config.vaultPath = chosen;
    await write_config();

    return {
        path: vault_path,
        library: await current_library(),
    };
}

async function open_external(url)
{
    try
    {
        const parsed = new URL(url);
        if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol))
        {
            return;
        }
        await shell.openExternal(url);
    }
    catch (err)
    {
        /* 非法链接直接忽略 */
    }
}

async function delete_note_file(note_id)
{
    const file_path = vault.resolve_note_path(vault_path, note_id);
    try
    {
        await shell.trashItem(file_path);
    }
    catch (err)
    {
        await fs.unlink(file_path);
    }
}

function edge_user_agent()
{
    const major = String(process.versions.chrome || '').split('.')[0] || '120';
    if (process.platform === 'win32')
    {
        return `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36 Edg/${major}.0.0.0`;
    }
    if (process.platform === 'darwin')
    {
        return `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36 Edg/${major}.0.0.0`;
    }
    return `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36 Edg/${major}.0.0.0`;
}

function get_browse_session()
{
    if (browse_session)
    {
        return browse_session;
    }
    browse_session = session.fromPartition('persist:htmlnotes-browse');
    browse_session.setUserAgent(edge_user_agent());
    browse_session.setPermissionCheckHandler(() => false);
    browse_session.setPermissionRequestHandler((web_contents, permission, callback) =>
    {
        callback(false);
    });
    return browse_session;
}

function window_zoom_factor()
{
    if (!main_window || main_window.isDestroyed())
    {
        return 1;
    }
    try
    {
        return main_window.webContents.getZoomFactor() || 1;
    }
    catch (err)
    {
        return 1;
    }
}

function normalize_bounds(bounds)
{
    const data = bounds || {};
    const zoom = window_zoom_factor();
    return {
        x: Math.max(0, Math.round((Number(data.x) || 0) * zoom)),
        y: Math.max(0, Math.round((Number(data.y) || 0) * zoom)),
        width: Math.max(0, Math.round((Number(data.width) || 0) * zoom)),
        height: Math.max(0, Math.round((Number(data.height) || 0) * zoom)),
    };
}

function is_path_in_vault(target_path)
{
    const root = path.resolve(vault_path);
    const full = path.resolve(target_path);
    const prefix = root.endsWith(path.sep) ? root : root + path.sep;
    if (process.platform === 'win32')
    {
        const root_lower = root.toLowerCase();
        const full_lower = full.toLowerCase();
        return full_lower === root_lower || full_lower.startsWith(prefix.toLowerCase());
    }
    return full === root || full.startsWith(prefix);
}

function note_id_from_file_url(url)
{
    let target_path = '';
    try
    {
        target_path = fileURLToPath(url);
    }
    catch (err)
    {
        return '';
    }
    if (!target_path || !/\.html?$/i.test(target_path) || !is_path_in_vault(target_path))
    {
        return '';
    }
    return path.relative(path.resolve(vault_path), path.resolve(target_path)).split(path.sep).join('/');
}

function handle_browse_navigation(url)
{
    let parsed = null;
    try
    {
        parsed = new URL(url);
    }
    catch (err)
    {
        return;
    }

    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:')
    {
        open_external(url);
        return;
    }
    if (parsed.protocol !== 'file:')
    {
        return;
    }

    const note_id = note_id_from_file_url(url);
    if (note_id)
    {
        if (note_id !== browse_note_id && main_window && !main_window.isDestroyed())
        {
            main_window.webContents.send('browse:navigate-note', note_id);
        }
        return;
    }
}

function ensure_browse_view()
{
    if (browse_view)
    {
        return browse_view;
    }

    browse_view = new WebContentsView({
        webPreferences: {
            preload: path.join(__dirname, 'browse-preload.js'),
            session: get_browse_session(),
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            spellcheck: false,
        },
    });
    browse_view.setBackgroundColor('#ffffff');

    const contents = browse_view.webContents;
    contents.setUserAgent(edge_user_agent());
    contents.setWindowOpenHandler(({ url }) =>
    {
        if (!script_edit_active)
        {
            handle_browse_navigation(url);
        }
        return { action: 'deny' };
    });
    contents.on('will-navigate', (event, url) =>
    {
        event.preventDefault();
        if (!script_edit_active)
        {
            handle_browse_navigation(url);
        }
    });
    contents.on('will-redirect', (event, url) =>
    {
        event.preventDefault();
        if (!script_edit_active)
        {
            handle_browse_navigation(url);
        }
    });
    contents.on('did-finish-load', () =>
    {
        if (script_edit_active)
        {
            contents.send('hn-edit:set-enabled', true);
        }
    });
    contents.on('before-input-event', (event, input) =>
    {
        if (input.type !== 'keyDown')
        {
            return;
        }
        const mod = input.control || input.meta;
        const key = String(input.key || '').toLowerCase();
        if (!mod || (key !== 'f' && key !== 'n' && key !== 's'))
        {
            return;
        }
        if (key === 's' && !script_edit_active)
        {
            return;
        }
        event.preventDefault();
        if (main_window && !main_window.isDestroyed())
        {
            main_window.webContents.send('browse:shortcut', key);
        }
    });
    contents.on('did-fail-load', (event, error_code, error_description, validated_url, is_main_frame) =>
    {
        if (!is_main_frame || error_code === -3 || !main_window || main_window.isDestroyed())
        {
            return;
        }
        main_window.webContents.send('browse:load-error', error_description || `加载失败（${error_code}）`);
    });

    return browse_view;
}

function set_browse_bounds(bounds)
{
    if (browse_view)
    {
        browse_view.setBounds(normalize_bounds(bounds));
    }
}

function open_browse_note(note_id, bounds)
{
    const rel = vault.normalize_rel(note_id, { allow_empty: false });
    const file_path = vault.resolve_note_path(vault_path, rel);
    const view = ensure_browse_view();

    if (bounds)
    {
        set_browse_bounds(bounds);
    }
    if (main_window && !main_window.isDestroyed() && !main_window.contentView.children.includes(view))
    {
        main_window.contentView.addChildView(view);
    }

    browse_note_id = rel;
    if (script_edit_active)
    {
        script_edit_active = false;
        view.webContents.send('hn-edit:set-enabled', false);
    }
    view.setVisible(true);
    view.webContents.loadFile(file_path).catch(() =>
    {
        /* 失败信息通过 did-fail-load 通知渲染进程 */
    });
}

function show_browse_view(bounds)
{
    if (!browse_view)
    {
        return false;
    }
    if (bounds)
    {
        set_browse_bounds(bounds);
    }
    browse_view.setVisible(true);
    return true;
}

function hide_browse_view()
{
    if (browse_view)
    {
        browse_view.setVisible(false);
    }
}

function destroy_browse_view()
{
    if (!browse_view)
    {
        return;
    }
    script_edit_active = false;
    for (const entry of script_requests.values())
    {
        clearTimeout(entry.timer);
        entry.reject(new Error('浏览视图已关闭'));
    }
    script_requests.clear();
    const view = browse_view;
    browse_view = null;
    browse_note_id = '';
    try
    {
        if (main_window && !main_window.isDestroyed())
        {
            main_window.contentView.removeChildView(view);
        }
    }
    catch (err)
    {
        /* 窗口已销毁时忽略 */
    }
    try
    {
        view.webContents.close();
    }
    catch (err)
    {
        /* 已关闭时忽略 */
    }
}

async function import_files_from_dialog(folder_rel)
{
    const result = await dialog.showOpenDialog(main_window, {
        title: '导入 HTML 文件',
        defaultPath: app.getPath('documents'),
        properties: ['openFile', 'multiSelections'],
        filters: [
            { name: 'HTML 文件', extensions: ['html', 'htm'] },
        ],
        buttonLabel: '导入',
    });
    if (result.canceled || result.filePaths.length === 0)
    {
        return null;
    }
    return vault.import_files(vault_path, folder_rel, result.filePaths);
}

async function import_folder_from_dialog(folder_rel)
{
    const result = await dialog.showOpenDialog(main_window, {
        title: '导入文件夹',
        defaultPath: app.getPath('documents'),
        properties: ['openDirectory'],
        buttonLabel: '导入',
    });
    if (result.canceled || result.filePaths.length === 0)
    {
        return null;
    }
    return vault.import_folder(vault_path, folder_rel, result.filePaths[0]);
}

function register_ipc_handlers()
{
    ipcMain.handle('vault:get', async () =>
    {
        return { path: vault_path };
    });

    ipcMain.handle('vault:choose', async () =>
    {
        return choose_vault();
    });

    ipcMain.handle('vault:create-folder', async (event, payload) =>
    {
        const data = payload || {};
        return vault.create_folder(vault_path, data.parent || '', data.name || '');
    });

    ipcMain.handle('vault:delete-folder', async (event, folder_rel) =>
    {
        const rel = vault.normalize_rel(folder_rel, { allow_empty: false });
        const folder_path = vault.resolve_folder_path(vault_path, rel);
        const stat = await fs.stat(folder_path);
        if (!stat.isDirectory())
        {
            throw new Error('目标不是文件夹');
        }
        try
        {
            await shell.trashItem(folder_path);
        }
        catch (err)
        {
            throw new Error('无法将文件夹移到回收站：' + (err && err.message ? err.message : err));
        }

        const hidden = get_hidden_paths();
        const next_hidden = hidden.filter((item) => !(item === rel || item.startsWith(rel + '/')));
        if (next_hidden.length !== hidden.length)
        {
            await set_hidden_paths(next_hidden);
        }
        return { path: rel };
    });

    ipcMain.handle('vault:hide-item', async (event, payload) =>
    {
        const data = payload || {};
        const type = data.type === 'folder' ? 'folder' : 'note';
        const rel = vault.normalize_rel(data.path, { allow_empty: false });
        const target_path = type === 'folder'
            ? vault.resolve_folder_path(vault_path, rel)
            : vault.resolve_note_path(vault_path, rel);
        const stat = await fs.stat(target_path);
        if (type === 'folder' && !stat.isDirectory())
        {
            throw new Error('目标不是文件夹');
        }
        if (type === 'note' && !stat.isFile())
        {
            throw new Error('目标不是 HTML 文件');
        }

        const hidden = get_hidden_paths().filter((item) =>
            !(item === rel || item.startsWith(rel + '/') || rel.startsWith(item + '/')));
        hidden.push(rel);
        await set_hidden_paths(hidden);
        return { path: rel, hidden_count: hidden.length };
    });

    ipcMain.handle('vault:unhide-all', async () =>
    {
        await set_hidden_paths([]);
        return { hidden_count: 0 };
    });

    ipcMain.handle('vault:import-files', async (event, payload) =>
    {
        const data = payload || {};
        return import_files_from_dialog(data.folder || '');
    });

    ipcMain.handle('vault:import-folder', async (event, payload) =>
    {
        const data = payload || {};
        return import_folder_from_dialog(data.folder || '');
    });

    ipcMain.handle('notes:list', async () =>
    {
        return current_library();
    });

    ipcMain.handle('notes:read', async (event, note_id) =>
    {
        return vault.read_note(vault_path, note_id);
    });

    ipcMain.handle('notes:create', async (event, payload) =>
    {
        const data = payload || {};
        return vault.create_app_note(vault_path, data.folder || '', data.name || '');
    });

    ipcMain.handle('notes:save', async (event, payload) =>
    {
        if (!payload || typeof payload !== 'object')
        {
            throw new Error('无效的保存请求');
        }
        const note_id = payload.id;
        const title = typeof payload.title === 'string' ? payload.title : DEFAULT_TITLE;
        let meta = null;
        if (payload.kind === 'html')
        {
            meta = await vault.write_html_note(vault_path, note_id, title, payload.html || '');
        }
        else
        {
            meta = await vault.write_app_note(vault_path, note_id, title, payload.content || '');
        }
        await update_index_note(meta);
        return meta;
    });

    ipcMain.handle('notes:delete', async (event, note_id) =>
    {
        const rel = vault.normalize_rel(note_id, { allow_empty: false });
        await delete_note_file(rel);

        const hidden = get_hidden_paths();
        const next_hidden = hidden.filter((item) => !(item === rel || item.startsWith(rel + '/')));
        if (next_hidden.length !== hidden.length)
        {
            await set_hidden_paths(next_hidden);
        }
        return { id: rel };
    });

    ipcMain.handle('notes:reveal', async (event, note_id) =>
    {
        const file_path = vault.resolve_note_path(vault_path, note_id);
        shell.showItemInFolder(file_path);
        return { ok: true };
    });

    ipcMain.handle('notes:note-css', async () =>
    {
        return vault.load_note_css();
    });

    ipcMain.handle('browse:open', async (event, payload) =>
    {
        const data = payload || {};
        open_browse_note(data.id, data.bounds);
        return { ok: true };
    });

    ipcMain.handle('browse:show', async (event, bounds) =>
    {
        return { ok: show_browse_view(bounds) };
    });

    ipcMain.handle('browse:hide', async () =>
    {
        hide_browse_view();
        return { ok: true };
    });

    ipcMain.on('browse:set-bounds', (event, bounds) =>
    {
        if (!browse_view || !browse_view.getVisible())
        {
            return;
        }
        set_browse_bounds(bounds);
    });

    ipcMain.handle('browse:focus', async () =>
    {
        if (browse_view)
        {
            browse_view.webContents.focus();
        }
        return { ok: true };
    });

    ipcMain.handle('script-edit:enable', async (event, payload) =>
    {
        const data = payload || {};
        const rel = vault.normalize_rel(data.id, { allow_empty: false });
        const file_path = vault.resolve_note_path(vault_path, rel);
        const view = ensure_browse_view();

        if (main_window && !main_window.isDestroyed() && !main_window.contentView.children.includes(view))
        {
            main_window.contentView.addChildView(view);
        }
        if (data.bounds)
        {
            set_browse_bounds(data.bounds);
        }

        script_edit_active = true;
        browse_note_id = rel;
        view.setVisible(true);
        view.webContents.loadFile(file_path).catch(() =>
        {
            /* 失败信息通过 did-fail-load 通知渲染进程 */
        });
        return { ok: true };
    });

    ipcMain.handle('script-edit:disable', async () =>
    {
        script_edit_active = false;
        if (browse_view)
        {
            browse_view.webContents.send('hn-edit:set-enabled', false);
            browse_view.setVisible(false);
        }
        return { ok: true };
    });

    ipcMain.on('script-edit:set-bounds', (event, bounds) =>
    {
        if (!script_edit_active || !browse_view)
        {
            return;
        }
        set_browse_bounds(bounds);
    });

    ipcMain.handle('script-edit:command', async (event, command, value) =>
    {
        if (!script_edit_active || !browse_view)
        {
            return { ok: false };
        }
        browse_view.webContents.focus();
        browse_view.webContents.send('hn-edit:command', { command: command, value: value });
        return { ok: true };
    });

    ipcMain.handle('script-edit:insert-image', async (event, data_url) =>
    {
        if (!script_edit_active || !browse_view)
        {
            return { ok: false };
        }
        browse_view.webContents.focus();
        browse_view.webContents.send('hn-edit:insert-image', data_url);
        return { ok: true };
    });

    ipcMain.handle('script-edit:focus', async () =>
    {
        if (script_edit_active && browse_view)
        {
            browse_view.webContents.focus();
            browse_view.webContents.send('hn-edit:focus');
        }
        return { ok: true };
    });

    ipcMain.handle('script-edit:serialize', async () =>
    {
        if (!script_edit_active || !browse_view)
        {
            return { html: '', text: '' };
        }
        const request_id = ++script_request_id;
        return new Promise((resolve, reject) =>
        {
            const timer = setTimeout(() =>
            {
                script_requests.delete(request_id);
                reject(new Error('读取编辑内容超时'));
            }, 5000);
            script_requests.set(request_id, { resolve, reject, timer });
            browse_view.webContents.send('hn-edit:serialize', request_id);
        });
    });

    ipcMain.on('hn-edit:serialized', (event, payload) =>
    {
        if (!browse_view || event.sender !== browse_view.webContents)
        {
            return;
        }
        const data = payload || {};
        const entry = script_requests.get(data.request_id);
        if (!entry)
        {
            return;
        }
        clearTimeout(entry.timer);
        script_requests.delete(data.request_id);
        entry.resolve({ html: data.html || '', text: data.text || '' });
    });

    ipcMain.on('hn-edit:ready', (event, payload) =>
    {
        if (!script_edit_active || !browse_view || event.sender !== browse_view.webContents)
        {
            return;
        }
        if (main_window && !main_window.isDestroyed())
        {
            main_window.webContents.send('script-edit:ready', payload || {});
        }
    });

    ipcMain.on('hn-edit:input', (event, payload) =>
    {
        if (!script_edit_active || !browse_view || event.sender !== browse_view.webContents)
        {
            return;
        }
        if (main_window && !main_window.isDestroyed())
        {
            main_window.webContents.send('script-edit:input', payload || {});
        }
    });

    ipcMain.on('hn-edit:selection', (event, payload) =>
    {
        if (!script_edit_active || !browse_view || event.sender !== browse_view.webContents)
        {
            return;
        }
        if (main_window && !main_window.isDestroyed())
        {
            main_window.webContents.send('script-edit:selection', payload || {});
        }
    });

    ipcMain.handle('app:open-external', async (event, url) =>
    {
        await open_external(url);
        return { ok: true };
    });

    ipcMain.on('app:confirm-close', () =>
    {
        if (!main_window)
        {
            return;
        }
        allow_close = true;
        main_window.close();
    });
}

function create_window()
{
    main_window = new BrowserWindow({
        width: 1240,
        height: 820,
        minWidth: 900,
        minHeight: 600,
        backgroundColor: '#ffffff',
        show: false,
        title: 'HTMLNotes',
        icon: path.join(__dirname, 'renderer', 'assets', 'app-icon.png'),
        autoHideMenuBar: true,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            spellcheck: false,
        },
    });

    main_window.loadFile(path.join(__dirname, 'renderer', 'index.html'));

    main_window.once('ready-to-show', () =>
    {
        main_window.show();
    });

    main_window.webContents.setWindowOpenHandler(({ url }) =>
    {
        open_external(url);
        return { action: 'deny' };
    });

    main_window.webContents.on('will-navigate', (event, url) =>
    {
        if (url !== main_window.webContents.getURL())
        {
            event.preventDefault();
            open_external(url);
        }
    });

    main_window.on('close', (event) =>
    {
        if (allow_close)
        {
            return;
        }
        event.preventDefault();
        if (main_window.webContents.isLoading())
        {
            allow_close = true;
            main_window.close();
            return;
        }
        main_window.webContents.send('app:before-close');
        setTimeout(() =>
        {
            if (main_window && !main_window.isDestroyed())
            {
                allow_close = true;
                main_window.close();
            }
        }, 5000);
    });

    main_window.on('closed', () =>
    {
        destroy_browse_view();
        main_window = null;
    });
}

async function bootstrap()
{
    Menu.setApplicationMenu(null);
    await init_vault();
    register_ipc_handlers();
    create_window();
}

const got_lock = app.requestSingleInstanceLock();

if (!got_lock)
{
    app.quit();
}
else
{
    app.on('second-instance', () =>
    {
        if (!main_window)
        {
            create_window();
            return;
        }
        if (main_window.isMinimized())
        {
            main_window.restore();
        }
        main_window.focus();
    });

    app.whenReady()
        .then(bootstrap)
        .catch((err) =>
        {
            dialog.showErrorBox('HTMLNotes 启动失败', String(err && err.message ? err.message : err));
            app.quit();
        });

    app.on('activate', () =>
    {
        if (BrowserWindow.getAllWindows().length === 0)
        {
            create_window();
        }
    });

    app.on('window-all-closed', () =>
    {
        if (process.platform !== 'darwin')
        {
            app.quit();
        }
    });
}
