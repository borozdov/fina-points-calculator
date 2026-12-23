"""
Excel-версия калькулятора: excel/fina-points-calculator.xlsx.

Базовые времена берутся из js/data/constants.js, поэтому после смены редакции таблицы
достаточно перезапустить скрипт: python3 scripts/build-excel.py
Формулы Excel пересчитает сам при открытии файла.
"""
import json, re, sys
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.comments import Comment

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'js/data/constants.js'
OUT = sys.argv[1] if len(sys.argv) > 1 else ROOT / 'excel/fina-points-calculator.xlsx'

text = open(SRC, encoding='utf8').read()
src_url = re.search(r"source:\s*'([^']+)'", text).group(1)
editions = {p: re.search(p + r":\s*\{\s*edition:\s*'([^']+)',\s*from:\s*'([\d-]+)',\s*to:\s*'([\d-]+)'", text).groups() for p in ('SCM', 'LCM')}
def read_object(source, name):
    data = source.split('export const ' + name + ' = ', 1)[1].lstrip()
    return json.JSONDecoder().raw_decode(data)[0]

BT = read_object(text, 'BT')
STYLE = read_object(text, 'STD_MAP')
ORDER = list(BT['SCM']['Men'])

def ru(ev):
    d, s = ev.split('m ')
    return f'{d} м {STYLE[s]}'

POOLS = [('SCM', '25 м'), ('LCM', '50 м')]
GENDERS = [('Men', 'Мужчины'), ('Women', 'Женщины')]

F = 'Arial'
font = Font(name=F, size=10)
bold = Font(name=F, size=10, bold=True)
title_font = Font(name=F, size=14, bold=True)
head_font = Font(name=F, size=10, bold=True, color='FFFFFF')
head_fill = PatternFill('solid', fgColor='0D0D0D')
input_fill = PatternFill('solid', fgColor='ECECEC')
muted = Font(name=F, size=9, color='666666')
hair = Side(style='thin', color='E4E4E4')
box = Border(left=hair, right=hair, top=hair, bottom=hair)
center = Alignment(horizontal='center', vertical='center')

wb = Workbook()

# --- Базовые времена ---
base = wb.active
base.title = 'Базовые времена'
headers = ['Бассейн', 'Пол', 'Дистанция', 'Базовое время, с', 'Базовое время']
base.append(headers)
rows = 0
for p, pru in POOLS:
    for g, gru in GENDERS:
        data = BT[p][g]
        for ev in ORDER:
            if ev in data:
                rows += 1
                r = rows + 1
                base.append([pru, gru, ru(ev), data[ev], None])
assert rows == 70, rows

def fmt_time(c):
    """Секунды → текст м:сс.сс без TEXT(), чтобы не зависеть от локали Excel."""
    cs = f'ROUND({c}*100,0)'
    m = f'INT({cs}/6000)'
    s = f'INT(MOD({cs},6000)/100)'
    h = f'MOD({cs},100)'
    return f'IF({m}>0,{m}&":"&RIGHT("0"&{s},2),{s})&"."&RIGHT("0"&{h},2)'

for r in range(2, rows + 2):
    base[f'E{r}'] = '=' + fmt_time(f'D{r}')
    base[f'D{r}'].number_format = '0.00'
    base[f'E{r}'].alignment = Alignment(horizontal='right')
note_r = rows + 3
base[f'A{note_r}'] = f'Источник: World Aquatics Points — Base Times SCM and LCM. Редакции: {editions["SCM"][0]} действует {editions["SCM"][1]} — {editions["SCM"][2]}; {editions["LCM"][0]} действует {editions["LCM"][1]} — {editions["LCM"][2]}.'
base[f'A{note_r + 1}'] = src_url
base[f'A{note_r + 2}'] = 'Когда редакция истечёт, замените числа в столбце D — остальные листы пересчитаются сами.'
for c in range(note_r, note_r + 3):
    base[f'A{c}'].font = muted
BASE_RANGE = f"'Базовые времена'!$D$2:$D${rows + 1}"
POOL_R = f"'Базовые времена'!$A$2:$A${rows + 1}"
G_R = f"'Базовые времена'!$B$2:$B${rows + 1}"
EV_R = f"'Базовые времена'!$C$2:$C${rows + 1}"

