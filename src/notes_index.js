'use strict';

const path = require('node:path');
const fs = require('node:fs/promises');

const SCHEMA_VERSION = 1;

function is_hidden_item(item_path, hidden_paths)
{
    return hidden_paths.some((hidden) => item_path === hidden || item_path.startsWith(hidden + '/'));
}

function to_absolute(vault_path, rel)
{
    return path.join(path.resolve(vault_path), ...rel.split('/'));
}

function build_index(vault_path, library, hidden_paths)
{
    const vault_root = path.resolve(vault_path);
    const hidden = Array.isArray(hidden_paths)
        ? hidden_paths.filter((item) => typeof item === 'string')
        : [];

    const folders = (library.folders || [])
        .filter((folder) => !is_hidden_item(folder.path, hidden))
        .map((folder) => ({
            path: folder.path,
            name: folder.name,
            absolute_path: to_absolute(vault_root, folder.path),
        }))
        .sort((left, right) => left.path.localeCompare(right.path, 'zh-CN'));

    const notes = (library.notes || [])
        .filter((note) => !is_hidden_item(note.id, hidden))
        .map((note) => ({
            id: note.id,
            name: note.name,
            title: note.title,
            folder: note.folder || '',
            absolute_path: to_absolute(vault_root, note.id),
            updated: note.updated ? new Date(note.updated).toISOString() : null,
            size: typeof note.size === 'number' ? note.size : null,
        }))
        .sort((left, right) => left.id.localeCompare(right.id, 'zh-CN'));

    return {
        schema_version: SCHEMA_VERSION,
        generator: 'HTMLNotes',
        generated_at: new Date().toISOString(),
        usage: '当需要修改 HTMLNotes 中的某个 HTML 文件时，在 notes 数组中按 name、id 或 title 查找，然后使用 absolute_path 定位文件。',
        usage_en: 'Look up notes by name, id, or title in notes[], then use absolute_path to locate and edit the HTML file.',
        note: '此文件由 HTMLNotes 自动生成，请勿手动编辑。',
        vault: {
            path: vault_root,
            name: path.basename(vault_root) || vault_root,
        },
        counts: {
            folders: folders.length,
            notes: notes.length,
            hidden: hidden.length,
        },
        folders: folders,
        notes: notes,
        hidden: hidden.slice().sort((left, right) => left.localeCompare(right, 'zh-CN')),
    };
}

async function write_index(index, target_path)
{
    await fs.mkdir(path.dirname(target_path), { recursive: true });
    await fs.writeFile(target_path, JSON.stringify(index, null, 2) + '\n', 'utf8');
}

module.exports = {
    SCHEMA_VERSION,
    build_index,
    write_index,
};
