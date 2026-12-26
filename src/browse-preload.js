'use strict';

const { ipcRenderer } = require('electron');

let editing = false;
let selection_timer = 0;
let text_timer = 0;

function query_state(command)
{
    try
    {
        return document.queryCommandState(command) === true;
    }
    catch (err)
    {
        return false;
    }
}

function current_block()
{
    const selection = document.getSelection();
    if (!selection || selection.rangeCount === 0)
    {
        return '';
    }
    const node = selection.anchorNode;
    const element = node ? (node.nodeType === 1 ? node : node.parentElement) : null;
    if (!element)
    {
        return '';
    }
    const block = element.closest('h1, h2, h3, blockquote, pre, p');
    return block ? block.tagName.toLowerCase() : '';
}

function selection_payload()
{
    const selection = document.getSelection();
    return {
        bold: query_state('bold'),
        italic: query_state('italic'),
        underline: query_state('underline'),
        strikeThrough: query_state('strikeThrough'),
        insertUnorderedList: query_state('insertUnorderedList'),
        insertOrderedList: query_state('insertOrderedList'),
        collapsed: !selection || selection.rangeCount === 0 || selection.isCollapsed,
        block: current_block(),
    };
}

function text_count()
{
    const text = document.body ? document.body.innerText || '' : '';
    return text.replace(/\s+/g, '').length;
}

function ensure_selection()
{
    const selection = document.getSelection();
    if (!selection)
    {
        return;
    }
    if (selection.rangeCount > 0)
    {
        return;
    }
    if (!document.body)
    {
        return;
    }
    const range = document.createRange();
    range.selectNodeContents(document.body);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
}

function send_selection()
{
    if (!editing)
    {
        return;
    }
    ipcRenderer.send('hn-edit:selection', selection_payload());
}

function send_ready()
{
    ipcRenderer.send('hn-edit:ready', { count: text_count() });
    send_selection();
}

function send_input()
{
    if (!editing)
    {
        return;
    }
    clearTimeout(text_timer);
    text_timer = setTimeout(() =>
    {
        ipcRenderer.send('hn-edit:input', { count: text_count() });
        send_selection();
    }, 120);
}

function set_enabled(enabled)
{
    editing = !!enabled;
    try
    {
        document.designMode = editing ? 'on' : 'off';
    }
    catch (err)
    {
        /* 页面可能禁止切换编辑模式 */
    }
    if (!editing)
    {
        return;
    }
    send_ready();
}

ipcRenderer.on('hn-edit:set-enabled', (event, enabled) =>
{
    set_enabled(enabled);
});

ipcRenderer.on('hn-edit:command', (event, payload) =>
{
    if (!editing || !payload)
    {
        return;
    }
    const command = String(payload.command || '');
    if (!command)
    {
        return;
    }
    try
    {
        ensure_selection();
        if (command === 'formatBlock')
        {
            document.execCommand('formatBlock', false, payload.value || '<p>');
        }
        else
        {
            document.execCommand(command, false, payload.value === undefined ? null : payload.value);
        }
    }
    catch (err)
    {
        /* 命令不可用时忽略 */
    }
    send_input();
});

ipcRenderer.on('hn-edit:insert-image', (event, data_url) =>
{
    if (!editing || !data_url)
    {
        return;
    }
    try
    {
        ensure_selection();
        document.execCommand('insertHTML', false, `<figure><img src="${data_url}" style="max-width:100%"></figure><p><br></p>`);
    }
    catch (err)
    {
        /* 插入失败时忽略 */
    }
    send_input();
});

ipcRenderer.on('hn-edit:serialize', (event, request_id) =>
{
    ipcRenderer.send('hn-edit:serialized', {
        request_id: request_id,
        html: `<!DOCTYPE html>\n${document.documentElement.outerHTML}`,
        text: document.body ? document.body.innerText || '' : '',
    });
});

ipcRenderer.on('hn-edit:focus', () =>
{
    if (editing)
    {
        window.focus();
    }
});

document.addEventListener('input', () =>
{
    send_input();
}, true);

document.addEventListener('selectionchange', () =>
{
    if (!editing)
    {
        return;
    }
    clearTimeout(selection_timer);
    selection_timer = setTimeout(send_selection, 80);
}, true);

document.addEventListener('paste', (event) =>
{
    if (!editing || !event.clipboardData)
    {
        return;
    }
    const items = Array.from(event.clipboardData.items || []);
    const image_item = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
    if (!image_item)
    {
        return;
    }
    const file = image_item.getAsFile();
    if (!file)
    {
        return;
    }
    event.preventDefault();
    const reader = new FileReader();
    reader.onload = () =>
    {
        if (typeof reader.result === 'string')
        {
            document.execCommand('insertImage', false, reader.result);
            send_input();
        }
    };
    reader.readAsDataURL(file);
}, true);

document.addEventListener('drop', (event) =>
{
    if (!editing || !event.dataTransfer)
    {
        return;
    }
    const files = Array.from(event.dataTransfer.files || []).filter((file) => file.type && file.type.startsWith('image/'));
    if (files.length === 0)
    {
        return;
    }
    event.preventDefault();
    for (const file of files)
    {
        const reader = new FileReader();
        reader.onload = () =>
        {
            if (typeof reader.result === 'string')
            {
                document.execCommand('insertImage', false, reader.result);
                send_input();
            }
        };
        reader.readAsDataURL(file);
    }
}, true);
