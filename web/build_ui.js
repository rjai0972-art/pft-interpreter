// Concatenates the interface parts into dist/ui.js (one closure shared by all parts).
const fs = require('fs'), path = require('path');
const parts = ['ui_1_core.js', 'ui_1b_read.js', 'ui_2_info.js', 'ui_3_trend.js', 'ui_4b_anatomy.js', 'ui_4c_tree3d.js', 'ui_4d_ecg.js', 'ui_4e_nodules.js', 'ui_4f_ct.js', 'ui_4g_physio.js', 'ui_4h_vent.js', 'ui_4i_ecmo.js', 'ui_4i2_ecmo.js', 'ui_4i3_ecmo.js', 'ui_4j_hemo.js', 'ui_4j2_hemocalc.js', 'ui_4l_drips.js', 'ui_4k_echo.js', 'ui_4k2_echovals.js', 'ui_4m_monitor.js', 'ui_4m2_cmon.js', 'ui_4n_echolog.js', 'ui_4o_heart3d.js', 'ui_4j3_swan3d.js', 'ui_4q_conduct.js', 'ui_4r_leads.js', 'ui_4s_nodreal.js', 'ui_4t_heartlung.js', 'ui_4u_lines.js', 'ui_4v_proc.js', 'ui_4v2_ctube.js', 'ui_4w_rsi.js', 'ui_4x_calc.js', 'ui_4y_buddy.js', 'ui_4z_sed.js', 'ui_4w2_acls.js', 'ui_4_learn.js', 'ui_5_bank.js', 'ui_5b_mrn.js', 'ui_8_home.js', 'ui_8c_library.js', 'ui_8d_reader.js', 'ui_8e_rounds.js', 'ui_8g_ask.js', 'ui_8h_note.js', 'ui_8b_edition.js', 'ui_9_boot.js'];
const out = parts.map(f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8')).join('\n');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist/ui.js'), out);
try { new Function(out); console.log('ui.js', out.length, 'bytes, syntax ok'); } catch (e) { console.error('SYNTAX ERROR in ui.js:', e.message); process.exit(1); }
