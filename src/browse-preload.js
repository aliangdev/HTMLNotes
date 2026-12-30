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
    const clone = document.documentElement.cloneNode(true);
    clone.querySelectorAll('#hn-toc-style').forEach((node) =>
    {
        node.remove();
    });
    clone.classList.remove('hn-hide-toc');
    clone.classList.remove('hn-empty');
    ipcRenderer.send('hn-edit:serialized', {
        request_id: request_id,
        html: '<!DOCTYPE html>\n' + clone.outerHTML,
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
function decode_svg_data_url(src)
{
    const match = /^data:image\/svg\+xml;base64,([\s\S]+)$/i.exec(String(src || ''));
    if (!match)
    {
        return '';
    }
    try
    {
        const binary = atob(match[1]);
        const bytes = new Uint8Array(binary.length);
        for (let index = 0; index < binary.length; index += 1)
        {
            bytes[index] = binary.charCodeAt(index);
        }
        return new TextDecoder('utf-8').decode(bytes);
    }
    catch (err)
    {
        return '';
    }
}

function is_drawio_svg(svg)
{
    return svg.indexOf('mxfile') >= 0 && /\scontent="/.test(svg);
}

function drawio_payload(target)
{
    const holder = target && target.closest ? target.closest('[data-drawio-id]') : null;
    if (holder)
    {
        const image = holder.tagName === 'IMG' ? holder : holder.querySelector('img');
        return {
            id: holder.getAttribute('data-drawio-id') || '',
            name: holder.getAttribute('data-drawio-name') || (image ? image.getAttribute('alt') : '') || '',
            page: Number(holder.getAttribute('data-drawio-page')) || 1,
            dataUrl: image ? image.getAttribute('src') || '' : '',
            oldSrc: image ? image.getAttribute('src') || '' : '',
        };
    }

    const image = target && target.closest ? target.closest('img') : null;
    if (!image)
    {
        return null;
    }
    const src = image.getAttribute('src') || '';
    const svg = decode_svg_data_url(src);
    if (!is_drawio_svg(svg))
    {
        return null;
    }
    const id = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    const name = image.getAttribute('alt') || '图纸';
    image.setAttribute('data-drawio-id', id);
    image.setAttribute('data-drawio-name', name);
    image.setAttribute('title', '单击用 draw.io 编辑；Shift+单击在应用内编辑');
    image.style.cursor = 'pointer';
    return {
        id: id,
        name: name,
        page: 1,
        dataUrl: src,
        oldSrc: src,
    };
}

function drawio_persist()
{
    return editing ? 'view' : 'browse';
}

document.addEventListener('click', (event) =>
{
    const payload = drawio_payload(event.target);
    if (!payload || !payload.id)
    {
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey)
    {
        ipcRenderer.send('hn-edit:drawio-panel', Object.assign({}, payload, { persist: drawio_persist() }));
        return;
    }
    ipcRenderer.send('hn-edit:drawio-open', Object.assign({}, payload, { persist: drawio_persist() }));
}, true);

const drawio_seen = new WeakSet();

document.addEventListener('mouseover', (event) =>
{
    const image = event.target && event.target.closest ? event.target.closest('img') : null;
    if (!image || drawio_seen.has(image))
    {
        return;
    }
    drawio_seen.add(image);
    const holder = image.closest('[data-drawio-id]');
    if (holder)
    {
        image.style.cursor = 'pointer';
        return;
    }
    const svg = decode_svg_data_url(image.getAttribute('src') || '');
    if (is_drawio_svg(svg))
    {
        image.style.cursor = 'pointer';
        if (!image.title)
        {
            image.title = '单击用 draw.io 编辑；Shift+单击在应用内编辑';
        }
    }
}, true);

function apply_drawio_update(payload)
{
    if (!payload || !payload.id || !payload.dataUrl)
    {
        return;
    }
    const holder = document.querySelector('[data-drawio-id="' + String(payload.id).replace(/"/g, '') + '"]');
    const image = holder ? (holder.tagName === 'IMG' ? holder : holder.querySelector('img')) : null;
    if (!image)
    {
        return;
    }
    image.setAttribute('src', payload.dataUrl);
    send_input();
}

ipcRenderer.on('drawio:updated', (event, payload) =>
{
    apply_drawio_update(payload);
});

ipcRenderer.on('hn-edit:apply-drawio', (event, payload) =>
{
    apply_drawio_update(payload);
});

const TOC_SELECTOR = 'nav.toc, .toc, #toc, aside.toc, .table-of-contents, nav[aria-label*="目录"]';

function find_toc()
{
    try
    {
        return document.querySelector(TOC_SELECTOR);
    }
    catch (err)
    {
        return null;
    }
}

function ensure_toc_style()
{
    if (!document.head || document.getElementById('hn-toc-style'))
    {
        return;
    }
    const style = document.createElement('style');
    style.id = 'hn-toc-style';
    style.textContent = 'html.hn-hide-toc nav.toc, html.hn-hide-toc .toc, html.hn-hide-toc #toc, html.hn-hide-toc aside.toc, html.hn-hide-toc .table-of-contents { display: none !important; }';
    document.head.appendChild(style);
}

function send_toc_status()
{
    ipcRenderer.send('hn-toc:status', { found: !!find_toc(), hidden: document.documentElement.classList.contains('hn-hide-toc') });
}

function set_toc_hidden(hidden)
{
    ensure_toc_style();
    document.documentElement.classList.toggle('hn-hide-toc', !!hidden);
    send_toc_status();
}

ipcRenderer.on('hn-toc:set', (event, payload) =>
{
    set_toc_hidden(!!(payload && payload.hidden));
});

window.addEventListener('DOMContentLoaded', () =>
{
    ensure_toc_style();
    send_toc_status();
});

window.setTimeout(() =>
{
    ensure_toc_style();
    send_toc_status();
}, 0);