def base_lookup(pool, gender, ev):
    return f'SUMIFS({BASE_RANGE},{POOL_R},{pool},{G_R},{gender},{EV_R},{ev})'

def points(base, time):
    """Вычисляем очки по целым сотым, включая точные границы 343, 512 и 729."""
    return f'INT(1000*ROUND({base}*100,0)^3/ROUND({time}*100,0)^3)'

def parse_time(c):
    """В протоколе принимаем секунды, время Excel и минуты с секундами."""
    s = f'SUBSTITUTE(TRIM({c}),",",".")'
    colon = f'FIND(":",{s})'
    minutes = f'VALUE(LEFT({s},{colon}-1))'
    seconds = f'_xlfn.NUMBERVALUE(MID({s},{colon}+1,99),".")'
    parsed = (f'IF(ISNUMBER({c}),IF({c}<1,{c}*86400,{c}),'
              f'IF(ISNUMBER({colon}),IF(AND({minutes}>=0,INT({minutes})={minutes},'
              f'{seconds}>=0,{seconds}<60),{minutes}*60+{seconds},0),'
              f'_xlfn.NUMBERVALUE({s},".")))')
    return f'IFERROR(ROUND({parsed},2),0)'

# --- Нормативы ЕВСК: тот же js/data/standards.js, что подписывает разряд на сайте ---
std_text = (ROOT / 'js/data/standards.js').read_text(encoding='utf8')
STANDARDS = read_object(std_text, 'STANDARDS')
RANKS = read_object(text, 'RANKS')
RANK_NAME = {'МСМК': 'МСМК', 'МС': 'МС', 'КМС': 'КМС', 'I': 'I разряд', 'II': 'II разряд', 'III': 'III разряд',
             'I юн': 'I юношеский', 'II юн': 'II юношеский', 'III юн': 'III юношеский'}
def seconds(v):
    m, _, rest = v.rpartition(':')
    return round((int(m) * 60 if m else 0) + float(rest), 2)

std = wb.create_sheet('Нормативы')
std.append(['Бассейн', 'Пол', 'Дистанция'] + [RANK_NAME[r] for r in RANKS] + ['Ключ'])
std_rows = 0
for p, pru in POOLS:
    for g, gru in GENDERS:
        events = STANDARDS[g.lower()]['25m' if p == 'SCM' else '50m']
        for ev in ORDER:
            d, st = ev.split('m ')
            times = events.get(f'{d}, {STYLE[st]}')
            if not times:
                continue
            std_rows += 1
            r = std_rows + 1
            std.append([pru, gru, ru(ev)] + [seconds(times[k]) if k in times else None for k in RANKS] + [f'=A{r}&"|"&B{r}&"|"&C{r}'])
            for c in range(4, 13):
                std.cell(r, c).number_format = '0.00'
            std.cell(r, 13).font = muted
assert std_rows == 70, std_rows
std_note = std_rows + 3
std[f'A{std_note}'] = 'ЕВСК 2026–2029 по плаванию. Приложение № 19 к приказу Минспорта России от 10.03.2026 № 201. Время в секундах.'
std[f'A{std_note + 1}'] = 'https://russwimming.ru/documents/players/evsk/'
for c in (std_note, std_note + 1): std[f'A{c}'].font = muted

STD = f"'Нормативы'!$D$2:$L${std_rows + 1}"
STD_HEAD = "'Нормативы'!$D$1:$L$1"
STD_KEY = f"'Нормативы'!$M$2:$M${std_rows + 1}"

def std_row(pool, gender, ev):
    """Строка нормативов дистанции; ошибка, если нормативов нет (100 м комплекс в 50 м)."""
    return f'MATCH({pool}&"|"&{gender}&"|"&{ev},{STD_KEY},0)'

def unmet(row, t):
    """Сколько разрядов время не закрывает. Нормативы идут от МСМК к III юн без пропусков."""
    return f'SUMPRODUCT((INDEX({STD},{row},0)<{t})*ISNUMBER(INDEX({STD},{row},0)))'

def rank_name(row, k):
    return f'IF({k}+1>COUNT(INDEX({STD},{row},0)),"Разряда нет",INDEX({STD_HEAD},1,{k}+1))'

