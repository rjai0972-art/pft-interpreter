// v8.35: the report reader. Text of a lung function report in, the form's numbers out. Every sample here is made up.
const R = require('../src/pftread.js');
let passes = 0, fails = 0; const ok = (c, m) => { if (c) passes++; else { fails++; console.log('FAIL:', m); } };
const get = (o, k) => { const f = o.fields.filter(x => x.key === k)[0]; return f ? f.value : undefined; }, sure = (o, k) => { const f = o.fields.filter(x => x.key === k)[0]; return f ? f.ok : undefined; };

// A: predicted, LLN, actual, percent, z
const A = R.parse(`Patient: DOE, JANE      MRN 12345678     DOB 03/14/1961
Age: 67   Sex: Female   Height: 162 cm   Weight: 71 kg     Hgb 13.5 g/dL
                    Pred    LLN    Actual   %Pred   Z-Score
FVC (L)             4.20    3.36    3.90     93     -0.60
FEV1 (L)            3.10    2.45    2.31     75     -1.90
FEV1/FVC (%)        78      68      59       76     -2.80
FEF25-75% (L/s)     2.90    1.60    1.10     38     -2.40
TLC (L)             6.50    5.20    7.10    109      0.80
RV (L)              2.20    1.50    3.20    145      2.10
RV/TLC (%)          34      24      45      132      2.30
FRC pleth (L)       3.40    2.50    4.30    126      1.40
DLCO (mL/min/mmHg)  24.1    18.0    15.2     63     -2.60
VA (L)              6.10    4.90    5.80     95     -0.40
DLCO/VA             3.95    2.90    2.62     66     -2.20`);
ok(get(A, 'spiro.fev1_abs') === '2.31' && get(A, 'spiro.fev1_pct') === '75' && get(A, 'spiro.fev1') === '-1.9' && get(A, 'spiro.fvc_abs') === '3.9' && get(A, 'spiro.fvc_pct') === '93' && get(A, 'spiro.fvc') === '-0.6', 'A: FEV1 and FVC: value, percent and z, not the predicted or the LLN');
ok(get(A, 'spiro.ratio_abs') === '59' && get(A, 'spiro.ratio') === '-2.8' && get(A, 'spiro.fef') === '-2.4' && get(A, 'spiro.fef_abs') === undefined, 'A: the ratio and its z; FEF gives its z alone');
ok(get(A, 'vol.tlc_abs') === '7.1' && get(A, 'vol.tlc_pct') === '109' && get(A, 'vol.tlc') === '0.8' && get(A, 'vol.rv_abs') === '3.2' && get(A, 'vol.rv_pct') === '145' && get(A, 'vol.rvtlc_pct') === '45' && get(A, 'vol.rvtlc') === '2.3' && get(A, 'vol.frc_abs') === '4.3' && get(A, 'vol.frc') === '1.4', 'A: volumes, with RV/TLC not taken for RV or TLC');
ok(get(A, 'dlco.dlco_abs') === '15.2' && get(A, 'dlco.dlco_pct') === '63' && get(A, 'dlco.dlco') === '-2.6' && get(A, 'dlco.va_abs') === '5.8' && get(A, 'dlco.va') === '-0.4' && get(A, 'dlco.kco') === '-2.2' && get(A, 'dlco.hb') === '13.5', 'A: DLCO, VA, KCO and the haemoglobin; DLCO/VA is not taken for DLCO or VA');
ok(get(A, 'ctx.age') === '67' && get(A, 'ctx.sex') === 'F' && get(A, 'ctx.ht') === '162' && A.units.len === 'cm' && get(A, 'ctx.wt') === '71' && A.units.wt === 'kg', 'A: age, sex, height and weight with their units');
ok(A.fields.every(f => f.ok) && A.tests.spiro && A.tests.vol && A.tests.dlco && !A.tests.bd, 'A: every number is confirmed by its heading or its arithmetic; three tests found');
ok(!/DOE|JANE|12345678|1961/.test(JSON.stringify(A)), 'A: the name, the record number and the date of birth are nowhere in what is kept');

