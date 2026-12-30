'use strict';

const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs/promises');
const crypto = require('node:crypto');

const ENTITIES = {
    lt: '<',
    gt: '>',
    quot: '"',
    amp: '&',
    '#10': '\n',
    '#13': '\r',
    '#9': '\t',
    '#39': "'",
};

function start_menu_shortcuts()
{
    const list = [];
    if (process.env.ProgramData)
    {
        list.push(path.join(process.env.ProgramData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'draw.io.lnk'));
    }
    if (process.env.APPDATA)
    {
        list.push(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'draw.io.lnk'));
    }
    return list;
}

function candidate_paths()
{
    const list = [];
    if (process.env.ProgramFiles)
    {
        list.push(path.join(process.env.ProgramFiles, 'draw.io', 'draw.io.exe'));
    }
    if (process.env['ProgramFiles(x86)'])
    {
        list.push(path.join(process.env['ProgramFiles(x86)'], 'draw.io', 'draw.io.exe'));
    }
    if (process.env.LOCALAPPDATA)
    {
        list.push(path.join(process.env.LOCALAPPDATA, 'Programs', 'draw.io', 'draw.io.exe'));
        list.push(path.join(process.env.LOCALAPPDATA, 'draw.io', 'draw.io.exe'));
    }
    if (process.env.APPDATA)
    {
        list.push(path.join(process.env.APPDATA, 'draw.io', 'draw.io.exe'));
    }
    return list;
}

async function file_exists(target)
{
    if (!target)
    {
        return false;
    }
    try
    {
        const stat = await fs.stat(target);
        return stat.isFile();
    }
    catch (err)
    {
        return false;
    }
}

function where_drawio()
{
    for (const name of ['draw.io.exe', 'drawio.exe'])
    {
        try
        {
            const result = spawnSync('where', [name], { windowsHide: true, encoding: 'utf8', timeout: 5000 });
            if (result.status === 0 && result.stdout)
            {
                const first = result.stdout.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)[0];
                if (first)
                {
                    return first;
                }
            }
        }
        catch (err)
        {
            /* 继续尝试下一个命令 */
        }
    }
    return '';
}

function resolve_shortcut(shortcut)
{
    const escaped = shortcut.replace(/'/g, "''");
    const script = "(New-Object -ComObject WScript.Shell).CreateShortcut('" + escaped + "').TargetPath";
    try
    {
        const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
            windowsHide: true,
            encoding: 'utf8',
            timeout: 8000,
        });
        if (result.status === 0 && result.stdout)
        {
            return result.stdout.trim();
        }
    }
    catch (err)
    {
        /* 忽略解析失败 */
    }
    return '';
}

function read_version(executable)
{
    try
    {
        const result = spawnSync(executable, ['--version'], {
            windowsHide: true,
            encoding: 'utf8',
            timeout: 8000,
        });
        if (result.status !== 0 || !result.stdout)
        {
            return '';
        }
        const match = /(\d+)\.(\d+)\.(\d+)/.exec(result.stdout);
        return match ? match[0] : '';
    }
    catch (err)
    {
        return '';
    }
}

function version_score(version)
{
    const parts = String(version || '0.0.0').split('.').map((item) => Number(item) || 0);
    return parts[0] * 1000000 + parts[1] * 1000 + parts[2];
}

async function detect(configured)
{
    if (configured && await file_exists(configured))
    {
        return configured;
    }

    const candidates = [];
    for (const candidate of candidate_paths())
    {
        candidates.push(candidate);
    }
    const located = where_drawio();
    if (located)
    {
        candidates.push(located);
    }
    for (const shortcut of start_menu_shortcuts())
    {
        if (!await file_exists(shortcut))
        {
            continue;
        }
        const target = resolve_shortcut(shortcut);
        if (target)
        {
            candidates.push(target);
        }
    }

    const unique = [];
    for (const candidate of candidates)
    {
        const key = candidate.toLowerCase();
        if (!unique.some((item) => item.toLowerCase() === key) && await file_exists(candidate))
        {
            unique.push(candidate);
        }
    }
    if (unique.length === 0)
    {
        return '';
    }

    const scored = unique.map((candidate) =>
    {
        return { path: candidate, version: read_version(candidate) };
    });
    scored.sort((left, right) => version_score(right.version) - version_score(left.version));
    return scored[0].path;
}

