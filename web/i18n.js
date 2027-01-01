(() => {
  'use strict';

  const I18N = {
    en: {
      // Menus
      menu_file: 'File',
      menu_tracking: 'Tracking',
      menu_media: 'Media',
      menu_analytics: 'Analytics',
      menu_options: 'Options',
      menu_help: 'Help',
      dd_backup_now: 'Create Backup Now',
      dd_export_web: 'Export Web-JSON (iPhone/Browser)...',
      dd_import_web: 'Import / Merge Web-JSON...',
      dd_lan_sync: 'Wi-Fi QR Transfer (PC ↔ iPhone)...',
      dd_export_csv: 'Export as CSV (Excel/Numbers)...',
      dd_export_html: 'Export HTML Showcase (Share)...',
      dd_export_zip: 'Media-ZIP Full Backup...',
      dd_open_data: 'Open Data Folder',
      dd_open_backups: 'Open Backup Folder',
      dd_quit: 'Quit',
      dd_link_exe: 'Link Game Process (.exe)...',
      dd_scanner: 'Scan PC Games (Multi-Launcher)...',
      dd_pause_tracking: 'Pause Tracking',
      dd_resume_tracking: 'Resume Tracking',
      dd_tracker_settings: 'Tracker & Ignored Processes...',
      dd_gallery: 'Screenshot Gallery',
      dd_open_media: 'Open Screenshots Folder',
      dd_cache_covers: 'Cache All Covers Locally',
      dd_shot_settings: 'Screenshot Settings...',
      dd_an_overview: 'Rhythm & Heatmaps',
      dd_an_yoy: 'Year-over-Year (YoY)',
      dd_an_timeline: 'Edit Session Timeline',
      dd_an_wrapped: 'GameTracker Wrapped (PNG)',
      dd_opt_general: 'Themes, Language, Scaling & API',
      dd_opt_storage: 'Storage Location & Backups',
      dd_opt_health: 'Data Health Check',
      dd_cmd_palette: 'Quick Search & Commands',
      dd_about_help: 'About, README & Changelog',
      dd_readme: 'README / User Guide',
      dd_changelog: 'Changelog',

      // Sidebar & Header
      btn_add_game: '+ Add Game',
      nav_library: 'Library',
      nav_backlog: 'Backlog',
      nav_casino: 'Casino',
      nav_stats: 'Stats',
      nav_analytics: 'Session Analytics',
      nav_gallery: 'Gallery',
      nav_goty: 'GOTY Hall of Fame',
      nav_settings: 'Settings',
      quick_search: 'Quick Search',

      // Statuses & Units
      status_Active: 'Active',
      status_Backlog: 'Backlog',
      status_Completed: 'Completed',
      status_Dropped: 'Dropped',
      unit_y: 'y',
      unit_d: 'd',
      unit_h: 'h',
      unit_min: 'min',
      lbl_paid: 'Paid',
      lbl_free: 'Free',
      lbl_unrated: 'Unrated',
      lbl_rated: 'rated',
      lbl_all: 'All',
      lbl_other: 'Other',
      lbl_uncategorized: 'Uncategorized',

      // KPIs
      kpi_playtime: 'Overall Playtime',
      kpi_games: 'Games',
      kpi_spent: 'Total Spent',
      kpi_eur_h: 'Avg €/h (Paid)',
      kpi_rating: 'Avg Rating',
      kpi_avg_paid: 'avg paid',
      kpi_h_paid: 'h paid',

      // Library & Backlog Filters / Sort
      ph_lib_search: 'Search title, genre, launcher, #tag, notes...',
      ph_bl_search: 'Search backlog games...',
      ph_combo_search: 'Type to filter...',
      opt_all_launchers: 'All Launchers',
      opt_all_genres: 'All Genres',
      opt_all_primary_genres: 'All Primary Genres',
      opt_all_games: 'All Games',
      opt_all_prices: 'All Prices',
      opt_paid_only: 'Paid Only',
      opt_free_only: 'Free Only',
      sort_lastPlayed_desc: 'Last Played ↓',
      sort_hours_desc: 'Playtime ↓',
      sort_hours_asc: 'Playtime ↑',
      sort_rating_desc: 'Rating ↓',
      sort_price_desc: 'Price ↓',
      sort_price_asc: 'Price ↑',
      sort_eurPerHour_asc: 'Best Value (€/h) ↑',
      sort_title_asc: 'Title A–Z',
      sort_releaseYear_desc: 'Release Year ↓',
      sort_releaseYear_asc: 'Release Year ↑',
      sort_estimatedHours_asc: 'Est. Length (HLTB) ↑',
      sort_estimatedHours_desc: 'Est. Length (HLTB) ↓',
      chk_100: '🏆 100%',
      chk_endless: '♾️ Endless',
      chk_goty: 'GOTY',
      chk_unrated: 'Unrated',
      chk_missing_meta: 'Missing Meta',
      btn_reset: 'Reset',
      btn_select_all_visible: 'Select All Visible',
      btn_apply: 'Apply',
      btn_delete: 'Delete',
      btn_done: 'Done',
      btn_save: 'Save',
      btn_cancel: 'Cancel',
      btn_close: 'Close',
      btn_edit: 'Edit',
      btn_today: 'Today',
      btn_add: 'Add',
      btn_set: 'Set',
      btn_open_folder: 'Open Folder',
      batch_selected: '{n} selected',
      batch_set_status: 'Set status...',
      batch_add_genre: 'Add genre...',
      batch_set_launcher: 'Set launcher...',
      msg_no_games_filter: 'No games match your current filter.',
      msg_no_backlog: 'No games in your backlog.',
      backlog_title: 'Backlog Games',
      backlog_value: '{v} € in backlog',

      // Detail Panel
      dp_empty: 'Select a game on the left or click + Add Game in the top right.',
      dp_left_off: 'Where I Left Off',
      dp_playtime: 'Playtime',
      dp_est: 'Est',
      dp_price_value: 'Price & Value',
      dp_last_played: 'Last Played',
      dp_release_date: 'Release Date',
      dp_completed_date: 'Completed Date',
      dp_tracker_timer: 'Auto-Tracker & Stopwatch',
      dp_no_exe: 'No .exe linked',
      dp_link_exe: '+ Link .exe',
      dp_console_timer: '▶ Console Timer',
      dp_stop_timer: '⏹ Stop Timer',
      dp_screenshots: 'Screenshots',
      dp_no_shots: 'No screenshots yet (press Win+Shift+S while playing).',
      dp_recent_sessions: 'Recent Sessions',
      dp_add_manual: '+ Add Manual',
      dp_no_sessions: 'No sessions recorded yet.',
      dp_notes_checklist: 'Notes & Checklist',
      dp_clear_banner: '✕ Banner',
      dp_all_link: 'All ▸',

      // Edit Modal
      edit_add_title: 'Add Game',
      edit_edit_title: 'Edit Game',
      lbl_title_search: 'Title & Online Search',
      ph_game_title: 'Game title...',
      btn_search: 'Search',
      lbl_status: 'Status',
      lbl_release_date: 'Release Date',
      lbl_playtime_h: 'Playtime (Hours)',
      lbl_est_length: 'Estimated Length (h, Main+Extras)',
      btn_auto_hltb: '⏱️ Fetch HLTB',
      lbl_rating_1_10: 'Rating (1–10, blank = Unrated)',
      lbl_last_played: 'Last Played',
      lbl_completed_at: 'Completed Date',
      lbl_cover_url: 'Cover URL',
      lbl_is100: '🏆 100% / Platinum Completed',
      lbl_isEndless: '♾️ Endless / Live-Service Game (excluded from completion rate)',
      lbl_genres_hint: 'Genres (click a genre to set ★ Primary)',
      ph_add_genre: 'Add genre...',
      lbl_copies: 'Copies / Purchases (Launcher & Price €)',
      btn_add_copy: '+ Add Copy',
      lbl_notes_hint: 'Notes (Tip: use - [ ] for checklists & #Tags for filters)',
      ph_notes: 'DLCs, thoughts, #Coop, - [ ] Defeat boss...',

      // Casino
      casino_title: 'GameTracker Casino',
      casino_mode_wheel: '🎡 Deluxe Wheel',
      casino_mode_slots: '🎰 Slot Machine',
      casino_mode_cards: '🃏 Mystery Cards',
      casino_mode_royale: '💀 Battle Royale',
      casino_mode_dice: '🎲 3D Dice',
      casino_pool_backlog: 'Backlog Only',
      casino_pool_unplayed: 'Unplayed (0h)',
      casino_pool_active: 'Active',
      casino_pool_all: 'All Games',
      casino_pool_filter: 'Library Filter',
      casino_pool_manual: 'Manual Picks',
      casino_weight_fair: '⚖️ Fair (Equal)',
      casino_weight_moneypit: '💸 Money Pit Boost',
      casino_weight_dust: '🕸️ Dust Collector Boost',
      casino_weight_favs: '⭐ Favorites Boost',
      casino_weight_short: '⏱️ Short Game Boost',
      casino_len_all: 'Any Length',
      casino_len_short: 'Short (< 10h)',
      casino_len_med: 'Medium (10–25h)',
      casino_len_long: 'Long (25–50h)',
      casino_len_monster: 'Monster (50h+)',
      casino_blind: '❓ Blind Mode (???)',
      casino_confetti: '✨ Confetti',
      casino_hide_100: 'Hide 100%',
      casino_hide_endless: 'Hide Endless',
      casino_segments: 'Segments:',
      casino_spin: '🎡 SPIN THE WHEEL',
      casino_new_mix: '🔀 New Mix',
      casino_pick_manual: '📌 Pick Games',
      casino_slot_single: '1 Jackpot Winner',
      casino_slot_three: '3 Finalists',
      casino_pull_lever: '🎰 PULL LEVER',
      casino_cards_deal: '🃏 Deal New Cards',
      casino_cards_3: '3 Cards',
      casino_cards_5: '5 Cards',
      casino_cards_hint: 'Pick one glowing mystery card to reveal your fate — the rest will show what you missed!',
      casino_br_spin: '💀 SPIN KNOCKOUT',
      casino_br_auto: '⚡ Auto-Battle',
      casino_br_reset: '🔄 Reset Arena',
      casino_br_need2: 'Battle Royale needs at least 2 games in the pool.',
      casino_br_eliminated: 'Eliminated',
      casino_br_survivors: 'Survivors left: {n}',
      casino_br_winner: '👑 LAST SURVIVOR!',
      casino_dice_roll: '🎲 ROLL 3D DICE',
      casino_accept_play: '🚀 Accept & Play',
      casino_not_today: '🙅 Not Today',
      casino_show_lib: '🔎 Show in Library',
      casino_banned_title: 'Out for Today (Session Ban List):',
      casino_clear_bans: 'Restore All',
      casino_history_title: 'Recent Draws:',
      casino_no_pool: 'No games match your current Casino filters.',
      casino_finalists_pick: 'Choose your winner from the 3 Finalists (or send them to the Wheel!):',
      casino_send_to_wheel: '🎡 Send 3 to Wheel',
      casino_winner_empty: 'Pick a Casino table above and test your luck!',
      casino_manual_title: '📌 Manual Casino Candidates',
      casino_manual_hint: 'Select the specific games you are torn between (2–24 games):',

      // Stats & Analytics
      an_tab_overview: '📈 Rhythm & Heatmaps',
      an_tab_behavior: '🏆 Behavior & Records',
      an_tab_yoy: '⚖️ Year-over-Year (YoY)',
      an_tab_timeline: '🕒 Session Timeline',
      an_tab_wrapped: '✨ GameTracker Wrapped',
      an_range_all: 'All Time',
      an_range_today: 'Today',
      an_range_week: 'This Week',
      an_range_30d: 'Last 30 Days',
      an_range_thisYear: 'This Year',
      an_range_lastYear: 'Last Year',
      an_range_custom: 'Custom Range',
      an_day_all: 'All Days',
      an_day_weekday: 'Weekdays (Mon–Fri)',
      an_day_weekend: 'Weekends (Sat–Sun)',

      // Settings Tabs
      set_tab_general: '🎨 Appearance & API',
      set_tab_sync: '🔄 Sync, QR & Export',
      set_tab_tracking: '🎯 Tracking & Scanner',
      set_tab_media: '📸 Screenshots & Covers',
      set_tab_storage: '📂 Storage & Backups',
      set_tab_health: '🩺 Health Check',
      set_themes_title: '🎨 Design Templates (5 Themes)',
      set_density_lbl: 'UI Scaling / Density',
      set_lang_lbl: 'Language / Sprache',
      set_density_compact: 'Compact (more content)',
      set_density_normal: 'Normal (default)',
      set_density_large: 'Large (comfortable)',
      set_rawg_title: '🔑 RAWG API, Metadata & HowLongToBeat',
      set_hltb_desc: 'Automatically fills missing Estimated Lengths (Main + Extras) from HowLongToBeat with RAWG as fallback. Manual values are never overwritten.',
      btn_fill_hltb_batch: '⏱️ Fill Missing HLTB Estimates',
      btn_fill_meta_batch: '✨ Fill Missing Metadata',
      btn_stop: 'Stop',

      // Help Modal Tabs
      help_title: 'ℹ️ Help, README & Changelog',
      help_tab_info: 'ℹ️ System & Logs',
      help_tab_readme: '📖 README / Guide',
      help_tab_changelog: '📝 Changelog',

      // Toasts & Common Messages
      toast_saved: 'Saved',
      toast_note_saved: 'Note saved',
      toast_settings_saved: 'Settings saved',
      toast_undo_done: 'Change undone',
      toast_hltb_found: 'HLTB estimate found: {h} h ({src})',
      toast_hltb_none: 'No HLTB / RAWG estimate found for this title.',
      toast_accept_play: 'Accepted! {t} is now Active and set to Today.',
      // v6.2 Modern Settings & New Options
      nav_help_docs: 'Help & Docs',
      set_saved: 'Saved ✓',
      set_cat_appearance: 'Appearance & General',
      set_cat_tracking: 'Tracking & Launchers',
      set_cat_metadata: 'Metadata, HLTB & Media',
      set_cat_sync: 'Sync, Export & Backups',
      set_cat_maintenance: 'Maintenance & Danger Zone',
      set_cat_help: 'Help, README & Logs',
      set_currency_lbl: 'Currency Symbol',
      set_currency_desc: 'Displayed across Library, Stats, Casino, CSV & HTML exports.',
      set_startview_lbl: 'Default Startup View',
      set_startview_desc: 'Choose which screen opens automatically when launching the app.',
      set_hltb_metric_lbl: 'HLTB Target Length',
      set_hltb_metric_desc: 'Which HowLongToBeat estimate to store (falls back cleanly if 0).',
      hltb_main_extra: 'Main + Extras (Default)',
      hltb_main: 'Main Story',
      hltb_completionist: 'Completionist (100%)',
      set_cover_cache_clear: '🗑️ Clear Cache',
      set_reset_settings_title: 'Reset Settings to Defaults',
      set_reset_settings_desc: 'Restores theme, language, density, currency, and tracker defaults. Your games, sessions, GOTY, and screenshots stay untouched.',
      btn_reset_settings: '↩️ Reset Settings',
      set_quit_app: '✕ Quit GameTracker PC',
      set_ignored_add_ph: 'Add process (e.g. launcher.exe)...',
      set_casino_prefs_title: '🎰 Casino Preferences',
      set_casino_sound_lbl: 'Casino Sound Effects',
      set_casino_sound_desc: 'Web-Audio synth sounds for Wheel pins, Slot reels, Cards, and Jackpot.',
      set_casino_confetti_lbl: 'Jackpot Confetti Burst',
      set_casino_confetti_desc: 'Show celebratory confetti particles when a winner is drawn.',
      // v6.3 Full Settings i18n & New Features
      set_themes_6_title: '🎨 Design Templates (6 Themes)',
      set_accent_lbl: 'Accent Color Override',
      set_accent_desc: 'Optionally override the active theme accent (e.g. OLED + Mako or Rado + Gold).',
      accent_auto: 'Theme Default',
      accent_mako: 'Mako',
      accent_blue: 'Blue',
      accent_cyan: 'Cyan',
      accent_gold: 'Gold',
      accent_green: 'Green',
      accent_purple: 'Purple',
      accent_orange: 'Orange',
      accent_red: 'Red',
      set_lang_desc: 'First launch defaults to English; switches UI, Tray, notifications & exports live.',
      set_density_desc: 'Adjust spacing and font scale for 1080p, 1440p, or 4K monitors.',
      set_playtime_fmt_lbl: 'Playtime Format',
      set_playtime_fmt_desc: 'Display hours as decimals (125.5 h) or hours & minutes (125h 30m).',
      pt_fmt_decimal: 'Decimal Hours (125.5 h)',
      pt_fmt_hm: 'Hours & Minutes (125h 30m)',
      set_search_ph: 'Search settings...',
      set_search_empty: 'No settings match your search.',
      sidebar_collapse: 'Collapse',
      sidebar_expand: 'Expand',

      set_win_title: '🖥️ Windows & System Tray',
      set_win_autostart_lbl: 'Start with Windows',
      set_win_autostart_desc: 'Launches automatically in the current user account (no admin rights needed).',
      set_win_startmin_lbl: 'Start minimized to System Tray',
      set_win_startmin_desc: 'Opens silently in the background taskbar tray.',
      set_win_minclose_lbl: 'Minimize to System Tray on Close (“×”)',
      set_win_minclose_desc: 'Keeps Auto-Tracker and Win+Shift+S watcher alive when closing the window.',
      set_win_notif_lbl: 'Session Notifications',
      set_win_notif_desc: 'Show a Windows toast when a tracked game session is saved.',
      set_win_notifshot_lbl: 'Screenshot Notifications',
      set_win_notifshot_desc: 'Show a Windows toast when Win+Shift+S is captured into a game.',

      set_tracker_title: '🎯 Standby-Safe Auto-Tracker',
      set_tracker_autostatus_lbl: 'Auto-Status (Backlog → Active)',
      set_tracker_autostatus_desc: 'Automatically switches a Backlog game to Active when its process starts.',
      set_tracker_minsess_lbl: 'Minimum Session Length (min)',
      set_tracker_minsess_desc: 'Sessions shorter than this threshold are ignored (e.g. quick update checks).',
      set_tracker_poll_lbl: 'Process Poll Interval (sec)',
      set_tracker_poll_desc: 'Read-only check frequency. Standby/sleep jumps are clamped automatically.',
      set_tracker_autosave_lbl: 'Auto-Save Interval (min)',
      set_tracker_autosave_desc: 'Writes active session progress to disk periodically for crash safety.',
      set_tracker_grace_lbl: 'Crash Grace Period (min)',
      set_tracker_grace_desc: 'Holds a session briefly after a crash/close so quick restarts continue the same session without counting downtime (0 = Off, 1–5 min).',
      set_scanner_title: '🔍 Multi-Launcher PC Game Scanner',
      set_scanner_desc: 'Runs on demand only (0% background usage). Scans Steam, Epic Games, Battle.net, EA App, Ubisoft Connect, GOG, or a custom folder to link .exe files.',
      btn_scan_pc_now: '🔍 Scan PC Games Now',
      btn_link_exe_manual: '🎯 Link .exe Manually',
      set_launchers_title: '🚀 Custom Launchers',
      set_launchers_desc: 'Manage custom launchers/platforms you added alongside the built-in ones.',
      set_launchers_add_ph: 'Add custom launcher (e.g. itch.io, GOG)...',
      set_ignored_title: '🚫 Ignored Processes',
      set_ignored_desc: 'Launchers, browsers, and system tools listed here are filtered out from the process picker and never tracked.',

      set_rawg_card_title: '🔑 RAWG API & Batch Metadata',
      set_rawg_key_lbl: 'RAWG API Key',
      set_rawg_batch_lbl: 'Fill Missing Covers, Genres & Release Dates',
      set_hltb_card_title: '⏱️ HowLongToBeat (HLTB) Hybrid (3-Value Cache)',
      set_hltb_batch_lbl: 'Retroactive Batch Fill (HLTB → RAWG Fallback)',
      set_shots_card_title: '📸 Windows 11 Screenshots (Win + Shift + S)',
      set_shots_watch_lbl: 'Capture Screenshots During Active Sessions',
      set_shots_watch_desc: 'Watches your Windows Screenshots folder passively while playing.',
      set_shots_mode_lbl: 'File Behavior',
      set_shots_mode_desc: 'Copy keeps your original snip in Windows Pictures; Move keeps it only inside GameTracker.',
      set_shots_copy: 'Copy (keep original)',
      set_shots_move: 'Move (GameTracker only)',
      set_shots_dir_lbl: 'Custom Screenshot Folder',
      set_cover_card_title: '🖼️ Local Cover Cache',
      set_cover_auto_lbl: 'Auto-Cache Covers Locally',
      set_cover_auto_desc: 'Stores cover images locally for instant offline loading (original URL stays intact for Web-JSON).',
      btn_cache_covers_now: '🖼️ Cache All Existing Covers Now',

      set_bridge_title: '📱 1:1 Web-JSON Bridge & Wi-Fi QR Transfer',
      set_bridge_desc: '100% compatible with your browser/iPhone Web-App (PC-only fields are stripped cleanly). Importing creates a pre_import backup first.',
      set_excl_key_lbl: 'Exclude RAWG API Key from Exports',
      set_excl_key_desc: 'Recommended when sharing JSON or transferring across devices.',
      btn_export_web_json: '⬇️ Export Web-JSON',
      btn_import_web_json: '⬆️ Import / Merge Web-JSON',
      btn_lan_qr_transfer: '📱 Wi-Fi QR Transfer',
      set_exports_title: '📤 Sharing & Other Exports',
      set_exports_desc: 'Export a standalone interactive HTML Showcase to share, a UTF-8 CSV for Excel/Apple Numbers, or a complete Media-ZIP archive.',
      btn_export_html: '🌐 Export HTML Showcase',
      btn_export_csv: '📄 Export CSV (Excel/Numbers)',
      btn_export_zip: '📦 Media-ZIP Full Backup',
      set_storage_title: '📂 Storage Location',
      set_storage_std: 'Windows Standard',
      set_storage_port: 'Portable',
      set_storage_custom: 'Custom Folder',
      set_storage_custom_sub: 'Any writable path',
      set_storage_copy_lbl: 'Safely copy existing data (DB, covers, screenshots, backups)',
      btn_apply_storage: '📂 Apply Storage Location',
      set_backups_title: '💾 Auto-Backups & 1-Click Restore',
      set_bk_exit_lbl: 'Auto-Backup on Exit',
      set_bk_exit_desc: 'Creates a timestamped JSON snapshot whenever you quit GameTracker PC.',
      set_bk_sess_lbl: 'Silent Auto-Backup After Every Session',
      set_bk_sess_desc: 'Automatically backs up right after a tracked game or console timer ends.',
      set_bk_dir_lbl: 'Backup Folder (NAS / Custom supported)',
      set_bk_mode_lbl: 'Retention Mode',
      set_bk_mode_both: 'Combined (Count & MB)',
      set_bk_mode_count: 'File Count Only',
      set_bk_mode_size: 'Total Size (MB) Only',
      set_bk_max_cnt: 'Max Backups',
      set_bk_max_mb: 'Max Total Size (MB)',
      btn_cleanup_backups: '🧹 Clean Up Now',
      btn_backup_now: '💾 Backup Now',

      set_health_title: '🩺 Data Health Check',
      btn_run_health: '🔍 Run Check',
      btn_clean_health: '🧹 Clean Up Orphaned Files & Dead Links',
      set_health_hint: 'Click “Run Check” to scan your library, cover cache, and screenshots.',
      set_general_behav_title: '⚙️ General, Formats & Casino',
      set_data_tools_title: '🛠️ Data Tools',
      stats_reset_layout: '↺ Reset Layout',
      btn_open_data_short: '📁 Data',
      btn_open_backups_short: '🗂️ Backups',
      help_shortcuts_title: '⌨️ Keyboard Shortcuts',
      kbd_quick_search: 'Global Quick Search & Commands',
      kbd_open_settings: 'Open Settings',
      kbd_link_exe: 'Link .exe Process',
      kbd_close_dialog: 'Close Dropdown / Dialog',
      help_diag_log: '🪵 Diagnostic Log',
      lbl_select_game: 'Select Game',
      lbl_linked_procs: 'Linked Processes (.exe)',
      lbl_pick_running_proc: 'Pick from running Windows processes (active windows on top)',
      lbl_manual_exe: 'Or enter .exe name manually',
      btn_multi_scanner: '🔍 Multi-Launcher Scanner',
      scanner_modal_title: '🔍 Multi-Launcher PC Game Scanner',
      ph_scanner_folder: 'Optional: Custom games folder (e.g. D:\\Games)',
      btn_scan_now: '🔍 Scan Now',
      lan_modal_title: '📱 Wi-Fi QR Transfer (PC ↔ iPhone)',
      lan_modal_desc: 'Scan the QR code with your iPhone camera (on the same Wi-Fi) to download your Web-JSON or upload changes back to PC.',
      lan_timer_hint: 'Server shuts down automatically after 10 minutes or when closing this window.',
      btn_stop_lan_sync: 'Stop Server & Close',
      lbl_note_tag: 'Note / Tag',
      btn_set_banner: '🖼️ Set as Detail Banner',
      btn_copy: '📋 Copy',
      btn_folder: '📁 Folder',
      lbl_game: 'Game',
      lbl_date: 'Date',
      lbl_start_time: 'Start Time',
      lbl_duration_min: 'Duration (Minutes)',
      lbl_session_note: 'Session Note (“Where did I leave off?”)',
      set_sidebar_icons_title: '✨ Sidebar Icons',
      set_sidebar_icons_sub: 'Choose your preferred vector icon for every entry in the left icon rail. Changes apply live.',
      btn_reset_icons: '↺ Default Icons',
      set_glass_layout_lbl: 'Glass Layout Style',
      set_glass_layout_desc: 'Switch live between Floating Glass panels with subtle gaps and edge-to-edge Flush Acrylic Glass.',
      opt_glass_floating: 'Floating Glass (Floating Panels)',
      opt_glass_flush: 'Flush Acrylic Glass',
      set_bg_logo_size_lbl: 'Logo Size',
      set_bg_logo_size_desc: 'Scale the background Rado logo live (40% – 140%).',
      set_bg_logo_spread_lbl: 'Background Color Spread',
      set_bg_logo_spread_desc: 'Radiates the logo’s Mako-green, cyan & gold colors across the entire backdrop behind every glass bar (0% – 100%).',
      set_bg_logo_glow_lbl: 'Logo Glow & Radiance',
      set_bg_logo_glow_desc: 'Adjusts the luminous outer aura and brightness of the background logo (0% – 100%).',
      sb_demo_off: '🧪 Demo',
      sb_demo_on: '🧪 Demo: ON',
      sb_demo_title: 'Toggle safe Demo Mode with sample library & analytics (your real database is never touched)',
      toast_demo_on: '🧪 Demo Mode active — 18 sample games & 1 year of sessions loaded. Your real database is 100% write-protected.',
      toast_demo_off: 'Demo Mode ended — your real database is active again.',
      toast_demo_blocked: '🧪 Read-only in Demo Mode — your real database is protected.',
      set_danger_title: '⚠️ Reset & Danger Zone',
      set_reset_db_lbl: 'Reset Entire Database',
      set_reset_db_desc: 'Clears all games, GOTY rankings, and sessions (automatically creates a pre_reset backup first).',
      btn_reset_db: '🗑️ Reset Database',

      sb_webjson_never: 'Web-JSON: Not exported yet',
      sb_webjson_today: 'Web-JSON: Today',
      sb_webjson_days: 'Web-JSON: {d}d ago',
      // v6.4 Top Bar Shots Toggle & Quit
      top_quit: 'Quit',
      top_shots_on: 'Shots: On',
      top_shots_off: 'Shots: Off',
      top_shots_live: 'Shots: Live',
      toast_shots_on: 'Screenshot capture enabled (Win+Shift+S)',
      toast_shots_off: 'Screenshot capture paused',
      // v7.0 Rado Glass Edition, Stats Overhaul, Multi-Launcher Import & Media
      set_glass_title: '✨ Background Emblem, Glass Look & Motion',
      set_bg_logo_mode_lbl: 'Rado Background Emblem',
      set_bg_logo_mode_desc: 'Full-window Rado logo emblem & ambient color glow behind all glass surfaces.',
      opt_bg_center: 'Centered Emblem',
      opt_bg_off: 'Off',
      set_bg_logo_op_lbl: 'Emblem Intensity',
      set_bg_logo_op_desc: 'Adjust crisp logo visibility live (0% – 40%).',
      set_bg_glass_lbl: 'Glass Look Intensity',
      set_bg_glass_desc: 'Adjust card translucency & frosted blur live (0% = Solid, 100% = Strong Glass).',
      set_dyn_cover_lbl: 'Dynamic Cover Color in Detail Panel',
      set_dyn_cover_desc: 'Tints the Detail Panel border & backdrop glow with the dominant color of the selected game cover.',
      set_font_lbl: 'Display Font Style',
      set_font_desc: 'Switch heading & KPI typography between Standard and Tech/Gaming (tabular numbers always on).',
      opt_font_default: 'Standard (Clean)',
      opt_font_tech: 'Tech / Gaming',
      set_reduce_anim_lbl: 'Reduce Animations',
      set_reduce_anim_desc: 'Disables smooth view fade-ins and hover transitions for instant switching.',
      set_card_elems_title: '🃏 Library Card Elements',
      set_card_hltb_lbl: 'Show HLTB Progress Bar',
      set_card_hltb_desc: 'Display the thin estimated-length progress bar on game cards.',
      set_card_eph_lbl: 'Show Price / Hour (€/h)',
      set_card_eph_desc: 'Show the calculated cost-per-hour value on cards.',
      set_card_genres_lbl: 'Show Genres',
      set_card_genres_desc: 'Show genre tags on list cards.',
      set_card_year_lbl: 'Show Release Year',
      set_card_year_desc: 'Display the release year badge on game cards.',
      set_bk_weekly_lbl: '🛡️ Protect Weekly Milestone Backups',
      set_bk_weekly_desc: 'Keeps the newest backup from each of the last 4 weeks protected from automatic cleanup.',
      set_storage_usage_title: '💿 Disk Storage Overview',
      btn_refresh: '↻ Refresh',
      btn_pick_local_cover: '📁 Local',
      dp_drop_title: 'Drop screenshots here',
      dp_drop_sub: 'PNG, JPG or WebP images will be attached to this game',
      scan_desc_v7: 'Scans Steam, Epic, Battle.net, EA, Ubisoft, GOG, Xbox, Riot & Rockstar locally (no login).',
      btn_scan_sel_matches: '🔗 Select Matches',
      btn_scan_sel_missing: '➕ Select Missing',
      stats_filter_lbl: '🎛️ Filter:',
      stats_flt_all: 'All Games',
      stats_flt_no_endless: 'Exclude Endless',
      stats_flt_paid_only: 'Paid Only',
      toast_cover_local_ok: 'Local cover saved!',
      toast_cover_paste_ok: 'Cover pasted from clipboard!',
      toast_shots_dropped: 'Added {n} screenshot(s) to game!',
      set_backfill_dates_title: '📅 Backfill Purchase Dates from Release Date',
      set_backfill_dates_desc: 'Fills all empty purchase dates on paid copies (price > 0) using each game\'s release date (or YYYY-01-01 if only the year is known). Existing dates are never overwritten and a safety backup is created first.',
      btn_backfill_dates: '📅 Fill Paid Copies',
    },

    de: {
      // Menus
      menu_file: 'Datei',
      menu_tracking: 'Tracking',
      menu_media: 'Medien',
      menu_analytics: 'Analytics',
      menu_options: 'Optionen',
      menu_help: 'Hilfe',
      dd_backup_now: 'Backup jetzt erstellen',
      dd_export_web: 'Web-JSON exportieren (iPhone/Browser)...',
      dd_import_web: 'Web-JSON importieren / mergen...',
      dd_lan_sync: 'WLAN QR-Transfer (PC ↔ iPhone)...',
      dd_export_csv: 'Als CSV exportieren (Excel/Numbers)...',
      dd_export_html: 'HTML-Übersicht exportieren (Teilen)...',
      dd_export_zip: 'Media-ZIP Komplett-Backup...',
      dd_open_data: 'Datenordner öffnen',
      dd_open_backups: 'Backup-Ordner öffnen',
      dd_quit: 'Beenden',
      dd_link_exe: 'Spiel-Prozess zuordnen (.exe)...',
      dd_scanner: 'PC-Spiele scannen (Multi-Launcher)...',
      dd_pause_tracking: 'Tracking pausieren',
      dd_resume_tracking: 'Tracking fortsetzen',
      dd_tracker_settings: 'Tracker & ignorierte Prozesse...',
      dd_gallery: 'Screenshot-Galerie',
      dd_open_media: 'Screenshot-Ordner öffnen',
      dd_cache_covers: 'Alle Cover lokal zwischenspeichern',
      dd_shot_settings: 'Screenshot-Einstellungen...',
      dd_an_overview: 'Rhythmus & Heatmaps',
      dd_an_yoy: 'Jahr-gegen-Jahr (YoY)',
      dd_an_timeline: 'Session-Timeline bearbeiten',
      dd_an_wrapped: 'GameTracker Wrapped (PNG)',
      dd_opt_general: 'Themes, Sprache, Skalierung & API',
      dd_opt_storage: 'Speicherort & Backups',
      dd_opt_health: 'Daten-Gesundheitscheck',
      dd_cmd_palette: 'Schnellsuche & Befehle',
      dd_about_help: 'Über, README & Changelog',
      dd_readme: 'README / Anleitung',
      dd_changelog: 'Changelog',

      // Sidebar & Header
      btn_add_game: '+ Spiel hinzufügen',
      nav_library: 'Bibliothek',
      nav_backlog: 'Backlog',
      nav_casino: 'Casino',
      nav_stats: 'Statistiken',
      nav_analytics: 'Session-Analytics',
      nav_gallery: 'Galerie',
      nav_goty: 'GOTY Hall of Fame',
      nav_settings: 'Einstellungen',
      quick_search: 'Schnellsuche',

      // Statuses & Units
      status_Active: 'Aktiv',
      status_Backlog: 'Backlog',
      status_Completed: 'Durchgespielt',
      status_Dropped: 'Abgebrochen',
      unit_y: 'J',
      unit_d: 'T',
      unit_h: 'Std',
      unit_min: 'Min.',
      lbl_paid: 'Bezahlt',
      lbl_free: 'Free',
      lbl_unrated: 'Unbewertet',
      lbl_rated: 'bewertet',
      lbl_all: 'Alle',
      lbl_other: 'Sonstige',
      lbl_uncategorized: 'Ohne Genre',

      // KPIs
      kpi_playtime: 'Gesamtspielzeit',
      kpi_games: 'Spiele',
      kpi_spent: 'Ausgaben gesamt',
      kpi_eur_h: 'Ø €/h (Bezahlt)',
      kpi_rating: 'Ø Bewertung',
      kpi_avg_paid: 'Ø Bezahlt',
      kpi_h_paid: 'h bezahlt',

      // Library & Backlog Filters / Sort
      ph_lib_search: 'Suche nach Titel, Genre, Launcher, #Tag, Notiz...',
      ph_bl_search: 'Backlog-Spiele durchsuchen...',
      ph_combo_search: 'Tippen zum Filtern...',
      opt_all_launchers: 'Alle Launcher',
      opt_all_genres: 'Alle Genres',
      opt_all_primary_genres: 'Alle Haupt-Genres',
      opt_all_games: 'Alle Spiele',
      opt_all_prices: 'Alle Preise',
      opt_paid_only: 'Nur bezahlt',
      opt_free_only: 'Nur kostenlos',
      sort_lastPlayed_desc: 'Zuletzt gespielt ↓',
      sort_hours_desc: 'Spielzeit ↓',
      sort_hours_asc: 'Spielzeit ↑',
      sort_rating_desc: 'Bewertung ↓',
      sort_price_desc: 'Preis ↓',
      sort_price_asc: 'Preis ↑',
      sort_eurPerHour_asc: 'Best Value (€/h) ↑',
      sort_title_asc: 'Titel A–Z',
      sort_releaseYear_desc: 'Release-Jahr ↓',
      sort_releaseYear_asc: 'Release-Jahr ↑',
      sort_estimatedHours_asc: 'Geschätzte Dauer (HLTB) ↑',
      sort_estimatedHours_desc: 'Geschätzte Dauer (HLTB) ↓',
      chk_100: '🏆 100 %',
      chk_endless: '♾️ Endlos',
      chk_goty: 'GOTY',
      chk_unrated: 'Unbewertet',
      chk_missing_meta: 'Ohne Meta',
      btn_reset: 'Reset',
      btn_select_all_visible: 'Alle sichtbaren',
      btn_apply: 'Anwenden',
      btn_delete: 'Löschen',
      btn_done: 'Fertig',
      btn_save: 'Speichern',
      btn_cancel: 'Abbrechen',
      btn_close: 'Schließen',
      btn_edit: 'Bearbeiten',
      btn_today: 'Heute',
      btn_add: 'Hinzufügen',
      btn_set: 'Setzen',
      btn_open_folder: 'Ordner öffnen',
      batch_selected: '{n} ausgewählt',
      batch_set_status: 'Status setzen...',
      batch_add_genre: 'Genre hinzufügen...',
      batch_set_launcher: 'Launcher setzen...',
      msg_no_games_filter: 'Keine Spiele entsprechen dem aktuellen Filter.',
      msg_no_backlog: 'Kein Spiel im Backlog.',
      backlog_title: 'Backlog-Spiele',
      backlog_value: '{v} € im Backlog',

      // Detail Panel
      dp_empty: 'Wähle links ein Spiel aus oder klicke oben rechts auf + Spiel hinzufügen.',
      dp_left_off: 'Zuletzt stehen geblieben',
      dp_playtime: 'Spielzeit',
      dp_est: 'HLTB',
      dp_price_value: 'Preis & Wert',
      dp_last_played: 'Zuletzt gespielt',
      dp_release_date: 'Release-Datum',
      dp_completed_date: 'Durchgespielt am',
      dp_tracker_timer: 'Auto-Tracker & Stoppuhr',
      dp_no_exe: 'Keine .exe verknüpft',
      dp_link_exe: '+ .exe zuordnen',
      dp_console_timer: '▶ Konsolen-Timer',
      dp_stop_timer: '⏹ Stoppuhr stoppen',
      dp_screenshots: 'Screenshots',
      dp_no_shots: 'Noch keine Screenshots (Win+Shift+S beim Spielen).',
      dp_recent_sessions: 'Letzte Sessions',
      dp_add_manual: '+ Nachtragen',
      dp_no_sessions: 'Noch keine Sessions erfasst.',
      dp_notes_checklist: 'Notizen & Checkliste',
      dp_clear_banner: '✕ Banner',
      dp_all_link: 'Alle ▸',

      // Edit Modal
      edit_add_title: 'Spiel hinzufügen',
      edit_edit_title: 'Spiel bearbeiten',
      lbl_title_search: 'Titel & Online-Suche',
      ph_game_title: 'Spieletitel...',
      btn_search: 'Suchen',
      lbl_status: 'Status',
      lbl_release_date: 'Release-Datum',
      lbl_playtime_h: 'Spielzeit (Stunden)',
      lbl_est_length: 'Geschätzte Dauer (h, Main+Extras)',
      btn_auto_hltb: '⏱️ HLTB holen',
      lbl_rating_1_10: 'Bewertung (1–10, leer = Unbewertet)',
      lbl_last_played: 'Zuletzt gespielt',
      lbl_completed_at: 'Durchgespielt am',
      lbl_cover_url: 'Cover-URL',
      lbl_is100: '🏆 100 % / Platin abgeschlossen',
      lbl_isEndless: '♾️ Endlosspiel / Service-Game (verzerrt Abschlussquote nicht)',
      lbl_genres_hint: 'Genres (anklicken für ★ Haupt-Genre)',
      ph_add_genre: 'Genre hinzufügen...',
      lbl_copies: 'Käufe / Kopien (Launcher & Preis €)',
      btn_add_copy: '+ Kauf hinzufügen',
      lbl_notes_hint: 'Notizen (Tipp: - [ ] für Checklisten & #Tags für Filter)',
      ph_notes: 'DLCs, Eindrücke, #Koop, - [ ] Boss besiegen...',

      // Casino
      casino_title: 'GameTracker Casino',
      casino_mode_wheel: '🎡 Deluxe-Rad',
      casino_mode_slots: '🎰 Slot-Machine',
      casino_mode_cards: '🃏 Mystery-Karten',
      casino_mode_royale: '💀 Battle Royale',
      casino_mode_dice: '🎲 3D-Würfel',
      casino_pool_backlog: 'Nur Backlog',
      casino_pool_unplayed: 'Ungespielt (0h)',
      casino_pool_active: 'Aktiv',
      casino_pool_all: 'Alle Spiele',
      casino_pool_filter: 'Bibliothek-Filter',
      casino_pool_manual: 'Manuelle Auswahl',
      casino_weight_fair: '⚖️ Fair (Gleich)',
      casino_weight_moneypit: '💸 Money-Pit-Boost',
      casino_weight_dust: '🕸️ Staubfänger-Boost',
      casino_weight_favs: '⭐ Favoriten-Boost',
      casino_weight_short: '⏱️ Kurzspiel-Boost',
      casino_len_all: 'Jede Länge',
      casino_len_short: 'Kurz (< 10h)',
      casino_len_med: 'Mittel (10–25h)',
      casino_len_long: 'Lang (25–50h)',
      casino_len_monster: 'Monster (50h+)',
      casino_blind: '❓ Blind-Modus (???)',
      casino_confetti: '✨ Konfetti',
      casino_hide_100: '100 % ausblenden',
      casino_hide_endless: 'Endlos ausblenden',
      casino_segments: 'Felder:',
      casino_spin: '🎡 GLÜCKSRAD DREHEN',
      casino_new_mix: '🔀 Neuer Mix',
      casino_pick_manual: '📌 Spiele wählen',
      casino_slot_single: '1 Jackpot-Gewinner',
      casino_slot_three: '3 Finalisten',
      casino_pull_lever: '🎰 HEBEL ZIEHEN',
      casino_cards_deal: '🃏 Neu austeilen',
      casino_cards_3: '3 Karten',
      casino_cards_5: '5 Karten',
      casino_cards_hint: 'Wähle eine verdeckte Karte – danach siehst du, welche Spiele dir knapp entgangen sind!',
      casino_br_spin: '💀 KNOCKOUT DREHEN',
      casino_br_auto: '⚡ Auto-Battle',
      casino_br_reset: '🔄 Arena zurücksetzen',
      casino_br_need2: 'Battle Royale benötigt mindestens 2 Spiele im Lostopf.',
      casino_br_eliminated: 'Rausgeflogen',
      casino_br_survivors: 'Noch im Rennen: {n}',
      casino_br_winner: '👑 LETZTER ÜBERLEBENDER!',
      casino_dice_roll: '🎲 3D-WÜRFEL WERFEN',
      casino_accept_play: '🚀 Einsatz annehmen & spielen',
      casino_not_today: '🙅 Nicht heute',
      casino_show_lib: '🔎 In Bibliothek zeigen',
      casino_banned_title: 'Heute raus (Sitzungs-Bannliste):',
      casino_clear_bans: 'Alle zurückholen',
      casino_history_title: 'Letzte Ziehungen:',
      casino_no_pool: 'Keine Spiele entsprechen deinen aktuellen Casino-Filtern.',
      casino_finalists_pick: 'Wähle deinen Sieger aus den 3 Finalisten (oder schick sie ins Rad!):',
      casino_send_to_wheel: '🎡 Alle 3 ins Rad',
      casino_winner_empty: 'Wähle oben einen Casino-Tisch und fordere dein Glück heraus!',
      casino_manual_title: '📌 Manuelle Casino-Kandidaten',
      casino_manual_hint: 'Markiere die Spiele, zwischen denen du dich nicht entscheiden kannst (2–24 Titel):',

      // Stats & Analytics
      an_tab_overview: '📈 Rhythmus & Heatmaps',
      an_tab_behavior: '🏆 Verhalten & Rekorde',
      an_tab_yoy: '⚖️ Jahr-gegen-Jahr (YoY)',
      an_tab_timeline: '🕒 Session-Timeline',
      an_tab_wrapped: '✨ GameTracker Wrapped',
      an_range_all: 'Gesamt',
      an_range_today: 'Heute',
      an_range_week: 'Diese Woche',
      an_range_30d: 'Letzte 30 Tage',
      an_range_thisYear: 'Dieses Jahr',
      an_range_lastYear: 'Letztes Jahr',
      an_range_custom: 'Eigener Zeitraum',
      an_day_all: 'Alle Tage',
      an_day_weekday: 'Werktags (Mo–Fr)',
      an_day_weekend: 'Wochenende (Sa–So)',

      // Settings Tabs
      set_tab_general: '🎨 Darstellung & API',
      set_tab_sync: '🔄 Sync, QR & Export',
      set_tab_tracking: '🎯 Tracking & Scanner',
      set_tab_media: '📸 Screenshots & Cover',
      set_tab_storage: '📂 Speicherort & Backups',
      set_tab_health: '🩺 Gesundheitscheck',
      set_themes_title: '🎨 Design-Templates (5 Themes)',
      set_density_lbl: 'UI-Skalierung / Dichte',
      set_lang_lbl: 'Sprache / Language',
      set_density_compact: 'Kompakt (mehr Inhalt)',
      set_density_normal: 'Normal (Standard)',
      set_density_large: 'Groß (komfortabel)',
      set_rawg_title: '🔑 RAWG API, Metadaten & HowLongToBeat',
      set_hltb_desc: 'Lädt fehlende geschätzte Spielzeiten (Main + Extras) automatisch von HowLongToBeat mit RAWG als Fallback nach. Manuelle Werte werden nie überschrieben.',
      btn_fill_hltb_batch: '⏱️ Fehlende HLTB-Zeiten laden',
      btn_fill_meta_batch: '✨ Fehlende Metadaten laden',
      btn_stop: 'Stopp',

      // Help Modal Tabs
      help_title: 'ℹ️ Hilfe, README & Changelog',
      help_tab_info: 'ℹ️ System & Logs',
      help_tab_readme: '📖 README / Anleitung',
      help_tab_changelog: '📝 Changelog',

      // Toasts & Common Messages
      toast_saved: 'Gespeichert',
      toast_note_saved: 'Notiz gespeichert',
      toast_settings_saved: 'Einstellungen gespeichert',
      toast_undo_done: 'Änderung rückgängig gemacht',
      toast_hltb_found: 'HLTB-Schätzung gefunden: {h} h ({src})',
      toast_hltb_none: 'Keine HLTB-/RAWG-Schätzung für diesen Titel gefunden.',
      toast_accept_play: 'Angenommen! {t} ist jetzt Aktiv und auf Heute gesetzt.',
      // v6.2 Modern Settings & New Options
      nav_help_docs: 'Hilfe & Anleitung',
      set_saved: 'Gespeichert ✓',
      set_cat_appearance: 'Darstellung & Allgemein',
      set_cat_tracking: 'Tracking & Launcher',
      set_cat_metadata: 'Metadaten, HLTB & Medien',
      set_cat_sync: 'Sync, Export & Backups',
      set_cat_maintenance: 'Wartung & Gefahrenzone',
      set_cat_help: 'Hilfe, README & Logs',
      set_currency_lbl: 'Währungssymbol',
      set_currency_desc: 'Wird in Bibliothek, Statistiken, Casino sowie CSV- & HTML-Exporten genutzt.',
      set_startview_lbl: 'Start-Ansicht beim Öffnen',
      set_startview_desc: 'Legt fest, welcher Bereich beim Start der App direkt geöffnet wird.',
      set_hltb_metric_lbl: 'HLTB-Zielwert',
      set_hltb_metric_desc: 'Welche HowLongToBeat-Zeit gespeichert wird (weicht sauber aus, falls 0).',
      hltb_main_extra: 'Main + Extras (Standard)',
      hltb_main: 'Main Story (Hauptstory)',
      hltb_completionist: 'Completionist (100 %)',
      set_cover_cache_clear: '🗑️ Cache leeren',
      set_reset_settings_title: 'Einstellungen zurücksetzen',
      set_reset_settings_desc: 'Setzt Theme, Sprache, Skalierung, Währung und Tracker-Optionen auf Standard zurück. Spiele, Sessions, GOTY & Screenshots bleiben unberührt.',
      btn_reset_settings: '↩️ Einstellungen zurücksetzen',
      set_quit_app: '✕ GameTracker PC beenden',
      set_ignored_add_ph: 'Prozess hinzufügen (z. B. launcher.exe)...',
      set_casino_prefs_title: '🎰 Casino-Einstellungen',
      set_casino_sound_lbl: 'Casino-Soundeffekte',
      set_casino_sound_desc: 'Synth-Sounds für Rad-Pins, Slot-Walzen, Karten-Flip und Jackpot.',
      set_casino_confetti_lbl: 'Jackpot-Konfetti',
      set_casino_confetti_desc: 'Zeigt beim Gewinner-Reveal einen Konfetti-Effekt an.',
      // v6.3 Full Settings i18n & New Features
      set_themes_6_title: '🎨 Design-Templates (6 Themes)',
      set_accent_lbl: 'Akzentfarbe überschreiben',
      set_accent_desc: 'Optional eine eigene Akzentfarbe für das aktive Theme wählen (z. B. OLED + Mako oder Rado + Gold).',
      accent_auto: 'Theme-Standard',
      accent_mako: 'Mako',
      accent_blue: 'Blau',
      accent_cyan: 'Cyan',
      accent_gold: 'Gold',
      accent_green: 'Grün',
      accent_purple: 'Violett',
      accent_orange: 'Orange',
      accent_red: 'Rot',
      set_lang_desc: 'Startet beim ersten Mal auf Englisch; schaltet UI, Tray, Benachrichtigungen & Exporte live um.',
      set_density_desc: 'Passt Abstände und Schriftgröße für 1080p-, 1440p- oder 4K-Monitore an.',
      set_playtime_fmt_lbl: 'Spielzeit-Format',
      set_playtime_fmt_desc: 'Zeigt Spielzeiten als Dezimalzahl (125.5 h) oder Stunden & Minuten (125h 30m) an.',
      pt_fmt_decimal: 'Dezimalstunden (125.5 h)',
      pt_fmt_hm: 'Stunden & Minuten (125h 30m)',
      set_search_ph: 'Einstellungen durchsuchen...',
      set_search_empty: 'Keine Einstellungen zu deiner Suche gefunden.',
      sidebar_collapse: 'Einklappen',
      sidebar_expand: 'Ausklappen',

      set_win_title: '🖥️ Windows & System-Tray',
      set_win_autostart_lbl: 'Mit Windows starten',
      set_win_autostart_desc: 'Startet automatisch im aktuellen Benutzerkonto (ohne Admin-Rechte).',
      set_win_startmin_lbl: 'Minimiert im System-Tray starten',
      set_win_startmin_desc: 'Öffnet sich leise im Hintergrund neben der Windows-Uhr.',
      set_win_minclose_lbl: 'Beim Schließen („×“) in den System-Tray minimieren',
      set_win_minclose_desc: 'Hält Auto-Tracker und Win+Shift+S-Überwachung beim Schließen aktiv.',
      set_win_notif_lbl: 'Session-Benachrichtigungen',
      set_win_notif_desc: 'Zeigt eine Windows-Meldung an, sobald eine getrackte Session gespeichert wurde.',
      set_win_notifshot_lbl: 'Screenshot-Benachrichtigungen',
      set_win_notifshot_desc: 'Zeigt eine Meldung, wenn Win+Shift+S einem Spiel zugeordnet wurde.',

      set_tracker_title: '🎯 Standby-sicherer Auto-Tracker',
      set_tracker_autostatus_lbl: 'Auto-Status (Backlog → Aktiv)',
      set_tracker_autostatus_desc: 'Setzt ein Backlog-Spiel beim Start automatisch auf Aktiv.',
      set_tracker_minsess_lbl: 'Mindest-Session-Länge (Min.)',
      set_tracker_minsess_desc: 'Kürzere Starts (z. B. kurzes Update-Prüfen) werden ignoriert.',
      set_tracker_poll_lbl: 'Prüf-Intervall (Sek.)',
      set_tracker_poll_desc: 'Reines Auslesen der Prozessliste. Windows-Standby-Sprünge werden gekappt.',
      set_tracker_autosave_lbl: 'Auto-Save-Intervall (Min.)',
      set_tracker_autosave_desc: 'Sichert laufende Sessions regelmäßig auf die Festplatte.',
      set_tracker_grace_lbl: 'Crash-Puffer / Grace Period (Min.)',
      set_tracker_grace_desc: 'Hält eine Session nach Absturz/Beenden kurz offen, damit ein Neustart nahtlos weiterläuft – ohne die Pause als Spielzeit zu zählen (0 = Aus, 1–5 Min.).',
      set_scanner_title: '🔍 Multi-Launcher PC-Spiele-Scanner',
      set_scanner_desc: 'Läuft nur auf Knopfdruck (0 % Hintergrundlast). Scannt Steam, Epic, Battle.net, EA, Ubisoft, GOG oder eigene Ordner für .exe-Verknüpfungen.',
      btn_scan_pc_now: '🔍 PC-Spiele jetzt scannen',
      btn_link_exe_manual: '🎯 .exe manuell zuordnen',
      set_launchers_title: '🚀 Eigene Launcher',
      set_launchers_desc: 'Verwalte selbst angelegte Launcher/Plattformen neben den Standard-Launchern.',
      set_launchers_add_ph: 'Eigenen Launcher hinzufügen (z. B. itch.io, GOG)...',
      set_ignored_title: '🚫 Ignorierte Prozesse',
      set_ignored_desc: 'Launcher, Browser und System-Tools auf dieser Liste werden ausgeblendet und nie getrackt.',

      set_rawg_card_title: '🔑 RAWG API & Batch-Metadaten',
      set_rawg_key_lbl: 'RAWG API-Key',
      set_rawg_batch_lbl: 'Fehlende Cover, Genres & Release-Daten laden',
      set_hltb_card_title: '⏱️ HowLongToBeat (HLTB) Hybrid (3-Werte-Cache)',
      set_hltb_batch_lbl: 'Rückwirkender Batch-Abruf (HLTB → RAWG-Fallback)',
      set_shots_card_title: '📸 Windows 11 Screenshots (Win + Shift + S)',
      set_shots_watch_lbl: 'Screenshots während aktiver Sessions erfassen',
      set_shots_watch_desc: 'Überwacht deinen Windows-Screenshots-Ordner passiv beim Spielen.',
      set_shots_mode_lbl: 'Dateiverhalten',
      set_shots_mode_desc: 'Kopieren behält dein Original in Windows; Verschieben speichert es nur in GameTracker.',
      set_shots_copy: 'Kopieren (Original behalten)',
      set_shots_move: 'Verschieben (nur GameTracker)',
      set_shots_dir_lbl: 'Eigener Screenshot-Ordner',
      set_cover_card_title: '🖼️ Lokaler Cover-Cache',
      set_cover_auto_lbl: 'Cover automatisch lokal speichern',
      set_cover_auto_desc: 'Speichert Cover-Bilder lokal für blitzschnelles Offline-Laden (Original-URL bleibt fürs Web-JSON erhalten).',
      btn_cache_covers_now: '🖼️ Alle Cover jetzt zwischenspeichern',

      set_bridge_title: '📱 1:1 Web-JSON Bridge & WLAN QR-Transfer',
      set_bridge_desc: '100 % kompatibel mit deiner Browser-/iPhone-Web-App (PC-Felder werden abgestreift). Vor jedem Import entsteht ein pre_import-Backup.',
      set_excl_key_lbl: 'RAWG API-Key beim Export weglassen',
      set_excl_key_desc: 'Empfohlen beim Teilen von JSON oder Übertragen zwischen Geräten.',
      btn_export_web_json: '⬇️ Web-JSON exportieren',
      btn_import_web_json: '⬆️ Web-JSON importieren / mergen',
      btn_lan_qr_transfer: '📱 WLAN QR-Transfer',
      set_exports_title: '📤 Teilen & weitere Exporte',
      set_exports_desc: 'Exportiere eine interaktive HTML-Übersicht zum Teilen, eine CSV für Excel/Apple Numbers oder ein Media-ZIP-Komplettbackup.',
      btn_export_html: '🌐 HTML-Übersicht exportieren',
      btn_export_csv: '📄 CSV exportieren (Excel/Numbers)',
      btn_export_zip: '📦 Media-ZIP Komplett-Backup',
      set_storage_title: '📂 Speicherort',
      set_storage_std: 'Windows-Standard',
      set_storage_port: 'Portable',
      set_storage_custom: 'Eigener Ordner',
      set_storage_custom_sub: 'Beliebiger beschreibbarer Pfad',
      set_storage_copy_lbl: 'Bestehende Daten sicher mitkopieren (DB, Cover, Screenshots, Backups)',
      btn_apply_storage: '📂 Speicherort übernehmen',
      set_backups_title: '💾 Auto-Backups & 1-Klick-Restore',
      set_bk_exit_lbl: 'Auto-Backup beim Beenden',
      set_bk_exit_desc: 'Erstellt beim Schließen der App automatisch einen Zeitstempel-Snapshot.',
      set_bk_sess_lbl: 'Stilles Auto-Backup nach jeder Session',
      set_bk_sess_desc: 'Sichert automatisch direkt nach Ende einer Spiel- oder Timer-Session.',
      set_bk_dir_lbl: 'Backup-Ordner (auch NAS / eigener Pfad)',
      set_bk_mode_lbl: 'Aufbewahrungs-Modus',
      set_bk_mode_both: 'Kombiniert (Anzahl & MB)',
      set_bk_mode_count: 'Nur Dateianzahl',
      set_bk_mode_size: 'Nur Gesamtgröße (MB)',
      set_bk_max_cnt: 'Max. Backups',
      set_bk_max_mb: 'Max. Größe (MB)',
      btn_cleanup_backups: '🧹 Jetzt bereinigen',
      btn_backup_now: '💾 Jetzt sichern',

      set_health_title: '🩺 Daten-Gesundheitscheck',
      btn_run_health: '🔍 Prüfung starten',
      btn_clean_health: '🧹 Verwaiste Dateien & tote Links bereinigen',
      set_health_hint: 'Klicke auf „Prüfung starten“, um Bibliothek, Cover-Cache und Screenshots zu prüfen.',
      set_general_behav_title: '⚙️ Allgemein, Formate & Casino',
      set_data_tools_title: '🛠️ Daten-Werkzeuge',
      stats_reset_layout: '↺ Layout zurücksetzen',
      btn_open_data_short: '📁 Daten',
      btn_open_backups_short: '🗂️ Backups',
      help_shortcuts_title: '⌨️ Tastenkürzel',
      kbd_quick_search: 'Globale Schnellsuche & Befehle',
      kbd_open_settings: 'Einstellungen öffnen',
      kbd_link_exe: '.exe-Prozess verknüpfen',
      kbd_close_dialog: 'Dropdown / Dialog schließen',
      help_diag_log: '🪵 Diagnose-Protokoll',
      lbl_select_game: 'Spiel auswählen',
      lbl_linked_procs: 'Verknüpfte Prozesse (.exe)',
      lbl_pick_running_proc: 'Aus laufenden Windows-Prozessen wählen (aktive Fenster oben)',
      lbl_manual_exe: 'Oder .exe-Namen manuell eingeben',
      btn_multi_scanner: '🔍 Multi-Launcher-Scanner',
      scanner_modal_title: '🔍 Multi-Launcher PC-Spiele-Scanner',
      ph_scanner_folder: 'Optional: Eigener Spiele-Ordner (z. B. D:\\Games)',
      btn_scan_now: '🔍 Jetzt scannen',
      lan_modal_title: '📱 WLAN QR-Transfer (PC ↔ iPhone)',
      lan_modal_desc: 'Scanne den QR-Code mit der iPhone-Kamera (im selben WLAN), um dein Web-JSON zu laden oder Änderungen an den PC zu senden.',
      lan_timer_hint: 'Der Server beendet sich automatisch nach 10 Minuten oder beim Schließen dieses Fensters.',
      btn_stop_lan_sync: 'Server stoppen & schließen',
      lbl_note_tag: 'Notiz / Tag',
      btn_set_banner: '🖼️ Als Detail-Banner',
      btn_copy: '📋 Kopieren',
      btn_folder: '📁 Ordner',
      lbl_game: 'Spiel',
      lbl_date: 'Datum',
      lbl_start_time: 'Startzeit',
      lbl_duration_min: 'Dauer (Minuten)',
      lbl_session_note: 'Session-Notiz („Wo war ich stehen geblieben?“)',
      set_sidebar_icons_title: '✨ Sidebar-Icons',
      set_sidebar_icons_sub: 'Wähle für jeden Eintrag in der linken Icon-Leiste dein Lieblings-Vektor-Icon. Änderungen wirken sofort live.',
      btn_reset_icons: '↺ Standard-Icons',
      set_glass_layout_lbl: 'Glas-Layout-Stil',
      set_glass_layout_desc: 'Wechsle live zwischen schwebenden Floating-Glass-Panels mit feinen Spalten und bündigem Acrylglas.',
      opt_glass_floating: 'Floating Glass (Schwebend)',
      opt_glass_flush: 'Bündiges Acrylglas',
      set_bg_logo_size_lbl: 'Logo-Größe',
      set_bg_logo_size_desc: 'Skaliert das Rado-Logo im Hintergrund stufenlos live (40 % – 140 %).',
      set_bg_logo_spread_lbl: 'Farbstreuung (Hintergrund)',
      set_bg_logo_spread_desc: 'Streut das Mako-Grün, Cyan & Gold deines Logos weich über den gesamten Hintergrund hinter allen Glasleisten (0 % – 100 %).',
      set_bg_logo_glow_lbl: 'Logo-Glow & Leuchtkraft',
      set_bg_logo_glow_desc: 'Regelt die äußere Leuchtaura und Helligkeit des Hintergrund-Logos live (0 % – 100 %).',
      sb_demo_off: '🧪 Demo',
      sb_demo_on: '🧪 Demo: AN',
      sb_demo_title: 'Sicheren Demo-Modus mit Beispiel-Bibliothek & Analytics umschalten (deine echte Datenbank wird niemals angetastet)',
      toast_demo_on: '🧪 Demo-Modus aktiv — 18 Beispiel-Spiele & 1 Jahr Sessions geladen. Deine echte Datenbank ist zu 100 % schreibgeschützt.',
      toast_demo_off: 'Demo-Modus beendet — deine echte Datenbank ist wieder aktiv.',
      toast_demo_blocked: '🧪 Im Demo-Modus gesperrt — deine echte Datenbank bleibt geschützt.',
      set_danger_title: '⚠️ Reset & Gefahrenzone',
      set_reset_db_lbl: 'Komplette Datenbank zurücksetzen',
      set_reset_db_desc: 'Löscht alle Spiele, GOTY-Listen und Sessions (legt vorher automatisch ein pre_reset-Backup an).',
      btn_reset_db: '🗑️ Datenbank zurücksetzen',

      sb_webjson_never: 'Web-JSON: Noch kein Export',
      sb_webjson_today: 'Web-JSON: Heute',
      sb_webjson_days: 'Web-JSON: vor {d} T.',
      // v6.4 Top Bar Shots Toggle & Quit
      top_quit: 'Beenden',
      top_shots_on: 'Shots: An',
      top_shots_off: 'Shots: Aus',
      top_shots_live: 'Shots: Live',
      toast_shots_on: 'Screenshot-Erfassung aktiviert (Win+Shift+S)',
      toast_shots_off: 'Screenshot-Erfassung pausiert',
      // v7.0 Rado Glass Edition, Stats Overhaul, Multi-Launcher Import & Media
      set_glass_title: '✨ Hintergrund-Emblem, Glas-Look & Animationen',
      set_bg_logo_mode_lbl: 'Rado Hintergrund-Emblem',
      set_bg_logo_mode_desc: 'Vollfenster-Rado-Emblem & Ambilight-Farbstreuung hinter allen Glasflächen.',
      opt_bg_center: 'Zentriertes Emblem',
      opt_bg_off: 'Aus',
      set_bg_logo_op_lbl: 'Emblem-Intensität',
      set_bg_logo_op_desc: 'Sichtbarkeit des Hintergrund-Logos live anpassen (0 % – 40 %).',
      set_bg_glass_lbl: 'Glas-Look-Intensität',
      set_bg_glass_desc: 'Transparenz & Milchglas-Blur der Karten stufenlos live anpassen (0 % = Deckend, 100 % = Starker Glas-Look).',
      set_dyn_cover_lbl: 'Dynamische Cover-Farbe im Detail-Panel',
      set_dyn_cover_desc: 'Tönt Rahmen und Backdrop-Glow des Detail-Panels dezent in der Hauptfarbe des gewählten Covers.',
      set_font_lbl: 'Display-Schriftart',
      set_font_desc: 'Überschriften & KPIs zwischen Standard und Tech/Gaming wechseln (tabellarische Zahlen immer aktiv).',
      opt_font_default: 'Standard (Klar)',
      opt_font_tech: 'Tech / Gaming',
      set_reduce_anim_lbl: 'Animationen reduzieren',
      set_reduce_anim_desc: 'Deaktiviert sanfte View-Übergänge und Hover-Animationen für sofortiges Umschalten.',
      set_card_elems_title: '🃏 Spielkarten-Elemente',
      set_card_hltb_lbl: 'HLTB-Fortschrittsbalken anzeigen',
      set_card_hltb_desc: 'Zeigt den dünnen HLTB-Balken auf Spielkarten an.',
      set_card_eph_lbl: 'Preis / Stunde (€/h) anzeigen',
      set_card_eph_desc: 'Zeigt den berechneten Preis pro Spielstunde auf Karten an.',
      set_card_genres_lbl: 'Genres anzeigen',
      set_card_genres_desc: 'Zeigt Genre-Tags auf den Listen-Karten an.',
      set_card_year_lbl: 'Release-Jahr anzeigen',
      set_card_year_desc: 'Zeigt das Erscheinungsjahr auf Spielkarten an.',
      set_bk_weekly_lbl: '🛡️ Wöchentliche Meilenstein-Backups schützen',
      set_bk_weekly_desc: 'Schützt jeweils den neuesten Stand der letzten 4 Wochen vor automatischer Bereinigung.',
      set_storage_usage_title: '💿 Speicherplatz-Übersicht',
      btn_refresh: '↻ Aktualisieren',
      btn_pick_local_cover: '📁 Lokal',
      dp_drop_title: 'Screenshots hier ablegen',
      dp_drop_sub: 'PNG-, JPG- oder WebP-Bilder werden direkt an dieses Spiel angehängt',
      scan_desc_v7: 'Scannt Steam, Epic, Battle.net, EA, Ubisoft, GOG, Xbox, Riot & Rockstar lokal (ohne Login).',
      btn_scan_sel_matches: '🔗 Treffer wählen',
      btn_scan_sel_missing: '➕ Fehlende wählen',
      stats_filter_lbl: '🎛️ Filter:',
      stats_flt_all: 'Alle Spiele',
      stats_flt_no_endless: 'Ohne Endlos',
      stats_flt_paid_only: 'Nur Bezahlt',
      toast_cover_local_ok: 'Lokales Cover gespeichert!',
      toast_cover_paste_ok: 'Cover aus Zwischenablage eingefügt!',
      toast_shots_dropped: '{n} Screenshot(s) zum Spiel hinzugefügt!',
      set_backfill_dates_title: '📅 Kaufdaten aus Release-Datum auffüllen',
      set_backfill_dates_desc: 'Füllt alle leeren Kaufdaten bei bezahlten Kopien (Preis > 0) mit dem Release-Datum (bzw. YYYY-01-01, falls nur das Jahr bekannt ist). Vorhandene Kaufdaten bleiben unberührt; vorher wird ein Sicherheits-Backup erstellt.',
      btn_backfill_dates: '📅 Bezahlte Kopien auffüllen',
    }
  };

  const README_HTML = {
    en: `
      <div class="readme-doc">
        <h3>🎮 Welcome to GameTracker PC (All-in-One)</h3>
        <p>GameTracker PC is a standalone Windows desktop app designed to track your games, playtime, costs, sessions, and screenshots locally — while staying <strong>100% Web-JSON compatible</strong> with your separate browser/iPhone Web-App.</p>

        <h4>1. Library &amp; Right Detail Panel</h4>
        <ul>
          <li><strong>Switch Views:</strong> Toggle between compact <em>List View</em> and <em>Cover Grid</em>, or collapse the right Detail Panel anytime.</li>
          <li><strong>Completion Markers:</strong> Mark games as <code>🏆 100%</code> or <code>♾️ Endless</code>. Endless live-service titles are automatically excluded from your story completion rate.</li>
          <li><strong>Checklists &amp; #Tags:</strong> Type <code>- [ ] Task</code> in game notes for clickable checkboxes, and add <code>#Coop</code> or <code>#Modded</code> to filter by tags.</li>
          <li><strong>Right-Click &amp; Multi-Select:</strong> Right-click any game card for instant status, rating (1–10), and GOTY/flag actions, or enable Multi-Select for batch edits.</li>
        </ul>

        <h4>2. Auto-Tracker, Multi-Launcher Scanner &amp; Console Timer</h4>
        <ul>
          <li><strong>Anti-Cheat Safe:</strong> Only reads running process names via standard user permissions (no DLL injection, no overlays, no admin rights).</li>
          <li><strong>Standby-Safe Timing:</strong> Windows Sleep/Hibernate jumps are clamped automatically so standby hours never inflate your playtime.</li>
          <li><strong>Multi-Launcher Scanner:</strong> Run on demand (0% background load) under <em>Tracking → Scan PC Games</em> to link Steam, Epic, Battle.net, EA, Ubisoft, GOG, or custom folders.</li>
          <li><strong>Console Stopwatch:</strong> Use <code>▶ Console Timer</code> in the Detail Panel to time PlayStation/Nintendo sessions with optional "Where I Left Off" notes.</li>
        </ul>

        <h4>3. HowLongToBeat (HLTB) &amp; Metadata</h4>
        <ul>
          <li>New games automatically fetch <strong>Main + Extras</strong> length from HowLongToBeat (falling back to RAWG if unavailable).</li>
          <li>Retroactively fill your whole library with one click in <em>Settings → Appearance &amp; API → Fill Missing HLTB Estimates</em> (never overwrites manual values).</li>
        </ul>

        <h4>4. Screenshots (Win + Shift + S) &amp; Cover Cache</h4>
        <ul>
          <li>Taking a snip with <code>Win + Shift + S</code> during an active session automatically copies it into that game's gallery.</li>
          <li>Open any screenshot to add notes, copy straight to the Windows clipboard (Discord/WhatsApp), or pin it as the game's Detail Banner.</li>
        </ul>

        <h4>5. Casino (Backlog Picker)</h4>
        <ul>
          <li>Pick your next game across 5 modes: <strong>Deluxe Wheel</strong>, <strong>Slot Machine</strong> (1 Jackpot or 3 Finalists), <strong>Mystery Cards</strong>, <strong>Battle Royale Knockout</strong>, and <strong>3D Dice</strong>.</li>
          <li>Use weighted odds (Money Pit, Dust Collector, Favorites, Short Games), HLTB length filters, Blind Mode (<code>???</code>), and Manual Picks.</li>
        </ul>

        <h4>6. 1:1 Web-JSON Sync, Wi-Fi QR Transfer &amp; Backups</h4>
        <ul>
          <li><strong>Web-JSON Export:</strong> Strips all PC-only fields so your browser/iPhone app stays lightweight and clean.</li>
          <li><strong>Wi-Fi QR Transfer:</strong> Under <em>File → Wi-Fi QR Transfer</em>, scan the QR code with your iPhone on the same Wi-Fi to send/receive JSON without cables or cloud accounts.</li>
          <li><strong>Backups &amp; Storage:</strong> Switch between Windows Standard, Portable (<code>GameTrackerData\\</code> next to the .exe), or Custom Folder. Automatic backups run on exit, after sessions, and before every import/restore.</li>
        </ul>
      </div>
    `,
    de: `
      <div class="readme-doc">
        <h3>🎮 Willkommen bei GameTracker PC (All-in-One)</h3>
        <p>GameTracker PC ist deine eigenständige Windows-Desktop-App für Spielebibliothek, Spielzeiten, Kosten, Sessions und Screenshots – und bleibt über <strong>Web-JSON zu 100 % kompatibel</strong> zu deiner separaten Browser-/iPhone-Web-App.</p>

        <h4>1. Bibliothek &amp; rechtes Detail-Panel</h4>
        <ul>
          <li><strong>Ansichten wechseln:</strong> Schalte jederzeit zwischen kompakter <em>Listenansicht</em> und <em>Cover-Grid</em> um oder klappe das rechte Detail-Panel ein.</li>
          <li><strong>Feine Abschlussmarker:</strong> Markiere Titel als <code>🏆 100 %</code> oder <code>♾️ Endlos</code>. Endlosspiele verzerren deine Story-Abschlussquote nicht.</li>
          <li><strong>Checklisten &amp; #Tags:</strong> Schreibe <code>- [ ] Aufgabe</code> in Notizen für anklickbare Haken und nutze <code>#Koop</code> oder <code>#Modded</code> als Filter-Tags.</li>
          <li><strong>Rechtsklick &amp; Stapelbearbeitung:</strong> Rechtsklick auf jede Spielkarte für 1-Klick-Status/Rating oder Multi-Select für mehrere Spiele gleichzeitig.</li>
        </ul>

        <h4>2. Auto-Tracker, Multi-Launcher-Scanner &amp; Konsolen-Timer</h4>
        <ul>
          <li><strong>100 % Anti-Cheat-sicher:</strong> Liest ausschließlich Prozessnamen mit normalen Benutzerrechten (keine DLL-Injektion, kein Overlay, keine Admin-Rechte).</li>
          <li><strong>Standby-sicher:</strong> Windows-Energiesparmodus-Sprünge werden gekappt, damit Standby-Zeit niemals als Spielzeit zählt.</li>
          <li><strong>Multi-Launcher-Scanner:</strong> Läuft nur auf Knopfdruck (0 % Hintergrundlast) unter <em>Tracking → PC-Spiele scannen</em> für Steam, Epic, Battle.net, EA, Ubisoft, GOG &amp; eigene Ordner.</li>
          <li><strong>Konsolen-Stoppuhr:</strong> Mit <code>▶ Konsolen-Timer</code> im Detail-Panel kannst du PlayStation-/Nintendo-Sessions samt „Wo war ich stehen geblieben?“-Notiz erfassen.</li>
        </ul>

        <h4>3. HowLongToBeat (HLTB) &amp; Metadaten</h4>
        <ul>
          <li>Beim Anlegen neuer Spiele wird automatisch die Dauer <strong>Main + Extras</strong> von HowLongToBeat (mit RAWG als Fallback) geladen.</li>
          <li>Rückwirkend für deine gesamte Datenbank genügt ein Klick unter <em>Einstellungen → Darstellung &amp; API → Fehlende HLTB-Zeiten laden</em> (manuelle Werte bleiben unberührt).</li>
        </ul>

        <h4>4. Screenshots (Win + Shift + S) &amp; Cover-Cache</h4>
        <ul>
          <li>Ein Snip mit <code>Win + Shift + S</code> während einer laufenden Session landet automatisch in der Galerie des jeweiligen Spiels.</li>
          <li>Im Lightbox-Viewer kannst du Notizen ergänzen, das Bild in die Zwischenablage kopieren (Discord/WhatsApp) oder als Detail-Banner festpinnen.</li>
        </ul>

        <h4>5. Casino (Backlog-Picker)</h4>
        <ul>
          <li>5 Modi gegen Entscheidungsmüdigkeit: <strong>Deluxe-Rad</strong>, <strong>Slot-Machine</strong> (1 Jackpot oder 3 Finalisten), <strong>Mystery-Karten</strong>, <strong>Battle Royale Knockout</strong> und <strong>3D-Würfel</strong>.</li>
          <li>Inkl. gewichteter Chancen (Money-Pit, Staubfänger, Favoriten, Kurzspiele), HLTB-Längenfilter, Blind-Modus (<code>???</code>) und manueller Kandidaten-Auswahl.</li>
        </ul>

        <h4>6. 1:1 Web-JSON Sync, WLAN QR-Transfer &amp; Backups</h4>
        <ul>
          <li><strong>Web-JSON Export:</strong> Streift alle reinen PC-Daten ab, damit deine Browser-/iPhone-Version sauber bleibt.</li>
          <li><strong>WLAN QR-Transfer:</strong> Über <em>Datei → WLAN QR-Transfer</em> den QR-Code mit dem iPhone im selben WLAN scannen und JSON direkt hin- oder herschicken.</li>
          <li><strong>Speicherort &amp; Backups:</strong> Umschaltbar zwischen Windows-Standard, Portable (<code>GameTrackerData\\</code> neben der .exe) und eigenem Ordner – inkl. Auto-Backups beim Beenden, nach Sessions und vor jedem Import/Restore.</li>
        </ul>
      </div>
    `
  };

  const CHANGELOG_HTML = {
    en: `
      <div class="readme-doc">
        <div class="changelog-entry">
          <h4>v8.5.1 — Comprehensive Audit Fixes, Chunked-List Polish &amp; Demo Isolation</h4>
          <ul>
            <li><strong>Chunked Library Navigation &amp; Selection Preservation:</strong> Arrow-key navigation now traverses the entire sorted library beyond card #150 by auto-loading chunks on demand, and editing or reloading a game past card #150 keeps it visible in the DOM instead of resetting to 150 cards.</li>
            <li><strong>Crash Grace Period Polish:</strong> Clicking the amber grace pill now reports accurately whether the session was saved (<code>+X min</code>) or discarded for being shorter than <code>minSessionMinutes</code>; midnight rollovers during the grace window now record the true pre-crash date in <code>lastPlayed</code>.</li>
            <li><strong>Scanner, Storage &amp; Stats Accuracy:</strong> Epic/GOG scanner entries now filter out non-<code>.exe</code> / helper binaries, Registry paths strip surrounding quotes, custom folder scans skip symlinks, <code>completedAt</code> &amp; <code>purchaseDate</code> enforce strict calendar validation, and the Launcher Deep Comparison <code>Avg €/h</code> now uses paid hours only (matching the Library KPI).</li>
            <li><strong>Demo Mode, Casino Blind Mode &amp; Full EN/DE Polish:</strong> Stopped in-flight HLTB/Metadata batches cleanly when entering Demo Mode, hid real backup/storage/cover-cache info in Settings during Demo Mode, guarded <code>.exe</code> modal edits and <em>+ Add new launcher</em> before prompting, extended Casino Blind Mode (<code>???</code>) to Slot Machine and 3D Dice, removed legacy duplicate <code>#appWatermark</code> CSS, and localized all remaining Backup/Scanner/Modal strings in German.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.5.0 — Crash Grace Period, Performance Boost &amp; Polish</h4>
          <ul>
            <li><strong>Crash Grace Period (0–5 min Slider):</strong> New configurable buffer under <em>Settings → Tracking &amp; Launchers</em> (default: 3 min, 0 = Off). If a tracked game crashes and you relaunch it within the grace window, GameTracker resumes the exact same session without counting downtime or splitting logs. Desktop screenshots are paused during grace, launching a different game finalizes the previous session immediately, and clicking the amber topbar grace pill finalizes on demand.</li>
            <li><strong>Rendering &amp; UI Performance Engine:</strong> Restored <code>content-visibility: auto</code> on library cards in Glass mode by moving heavy GPU <code>backdrop-filter</code> blur to main panels/chrome while keeping crisp translucent cards, added seamless chunked rendering (150 cards/chunk with scroll auto-load) for Library &amp; Backlog, skipped unnecessary Python RPCs on game click when no screenshots/local covers exist, removed unused <code>recentSessions</code> deep-copies from the 2-second status poll, added an in-flight poll guard, and optimized <code>logo.png</code> &amp; <code>icon.png</code> (~1.2 MB leaner).</li>
            <li><strong>Bug &amp; Demo Mode Fixes:</strong> Fixed a critical <code>cmd.exe</code> parenthesis syntax bug in <code>build_exe.bat</code> and switched its Windows metadata writer to a robust Python snippet; prevented Demo Mode from mutating GOTY state, firing false “Saved” toasts, or opening confirm/file-read dialogs before blocking; fixed Frosted Glass on <code>#batchBar</code>; completed remaining German labels in System Info &amp; Health Check; fixed double currency escaping; and cleaned up unused <code>sidebarCollapsed</code> &amp; temp-migration cleanup.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.4.0 — UI, Casino, Export Atomicity, Full EN/DE Analytics &amp; AV-Heuristic Hardening</h4>
          <ul>
            <li><strong>UI &amp; Demo Mode Fixes:</strong> Fixed the bottom/top status bar staying stuck on Demo Sandbox after leaving Demo Mode (<code>_lastStatusBarSig</code> reset), fixed the Library <code>#Tags</code> bar not highlighting active tags or refreshing on note edits, added a sequence guard to Gallery filtering to prevent rapid-switch races, synced the left Help rail highlight across Settings tab switches, cleared <code>dpNotesDirty</code> when deleting a game, guarded Settings folder pickers in Demo Mode, and added live Demo Mode HLTB metric switching.</li>
            <li><strong>Casino Polish:</strong> Added full Casino session reset when toggling Demo Mode on/off, refreshed Mystery Cards and Battle Royale pools when unbanning games, and validated active tables against deleted library games.</li>
            <li><strong>Export Atomicity &amp; Storage Hardening:</strong> Switched auto-backups, CSV, HTML Showcase, Media-ZIP, and <code>storage_config.json</code> to atomic <code>.tmp</code> + <code>os.replace()</code> writes with automatic temp cleanup on failure; fixed millisecond backup reason parsing; filtered non-dict session entries on load/restore; moved cover-cache path resolution inside the storage lock; and guarded app shutdown with a dedicated lock.</li>
            <li><strong>Full EN/DE Parity in Session Analytics &amp; Gallery:</strong> Completed German translations across Session Analytics (Overview, Behavior, YoY, Timeline, Wrapped) and Gallery while keeping English as the default language.</li>
            <li><strong>Build &amp; Antivirus Heuristic Cleanup:</strong> Disabled UPX in <code>GameTracker.spec</code> (<code>upx=False</code>), updated <code>build_exe.bat</code> to auto-bootstrap <code>.venv</code>, pin PyInstaller 6.x, disable UPX (<code>--noupx</code>), and embed Windows <code>v8.4.0</code> version metadata; removed <code>subprocess</code> and <code>AttachThreadInput</code> from <code>core/win_utils.py</code>; and refreshed <code>SECURITY.md</code> for the standalone portable <code>GameTracker.exe</code>.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.4 — Full Stability, Database &amp; Build Hardening Audit (20 Fixes)</h4>
          <ul>
            <li><strong>Database &amp; Storage Hardening:</strong> Fixed misplaced <code>bgGlassCards</code> fallback overriding <code>bgGlassIntensity</code> in <code>update_desktop_settings()</code>; guarded <code>load()</code> against corrupt non-object JSON roots (e.g. <code>[]</code>) so stale RAM state never leaks across storage switches; added pre-migration target DB backup, atomic copy, and stale <code>portable.flag</code> cleanup on storage migration; enforced <code>allow_nan=False</code> in Media-ZIP exports; and improved German CSV exports for Excel (decimal comma + <code>∞</code>).</li>
            <li><strong>Demo Mode &amp; Background Safety:</strong> Enabling Demo Mode now automatically stops running HLTB batches and Wi-Fi LAN-Sync servers, blocks <code>open_game_media_folder()</code> folder creation, prevents window-geometry writes while in Demo Mode, aligns demo <code>hltbData</code> keys &amp; <code>#Tags</code>, and adds frontend demo guards across all mutating settings/modals.</li>
            <li><strong>Tracker, Screenshots, Scanner &amp; Window Lifecycle:</strong> Fixed shutdown race and orphaned session prevention for deleted games in <code>ProcessTracker</code>; switched Screenshot <code>move</code> mode to copy-then-verify-then-unlink with Pillow/size validation (zero original screenshot loss); tightened PC scanner filters (no Twitch→itch.io false positives or <code>Observer.exe</code> exclusions); added async quit for the frameless <code>✕</code> button, single-write maximized geometry saving, and pywebview 5/6 <code>FileDialog</code> compatibility + safe dependency upper bounds in <code>requirements.txt</code>.</li>
            <li><strong>UI Reliability:</strong> Fixed non-locking <code>savingGameModal</code> double-click guard and <code>dpNotesDirty</code> reset on Edit save, added in-flight lock to Session Save, fixed Battle Royale inter-round click race and Demo <code>completedAt</code> cleanup, surfaced offline aborts in Metadata Batch Fetch, removed dead status-bar DOM lookups, and fixed the German Emblem Opacity slider label (0–40%).</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.3 — Automated Release Build &amp; App Icon Spec Fix</h4>
          <ul>
            <li><strong>Repaired PyInstaller Spec &amp; Multi-Size Icon:</strong> Rebuilt <code>GameTracker.spec</code> with <code>web;web</code> assets, <code>collect_all</code> hooks for <code>webview</code> and <code>howlongtobeatpy</code>, required hidden imports (<code>pystray._win32</code>, <code>qrcode.image.svg</code>), windowed mode (<code>console=False</code>), and refreshed multi-resolution <code>web/icon.ico</code>.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.2 — Automated GitHub Release Workflow Baseline</h4>
          <ul>
            <li><strong>GitHub Actions Release Pipeline:</strong> Switched binary distribution to automated Windows builds producing portable <code>GameTracker.exe</code>, clean source archives, and verifiable <code>SHA256SUMS.txt</code> checksums.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.1 — HLTB Tooltip Fix, GPU Glass Performance &amp; Demo Polish</h4>
          <ul>
            <li><strong>HLTB Progress Bar Tooltip Fixed:</strong> Removed <code>pointer-events: none</code> on <code>.card-hltb-bar</code>, added a comfortable 10 px hover hit-zone with subtle 4 px hover feedback, stopped showing a fake 2% bar on 0 h unplayed games, and displayed true uncapped percentages (e.g. 145%) in the tooltip.</li>
            <li><strong>GPU &amp; Scroll Performance:</strong> Added a dedicated lightweight <code>web/logo_glow.png</code> (160×160) for the blurred Ambilight backdrop (~40× fewer GPU pixels), removed redundant second blurs on Grid rating badges and modal backdrops, cleared remaining blur rules when Glass Look is set to 0%, made the global scroll listener passive, and skipped redundant DOM updates during idle 2s status-bar polls.</li>
            <li><strong>Demo Mode Polish:</strong> Aligned all 18 demo games with the exact production schema (<code>estimatedHours</code>, <code>hltbData</code>, <code>is100Percent</code>, <code>isEndless</code>, <code>releaseYear</code>, clean integer/null ratings), enabled demo banners/screenshots inside the Detail Panel, and preserved live demo settings across tab switches.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.0 — Global Safe Demo Mode, Redesigned Mako Rado Theme (Default), Close-to-Exit Default &amp; Glass Audit Fixes</h4>
          <ul>
            <li><strong>Global 100%-Safe Demo Mode (Bottom Status Bar):</strong> Replaced the old Analytics-only preview button with a global <strong>🧪 Demo</strong> toggle on the right side of the bottom status bar. Loads 18 curated sample games across all launchers, offline SVG covers, 12 demo screenshots, ~115 sessions spanning 13 months, and 3 GOTY years — protected by a <strong>2-layer write-protection lock</strong> (UI sandbox + hard RAM-only lock across 46 mutating Python API methods) so your real database can never be modified.</li>
            <li><strong>Redesigned <em>Rado ★</em> Theme (New Default):</strong> Rebuilt the Rado Signature Theme around the NieR × FF7 logo palette (Mako emerald <code>#2ee6a6</code>, ice cyan <code>#5ce1e6</code>, antique gold <code>#d4b46a</code>, deep slate <code>#071016</code>), set it as the default theme for fresh starts and settings resets, and added a standalone <strong>Mako</strong> accent chip.</li>
            <li><strong>Close Button (<code>✕</code>) Exits by Default:</strong> Changed <em>Minimize to System Tray on Close</em> to <strong>Off</strong> by default so clicking <code>✕</code> exits cleanly unless users opt into tray minimization. The top-bar <strong>⏻ Quit</strong> button stays fixed in place.</li>
            <li><strong>Glass &amp; Responsive Polish:</strong> Restored glass-mode hover/selected borders on Library, Gallery, and Stats cards plus Casino reveal gold and Settings danger borders; capped Detail Panel width on narrow windows; eliminated the 1-frame startup theme/layout flash; and refreshed <code>README.md</code> and <code>CHANGELOG.md</code> in concise, security-focused English.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.2.0 — New NieR × FF7 RADO Logo, Floating vs. Flush Acrylic Glass &amp; 2-Layer Ambilight Controls</h4>
          <ul>
            <li><strong>New NieR:Automata × Final Fantasy VII RADO Logo:</strong> Replaced all app brand assets (<code>web/logo.png</code>, <code>web/icon.png</code>, and multi-resolution <code>web/icon.ico</code>) with the new Mako-glow winged RADO crest across the titlebar, background, About screen, System Tray, Wrapped export, and EXE icon.</li>
            <li><strong>Floating Glass (Default) &amp; Flush Acrylic Toggle:</strong> Added a live switcher under <strong>Settings → Appearance</strong> between <strong>Floating Glass</strong> (rounded frosted panels hovering over the glowing backdrop with Fitts’s-Law maximized top bar) and <strong>Flush Acrylic Glass</strong> (seamless edge-to-edge panels).</li>
            <li><strong>Full-Window 2-Layer Logo Stage &amp; Live Sliders:</strong> Moved the logo behind the entire window so Topbar, Discord Icon Rail, Detail Panel, and Status Bar catch real Mako/cyan Ambilight colors through true Acrylic glass (<code>blur + saturate</code>). Added dedicated live sliders for <strong>Emblem Opacity (0–40%)</strong>, <strong>Logo Size (40–140%)</strong>, <strong>Background Color Spread (0–100%)</strong>, and <strong>Logo Glow &amp; Radiance (0–100%)</strong>.</li>
            <li><strong>Complete Surface Glassification &amp; 9 Layout Safeguards:</strong> Glassified remaining Detail Panel tiles/inputs, Topbar/Statusbar pills, inner Stats/Analytics/GOTY/Settings boxes, and popups; added dynamic cover color ambient tint inside the Detail Panel, pixel-exact Floating splitter math, zero ghost borders on collapsed Detail Panel, clipped close-button hover, and mid-drag slider snapback protection.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.1.0 — Discord-Style Icon Rail, 43 Customizable Vector Icons &amp; Full-App Unified Frosted Glass</h4>
          <ul>
            <li><strong>Discord-Style Narrow Icon Rail (64 px):</strong> Replaced the wide sidebar with a sleek, counter-free 64 px vector icon rail featuring grouped collection/analytics sections, left-edge glowing active indicator pills, and instant floating frosted-glass hover tooltips.</li>
            <li><strong>43 Curated Vector Icons (Customizable in Settings):</strong> Every one of the 9 rail entries (<em>Library, Backlog, Casino, Stats, Session Analytics, Gallery, GOTY, Quick Search, Help</em>) now offers 4–5 bespoke vector icons selectable live under <strong>Settings → Appearance → Sidebar Icons</strong>, persisted in <code>desktopSettings.sidebarIcons</code> with 1-click Reset.</li>
            <li><strong>Full-App Unified Frosted Glass:</strong> Added subtle theme-aware ambient lighting behind all 6 themes and unified frosted glass across the merged frameless header, left icon rail, bottom status bar, Detail Panel (including inner sections &amp; GOTY box), Settings sidebar, Casino panels, Gallery cards, modals, and toasts — all controlled together by the 0–100% Glass Look slider.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.0.0 — Frameless Merged Titlebar, Hardened JSON Bridge &amp; 16 Polish Fixes</h4>
          <ul>
            <li><strong>Frameless Merged Windows 11 Titlebar:</strong> Replaced the standard OS window bar with a seamlessly integrated header featuring DPI-exact Win32 dragging, double-click &amp; top-edge snap maximize, 8-edge invisible resizing, Windows 11 DWM rounded corners, taskbar-safe work-area maximize, and crisp top-right window controls (<code>—</code> / <code>□</code> / <code>✕</code>). The <strong>⏻ Quit</strong> button sits cleanly centered between <em>Shots: On</em> and the right window buttons.</li>
            <li><strong>Window &amp; System Tray Fixes:</strong> Preserves maximized state across System Tray hide/show cycles, reliably brings the window to the foreground on wake (with <code>AttachThreadInput</code> fallback), and persists geometry on move/resize via a debounced saver.</li>
            <li><strong>Hardened JSON Import &amp; Export (6 Fixes):</strong> Missing/0 <code>updatedAt</code> no longer overwrites newer PC data; ISO-8601 <code>updatedAt</code> strings parse cleanly; invalid <code>customLaunchers</code> types can no longer corrupt or crash merges; invalid GOTY years are filtered; renaming + reusing an old title in the same import works cleanly; Web-JSON exports write atomically with <code>allow_nan=False</code> and incoming merges sanitize non-finite values.</li>
            <li><strong>Statistics, Analytics, Settings &amp; Backend Polish:</strong> Scoped Backlog Forecast pace to active Stats filters, removed stale <code>Details →</code> hints when resizing windows larger, scoped Analytics monthly Top-5 games to the selected year, localized remaining Analytics/Settings/CSV strings, re-applied active Settings search on re-render, and closed remaining unlocked <code>storage.state</code> reads.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.9.0 — Seamless Multi-EXE Tracking, Path Sanitization &amp; Polish (10 Fixes)</h4>
          <ul>
            <li><strong>Seamless Multi-EXE Tracking:</strong> When a single game has multiple executables linked (e.g. <code>Wow.exe</code> + <code>WowClassic.exe</code>), switching between overlapping processes now hands off the active session seamlessly without splitting it.</li>
            <li><strong>Smart EXE Path &amp; Live State Sync:</strong> Pasting full Windows/POSIX paths into <code>.exe</code> fields automatically extracts the clean <code>basename.exe</code>; removing or ignoring a tracked <code>.exe</code> stops tracking immediately; renaming a game live updates the active session title; and assigning an <code>.exe</code> already used by another game shows a helpful warning.</li>
            <li><strong>UI &amp; Localization Polish:</strong> Added Enter-key submit &amp; full DE/EN labels in the <code>.exe</code> modal, localized remaining <code>runAction()</code> toasts, awaited async <code>switchView()</code> calls (<code>btnDpAllShots</code>, <code>jumpToGameInLibrary</code>, <code>open-help:*</code>), added an in-flight guard for <em>Cache All Covers</em>, and added debounced window-resize overflow checks for Stats cards.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.8.0 — Zero-Glitch UX, Full Thread-Safety, Complete Localization &amp; 35 Hardening Fixes</h4>
          <ul>
            <li><strong>Snappy, Glitch-Free Navigation:</strong> <code>switchView()</code> now resets scroll to top, skips redundant re-renders/fade flickers when clicking the active tab, guards unsaved Detail Panel notes before leaving Library, and avoids an unnecessary initial Library render when starting on another default view. Switching games also resets Detail Panel scroll to the top.</li>
            <li><strong>Glass, Stats &amp; Click Polish:</strong> Disabled <code>content-visibility: auto</code> in Glass mode to prevent WebView2 blur flicker; switched Stats cards to density-responsive <code>22.5rem</code> height with non-wrapping pie legends and smart <em>Expand →</em> hints only on cards with overflow or extra data; fixed the dead <code>#libStatusRow</code> selector in <code>jumpToGameInLibrary()</code> and CRLF (<code>\r\n</code>) checklist parsing.</li>
            <li><strong>Double-Click &amp; Race Guards:</strong> Added in-flight locks on Save Game, Detail HLTB Auto-Fetch, Save Session, PC Scanner, Scanner Apply, Backup Restore, and HLTB batch polling; fixed Battle Royale mid-spin guard, Gallery filter sequence counter, Settings rapid tab-switch race, LAN-Sync early-close server cleanup, Edit Modal <code>dpNotesDirty</code> reset, and Metadata batch offline-detection accuracy; switched Casino winner “Accept &amp; Play” to atomic <code>patch_game()</code> + <code>jumpToGameInLibrary()</code>.</li>
            <li><strong>Complete Backend Thread-Safety &amp; Data Hardening:</strong> Added <code>storage._lock</code> around all state reads in <code>tracker.py</code>, <code>screenshots.py</code>, <code>hltb.py</code>, and <code>api.py</code>; cleaned up orphaned screenshot files if <code>add_game_media()</code> fails; capped RAWG responses at 2 MB; replaced raw <code>int()</code>/<code>float()</code> casts with <code>_safe_int()</code>/<code>_safe_float()</code>; validated real calendar dates in <code>normalize_release_info()</code> (1970–2100); reset <code>_last_saved_hash</code> on storage switch and used <code>utf-8-sig</code> for <code>storage_config.json</code>.</li>
            <li><strong>Complete DE/EN Localization:</strong> Localized all ~30 remaining modal labels, shortcut descriptions, and buttons in <code>app.html</code>, remaining JS dialogs in <code>app_analytics.js</code>, and HTML showcase terms, plus removed the duplicate <code>btn_refresh</code> i18n key.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.7.0 — Precision Polish, Handle-Only Drag &amp; Drop, Thread Safety &amp; Data Integrity (7 Fixes)</h4>
          <ul>
            <li><strong>Handle-Only Drag &amp; Drop:</strong> Stats cards and GOTY slots now arm <code>draggable</code> exclusively when grabbing their <code>⋮⋮</code> handle — normal clicks, text selection, and quadrant clicks never trigger accidental drags.</li>
            <li><strong>Interactive Stats Detail Modal:</strong> Clicking <em>View all</em> buttons (e.g. Low-Rated Time Sinks) inside <code>#statDetailModal</code> now cleanly transitions to the full ranking list, and jumping to a game closes both modals.</li>
            <li><strong>Flicker-Free Glass Scrolling:</strong> Switched <code>.game-card</code> CSS containment to <code>contain: layout style</code> (removing <code>paint</code>) so Chromium/WebView2 frosted glass never flickers during fast scrolling.</li>
            <li><strong>Protected Manual HLTB Estimates:</strong> Fixed <code>patch_game()</code> so editing estimated hours on a game with existing HLTB data properly marks <code>estimatedManual = True</code> instead of letting HLTB batch/metric switches overwrite it.</li>
            <li><strong>1:1 Health Check &amp; Cleanup Parity:</strong> Aligned <code>run_health_check()</code> with <code>cleanup_health_issues()</code> using <code>is_file()</code> checks and scanning all orphaned cover image formats (not only <code>custom_*</code>).</li>
            <li><strong>Thread-Safe Fast UI Snapshots &amp; Legacy NaN Scrubbing:</strong> <code>get_state_for_ui()</code> now shallow-copies nested lists/dicts under lock (eliminating concurrent iteration races while staying ~2 ms fast), and <code>load()</code> / <code>restore_backup()</code> sanitize any legacy <code>NaN</code>/<code>Infinity</code> floats before <code>allow_nan=False</code> saves.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.6.0 — Casino Fix, GOTY Details &amp; Drag-Drop, Uniform Stats + Drag-Drop, Performance &amp; Hardening (49 Fixes)</h4>
          <ul>
            <li><strong>Casino Restored:</strong> Fixed the <code>casino.banIds</code> → <code>casino.bannedIds</code> crash in <code>getCasinoPool()</code> so all 5 Casino modes (Deluxe Wheel, Slot Machine, Mystery Cards, Battle Royale, 3D Dice) work seamlessly again.</li>
            <li><strong>GOTY in Game Details &amp; Drag-and-Drop:</strong> Assign or remove Personal GOTY ranks (#1–#5 for any year) directly inside the Detail Panel with smart conflict dialogs (<strong>Swap</strong> within the same year, <strong>Insert &amp; shift down</strong>, or <strong>Replace</strong>); reorder or move slots via Drag &amp; Drop in the GOTY Hall of Fame tab.</li>
            <li><strong>Uniform Stats Cards + Expand Modal + Drag-and-Drop:</strong> All Stats cards now share a clean uniform height (preventing <em>Spending by Year</em> from stretching neighbors), open their complete untruncated view in a modal on click, and can be freely reordered via Drag &amp; Drop (persisted in settings with a <em>Reset Layout</em> button).</li>
            <li><strong>Reorganized Settings Menu:</strong> Grouped all visual cards at the top of <em>Appearance &amp; General</em>, introduced a dedicated <em>General, Formats &amp; Casino</em> card, moved <em>Screenshot Notifications</em> into the Screenshots card, added a <em>Data Tools</em> heading, and combined <em>Reset &amp; Danger Zone</em>.</li>
            <li><strong>Performance &amp; SSD Engine (~90× Faster UI Reload, 4.6× Faster Saves):</strong> Replaced <code>copy.deepcopy</code> in <code>get_state_for_ui()</code> with shallow copies; switched internal DB &amp; auto-backups to compact JSON with <code>allow_nan=False</code>; cached <code>applyToDOM()</code> by language, <code>getEnrichedSessions()</code> in Analytics, <code>scopedPrice</code> in Stats, and sort keys in <code>sortGamesBySpec()</code>; added <code>decoding="async"</code>, <code>contain: layout style paint</code>, quiet background screenshot refreshes, search debouncing, <code>ZIP_STORED</code> for images in Media-ZIP exports, Registry-change-only autostart writes, and batched Scanner Auto-HLTB with offline fail-fast.</li>
            <li><strong>Security, JSON Bridge &amp; Bug Fixes:</strong> Fixed <code>_parse_num()</code> NaN/Infinity corruption risk, non-blocking HLTB timeout (<code>shutdown(wait=False)</code>), <code>patch_game()</code> stale <code>localCover</code>, Edit Modal background tracker-hour protection, <code>toggle_pause()</code> final seconds, Web-JSON merge PC-tracker protection + BOM (<code>utf-8-sig</code>) + GOTY dedup + linear indexing, Pillow/size validation on screenshot &amp; Wrapped PNG paths, LAN-Sync 15s timeout &amp; lock safety, screenshot loop guard, Health Cleanup for all orphaned covers &amp; dead banners, card cover <code>onerror</code> fallback, fuzz-hardened settings/GOTY validation, and localized status bar &amp; toasts.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.5.0 — SSD Protection, Hardened Security, Offline Fail-Fast &amp; Tracker Overhaul (56 Fixes)</h4>
          <ul>
            <li><strong>SSD &amp; PC Efficiency:</strong> Added payload-hash deduplication in <code>save()</code>, dirty-only <code>exit</code> auto-backups, unchanged window-geometry skip, zero-<code>mkdir</code> cached <code>get_backup_info()</code>, startup write-probe skip for existing standard DBs, batched saves in HLTB batch (every 15) &amp; multi-screenshot imports, blocking <code>accept()</code> in Single-Instance wake listener (zero 1s CPU wakeups), and smart <code>setup_and_run.bat</code> dependency caching.</li>
            <li><strong>Process Tracker &amp; Scanner Overhaul:</strong> Switched tracker timing to <code>time.monotonic()</code> (immune to DST/NTP clock jumps), moved <code>psutil</code> scans outside the tracker lock, protected all tracker DB writes with <code>storage._lock</code>, added final-second ticking on exit/stop, independent manual stopwatch ticking, fast <code>exe → game</code> lookup map, Unreal Engine 4/5 <code>max_depth=3</code> scanning with symlink &amp; asset-folder exclusions, and verified Epic/GOG install directories.</li>
            <li><strong>Offline Resilience &amp; Security Hardening:</strong> Added fail-fast offline aborts for Cover Cache, HLTB Batch, and Metadata Batch Fetch; real 6s timeout for HLTB lookups; 9s <code>AbortController</code> timeouts, search-sequence guards &amp; Wikidata HTTP checks; SSRF/redirect protection &amp; Pillow image verification on cover downloads/uploads; 15 MB cover &amp; 25 MB JSON import caps; CSV formula-injection neutralization; safe <code>GT.cssUrl()</code> &amp; escaped currency symbols; Content-Security-Policy header; timing-safe LAN-Sync token &amp; expiry checks with <code>Cache-Control: no-store</code>; 64-bit safe <code>SHGetKnownFolderPath</code> &amp; wake-socket <code>recv</code> timeout.</li>
            <li><strong>Tray, UX &amp; Accuracy Polish:</strong> Bidirectional Tray ↔ App sync with dynamic live tooltips, crisp <code>LANCZOS</code> Tray icon, reliable Windows 11 foreground focus &amp; minimized-start maximize restoration, emergency shutdown guard in <code>main.py</code>, stable-size 4K screenshot detection, arrow-key unsaved-notes protection, live checklist toggle sync, protected Edit/Session modal backdrops, <code>reloadSeq</code> race guard, exact negative YoY sign &amp; even-count session median, <code>timedelta</code> session math + <code>lastPlayed</code> update on session edit, non-overlapping Grid multi-select badges, localized DE/EN UI strings, <code>prefers-reduced-motion</code> support, and clean Casino slot &amp; confetti behavior.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.4.0 — Deep Audit &amp; Performance Overhaul (38 Fixes &amp; Optimizations)</h4>
          <ul>
            <li><strong>Performance Engine:</strong> Added CSS <code>content-visibility: auto</code> for smooth Glass-mode scrolling, fixed 60 fps Casino wheel canvas reallocation on 125%/175% DPI displays, reused Slot Machine DOM nodes instead of 35×/sec <code>innerHTML</code> churn, paused 2s statusbar polling while minimized to tray, switched <code>get_state_for_ui()</code> to a single <code>os.scandir()</code> pass, skipped idle process polling when 0 games are linked, moved Analytics session-media counts into memory, added O(1) GOTY &amp; single-pass KPI lookups, in-place Heatmap day detail updates, and 60-item chunked Gallery loading with <code>decoding="async"</code>.</li>
            <li><strong>Data Safety &amp; Atomicity:</strong> Added atomic <code>patch_game()</code> under lock for Detail Panel quick edits, Context Menu actions, and Batch Metadata Fetch (with <code>try/finally</code> lock guard) so Auto-Tracker playtime is never overwritten; auto-backs up corrupt <code>gametracker_db.json</code> before falling back; unified shutdown flow prevents duplicate backups on Quit; Web-JSON merge now preserves <code>estimatedManual</code>, <code>hltbData</code>, and intentional empty PC <code>completedAt</code>; consistent cache invalidation across storage switches &amp; cleanups.</li>
            <li><strong>UX, Navigation &amp; Windows Polish:</strong> Full <code>↑</code>/<code>↓</code>/<code>Enter</code> keyboard selection in Command Palette (<code>Ctrl+K</code>) with fixed double-escaping; <code>Esc</code>-cancel &amp; re-entrancy safety for native confirm/prompt dialogs; Undo-preserving toasts; visible-only Multi-Select pruning &amp; instant card toggling; smart <code>jumpToGameInLibrary()</code> from Stats, GOTY, Backlog, and Command Palette; unsaved Detail Panel notes indicator &amp; switch prompt; viewport-clamped Context Menu; scroll/resize closing for comboboxes; Timeline <em>Load more</em> pagination; aligned PC launchers; incomplete Steam/Epic download filtering + auto-HLTB on scanner imports; 64-bit typed Win32 <code>HWND</code> calls, Clipboard retry delay, and clean Tray icon handle &amp; menu sync.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.3.0 — Strict Completed Date, Performance Engine &amp; 15 Reliability Fixes</h4>
          <ul>
            <li><strong>Strict Completed Date:</strong> Only games with status <em>Completed</em> keep a Completed Date — switching to Dropped, Backlog, or Active clears it immediately (including legacy cleanup), the Detail Panel hides the row for non-completed games, the Edit Modal toggles/pre-fills it live, and a new <code>✕</code> button lets you clear the date in one click.</li>
            <li><strong>Performance &amp; Responsiveness:</strong> Added in-memory caching for backup stats (eliminates 2s disk/NAS polling I/O) and Pillow dominant cover colors, debounced Library/Backlog search (120 ms) with smart dropdown/Detail Panel skip logic, and batched single-write <code>save()</code> for Multi-Launcher imports &amp; batch cover caching.</li>
            <li><strong>Data &amp; UX Reliability:</strong> Quiet background updates (autosave, HLTB, cover cache) no longer wipe unsaved Detail Panel notes, Settings edits, or active Casino spins; <code>quickSave</code> always reads fresh state so tracker hours are never overwritten; deleting games removes (and Undo restores) their sessions, plus Orphaned Sessions cleanup in Health Check; background cover caching now refreshes dynamic cover color immediately; full 2D arrow-key navigation (<code>←</code>/<code>→</code>/<code>↑</code>/<code>↓</code>) in Cover Grid mode.</li>
            <li><strong>Sync, Media &amp; Stats Hardening:</strong> Fixed Web-JSON merge retaining stale <code>localCover</code> on cover URL changes, guarded background cover downloads against race conditions, tightened media filename/<code>is_file()</code> &amp; game-existence checks, scoped Multi-Copy Stats accurately when filtering by launcher, and upgraded Wi-Fi QR Sync to <code>ThreadingHTTPServer</code> with localized German/English status messages.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.2.0 — Adjustable Glass Slider, Purchase-Date Backfill &amp; Audit Polish</h4>
          <ul>
            <li><strong>Adjustable Glass-Look Slider (0% – 100%):</strong> Replaces the binary glass toggle with a live slider in <em>Appearance</em> that smoothly tunes card translucency and frosted blur independently from the Rado emblem intensity (0% = fully solid).</li>
            <li><strong>1-Click Purchase-Date Backfill:</strong> New button in <em>Maintenance</em> fills all empty purchase dates on paid copies (<code>price &gt; 0</code>) from each game's release date (with <code>YYYY-01-01</code> year-only fallback), shows an exact preview first, never overwrites existing dates, and creates an automatic safety backup.</li>
            <li><strong>7 Audit &amp; Reliability Fixes:</strong> Eliminated millisecond ID collisions for rapidly added games, manual sessions, and screenshots via UUID suffixes; restored clear selected-card highlight in Glass mode; moved the Rado watermark into a dedicated <code>#mainStage</code> wrapper (zero stray scroll space); auto-refreshed Disk Storage Overview after cleanups/backups/search; added clean error handling &amp; toasts for CSV/HTML/Media-ZIP exports; included orphaned <code>custom_*</code> covers &amp; broken <code>local://</code> refs in Health Check cleanup; and added Riot/Rockstar/Amazon/itch.io to PC-without-EXE health checks.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.1.0 — Full Stability &amp; Polish Update (22 Audit Fixes)</h4>
          <ul>
            <li><strong>Stats &amp; Charts Fixed:</strong> Fixed broken Rating Distribution bar chart classes (<code>rating-bars</code> / <code>rating-bar-fill</code> / <code>rating-count</code>), consistent non-endless Completion &amp; 100% Trophy percentages, NaN-safe genre ratings, and Top-8 descending Activity by Year.</li>
            <li><strong>Media, Covers &amp; Wrapped PNG:</strong> Fixed Wrapped PNG export under <code>file://</code> via base64 logo loading, protected custom local covers from <em>Clear Cover Cache</em>, fixed switching covers back from local to online URLs, prevented Edit-Modal Cancel from persisting unsaved local covers, added a global Drag-&amp;-Drop navigation guard, and added a <code>➕</code> screenshot picker button in the Detail Panel.</li>
            <li><strong>Tracker, Scanner &amp; Data Safety:</strong> Auto-saves an active Console Stopwatch on Quit, matches Stopwatch <code>sessionId</code> for linked screenshots, discards in-memory sessions when deleting a tracked game, restricts Xbox drive scans to local <code>DRIVE_FIXED</code> disks, protects PC purchase dates during Web-JSON merges, guards against nested storage migration folders, hardens 64-bit Single-Instance mutex calls, and wraps Web-JSON export writes cleanly.</li>
            <li><strong>UI &amp; Polish:</strong> Scoped the centered Rado watermark cleanly to the main content area, guarded rapid <code>↑</code>/<code>↓</code> Detail Panel renders against async races, prevented <code>Enter</code> from hijacking focused buttons, fixed Grid-card rating fallback when Release Year is hidden, fixed the <code>📸 Shots</code> tooltip path, and stopped Casino animations/audio when switching tabs.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.0.0 — Rado Glass Edition, Stats Overhaul, Multi-Launcher Import &amp; Media Upgrades</h4>
          <ul>
            <li><strong>Audit Bugfixes:</strong> Fixed English Wi-Fi QR transfer labels (<code>core/lan_sync.py</code>), cleaned up docstring escape warning in <code>core/screenshots.py</code>, and made HTML showcase export headers honor the selected currency symbol.</li>
            <li><strong>Rado Glass &amp; Appearance:</strong> Centered Rado watermark with live opacity slider &amp; light glass cards, Cover Grid zoom slider, dynamic cover color tinting in Detail Panel, toggleable card elements (HLTB, €/h, Genres, Year), tabular numbers + Tech display font, and smooth view transitions with <em>Reduce Animations</em>.</li>
            <li><strong>Library, Media &amp; Import:</strong> Expanded local Multi-Launcher import (Steam, Epic, Battle.net, EA, Ubisoft, GOG, Xbox, Riot, Rockstar), purchase date per copy, local cover picker &amp; <code>Ctrl+V</code> paste, keyboard navigation (<code>↑</code>/<code>↓</code>/<code>Enter</code>), drag-&amp;-drop screenshots into Detail Panel, and Rado-styled Wrapped PNG export.</li>
            <li><strong>Backups &amp; Maintenance:</strong> Weekly milestone backup protection (last 4 weeks) and visual disk storage breakdown for Database, Cover Cache, Screenshots, and Backups.</li>
            <li><strong>Stats Overhaul (8 New Tools):</strong> Global Stats filter bar, Backlog Time &amp; Value Forecast, Spending by Year, HLTB vs. Reality factor, Launcher Deep Comparison table, Release Era &amp; Decades chart, 100% Trophy &amp; Drop analysis, and Price vs. Rating 4-Quadrant Matrix.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.4.0 — Top-Bar Quit &amp; Screenshot Toggle + v6.3 Polish Fixes</h4>
          <ul>
            <li><strong>New Top-Bar Layout:</strong> Moved the <strong>Tracker</strong> status pill next to <em>Settings</em>, added a live <strong>📸 Shots</strong> 1-click toggle pill (<em>Off / On / Live</em>, bidirectionally synced with Settings), and placed a dedicated 1-click <strong>⏻ Quit</strong> button on the far right.</li>
            <li><strong>Cleaner Status Bar:</strong> Removed the redundant Tracker &amp; Screenshot indicators from the bottom bar so it stays focused on Backups, Storage, Web-JSON sync age, and live session time.</li>
            <li><strong>Bugfixes:</strong> Fixed <em>Rado ★</em> theme persistence across restarts, fixed Cover Grid 16:10 image height &amp; top-left badge positioning, prevented Detail Panel backdrop glow squishing, fixed Detail Panel splitter click-without-drag width reset, and unified remaining currency/playtime formatting in Stats &amp; Session Analytics.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.3.0 — Rado Signature Theme, 3-Value HLTB Offline Switch, Settings Search &amp; Stability Fixes</h4>
          <ul>
            <li><strong>Critical Fix:</strong> Fixed the JavaScript syntax error in <code>app_analytics.js</code> that blocked Settings tabs, Tracker polling, Help &amp; Docs, and Session Analytics tabs; added a strict pre-build syntax scanner and Auto-Save load guard.</li>
            <li><strong>Bidirectional Live Sync (Settings ↔ Casino):</strong> Sound effects and Jackpot Confetti toggles now synchronize instantaneously in both directions.</li>
            <li><strong>HLTB 3-Value Cache:</strong> Stores <em>Main Story</em>, <em>Main + Extras</em>, and <em>Completionist</em> together locally so switching the HLTB target in Settings updates all non-manual games instantly offline (stripped cleanly on Web-JSON export).</li>
            <li><strong>Rado Signature Theme &amp; Accent Override:</strong> New 6th theme tailored to your Rado logo (<code>#08111a</code>, NieR cyan &amp; Dragon Ball gold) plus optional accent color override across all themes.</li>
            <li><strong>Layout &amp; Card Polish:</strong> Collapsible icon-only left sidebar, draggable resizable Detail Panel, blurred Cover-Backdrop-Glow in Detail Panel, subtle 3px HLTB progress bar &amp; live-tracking green glow on active game cards, and frosted-glass Grid rating badge with hover zoom.</li>
            <li><strong>Settings &amp; Convenience:</strong> Live Settings search bar across all 6 categories, Custom Launchers chip manager, Decimal vs. <code>125h 30m</code> playtime format, remembered Library/Backlog sort order, iPhone Web-JSON sync age in the bottom status bar, and 100% EN/DE Settings localization.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.2.0 — Custom Rado Logo, Modern 2-Column Settings &amp; Dropdown Fix</h4>
          <ul>
            <li><strong>Custom Rado App Icon &amp; Branding:</strong> Embedded the custom Dragon Ball × NieR:Automata Rado crest across the top bar, About banner, System Tray, and Windows <code>.exe</code> icon.</li>
            <li><strong>Clean Centered Top Bar:</strong> Removed the redundant classic menu bar in favor of a calm modern header with centered <strong>+ Add Game</strong> and <strong>⚙️ Settings</strong> actions plus the Live Tracking pill.</li>
            <li><strong>Modern 2-Column Settings with Auto-Save:</strong> Vertical sidebar navigation, animated toggle switches, instant auto-save (<code>Saved ✓</code>), interactive chip list for ignored processes, and integrated Help/README/Changelog/Logs.</li>
            <li><strong>New Options:</strong> Configurable Currency Symbol (<code>€ / $ / £</code>), HLTB Target Metric (<em>Main + Extras / Main Story / Completionist</em>), Default Startup View, Cover Cache size indicator &amp; Clear Cache button, and <em>Reset Settings Only</em>.</li>
            <li><strong>Bugfix:</strong> Fixed searchable combobox (Type-to-Filter) vertical item squishing in Chromium/WebView2 and stabilized Detail Panel banner height.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.1.0 — Casino, HLTB Hybrid, Searchable Dropdowns &amp; Full EN/DE i18n</h4>
          <ul>
            <li><strong>Full EN / DE Language Switcher:</strong> Starts in English on first launch; live switchable to German across UI, System Tray, notifications, exports, README, and Wi-Fi Sync.</li>
            <li><strong>Sidebar Split (Backlog &amp; Casino):</strong> Dedicated Backlog view with its own independent sort/filter bar + brand-new <strong>Casino</strong> view.</li>
            <li><strong>Complete Casino Suite:</strong> Deluxe Wheel (marquee lights, rim pins, bouncing pointer, weighted slices, Blind Mode, up to 24 segments), Slot Machine (1 Winner &amp; 3 Finalists), 3D Mystery Cards, Battle Royale Elimination Wheel, 3D Dice, HLTB length filters, manual candidate picker, session ban list, draw history, confetti toggle, Casino synth sounds, and <em>Accept &amp; Play</em>.</li>
            <li><strong>HLTB Hybrid Integration (Option C):</strong> Auto-fetches <em>Main + Extras</em> from HowLongToBeat with RAWG fallback on new games + 1-click retroactive batch fill across the entire library.</li>
            <li><strong>Library Restorations:</strong> Overall Playtime KPI back to <em>Years → Days → Hours</em>; restored golden disc (<code>📀</code>) release year on cards and editable Release Date in the Detail Panel.</li>
            <li><strong>Searchable Comboboxes:</strong> Live type-to-filter dropdowns in Session Analytics, Library, Gallery, .exe Picker, Session Editor, and Casino.</li>
            <li><strong>Integrated Help:</strong> Added bilingual README / Guide and Changelog tabs inside Help.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.0.0 — All-in-One Merged Desktop Edition</h4>
          <ul>
            <li>Fully unified native Windows layout (flat top menu, left sidebar, collapsible right Detail Panel, bottom status bar) with 5 switchable themes and 3 UI densities.</li>
            <li>Standby-safe Auto-Tracker, Multi-Launcher PC Game Scanner, Console Stopwatch, Local Cover Cache, Wi-Fi QR Sync, CSV &amp; HTML Showcase exports, Data Health Check, Multi-Select batch editing, 5-second Undo toasts, <code>Ctrl+K</code> command palette, 100%/Endless markers, YoY analytics, session notes, and Wrapped PNG export.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v5.0.0 — Midnight Desktop Shell &amp; Storage Stability</h4>
          <ul>
            <li>Switchable storage locations (Standard / Portable / Custom), smart count+MB backup retention with 1-click restore, single-instance protection, window geometry memory, smart window-title .exe picker, and session timeline CRUD.</li>
          </ul>
        </div>
      </div>
    `,
    de: `
      <div class="readme-doc">
        <div class="changelog-entry">
          <h4>v8.5.1 — Komplett-Audit-Fixes, Chunked-Listen-Feinschliff &amp; Demo-Isolation</h4>
          <ul>
            <li><strong>Chunked-Listen &amp; Tastaturnavigation hinter Karte 150:</strong> Pfeiltasten blättern jetzt über die gesamte Bibliothek und laden fehlende 150er-Blöcke automatisch nach; beim Bearbeiten eines Spiels hinter Karte 150 bleibt es sauber im DOM sichtbar statt zurückzuspringen.</li>
            <li><strong>Crash-Puffer-Feinschliff:</strong> Ein Klick auf die goldene Puffer-Pill meldet jetzt präzise, ob die Session gespeichert (<code>+X Min.</code>) oder als zu kurz verworfen wurde; bei einem Mitternachtswechsel während des Puffers landet das echte Vor-Crash-Datum in <code>lastPlayed</code>.</li>
            <li><strong>Scanner-, Speicher- &amp; Stats-Genauigkeit:</strong> Epic-/GOG-Manifeste übernehmen nur echte <code>.exe</code>-Spieledateien, Registry-Pfade entfernen Anführungszeichen, der Custom-Ordner überspringt Symlinks, <code>completedAt</code> &amp; <code>purchaseDate</code> prüfen auf gültige Kalenderdaten und <code>Ø €/h</code> im Launcher-Tiefenvergleich rechnet jetzt konsistent nur mit Stunden bezahlter Spiele.</li>
            <li><strong>Demo-Isolation, Casino-Blind-Modus &amp; EN/DE-Feinschliff:</strong> Laufende HLTB-/Metadaten-Batches stoppen beim Wechsel in den Demo-Modus sauber vor jedem DB-Schreibzugriff, Einstellungen blenden im Demo-Modus echte Backup-/Speicher-/Cache-Daten aus, <code>.exe</code>-Modal und <em>+ Neuen Launcher</em> sperren sofort vor dem Dialog, der Casino-Blind-Modus (<code>???</code>) greift jetzt auch bei Slot-Machine &amp; 3D-Würfel, das doppelte Legacy-<code>#appWatermark</code>-CSS wurde entfernt und letzte englische Backup-/Scanner-/Modal-Strings auf Deutsch ergänzt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.5.0 — Crash-Puffer (Grace Period), Performance-Boost &amp; Feinschliff</h4>
          <ul>
            <li><strong>Crash-Puffer / Grace Period (0–5 Min. Schieberegler):</strong> Neues Setting unter <em>Einstellungen → Tracking &amp; Launcher</em> (Standard: 3 Min., 0 = Aus). Stürzt ein Spiel ab und du startest es im Zeitfenster neu, läuft exakt dieselbe Session weiter – ohne dass die Absturzpause als Spielzeit zählt. Desktop-Screenshots werden im Puffer nicht falsch zugeordnet, ein anderes Spiel schließt die vorherige Session sofort sauber ab, und ein Klick auf die goldene Puffer-Pill oben beendet sie auf Wunsch sofort.</li>
            <li><strong>Performance-Upgrade für große Bibliotheken:</strong> <code>content-visibility: auto</code> im Glas-Modus wieder aktiviert (GPU-Blur nur noch auf großen Flächen/Panels statt auf hunderten Einzelkarten), automatisches häppchenweises Nachladen (150er-Blöcke beim Scrollen) für Bibliothek &amp; Backlog, unnötige Python-Abfragen beim Klicken auf Spiele ohne Screenshots/lokales Cover übersprungen, ungenutztes <code>recentSessions</code>-Deepcopy aus dem 2-Sek.-Polling entfernt, In-Flight-Guard ergänzt sowie <code>logo.png</code> &amp; <code>icon.png</code> um ~1,2 MB verschlankt.</li>
            <li><strong>Bug- &amp; Demo-Modus-Fixes:</strong> Kritischen Klammer-Syntaxfehler in <code>build_exe.bat</code> behoben und Metadaten-Generator auf robustes Python umgestellt; Demo-Modus gegen GOTY-Änderungen, falsche „Gespeichert“-Toasts und vorzeitige Dialoge/Dateilesevorgänge abgedichtet; Glas-Look für <code>#batchBar</code> korrigiert; letzte englische System-Info-/Health-Check-Labels auf Deutsch ergänzt; doppeltes Währungs-Escaping entfernt sowie <code>sidebarCollapsed</code> &amp; Migrations-Temp-Aufräumen bereinigt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.4.0 — UI-, Casino- &amp; Export-Härtung, volle EN/DE-Analytics &amp; AV-Feinschliff</h4>
          <ul>
            <li><strong>UI- &amp; Demo-Modus-Fixes:</strong> Feststeckende Statusleiste nach Beenden des Demo-Modus behoben (<code>_lastStatusBarSig</code>-Reset), <code>#Tags</code>-Leiste in der Bibliothek aktualisiert jetzt aktive Chips und neue Notiz-Tags sofort, Sequenzschutz gegen schnelle Galerie-Filterwechsel ergänzt, Hilfe-Icon-Markierung beim Settings-Tab-Wechsel synchronisiert, <code>dpNotesDirty</code> beim Löschen zurückgesetzt, Ordner-Dialoge im Demo-Modus geschützt und Live-HLTB-Zielwertwechsel im Demo-Modus ergänzt.</li>
            <li><strong>Casino-Feinschliff:</strong> Vollständiger Casino-Reset beim Ein-/Ausschalten des Demo-Modus, saubere Aktualisierung von Mystery-Karten &amp; Battle Royale beim Entbannen sowie Schutz vor gelöschten Spielen auf aktiven Tischen.</li>
            <li><strong>Atomare Exporte &amp; Speicher-Härtung:</strong> Auto-Backups, CSV, HTML-Übersicht, Media-ZIP und <code>storage_config.json</code> schreiben jetzt atomar über <code>.tmp</code> + <code>os.replace()</code> inkl. Aufräumen bei Fehlern; Millisekunden-Backup-Gründe sauber geparst; Nicht-Objekt-Sessions beim Laden/Restore gefiltert; Cover-Cache-Zielpfad in den Storage-Lock verlegt und Shutdown-Flag per Lock abgesichert.</li>
            <li><strong>Volle EN/DE-Zweisprachigkeit in Session-Analytics &amp; Galerie:</strong> Alle noch englischen Überschriften, KPIs und Hinweise in Session-Analytics und Galerie zweisprachig ergänzt (Englisch bleibt Standard, EN/DE-Umschalter unverändert).</li>
            <li><strong>Build- &amp; Antivirus-Heuristik-Bereinigung:</strong> UPX in <code>GameTracker.spec</code> abgeschaltet (<code>upx=False</code>), <code>build_exe.bat</code> um automatisches <code>.venv</code>-Setup, PyInstaller-6.x-Pinning, <code>--noupx</code> und Windows-Versionsmetadaten (<code>v8.4.0</code>) erweitert, <code>subprocess</code> und <code>AttachThreadInput</code> aus <code>core/win_utils.py</code> entfernt sowie <code>SECURITY.md</code> für die portable Einzel-<code>GameTracker.exe</code> aktualisiert.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.4 — Komplett-Audit für Datenbank-, Tracker-, Demo- &amp; Build-Stabilität (20 Fixes)</h4>
          <ul>
            <li><strong>Datenbank- &amp; Speicher-Härtung:</strong> Falsch eingerücktes <code>elif bgGlassCards</code> in <code>update_desktop_settings()</code> behoben (überschrieb zuvor die Glas-Stärke); <code>load()</code> gegen ungültige Nicht-Objekt-JSON-Wurzeln (z. B. <code>[]</code>) abgesichert; Speicherort-Wechsel um Ziel-DB-Sicherheitskopie, atomares Kopieren und Bereinigung alter <code>portable.flag</code> erweitert; <code>allow_nan=False</code> im Media-ZIP-Export ergänzt; und deutschen CSV-Export für Excel verbessert (Dezimalkomma + <code>∞</code>).</li>
            <li><strong>Demo-Modus &amp; Hintergrund-Schutz:</strong> Aktivieren des Demo-Modus stoppt laufende HLTB-Batches und WLAN-Sync-Server automatisch, sperrt <code>open_game_media_folder()</code> gegen Ordner-Anlage, verhindert Fenstergeometrie-Writes im Demo-Modus, gleicht Demo-<code>hltbData</code>-Schlüssel &amp; <code>#Tags</code> an das Produktionsschema an und ergänzt direkte UI-Demo-Guards an allen schreibenden Einstellungen/Modals.</li>
            <li><strong>Tracker, Screenshots, Scanner &amp; Fenster-Steuerung:</strong> Shutdown-Race und verwaiste Sessions bei gelöschten Spielen im <code>ProcessTracker</code> behoben; Screenshot-<code>move</code>-Modus auf sicheres Kopieren + DB-Prüfung + anschließendes Löschen inkl. Pillow-/Größenprüfung umgestellt (kein Original-Verlust); PC-Scanner-Filter präzisiert (kein Twitch→itch.io-Fehltreffer, kein Herausfiltern von <code>Observer.exe</code>); asynchrones Beenden für den Frameless-<code>✕</code>-Button, Einzel-Write für maximierte Fenstergeometrie sowie pywebview-5/6-<code>FileDialog</code>-Kompatibilität und sichere Versionsgrenzen in <code>requirements.txt</code> ergänzt.</li>
            <li><strong>UI-Feinschliff:</strong> Doppelklick-Sperre <code>savingGameModal</code> &amp; <code>dpNotesDirty</code>-Reset beim Speichern im Editor repariert, Doppelklick-Schutz für den Session-Editor ergänzt, Battle-Royale-Klick-Race zwischen Auto-Runden &amp; Demo-<code>completedAt</code>-Bereinigung behoben, Offline-Abbruch im Metadaten-Batch-Fetch korrekt angezeigt, tote Statusbar-Selektoren bereinigt und deutschen Regler-Text (0 % – 40 %) korrigiert.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.3 — Automatischer Release-Build &amp; App-Icon-Spec-Fix</h4>
          <ul>
            <li><strong>PyInstaller-Spec &amp; Multi-Size-Icon repariert:</strong> <code>GameTracker.spec</code> mit <code>web;web</code>-Assets, <code>collect_all</code> für <code>webview</code> und <code>howlongtobeatpy</code>, allen nötigen Hidden Imports (<code>pystray._win32</code>, <code>qrcode.image.svg</code>), Fenster-Modus (<code>console=False</code>) und neu erzeugtem Multi-Size-<code>web/icon.ico</code> aktualisiert.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.2 — Automatisierter GitHub-Release-Workflow</h4>
          <ul>
            <li><strong>GitHub-Actions-Release-Pipeline:</strong> Verteilung auf automatisierte Windows-Builds mit portabler <code>GameTracker.exe</code>, sauberem Quellcode-Archiv und <code>SHA256SUMS.txt</code>-Prüfsummen umgestellt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.1 — HLTB-Tooltip-Fix, GPU-Glas-Performance &amp; Demo-Feinschliff</h4>
          <ul>
            <li><strong>HLTB-Fortschrittsbalken-Tooltip repariert:</strong> <code>pointer-events: none</code> von <code>.card-hltb-bar</code> entfernt, angenehme 10-px-Hover-Zone mit leichtem 4-px-Hover-Feedback ergänzt, falschen 2-%-Strich bei ungespielten 0-h-Spielen entfernt und echte Prozentwerte über 100 % (z. B. 145 %) im Tooltip angezeigt.</li>
            <li><strong>GPU- &amp; Scroll-Performance:</strong> Eigene leichtgewichtige <code>web/logo_glow.png</code> (160×160) für die weichgezeichnete Ambilight-Farbstreuung ergänzt (~40× weniger GPU-Pixel), doppelte Blurs auf Grid-Rating-Badges und Modal-Backdrops entfernt, letzte Blur-Reste bei Glas-Look 0 % bereinigt, globalen Scroll-Listener auf <code>passive</code> umgestellt und unnötige DOM-Updates im 2-Sekunden-Leerlauf-Poll übersprungen.</li>
            <li><strong>Demo-Modus-Feinschliff:</strong> Alle 18 Demo-Spiele auf das exakte Produktions-Schema umgestellt (<code>estimatedHours</code>, <code>hltbData</code>, <code>is100Percent</code>, <code>isEndless</code>, <code>releaseYear</code>, saubere Ganzzahl-/Null-Ratings), Demo-Banner &amp; -Screenshots im Detail-Panel aktiviert und Live-Demo-Einstellungen beim Tab-Wechsel erhalten.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.3.0 — Globaler sicherer Demo-Modus, neues Mako-Rado-Theme (Standard), Schließen-Standard &amp; Glas-Feinschliff</h4>
          <ul>
            <li><strong>Globaler 100-%-sicherer Demo-Modus (untere Statusleiste):</strong> Ersetzt den alten Analytics-Button durch einen zentralen <strong>🧪 Demo</strong>-Schalter rechts in der unteren Statusleiste. Lädt 18 kuratierte Beispiel-Spiele über alle Launcher, Offline-SVG-Cover, 12 Demo-Screenshots, ~115 Sessions über 13 Monate und 3 GOTY-Jahrgänge – doppelt abgesichert durch eine <strong>2-Schicht-Schreibsperre</strong> (UI-Sandbox + harte RAM-Sperre auf allen 46 schreibenden Python-API-Methoden), sodass deine echte Datenbank niemals angetastet wird.</li>
            <li><strong>Neues <em>Rado ★</em>-Theme (Neuer Standard):</strong> Komplett auf das neue NieR × FF7 Logo abgestimmt (Mako-Smaragd <code>#2ee6a6</code>, Eis-Cyan <code>#5ce1e6</code>, Antik-Gold <code>#d4b46a</code>, tiefes Schieferblau <code>#071016</code>), als Standard-Theme für Erststarts &amp; Reset gesetzt und um einen eigenen <strong>Mako</strong>-Akzent-Chip ergänzt.</li>
            <li><strong>Schließen (<code>✕</code>) beendet standardmäßig:</strong> <em>Beim Schließen in den System-Tray minimieren</em> ist ab sofort standardmäßig <strong>Aus</strong>, damit <code>✕</code> das Programm direkt beendet, bis Nutzer es selbst aktivieren. Der <strong>⏻ Quit</strong>-Button bleibt fest in der Kopfzeile.</li>
            <li><strong>Glas- &amp; Layout-Fixes:</strong> Hover-/Auswahl-Rahmen im Glas-Modus (Bibliothek, Galerie, Stats), goldener Casino-Gewinnrahmen und roter Danger-Rahmen wiederhergestellt, Detail-Panel-Breite auf schmalen Fenstern begrenzt, 1-Frame-Startblitzer beseitigt sowie <code>README.md</code> &amp; <code>CHANGELOG.md</code> komplett auf Englisch umgestellt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.2.0 — Neues NieR × FF7 RADO-Logo, Floating vs. Bündiges Acrylglas &amp; 2-Schicht-Ambilight-Regler</h4>
          <ul>
            <li><strong>Neues NieR:Automata × Final Fantasy VII RADO-Logo:</strong> Alle App-Grafiken (<code>web/logo.png</code>, <code>web/icon.png</code> und Multi-Size <code>web/icon.ico</code>) vollständig durch das neue geflügelte RADO-Emblem mit Mako-Glow ersetzt – in Titelleiste, Hintergrund, Über-Ansicht, System-Tray, Wrapped-Export und EXE-Icon.</li>
            <li><strong>Floating Glass (Standard) &amp; Bündiges Acrylglas:</strong> Neuer Live-Umschalter unter <strong>Einstellungen → Design</strong> zwischen <strong>Floating Glass</strong> (schwebende, abgerundete Glasscheiben mit sauberer Bildschirmkante im maximierten Zustand) und <strong>Bündigem Acrylglas</strong>.</li>
            <li><strong>Vollfenster-2-Schicht-Logo &amp; 4 eigene Live-Regler:</strong> Das Logo liegt jetzt hinter dem gesamten Fenster, sodass Topbar, Discord-Icon-Leiste, Detail-Panel und Statusleiste echte Mako-/Cyan-Ambilight-Farben durch echtes Acrylglas (<code>blur + saturate</code>) einfangen. Eigene Live-Regler für <strong>Emblem-Deckkraft (0–40 %)</strong>, <strong>Logo-Größe (40–140 %)</strong>, <strong>Farbstreuung (0–100 %)</strong> und <strong>Logo-Glow &amp; Leuchtkraft (0–100 %)</strong>.</li>
            <li><strong>Vollständige Durchverglasung &amp; 9 Layout-Absicherungen:</strong> Detail-Panel-Kacheln &amp; Eingabefelder, Topbar-/Statusbar-Pills, innere Stats-/Analytics-/GOTY-/Settings-Boxen und Popups einheitlich verglast; weicher Cover-Farbschein im Detail-Panel, pixelgenauer Splitter in beiden Modi, kein Geister-Rand beim eingeklappten Detail-Panel, sauberes Clipping am Schließen-Button und Schutz vor Regler-Rücksprung beim Ziehen.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.1.0 — Discord-Icon-Leiste, 43 wählbare Vektor-Icons &amp; durchgehender Glas-Look</h4>
          <ul>
            <li><strong>Schmale Discord-Icon-Leiste (64 px):</strong> Die breite linke Leiste wurde durch eine super cleane 64-px-Icon-Leiste ohne Zähler-Badges ersetzt – mit sauberer Gruppierung (Sammlung vs. Analyse &amp; Medien), animierter Aktiv-Pille am linken Rand und sofortigen schwebenden Glas-Tooltips.</li>
            <li><strong>43 abgestimmte Vektor-Icons (in den Einstellungen wählbar):</strong> Für alle 9 Einträge (<em>Library, Backlog, Casino, Stats, Session Analytics, Galerie, GOTY, Schnellsuche, Hilfe</em>) stehen jeweils 4–5 passende Vektor-Icons live unter <strong>Einstellungen → Design → Sidebar-Icons</strong> zur Wahl (inkl. 1-Klick-Reset).</li>
            <li><strong>Durchgehender Frosted-Glass-Look überall:</strong> Dezenter, theme-abhängiger Ambient-Hintergrund für alle 6 Themes und einheitlicher Glas-Look auf Kopfzeile, Icon-Leiste, Statusleiste, Detail-Panel (inkl. innerer Boxen &amp; GOTY-Feld), Settings-Navigation, Casino-Panels, Galerie-Karten, Modals und Toasts – alles gemeinsam über den 0–100-%-Glass-Regler steuerbar.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v8.0.0 — Verschmolzene Frameless-Titelleiste, gehärtete JSON-Bridge &amp; 16 Fixes</h4>
          <ul>
            <li><strong>Verschmolzene Windows-11-Titelleiste (Frameless):</strong> Die Standard-Windows-Leiste ist weg und nahtlos mit der App-Kopfzeile verschmolzen – inklusive DPI-genauem Win32-Ziehen, Doppelklick- &amp; Oberkanten-Snap-Maximieren, 8-seitigem unsichtbaren Rand-Resize, abgerundeten Windows-11-Ecken, Taskleisten-sicherem Maximieren und eigenen Fenster-Buttons (<code>—</code> / <code>□</code> / <code>✕</code>) ganz rechts. Der <strong>⏻ Quit</strong>-Button sitzt sauber mittig zwischen <em>Shots: On</em> und den rechten Fenster-Buttons.</li>
            <li><strong>Fenster- &amp; System-Tray-Fixes:</strong> Maximierter Zustand bleibt beim Ausblenden/Wiederherstellen aus dem System-Tray erhalten, das Aufwecken holt das Fenster zuverlässig in den Vordergrund (inkl. <code>AttachThreadInput</code>-Fallback), und Größen-/Positionsänderungen werden debounced gespeichert.</li>
            <li><strong>Gehärteter JSON-Import &amp; -Export (6 Fixes):</strong> Fehlendes/0 <code>updatedAt</code> überschreibt keine neueren PC-Daten mehr; ISO-<code>updatedAt</code>-Strings werden sauber geparst; fehlerhafte <code>customLaunchers</code>-Typen stürzen nicht mehr ab; ungültige GOTY-Jahre werden gefiltert; Umbenennung + Wiederverwendung eines alten Titels im selben Import funktioniert sauber; Web-JSON-Exporte schreiben atomar mit <code>allow_nan=False</code> und Merges bereinigen nicht-finite Zahlen.</li>
            <li><strong>Stats, Analytics, Settings &amp; Backend-Feinschliff:</strong> Backlog-Tempo berücksichtigt aktive Stats-Filter, Resize-Rückbau entfernt überflüssige <em>Details →</em>-Hinweise wieder, Analytics-Monatsdiagramm nutzt die Top-5 des gewählten Jahres, restliche Analytics-/Settings-/CSV-Texte lokalisiert, aktive Settings-Suche bleibt beim Re-Render erhalten, und alle restlichen <code>storage.state</code>-Zugriffe laufen unter Lock.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.9.0 — Nahtloses Multi-EXE-Tracking, Pfad-Bereinigung &amp; Feinschliff (10 Fixes)</h4>
          <ul>
            <li><strong>Nahtloses Multi-EXE-Tracking:</strong> Sind mehrere <code>.exe</code>-Dateien für ein Spiel verknüpft (z. B. <code>Wow.exe</code> + <code>WowClassic.exe</code>), übergibt der Tracker bei Prozess-Überlappung die laufende Session nahtlos an die andere Version, ohne sie zu teilen.</li>
            <li><strong>Pfad-Bereinigung &amp; Live-Sync:</strong> Eingefügte Komplettpfade werden automatisch auf den sauberen Dateinamen (<code>.exe</code>) gekürzt; entfernte oder ignorierte Prozesse beenden das Tracking sofort; Umbenennungen während einer Session aktualisieren den Titel live; und bei doppelter <code>.exe</code>-Zuweisung zwischen zwei Spielen erscheint ein Hinweis.</li>
            <li><strong>UI- &amp; Lokalisierungs-Feinschliff:</strong> Enter-Taste und DE/EN-Übersetzungen im <code>.exe</code>-Modal ergänzt, restliche <code>runAction()</code>-Toasts übersetzt, fehlende <code>await</code>-Aufrufe bei <code>switchView()</code> nachgezogen, Doppelklick-Sperre für <em>Alle Cover laden</em> eingebaut und Stats-Überlaufprüfung bei Fenster-Resize ergänzt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.8.0 — Glitch-freies Klick-Gefühl, volle Thread-Sicherheit, 100 % DE/EN &amp; 35 Fixes</h4>
          <ul>
            <li><strong>Ruhige Navigation ohne Sprünge &amp; Flackern:</strong> <code>switchView()</code> setzt die Scroll-Position oben zurück, verhindert unnötiges Neu-Rendern/Flackern beim Klick auf den aktiven Tab, schützt ungespeicherte Detail-Notizen beim Tab-Wechsel und spart bei anderer Startansicht den unnötigen Library-Start-Render. Auch das Detail-Panel scrollt beim Spielwechsel wieder sauber nach oben.</li>
            <li><strong>Glas-Modus, Stats &amp; Klick-Feinschliff:</strong> <code>content-visibility: auto</code> im Glas-Modus abgeschaltet (kein WebView2-Blur-Flackern), skalierbare <code>22.5rem</code>-Stats-Kartenhöhe samt sauberer Pie-Legende und <em>Details →</em> nur noch auf Karten mit Überlauf/Zusatzdaten; toten <code>#libStatusRow</code>-Selektor in <code>jumpToGameInLibrary()</code> sowie <code>\r\n</code>-Checklisten repariert.</li>
            <li><strong>Doppelklick- &amp; Race-Condition-Schutz:</strong> Sperren für Spiel speichern, Detail-HLTB-Auto, Session speichern, PC-Scanner, Scanner-Übernahme, Backup-Restore und HLTB-Batch-Polling ergänzt; Battle-Royale-Mid-Spin-Guard, Galerie-Sequenzschutz, Settings-Tab-Racefix, LAN-Sync-Frühschließ-Schutz, Edit-Modal-<code>dpNotesDirty</code>-Reset sowie präzise Offline-Erkennung im Metadaten-Batch; Casino-Gewinner nutzt nun <code>patch_game()</code> + <code>jumpToGameInLibrary()</code>.</li>
            <li><strong>Volle Backend-Thread-Sicherheit &amp; Daten-Härtung:</strong> Fehlende <code>storage._lock</code>-Zugriffe in <code>tracker.py</code>, <code>screenshots.py</code>, <code>hltb.py</code> und <code>api.py</code> abgesichert; verwaiste Screenshot-Dateien bei fehlgeschlagenem <code>add_game_media()</code> bereinigt; RAWG-Read auf 2 MB begrenzt; alle rohen <code>int()</code>/<code>float()</code>-Casts auf <code>_safe_int()</code>/<code>_safe_float()</code> umgestellt; echte Kalenderprüfung (1970–2100) in <code>normalize_release_info()</code>; <code>_last_saved_hash</code>-Reset bei Speicherortwechsel &amp; <code>utf-8-sig</code> für <code>storage_config.json</code>.</li>
            <li><strong>Vollständige DE/EN-Lokalisierung:</strong> Alle ~30 verbliebenen englischen Modal-, Button- und Shortcut-Texte in <code>app.html</code>, restliche JS-Dialoge in <code>app_analytics.js</code> sowie HTML-Showcase-Begriffe sauber übersetzt und doppelten <code>btn_refresh</code>-Key entfernt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.7.0 — Feinschliff, Griff-Drag-&amp;-Drop, Thread-Sicherheit &amp; Daten-Integrität (7 Fixes)</h4>
          <ul>
            <li><strong>Sauberes Griff-Drag-&amp;-Drop:</strong> Stats-Karten und GOTY-Plätze aktivieren <code>draggable</code> ab sofort ausschließlich beim Anfassen des <code>⋮⋮</code>-Griffs – normale Klicks, Textmarkierungen und Matrix-Klicks starten keine versehentlichen Drags mehr.</li>
            <li><strong>Interaktives Stats-Detail-Modal:</strong> Buttons wie <em>Alle →</em> (z. B. Zeitfresser mit niedrigem Rating) funktionieren jetzt auch direkt im Vollansicht-Modal <code>#statDetailModal</code>, und ein Spiel-Sprung schließt beide Modals sauber.</li>
            <li><strong>Flackerfreies Glas-Scrollen:</strong> <code>.game-card</code> nutzt nun <code>contain: layout style</code> (ohne <code>paint</code>), sodass der Frosted-Glass-Effekt in WebView2 beim schnellen Scrollen nicht mehr flackert.</li>
            <li><strong>Schutz manueller HLTB-Schätzungen:</strong> <code>patch_game()</code> reicht alte <code>hltbData</code>-Objekte nicht mehr fälschlich als neuen Abruf weiter, sodass manuell geänderte Schätzstunden sauber als <code>estimatedManual = True</code> geschützt bleiben.</li>
            <li><strong>Einheitlicher Health Check &amp; Cleanup:</strong> <code>run_health_check()</code> prüft jetzt exakt wie <code>cleanup_health_issues()</code> mit <code>is_file()</code> und erkennt alle verwaisten Cover-Dateien (nicht nur <code>custom_*</code>).</li>
            <li><strong>Thread-sichere UI-Snapshots &amp; Alt-DB-Bereinigung:</strong> <code>get_state_for_ui()</code> kopiert alle verschachtelten Listen/Dicts flach unter Lock (keine parallele Iterations-Race-Condition bei ~2 ms Laufzeit), und <code>load()</code> / <code>restore_backup()</code> bereinigen etwaige Alt-<code>NaN</code>/<code>Infinity</code>-Werte vor dem Speichern mit <code>allow_nan=False</code>.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.6.0 — Casino-Fix, GOTY-Details &amp; Drag-&amp;-Drop, Gleichmäßige Stats + Drag-&amp;-Drop, Speed &amp; Härtung (49 Fixes)</h4>
          <ul>
            <li><strong>Casino wiederhergestellt:</strong> Tippfehler <code>casino.banIds</code> → <code>casino.bannedIds</code> in <code>getCasinoPool()</code> behoben – alle 5 Casino-Modi (Glücksrad, Slot-Machine, Mystery-Karten, Battle Royale, 3D-Würfel) laufen wieder einwandfrei.</li>
            <li><strong>GOTY in den Game Details &amp; Drag &amp; Drop:</strong> GOTY-Plätze (#1–#5 pro Jahr) direkt im Detail-Panel vergeben oder entfernen – inklusive Konfliktdialog (<strong>Tauschen</strong> im selben Jahr, <strong>Einschieben &amp; nach unten verschieben</strong> oder <strong>Überschreiben</strong>); Plätze im GOTY-Reiter jetzt frei per Drag &amp; Drop sortierbar.</li>
            <li><strong>Einheitliche Stats-Karten + Vollansicht + Drag &amp; Drop:</strong> Alle Statistik-Karten haben nun eine einheitliche Höhe (<em>Ausgaben pro Jahr</em> zieht Nachbarkarten nicht mehr in die Länge), öffnen per Klick die ungekürzte Detailansicht im Modal und lassen sich frei per Drag &amp; Drop anordnen (dauerhaft gespeichert inkl. <em>Layout zurücksetzen</em>).</li>
            <li><strong>Aufgeräumtes Settings-Menü:</strong> Alle Optik-Karten oben unter <em>Aussehen &amp; Allgemein</em> gebündelt, eigene Karte <em>Allgemein, Formate &amp; Casino</em>, <em>Screenshot-Benachrichtigungen</em> direkt bei den Windows-11-Screenshots, klare Überschrift <em>Daten-Werkzeuge</em> und vereinte <em>Reset &amp; Gefahrenzone</em>.</li>
            <li><strong>Performance- &amp; SSD-Turbo (~90× schnellerer UI-Reload, 4,6× schnelleres Speichern):</strong> Flache Kopie in <code>get_state_for_ui()</code> statt <code>copy.deepcopy</code>; kompaktes JSON + <code>allow_nan=False</code> für interne DB &amp; Auto-Backups; Sprach-Cache in <code>applyToDOM()</code>, Session-Cache in Analytics, vorab berechnete Sortier-/Stats-Werte, <code>decoding="async"</code>, <code>contain: layout style paint</code>, ruhige Hintergrund-Screenshot-Updates, Such-Debounce, <code>ZIP_STORED</code> für Bilder im Media-ZIP, Registry-Schreibschutz bei unverändertem Autostart sowie gebündeltes Scanner-Auto-HLTB mit Offline-Abbruch.</li>
            <li><strong>Sicherheit, JSON-Bridge &amp; Bugfixes:</strong> <code>NaN</code>/<code>Infinity</code>-Schutz in <code>_parse_num()</code>, nicht-blockierender HLTB-Timeout, <code>patch_game()</code>-<code>localCover</code>-Fix, Tracker-Minuten-Schutz im Edit-Modal, Restsekunden bei <code>toggle_pause()</code>, Web-JSON-Merge schützt PC-Tracker-Stunden + UTF-8-BOM (<code>utf-8-sig</code>) + GOTY-Duplikatschutz + linearer Index, Pillow-/Größenprüfung für Screenshot-Imports &amp; Wrapped-PNG, LAN-Sync-Timeout &amp; Lock-Schutz, Screenshot-Endlosschleifen-Schutz, Health-Cleanup räumt alle verwaisten Cover &amp; Banner auf, reparierter Cover-<code>onerror</code>-Fallback, Fuzz-gehärtete Settings-/GOTY-Validierung sowie lokalisierte Statusleiste &amp; Toasts.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.5.0 — SSD-Schonung, Sicherheits-Härtung, Offline-Schutz &amp; Tracker-Upgrade (56 Fixes)</h4>
          <ul>
            <li><strong>SSD- &amp; PC-Schonung:</strong> SHA-1-Hash-Deduplizierung in <code>save()</code> (schreibt niemals identische JSON-Daten neu), <code>exit</code>-Backups nur bei echten Änderungen, kein <code>save()</code> bei unveränderter Fenstergeometrie, Cache-Check vor <code>mkdir()</code> in <code>get_backup_info()</code>, kein Start-Schreibtest bei vorhandener Standard-DB, gebündeltes Speichern im HLTB-Batch (alle 15) &amp; beim Mehrfach-Screenshot-Import, blockierendes <code>accept()</code> ohne 1-Sek.-CPU-Wakeups sowie schnelles <code>setup_and_run.bat</code> mit <code>requirements.txt</code>-Prüfung.</li>
            <li><strong>Prozess-Tracker &amp; PC-Scanner:</strong> Umstellung aller Zeitintervalle auf <code>time.monotonic()</code> (immun gegen Zeitumstellung/NTP-Sprünge), <code>psutil</code>-Scan außerhalb des Tracker-Locks, thread-sichere Session-Speicherung über <code>storage._lock</code>, Mitnahme der letzten Sekunden bei Spiel-/App-Ende, unabhängiges Stoppuhr-Ticking, schnelle <code>exe → Spiel</code>-Zuordnung, Unreal-Engine-4/5-Scan mit <code>max_depth=3</code> ohne Symlinks/Asset-Ordner sowie Existenzprüfung für Epic- &amp; GOG-Ordner.</li>
            <li><strong>Offline-Festigkeit &amp; Sicherheit:</strong> Schneller Offline-Abbruch im Cover-Cache, HLTB-Batch &amp; Metadaten-Batch-Fetch; echter 6-Sek.-Timeout für HLTB; 9-Sek.-<code>AbortController</code>-Timeouts, Such-Sequenzschutz &amp; <code>res.ok</code>-Prüfung bei Wikidata; SSRF-/Redirect-Schutz &amp; Pillow-Bildprüfung für Cover-Downloads/-Uploads; 15-MB-Cover- &amp; 25-MB-JSON-Importlimit; CSV-Formel-Injection-Schutz; sicheres <code>GT.cssUrl()</code> &amp; maskiertes Währungssymbol; Content-Security-Policy-Header; Timing-sichere LAN-Sync-Token-/Ablaufprüfung samt <code>Cache-Control: no-store</code>; 64-Bit-sicheres <code>SHGetKnownFolderPath</code> &amp; <code>recv</code>-Timeout.</li>
            <li><strong>Tray, UX &amp; Genauigkeit:</strong> Bidirektionaler Tray-↔-App-Sync mit dynamischem Live-Tooltip, scharfes <code>LANCZOS</code>-Tray-Icon, zuverlässiger Windows-11-Vordergrundfokus &amp; Maximieren nach minimiertem Start, Notfall-Shutdown in <code>main.py</code>, stabile 4K-Screenshot-Größenprüfung, Pfeiltasten-Notizschutz, Live-Checklisten-Sync, geschützte Formular-Modals, <code>reloadSeq</code>-Schutz, exaktes YoY-Minuszeichen &amp; gerader Session-Median, <code>timedelta</code>-Session-Rechnung + <code>lastPlayed</code>-Update beim Session-Edit, versetzte Grid-Multi-Select-Badges, lokalisierte DE/EN-Texte, <code>prefers-reduced-motion</code> sowie saubere Slot- &amp; Konfetti-Animationen.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.4.0 — Tiefen-Audit &amp; Performance-Engine (38 Fixes &amp; Optimierungen)</h4>
          <ul>
            <li><strong>Performance-Engine:</strong> CSS <code>content-visibility: auto</code> für flüssiges Scrollen im Glas-Modus, 60-fps-Canvas-DPR-Reallokations-Bug im Casino-Glücksrad bei 125 %/175 % Windows-Skalierung behoben, Slot-Machine-Walzen ohne 35×/Sek.-DOM-Neubau, Statusbar-Polling pausiert minimiert im Tray, <code>get_state_for_ui()</code> mit einzelnem <code>os.scandir()</code>, Prozess-Scan bei 0 verknüpften Spielen übersprungen, Analytics-Medienzählung direkt im RAM, O(1)-GOTY-Index &amp; Single-Pass-KPIs, Heatmap-Tagesdetails ohne Chart-Rebuild sowie 60er-Chunk-Laden + <code>decoding="async"</code> in der Galerie.</li>
            <li><strong>Datensicherheit &amp; Atomarität:</strong> Neues atomares <code>patch_game()</code> unter Lock für Detail-Panel, Kontextmenü und Metadaten-Batch-Fetch (inkl. <code>try/finally</code>-Schutz), damit Auto-Tracker-Minuten nie überschrieben werden; automatische Sicherungskopie bei korrupter <code>gametracker_db.json</code>; vereinter Shutdown ohne Doppel-Backups beim Beenden; Web-JSON-Merge erhält <code>estimatedManual</code>, <code>hltbData</code> und bewusst geleerte <code>completedAt</code>; konsistente Cache-Invalidierung bei Speicherwechsel &amp; Cleanups.</li>
            <li><strong>UX, Navigation &amp; Windows-Feinschliff:</strong> Volle <code>↑</code>/<code>↓</code>/<code>Enter</code>-Steuerung in der Command Palette (<code>Strg+K</code>) ohne Doppel-Escaping; <code>Esc</code>-Abbruch &amp; Queue-Schutz in Bestätigungsdialogen; Folge-Toasts zerstören laufendes <em>Rückgängig</em> nicht mehr; Multi-Select schützt ausgeblendete Spiele &amp; toggelt ohne Komplett-Rebuild; smarter <code>jumpToGameInLibrary()</code> aus Stats, GOTY, Backlog und <code>Strg+K</code>; Ungespeichert-Punkt &amp; Nachfrage bei Detail-Notizen; exakt geklemmtes Kontextmenü; Combobox schließt bei Scroll/Resize; Timeline-<em>Mehr laden</em>; vereinheitlichte PC-Launcher; Steam-/Epic-Unvollständig-/DLC-Filter + Auto-HLTB beim Scanner-Import; 64-Bit-typisiertes Win32-<code>HWND</code>, Clipboard-Retry-Pause sowie sauberer Tray-Handle &amp; Menü-Refresh.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.3.0 — Strikte Completed-Date-Logik, Performance-Schub &amp; 15 Stabilitäts-Fixes</h4>
          <ul>
            <li><strong>Striktes Completed Date:</strong> Nur Spiele mit Status <em>Completed</em> behalten ein Abschlussdatum – beim Wechsel auf Dropped, Backlog oder Active wird es sofort geleert (inkl. Altlasten-Bereinigung), das Detail-Panel blendet die Zeile sonst aus, der Editor schaltet das Feld live um und ein neuer <code>✕</code>-Button leert das Datum mit einem Klick.</li>
            <li><strong>Performance &amp; Reaktionszeit:</strong> In-Memory-Cache für Backup-Infos (kein 2-Sekunden-Platten-/NAS-Scanning mehr) und dominante Cover-Farben, entkoppelte Suche (120 ms Debounce) ohne unnötige Dropdown-/Detail-Panel-Neubauten sowie gebündeltes Einzel-<code>save()</code> bei Multi-Launcher-Importen &amp; Cover-Batch-Caching.</li>
            <li><strong>Zusammenspiel &amp; Komfort:</strong> Stille Hintergrund-Updates (Autosave, HLTB, Cover-Cache) überschreiben keine ungespeicherten Notizen, Settings oder laufende Casino-Spins mehr; <code>quickSave</code> liest stets den aktuellen Stand, damit Tracker-Stunden nie zurückgedreht werden; beim Löschen von Spielen werden zugehörige Sessions mitentfernt (und bei Undo mit wiederhergestellt) plus verwaiste Sessions im Health-Check; frisch gecachte Online-Cover aktualisieren sofort die dynamische Cover-Farbe; volle 2D-Pfeiltasten-Navigation (<code>←</code>/<code>→</code>/<code>↑</code>/<code>↓</code>) im Cover-Grid.</li>
            <li><strong>Sync, Medien &amp; Stats gehärtet:</strong> Web-JSON-Merge löscht veraltete <code>localCover</code> bei Cover-Wechsel, Cover-Download-Race-Condition abgefangen, Medien-Pfad-/<code>is_file()</code>- &amp; Existenzprüfungen verschärft, Multi-Copy-Spiele im Stats-Launcher-Filter sauber getrennt und WLAN-QR-Sync auf <code>ThreadingHTTPServer</code> + deutsche/englische Upload-Meldungen umgestellt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.2.0 — Stufenloser Glas-Slider, Kaufdaten-Auffüller &amp; Audit-Feinschliff</h4>
          <ul>
            <li><strong>Stufenloser Glas-Look-Slider (0 % – 100 %):</strong> Ersetzt den festen An/Aus-Schalter in <em>Appearance</em> durch einen Live-Schieberegler, der Karten-Transparenz und Milchglas-Blur völlig unabhängig vom Rado-Hintergrund-Emblem steuert (0 % = komplett deckend).</li>
            <li><strong>1-Klick-Kaufdaten aus Release-Datum:</strong> Neuer Button unter <em>Maintenance</em> befüllt alle leeren Kaufdaten bei bezahlten Spielen (<code>Preis &gt; 0</code>) aus dem Release-Datum (inkl. <code>YYYY-01-01</code>-Fallback), zeigt vorab die exakte Anzahl, überschreibt niemals bestehende Daten und legt vorher automatisch ein Sicherheits-Backup an.</li>
            <li><strong>7 Audit- &amp; Stabilitäts-Fixes:</strong> Doppelte Millisekunden-IDs bei schnellem Hinzufügen von Spielen, manuellen Sessions und Screenshots per UUID-Suffix beseitigt; deutliche Auswahl-Hervorhebung im Glas-Modus wiederhergestellt; Rado-Wasserzeichen in einen eigenen <code>#mainStage</code>-Container verlagert (kein leerer Scrollbereich mehr); Speicherplatz-Übersicht aktualisiert nach Aufräumen/Backups/Suche automatisch; Fehlerbehandlung &amp; Toasts für CSV-/HTML-/Media-ZIP-Exporte ergänzt; verwaiste <code>custom_*</code>-Cover &amp; kaputte <code>local://</code>-Verweise im Health-Check bereinigt sowie Riot/Rockstar/Amazon/itch.io im EXE-Check ergänzt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.1.0 — Stabilitäts- &amp; Feinschliff-Update (22 Audit-Fixes)</h4>
          <ul>
            <li><strong>Stats &amp; Diagramme repariert:</strong> Falsche CSS-Klassen in der Bewertungsverteilung (<code>rating-bars</code> / <code>rating-bar-fill</code> / <code>rating-count</code>) korrigiert, einheitliche Abschluss- &amp; 100%-Quoten ohne Endlosspiele, NaN-sichere Genre-Ratings und Top-8-Aktivität pro Jahr absteigend.</li>
            <li><strong>Medien, Cover &amp; Wrapped-PNG:</strong> Wrapped-PNG-Export unter <code>file://</code> per Base64-Logo repariert, eigene lokale Cover vor <em>Cover-Cache leeren</em> geschützt, Wechsel von lokalem Cover zurück auf Online-URL korrigiert, sofortiges Speichern bei Abbrechen im Editor verhindert, globalen Drag-&amp;-Drop-Schutz ergänzt und <code>➕</code>-Screenshot-Button im Detail-Panel eingebaut.</li>
            <li><strong>Tracker, Scanner &amp; Datensicherheit:</strong> Laufende Konsolen-Stoppuhr wird beim Beenden automatisch gespeichert, Stoppuhr-Screenshots behalten ihre Session-Zuordnung, aktive Sessions gelöschter Spiele werden sauber verworfen, Xbox-Scan prüft nur echte lokale Laufwerke (<code>DRIVE_FIXED</code>), Kaufdaten bleiben beim Web-JSON-Merge erhalten, verschachtelte Speicherort-Migrationen werden abgefangen, 64-Bit-Single-Instance-Mutex gehärtet und Web-JSON-Export sauber abgesichert.</li>
            <li><strong>UI &amp; Komfort:</strong> Rado-Wasserzeichen sauber auf den Inhaltsbereich begrenzt, Detail-Panel gegen schnelle <code>↑</code>/<code>↓</code>-Race-Conditions abgesichert, <code>Enter</code> kapert keine fokussierten Buttons mehr, Grid-Karten zeigen bei ausgeblendetem Jahr wieder das Rating, <code>📸 Shots</code>-Tooltip-Pfad korrigiert und Casino-Animationen/Audio beim Tab-Wechsel gestoppt.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v7.0.0 — Rado Glass Edition, Stats-Ausbau, Multi-Launcher-Import &amp; Medien-Upgrades</h4>
          <ul>
            <li><strong>Audit-Bugfixes:</strong> Englische Platzhalter im WLAN-QR-Transfer (<code>core/lan_sync.py</code>) korrigiert, Escape-Warnung in <code>core/screenshots.py</code> bereinigt und feste <code>€/h</code>-Spalte im HTML-Export dynamisch an die Währung gekoppelt.</li>
            <li><strong>Rado Glass &amp; Appearance:</strong> Zentriertes Rado-Wasserzeichen mit Intensitäts-Regler &amp; leichtem Glas-Look, Grid-Zoom-Regler, dynamische Cover-Farbe im Detail-Panel, ein-/ausblendbare Karten-Elemente, tabellarische Zahlen + Tech-Schrift sowie sanfte View-Übergänge mit <em>Animationen reduzieren</em>.</li>
            <li><strong>Bibliothek, Medien &amp; Import:</strong> Erweiterter lokaler Multi-Launcher-Import (Steam, Epic, Battle.net, EA, Ubisoft, GOG, Xbox, Riot, Rockstar), Kaufdatum pro Kopie, lokale Cover-Auswahl &amp; <code>Strg+V</code>-Paste, Tastatur-Navigation (<code>↑</code>/<code>↓</code>/<code>Enter</code>), Drag-&amp;-Drop-Screenshots ins Detail-Panel und Wrapped-PNG-Export im Rado-Design.</li>
            <li><strong>Backups &amp; Maintenance:</strong> Wöchentliche Meilenstein-Backups (4 Wochen) geschützt + visuelle Speicher-Übersicht für Datenbank, Cover-Cache, Screenshots und Backups.</li>
            <li><strong>Stats-Ausbau (8 Erweiterungen):</strong> Globaler Stats-Filter, Backlog-Zeit- &amp; Wert-Prognose, Ausgaben pro Jahr, HLTB vs. Realität, Launcher-Tiefenvergleich, Release-Dekaden-Chart, 100%- &amp; Abbruch-Analyse sowie Preis-vs.-Bewertung-Matrix.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.4.0 — Top-Leisten-Quit &amp; Screenshot-Toggle + v6.3 Bugfixes</h4>
          <ul>
            <li><strong>Neue Top-Leiste:</strong> Die <strong>Tracker</strong>-Pill sitzt jetzt direkt neben <em>Settings</em>, daneben gibt es den neuen 1-Klick-Schalter <strong>📸 Shots</strong> (<em>Aus / An / Live</em>, bidirektional mit den Settings synchronisiert) und ganz rechts außen den direkten 1-Klick-<strong>⏻ Beenden</strong>-Button.</li>
            <li><strong>Aufgeräumte Statusleiste:</strong> Doppelte Tracker- und Screenshot-Einträge unten entfernt – dort stehen jetzt klar Backups, Speicherort, Web-JSON-Alter und der laufende Session-Timer.</li>
            <li><strong>Bugfixes:</strong> Speichern des <em>Rado ★</em>-Themes über Neustarts hinweg korrigiert, Cover-Grid-Höhe (16:10) &amp; Badge-Ausrichtung gefixt, Detail-Panel-Backdrop gegen Stauchen gesichert, Splitter-Klick-Reset behoben sowie letzte Währungs-/Spielzeit-Stellen in Stats &amp; Analytics vereinheitlicht.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.3.0 — Rado-Signature-Theme, 3-Werte-HLTB-Umschalter, Settings-Suche &amp; Bugfixes</h4>
          <ul>
            <li><strong>Kritischer Fix:</strong> JavaScript-Syntaxfehler in <code>app_analytics.js</code> behoben (Settings-Reiter, Process-Tracker-Polling, Help &amp; Docs sowie Session-Analytics laufen wieder komplett); strenger Syntax-Check &amp; Auto-Save-Ladeschutz ergänzt.</li>
            <li><strong>Bidirektionaler Live-Sync (Settings ↔ Casino):</strong> Sound- und Konfetti-Schalter gleichen sich jetzt sofort in beide Richtungen ab.</li>
            <li><strong>HLTB 3-Werte-Cache:</strong> Speichert <em>Main Story</em>, <em>Main + Extras</em> und <em>Completionist</em> gemeinsam lokal, sodass ein Wechsel des Zielwerts in den Settings sofort offline für alle nicht-manuellen Spiele wirkt (im Web-JSON sauber abgestreift).</li>
            <li><strong>Rado-Signature-Theme &amp; Akzentfarben:</strong> Neues 6. Theme passend zu deinem Rado-Logo (<code>#08111a</code>, NieR-Cyan &amp; Dragon-Ball-Gold) plus frei wählbare Akzentfarbe für alle Themes.</li>
            <li><strong>Layout- &amp; Karten-Feinschliff:</strong> Einklappbare Icon-Sidebar links, stufenlos ziehbares Detail-Panel rechts, weicher Cover-Backdrop-Glow im Detail-Panel, dezenter 3-px-HLTB-Fortschrittsbalken &amp; grüner LIVE-Rahmen auf Spielkarten sowie Glas-Rating-Badge + sanfter Cover-Zoom im Grid.</li>
            <li><strong>Settings &amp; Komfort:</strong> Live-Suche über alle 6 Settings-Kategorien, eigene Launcher als Chips verwalten, Spielzeit-Format (Dezimal vs. <code>125h 30m</code>), gemerkte Library-/Backlog-Sortierung, Web-JSON-Sync-Alter in der Statusleiste und 100 % EN/DE-Übersetzung aller Settings.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.2.0 — Eigenes Rado-Logo, moderne 2-Spalten-Settings &amp; Dropdown-Fix</h4>
          <ul>
            <li><strong>Eigenes Rado-App-Icon &amp; Branding:</strong> Dein Dragon Ball × NieR:Automata Rado-Emblem ist jetzt fest in der Top-Leiste, im Hilfe-Bereich, im System-Tray und als Windows-<code>.exe</code>-Icon integriert.</li>
            <li><strong>Aufgeräumte Top-Leiste:</strong> Klassische Menüleiste entfernt; stattdessen mittig <strong>+ Spiel hinzufügen</strong> &amp; <strong>⚙️ Einstellungen</strong> sowie rechts die Live-Tracking-Pill.</li>
            <li><strong>Moderne 2-Spalten-Settings mit Auto-Save:</strong> Vertikale Kategorienliste, moderne Toggle-Switches, sofortiges Speichern (<code>Gespeichert ✓</code>), interaktive Chips für ignorierte Prozesse sowie integrierte Hilfe/README/Changelog/Logs.</li>
            <li><strong>Neue Optionen:</strong> Währungssymbol (<code>€ / $ / £</code>), wählbarer HLTB-Zielwert (<em>Main + Extras / Main Story / Completionist</em>), Start-Ansicht beim Öffnen, Cover-Cache-Größe &amp; Leeren-Button sowie <em>Nur Einstellungen zurücksetzen</em>.</li>
            <li><strong>Bugfix:</strong> Quetsch-Bug in suchbaren Dropdowns (Type-to-Filter) behoben und Banner-Höhe im Detail-Panel abgesichert.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.1.0 — Casino, HLTB-Hybrid, suchbare Dropdowns &amp; volle EN/DE-Sprachumschaltung</h4>
          <ul>
            <li><strong>Volle EN / DE Sprachumschaltung:</strong> Startet beim ersten Start immer auf Englisch; in den Settings live auf Deutsch umschaltbar (inkl. Tray, Benachrichtigungen, Exporte, README &amp; WLAN-Sync).</li>
            <li><strong>Sidebar getrennt (Backlog &amp; Casino):</strong> Eigene Backlog-Ansicht mit unabhängiger Sortierung + komplett neue <strong>Casino</strong>-Seite.</li>
            <li><strong>Komplettes Casino-Upgrade:</strong> Deluxe-Rad (Lauflicht-Rand, Pins, abfedernder Zeiger, gewichtete Chancen, Blind-Modus, bis 24 Felder), Slot-Machine (1 Gewinner &amp; 3 Finalisten), 3D-Mystery-Karten, Battle-Royale-Knockout, 3D-Würfel, HLTB-Längenfilter, manuelle Kandidaten-Auswahl, Bannliste, Ziehungs-Historie, abschaltbares Konfetti, Casino-Sounds und <em>Einsatz annehmen &amp; spielen</em>.</li>
            <li><strong>HLTB-Kombilösung (Option C):</strong> Lädt <em>Main + Extras</em> von HowLongToBeat mit RAWG-Fallback beim Anlegen neuer Spiele + rückwirkendem 1-Klick-Batch für die ganze Bibliothek.</li>
            <li><strong>Library-Feinschliff:</strong> Overall-Playtime-KPI wieder in <em>Jahre → Tage → Stunden</em>; goldene Platte (<code>📀</code>) mit Release-Jahr wieder auf den Karten und bearbeitbares Release-Datum im Detail-Panel.</li>
            <li><strong>Suchbare Dropdowns (Type-to-Filter):</strong> Live-Filter beim Eintippen in Session-Analytics, Bibliothek, Galerie, .exe-Zuordnung, Session-Editor und Casino.</li>
            <li><strong>Erweiterte Hilfe:</strong> Integrierte README / Anleitung und Changelog (EN/DE) direkt im Hilfe-Dialog.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v6.0.0 — Verschmolzene All-in-One Desktop Edition</h4>
          <ul>
            <li>Komplett verschmolzenes Windows-Layout (Menüleiste, linke Seitenleiste, rechtes Detail-Panel, Statusleiste) mit 5 umschaltbaren Themes und 3 UI-Dichten.</li>
            <li>Standby-sicherer Auto-Tracker, Multi-Launcher-Scanner, Konsolen-Stoppuhr, lokaler Cover-Cache, WLAN-QR-Sync, CSV- &amp; HTML-Showcase-Export, Gesundheitscheck, Stapelbearbeitung, 5-Sekunden-Undo, <code>Strg+K</code>-Schnellsuche, 100%-/Endlos-Marker, YoY-Vergleich, Session-Notizen und Wrapped-PNG-Export.</li>
          </ul>
        </div>
        <div class="changelog-entry">
          <h4>v5.0.0 — Midnight-Shell &amp; Speicher-Stabilität</h4>
          <ul>
            <li>Umschaltbarer Speicherort (Standard / Portable / Eigener Ordner), smarte Backup-Limits nach Anzahl &amp; MB mit 1-Klick-Restore, Single-Instance-Schutz, Fensterposition merken, aktive Fenstertitel in der .exe-Auswahl und Session-Timeline-Editor.</li>
          </ul>
        </div>
      </div>
    `
  };

  window.GT_I18N = {
    dict: I18N,
    readme: README_HTML,
    changelog: CHANGELOG_HTML,
    getLang() {
      const l = window.GT?.state?.lang;
      return l === 'de' ? 'de' : 'en';
    },
    t(key, vars = {}) {
      const lang = this.getLang();
      let s = (I18N[lang] && I18N[lang][key]) ?? I18N.en[key] ?? key;
      for (const [k, v] of Object.entries(vars)) {
        s = s.replaceAll(`{${k}}`, String(v));
      }
      return s;
    },
    _lastAppliedLang: null,
    applyToDOM(force = false) {
      const lang = this.getLang();
      if (!force && this._lastAppliedLang === lang) return;
      this._lastAppliedLang = lang;
      document.documentElement.lang = lang;
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        el.textContent = this.t(el.getAttribute('data-i18n'));
      });
      document.querySelectorAll('[data-i18n-ph]').forEach((el) => {
        el.setAttribute('placeholder', this.t(el.getAttribute('data-i18n-ph')));
      });
      document.querySelectorAll('[data-i18n-title]').forEach((el) => {
        el.setAttribute('title', this.t(el.getAttribute('data-i18n-title')));
      });
      const rBox = document.getElementById('helpReadmeBox');
      if (rBox) rBox.innerHTML = README_HTML[lang] || README_HTML.en;
      const cBox = document.getElementById('helpChangelogBox');
      if (cBox) cBox.innerHTML = CHANGELOG_HTML[lang] || CHANGELOG_HTML.en;
    }
  };
})();
