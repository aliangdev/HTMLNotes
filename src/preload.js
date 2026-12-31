'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('htmlnotes', {
    get_vault: () => ipcRenderer.invoke('vault:get'),
    choose_vault: () => ipcRenderer.invoke('vault:choose'),
    create_folder: (payload) => ipcRenderer.invoke('vault:create-folder', payload),
    delete_folder: (folder_path) => ipcRenderer.invoke('vault:delete-folder', folder_path),
    hide_item: (payload) => ipcRenderer.invoke('vault:hide-item', payload),
    unhide_all: () => ipcRenderer.invoke('vault:unhide-all'),
    import_files: (payload) => ipcRenderer.invoke('vault:import-files', payload),
    import_folder: (payload) => ipcRenderer.invoke('vault:import-folder', payload),
    list_notes: () => ipcRenderer.invoke('notes:list'),
    read_note: (note_id) => ipcRenderer.invoke('notes:read', note_id),
    create_note: (payload) => ipcRenderer.invoke('notes:create', payload),
    save_note: (note) => ipcRenderer.invoke('notes:save', note),
    delete_note: (note_id) => ipcRenderer.invoke('notes:delete', note_id),
    reveal_note: (note_id) => ipcRenderer.invoke('notes:reveal', note_id),
    get_note_css: () => ipcRenderer.invoke('notes:note-css'),
    browse_open: (payload) => ipcRenderer.invoke('browse:open', payload),
    browse_show: (bounds) => ipcRenderer.invoke('browse:show', bounds),
    browse_hide: () => ipcRenderer.invoke('browse:hide'),
    browse_set_bounds: (bounds) => ipcRenderer.send('browse:set-bounds', bounds),
    browse_focus: () => ipcRenderer.invoke('browse:focus'),
    script_edit_enable: (payload) => ipcRenderer.invoke('script-edit:enable', payload),
    script_edit_disable: () => ipcRenderer.invoke('script-edit:disable'),
    script_edit_set_bounds: (bounds) => ipcRenderer.send('script-edit:set-bounds', bounds),
    script_edit_command: (command, value) => ipcRenderer.invoke('script-edit:command', command, value),
    script_edit_table: (payload) => ipcRenderer.invoke('script-edit:table', payload),
    script_edit_insert_image: (data_url) => ipcRenderer.invoke('script-edit:insert-image', data_url),
    script_edit_serialize: () => ipcRenderer.invoke('script-edit:serialize'),
    script_edit_focus: () => ipcRenderer.invoke('script-edit:focus'),
    on_script_ready: (handler) =>
    {
        ipcRenderer.on('script-edit:ready', (event, payload) =>
        {
            handler(payload);
        });
    },
    on_script_input: (handler) =>
    {
        ipcRenderer.on('script-edit:input', (event, payload) =>
        {
            handler(payload);
        });
    },
    on_script_selection: (handler) =>
    {
        ipcRenderer.on('script-edit:selection', (event, payload) =>
        {
            handler(payload);
        });
    },
    drawio_status: () => ipcRenderer.invoke('drawio:status'),
    drawio_choose: () => ipcRenderer.invoke('drawio:choose'),
    drawio_pick: () => ipcRenderer.invoke('drawio:pick'),
    drawio_generate: (payload) => ipcRenderer.invoke('drawio:generate', payload),
    drawio_extract: (payload) => ipcRenderer.invoke('drawio:extract', payload),
    drawio_open: (payload) => ipcRenderer.invoke('drawio:open', payload),
    drawio_apply: (payload) => ipcRenderer.invoke('drawio:apply', payload),
    drawio_export_source: (payload) => ipcRenderer.invoke('drawio:export-source', payload),
    script_edit_apply_drawio: (payload) => ipcRenderer.invoke('script-edit:apply-drawio', payload),
    on_drawio_updated: (handler) =>
    {
        ipcRenderer.on('drawio:updated', (event, payload) =>
        {
            handler(payload);
        });
    },
    on_drawio_error: (handler) =>
    {
        ipcRenderer.on('drawio:error', (event, payload) =>
        {
            handler(payload);
        });
    },
    toc_set: (payload) => ipcRenderer.invoke('toc:set', payload),
    on_toc_status: (handler) =>
    {
        ipcRenderer.on('toc:status', (event, payload) =>
        {
            handler(payload);
        });
    },
    on_script_drawio_panel: (handler) =>
    {
        ipcRenderer.on('script-edit:drawio-panel', (event, payload) =>
        {
            handler(payload);
        });
    },
    get_version: () => ipcRenderer.invoke('app:version'),
    open_external: (url) => ipcRenderer.invoke('app:open-external', url),
    confirm_close: () => ipcRenderer.send('app:confirm-close'),
    on_before_close: (handler) =>
    {
        ipcRenderer.on('app:before-close', () =>
        {
            handler();
        });
    },
    on_browse_navigate_note: (handler) =>
    {
        ipcRenderer.on('browse:navigate-note', (event, note_id) =>
        {
            handler(note_id);
        });
    },
    on_browse_load_error: (handler) =>
    {
        ipcRenderer.on('browse:load-error', (event, message) =>
        {
            handler(message);
        });
    },
    on_browse_shortcut: (handler) =>
    {
        ipcRenderer.on('browse:shortcut', (event, key) =>
        {
            handler(key);
        });
    },
});