def next_rank_name(k):
    """Самый медленный из невыполненных — как на сайте и на razryad.borozdov.ru."""
    return f'IF({k}=0,"—",INDEX({STD_HEAD},1,{k}))'

def next_rank_time(row, k):
    return f'IF({k}=0,"",' + fmt_time(f'INDEX({STD},{row},{k})') + ')'

# Списки для выпадающих меню
lists = wb.create_sheet('Списки')
lists['A1'] = 'Бассейн'; lists['B1'] = 'Пол'; lists['C1'] = 'Дистанция'
lists['D1'] = 'Минуты'; lists['E1'] = 'Секунды'; lists['F1'] = 'Сотые'; lists['G1'] = 'Очки'
for i, (_, pru) in enumerate(POOLS): lists.cell(i + 2, 1, pru)
for i, (_, gru) in enumerate(GENDERS): lists.cell(i + 2, 2, gru)
for i, ev in enumerate(ORDER): lists.cell(i + 2, 3, ru(ev))
MINUTES, SECONDS, HUNDREDTHS = range(0, 160), range(0, 60), range(0, 100)
POINTS = range(1000, 99, -10)
for col, values in ((4, MINUTES), (5, SECONDS), (6, HUNDREDTHS), (7, POINTS)):
    for i, v in enumerate(values): lists.cell(i + 2, col, v)
lists.sheet_state = 'hidden'
def dv_list(col, n):
    return lambda: DataValidation(type='list', formula1=f"='Списки'!${col}$2:${col}${n + 1}", allow_blank=True)
dv_pool, dv_g, dv_ev = dv_list('A', 2), dv_list('B', 2), dv_list('C', len(ORDER))
dv_min, dv_sec, dv_hun, dv_pts = dv_list('D', len(MINUTES)), dv_list('E', len(SECONDS)), dv_list('F', len(HUNDREDTHS)), dv_list('G', len(POINTS))

def slowest_time(b, pts):
    """Самое медленное время до сотых, которое ещё даёт столько очков. Эпсилон гасит хвосты плавающей точки."""
    return f'ROUNDDOWN({b}/({pts}/1000)^(1/3)+1E-9,2)'

def field(ws, r, label, value, dv, fmt=None):
    ws[f'A{r}'] = label; ws[f'A{r}'].font = bold
    ws[f'B{r}'] = value; ws[f'B{r}'].fill = input_fill; ws[f'B{r}'].border = box
    if fmt: ws[f'B{r}'].number_format = fmt
    v = dv(); v.add(f'B{r}'); ws.add_data_validation(v)

# --- Калькулятор: время из трёх списков ---
calc = wb.create_sheet('Калькулятор', 0)
calc['A1'] = 'Калькулятор очков FINA (World Aquatics Points)'
calc['A1'].font = title_font
calc['A2'] = 'Всё выбирается из списков в серых ячейках. Можно и напечатать число в ячейку.'
calc['A2'].font = muted
field(calc, 4, 'Бассейн', '25 м', dv_pool)
field(calc, 5, 'Пол', 'Мужчины', dv_g)
field(calc, 6, 'Дистанция', '100 м вольный стиль', dv_ev)
field(calc, 7, 'Минуты', 0, dv_min)
field(calc, 8, 'Секунды', 50, dv_sec, '00')
field(calc, 9, 'Сотые', 12, dv_hun, '00')

calc['A11'] = 'Время'; calc['B11'] = '=IF(B13="","",' + fmt_time('B13') + ')'
calc['A12'] = 'Базовое время, с'; calc['B12'] = '=' + base_lookup('$B$4', '$B$5', '$B$6')
calc['A13'] = 'Время, с'; calc['B13'] = ('=IFERROR(IF(AND(COUNT(B7:B9)=COUNTA(B7:B9),MIN(B7:B9)>=0,B7<1000,B8<60,B9<100,'
               'INT(B7)=B7,INT(B8)=B8,INT(B9)=B9,SUM(B7:B9)>0),ROUND(B7*60+B8+B9/100,2),""),"")')