function export_svg(executable, source, output, options)
{
    const opts = options || {};
    const args = ['-x', '-f', 'svg', '-e', '--svg-theme', 'light', '--disable-update', '-o', output];
    if (!opts.embed_fonts)
    {
        args.push('--embed-svg-fonts', 'false');
    }
    const page = Number(opts.page) || 1;
    if (page > 1)
    {
        args.push('-p', String(page));
    }
    args.push(source);

    return new Promise((resolve, reject) =>
    {
        let settled = false;
        let stderr = '';
        const child = spawn(executable, args, { windowsHide: true });
        const timer = setTimeout(() =>
        {
            if (settled)
            {
                return;
            }
            settled = true;
            try
            {
                child.kill();
            }
            catch (err)
            {
                /* 忽略结束失败 */
            }
            reject(new Error('draw.io 导出超时'));
        }, 45000);

        child.stderr.on('data', (chunk) =>
        {
            stderr += String(chunk);
        });
        child.on('error', (err) =>
        {
            if (settled)
            {
                return;
            }
            settled = true;
            clearTimeout(timer);
            reject(err);
        });
        child.on('close', async (code) =>
        {
            if (settled)
            {
                return;
            }
            settled = true;
            clearTimeout(timer);
            if (code !== 0)
            {
                reject(new Error(stderr.trim() || 'draw.io 导出失败（退出码 ' + code + '）'));
                return;
            }
            try
            {
                const stat = await fs.stat(output);
                if (stat.size < 128)
                {
                    throw new Error('预览文件为空');
                }
                resolve();
            }
            catch (err)
            {
                reject(new Error(stderr.trim() || 'draw.io 没有生成预览文件'));
            }
        });
    });
}

function decode_entities(value)
{
    return String(value || '').replace(/&(lt|gt|quot|amp|#10|#13|#9|#39);/g, (match, key) =>
    {
        return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : match;
    });
}

function extract_mxfile(svg)
{
    const match = /\scontent="([^"]*)"/.exec(String(svg || ''));
    if (!match)
    {
        throw new Error('SVG 中没有可编辑的图纸数据');
    }
    const xml = decode_entities(match[1]);
    if (xml.indexOf('<mxfile') < 0 && xml.indexOf('<mxGraphModel') < 0)
    {
        throw new Error('图纸数据格式不正确');
    }
    return xml;
}

function svg_to_data_url(svg)
{
    return 'data:image/svg+xml;base64,' + Buffer.from(String(svg || ''), 'utf8').toString('base64');
}

function data_url_to_svg(data_url)
{
    const match = /^data:image\/svg\+xml;base64,([\s\S]+)$/i.exec(String(data_url || ''));
    if (!match)
    {
        throw new Error('图纸预览格式不支持');
    }
    return Buffer.from(match[1], 'base64').toString('utf8');
}

function parse_pages(xml)
{
    const pages = [];
    const pattern = /<diagram\b[^>]*\bname="([^"]*)"/g;
    let match = null;
    while ((match = pattern.exec(String(xml || ''))) !== null)
    {
        pages.push(decode_entities(match[1]));
    }
    return pages;
}

async function read_pages(source)
{
    try
    {
        const raw = await fs.readFile(source, 'utf8');
        return parse_pages(raw);
    }
    catch (err)
    {
        return [];
    }
}

function safe_name(value)
{
    const cleaned = String(value || 'diagram').replace(/[\\/:*?"<>|]/g, '_').trim();
    return (cleaned || 'diagram').slice(0, 80);
}

async function write_work_file(dir, id, name, xml)
{
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, safe_name(name) + '-' + safe_name(id) + '.drawio');
    await fs.writeFile(file, xml, 'utf8');
    return file;
}

async function write_temp_drawio(dir, xml)
{
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, 'export-' + crypto.randomUUID() + '.drawio');
    await fs.writeFile(file, xml, 'utf8');
    return file;
}

async function write_temp_svg(dir)
{
    await fs.mkdir(dir, { recursive: true });
    return path.join(dir, 'export-' + crypto.randomUUID() + '.svg');
}

function open_editor(executable, file)
{
    const child = spawn(executable, [file], {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
    });
    child.unref();
}

async function cleanup_work_dir(dir, max_age_ms)
{
    const age = Number(max_age_ms) || 7 * 24 * 60 * 60 * 1000;
    let entries = [];
    try
    {
        entries = await fs.readdir(dir, { withFileTypes: true });
    }
    catch (err)
    {
        return;
    }
    const now = Date.now();
    for (const entry of entries)
    {
        if (!entry.isFile())
        {
            continue;
        }
        const target = path.join(dir, entry.name);
        try
        {
            const stat = await fs.stat(target);
            if (now - stat.mtimeMs > age)
            {
                await fs.unlink(target);
            }
        }
        catch (err)
        {
            /* 忽略单个文件清理失败 */
        }
    }
}

module.exports = {
    detect,
    export_svg,
    extract_mxfile,
    svg_to_data_url,
    data_url_to_svg,
    parse_pages,
    read_pages,
    safe_name,
    write_work_file,
    write_temp_drawio,
    write_temp_svg,
    open_editor,
    cleanup_work_dir,
};