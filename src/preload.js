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
    open_external: (url) => ipcRenderer.invoke('app:open-external', url),
    confirm_close: () => ipcRenderer.send('app:confirm-close'),
    on_before_close: (handler) =>
    {
        ipcRenderer.on('app:before-close', () =>
        {
            handler();
        });
    },
});
