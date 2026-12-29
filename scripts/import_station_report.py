"""ממיר דוח תחנה (xlsx: תאריך, שעה, משקעים) לסכומים יומיים ב-src/data/manualRain.json.
שימוש: python scripts/import_station_report.py <report.xlsx>   (דורש openpyxl)
ימים שבדוח מחליפים ימים קיימים; ימים אחרים נשמרים."""
import collections, datetime as dt, json, pathlib, sys
import openpyxl

out = pathlib.Path(__file__).parent.parent / 'src/data/manualRain.json'
data = json.loads(out.read_text(encoding='utf-8'))
days = collections.defaultdict(lambda: {'mm': 0.0, 'missing': 0, 'asOf': None})
for date, time, value in list(openpyxl.load_workbook(sys.argv[1], data_only=True).active.iter_rows(values_only=True))[1:]:
    d = days[dt.datetime.strptime(str(date), '%d-%m-%Y').date().isoformat()]
    if isinstance(value, (int, float)):
        d['mm'] += value
        d['asOf'] = str(time)[:5]
    else:
        d['missing'] += 1

merged = {d['date']: d for d in data['days']}
for date, d in days.items():
    if d['asOf'] is None:
        continue  # יום בלי אף מדידה אינו אפס
    row = {'date': date, 'mm': round(d['mm'], 2)}
    if d['missing']:
        row['missing'] = d['missing']
    if d['asOf'] != '23:50':
        row['asOf'] = d['asOf']
    merged[date] = row
data['days'] = [merged[k] for k in sorted(merged)]
out.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(len(data['days']), 'days,', round(sum(d['mm'] for d in data['days']), 1), 'mm')
