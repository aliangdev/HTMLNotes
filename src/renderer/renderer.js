'use strict';

(function ()
{
    const api = window.htmlnotes;

    const DEFAULT_TITLE = '无标题';
    const AUTOSAVE_DELAY = 800;
    const PREVIEW_DELAY = 160;
    const BLOCK_SELECTOR = 'script, style, iframe, object, embed, link, meta, base, form, input, button, textarea, select, option, video, audio, source, track, canvas';
    const BLOCK_TAGS = ['h1', 'h2', 'h3', 'blockquote', 'pre', 'p'];
    const TRACKED_COMMANDS = ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'];
    const NOTE_ICON = '<svg class="tree-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path><path d="M14 3v5h5"></path></svg>';
    const FOLDER_ICON = '<svg class="tree-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path></svg>';
    const CHEVRON_ICON = '<svg class="tree-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg>';
    const MORE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.5"></circle><circle cx="12" cy="12" r="1.5"></circle><circle cx="18.5" cy="12" r="1.5"></circle></svg>';
    const EXTERNAL_BASE_ID = 'hn-external-base';
    const EXTERNAL_STYLE_ID = 'hn-external-style';
    const EXTERNAL_STYLE = [
        `<style id="${EXTERNAL_STYLE_ID}">`,
        'html.hn-empty body::before { content: "输入内容，或粘贴、拖入图片…"; display: block; padding: 12px 0; color: #b9b7b3; font: 16px/1.7 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; pointer-events: none; }',
        'img.hn-selected { outline: 2px solid #191919 !important; outline-offset: 2px !important; }',
        'img { -webkit-user-drag: none; }',
        '</style>',
    ].join('');

    const ui = {
        search_input: document.getElementById('search-input'),
        new_file_btn: document.getElementById('new-file-btn'),
        new_folder_btn: document.getElementById('new-folder-btn'),
        import_files_btn: document.getElementById('import-files-btn'),
        import_folder_btn: document.getElementById('import-folder-btn'),
        note_list: document.getElementById('note-list'),
        vault_btn: document.getElementById('vault-btn'),
        vault_path: document.getElementById('vault-path'),
        hidden_items_btn: document.getElementById('hidden-items-btn'),
        hidden_count: document.getElementById('hidden-count'),
        copyright_btn: document.getElementById('copyright-btn'),
        app_version: document.getElementById('app-version'),
        empty_state: document.getElementById('empty-state'),
        empty_new_btn: document.getElementById('empty-new-btn'),
        note_view: document.getElementById('note-view'),
        save_status: document.getElementById('save-status'),
        word_count: document.getElementById('word-count'),
        browse_title: document.getElementById('browse-title'),
        topbar_meta: document.querySelector('.topbar-meta'),
        browse_host: document.getElementById('browse-host'),
        scripted_host: document.getElementById('scripted-host'),
        script_edit_btn: document.getElementById('script-edit-btn'),
        sidebar_toggle_btn: document.getElementById('sidebar-toggle-btn'),
        sidebar_restore_btn: document.getElementById('sidebar-restore-btn'),
        toc_toggle_btn: document.getElementById('toc-toggle-btn'),
        mode_switch: document.getElementById('mode-switch'),
        reveal_btn: document.getElementById('reveal-btn'),
        delete_note_btn: document.getElementById('delete-note-btn'),
        editor_scroll: document.getElementById('editor-scroll'),
        editor_page: document.getElementById('editor-page'),
        title_input: document.getElementById('title-input'),
        toolbar: document.getElementById('toolbar'),
        block_select: document.getElementById('block-select'),
        link_btn: document.getElementById('link-btn'),
        image_btn: document.getElementById('image-btn'),
        drawio_btn: document.getElementById('drawio-btn'),
        table_select: document.getElementById('table-select'),
        note_body: document.getElementById('note-body'),
        external_frame: document.getElementById('external-frame'),
        source_view: document.getElementById('source-view'),
        source_textarea: document.getElementById('source-textarea'),
        source_hint: document.getElementById('source-hint'),
        preview_frame: document.getElementById('preview-frame'),
        image_input: document.getElementById('image-input'),
        image_toolbar: document.getElementById('image-toolbar'),
        drawio_panel: document.getElementById('drawio-panel'),
        drawio_panel_title: document.getElementById('drawio-panel-title'),
        drawio_panel_status: document.getElementById('drawio-panel-status'),
        drawio_panel_preview: document.getElementById('drawio-panel-preview'),
        drawio_panel_xml: document.getElementById('drawio-panel-xml'),
        drawio_panel_close: document.getElementById('drawio-panel-close'),
        drawio_open_btn: document.getElementById('drawio-open-btn'),
        drawio_apply_btn: document.getElementById('drawio-apply-btn'),
        drawio_export_btn: document.getElementById('drawio-export-btn'),
        context_menu: document.getElementById('context-menu'),
        context_hide: document.getElementById('context-hide'),
        context_delete: document.getElementById('context-delete'),
        context_delete_label: document.getElementById('context-delete-label'),
        modal_overlay: document.getElementById('modal-overlay'),
        modal_title: document.getElementById('modal-title'),
        modal_desc: document.getElementById('modal-desc'),
        modal_field: document.getElementById('modal-field'),
        modal_input: document.getElementById('modal-input'),
        modal_contact: document.getElementById('modal-contact'),
        modal_cancel: document.getElementById('modal-cancel'),
        modal_confirm: document.getElementById('modal-confirm'),
        toast_stack: document.getElementById('toast-stack'),
    };

    const state = {
        library: { folders: [], notes: [] },
        notes: [],
        current: null,
        item_elements: new Map(),
        folder_elements: new Map(),
        expanded_folders: new Set(),
        expanded_initialized: false,
        selected_folder: '',
        kind: 'app',
        mode: 'edit',
        mode_by_kind: { app: 'edit', html: 'browse' },
        script_edit: read_script_edit_preference(),
        script_bounds_frame: 0,
        script_count: null,
        script_selection: null,
        drawio_panel: null,
        drawio_pending: false,
        drawio_open_guard: null,
        sidebar_hidden: read_sidebar_hidden(),
        toc_available: false,
        toc_hidden: read_toc_hidden(),
        browse_bounds_frame: 0,
        vault_path: '',
        app_version: '',
        search: '',
        dirty: false,
        save_timer: 0,
        preview_timer: 0,
        pending_save: Promise.resolve(),
        selected_image: null,
        last_range: null,
        external_range: null,
        external_ready: false,
        chart_hint_shown: false,
        markdown_busy: false,
        external_token: 0,
        select_token: 0,
        busy: false,
        deleting: false,
        menu_target: null,
        hidden_count: 0,
        note_css: '',
        modal_resolver: null,
        command_buttons: new Map(),
        mode_buttons: [],
    };

    init();

    async function init()
    {
        state.mode_buttons = Array.from(ui.mode_switch.querySelectorAll('.mode-btn'));
        for (const button of ui.toolbar.querySelectorAll('button[data-command]'))
        {
            state.command_buttons.set(button.dataset.command, button);
        }

        bind_events();
        bind_browse_events();
        await load_app_version();

        try
        {
            state.note_css = await api.get_note_css();
            const vault = await api.get_vault();
            set_vault(vault.path);
            apply_library(await api.list_notes());
            render_note_list();

            const last_id = read_last_note_id(vault.path);
            const target = state.notes.find((note) => note.id === last_id) || state.notes[0] || null;
            if (target)
            {
                await select_note(target.id);
            }
            else
            {
                show_empty_state();
            }
        }
        catch (err)
        {
            show_toast('初始化失败：' + error_message(err));
            show_empty_state();
        }
        finally
        {
            document.documentElement.dataset.ready = '1';
        }

        api.on_before_close(async () =>
        {
            try
            {
                await flush_save();
            }
            catch (err)
            {
                /* 保存失败时仍允许窗口关闭 */
            }
            api.confirm_close();
        });
    }

    function bind_events()
    {
        ui.new_file_btn.addEventListener('click', () => prompt_new_file());
        ui.new_folder_btn.addEventListener('click', () => prompt_new_folder());
        ui.import_files_btn.addEventListener('click', import_files);
        ui.import_folder_btn.addEventListener('click', import_folder);
        ui.empty_new_btn.addEventListener('click', () => prompt_new_file());
        ui.note_list.addEventListener('contextmenu', handle_tree_contextmenu);
        ui.note_list.addEventListener('scroll', hide_row_menu, { passive: true });
        ui.context_hide.addEventListener('click', hide_menu_target);
        ui.context_delete.addEventListener('click', delete_menu_target);
        ui.hidden_items_btn.addEventListener('click', restore_hidden_items);
        ui.copyright_btn.addEventListener('click', show_about_dialog);
        ui.vault_btn.addEventListener('click', switch_vault);
        ui.reveal_btn.addEventListener('click', reveal_current_note);
        ui.delete_note_btn.addEventListener('click', delete_current_note);

        ui.search_input.addEventListener('input', () =>
        {
            state.search = ui.search_input.value;
            render_note_list();
        });

        ui.search_input.addEventListener('keydown', (event) =>
        {
            if (event.key === 'Escape')
            {
                ui.search_input.value = '';
                state.search = '';
                render_note_list();
                ui.search_input.blur();
            }
            else if (event.key === 'Enter')
            {
                const first = ui.note_list.querySelector('.note-item');
                if (first)
                {
                    first.click();
                }
            }
        });

        ui.title_input.addEventListener('input', () =>
        {
            if (!state.current)
            {
                return;
            }
            const clean_value = ui.title_input.value.replace(/[\r\n]+/g, ' ');
            if (clean_value !== ui.title_input.value)
            {
                ui.title_input.value = clean_value;
            }
            resize_title();
            const title = normalized_title();
            state.current.title = title;
            update_item_title(state.current.id, title);
            document.title = `${title} — HTMLNotes`;
            schedule_save();
        });

        ui.title_input.addEventListener('keydown', (event) =>
        {
            if (event.key === 'Enter')
            {
                event.preventDefault();
                focus_current_editor();
            }
        });

        ui.title_input.addEventListener('paste', (event) =>
        {
            event.preventDefault();
            const text = (event.clipboardData ? event.clipboardData.getData('text/plain') : '').replace(/[\r\n]+/g, ' ');
            const start = ui.title_input.selectionStart;
            const end = ui.title_input.selectionEnd;
            ui.title_input.setRangeText(text, start, end, 'end');
            ui.title_input.dispatchEvent(new Event('input', { bubbles: true }));
        });

        ui.title_input.addEventListener('blur', () =>
        {
            if (state.dirty)
            {
                save_now().catch(() => {});
            }
        });

        ui.note_body.addEventListener('input', handle_body_input);
        ui.note_body.addEventListener('blur', () =>
        {
            if (state.dirty)
            {
                save_now().catch(() => {});
            }
        });

        ui.note_body.addEventListener('paste', handle_paste);
        ui.note_body.addEventListener('dragover', (event) =>
        {
            event.preventDefault();
        });
        ui.note_body.addEventListener('drop', handle_drop);
        ui.note_body.addEventListener('click', handle_editor_click);
        ui.note_body.addEventListener('keydown', handle_editor_keydown);

        ui.toolbar.addEventListener('mousedown', (event) =>
        {
            if (event.target.closest('button'))
            {
                event.preventDefault();
            }
        });

        ui.toolbar.addEventListener('click', (event) =>
        {
            const button = event.target.closest('button[data-command]');
            if (!button)
            {
                return;
            }
            apply_command(button.dataset.command);
        });

        ui.block_select.addEventListener('change', () =>
        {
            apply_command('formatBlock', ui.block_select.value);
        });

        ui.link_btn.addEventListener('click', add_link);
        ui.image_btn.addEventListener('click', () => ui.image_input.click());
        ui.image_input.addEventListener('change', async () =>
        {
            const files = Array.from(ui.image_input.files || []);
            for (const file of files)
            {
                await insert_image_file(file);
            }
            ui.image_input.value = '';
        });

        for (const button of state.mode_buttons)
        {
            button.addEventListener('click', () =>
            {
                set_mode(button.dataset.mode).catch((err) =>
                {
                    show_toast('切换模式失败：' + error_message(err));
                });
            });
        }

        ui.script_edit_btn.addEventListener('click', () =>
        {
            toggle_script_edit().catch((err) =>
            {
                show_toast('切换脚本渲染失败：' + error_message(err));
            });
        });

        ui.drawio_btn.addEventListener('click', () =>
        {
            insert_drawio().catch((err) =>
            {
                show_toast('插入图纸失败：' + error_message(err));
            });
        });

        ui.table_select.addEventListener('change', () =>
        {
            const action = ui.table_select.value;
            ui.table_select.value = '';
            handle_table_action(action);
        });

        ui.sidebar_toggle_btn.addEventListener('click', toggle_sidebar);
        ui.sidebar_restore_btn.addEventListener('click', toggle_sidebar);
        ui.toc_toggle_btn.addEventListener('click', toggle_toc);
        apply_sidebar_state();

        ui.drawio_panel_close.addEventListener('click', () =>
        {
            close_drawio_panel();
        });
        ui.drawio_panel.addEventListener('click', (event) =>
        {
            if (event.target === ui.drawio_panel)
            {
                close_drawio_panel();
            }
        });
        ui.drawio_open_btn.addEventListener('click', () =>
        {
            open_drawio_from_panel().catch(() => {});
        });
        ui.drawio_apply_btn.addEventListener('click', () =>
        {
            apply_drawio_panel().catch(() => {});
        });
        ui.drawio_export_btn.addEventListener('click', () =>
        {
            export_drawio_source().catch(() => {});
        });
        ui.note_body.addEventListener('click', (event) =>
        {
            handle_drawio_click(event, 'view');
        }, true);

        ui.source_textarea.addEventListener('input', () =>
        {
            schedule_save();
            clearTimeout(state.preview_timer);
            state.preview_timer = window.setTimeout(() =>
            {
                update_preview();
                update_word_count();
            }, PREVIEW_DELAY);
        });

        ui.image_toolbar.addEventListener('mousedown', (event) =>
        {
            if (event.target.closest('button'))
            {
                event.preventDefault();
            }
        });

        ui.image_toolbar.addEventListener('click', (event) =>
        {
            const button = event.target.closest('button[data-image-action]');
            if (!button)
            {
                return;
            }
            handle_image_action(button.getAttribute('data-image-action'));
        });

        ui.editor_scroll.addEventListener('scroll', () =>
        {
            if (state.selected_image)
            {
                ui.image_toolbar.hidden = true;
            }
        }, { passive: true });

        ui.modal_cancel.addEventListener('click', () => finish_modal(false));
        ui.modal_confirm.addEventListener('click', () => finish_modal(true));
        ui.modal_contact.addEventListener('click', () =>
        {
            const email = ui.modal_contact.dataset.email;
            if (email)
            {
                api.open_external(`mailto:${email}`).catch(() => {});
            }
        });
        ui.modal_overlay.addEventListener('click', (event) =>
        {
            if (event.target === ui.modal_overlay)
            {
                finish_modal(false);
            }
        });

        document.addEventListener('selectionchange', handle_selection_change);
        document.addEventListener('keydown', handle_document_keydown);
        document.addEventListener('click', (event) =>
        {
            hide_row_menu();
            if (event.target.closest('#image-toolbar') || event.target.closest('#note-body img'))
            {
                return;
            }
            clear_image_selection();
        });

        window.addEventListener('resize', () =>
        {
            resize_title();
            schedule_browse_bounds();
            schedule_scripted_bounds();
            hide_row_menu();
            ui.image_toolbar.hidden = true;
        });
    }

    function bind_browse_events()
    {
        if (window.ResizeObserver && ui.browse_host)
        {
            new ResizeObserver(() =>
            {
                schedule_browse_bounds();
            }).observe(ui.browse_host);
        }

        if (window.ResizeObserver && ui.scripted_host)
        {
            new ResizeObserver(() =>
            {
                schedule_scripted_bounds();
            }).observe(ui.scripted_host);
        }

        if (typeof api.on_browse_navigate_note === 'function')
        {
            api.on_browse_navigate_note((note_id) =>
            {
                if (note_id && state.notes.some((note) => note.id === note_id))
                {
                    select_note(note_id, { force: true }).catch(() => {});
                }
            });
        }

        if (typeof api.on_browse_load_error === 'function')
        {
            api.on_browse_load_error((message) =>
            {
                show_toast('页面加载失败：' + message);
            });
        }

        if (typeof api.on_browse_shortcut === 'function')
        {
            api.on_browse_shortcut((key) =>
            {
                if (key === 'f')
                {
                    ui.search_input.focus();
                    ui.search_input.select();
                }
                else if (key === 'n')
                {
                    prompt_new_file();
                }
                else if (key === 's' && is_script_edit_active())
                {
                    save_now({ force: true }).catch(() => {});
                }
            });
        }

        if (typeof api.on_script_ready === 'function')
        {
            api.on_script_ready((payload) =>
            {
                if (!is_script_edit_active())
                {
                    return;
                }
                state.script_count = payload && typeof payload.count === 'number' ? payload.count : null;
                update_word_count();
            });
        }

        if (typeof api.on_script_input === 'function')
        {
            api.on_script_input((payload) =>
            {
                if (!is_script_edit_active())
                {
                    return;
                }
                state.script_count = payload && typeof payload.count === 'number' ? payload.count : null;
                state.dirty = true;
                set_save_status('未保存', 'dirty');
                update_word_count();
                schedule_save();
            });
        }

        if (typeof api.on_script_selection === 'function')
        {
            api.on_script_selection((payload) =>
            {
                if (!is_script_edit_active())
                {
                    return;
                }
                state.script_selection = payload || null;
                apply_script_toolbar_state(state.script_selection);
            });
        }

        if (typeof api.on_drawio_updated === 'function')
        {
            api.on_drawio_updated(handle_drawio_updated);
        }

        if (typeof api.on_drawio_error === 'function')
        {
            api.on_drawio_error((payload) =>
            {
                show_toast(payload && payload.message ? payload.message : '图纸操作失败');
            });
        }

        if (typeof api.on_toc_status === 'function')
        {
            api.on_toc_status((payload) =>
            {
                if (!state.current || state.current.kind !== 'html')
                {
                    return;
                }
                if (state.mode !== 'browse' && !is_script_edit_active())
                {
                    return;
                }
                state.toc_available = !!(payload && payload.found);
                if (state.toc_available && state.toc_hidden)
                {
                    api.toc_set({ hidden: true }).catch(() => {});
                }
                update_toc_button();
            });
        }

        if (typeof api.on_script_drawio_panel === 'function')
        {
            api.on_script_drawio_panel((payload) =>
            {
                open_drawio_panel(Object.assign({}, payload, { persist: 'view' })).catch(() =>
                {
                    show_toast('打开图纸面板失败');
                });
            });
        }
    }

    function set_vault(vault_path)
    {
        state.vault_path = vault_path;
        ui.vault_path.textContent = vault_path;
        ui.vault_path.title = vault_path;
        ui.vault_btn.title = '切换笔记库\n' + vault_path;
    }

    function read_last_note_id(vault_path)
    {
        try
        {
            return window.localStorage.getItem('htmlnotes:last:' + vault_path) || '';
        }
        catch (err)
        {
            return '';
        }
    }

    function set_last_note_id(note_id)
    {
        try
        {
            window.localStorage.setItem('htmlnotes:last:' + state.vault_path, note_id);
        }
        catch (err)
        {
            /* localStorage 不可用时忽略 */
        }
    }

    function parent_of(rel)
    {
        const index = rel.lastIndexOf('/');
        return index === -1 ? '' : rel.slice(0, index);
    }

    function folder_label(rel)
    {
        return rel ? rel.split('/').join(' / ') : '根目录';
    }

    function expanded_storage_key()
    {
        return 'htmlnotes:expanded:' + state.vault_path;
    }

    function save_expanded_folders()
    {
        try
        {
            window.localStorage.setItem(expanded_storage_key(), JSON.stringify(Array.from(state.expanded_folders)));
        }
        catch (err)
        {
            /* localStorage 不可用时忽略 */
        }
    }

    function initialize_expanded_folders()
    {
        state.expanded_initialized = true;
        let saved = null;
        try
        {
            saved = JSON.parse(window.localStorage.getItem(expanded_storage_key()) || 'null');
        }
        catch (err)
        {
            saved = null;
        }
        if (Array.isArray(saved))
        {
            state.expanded_folders = new Set(saved.filter((item) => typeof item === 'string'));
        }
        else
        {
            state.expanded_folders = new Set(state.library.folders.map((folder) => folder.path));
        }
        prune_expanded_folders();
    }

    function prune_expanded_folders()
    {
        const existing = new Set(state.library.folders.map((folder) => folder.path));
        for (const folder_path of Array.from(state.expanded_folders))
        {
            if (!existing.has(folder_path))
            {
                state.expanded_folders.delete(folder_path);
            }
        }
    }

    function expand_folder_path(rel)
    {
        if (!rel)
        {
            return;
        }
        const parts = rel.split('/');
        let current = '';
        for (const part of parts)
        {
            current = current ? `${current}/${part}` : part;
            if (state.library.folders.some((folder) => folder.path === current))
            {
                state.expanded_folders.add(current);
            }
        }
        save_expanded_folders();
    }

    function apply_library(library)
    {
        state.library = library && Array.isArray(library.folders) && Array.isArray(library.notes)
            ? library
            : { folders: [], notes: [] };
        state.notes = state.library.notes;
        state.hidden_count = Number(state.library.hidden_count) || 0;
        ui.hidden_items_btn.hidden = state.hidden_count === 0;
        ui.hidden_count.textContent = String(state.hidden_count);
        if (!state.expanded_initialized)
        {
            initialize_expanded_folders();
        }
        else
        {
            prune_expanded_folders();
        }
        if (state.selected_folder && !state.library.folders.some((folder) => folder.path === state.selected_folder))
        {
            state.selected_folder = '';
        }
    }

    async function refresh_library()
    {
        apply_library(await api.list_notes());
        render_note_list();
    }

    function clear_search()
    {
        if (state.search)
        {
            state.search = '';
            ui.search_input.value = '';
        }
    }

    function render_note_list()
    {
        hide_row_menu();
        const scroll_top = ui.note_list.scrollTop;
        state.item_elements.clear();
        state.folder_elements.clear();
        ui.note_list.textContent = '';

        const query = state.search.trim().toLowerCase();
        if (query)
        {
            const filtered = state.notes.filter((note) =>
            {
                return (note.title || DEFAULT_TITLE).toLowerCase().includes(query);
            });
            if (filtered.length === 0)
            {
                append_list_hint('没有匹配的笔记');
            }
            else
            {
                const fragment = document.createDocumentFragment();
                for (const note of filtered)
                {
                    append_note_row(fragment, note, 0, true);
                }
                ui.note_list.appendChild(fragment);
            }
            ui.note_list.scrollTop = scroll_top;
            return;
        }

        if (state.notes.length === 0 && state.library.folders.length === 0)
        {
            append_list_hint('还没有笔记，点击上方「新建文件」开始');
            ui.note_list.scrollTop = scroll_top;
            return;
        }

        const root = build_library_tree();
        const fragment = document.createDocumentFragment();
        append_tree_nodes(fragment, root, 0);
        ui.note_list.appendChild(fragment);
        ui.note_list.scrollTop = scroll_top;
    }

    function append_list_hint(text)
    {
        const hint = document.createElement('div');
        hint.className = 'list-hint';
        hint.textContent = text;
        ui.note_list.appendChild(hint);
    }

    function build_library_tree()
    {
        const node_map = new Map();
        const root = { folders: [], notes: [] };
        for (const folder of state.library.folders)
        {
            node_map.set(folder.path, {
                path: folder.path,
                name: folder.name,
                folders: [],
                notes: [],
            });
        }
        for (const folder of state.library.folders)
        {
            const node = node_map.get(folder.path);
            const parent = parent_of(folder.path);
            if (parent && node_map.has(parent))
            {
                node_map.get(parent).folders.push(node);
            }
            else
            {
                root.folders.push(node);
            }
        }
        for (const note of state.notes)
        {
            const folder = note.folder || parent_of(note.id);
            if (folder && node_map.has(folder))
            {
                node_map.get(folder).notes.push(note);
            }
            else
            {
                root.notes.push(note);
            }
        }
        sort_tree_node(root);
        return root;
    }

    function sort_tree_node(node)
    {
        node.folders.sort((left, right) => left.name.localeCompare(right.name, 'zh-CN'));
        node.notes.sort((left, right) => right.updated - left.updated);
        for (const folder of node.folders)
        {
            sort_tree_node(folder);
        }
    }

    function append_tree_nodes(container, node, depth)
    {
        for (const folder of node.folders)
        {
            append_folder_row(container, folder, depth);
            if (!state.expanded_folders.has(folder.path))
            {
                continue;
            }
            if (folder.folders.length === 0 && folder.notes.length === 0)
            {
                const hint = document.createElement('div');
                hint.className = 'tree-empty';
                hint.style.paddingLeft = `${26 + depth * 14}px`;
                hint.textContent = '空文件夹';
                container.appendChild(hint);
                continue;
            }
            append_tree_nodes(container, folder, depth + 1);
        }
        for (const note of node.notes)
        {
            append_note_row(container, note, depth, false);
        }
    }

    function append_folder_row(container, folder, depth)
    {
        const expanded = state.expanded_folders.has(folder.path);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'note-item folder-item';
        if (expanded)
        {
            button.classList.add('is-expanded');
        }
        if (state.selected_folder === folder.path)
        {
            button.classList.add('is-selected');
        }
        button.style.paddingLeft = `${6 + depth * 14}px`;
        button.title = folder.path;
        button.dataset.folderPath = folder.path;
        button.dataset.name = folder.name;
        button.innerHTML = CHEVRON_ICON + FOLDER_ICON;
        const label = document.createElement('span');
        label.className = 'note-item-title';
        label.textContent = folder.name;
        button.appendChild(label);
        append_more_button(button, 'folder', folder);
        button.addEventListener('click', () =>
        {
            toggle_folder(folder.path);
        });
        state.folder_elements.set(folder.path, button);
        container.appendChild(button);
    }

    function append_note_row(container, note, depth, show_path)
    {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'note-item';
        if (state.current && state.current.id === note.id)
        {
            button.classList.add('is-active');
        }
        button.dataset.id = note.id;
        button.title = note.title || DEFAULT_TITLE;
        button.style.paddingLeft = `${6 + depth * 14}px`;
        button.innerHTML = '<span class="tree-spacer"></span>' + NOTE_ICON;
        const title_span = document.createElement('span');
        title_span.className = 'note-item-title';
        title_span.textContent = note.title || DEFAULT_TITLE;
        button.appendChild(title_span);
        if (show_path)
        {
            const path_span = document.createElement('span');
            path_span.className = 'note-item-path';
            path_span.textContent = folder_label(note.folder || parent_of(note.id));
            button.appendChild(path_span);
        }
        append_more_button(button, 'note', note);
        button.addEventListener('click', () =>
        {
            select_note(note.id);
        });
        state.item_elements.set(note.id, button);
        container.appendChild(button);
    }

    function toggle_folder(folder_path)
    {
        state.selected_folder = folder_path;
        if (state.expanded_folders.has(folder_path))
        {
            state.expanded_folders.delete(folder_path);
        }
        else
        {
            state.expanded_folders.add(folder_path);
        }
        save_expanded_folders();
        render_note_list();
    }

    function append_more_button(row, type, item)
    {
        const more = document.createElement('span');
        more.className = 'row-more';
        more.setAttribute('role', 'button');
        more.setAttribute('tabindex', '0');
        more.title = '更多操作';
        more.innerHTML = MORE_ICON;
        more.addEventListener('click', (event) =>
        {
            event.stopPropagation();
            show_row_menu(event, type, item);
        });
        more.addEventListener('keydown', (event) =>
        {
            if (event.key === 'Enter' || event.key === ' ')
            {
                event.preventDefault();
                event.stopPropagation();
                show_row_menu(event, type, item);
            }
        });
        row.appendChild(more);
    }

    function handle_tree_contextmenu(event)
    {
        const row = event.target.closest('.note-item');
        if (!row)
        {
            return;
        }
        event.preventDefault();
        if (row.classList.contains('folder-item'))
        {
            const folder_path = row.dataset.folderPath;
            if (!folder_path)
            {
                return;
            }
            show_row_menu(event, 'folder', {
                path: folder_path,
                name: row.dataset.name || folder_path.split('/').pop(),
            });
            return;
        }

        const note = state.notes.find((item) => item.id === row.dataset.id);
        if (note)
        {
            show_row_menu(event, 'note', note);
        }
    }

    function show_row_menu(event, type, item)
    {
        state.menu_target = { type: type, item: item };
        ui.context_delete_label.textContent = type === 'folder' ? '删除文件夹' : '删除文件';
        ui.context_menu.hidden = false;

        const menu_rect = ui.context_menu.getBoundingClientRect();
        const current = event ? event.currentTarget : null;
        let left = 0;
        let top = 0;
        if (current && current.classList && current.classList.contains('row-more'))
        {
            const rect = current.getBoundingClientRect();
            left = rect.right - menu_rect.width;
            top = rect.bottom + 4;
        }
        else
        {
            left = event && typeof event.clientX === 'number' ? event.clientX : 0;
            top = event && typeof event.clientY === 'number' ? event.clientY : 0;
        }
        const list_rect = ui.note_list.getBoundingClientRect();
        const max_left = Math.max(8, list_rect.right - menu_rect.width - 6);
        left = Math.max(8, Math.min(left, max_left));
        top = Math.max(8, Math.min(top, window.innerHeight - menu_rect.height - 8));
        ui.context_menu.style.left = `${Math.round(left)}px`;
        ui.context_menu.style.top = `${Math.round(top)}px`;
        ui.context_hide.focus();
    }

    function hide_row_menu()
    {
        ui.context_menu.hidden = true;
        state.menu_target = null;
    }

    async function delete_menu_target()
    {
        const target = state.menu_target;
        hide_row_menu();
        if (!target)
        {
            return;
        }
        if (target.type === 'folder')
        {
            await delete_folder_target(target.item);
        }
        else
        {
            await delete_note_target(target.item);
        }
    }

    async function hide_menu_target()
    {
        const target = state.menu_target;
        hide_row_menu();
        if (!target)
        {
            return;
        }

        const item_path = target.type === 'folder' ? target.item.path : target.item.id;
        const current_id = state.current ? state.current.id : '';
        const affected = !!current_id && (current_id === item_path || current_id.startsWith(item_path + '/'));
        const old_index = affected ? state.notes.findIndex((note) => note.id === current_id) : -1;

        if (affected)
        {
            clearTimeout(state.save_timer);
            try
            {
                await flush_save();
            }
            catch (err)
            {
                /* 保存失败也继续从列表移除 */
            }
            state.dirty = false;
        }

        try
        {
            await api.hide_item({ path: item_path, type: target.type });
        }
        catch (err)
        {
            show_toast('从列表移除失败：' + error_message(err));
            return;
        }

        if (affected)
        {
            show_empty_state();
        }
        if (state.selected_folder === item_path || state.selected_folder.startsWith(item_path + '/'))
        {
            state.selected_folder = parent_of(item_path);
        }

        await refresh_library();

        if (affected)
        {
            const next = state.notes[Math.min(Math.max(old_index, 0), state.notes.length - 1)] || null;
            if (next)
            {
                await select_note(next.id);
            }
        }
        show_toast('已从列表中移除，可在左下角恢复');
    }

    async function restore_hidden_items()
    {
        if (!state.hidden_count)
        {
            return;
        }

        const result = await open_modal({
            title: '恢复已移除的项目？',
            description: `有 ${state.hidden_count} 个项目已从软件列表中移除。恢复后它们会重新显示，不会修改磁盘上的任何文件。`,
            confirm_text: '恢复全部',
        });
        if (!result.confirmed)
        {
            return;
        }

        try
        {
            await api.unhide_all();
        }
        catch (err)
        {
            show_toast('恢复失败：' + error_message(err));
            return;
        }

        await refresh_library();
        show_toast('已恢复已移除的项目');
    }

    async function load_app_version()
    {
        try
        {
            state.app_version = await api.get_version();
        }
        catch (err)
        {
            state.app_version = '';
        }
        ui.app_version.textContent = state.app_version ? '版本 V' + state.app_version : '';
    }

    async function show_about_dialog()
    {
        await open_modal({
            title: '关于 HTMLNotes',
            description: [
                '软件版本：V' + (state.app_version || '未知'),
                '版权 © 2026 aliangdev（微信公众号「启源领视」）',
                '联系方式：aliangdev@163.com',
                '',
                '本软件以 MIT License 开源。你可以在遵守 MIT 许可证的前提下使用、复制、修改、合并、发布、分发、再许可和/或销售本软件的副本。',
                '',
                '第三方组件：Electron（MIT）、Chromium（BSD 3-Clause 及第三方声明）、Node.js（MIT）。',
            ].join('\n'),
            confirm_text: '知道了',
            contact_email: 'aliangdev@163.com',
            hide_cancel: true,
        });
    }

    async function delete_note_target(note)
    {
        if (!note)
        {
            return;
        }
        if (state.current && state.current.id === note.id)
        {
            await delete_current_note();
            return;
        }

        const result = await open_modal({
            title: '删除这个文件？',
            description: `「${note.title || DEFAULT_TITLE}」会被移到系统回收站（部分磁盘可能直接删除），此操作无法在应用内撤销。`,
            confirm_text: '删除',
            danger: true,
        });
        if (!result.confirmed)
        {
            return;
        }

        try
        {
            await api.delete_note(note.id);
        }
        catch (err)
        {
            show_toast('删除失败：' + error_message(err));
            return;
        }

        await refresh_library();
        show_toast('文件已删除');
    }

    async function delete_folder_target(folder)
    {
        if (!folder || !folder.path)
        {
            return;
        }

        const folder_name = folder.name || folder.path.split('/').pop();
        const result = await open_modal({
            title: '删除这个文件夹？',
            description: `「${folder_name}」及其中所有文件都会被移到系统回收站，此操作无法在应用内撤销。`,
            confirm_text: '删除',
            danger: true,
        });
        if (!result.confirmed)
        {
            return;
        }

        const current_id = state.current ? state.current.id : '';
        const affected = !!current_id && (current_id === folder.path || current_id.startsWith(folder.path + '/'));
        const old_index = affected ? state.notes.findIndex((note) => note.id === current_id) : -1;

        if (affected)
        {
            clearTimeout(state.save_timer);
            try
            {
                await flush_save();
            }
            catch (err)
            {
                /* 保存失败也继续删除 */
            }
            state.deleting = true;
            state.dirty = false;
        }

        try
        {
            await api.delete_folder(folder.path);
        }
        catch (err)
        {
            state.deleting = false;
            show_toast('删除文件夹失败：' + error_message(err));
            return;
        }
        state.deleting = false;

        if (affected)
        {
            show_empty_state();
        }
        if (state.selected_folder === folder.path || state.selected_folder.startsWith(folder.path + '/'))
        {
            state.selected_folder = parent_of(folder.path);
        }

        await refresh_library();

        if (affected)
        {
            const next = state.notes[Math.min(Math.max(old_index, 0), state.notes.length - 1)] || null;
            if (next)
            {
                await select_note(next.id);
            }
        }
        show_toast('文件夹已删除');
    }

    function update_active_item()
    {
        for (const [note_id, button] of state.item_elements)
        {
            button.classList.toggle('is-active', !!state.current && state.current.id === note_id);
        }
        for (const [folder_path, button] of state.folder_elements)
        {
            button.classList.toggle('is-selected', folder_path === state.selected_folder);
        }
    }

    function update_item_title(note_id, title)
    {
        const button = state.item_elements.get(note_id);
        if (!button)
        {
            return;
        }
        button.title = title;
        const span = button.querySelector('.note-item-title');
        if (span)
        {
            span.textContent = title;
        }
    }

    function sort_notes()
    {
        state.notes.sort((left, right) => right.updated - left.updated);
    }

    async function select_note(note_id, options)
    {
        const opts = options || {};
        hide_row_menu();
        if (!opts.force && state.current && state.current.id === note_id)
        {
            return;
        }

        try
        {
            await flush_save();
        }
        catch (err)
        {
            return;
        }

        if (is_script_edit_active())
        {
            api.script_edit_disable().catch(() => {});
        }
        hide_browse_view();
        const token = ++state.select_token;
        let note = null;
        try
        {
            note = await api.read_note(note_id);
        }
        catch (err)
        {
            show_toast('打开笔记失败：' + error_message(err));
            return;
        }
        if (token !== state.select_token)
        {
            return;
        }

        const kind = note.kind || 'app';
        state.current = note;
        state.kind = kind;
        state.mode = state.mode_by_kind[kind] || (kind === 'html' ? 'browse' : 'edit');
        state.dirty = false;
        clearTimeout(state.save_timer);
        clear_image_selection();
        clear_toolbar_state();
        state.last_range = null;
        state.external_range = null;
        state.external_ready = false;
        state.chart_hint_shown = false;

        ui.empty_state.hidden = true;
        ui.note_view.hidden = false;
        ui.editor_scroll.scrollTop = 0;
        ui.title_input.value = note.title === DEFAULT_TITLE ? '' : note.title;
        ui.browse_title.textContent = note.title || DEFAULT_TITLE;

        if (kind === 'html')
        {
            ui.note_body.hidden = true;
            ui.note_body.innerHTML = '';
            ui.source_textarea.value = note.html || '';
            if (state.mode === 'edit')
            {
                if (!state.script_edit)
                {
                    const loaded = await load_external_document(note.html || '');
                    if (token !== state.select_token)
                    {
                        return;
                    }
                    if (!loaded)
                    {
                        show_toast('HTML 文档渲染失败，请尝试源码模式');
                    }
                }
            }
            else if (state.mode === 'source')
            {
                reset_source_scroll();
                update_preview();
            }
        }
        else
        {
            set_editor_content(note.content || '');
            if (state.mode === 'source')
            {
                ui.source_textarea.value = ui.note_body.innerHTML;
                reset_source_scroll();
                update_preview();
            }
        }

        apply_mode();
        state.selected_folder = note.folder || parent_of(note.id);
        expand_folder_path(state.selected_folder);
        render_note_list();
        resize_title();
        update_word_count();
        set_save_status('已保存', 'saved');
        document.title = `${note.title || DEFAULT_TITLE} — HTMLNotes`;
        set_last_note_id(note.id);
        scroll_active_into_view();

        if (state.mode === 'browse')
        {
            open_browse_current();
        }
        else if (state.mode === 'edit' && kind === 'html' && state.script_edit)
        {
            open_script_edit_view();
        }

        if (opts.focus_title)
        {
            ui.title_input.focus();
        }
        else if (opts.focus_body)
        {
            focus_current_editor();
        }
    }

    function current_browse_bounds()
    {
        if (ui.browse_host.hidden)
        {
            return null;
        }
        const rect = ui.browse_host.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2)
        {
            return null;
        }
        return {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
        };
    }

    function schedule_browse_bounds()
    {
        if (state.mode !== 'browse' || !state.current)
        {
            return;
        }
        if (state.browse_bounds_frame)
        {
            window.cancelAnimationFrame(state.browse_bounds_frame);
        }
        state.browse_bounds_frame = window.requestAnimationFrame(() =>
        {
            state.browse_bounds_frame = 0;
            if (state.mode !== 'browse')
            {
                return;
            }
            const bounds = current_browse_bounds();
            if (bounds)
            {
                api.browse_set_bounds(bounds);
            }
        });
    }

    function open_browse_current()
    {
        if (!state.current || state.mode !== 'browse')
        {
            return;
        }
        const note_id = state.current.id;
        const token = state.select_token;
        window.requestAnimationFrame(() =>
        {
            if (token !== state.select_token || !state.current || state.current.id !== note_id || state.mode !== 'browse')
            {
                return;
            }
            const bounds = current_browse_bounds();
            if (!bounds)
            {
                return;
            }
            api.browse_open({ id: note_id, bounds: bounds }).catch((err) =>
            {
                show_toast('浏览页面打开失败：' + error_message(err));
            });
        });
    }

    function show_browse_view()
    {
        if (!state.current || state.mode !== 'browse')
        {
            return;
        }
        const bounds = current_browse_bounds();
        if (!bounds)
        {
            return;
        }
        api.browse_show(bounds).catch(() => {});
    }

    function hide_browse_view()
    {
        api.browse_hide().catch(() => {});
    }

    async function reload_current_note()
    {
        if (!state.current)
        {
            return null;
        }
        try
        {
            const note = await api.read_note(state.current.id);
            state.current = note;
            ui.title_input.value = note.title === DEFAULT_TITLE ? '' : note.title;
            ui.browse_title.textContent = note.title || DEFAULT_TITLE;
            return note;
        }
        catch (err)
        {
            return state.current;
        }
    }

    function read_script_edit_preference()
    {
        try
        {
            return window.localStorage.getItem('htmlnotes:script-edit') === '1';
        }
        catch (err)
        {
            return false;
        }
    }

    function save_script_edit_preference()
    {
        try
        {
            window.localStorage.setItem('htmlnotes:script-edit', state.script_edit ? '1' : '0');
        }
        catch (err)
        {
            /* 忽略存储失败 */
        }
    }

    function is_script_edit_active()
    {
        return !!(state.current && state.current.kind === 'html' && state.mode === 'edit' && state.script_edit);
    }

    function current_scripted_bounds()
    {
        if (ui.scripted_host.hidden)
        {
            return null;
        }
        const rect = ui.scripted_host.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2)
        {
            return null;
        }
        return {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
        };
    }

    function schedule_scripted_bounds()
    {
        if (!is_script_edit_active())
        {
            return;
        }
        if (state.script_bounds_frame)
        {
            window.cancelAnimationFrame(state.script_bounds_frame);
        }
        state.script_bounds_frame = window.requestAnimationFrame(() =>
        {
            state.script_bounds_frame = 0;
            if (!is_script_edit_active())
            {
                return;
            }
            const bounds = current_scripted_bounds();
            if (bounds)
            {
                api.script_edit_set_bounds(bounds);
            }
        });
    }

    function open_script_edit_view()
    {
        if (!is_script_edit_active())
        {
            return;
        }
        const note_id = state.current.id;
        const token = state.select_token;
        state.script_count = null;
        state.script_selection = null;
        clear_toolbar_state();
        window.requestAnimationFrame(() =>
        {
            if (token !== state.select_token || !is_script_edit_active() || state.current.id !== note_id)
            {
                return;
            }
            const bounds = current_scripted_bounds();
            if (!bounds)
            {
                return;
            }
            api.script_edit_enable({ id: note_id, bounds: bounds }).catch((err) =>
            {
                show_toast('脚本渲染打开失败：' + error_message(err));
            });
        });
    }

    function show_scripted_view()
    {
        if (!is_script_edit_active())
        {
            return;
        }
        const bounds = current_scripted_bounds();
        if (!bounds)
        {
            return;
        }
        api.browse_show(bounds).catch(() => {});
    }

    function apply_script_toolbar_state(selection)
    {
        if (!selection)
        {
            clear_toolbar_state();
            return;
        }
        for (const command of TRACKED_COMMANDS)
        {
            const button = state.command_buttons.get(command);
            if (button)
            {
                button.classList.toggle('is-active', selection[command] === true);
            }
        }
        const block = selection.block || '';
        ui.block_select.value = BLOCK_TAGS.includes(block) ? `<${block}>` : '<p>';
    }

    async function toggle_script_edit()
    {
        if (!state.current || state.current.kind !== 'html' || state.mode !== 'edit')
        {
            return;
        }

        try
        {
            await flush_save();
        }
        catch (err)
        {
            return;
        }

        if (state.script_edit)
        {
            state.script_edit = false;
            save_script_edit_preference();
            api.script_edit_disable().catch(() => {});
            const note = await reload_current_note();
            const html = note && typeof note.html === 'string' ? note.html : (state.current.html || '');
            apply_mode();
            await load_external_document(html);
            update_word_count();
            return;
        }

        state.script_edit = true;
        save_script_edit_preference();
        await reload_current_note();
        state.mode = 'edit';
        state.mode_by_kind.html = 'edit';
        apply_mode();
        update_word_count();
        open_script_edit_view();
    }

    function build_drawio_markup(data_url, name, page)
    {
        const label = escape_attr(name || '图纸');
        const id = 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
        const page_value = Number(page) || 1;
        return '<figure data-drawio-id="' + id + '" data-drawio-name="' + label + '" data-drawio-page="' + page_value + '" title="浏览模式单击、编辑模式双击用 draw.io 编辑；Shift+双击在应用内编辑"><img src="' + data_url + '" alt="' + label + '" style="max-width:100%"></figure><p><br></p>';
    }

    function insert_drawio_markup(markup)
    {
        if (!markup)
        {
            return;
        }
        if (state.current && state.current.kind === 'html')
        {
            if (state.mode === 'edit' && state.script_edit)
            {
                api.script_edit_command('insertHTML', markup).catch(() =>
                {
                    show_toast('插入图纸失败');
                });
                return;
            }
            if (state.mode === 'edit')
            {
                const doc = get_external_doc();
                if (!doc || !doc.body)
                {
                    return;
                }
                ui.external_frame.focus();
                restore_external_selection(doc);
                if (!state.external_range)
                {
                    place_external_caret_at_end(doc);
                }
                doc.execCommand('insertHTML', false, markup);
                for (const image of doc.querySelectorAll('img'))
                {
                    image.setAttribute('draggable', 'false');
                }
                handle_external_input();
                return;
            }
        }

        restore_selection();
        ui.note_body.focus();
        if (!state.last_range)
        {
            place_caret_at_end();
        }
        document.execCommand('insertHTML', false, markup);
        handle_body_input();
    }

    async function insert_drawio()
    {
        if (!state.current || state.mode === 'browse' || state.drawio_pending)
        {
            return;
        }
        const picked = await api.drawio_pick();
        if (!picked)
        {
            return;
        }

        state.drawio_pending = true;
        set_save_status('正在生成图纸…', 'saving');
        try
        {
            let generated = await api.drawio_generate({ sourcePath: picked.path, page: 1 });
            if (generated && generated.ok === false && generated.reason === 'not-found')
            {
                const chosen = await choose_drawio_executable();
                if (!chosen)
                {
                    return;
                }
                generated = await api.drawio_generate({ sourcePath: picked.path, page: 1 });
            }
            if (!generated || generated.ok === false || !generated.dataUrl)
            {
                throw new Error('无法生成图纸预览');
            }
            insert_drawio_markup(build_drawio_markup(generated.dataUrl, generated.name || picked.name, 1));
            show_toast('已插入图纸');
        }
        catch (err)
        {
            show_toast('插入图纸失败：' + error_message(err));
        }
        finally
        {
            state.drawio_pending = false;
            set_save_status(state.dirty ? '未保存' : '已保存', state.dirty ? 'dirty' : 'saved');
        }
    }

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

    function drawio_payload_from_node(node)
    {
        const holder = node && node.closest ? node.closest('[data-drawio-id]') : null;
        if (holder)
        {
            const image = holder.tagName === 'IMG' ? holder : holder.querySelector('img');
            if (!image)
            {
                return null;
            }
            return {
                id: holder.getAttribute('data-drawio-id') || '',
                name: holder.getAttribute('data-drawio-name') || image.getAttribute('alt') || '',
                page: Number(holder.getAttribute('data-drawio-page')) || 1,
                dataUrl: image.getAttribute('src') || '',
                oldSrc: image.getAttribute('src') || '',
            };
        }

        const image = node && node.closest ? node.closest('img') : null;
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

    function handle_drawio_click(event, persist)
    {
        if (!state.current || state.mode !== 'edit')
        {
            return;
        }
        const payload = drawio_payload_from_node(event.target);
        if (!payload || !payload.id)
        {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        if (event.shiftKey)
        {
            open_drawio_panel(Object.assign({}, payload, { persist: persist })).catch(() =>
            {
                show_toast('打开图纸面板失败');
            });
            return;
        }
        const now = Date.now();
        if (state.drawio_open_guard && state.drawio_open_guard.id === payload.id && now - state.drawio_open_guard.time < 1200)
        {
            return;
        }
        state.drawio_open_guard = { id: payload.id, time: now };
        open_drawio_editor(Object.assign({}, payload, { persist: persist })).catch(() =>
        {
            show_toast('打开 draw.io 失败');
        });
    }

    async function open_drawio_editor(payload)
    {
        try
        {
            const request = Object.assign({}, payload, {
                noteId: state.current ? state.current.id : '',
            });
            let result = await api.drawio_open(request);
            if (result && result.ok === false && result.reason === 'not-found')
            {
                const chosen = await choose_drawio_executable();
                if (!chosen)
                {
                    return;
                }
                result = await api.drawio_open(request);
            }
            if (result && result.ok === false)
            {
                show_toast('打开 draw.io 失败');
            }
        }
        catch (err)
        {
            show_toast('打开 draw.io 失败：' + error_message(err));
        }
    }

    async function choose_drawio_executable()
    {
        try
        {
            const chosen = await api.drawio_choose();
            if (!chosen || !chosen.path)
            {
                show_toast('未选择 draw.io 程序');
                return false;
            }
            return true;
        }
        catch (err)
        {
            show_toast('选择 draw.io 失败：' + error_message(err));
            return false;
        }
    }    function apply_drawio_to_editor(id, data_url, persist)
    {
        if (persist === 'browse' || state.mode === 'browse' || !id || !data_url)
        {
            return;
        }
        if (state.current && state.current.kind === 'app')
        {
            const figure = ui.note_body.querySelector('[data-drawio-id="' + id + '"]');
            const image = figure ? figure.querySelector('img') : null;
            if (image)
            {
                image.setAttribute('src', data_url);
                handle_body_input();
            }
            return;
        }
        if (!state.current || state.current.kind !== 'html' || state.mode !== 'edit')
        {
            return;        }
        if (state.script_edit)
        {
            api.script_edit_apply_drawio({ id: id, dataUrl: data_url }).catch(() =>
            {
                show_toast('更新图纸失败');
            });
            return;
        }
        const doc = get_external_doc();
        const figure = doc ? doc.querySelector('[data-drawio-id="' + id + '"]') : null;
        const image = figure ? figure.querySelector('img') : null;
        if (image)
        {
            image.setAttribute('src', data_url);
            handle_external_input();
        }
    }

    async function open_drawio_panel(payload)
    {
        const data = payload || {};
        if (!data.dataUrl)
        {
            show_toast('没有可读取的图纸预览');
            return;
        }
        try
        {
            const extracted = await api.drawio_extract({ dataUrl: data.dataUrl });
            state.drawio_panel = {
                id: data.id || '',
                name: data.name || '图纸',
                page: Number(data.page) || 1,
                persist: data.persist === 'browse' ? 'browse' : 'view',
                oldSrc: data.oldSrc || '',
            };
            ui.drawio_panel_title.textContent = (data.name || '图纸') + ' · 图纸源码';
            ui.drawio_panel_preview.src = data.dataUrl;
            ui.drawio_panel_xml.value = extracted && extracted.xml ? extracted.xml : '';
            ui.drawio_panel_status.textContent = '';
            ui.drawio_panel.hidden = false;
            if (state.mode === 'browse')
            {
                hide_browse_view();
            }
            else if (is_script_edit_active())
            {
                api.browse_hide().catch(() => {});
            }
        }
        catch (err)
        {
            show_toast('读取图纸失败：' + error_message(err));
        }
    }

    function close_drawio_panel()
    {
        if (ui.drawio_panel.hidden)
        {
            return;
        }
        ui.drawio_panel.hidden = true;
        state.drawio_panel = null;
        if (state.mode === 'browse')
        {
            show_browse_view();
        }
        else if (is_script_edit_active())
        {            show_scripted_view();        }
    }

    async function apply_drawio_panel()
    {
        const panel = state.drawio_panel;
        if (!panel)
        {
            return;
        }
        const xml = ui.drawio_panel_xml.value;
        if (!xml.trim())
        {
            show_toast('图纸源码不能为空');
            return;
        }
        ui.drawio_panel_status.textContent = '正在应用…';
        try
        {
            const generated = await api.drawio_apply({
                id: panel.id,
                name: panel.name,
                xml: xml,
                page: panel.page,
                persist: panel.persist,
                oldSrc: panel.oldSrc,
            });
            if (!generated || !generated.dataUrl)
            {
                throw new Error('生成预览失败');
            }
            ui.drawio_panel_preview.src = generated.dataUrl;
            apply_drawio_to_editor(panel.id, generated.dataUrl, panel.persist);
            ui.drawio_panel_status.textContent = '已应用';
        }
        catch (err)
        {
            ui.drawio_panel_status.textContent = '应用失败';
            show_toast('应用图纸失败：' + error_message(err));
        }
    }

    async function open_drawio_from_panel()
    {
        const panel = state.drawio_panel;
        if (!panel)
        {
            return;
        }
        await open_drawio_editor({
            id: panel.id,
            name: panel.name,
            xml: ui.drawio_panel_xml.value,
            persist: panel.persist,
            oldSrc: panel.oldSrc,
        });
    }

    async function export_drawio_source()
    {
        const panel = state.drawio_panel;
        if (!panel)
        {
            return;
        }
        try
        {
            const result = await api.drawio_export_source({
                name: panel.name,
                xml: ui.drawio_panel_xml.value,
            });
            if (result && result.path)
            {
                show_toast('已导出图纸文件');
            }
        }
        catch (err)
        {
            show_toast('导出图纸失败：' + error_message(err));
        }
    }

    function handle_drawio_updated(payload)
    {
        if (!payload || !payload.id || !payload.dataUrl)
        {
            return;
        }
        apply_drawio_to_editor(payload.id, payload.dataUrl, state.mode === 'browse' ? 'browse' : 'view');
        if (state.drawio_panel && state.drawio_panel.id === payload.id)
        {
            ui.drawio_panel_preview.src = payload.dataUrl;
            api.drawio_extract({ dataUrl: payload.dataUrl }).then((extracted) =>
            {
                if (extracted && typeof extracted.xml === 'string' && !ui.drawio_panel.hidden)
                {
                    ui.drawio_panel_xml.value = extracted.xml;
                }
            }).catch(() => {});
        }
    }

    function read_sidebar_hidden()
    {
        try
        {
            return window.localStorage.getItem('htmlnotes:sidebar-hidden') === '1';
        }
        catch (err)
        {
            return false;
        }
    }

    function apply_sidebar_state()
    {
        document.body.classList.toggle('sidebar-hidden', state.sidebar_hidden);
        ui.sidebar_toggle_btn.setAttribute('aria-pressed', state.sidebar_hidden ? 'true' : 'false');
        ui.sidebar_toggle_btn.title = state.sidebar_hidden ? '显示侧边栏' : '隐藏侧边栏';
        ui.sidebar_restore_btn.hidden = !state.sidebar_hidden;
    }

    function toggle_sidebar()
    {
        state.sidebar_hidden = !state.sidebar_hidden;
        try
        {
            window.localStorage.setItem('htmlnotes:sidebar-hidden', state.sidebar_hidden ? '1' : '0');
        }
        catch (err)
        {
            /* 忽略存储失败 */
        }
        apply_sidebar_state();
    }

    function read_toc_hidden()
    {
        try
        {
            return window.localStorage.getItem('htmlnotes:toc-hidden') === '1';
        }
        catch (err)
        {
            return false;
        }
    }

    function save_toc_hidden()
    {
        try
        {
            window.localStorage.setItem('htmlnotes:toc-hidden', state.toc_hidden ? '1' : '0');
        }
        catch (err)
        {
            /* 忽略存储失败 */
        }
    }

    function update_toc_button()
    {
        const is_html = !!(state.current && state.current.kind === 'html');
        ui.toc_toggle_btn.hidden = !(is_html && state.toc_available);
        ui.toc_toggle_btn.setAttribute('aria-pressed', state.toc_hidden ? 'true' : 'false');
        ui.toc_toggle_btn.title = state.toc_hidden ? '显示页面目录' : '隐藏页面目录';
    }

    function apply_toc_in_iframe()
    {
        if (!state.current || state.current.kind !== 'html' || state.mode !== 'edit' || state.script_edit)
        {
            return;
        }
        const doc = get_external_doc();
        if (!doc || !doc.documentElement)
        {
            return;
        }
        let style = doc.getElementById('hn-toc-style');
        if (!style)
        {
            style = doc.createElement('style');
            style.id = 'hn-toc-style';
            style.textContent = 'html.hn-hide-toc nav.toc, html.hn-hide-toc .toc, html.hn-hide-toc #toc, html.hn-hide-toc aside.toc, html.hn-hide-toc .table-of-contents { display: none !important; }\nhtml.hn-hide-toc .hn-toc-host { grid-template-columns: minmax(0, 1fr) !important; }';
            (doc.head || doc.documentElement).appendChild(style);
        }
        const toc = doc.querySelector('nav.toc, .toc, #toc, aside.toc, .table-of-contents, nav[aria-label*="目录"]');
        if (toc && toc.parentElement)
        {
            toc.parentElement.classList.add('hn-toc-host');
        }
        state.toc_available = !!toc;
        doc.documentElement.classList.toggle('hn-hide-toc', state.toc_hidden);
        update_toc_button();
    }

    function toggle_toc()
    {
        state.toc_hidden = !state.toc_hidden;
        save_toc_hidden();
        if (state.current && state.current.kind === 'html')
        {
            if (state.mode === 'browse' || is_script_edit_active())
            {
                api.toc_set({ hidden: state.toc_hidden }).catch(() => {});
            }
            else
            {
                apply_toc_in_iframe();
            }
        }
        update_toc_button();
    }

    function scroll_active_into_view()
    {
        if (!state.current)
        {
            return;
        }
        window.requestAnimationFrame(() =>
        {
            const element = state.item_elements.get(state.current.id);
            if (element)
            {
                element.scrollIntoView({ block: 'nearest' });
            }
        });
    }

    function show_empty_state()
    {
        state.select_token += 1;
        state.external_token += 1;
        api.script_edit_disable().catch(() => {});
        state.current = null;
        state.kind = 'app';
        state.external_ready = false;
        state.dirty = false;
        clearTimeout(state.save_timer);
        clear_image_selection();
        api.script_edit_disable().catch(() => {});
        hide_browse_view();
        state.last_range = null;
        state.external_range = null;
        ui.note_view.hidden = true;
        ui.empty_state.hidden = false;
        ui.editor_page.classList.remove('is-external');
        ui.editor_scroll.classList.remove('is-external');
        ui.external_frame.hidden = true;
        document.title = 'HTMLNotes';
        update_active_item();
    }

    async function prompt_new_file(initial_value, error_text)
    {
        if (state.busy)
        {
            return;
        }

        const target = state.selected_folder || '';
        const default_name = initial_value || '未命名笔记';
        const description = (error_text ? `${error_text} ` : '') + `创建位置：${folder_label(target)}`;
        const result = await open_modal({
            title: '新建 HTML 文件',
            description: description,
            input_value: default_name,
            placeholder: '文件名，自动添加 .html',
            confirm_text: '创建',
        });
        if (!result.confirmed)
        {
            return;
        }

        const name = result.value.trim();
        if (!name)
        {
            prompt_new_file(default_name, '文件名不能为空。');
            return;
        }

        state.busy = true;
        try
        {
            const note = await api.create_note({ folder: target, name: name });
            clear_search();
            await refresh_library();
            state.selected_folder = note.folder || target;
            expand_folder_path(state.selected_folder);
            render_note_list();
            await select_note(note.id, { force: true, focus_body: true });
        }
        catch (err)
        {
            const message = error_message(err);
            show_toast(message);
            state.busy = false;
            prompt_new_file(name, message);
            return;
        }
        state.busy = false;
    }

    async function prompt_new_folder(initial_value, error_text)
    {
        if (state.busy)
        {
            return;
        }

        const target = state.selected_folder || '';
        const default_name = initial_value || '新建文件夹';
        const description = (error_text ? `${error_text} ` : '') + `创建位置：${folder_label(target)}`;
        const result = await open_modal({
            title: '新建文件夹',
            description: description,
            input_value: default_name,
            placeholder: '文件夹名称',
            confirm_text: '创建',
        });
        if (!result.confirmed)
        {
            return;
        }

        const name = result.value.trim();
        if (!name)
        {
            prompt_new_folder(default_name, '文件夹名称不能为空。');
            return;
        }

        state.busy = true;
        try
        {
            const folder = await api.create_folder({ parent: target, name: name });
            clear_search();
            await refresh_library();
            state.selected_folder = folder.path;
            expand_folder_path(folder.path);
            render_note_list();
            show_toast('文件夹已创建');
        }
        catch (err)
        {
            const message = error_message(err);
            show_toast(message);
            state.busy = false;
            prompt_new_folder(name, message);
            return;
        }
        state.busy = false;
    }

    async function import_files()
    {
        if (state.busy)
        {
            return;
        }

        state.busy = true;
        try
        {
            const result = await api.import_files({ folder: state.selected_folder || '' });
            if (!result)
            {
                return;
            }
            if (!result.note_ids || result.note_ids.length === 0)
            {
                show_toast('没有导入 HTML 文件');
                return;
            }
            clear_search();
            await refresh_library();
            const first_id = result.note_ids[0];
            state.selected_folder = parent_of(first_id);
            expand_folder_path(state.selected_folder);
            render_note_list();
            await select_note(first_id, { force: true });
            show_toast(`已导入 ${result.note_ids.length} 个文件`);
        }
        catch (err)
        {
            show_toast('导入失败：' + error_message(err));
        }
        finally
        {
            state.busy = false;
        }
    }

    async function import_folder()
    {
        if (state.busy)
        {
            return;
        }

        state.busy = true;
        try
        {
            const result = await api.import_folder({ folder: state.selected_folder || '' });
            if (!result)
            {
                return;
            }
            clear_search();
            await refresh_library();
            state.selected_folder = result.folder_path;
            expand_folder_path(result.folder_path);
            render_note_list();

            const folder_name = result.folder_path.split('/').pop() || result.folder_path;
            if (result.note_ids && result.note_ids.length > 0)
            {
                await select_note(result.note_ids[0], { force: true });
                show_toast(`已导入文件夹「${folder_name}」`);
            }
            else
            {
                show_toast(`已导入文件夹「${folder_name}」，其中没有 HTML 文件`);
            }
        }
        catch (err)
        {
            show_toast('导入失败：' + error_message(err));
        }
        finally
        {
            state.busy = false;
        }
    }

    async function delete_current_note()
    {
        if (!state.current)
        {
            return;
        }

        const title = normalized_title();
        const result = await open_modal({
            title: '删除这篇笔记？',
            description: `「${title}」会被移到系统回收站（部分磁盘可能直接删除），此操作无法在应用内撤销。`,
            confirm_text: '删除',
            danger: true,
        });
        if (!result.confirmed)
        {
            return;
        }

        try
        {
            await flush_save();
        }
        catch (err)
        {
            return;
        }

        const deleted_id = state.current.id;
        const index = state.notes.findIndex((note) => note.id === deleted_id);

        try
        {
            await api.delete_note(deleted_id);
        }
        catch (err)
        {
            show_toast('删除失败：' + error_message(err));
            return;
        }

        state.current = null;
        state.kind = 'app';
        state.external_ready = false;
        state.dirty = false;
        clearTimeout(state.save_timer);
        clear_image_selection();
        api.script_edit_disable().catch(() => {});
        hide_browse_view();
        state.last_range = null;
        state.external_range = null;
        await refresh_library();

        const next = state.notes[Math.min(Math.max(index, 0), state.notes.length - 1)] || null;
        if (next)
        {
            await select_note(next.id);
        }
        else
        {
            show_empty_state();
        }
        show_toast('笔记已删除');
    }

    async function reveal_current_note()
    {
        if (!state.current)
        {
            return;
        }
        try
        {
            await api.reveal_note(state.current.id);
        }
        catch (err)
        {
            show_toast('无法打开文件夹：' + error_message(err));
        }
    }

    async function switch_vault()
    {
        try
        {
            await flush_save();
        }
        catch (err)
        {
            return;
        }

        try
        {
            const result = await api.choose_vault();
            if (!result)
            {
                return;
            }
            set_vault(result.path);
            state.select_token += 1;
            state.external_token += 1;
            state.current = null;
            state.kind = 'app';
            state.external_ready = false;
            api.script_edit_disable().catch(() => {});
            hide_browse_view();
            state.selected_folder = '';
            state.expanded_initialized = false;
            state.expanded_folders.clear();
            state.search = '';
            ui.search_input.value = '';
            apply_library(result.library);
            render_note_list();

            const last_id = read_last_note_id(result.path);
            const target = state.notes.find((note) => note.id === last_id) || state.notes[0] || null;
            if (target)
            {
                await select_note(target.id);
            }
            else
            {
                show_empty_state();
            }
            show_toast('已切换笔记库');
        }
        catch (err)
        {
            show_toast('切换笔记库失败：' + error_message(err));
        }
    }

    function set_editor_content(content)
    {        const clean = sanitize_html(content || '');
        ui.note_body.innerHTML = clean || '<p><br></p>';
        normalize_images();
        refresh_placeholder();

        if (state.mode === 'source')
        {
            ui.source_textarea.value = ui.note_body.innerHTML;
            ui.source_textarea.scrollTop = 0;
            ui.source_textarea.scrollLeft = 0;
            update_preview();
        }
    }

    function apply_mode()
    {
        const is_browse = state.mode === 'browse';
        const is_source = state.mode === 'source';
        const is_external = !!state.current && state.current.kind === 'html';
        const is_external_edit = is_external && !is_source && !is_browse;
        const use_script_edit = is_external_edit && state.script_edit;

        ui.toolbar.hidden = is_source || is_browse;
        ui.source_view.hidden = !is_source;
        ui.editor_scroll.hidden = is_browse;
        ui.browse_host.hidden = !is_browse;
        ui.browse_title.hidden = !is_browse;
        ui.title_input.hidden = is_browse;
        ui.topbar_meta.classList.toggle('is-browse', is_browse);
        ui.script_edit_btn.hidden = !is_external_edit;
        ui.script_edit_btn.setAttribute('aria-pressed', state.script_edit ? 'true' : 'false');

        ui.editor_page.classList.toggle('source-mode', is_source);
        ui.editor_page.classList.toggle('is-external', is_external && !is_browse);
        ui.editor_scroll.classList.toggle('is-external', is_external && !is_browse);
        ui.editor_page.classList.toggle('is-external-edit', is_external_edit);
        ui.editor_scroll.classList.toggle('is-external-edit', is_external_edit);

        if (is_external)
        {
            ui.note_body.hidden = true;
            ui.external_frame.hidden = is_source || is_browse || use_script_edit;
            ui.scripted_host.hidden = !use_script_edit;
            ui.source_hint.textContent = '完整 HTML 文档；脚本不会在预览中执行';
        }
        else
        {
            ui.external_frame.hidden = true;
            ui.scripted_host.hidden = true;
            ui.note_body.hidden = is_source || is_browse;
            ui.source_hint.textContent = '仅正文片段；脚本与样式标签会被移除';
        }

        for (const button of state.mode_buttons)
        {
            const active = button.dataset.mode === state.mode;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-selected', active ? 'true' : 'false');
        }

        if (is_browse)
        {
            schedule_browse_bounds();
        }
        else if (use_script_edit)
        {
            schedule_scripted_bounds();
        }

        if (!is_external)
        {
            state.toc_available = false;
        }
        else if (is_external_edit && !use_script_edit)
        {
            apply_toc_in_iframe();
        }
        update_toc_button();
    }

    async function set_mode(mode)
    {
        if (mode !== 'browse' && mode !== 'edit' && mode !== 'source')
        {
            return;
        }
        if (mode === state.mode || !state.current)
        {
            return;
        }

        const was_browse = state.mode === 'browse';
        const was_script_edit = is_script_edit_active();

        if (mode === 'browse')
        {
            try
            {
                await flush_save();
            }
            catch (err)
            {
                return;
            }
            if (was_script_edit)
            {
                api.script_edit_disable().catch(() => {});
            }
            if (state.current.kind === 'html')
            {
                await reload_current_note();
            }
            state.mode = 'browse';
            state.mode_by_kind[state.current.kind] = 'browse';
            apply_mode();
            update_word_count();
            open_browse_current();
            return;
        }

        if (was_browse)
        {
            hide_browse_view();
        }

        if (state.current.kind === 'html')
        {
            if (mode === 'source')
            {
                clear_image_selection();
                if (was_script_edit)
                {
                    try
                    {
                        const serialized = await api.script_edit_serialize();
                        ui.source_textarea.value = serialized.html || '';
                    }
                    catch (err)
                    {
                        ui.source_textarea.value = state.current.html || '';
                    }
                    api.script_edit_disable().catch(() => {});
                }
                else if (was_browse)
                {
                    const note = await reload_current_note();
                    ui.source_textarea.value = note && typeof note.html === 'string' ? note.html : (state.current.html || '');
                }
                else
                {
                    ui.source_textarea.value = serialize_external_document();
                }
                reset_source_scroll();
                update_preview();
                state.mode = 'source';
                state.mode_by_kind.html = 'source';
                apply_mode();
                update_word_count();
                ui.source_textarea.focus();
                reset_source_scroll();
                return;
            }

            if (state.script_edit)
            {
                try
                {
                    await flush_save();
                }
                catch (err)
                {
                    return;
                }
                await reload_current_note();
                state.mode = 'edit';
                state.mode_by_kind.html = 'edit';
                apply_mode();
                update_word_count();
                open_script_edit_view();
                return;
            }

            let html = ui.source_textarea.value;
            if (was_browse)
            {
                const note = await reload_current_note();
                html = note && typeof note.html === 'string' ? note.html : html;
            }
            const loaded = await load_external_document(html);
            if (!loaded)
            {
                show_toast('HTML 渲染失败，仍保留浏览模式');
                if (was_browse)
                {
                    state.mode = 'browse';
                    apply_mode();
                    open_browse_current();
                }
                return;
            }
            state.mode = 'edit';
            state.mode_by_kind.html = 'edit';
            apply_mode();
            update_word_count();
            return;
        }

        if (mode === 'source')
        {
            clear_image_selection();
            ui.source_textarea.value = ui.note_body.innerHTML;
            reset_source_scroll();
            update_preview();
        }
        else
        {
            const clean = sanitize_html(ui.source_textarea.value);
            ui.note_body.innerHTML = clean || '<p><br></p>';
            normalize_images();
            refresh_placeholder();
            state.last_range = null;
        }

        state.mode = mode;
        state.mode_by_kind.app = mode;
        apply_mode();
        update_word_count();

        if (mode === 'edit')
        {
            ui.note_body.focus();
        }
        else
        {
            ui.source_textarea.focus();
            reset_source_scroll();
        }
    }

    function reset_source_scroll()
    {
        ui.source_textarea.scrollTop = 0;
        ui.source_textarea.scrollLeft = 0;
        ui.source_textarea.setSelectionRange(0, 0);
    }

    function update_preview()
    {
        if (!ui.preview_frame)
        {
            return;
        }

        if (state.current && state.current.kind === 'html')
        {
            ui.preview_frame.srcdoc = prepare_external_html(ui.source_textarea.value, state.current.base_url, false);
            return;
        }

        const content = sanitize_html(ui.source_textarea.value);
        const document_text = [
            '<!DOCTYPE html>',
            '<html lang="zh-CN">',
            '<head>',
            '<meta charset="UTF-8">',
            '<style>',
            'html { background: #ffffff; }',
            'body { margin: 0; padding: 28px 32px; }',
            state.note_css,
            '</style>',
            '</head>',
            '<body>',
            '<article class="note-content">',
            content,
            '</article>',
            '</body>',
            '</html>',
        ].join('\n');
        ui.preview_frame.srcdoc = document_text;
    }

    function get_external_doc()
    {
        try
        {
            return ui.external_frame.contentDocument || null;
        }
        catch (err)
        {
            return null;
        }
    }

    function prepare_external_html(html, base_url, with_editor_style)
    {
        const document_text = String(html || '');
        const injections = [];

        if (!has_explicit_base(document_text))
        {
            const effective_base = base_url || '';
            if (effective_base)
            {
                injections.push(`<base id="${EXTERNAL_BASE_ID}" href="${escape_attr(effective_base)}">`);
            }
        }

        if (with_editor_style)
        {
            injections.push(EXTERNAL_STYLE);
        }
        const injection = injections.join('');

        if (/<head[^>]*>/i.test(document_text))
        {
            return document_text.replace(/<head[^>]*>/i, (match) => match + injection);
        }
        if (/<html[^>]*>/i.test(document_text))
        {
            return document_text.replace(/<html[^>]*>/i, (match) => `${match}<head>${injection}</head>`);
        }
        return `<!DOCTYPE html><html><head><meta charset="UTF-8">${injection}</head><body>${document_text}</body></html>`;
    }

    function has_explicit_base(document_text)
    {
        return /<base\b[^>]*\bhref\s*=/i.test(document_text);
    }

    function load_external_document(html)
    {
        return new Promise((resolve) =>
        {
            if (!ui.external_frame)
            {
                resolve(false);
                return;
            }

            const token = ++state.external_token;
            state.external_ready = false;
            state.external_range = null;

            const frame = ui.external_frame;
            frame.style.height = '';
            let settled = false;
            let timer = 0;

            const finish = (result) =>
            {
                if (settled)
                {
                    return;
                }
                settled = true;
                window.clearTimeout(timer);
                frame.removeEventListener('load', on_load);
                resolve(result);
            };

            const on_load = () =>
            {
                if (token !== state.external_token)
                {
                    finish(false);
                    return;
                }
                const doc = frame.contentDocument;
                if (!doc || !doc.body)
                {
                    finish(false);
                    return;
                }
                try
                {
                    doc.designMode = 'on';
                    bind_external_document(doc);
                    state.external_ready = true;
                    clear_toolbar_state();
                    refresh_external_empty();
                    if (!state.chart_hint_shown && doc.querySelector('pre.mermaid'))
                    {
                        state.chart_hint_shown = true;
                        show_toast('该文档含 Mermaid 图表，打开「脚本渲染」可显示图形');
                    }
                    finish(true);
                }
                catch (err)
                {
                    finish(false);
                }
            };

            timer = window.setTimeout(() =>
            {
                finish(false);
            }, 5000);
            frame.addEventListener('load', on_load);
            frame.srcdoc = prepare_external_html(html, state.current ? state.current.base_url : '', true);
        });
    }

    function bind_external_document(doc)
    {
        doc.addEventListener('input', handle_external_input);
        doc.addEventListener('click', handle_external_click);
        doc.addEventListener('keydown', handle_external_keydown);
        doc.addEventListener('paste', handle_external_paste);
        doc.addEventListener('dragover', (event) =>
        {
            event.preventDefault();
        });
        doc.addEventListener('drop', handle_external_drop);
        doc.addEventListener('selectionchange', handle_external_selection_change);
        doc.addEventListener('click', (event) =>
        {
            handle_drawio_click(event, 'view');
        }, true);
    }

    function serialize_external_document()
    {
        if (!state.external_ready)
        {
            return state.current && typeof state.current.html === 'string' ? state.current.html : '';
        }
        const doc = get_external_doc();
        if (!doc || !doc.body)
        {
            return state.current && typeof state.current.html === 'string' ? state.current.html : '';
        }

        const clone = doc.documentElement.cloneNode(true);
        clone.querySelectorAll(`#${EXTERNAL_BASE_ID}, #${EXTERNAL_STYLE_ID}, #hn-toc-style`).forEach((node) =>
        {
            node.remove();
        });
        clone.querySelectorAll('.hn-toc-host').forEach((node) =>
        {
            node.classList.remove('hn-toc-host');
        });
        clone.querySelectorAll('img.hn-selected').forEach((image) =>
        {
            image.classList.remove('hn-selected');
        });
        clone.classList.remove('hn-empty');
        clone.classList.remove('hn-hide-toc');
        return '<!DOCTYPE html>\n' + clone.outerHTML;
    }

    function refresh_external_empty()
    {
        const doc = get_external_doc();
        if (!doc || !doc.body || !doc.documentElement)
        {
            return;
        }
        const empty = doc.body.textContent.trim() === '' &&
            !doc.body.querySelector('img, hr, table, figure, video, audio, iframe');
        doc.documentElement.classList.toggle('hn-empty', empty);
    }

    function handle_external_input()
    {
        if (!state.current || state.current.kind !== 'html' || state.mode !== 'edit')
        {
            return;
        }
        const doc = get_external_doc();
        if (doc)
        {
            maybe_convert_markdown(doc, doc.body);
        }
        refresh_external_empty();
        update_word_count();
        schedule_save();
    }

    function handle_external_selection_change()
    {
        if (!state.current || state.current.kind !== 'html')
        {
            return;
        }
        const doc = get_external_doc();
        if (!doc)
        {
            return;
        }
        const selection = doc.getSelection();
        if (selection && selection.rangeCount > 0)
        {
            const node = selection.anchorNode;
            if (node && doc.body.contains(node))
            {
                state.external_range = selection.getRangeAt(0).cloneRange();
                update_external_toolbar_state();
                return;
            }
        }
        update_external_toolbar_state();
    }

    function restore_external_selection(doc)
    {
        const selection = doc.getSelection();
        if (!selection)
        {
            return;
        }
        if (selection.rangeCount > 0 && selection.anchorNode && doc.body.contains(selection.anchorNode))
        {
            return;
        }
        if (!state.external_range)
        {
            return;
        }
        selection.removeAllRanges();
        try
        {
            selection.addRange(state.external_range);
        }
        catch (err)
        {
            /* 选区已失效时忽略 */
        }
    }

    function normalized_title()
    {
        const value = ui.title_input.value.replace(/\s+/g, ' ').trim();
        return value || DEFAULT_TITLE;
    }

    function resize_title()
    {
        ui.title_input.style.height = 'auto';
        ui.title_input.style.height = `${ui.title_input.scrollHeight}px`;
    }

    function schedule_save()
    {
        if (!state.current || state.deleting)
        {
            return;
        }
        state.dirty = true;
        set_save_status('未保存', 'pending');
        clearTimeout(state.save_timer);
        state.save_timer = window.setTimeout(() =>
        {
            save_now().catch(() => {});
        }, AUTOSAVE_DELAY);
    }

    function current_content()
    {
        if (state.current && state.current.kind === 'html')
        {
            if (state.mode === 'source')
            {
                return ui.source_textarea.value;
            }
            if (state.mode === 'edit' && state.script_edit)
            {
                return state.current.html || '';
            }
            return serialize_external_document();
        }

        if (state.mode === 'source')
        {
            return sanitize_html(ui.source_textarea.value);
        }
        const clone = ui.note_body.cloneNode(true);
        for (const image of clone.querySelectorAll('img.hn-selected'))
        {
            image.classList.remove('hn-selected');
        }
        return clone.innerHTML;
    }

    function save_now(options)
    {
        const opts = options || {};
        if (!state.current || state.deleting)
        {
            return Promise.resolve(null);
        }
        clearTimeout(state.save_timer);
        if (!state.dirty && !opts.force)
        {
            return state.pending_save;
        }

        const note_id = state.current.id;
        const note_kind = state.current.kind || 'app';
        const title = normalized_title();
        const use_script_edit = note_kind === 'html' && state.mode === 'edit' && state.script_edit;
        const payload = { id: note_id, title: title, kind: note_kind };
        state.dirty = false;
        set_save_status('正在保存…', 'saving');

        const operation = state.pending_save.then(async () =>
        {
            let content = '';
            if (use_script_edit)
            {
                const serialized = await api.script_edit_serialize();
                content = serialized.html || '';
                if (typeof serialized.text === 'string')
                {
                    state.script_count = serialized.text.replace(/\s+/g, '').length;
                }
                if (!content)
                {
                    throw new Error('编辑内容尚未就绪，请稍后重试');
                }
            }
            else
            {
                content = current_content();
            }
            if (note_kind === 'html')
            {
                payload.html = content;
            }
            else
            {
                payload.content = content;
            }
            return api.save_note(payload);
        });

        const handled = operation.then((meta) =>
        {
            if (state.current && state.current.id === meta.id)
            {
                if (note_kind === 'html')
                {
                    state.current.html = payload.html;
                }
                else
                {
                    state.current.content = payload.content;
                }
                if (normalized_title() === meta.title)
                {
                    state.current.title = meta.title;
                    update_item_title(meta.id, meta.title);
                    document.title = `${meta.title} — HTMLNotes`;
                    ui.browse_title.textContent = meta.title;
                }
                state.current.updated = meta.updated;
                if (note_kind === 'html' && state.mode === 'edit')
                {
                    const doc = get_external_doc();
                    if (doc)
                    {
                        doc.title = meta.title;
                    }
                }
                if (!state.dirty)
                {
                    set_save_status('已保存', 'saved');
                }
                set_last_note_id(meta.id);
            }

            const local = state.notes.find((note) => note.id === meta.id);
            if (local)
            {
                local.title = meta.title;
                local.updated = meta.updated;
            }
            sort_notes();
            return meta;
        }).catch((err) =>
        {
            if (state.current && state.current.id === note_id)
            {
                state.dirty = true;
                set_save_status('保存失败', 'error');
            }
            show_toast('保存失败：' + error_message(err));
            throw err;
        });

        state.pending_save = handled.catch(() => {});
        return handled;
    }

    async function flush_save()
    {
        clearTimeout(state.save_timer);
        while (state.current && state.dirty)
        {
            await save_now({ force: true });
        }
        await state.pending_save;
    }

    function set_save_status(text, status)
    {
        ui.save_status.textContent = text;
        ui.save_status.dataset.state = status || 'saved';
    }

    function handle_body_input()
    {
        maybe_convert_markdown(document, ui.note_body);
        refresh_placeholder();
        update_word_count();
        schedule_save();
    }

    function refresh_placeholder()
    {
        const empty = ui.note_body.textContent.trim() === '' &&
            !ui.note_body.querySelector('img, hr, table, figure, video, audio, iframe');
        ui.note_body.classList.toggle('is-empty', empty);
    }

    function update_word_count()
    {
        if (!state.current)
        {
            ui.word_count.textContent = '0 字';
            return;
        }

        let text = '';
        if (state.mode === 'browse')
        {
            const source = state.current.kind === 'html' ? state.current.html : state.current.content;
            text = html_to_text(source || '');
        }
        else if (state.current.kind === 'html')
        {
            if (state.mode === 'source')
            {
                text = html_to_text(ui.source_textarea.value);
            }
            else if (state.mode === 'edit' && state.script_edit)
            {
                if (typeof state.script_count === 'number')
                {
                    ui.word_count.textContent = `${state.script_count} 字`;
                    return;
                }
                text = html_to_text(state.current.html || '');
            }
            else
            {
                const doc = get_external_doc();
                text = doc && doc.body ? doc.body.textContent || '' : '';
            }
        }
        else if (state.mode === 'source')
        {
            const doc = new DOMParser().parseFromString(`<div>${sanitize_html(ui.source_textarea.value)}</div>`, 'text/html');
            text = doc.body.textContent || '';
        }
        else
        {
            text = ui.note_body.textContent || '';
        }
        const count = text.replace(/\s+/g, '').length;
        ui.word_count.textContent = `${count} 字`;
    }

    function html_to_text(html)
    {
        try
        {
            const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
            doc.querySelectorAll('script, style').forEach((node) =>
            {
                node.remove();
            });
            return doc.body.textContent || '';
        }
        catch (err)
        {
            return '';
        }
    }

    function apply_command(command, value)
    {
        if (!state.current || state.mode !== 'edit')
        {
            return;
        }
        const active = document.activeElement;
        if (active === ui.title_input || active === ui.search_input || active === ui.source_textarea)
        {
            return;
        }

        if (state.current.kind === 'html')
        {
            if (state.script_edit)
            {
                api.script_edit_command(command, value).catch(() => {});
                return;
            }
            const doc = get_external_doc();
            if (!doc || !doc.body)
            {
                return;
            }
            ui.external_frame.focus();
            restore_external_selection(doc);
            try
            {
                doc.execCommand(command, false, value || null);
            }
            catch (err)
            {
                /* 命令不可用时忽略 */
            }
            handle_external_input();
            update_external_toolbar_state();
            return;
        }

        restore_selection();
        ui.note_body.focus();
        try
        {
            document.execCommand(command, false, value || null);
        }
        catch (err)
        {
            /* 命令不可用时忽略 */
        }
        handle_body_input();
        update_toolbar_state();
    }

    function restore_selection()
    {
        if (!state.last_range)
        {
            return;
        }
        const selection = window.getSelection();
        if (!selection)
        {
            return;
        }
        if (selection.rangeCount > 0 && ui.note_body.contains(selection.anchorNode))
        {
            return;
        }
        selection.removeAllRanges();
        selection.addRange(state.last_range);
    }

    function handle_selection_change()
    {
        if (state.current && state.current.kind === 'html')
        {
            return;
        }
        const selection = window.getSelection();
        if (!selection || selection.rangeCount === 0)
        {
            update_toolbar_state();
            return;
        }
        const node = selection.anchorNode;
        if (!node || !ui.note_body.contains(node))
        {
            update_toolbar_state();
            return;
        }
        state.last_range = selection.getRangeAt(0).cloneRange();
        update_toolbar_state();
    }

    function clear_toolbar_state()
    {
        for (const command of TRACKED_COMMANDS)
        {
            const button = state.command_buttons.get(command);
            if (button)
            {
                button.classList.remove('is-active');
            }
        }
        ui.block_select.value = '<p>';
    }

    function update_toolbar_state()
    {
        if (state.current && state.current.kind === 'html')
        {
            if (state.script_edit)
            {
                apply_script_toolbar_state(state.script_selection);
                return;
            }
            update_external_toolbar_state();
            return;
        }

        const selection = window.getSelection();
        const inside = !!(selection && selection.rangeCount > 0 && selection.anchorNode && ui.note_body.contains(selection.anchorNode));

        if (!inside)
        {
            clear_toolbar_state();
            return;
        }

        for (const command of TRACKED_COMMANDS)
        {
            const button = state.command_buttons.get(command);
            if (!button)
            {
                continue;
            }
            let active = false;
            try
            {
                active = document.queryCommandState(command);
            }
            catch (err)
            {
                active = false;
            }
            button.classList.toggle('is-active', active);
        }

        const anchor = selection.anchorNode;
        const element = anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement;
        const block = element ? element.closest('h1, h2, h3, blockquote, pre, p') : null;
        const tag = block ? block.tagName.toLowerCase() : '';

        const bold_button = state.command_buttons.get('bold');
        if (bold_button && ['h1', 'h2', 'h3'].includes(tag))
        {
            bold_button.classList.remove('is-active');
        }

        ui.block_select.value = BLOCK_TAGS.includes(tag) ? `<${tag}>` : '<p>';
    }

    function update_external_toolbar_state()
    {
        const doc = get_external_doc();
        const selection = doc ? doc.getSelection() : null;
        const inside = !!(doc && selection && selection.rangeCount > 0 && selection.anchorNode && doc.body.contains(selection.anchorNode));

        if (!inside)
        {
            clear_toolbar_state();
            return;
        }

        for (const command of TRACKED_COMMANDS)
        {
            const button = state.command_buttons.get(command);
            if (!button)
            {
                continue;
            }
            let active = false;
            try
            {
                active = doc.queryCommandState(command);
            }
            catch (err)
            {
                active = false;
            }
            button.classList.toggle('is-active', active);
        }

        const anchor = selection.anchorNode;
        const element = anchor.nodeType === 1 ? anchor : anchor.parentElement;
        const block = element ? element.closest('h1, h2, h3, blockquote, pre, p') : null;
        const tag = block ? block.tagName.toLowerCase() : '';

        const bold_button = state.command_buttons.get('bold');
        if (bold_button && ['h1', 'h2', 'h3'].includes(tag))
        {
            bold_button.classList.remove('is-active');
        }

        ui.block_select.value = BLOCK_TAGS.includes(tag) ? `<${tag}>` : '<p>';
    }

    function handle_paste(event)
    {
        const clipboard = event.clipboardData;
        if (!clipboard || state.mode !== 'edit')
        {
            return;
        }

        const items = Array.from(clipboard.items || []);
        const image_item = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
        if (image_item)
        {
            event.preventDefault();
            const file = image_item.getAsFile();
            if (file)
            {
                insert_image_file(file);
            }
            return;
        }

        const html = clipboard.getData('text/html');
        if (html)
        {
            event.preventDefault();
            const clean = sanitize_html(html);
            restore_selection();
            ui.note_body.focus();
            document.execCommand('insertHTML', false, clean);
            normalize_images();
            handle_body_input();
        }
    }

    async function handle_drop(event)
    {
        if (state.mode !== 'edit')
        {
            return;
        }
        const files = Array.from(event.dataTransfer ? event.dataTransfer.files : [])
            .filter((file) => file.type && file.type.startsWith('image/'));
        if (files.length === 0)
        {
            return;
        }

        event.preventDefault();
        if (document.caretRangeFromPoint)
        {
            const range = document.caretRangeFromPoint(event.clientX, event.clientY);
            if (range && ui.note_body.contains(range.commonAncestorContainer))
            {
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
                state.last_range = range.cloneRange();
            }
        }

        for (const file of files)
        {
            await insert_image_file(file);
        }
    }

    async function insert_image_file(file)
    {
        if (!file || !file.type || !file.type.startsWith('image/'))
        {
            return;
        }

        try
        {
            const data_url = await read_file_as_data_url(file);
            if (!data_url)
            {
                return;
            }
            const alt = escape_attr(file.name || '图片');

            if (state.current && state.current.kind === 'html')
            {
                if (state.script_edit)
                {
                    api.script_edit_insert_image(data_url).catch(() => {});
                    return;
                }
                const doc = get_external_doc();
                if (!doc || !doc.body)
                {
                    return;
                }
                ui.external_frame.focus();
                if (!state.external_range)
                {
                    place_external_caret_at_end(doc);
                }
                restore_external_selection(doc);
                doc.execCommand('insertHTML', false, `<figure><img src="${data_url}" alt="${alt}" style="max-width:100%"></figure><p><br></p>`);
                for (const image of doc.querySelectorAll('img'))
                {
                    image.setAttribute('draggable', 'false');
                }
                handle_external_input();
                return;
            }

            restore_selection();
            ui.note_body.focus();
            if (!state.last_range)
            {
                place_caret_at_end();
            }
            document.execCommand('insertHTML', false, `<figure><img src="${data_url}" alt="${alt}"></figure><p><br></p>`);
            normalize_images();
            handle_body_input();
            place_caret_at_end();
        }
        catch (err)
        {
            show_toast('插入图片失败：' + error_message(err));
        }
    }

    function place_external_caret_at_end(doc)
    {
        if (!doc || !doc.body)
        {
            return;
        }
        const range = doc.createRange();
        range.selectNodeContents(doc.body);
        range.collapse(false);
        const selection = doc.getSelection();
        if (!selection)
        {
            return;
        }
        selection.removeAllRanges();
        selection.addRange(range);
        state.external_range = range.cloneRange();
    }

    function handle_external_paste(event)
    {
        if (!state.current || state.current.kind !== 'html' || state.mode !== 'edit')
        {
            return;
        }
        const clipboard = event.clipboardData;
        if (!clipboard)
        {
            return;
        }

        const items = Array.from(clipboard.items || []);
        const image_item = items.find((item) => item.kind === 'file' && item.type.startsWith('image/'));
        if (image_item)
        {
            event.preventDefault();
            const file = image_item.getAsFile();
            if (file)
            {
                insert_image_file(file);
            }
            return;
        }

        const html = clipboard.getData('text/html');
        if (html)
        {
            event.preventDefault();
            const clean = sanitize_html(html);
            const doc = get_external_doc();
            if (!doc)
            {
                return;
            }
            ui.external_frame.focus();
            restore_external_selection(doc);
            doc.execCommand('insertHTML', false, clean);
            for (const image of doc.querySelectorAll('img'))
            {
                image.setAttribute('draggable', 'false');
            }
            handle_external_input();
        }
    }

    async function handle_external_drop(event)
    {
        if (!state.current || state.current.kind !== 'html' || state.mode !== 'edit')
        {
            return;
        }
        const files = Array.from(event.dataTransfer ? event.dataTransfer.files : [])
            .filter((file) => file.type && file.type.startsWith('image/'));
        if (files.length === 0)
        {
            return;
        }

        event.preventDefault();
        const doc = get_external_doc();
        if (!doc)
        {
            return;
        }
        const frame_rect = ui.external_frame.getBoundingClientRect();
        if (doc.caretRangeFromPoint)
        {
            const range = doc.caretRangeFromPoint(event.clientX - frame_rect.left, event.clientY - frame_rect.top);
            if (range && doc.body.contains(range.commonAncestorContainer))
            {
                const selection = doc.getSelection();
                selection.removeAllRanges();
                selection.addRange(range);
                state.external_range = range.cloneRange();
            }
        }

        for (const file of files)
        {
            await insert_image_file(file);
        }
    }

    function handle_external_click(event)
    {
        hide_row_menu();
        if (!state.current || state.current.kind !== 'html')
        {
            return;
        }
        const image = event.target.closest('img');
        if (image)
        {
            event.preventDefault();
            select_image(image);
            return;
        }

        const anchor = event.target.closest('a');
        if (anchor)
        {
            const href = anchor.getAttribute('href');
            event.preventDefault();
            if (href && (event.ctrlKey || event.metaKey))
            {
                api.open_external(href);
            }
            return;
        }
        clear_image_selection();
    }

    function handle_external_keydown(event)
    {
        if (state.selected_image && (event.key === 'Delete' || event.key === 'Backspace'))
        {
            event.preventDefault();
            remove_selected_image();
            return;
        }

        const mod = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();

        if (mod && key === 's')
        {
            event.preventDefault();
            save_now({ force: true }).catch(() => {});
            return;
        }
        if (mod && key === 'n')
        {
            event.preventDefault();
            prompt_new_file();
            return;
        }
        if (mod && key === 'f')
        {
            event.preventDefault();
            ui.search_input.focus();
            ui.search_input.select();
            return;
        }
        if (event.key === 'Escape')
        {
            hide_row_menu();
            clear_image_selection();
        }
    }

    function read_file_as_data_url(file)
    {
        return new Promise((resolve, reject) =>
        {
            const reader = new FileReader();
            reader.onload = () =>
            {
                resolve(typeof reader.result === 'string' ? reader.result : '');
            };
            reader.onerror = () =>
            {
                reject(reader.error || new Error('读取图片失败'));
            };
            reader.readAsDataURL(file);
        });
    }

    function normalize_images()
    {
        for (const image of ui.note_body.querySelectorAll('img'))
        {
            image.setAttribute('draggable', 'false');
        }
    }

    function handle_editor_click(event)
    {
        const image = event.target.closest('img');
        if (image && ui.note_body.contains(image))
        {
            event.preventDefault();
            select_image(image);
            return;
        }

        const anchor = event.target.closest('a');
        if (anchor && (event.ctrlKey || event.metaKey))
        {
            const href = anchor.getAttribute('href');
            if (href)
            {
                event.preventDefault();
                api.open_external(href);
            }
        }
    }

    function handle_editor_keydown(event)
    {
        if (!state.selected_image)
        {
            return;
        }
        if (event.key === 'Delete' || event.key === 'Backspace')
        {
            event.preventDefault();
            remove_selected_image();
        }
    }

    function select_image(image)
    {
        clear_image_selection();
        state.selected_image = image;
        image.classList.add('hn-selected');
        position_image_toolbar();    }
    function clear_image_selection()
    {
        if (state.selected_image)
        {
            state.selected_image.classList.remove('hn-selected');
        }
        state.selected_image = null;
        ui.image_toolbar.hidden = true;
    }

    function position_image_toolbar()
    {
        const image = state.selected_image;
        if (!image)
        {
            clear_image_selection();
            return;
        }

        let rect = null;
        if (state.current && state.current.kind === 'html')
        {
            const doc = get_external_doc();
            if (!doc || !doc.body || !doc.body.contains(image))
            {
                clear_image_selection();
                return;
            }
            const frame_rect = ui.external_frame.getBoundingClientRect();
            const image_rect = image.getBoundingClientRect();
            rect = {
                left: frame_rect.left + image_rect.left,
                top: frame_rect.top + image_rect.top,
                width: image_rect.width,
                height: image_rect.height,
                bottom: frame_rect.top + image_rect.bottom,
            };
        }
        else
        {
            if (!ui.note_body.contains(image))
            {
                clear_image_selection();
                return;
            }
            rect = image.getBoundingClientRect();
        }

        if (rect.bottom < 40 || rect.top > window.innerHeight - 10)
        {
            ui.image_toolbar.hidden = true;
            return;
        }

        ui.image_toolbar.hidden = false;
        const toolbar_rect = ui.image_toolbar.getBoundingClientRect();
        let left = rect.left + rect.width / 2 - toolbar_rect.width / 2;
        left = Math.max(8, Math.min(left, window.innerWidth - toolbar_rect.width - 8));
        let top = rect.top - toolbar_rect.height - 8;
        if (top < 8)
        {
            top = rect.bottom + 8;
        }

        ui.image_toolbar.style.left = `${Math.round(left)}px`;
        ui.image_toolbar.style.top = `${Math.round(top)}px`;
    }

    function notify_current_editor_input()
    {
        if (state.current && state.current.kind === 'html')
        {
            handle_external_input();
        }
        else
        {
            handle_body_input();
        }
    }

    const MARKDOWN_RULES = [
        { pattern: /^(#{1,3})\s$/, block: (match) => '<h' + match[1].length + '>' },
        { pattern: /^(>)\s$/, block: () => '<blockquote>' },
        { pattern: /^`{3}$/, block: () => '<pre>' },
        { pattern: /^([-*])\s$/, list: 'insertUnorderedList' },
    ];

    function caret_at_block_end(doc, block, range)
    {
        const probe = doc.createRange();
        probe.selectNodeContents(block);
        try
        {
            probe.setEnd(range.startContainer, range.startOffset);
        }
        catch (err)
        {
            return false;
        }
        return probe.toString().length === (block.textContent || '').length;
    }

    function maybe_convert_markdown(doc, root)
    {
        if (state.markdown_busy || !doc || !root)
        {
            return false;
        }
        const selection = doc.getSelection();
        if (!selection || selection.rangeCount === 0 || !selection.isCollapsed)
        {
            return false;
        }
        const range = selection.getRangeAt(0);
        const node = range.startContainer;
        const element = node ? (node.nodeType === 1 ? node : node.parentElement) : null;
        if (!element || !root.contains(element))
        {
            return false;
        }
        const block = element.closest('p, div, h1, h2, h3, h4, h5, h6, blockquote, pre');
        if (!block || block === root || !root.contains(block))
        {
            return false;
        }
        const text = block.textContent || '';
        for (const rule of MARKDOWN_RULES)
        {
            const match = rule.pattern.exec(text);
            if (!match || !caret_at_block_end(doc, block, range))
            {
                continue;
            }
            state.markdown_busy = true;
            try
            {
                block.textContent = '';
                const caret = doc.createRange();
                caret.selectNodeContents(block);
                caret.collapse(true);
                selection.removeAllRanges();
                selection.addRange(caret);
                if (rule.list)
                {
                    doc.execCommand(rule.list, false, null);
                }
                else
                {
                    doc.execCommand('formatBlock', false, rule.block(match));
                }
            }
            catch (err)
            {
                /* 转换失败时保留原文 */
            }
            state.markdown_busy = false;
            return true;
        }
        return false;
    }

    function current_table_context(doc)
    {
        const selection = doc.getSelection();
        if (!selection || selection.rangeCount === 0 || !selection.anchorNode)
        {
            return null;
        }
        const node = selection.anchorNode;
        const element = node.nodeType === 1 ? node : node.parentElement;
        const cell = element ? element.closest('td, th') : null;
        if (!cell)
        {
            return null;
        }
        const table = cell.closest('table');
        if (!table)
        {
            return null;
        }
        return { cell: cell, row: cell.parentElement, table: table };
    }

    function build_table_markup(rows, cols)
    {
        const parts = ['<table><thead><tr>'];
        for (let column = 0; column < cols; column += 1)
        {
            parts.push('<th>列 ' + (column + 1) + '</th>');
        }
        parts.push('</tr></thead><tbody>');
        for (let row = 1; row < rows; row += 1)
        {
            parts.push('<tr>');
            for (let column = 0; column < cols; column += 1)
            {
                parts.push('<td><br></td>');
            }
            parts.push('</tr>');
        }
        parts.push('</tbody></table><p><br></p>');
        return parts.join('');
    }

    function place_caret_in(doc, element)
    {
        try
        {
            const range = doc.createRange();
            range.selectNodeContents(element);
            range.collapse(true);
            const selection = doc.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
        }
        catch (err)
        {
            /* 无法定位光标时忽略 */
        }
    }

    function fill_row_cells(doc, source_row, target_row)
    {
        const count = source_row.cells.length;
        const header = !!source_row.parentElement && source_row.parentElement.tagName === 'THEAD';
        for (let index = 0; index < count; index += 1)
        {
            const cell = doc.createElement(header ? 'th' : 'td');
            cell.innerHTML = '<br>';
            target_row.appendChild(cell);
        }
    }

    function run_table_action(doc, action)
    {
        const context = current_table_context(doc);
        if (!context)
        {
            return false;
        }
        const table = context.table;
        if (action === 'row-above' || action === 'row-below')
        {
            const index = context.row.rowIndex + (action === 'row-below' ? 1 : 0);
            const inserted = table.insertRow(index);
            fill_row_cells(doc, context.row, inserted);
            place_caret_in(doc, inserted.cells[0] || inserted);
            return true;
        }
        if (action === 'col-left' || action === 'col-right')
        {
            const index = context.cell.cellIndex + (action === 'col-right' ? 1 : 0);
            for (const each of Array.from(table.rows))
            {
                const header = !!each.parentElement && each.parentElement.tagName === 'THEAD';
                const inserted = doc.createElement(header ? 'th' : 'td');
                inserted.innerHTML = '<br>';
                each.insertBefore(inserted, each.cells[index] || null);
            }
            return true;
        }
        if (action === 'row-delete')
        {
            if (table.rows.length <= 1)
            {
                table.remove();
                return true;
            }
            table.deleteRow(context.row.rowIndex);
            return true;
        }
        if (action === 'col-delete')
        {
            const index = context.cell.cellIndex;
            const total = table.rows.length ? table.rows[0].cells.length : 0;
            if (total <= 1)
            {
                table.remove();
                return true;
            }
            for (const each of Array.from(table.rows))
            {
                if (each.cells[index])
                {
                    each.deleteCell(index);
                }
            }
            return true;
        }
        if (action === 'table-delete')
        {
            table.remove();
            return true;
        }
        return false;
    }

    async function insert_table_dialog()
    {
        const result = await open_modal({
            title: '插入表格',
            description: '输入行数与列数，例如 3×4。第一行会作为表头。',
            input_value: '3×3',
            placeholder: '3×3',
            confirm_text: '插入',
        });
        if (!result.confirmed)
        {
            return;
        }
        const match = /(\d{1,2})\s*[x×*,\s]\s*(\d{1,2})/i.exec(String(result.value || '').trim());
        if (!match)
        {
            show_toast('表格尺寸格式应为 3×3');
            return;
        }
        const rows = Math.min(20, Math.max(1, Number(match[1])));
        const cols = Math.min(12, Math.max(1, Number(match[2])));
        if (state.current.kind === 'html' && state.script_edit)
        {
            api.script_edit_table({ action: 'insert', rows: rows, cols: cols }).catch(() => {});
            return;
        }
        const markup = build_table_markup(rows, cols);
        if (state.current.kind === 'html')
        {
            const doc = get_external_doc();
            if (!doc)
            {
                return;
            }
            ui.external_frame.focus();
            restore_external_selection(doc);
            const selection = doc.getSelection();
            if (!selection || selection.rangeCount === 0)
            {
                place_external_caret_at_end(doc);
            }
            try
            {
                doc.execCommand('insertHTML', false, markup);
            }
            catch (err)
            {
                /* 插入失败时忽略 */
            }
            handle_external_input();
            update_external_toolbar_state();
            return;
        }
        restore_selection();
        ui.note_body.focus();
        try
        {
            document.execCommand('insertHTML', false, markup);
        }
        catch (err)
        {
            /* 插入失败时忽略 */
        }
        handle_body_input();
        update_toolbar_state();
    }

    function handle_table_action(action)
    {
        if (!state.current || state.mode !== 'edit' || !action)
        {
            return;
        }
        if (action === 'insert')
        {
            insert_table_dialog().catch((err) =>
            {
                show_toast('插入表格失败：' + error_message(err));
            });
            return;
        }
        if (state.current.kind === 'html' && state.script_edit)
        {
            api.script_edit_table({ action: action }).catch(() => {});
            return;
        }
        if (state.current.kind === 'html')
        {
            const doc = get_external_doc();
            if (!doc)
            {
                return;
            }
            ui.external_frame.focus();
            restore_external_selection(doc);
            if (!run_table_action(doc, action))
            {
                show_toast('请先把光标放到表格单元格内');
                return;
            }
            handle_external_input();
            update_external_toolbar_state();
            return;
        }
        restore_selection();
        ui.note_body.focus();
        if (!run_table_action(document, action))
        {
            show_toast('请先把光标放到表格单元格内');
            return;
        }
        handle_body_input();
        update_toolbar_state();
    }

    function handle_image_action(action)
    {
        const image = state.selected_image;
        if (!image)
        {
            return;
        }

        if (action === 'delete')
        {
            remove_selected_image();
            return;
        }

        image.style.display = 'block';
        if (action === 'left')
        {
            image.style.marginLeft = '0';
            image.style.marginRight = 'auto';
        }
        else if (action === 'center')
        {
            image.style.marginLeft = 'auto';
            image.style.marginRight = 'auto';
        }
        else if (action === 'right')
        {
            image.style.marginLeft = 'auto';
            image.style.marginRight = '0';
        }
        notify_current_editor_input();
        position_image_toolbar();
    }

    function remove_selected_image()
    {
        const image = state.selected_image;
        if (!image)
        {
            return;
        }
        const figure = image.parentElement;
        if (figure && figure.tagName === 'FIGURE' && figure.querySelectorAll('img').length === 1)
        {
            figure.remove();
        }
        else
        {
            image.remove();
        }
        clear_image_selection();
        notify_current_editor_input();
    }

    async function add_link()
    {
        if (!state.current || state.mode !== 'edit')
        {
            return;
        }
        if (state.current.kind === 'html')
        {
            if (state.script_edit)
            {
                const result = await open_modal({
                    title: '添加链接',
                    description: '输入网址，链接会应用到选中的文字；未选中文字时会直接插入链接。',
                    input_value: 'https://',
                    placeholder: 'https://example.com',
                    confirm_text: '完成',
                });
                if (!result.confirmed)
                {
                    return;
                }
                const url = normalize_url(result.value);
                if (!url)
                {
                    show_toast('请输入有效的网址');
                    return;
                }
                const collapsed = !state.script_selection || state.script_selection.collapsed !== false;
                if (collapsed)
                {
                    await api.script_edit_command('insertHTML', `<a href="${escape_attr(url)}">${escape_html(url)}</a>`);
                }
                else
                {
                    await api.script_edit_command('createLink', url);
                }
                return;
            }
            const doc = get_external_doc();
            if (!doc || !doc.body)
            {
                return;
            }
            ui.external_frame.focus();
            restore_external_selection(doc);
            const frame_selection = doc.getSelection();
            let saved_range = null;
            if (frame_selection && frame_selection.rangeCount > 0 && doc.body.contains(frame_selection.anchorNode))
            {
                saved_range = frame_selection.getRangeAt(0).cloneRange();
            }

            const result = await open_modal({
                title: '添加链接',
                description: '输入网址，链接会应用到选中的文字；未选中文字时会直接插入链接。',
                input_value: 'https://',
                placeholder: 'https://example.com',
                confirm_text: '完成',
            });
            if (!result.confirmed)
            {
                return;
            }

            const url = normalize_url(result.value);
            if (!url)
            {
                show_toast('请输入有效的网址');
                return;
            }

            ui.external_frame.focus();
            const selection = doc.getSelection();            if (saved_range)
            {                selection.removeAllRanges();
                selection.addRange(saved_range);
            }
            else
            {
                place_external_caret_at_end(doc);
            }

            if (selection.isCollapsed)
            {
                doc.execCommand('insertHTML', false, `<a href="${escape_attr(url)}">${escape_html(url)}</a>`);
            }
            else
            {
                doc.execCommand('createLink', false, url);
            }
            handle_external_input();
            return;
        }

        restore_selection();
        const selection = window.getSelection();
        let saved_range = null;
        if (selection && selection.rangeCount > 0 && ui.note_body.contains(selection.anchorNode))
        {
            saved_range = selection.getRangeAt(0).cloneRange();
        }

        const result = await open_modal({
            title: '添加链接',
            description: '输入网址，链接会应用到选中的文字；未选中文字时会直接插入链接。',
            input_value: 'https://',
            placeholder: 'https://example.com',
            confirm_text: '完成',
        });
        if (!result.confirmed)
        {
            return;
        }

        const url = normalize_url(result.value);
        if (!url)
        {
            show_toast('请输入有效的网址');
            return;
        }

        if (saved_range)
        {
            selection.removeAllRanges();
            selection.addRange(saved_range);
        }
        else
        {
            place_caret_at_end();
        }
        ui.note_body.focus();

        if (selection.isCollapsed)
        {
            document.execCommand('insertHTML', false, `<a href="${escape_attr(url)}">${escape_html(url)}</a>`);
        }
        else
        {
            document.execCommand('createLink', false, url);
        }
        handle_body_input();
    }

    function normalize_url(value)
    {
        let url = String(value || '').trim();
        if (!url)
        {
            return '';
        }
        if (/^mailto:/i.test(url))
        {
            return url;
        }
        if (!/^[a-z][a-z0-9+.-]*:/i.test(url))
        {
            url = 'https://' + url;
        }
        try
        {
            const parsed = new URL(url);
            if (!['http:', 'https:', 'mailto:'].includes(parsed.protocol))
            {
                return '';
            }
            return url;
        }
        catch (err)
        {
            return '';
        }
    }

    function focus_note_start()
    {
        ui.note_body.focus();
        const range = document.createRange();
        range.selectNodeContents(ui.note_body);
        range.collapse(true);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        state.last_range = range.cloneRange();
    }

    function focus_current_editor()
    {
        if (state.mode === 'browse')
        {
            api.browse_focus().catch(() => {});
            return;
        }
        if (state.current && state.current.kind === 'html')
        {
            if (state.script_edit)
            {
                api.script_edit_focus().catch(() => {});
                return;
            }
            ui.external_frame.focus();
            const doc = get_external_doc();
            if (doc && doc.body)
            {
                place_external_caret_at_end(doc);
            }
            return;
        }
        focus_note_start();
    }

    function place_caret_at_end()
    {
        const range = document.createRange();
        range.selectNodeContents(ui.note_body);
        range.collapse(false);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        state.last_range = range.cloneRange();
    }

    function handle_document_keydown(event)
    {
        if (!ui.drawio_panel.hidden && event.key === 'Escape')
        {
            event.preventDefault();
            close_drawio_panel();
            return;
        }
        if (!ui.modal_overlay.hidden)
        {
            if (event.key === 'Escape')
            {
                event.preventDefault();
                finish_modal(false);
            }
            else if (event.key === 'Enter')
            {
                event.preventDefault();
                finish_modal(true);
            }
            return;
        }

        const mod = event.ctrlKey || event.metaKey;
        const key = event.key.toLowerCase();

        if (mod && key === 's')
        {
            event.preventDefault();
            save_now({ force: true }).catch(() => {});
            return;
        }
        if (mod && key === 'n')
        {
            event.preventDefault();
            prompt_new_file();
            return;
        }
        if (mod && key === 'f')
        {
            event.preventDefault();
            ui.search_input.focus();
            ui.search_input.select();
            return;
        }
        if (event.key === 'Escape')
        {
            hide_row_menu();
            clear_image_selection();
        }
    }

    function open_modal(options)
    {
        const opts = options || {};
        ui.modal_title.textContent = opts.title || '';
        ui.modal_desc.textContent = opts.description || '';
        ui.modal_confirm.textContent = opts.confirm_text || '确定';
        ui.modal_confirm.classList.toggle('danger', !!opts.danger);
        ui.modal_cancel.hidden = !!opts.hide_cancel;

        const contact_email = typeof opts.contact_email === 'string' ? opts.contact_email : '';
        ui.modal_contact.hidden = !contact_email;
        ui.modal_contact.dataset.email = contact_email;

        const has_input = typeof opts.input_value === 'string';
        ui.modal_field.hidden = !has_input;
        ui.modal_input.value = has_input ? opts.input_value : '';
        ui.modal_input.placeholder = opts.placeholder || '';
        ui.modal_overlay.hidden = false;
        if (state.mode === 'browse')
        {
            hide_browse_view();
        }
        else if (is_script_edit_active())
        {
            api.browse_hide().catch(() => {});
        }

        return new Promise((resolve) =>
        {
            state.modal_resolver = resolve;
            window.setTimeout(() =>
            {
                if (has_input)
                {
                    ui.modal_input.focus();
                    ui.modal_input.select();
                }
                else
                {
                    ui.modal_confirm.focus();
                }
            }, 0);
        });
    }

    function finish_modal(confirmed)
    {
        if (ui.modal_overlay.hidden)
        {
            return;
        }
        const resolver = state.modal_resolver;
        const value = ui.modal_input.value;
        state.modal_resolver = null;
        ui.modal_overlay.hidden = true;
        if (state.mode === 'browse')
        {
            show_browse_view();
        }
        else if (is_script_edit_active())
        {
            show_scripted_view();
        }
        if (resolver)
        {
            resolver({ confirmed: confirmed, value: value });
        }
    }

    function sanitize_html(html)
    {
        if (typeof html !== 'string' || html.length === 0)
        {
            return '';
        }

        const doc = new DOMParser().parseFromString('<!DOCTYPE html><html><body></body></html>', 'text/html');
        doc.body.innerHTML = html;
        const root = doc.body;

        root.querySelectorAll(BLOCK_SELECTOR).forEach((node) =>
        {
            node.remove();
        });

        for (const element of root.querySelectorAll('*'))
        {
            for (const attribute of Array.from(element.attributes))
            {
                const name = attribute.name.toLowerCase();
                const value = attribute.value;

                if (name.startsWith('on'))
                {
                    element.removeAttribute(attribute.name);
                    continue;
                }
                if (name === 'id' || name === 'class')
                {
                    element.removeAttribute(attribute.name);
                    continue;
                }
                if (name === 'contenteditable' || name === 'spellcheck' || name === 'autofocus' || name === 'srcset')
                {
                    element.removeAttribute(attribute.name);
                    continue;
                }
                if ((name === 'href' || name === 'src' || name === 'xlink:href') && /^\s*(javascript|vbscript|data:text\/html)/i.test(value))
                {
                    element.removeAttribute(attribute.name);
                    continue;
                }
                if (name === 'style' && /expression\s*\(|javascript:/i.test(value))
                {
                    element.removeAttribute(attribute.name);
                }
            }
        }

        return root.innerHTML;
    }

    function escape_html(value)
    {
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function escape_attr(value)
    {
        return escape_html(value).replace(/`/g, '&#96;');
    }

    function show_toast(message)
    {
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.textContent = message;
        ui.toast_stack.appendChild(toast);
        window.setTimeout(() =>
        {
            toast.remove();
        }, 3200);
    }

    function error_message(err)
    {
        if (!err)
        {
            return '未知错误';
        }
        const message = String(err.message || err);
        return message.replace(/^Error invoking remote method '[^']+':\s*(Error:\s*)?/, '');
    }
})();