calc['C13'] = '=IF(AND(B13="",COUNTA(B7:B9)>0),"Проверь время и диапазон секунд 0–59","")'
calc['C13'].font = muted
calc['A14'] = 'Очки FINA'; calc['A14'].font = bold
calc['B14'] = '=IF(OR(B12=0,B13=""),"",' + points('B12', 'B13') + ')'
calc['B14'].font = Font(name=F, size=16, bold=True)
calc['C12'] = '=IF(B12=0,"Такой дистанции нет в этом бассейне","")'
calc['C12'].font = muted
calc['B12'].number_format = '0.00'; calc['B13'].number_format = '0.00'
for r in (11, 12, 13): calc[f'B{r}'].alignment = Alignment(horizontal='right')

# Служебные ячейки разряда в скрытом столбце E: строка нормативов и число невыполненных
calc['E15'] = '=IFERROR(' + std_row('$B$4', '$B$5', '$B$6') + ',"")'
calc['E16'] = '=IF(OR(E15="",B13=""),"",' + unmet('E15', 'B13') + ')'
calc.column_dimensions['E'].hidden = True
calc['A15'] = 'Разряд'; calc['A15'].font = bold
calc['B15'] = '=IF(E16="","",' + rank_name('E15', 'E16') + ')'
calc['A16'] = 'Следующий разряд'
calc['B16'] = '=IF(E16="","",' + next_rank_name('E16') + ')'
calc['A17'] = 'Его норматив'
calc['B17'] = '=IF(E16="","",' + next_rank_time('E15', 'E16') + ')'
calc['B15'].font = Font(name=F, size=12, bold=True)
calc['C15'] = '=IF(AND(B13<>"",E15=""),"Разрядных нормативов на этой дистанции нет","")'
calc['C15'].font = muted
for r in (15, 16, 17): calc[f'B{r}'].alignment = Alignment(horizontal='right')

calc['A19'] = 'Обратный расчёт'; calc['A19'].font = bold
field(calc, 20, 'Нужные очки', 700, dv_pts)
calc['A21'] = 'Нужное время'; calc['A21'].font = bold
calc['C21'] = '=IF(OR(B12=0,N(B20)<1,N(B20)>9999,INT(N(B20))<>B20),"",' + slowest_time('B12', 'B20') + ')'
calc['C20'] = '=IF(AND(B12>0,B20<>"",C21=""),"Введи целое число от 1 до 9999","")'
calc['C20'].font = muted
calc['A22'] = 'Фактические очки'
calc['B22'] = '=IF(C21="","",' + points('B12', 'C21') + ')'
calc['B21'] = '=IF(C21="","",' + fmt_time('C21') + ')'
calc['B21'].font = Font(name=F, size=16, bold=True); calc['B21'].alignment = Alignment(horizontal='right')
calc['C21'].font = muted; calc['C21'].number_format = '0.00'

calc['A23'] = 'Очки = 1000 × (базовое время / время)³, дробная часть отбрасывается.'
calc['A24'] = 'Нормативы ЕВСК приведены на листе «Нормативы». Калькулятор на fina.borozdov.ru'
for c in ('A23', 'A24'): calc[c].font = muted

# --- Протокол ---
prot = wb.create_sheet('Протокол', 1)
ph = ['Спортсмен', 'Бассейн', 'Пол', 'Дистанция', 'Время', 'Очки FINA', 'Разряд', 'Следующий разряд', 'Его норматив',
      'Базовое время, с', 'Время, с', 'Строка нормативов', 'Не закрыто разрядов']
prot.append(ph)
example = [('Иванов Иван', '25 м', 'Мужчины', '100 м вольный стиль', '50.12'),
           ('Петрова Анна', '50 м', 'Женщины', '200 м комплекс', '2:21.40')]
