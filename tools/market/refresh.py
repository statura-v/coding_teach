"""Run from the repository root with Python 3.11 or newer. No packages required."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
import json
from pathlib import Path
from tempfile import NamedTemporaryFile

from aggregate import GRADES, TRACKS, summarize
from providers import TERMS, collect

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / 'research' / 'job-market' / 'snapshots'
OUTPUT = ROOT / 'data' / 'market.js'


def check_stat(row):
    count = row['count']
    for key in ('remote', 'count', 'paid', 'highPaid'):
        if type(row[key]) is not int or not 0 <= row[key] <= count:
            raise ValueError(f'Некорректное число {key}')
    for n, middle, high in [('paid','median','p90'), ('highPaid','highMedian','highP90')]:
        if (row[middle] is None) != (row[n] == 0) or (row[high] is None) != (row[n] < 10):
            raise ValueError('Число значений не соответствует статистике')
        if row[n] > 0 and not row[middle] > 0:
            raise ValueError('Некорректная медиана')
        if row[n] >= 10 and row[high] < row[middle]:
            raise ValueError('P90 меньше медианы')


def validate(snapshot):
    market = snapshot['market']
    expected = {
        'ru': ('https://trudvsem.ru/', 'RUB', 'month'),
        'world': ('https://himalayas.app/', 'USD', 'year'),
    }
    if expected.get(market) != (snapshot['url'], snapshot['currency'], snapshot['period']):
        raise ValueError('Неверные источник, валюта или период')
    day = date.fromisoformat(snapshot['date'])
    if day.isoformat() != snapshot['date'] or day != datetime.fromisoformat(snapshot['capturedAt']).date():
        raise ValueError('Некорректная дата')
    if snapshot['tax'] != 'unknown' or snapshot['method'] != 'title-v1':
        raise ValueError('Неизвестная методика')
    if not snapshot['queries'] or not all(v['pages'] > 0 for v in snapshot['queries'].values()):
        raise ValueError('Нет данных о запросах')
    if sorted(r['id'] for r in snapshot['rows']) != sorted(TRACKS):
        raise ValueError('Некорректный набор профессий')
    for row in snapshot['rows']:
        check_stat(row)
        if sorted(g['id'] for g in row['grades']) != sorted(GRADES):
            raise ValueError('Некорректный набор уровней')
        for g in row['grades']:
            check_stat(g)
        for key in ('count', 'paid', 'highPaid', 'remote'):
            if sum(g[key] for g in row['grades']) != row[key]:
                raise ValueError(f'Итоги по грейдам расходятся для {key}')
        if len(row['monthly']) != 6 or sum(row['monthly'].values()) > row['count']:
            raise ValueError('Ошибка в разбивке по месяцам')
        for month, n in row['monthly'].items():
            date.fromisoformat(month+'-01')
            if type(n) is not int or n < 0:
                raise ValueError('Неверное количество по месяцам')
    json.dumps(snapshot, allow_nan=False)


def filename(snapshot):
    return ARCHIVE / f"{snapshot['date']}-{snapshot['market']}.json"


def render(snapshots):
    return 'window.MARKET = ' + json.dumps(snapshots, ensure_ascii=False, allow_nan=False,
                                          separators=(',', ':')) + ';\n'


def load_history():
    history = []
    for path in sorted(ARCHIVE.glob('*.json')):
        snapshot = json.loads(path.read_text(encoding='utf-8'))
        validate(snapshot)
        if path != filename(snapshot):
            raise ValueError(f'Имя файла не соответствует содержимому: {path.name}')
        history.append(snapshot)
    return history


def rebuild():
    snapshots = load_history()
    if not snapshots:
        raise ValueError('Пустой архив. Сначала соберите данные.')
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(mode='w', encoding='utf-8', newline='\n',
                            dir=OUTPUT.parent, delete=False) as out:
        out.write(render(snapshots))
    Path(out.name).replace(OUTPUT)
    return snapshots


def save_batch(snapshots):
    """Append daily aggregates once. Never replace existing source observations."""
    load_history()
    updates = {}
    for item in snapshots:
        validate(item)
        if set(item['queries']) != set(TERMS[item['market']]):
            raise ValueError('Неполный обход. Проверьте поисковые запросы.')
        path = filename(item)
        if not path.exists():
            updates[path] = json.dumps(item, ensure_ascii=False, indent=2, allow_nan=False)
    ARCHIVE.mkdir(exist_ok=True, parents=True)
    for path, body in updates.items():
        with path.open('x', encoding='utf-8', newline='\n') as f:
            f.write(body+'\n')
    rebuild()
    return [p.name for p in updates]


def main():
    parser = argparse.ArgumentParser(description='Сбор статистики вакансий для Coding Teach')
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--market', choices=('ru', 'world', 'both'), default='both')
    group.add_argument('--build', action='store_true', help='Собрать JS из архива без сети')
    group.add_argument('--check', action='store_true', help='Сверить JS и архив без сети')
    args = parser.parse_args()
    if args.check:
        history = load_history()
        if not history or render(history) != OUTPUT.read_text(encoding='utf-8'):
            raise SystemExit('Данные сайта не совпадают с архивом')
        print(f'Проверено снимков: {len(history)}')
        return
    if args.build:
        rebuild()
        return
    selected = list(TERMS) if args.market == 'both' else [args.market]
    today = datetime.now(timezone.utc).date().isoformat()
    pending = [m for m in selected if not (ARCHIVE / f'{today}-{m}.json').exists()]
    if not pending:
        rebuild()
        print('Снимки за сегодня уже есть. API не запрашивался.')
        return
    errors = []
    with ThreadPoolExecutor(max_workers=2) as pool:
        tasks = {m:pool.submit(lambda s: list(collect(s)), m) for m in pending}
        for market, future in tasks.items():
            try:
                snapshot = summarize(market, future.result())
                print(save_batch([snapshot]))
            except Exception as exc:
                errors.append(f'{market}: {exc}')
    if errors:
        raise SystemExit('\n'.join(errors))


if __name__ == '__main__':
    main()
