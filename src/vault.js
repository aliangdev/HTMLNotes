'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');
const { pathToFileURL } = require('node:url');

const CONTENT_BEGIN = '<!--HTMLNOTES:CONTENT:BEGIN-->';
const CONTENT_END = '<!--HTMLNOTES:CONTENT:END-->';
const DEFAULT_TITLE = '无标题';
const NOTE_FILE_RE = /\.html?$/i;
const IGNORED_DIRS = new Set(['node_modules', '.git', '.svn']);
const NOTE_CSS_PATH = path.join(__dirname, 'renderer', 'note.css');

function escape_html(value)
{
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function decode_entities(value)
{
    return String(value)
        .replace(/&#x([0-9a-f]+);/gi, (match, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (match, dec) => String.fromCodePoint(parseInt(dec, 10)))
        .replace(/&nbsp;/gi, ' ')
        .replace(/&quot;/gi, '"')
        .replace(/&apos;/gi, "'")
        .replace(/&#39;/gi, "'")
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&amp;/gi, '&');
}

function extract_title(raw)
{
    const match = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (!match)
    {
        return '';
    }
    return decode_entities(match[1]).replace(/\s+/g, ' ').trim();
}

function extract_content(raw)
{
    const begin_index = raw.indexOf(CONTENT_BEGIN);
    const end_index = raw.lastIndexOf(CONTENT_END);
    if (begin_index !== -1 && end_index > begin_index)
    {
        return raw.slice(begin_index + CONTENT_BEGIN.length, end_index).trim();
    }

    const body_match = raw.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    const body = body_match ? body_match[1] : raw;
    const article_match = body.match(/<article[^>]*class=["']note-content["'][^>]*>([\s\S]*)<\/article>/i);
    if (article_match)
    {
        return article_match[1].trim();
    }
    return body.trim();
}

function is_app_document(raw)
{
    if (raw.includes(CONTENT_BEGIN))
    {
        return true;
    }
    if (raw.includes('htmlnotes:updated'))
    {
        return true;
    }
    return /<meta[^>]+name=["']generator["'][^>]*content=["']HTMLNotes["']/i.test(raw);
}

function fallback_title(name)
{
    return String(name || '').replace(NOTE_FILE_RE, '') || DEFAULT_TITLE;
}

function parent_path(rel)
{
    const index = rel.lastIndexOf('/');
    return index === -1 ? '' : rel.slice(0, index);
}

function normalize_rel(value, options)
{
    const opts = options || {};
    const allow_empty = opts.allow_empty !== false;
    if (value === undefined || value === null || String(value).trim() === '')
    {
        if (allow_empty)
        {
            return '';
        }
        throw new Error('路径不能为空');
    }

    let rel = String(value).trim().replace(/\\/g, '/');
    rel = rel.replace(/^\/+|\/+$/g, '');
    if (!rel)
    {
        if (allow_empty)
        {
            return '';
        }
        throw new Error('路径不能为空');
    }

    const parts = rel.split('/');
    for (const part of parts)
    {
        if (!part || part === '.' || part === '..')
        {
            throw new Error('无效的路径');
        }
        if (/[<>:"|?*\x00-\x1f]/.test(part))
        {
            throw new Error('路径包含非法字符');
        }
    }
    return parts.join('/');
}

function resolve_in_vault(vault_path, rel)
{
    const root = path.resolve(vault_path);
    const full = path.resolve(root, rel);
    const prefix = root.endsWith(path.sep) ? root : root + path.sep;
    if (full !== root && !full.startsWith(prefix))
    {
        throw new Error('路径超出笔记库范围');
    }
    return full;
}

function resolve_note_path(vault_path, note_id)
{
    const rel = normalize_rel(note_id, { allow_empty: false });
    if (!NOTE_FILE_RE.test(rel))
    {
        throw new Error('不是 HTML 笔记文件');
    }
    return resolve_in_vault(vault_path, rel);
}

function resolve_folder_path(vault_path, folder_rel)
{
    const rel = normalize_rel(folder_rel, { allow_empty: false });
    return resolve_in_vault(vault_path, rel);
}

function validate_entry_name(name)
{
    const value = String(name || '').trim();
    if (!value)
    {
        throw new Error('名称不能为空');
    }
    if (value === '.' || value === '..')
    {
        throw new Error('名称无效');
    }
    if (/[<>:"/\\|?*\x00-\x1f]/.test(value))
    {
        throw new Error('名称包含非法字符（< > : " / \\ | ? *）');
    }
    if (/[. ]$/.test(value))
    {
        throw new Error('名称不能以空格或点结尾');
    }
    const stem = value.replace(/\.[^.]*$/, '');
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem))
    {
        throw new Error('这是 Windows 保留名称，请换一个');
    }
    return value;
}

function note_title_from_name(file_name)
{
    return String(file_name || '').replace(NOTE_FILE_RE, '');
}

function note_file_name(name)
{
    let value = validate_entry_name(name);
    if (!NOTE_FILE_RE.test(value))
    {
        value += '.html';
    }
    if (!note_title_from_name(value))
    {
        throw new Error('文件名不能为空');
    }
    return value;
}

async function read_file_head(file_path, max_bytes)
{
    const handle = await fs.open(file_path, 'r');
    try
    {
        const buffer = Buffer.alloc(max_bytes);
        const result = await handle.read(buffer, 0, max_bytes, 0);
        return buffer.subarray(0, result.bytesRead).toString('utf8');
    }
    finally
    {
        await handle.close();
    }
}

async function read_note_title(file_path, fallback)
{
    try
    {
        const head = await read_file_head(file_path, 16384);
        return extract_title(head) || fallback;
    }
    catch (err)
    {
        return fallback;
    }
}

async function list_library(vault_path)
{
    const folders = [];
    const notes = [];

    async function walk(dir, rel)
    {
        let entries = [];
        try
        {
            entries = await fs.readdir(dir, { withFileTypes: true });
        }
        catch (err)
        {
            return;
        }

        for (const entry of entries)
        {
            if (entry.name.startsWith('.'))
            {
                continue;
            }
            const child_rel = rel ? `${rel}/${entry.name}` : entry.name;
            if (entry.isDirectory())
            {
                if (IGNORED_DIRS.has(entry.name))
                {
                    continue;
                }
                folders.push({ path: child_rel, name: entry.name });
                await walk(path.join(dir, entry.name), child_rel);
            }
            else if (entry.isFile() && NOTE_FILE_RE.test(entry.name))
            {
                const file_path = path.join(dir, entry.name);
                try
                {
                    const stat = await fs.stat(file_path);
                    const title = await read_note_title(file_path, fallback_title(entry.name));
                    notes.push({
                        id: child_rel,
                        name: entry.name,
                        folder: rel,
                        title: title,
                        updated: stat.mtimeMs,
                        size: stat.size,
                    });
                }
                catch (err)
                {
                    /* 无法读取的文件直接跳过 */
                }
            }
        }
    }

    await walk(vault_path, '');
    folders.sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'));
    notes.sort((left, right) => right.updated - left.updated);
    return { folders, notes };
}

async function find_html_files(vault_path, rel)
{
    const found = [];

    async function walk(dir, current_rel)
    {
        let entries = [];
        try
        {
            entries = await fs.readdir(dir, { withFileTypes: true });
        }
        catch (err)
        {
            return;
        }
        for (const entry of entries)
        {
            if (entry.name.startsWith('.'))
            {
                continue;
            }
            const child_rel = current_rel ? `${current_rel}/${entry.name}` : entry.name;
            if (entry.isDirectory())
            {
                if (!IGNORED_DIRS.has(entry.name))
                {
                    await walk(path.join(dir, entry.name), child_rel);
                }
            }
            else if (entry.isFile() && NOTE_FILE_RE.test(entry.name))
            {
                found.push(child_rel);
            }
        }
    }

    await walk(resolve_in_vault(vault_path, rel), rel);
    found.sort((left, right) => left.localeCompare(right, 'zh-CN'));
    return found;
}

function to_directory_url(file_path)
{
    const url = pathToFileURL(path.dirname(file_path)).href;
    return url.endsWith('/') ? url : url + '/';
}

async function read_note(vault_path, note_id)
{
    const file_path = resolve_note_path(vault_path, note_id);
    const raw = await fs.readFile(file_path, 'utf8');
    const stat = await fs.stat(file_path);
    const name = path.basename(file_path);
    const title = extract_title(raw) || fallback_title(name);
    const rel = normalize_rel(note_id, { allow_empty: false });
    const folder = parent_path(rel);

    if (is_app_document(raw))
    {
        return {
            id: rel,
            name: name,
            folder: folder,
            title: title,
            kind: 'app',
            content: extract_content(raw),
            updated: stat.mtimeMs,
        };
    }

    return {
        id: rel,
        name: name,
        folder: folder,
        title: title,
        kind: 'html',
        html: raw,
        base_url: to_directory_url(file_path),
        updated: stat.mtimeMs,
    };
}

async function load_note_css()
{
    try
    {
        return await fs.readFile(NOTE_CSS_PATH, 'utf8');
    }
    catch (err)
    {
        return '';
    }
}

function build_app_document(title, content, note_css)
{
    const safe_title = escape_html(title || DEFAULT_TITLE);
    const updated_at = new Date().toISOString();
    return [
        '<!DOCTYPE html>',
        '<html lang="zh-CN">',
        '<head>',
        '<meta charset="UTF-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
        '<meta name="generator" content="HTMLNotes">',
        `<meta name="htmlnotes:updated" content="${updated_at}">`,
        `<title>${safe_title}</title>`,
        '<style>',
        note_css,
        'html { background: #ffffff; }',
        'body { margin: 0; padding: 0; }',
        '.note-content { max-width: 760px; margin: 0 auto; padding: 56px 32px 120px; }',
        '@media (max-width: 640px) { .note-content { padding: 32px 20px 80px; } }',
        '</style>',
        '</head>',
        '<body>',
        '<article class="note-content">',
        CONTENT_BEGIN,
        content,
        CONTENT_END,
        '</article>',
        '</body>',
        '</html>',
        '',
    ].join('\n');
}

async function write_app_note(vault_path, note_id, title, content)
{
    const rel = normalize_rel(note_id, { allow_empty: false });
    if (!NOTE_FILE_RE.test(rel))
    {
        throw new Error('不是 HTML 笔记文件');
    }
    const file_path = resolve_in_vault(vault_path, rel);
    await fs.mkdir(path.dirname(file_path), { recursive: true });
    const note_css = await load_note_css();
    await fs.writeFile(file_path, build_app_document(title, content, note_css), 'utf8');
    const stat = await fs.stat(file_path);
    return {
        id: rel,
        name: path.basename(file_path),
        folder: parent_path(rel),
        title: title || DEFAULT_TITLE,
        kind: 'app',
        updated: stat.mtimeMs,
        size: stat.size,
    };
}

function apply_title_to_html(html, title)
{
    const source = String(html || '');
    const safe_title = escape_html(title || DEFAULT_TITLE);
    if (/<title[^>]*>[\s\S]*?<\/title>/i.test(source))
    {
        return source.replace(/<title[^>]*>[\s\S]*?<\/title>/i, () => `<title>${safe_title}</title>`);
    }
    if (/<head[^>]*>/i.test(source))
    {
        return source.replace(/<head[^>]*>/i, (match) => `${match}\n<title>${safe_title}</title>`);
    }
    if (/<html[^>]*>/i.test(source))
    {
        return source.replace(/<html[^>]*>/i, (match) => `${match}\n<head><title>${safe_title}</title></head>`);
    }
    return `<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="UTF-8"><title>${safe_title}</title></head><body>\n${source}\n</body></html>`;
}

async function write_html_note(vault_path, note_id, title, html)
{
    const rel = normalize_rel(note_id, { allow_empty: false });
    if (!NOTE_FILE_RE.test(rel))
    {
        throw new Error('不是 HTML 笔记文件');
    }
    const file_path = resolve_in_vault(vault_path, rel);
    await fs.mkdir(path.dirname(file_path), { recursive: true });
    await fs.writeFile(file_path, apply_title_to_html(html, title), 'utf8');
    const stat = await fs.stat(file_path);
    return {
        id: rel,
        name: path.basename(file_path),
        folder: parent_path(rel),
        title: title || DEFAULT_TITLE,
        kind: 'html',
        updated: stat.mtimeMs,
        size: stat.size,
    };
}

async function create_app_note(vault_path, parent_rel, file_name, options)
{
    const opts = options || {};
    const parent = normalize_rel(parent_rel);
    const target_name = note_file_name(file_name);
    const title = String(opts.title || '').trim() || note_title_from_name(target_name);
    const content = typeof opts.content === 'string' ? opts.content : '<p><br></p>';
    const rel = parent ? `${parent}/${target_name}` : target_name;
    const file_path = resolve_in_vault(vault_path, rel);
    await fs.mkdir(path.dirname(file_path), { recursive: true });

    const note_css = await load_note_css();
    try
    {
        await fs.writeFile(file_path, build_app_document(title, content, note_css), {
            encoding: 'utf8',
            flag: 'wx',
        });
    }
    catch (err)
    {
        if (err.code === 'EEXIST')
        {
            throw new Error('同名文件已存在');
        }
        throw err;
    }

    const stat = await fs.stat(file_path);
    return {
        id: rel,
        name: target_name,
        folder: parent,
        title: title,
        kind: 'app',
        updated: stat.mtimeMs,
        size: stat.size,
    };
}

async function create_folder(vault_path, parent_rel, name)
{
    const parent = normalize_rel(parent_rel);
    const folder_name = validate_entry_name(name);
    const rel = parent ? `${parent}/${folder_name}` : folder_name;
    const folder_path = resolve_in_vault(vault_path, rel);
    try
    {
        await fs.mkdir(folder_path);
    }
    catch (err)
    {
        if (err.code === 'EEXIST')
        {
            throw new Error('同名文件夹已存在');
        }
        throw err;
    }
    return { path: rel, name: folder_name };
}

async function path_exists(target)
{
    try
    {
        await fs.access(target);
        return true;
    }
    catch (err)
    {
        return false;
    }
}

async function unique_file_destination(parent_dir, file_name)
{
    const ext = path.extname(file_name);
    const base = path.basename(file_name, ext);
    let candidate = path.join(parent_dir, file_name);
    let index = 2;
    while (await path_exists(candidate))
    {
        candidate = path.join(parent_dir, `${base} (${index})${ext}`);
        index += 1;
    }
    return candidate;
}

async function unique_folder_destination(parent_dir, folder_name)
{
    let candidate = path.join(parent_dir, folder_name);
    let index = 2;
    while (await path_exists(candidate))
    {
        candidate = path.join(parent_dir, `${folder_name} (${index})`);
        index += 1;
    }
    return candidate;
}

function is_same_or_inside(child, parent)
{
    const child_path = path.resolve(child);
    const parent_path_resolved = path.resolve(parent);
    if (process.platform === 'win32')
    {
        const child_lower = child_path.toLowerCase();
        const parent_lower = parent_path_resolved.toLowerCase();
        return child_lower === parent_lower || child_lower.startsWith(parent_lower + path.sep);
    }
    return child_path === parent_path_resolved || child_path.startsWith(parent_path_resolved + path.sep);
}

function to_relative(vault_path, full_path)
{
    return path.relative(vault_path, full_path).split(path.sep).join('/');
}

async function find_page_assets(source_path)
{
    const folder = path.dirname(source_path);
    const stem = path.basename(source_path, path.extname(source_path));
    const candidates = [
        path.join(folder, `${stem}_files`),
        path.join(folder, `${stem}.files`),
    ];
    for (const candidate of candidates)
    {
        try
        {
            const stat = await fs.stat(candidate);
            if (stat.isDirectory())
            {
                return candidate;
            }
        }
        catch (err)
        {
            /* 继续尝试下一个候选目录 */
        }
    }
    return '';
}

const LOCAL_REF_RE = /\b(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi;
const CSS_URL_REF_RE = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;

function is_local_reference(value)
{
    const ref = String(value || '').trim();
    if (!ref || ref.startsWith('#') || ref.startsWith('//'))
    {
        return false;
    }
    return !/^[a-z][a-z0-9+.-]*:/i.test(ref);
}

function collect_reference_roots(html)
{
    const roots = new Set();
    const text = String(html || '');
    for (const pattern of [LOCAL_REF_RE, CSS_URL_REF_RE])
    {
        pattern.lastIndex = 0;
        let match = pattern.exec(text);
        while (match)
        {
            const ref = match[1].trim();
            if (is_local_reference(ref))
            {
                const clean = ref.split('#')[0].split('?')[0].replace(/\\/g, '/');
                const normalized = path.posix.normalize(clean);
                if (normalized && normalized !== '.' && !normalized.startsWith('..'))
                {
                    roots.add(normalized.split('/')[0]);
                }
            }
            match = pattern.exec(text);
        }
    }
    return Array.from(roots);
}

async function copy_local_references(source_path, target_dir, html_text)
{
    const source_dir = path.dirname(source_path);
    for (const root of collect_reference_roots(html_text))
    {
        if (IGNORED_DIRS.has(root) || !root)
        {
            continue;
        }
        const from = path.join(source_dir, root);
        const to = path.join(target_dir, root);
        let stat = null;
        try
        {
            stat = await fs.stat(from);
        }
        catch (err)
        {
            continue;
        }
        if (stat.isDirectory())
        {
            await fs.cp(from, to, {
                recursive: true,
                force: false,
                errorOnExist: false,
                filter: (item) => !IGNORED_DIRS.has(path.basename(item)),
            });
        }
        else if (stat.isFile())
        {
            try
            {
                await fs.access(to);
            }
            catch (err)
            {
                await fs.copyFile(from, to);
            }
        }
    }
}

async function import_files(vault_path, parent_rel, source_paths)
{
    const parent = normalize_rel(parent_rel);
    const target_dir = resolve_in_vault(vault_path, parent);
    await fs.mkdir(target_dir, { recursive: true });

    const note_ids = [];
    for (const source of source_paths)
    {
        const source_path = path.resolve(source);
        const stat = await fs.stat(source_path);
        if (!stat.isFile() || !NOTE_FILE_RE.test(source_path))
        {
            continue;
        }
        if (is_same_or_inside(source_path, vault_path))
        {
            throw new Error('不能导入笔记库内部的文件，请使用笔记库中的现有文件');
        }
        const destination = await unique_file_destination(target_dir, path.basename(source_path));
        await fs.copyFile(source_path, destination);

        const html_text = await fs.readFile(source_path, 'utf8').catch(() => '');
        await copy_local_references(source_path, target_dir, html_text);

        const assets_dir = await find_page_assets(source_path);
        if (assets_dir)
        {
            await fs.cp(assets_dir, path.join(target_dir, path.basename(assets_dir)), {
                recursive: true,
                force: false,
                errorOnExist: false,
                filter: (item) =>
                {
                    return !IGNORED_DIRS.has(path.basename(item));
                },
            });
        }

        note_ids.push(to_relative(vault_path, destination));
    }

    return { folder_path: parent, note_ids };
}

async function import_folder(vault_path, parent_rel, source_folder)
{
    const parent = normalize_rel(parent_rel);
    const target_dir = resolve_in_vault(vault_path, parent);
    await fs.mkdir(target_dir, { recursive: true });

    const source_path = path.resolve(source_folder);
    const stat = await fs.stat(source_path);
    if (!stat.isDirectory())
    {
        throw new Error('请选择文件夹');
    }
    if (is_same_or_inside(source_path, vault_path) || is_same_or_inside(vault_path, source_path))
    {
        throw new Error('不能导入笔记库本身，或包含笔记库的上级文件夹');
    }

    const destination = await unique_folder_destination(target_dir, path.basename(source_path));
    await fs.cp(source_path, destination, {
        recursive: true,
        errorOnExist: true,
        force: false,
        filter: (source) =>
        {
            const name = path.basename(source);
            return !IGNORED_DIRS.has(name);
        },
    });

    const imported_rel = to_relative(vault_path, destination);
    const note_ids = await find_html_files(vault_path, imported_rel);
    return { folder_path: imported_rel, note_ids };
}

module.exports = {
    CONTENT_BEGIN,
    CONTENT_END,
    DEFAULT_TITLE,
    normalize_rel,
    resolve_note_path,
    resolve_folder_path,
    list_library,
    find_html_files,
    read_note,
    load_note_css,
    write_app_note,
    write_html_note,
    create_app_note,
    create_folder,
    import_files,
    import_folder,
    apply_title_to_html,
};