// B: reference, pre, percent, post, percent, change; a blank cell in the ratio row
const B = R.parse(`              Ref    Pre    Pre%Ref   Post   Post%Ref   %Chg
FVC Liters    4.20   3.90     93      4.05      96        4
FEV1 Liters   3.10   2.31     75      2.65      85       15
FEV1/FVC %    78     59               65`);
ok(get(B, 'spiro.fev1_abs') === '2.31' && get(B, 'spiro.fev1_pct') === '75' && get(B, 'bd.fev1_post') === '2.65' && get(B, 'bd.fev1_pred') === '3.1' && get(B, 'spiro.fvc_abs') === '3.9' && get(B, 'bd.fvc_post') === '4.05' && get(B, 'bd.fvc_pred') === '4.2', 'B: before and after the bronchodilator, and the predicted values the response needs');
ok(get(B, 'spiro.ratio_abs') === '59' && get(B, 'bd.post_ratio_abs') === '65' && sure(B, 'spiro.ratio_abs') === false && sure(B, 'spiro.fev1_abs') === true && B.tests.bd, 'B: a row with blank cells is read by its headings and marked to check');
ok(JSON.stringify(R.headRoles('Ref Pre Pre%Ref Post Post%Ref %Chg')) === '["pred","pre","pct","post","postpct","chg"]' && JSON.stringify(R.headRoles('Actual Pred %Pred Actual %Pred %Chng')) === '["pre","pred","pct","post","postpct","chg"]' && JSON.stringify(R.headRoles('Predicted LLN Best % Predicted Z-score')) === '["pred","lln","pre","pct","z"]', 'headings are read in order, and a second "Actual" is the one after the bronchodilator');

// C: a heading in two lines; actual before predicted
const C = R.parse(`             Pre-Bronch              Post-Bronch
             Actual   Pred   %Pred   Actual   %Pred   %Chng
FVC (L)      3.90     4.20    93     4.05      96       4
FEV1 (L)     2.31     3.10    75     2.65      85      15`);
ok(get(C, 'spiro.fev1_abs') === '2.31' && get(C, 'bd.fev1_post') === '2.65' && get(C, 'spiro.fvc_pct') === '93' && get(C, 'bd.fvc_post') === '4.05' && C.fields.every(f => f.ok), 'C: the lower heading line names the columns');

// D: no headings at all: the arithmetic finds the value, and a lone pair is a guess
const D = R.parse(`FEV1 2.45 2.31 3.10 75
FVC 3.90 L (93% predicted)
TLC 5.10`);
ok(get(D, 'spiro.fev1_abs') === '2.31' && get(D, 'spiro.fev1_pct') === '75' && sure(D, 'spiro.fev1_abs') === true, 'D: without headings, value over predicted equal to percent picks the value (2.31, not the 2.45 before it)');
ok(get(D, 'spiro.fvc_abs') === '3.9' && get(D, 'spiro.fvc_pct') === '93' && sure(D, 'spiro.fvc_abs') === false && get(D, 'vol.tlc_abs') === '5.1' && sure(D, 'vol.tlc_abs') === false, 'D: a value that nothing confirms is kept and marked to check');

// E: what a picture reader does to text, SI units, sections, inches and pounds, adjusted DLCO alone
const E = R.parse(`Height(in): 67    Weight(lb): 180   Gender: M   Age 54
FEVI 2,31 3,10 75
FEV1 / FVC O.59 0.78 76
TLCO cor (mmol/min/kPa) 5.1 8.0 64
Post-Bronchodilator
FEV1 2.65 3.10 85`);
ok(get(E, 'spiro.fev1_abs') === '2.31' && get(E, 'spiro.ratio_abs') === '0.59' && get(E, 'bd.fev1_post') === '2.65', 'E: a comma for a point, I for 1 and O for 0 are put right; a section headed post-bronchodilator fills the post value');
ok(E.units.dlco === 'si' && get(E, 'dlco.dlco_abs') === '5.1' && get(E, 'dlco.dlco_pct') === '64' && get(E, 'dlco.basis') === 'adj' && get(E, 'dlco.dlco_adj') === undefined, 'E: SI units are noticed; an adjusted DLCO alone is entered as the DLCO and said to be adjusted');
ok(get(E, 'ctx.ht') === '67' && E.units.len === 'in' && get(E, 'ctx.wt') === '180' && E.units.wt === 'lb' && get(E, 'ctx.sex') === 'M' && get(E, 'ctx.age') === '54', 'E: inches and pounds named before the number');
const N = R.parse('Thank you for referring this patient.\nSeen on 12/03/2026 at 10:15.');
ok(N.fields.length === 0 && N.rows.length === 0, 'text with no results gives nothing');
ok(R.nums(' 2.31L 75 % -1.9 (3.10) 4.05').join() === '2.31,75,-1.9,3.1,4.05' && R.nums(' N2 1.2').join() === '1.2', 'numbers: units attached, brackets and signs; a digit inside a word is not a number');

