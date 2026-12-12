"""Read-only public endpoints. No private credentials or HTML scraping."""
from urllib.request import urlopen, Request
from urllib.error import URLError, HTTPError
from urllib.parse import urlencode
import json
import time

AGENT = "CodingTeach-Edu/1.0 (https://github.com/statura-v/coding_teach)"
RU_API = "https://opendata.trudvsem.ru/api/v1/vacancies"
WORLD_API = "https://himalayas.app/jobs/api/search"
TERMS = {
    "ru": ("python", "golang", "разработчик go", "go разработчик", "devops", "sre",
           "embedded", "микроконтроллеров", "микроконтроллеры", "встраиваемых",
           "плис", "fpga", "verilog", "c++"),
    "world": ("python", "golang", "devops", "embedded", "fpga", "c++", "firmware", "sre", "rtl"),
}
PAGES = {"ru": 4, "world": 12}


def query(url, params, step):
    url += "?" + urlencode(params)
    for trial in range(4):
        time.sleep(step)
        try:
            with urlopen(Request(url, headers={"User-Agent": AGENT}), timeout=45) as response:
                return json.load(response)
        except (URLError, TimeoutError) as exc:
            if isinstance(exc, HTTPError):
                if exc.code not in (429, 500, 502, 503, 504):
                    raise
                delay = int(exc.headers.get('Retry-After', '0') or 0)
                if delay > 180:
                    raise
            else:
                delay = 0
            if trial == 3:
                raise
            time.sleep(max(delay, 60 if isinstance(exc, HTTPError) and exc.code == 429 else 2 ** (trial+1)))


def without_contacts(v):
    keep = ('id', 'job-name', 'creation-date', 'date_modify', 'currency', 'salary',
            'salary_min', 'salary_max', 'schedule', 'qualification', 'region', 'employment')
    return {k:v.get(k) for k in keep} | {"companyCode": v.get('company',{}).get('companycode')}


def collect(market, fetch=query):
    for term in TERMS[market]:
        for index in range(PAGES[market]):
            if market == 'ru':
                response = fetch(RU_API, dict(text=term, limit=100, offset=index), 1.1)
                if str(response['status']) != '200':
                    raise ValueError(f'Некорректный ответ по запросу {term}')
                total = int(response['meta']['total'])
                items = [without_contacts(v['vacancy']) for v in response['results']['vacancies']] if total else []
                done = total <= (index + 1) * 100
                if not items and total > 100 * index:
                    raise ValueError(f'Пустая страница по запросу {term}')
            else:
                response = fetch(WORLD_API, dict(q=term, sort='relevant', ai_training='hide',
                                                  page=index+1), 3.2)
                total = int(response['totalCount'])
                items = [{k:v[k] for k in ('title','companySlug','employmentType','seniority',
                         'currency','minSalary','maxSalary','salaryPeriod','pubDate','expiryDate',
                         'guid','locationRestrictions')} for v in response['jobs']]
                done = not items
            print(f'{market} {term} {index+1}: {len(items)} / ~{total}', flush=True)
            yield {'term':term, 'page':index+1, 'items':items, 'total':total,
                   'capped':not done and index+1 == PAGES[market]}
            if done:
                break