N = 500
for r in range(2, N + 2):
    if r - 2 < len(example):
        for j, v in enumerate(example[r - 2]):
            prot.cell(r, j + 1, v)
    for col in 'ABCDE':
        prot[f'{col}{r}'].fill = input_fill
        prot[f'{col}{r}'].border = box
    prot[f'E{r}'].number_format = '@'
    prot[f'J{r}'] = f'=IF(D{r}="","",' + base_lookup(f'B{r}', f'C{r}', f'D{r}') + ')'
    prot[f'K{r}'] = f'=IF(E{r}="","",' + parse_time(f'E{r}') + ')'
    prot[f'F{r}'] = f'=IF(OR(J{r}="",K{r}="",N(J{r})=0,N(K{r})<=0),"",' + points(f'J{r}', f'K{r}') + ')'
    prot[f'L{r}'] = f'=IF(OR(D{r}="",N(K{r})<=0),"",IFERROR(' + std_row(f'B{r}', f'C{r}', f'D{r}') + ',""))'
    prot[f'M{r}'] = f'=IF(L{r}="","",' + unmet(f'L{r}', f'K{r}') + ')'
    prot[f'G{r}'] = f'=IF(M{r}="","",' + rank_name(f'L{r}', f'M{r}') + ')'
    prot[f'H{r}'] = f'=IF(M{r}="","",' + next_rank_name(f'M{r}') + ')'
    prot[f'I{r}'] = f'=IF(M{r}="","",' + next_rank_time(f'L{r}', f'M{r}') + ')'
    prot[f'F{r}'].font = bold; prot[f'G{r}'].font = bold
    prot[f'I{r}'].alignment = Alignment(horizontal='right')
    prot[f'J{r}'].number_format = '0.00'; prot[f'K{r}'].number_format = '0.00'
    for col in 'JKLM':
        prot[f'{col}{r}'].font = muted
for dv, col in ((dv_pool(), 'B'), (dv_g(), 'C'), (dv_ev(), 'D')):
    dv.add(f'{col}2:{col}{N + 1}'); prot.add_data_validation(dv)
prot['F1'].comment = Comment('Пусто, если не заполнена строка или дистанции нет в этом бассейне (например, 100 м комплекс в 50 м).', 'fina.borozdov.ru')
prot.freeze_panes = 'A2'
prot.auto_filter.ref = f'A1:M{N + 1}'
for col in 'LM':
    prot.column_dimensions[col].hidden = True

# Шапки и шрифты
for ws in (base, prot, std):
    for c in ws[1]:
        c.font = head_font; c.fill = head_fill; c.alignment = center
for ws in (calc, base, prot, std):
    for row in ws.iter_rows():
        for c in row:
            if c.font == Font():  # не тронутые стилем
                c.font = font
            elif c.font.name != F:
                c.font = Font(name=F, size=c.font.size, bold=c.font.bold, color=c.font.color)
for ws, widths in ((calc, [24, 28, 50]), (base, [12, 14, 30, 18, 16]), (prot, [28, 12, 14, 30, 14, 14, 21, 23, 18, 20, 14]), (std, [12, 14, 30] + [18] * 9 + [10])):
    for i, w in enumerate(widths):
        ws.column_dimensions[chr(65 + i)].width = w

# Монохромный лист, доступный и без установки фирменных шрифтов.
for sheet in (calc, base, prot, std):
    sheet.sheet_view.showGridLines = False
    sheet.sheet_format.defaultRowHeight = 20
    sheet.row_dimensions[1].height = 30
    if sheet != calc:
        sheet.freeze_panes = 'A2'
for row in (1, 2, 19, 23, 24):
    calc.merge_cells(start_row=row, start_column=1, end_row=row, end_column=3)
for row in (1, 19):
    cell = calc[f'A{row}']
    cell.font = Font(name=F, size=14 if row == 1 else 11, bold=True, color='FAFAFA')
    cell.alignment = Alignment(vertical='center', indent=1)
    cell.fill = head_fill
    calc.row_dimensions[row].height = 34
for row in (14, 21):
    calc.row_dimensions[row].height = 30
    calc[f'B{row}'].font = Font(name=F, size=16, bold=True, color='FAFAFA')
    calc[f'B{row}'].fill = head_fill
    calc[f'B{row}'].alignment = Alignment(horizontal='right', vertical='center', indent=1)
for col in 'JK':
    prot.column_dimensions[col].hidden = True
std.column_dimensions['M'].hidden = True

# По частоте использования: калькулятор, протокол, справочник
wb._sheets = [calc, prot, base, std, lists]
wb.active = 0
wb.calculation.fullCalcOnLoad = True
wb.save(OUT)
print('saved', OUT)