// the picture reader's words and boxes become lines again, whatever order they arrive in
const tsv = ['5\t1\t1\t1\t1\t2\t300\t102\t60\t20\t91\t2.31', '5\t1\t1\t1\t1\t1\t40\t100\t80\t22\t95\tFEV1', '5\t1\t1\t1\t2\t1\t40\t140\t70\t22\t96\tFVC', '5\t1\t1\t1\t1\t3\t420\t104\t60\t20\t90\t3.10', '5\t1\t1\t1\t2\t2\t300\t143\t60\t20\t92\t3.90', '5\t1\t1\t1\t1\t4\t540\t101\t40\t20\t93\t75', '4\t1\t1\t1\t1\t0\t40\t100\t540\t24\t-1\t', '5\t1\t1\t1\t2\t3\t420\t141\t60\t20\t92\t4.20', '5\t1\t1\t1\t2\t4\t540\t144\t40\t20\t92\t93'].join('\n');
ok(R.linesFromTsv(tsv) === 'FEV1 2.31 3.10 75\nFVC 3.90 4.20 93' && R.linesFromTsv('') === '', 'words are grouped into rows by height on the page and ordered left to right');
const T = R.parse(R.linesFromTsv(tsv)); ok(get(T, 'spiro.fev1_abs') === '2.31' && get(T, 'spiro.fvc_pct') === '93', 'and the rows read as a report');
// what a photo does: misread digits and names, and a page that is not square to the camera
const F = R.parse(`Pred LLN Actual %Pred Z-Score
DLCO (mL/min/mmHg) 24.1 18.0 55.72 63 -2.60
RVITLC (%) 34 24 45 132 2.30
FEV1 (1) 3.10 2.45 2.31 75 -1.90
FEVUFVC (%) 78 68 59 76 -2.80
TLC (L) 6.50 5.20 7.10 109 -0.80`);
ok(get(F, 'dlco.dlco_abs') === '55.72' && sure(F, 'dlco.dlco_abs') === false && sure(F, 'dlco.dlco_pct') === false, 'a value that is not its percent of its predicted (a misread digit) is marked to check, whatever the headings say');
ok(get(F, 'vol.rvtlc_pct') === '45' && get(F, 'vol.rv_abs') === undefined && get(F, 'spiro.fev1_abs') === '2.31' && sure(F, 'spiro.fev1_abs') === true && get(F, 'spiro.ratio_abs') === '59', 'a slash read as a letter and "(L)" read as "(1)" do not throw the rows');
ok(sure(F, 'vol.tlc') === false && sure(F, 'vol.tlc_abs') === true && sure(F, 'spiro.fev1') === true, 'a z-score that disagrees with the lower limit of normal (here a minus sign that is not there) is marked to check');
const tilt = ['5\t1\t1\t1\t1\t1\t40\t100\t80\t22\t95\tFEV1', '5\t1\t1\t1\t2\t1\t300\t109\t60\t20\t91\t2.31', '5\t1\t1\t1\t2\t2\t420\t113\t60\t20\t90\t3.10', '5\t1\t1\t1\t2\t3\t540\t118\t40\t20\t93\t75', '5\t1\t1\t1\t3\t1\t40\t140\t70\t22\t96\tFVC', '5\t1\t1\t1\t4\t1\t300\t149\t60\t20\t92\t3.90', '5\t1\t1\t1\t4\t2\t420\t153\t60\t20\t92\t4.20', '5\t1\t1\t1\t4\t3\t540\t158\t40\t20\t92\t93'].join('\n');
ok(R.linesFromTsv(tilt) === 'FEV1 2.31 3.10 75\nFVC 3.90 4.20 93' && R.wordHeight(tilt) === 20, 'a tilted page: the tilt is taken out, so a row name rejoins its numbers; the letter height is measured');
const G = R.parse('Pred Actual\nFEV1 (L) 3.10 227\nFVC (L) 4.20 3.90');
ok(get(G, 'spiro.fev1_abs') === '227' && sure(G, 'spiro.fev1_abs') === false && sure(G, 'spiro.fvc_abs') === true, 'a volume no lung holds (a lost decimal point) is marked to check even where the headings place it');
// a record number, looked for only when the reader scans one on purpose
ok(R.findMrn('DOE, JANE   DOB 03/14/1961\nMRN: 12345678   Acct 998877665\nPhone (503) 555-0100').join() === '12345678', 'findMrn: the number named MRN, not the account, the date of birth or the telephone');
ok(R.findMrn('Med Rec # 0045-1122 3').join() === '004511223' && R.findMrn('Patient ID 7654321').join() === '7654321' && R.findMrn('MR# 55 66 77').join() === '556677', 'findMrn: other names for it, with spaces and dashes inside dropped');
ok(R.findMrn('SAMPLE PERSON\n87654321\n03/14/1961').join() === '87654321' && R.findMrn('Seen 12/27/2026 at 10:15').length === 0 && R.findMrn('').length === 0, 'findMrn: with no name for it, a lone run of 6 to 10 digits; dates are not numbers');
ok(R.findMrn('MRN 12345678\nMRN: 12345678\nCSN 2233445566').join() === '12345678,2233445566', 'findMrn: named first, each once, then other candidates for the reader to choose from');
console.log('pftread ' + passes + ' passed, ' + fails + ' failed'); process.exit(fails ? 1 : 0);
