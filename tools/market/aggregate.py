"""Calculate anonymised indicators from completed public-API queries, without I/O."""
from collections import Counter
from datetime import datetime, timedelta, timezone
from math import ceil, isfinite
import re
from statistics import median

TRACKS = ("python", "go", "devops", "embedded", "rtl", "cpp")
GRADES = ("junior", "middle", "senior", "lead", "unknown")
LANGUAGES = {
    "python": r"\bpython\b",
    "go": r"\b(?:golang|go)\b",
    "cpp": r"(?<!\w)[cс]\+\+",
}
ENGINEER = (r"разработ|программист|инженер|developer|programmer|ingenieur|desarrollador|"
            r"engineer|développeur|desenvolvedor|programmeur|back[ -]?end|software|"
            r"\bdev\b|\blead\b|architect|архитектор|техлид|designer|специалист")
OTHER = (r"преподава|учител|тестиров|педагог|tutor|writer|recruit|евангел|evangelist|"
         r"\b(?:trainer|sales|presales|instructor|volunteer|manager|director|marketing|qa|"
         r"full[ -]?stack|recruiter|test|tester|data scient\w*|data engineer|"
         r"analyst|go to market|go-to-market)\b")
LEVELS = {
    "junior": r"\b(?:стаж[её]р\w*|джун\w*|младш\w*|junior|jr|entry[- ]level|intern(?:ship)?)\b",
    "middle": r"\b(?:мид[д]?л\w*|middle|mid(?:[- ]level)?)\b",
    "senior": r"\b(?:старш\w*|ведущ\w*|senior|sr|сеньор\w*|сениор\w*)\b",
    "lead": r"\b(?:lead|team[- ]?lead|tech[- ]?lead|staff|principal|главн\w*|техлид\w*|тимлид\w*)\b",
}


def classify(title):
    """Use title only. Explicit engineering specialties take precedence over languages."""
    title = title.lower().replace('_', ' ')
    if re.search(OTHER, title) or not re.search(ENGINEER, title):
        return None
    if re.search(r"\b(?:fpga|плис|rtl|systemverilog|verilog|vhdl)\b", title):
        return "rtl"
    hardware = re.sub(r"\bembedded (?:payments?|finance|lending|analytics)\b", "", title)
    if re.search(r"\b(?:embedded|firmware|microcontrollers?|stm32\w*)\b|микроконтроллер|встраиваем", hardware):
        return "embedded"
    if re.search(r"\b(?:dev[ -]?ops|sre|site reliability)\b", title):
        return "devops"
    found = [(m.start(), tag) for tag, pattern in LANGUAGES.items()
             if (m := re.search(pattern, title))]
    return min(found)[1] if found else None


def grade(job, market):
    title = job['job-name' if market == 'ru' else 'title']
    matches = [label for label, regexp in LEVELS.items() if re.search(regexp, title, re.I)]
    if matches:
        return matches[0] if len(matches) == 1 else 'unknown'
    if market == "world":
        if job['employmentType'] == 'Intern':
            return 'junior'
        levels = job['seniority'] or []
        if len(levels) == 1:
            return {'Entry-level':'junior', 'Mid-level':'middle',
                    'Senior':'senior'}.get(levels[0], 'unknown')
    else:
        if job['employment'] == 'Стажировка':
            return 'junior'
        qualification = (job.get('qualification') or '').strip().rstrip('+')
        for label, pattern in LEVELS.items():
            if re.fullmatch(pattern, qualification, re.I):
                return label
    return 'unknown'


def positive(value):
    if type(value) in (int, float) and isfinite(value) and value > 0:
        return value
    return None


def pay(job, market):
    if market == 'ru':
        if job.get('currency') not in ('«руб.»','руб.','RUB','RUR'):
            return None, None
        if 'неполн' in (job.get('schedule') or '').lower():
            return None, None
        low, high = map(positive, (job.get('salary_min'), job.get('salary_max')))
        # The portal often copies the lower bound into both fields on an «от» ad.
        if low == high:
            high = None
    else:
        if job.get("currency") != "USD" or job.get("salaryPeriod") != "annual":
            return None, None
        if job.get('employmentType') in ('Part Time', 'Volunteer'):
            return None, None
        low, high = map(positive, (job.get("minSalary"), job.get("maxSalary")))
    if low and high and low > high:
        return None, None
    return low, high


def stats(jobs):
    lows = sorted(j['low'] for j in jobs if j['low'])
    highs = sorted(j['high'] for j in jobs if j['high'])

    def p90(values):
        return values[ceil(.90 * len(values))-1] if len(values) >= 10 else None

    return {
        'count': len(jobs),
        'remote': sum(j['remote'] for j in jobs),
        'paid': len(lows), 'median': median(lows) if lows else None, 'p90': p90(lows),
        'highPaid': len(highs), 'highMedian': median(highs) if highs else None,
        'highP90': p90(highs),
    }


def month_keys(now):
    current = now.year * 12 + now.month - 1
    return [f"{i//12:04d}-{i%12+1:02d}" for i in range(current-5, current+1)]


def summarize(market, pages, now=None):
    """Return one dated, JSON-serializable snapshot. Pass all pages of one market."""
    if market not in ('ru', 'world'):
        raise ValueError('Неверный рынок')
    ru = market == 'ru'
    now = now or datetime.now(timezone.utc)
    unique_ids, seen_keys = set(), set()
    jobs, queries = [], {}
    for page in pages:
        term = page['term']
        info = queries.setdefault(term, {'pages':0, 'received':0, 'capped':False})
        info['pages'] += 1
        info['received'] += len(page['items'])
        info['capped'] |= page['capped']
        for job in page['items']:
            uid = job['id' if ru else 'guid']
            if not uid or uid in unique_ids:
                continue
            unique_ids.add(uid)
            title = job['job-name' if ru else 'title']
            category = classify(title)
            if category is None:
                continue
            if ru:
                if not job.get('date_modify') or not job.get('creation-date'):
                    continue
                updated = datetime.fromisoformat(job['date_modify'])
                if not now - timedelta(days=90) <= updated <= now:
                    continue
                month = job['creation-date'][:7]
                region = (job.get('region') or {}).get('name')
                company = job.get('companyCode')
                remote = 'дистанционн' in (job.get('employment') or '').lower()
            else:
                if not job.get('pubDate') or not job.get('expiryDate'):
                    continue
                if not job['pubDate'] <= now.timestamp() < job['expiryDate']:
                    continue
                month = datetime.fromtimestamp(job['pubDate'], timezone.utc).strftime('%Y-%m')
                region = tuple(sorted(job.get('locationRestrictions') or []))
                company, remote = job['companySlug'], True
            level = grade(job, market)
            low, high = pay(job, market)
            # Distinct employers, regions or months continue to count separately.
            identity = (company or uid, ' '.join(title.lower().split()), region, level,
                        low, high, remote, month)
            if identity in seen_keys:
                continue
            seen_keys.add(identity)
            jobs.append(dict(id=category, grade=level, low=low, high=high,
                             remote=remote, month=month))
    if not jobs:
        raise ValueError('Сбор не дал ни одной профильной вакансии. Снимок не сохранён.')
    rows = []
    for track in TRACKS:
        group = [j for j in jobs if j['id'] == track]
        months = Counter(j['month'] for j in group)
        rows.append({
            'id': track, **stats(group),
            'monthly': {m:months[m] for m in month_keys(now)},
            'grades': [{'id':g, **stats([j for j in group if j['grade'] == g])} for g in GRADES],
        })
    return {
        'date':now.date().isoformat(), 'capturedAt':now.isoformat(timespec='seconds'),
        'method':'title-v1', 'market':market, 'currency':'RUB' if ru else 'USD',
        'period':'month' if ru else 'year', 'tax':'unknown',
        'source':'Работа России' if ru else 'Himalayas',
        'url':'https://trudvsem.ru/' if ru else 'https://himalayas.app/',
        'coverage':(
            'РФ · до 400 результатов на запрос. Обновлены за 90 дней. Отбор по заголовку.'
            if ru else
            'Удалённые вакансии по миру · до 240 результатов на запрос. Возможны ограничения по стране.'
        ),
        'note':(
            'Небольшая выборка одного портала. Удалёнка учитывается только при явной отметке. '
            'Месяц отражает создание сохранившихся объявлений.'
            if ru else
            'Выборка ограничена выдачей по релевантности. Она не показывает размер мирового рынка. '
            'Месяц отражает обновление сохранившихся объявлений.'
        ),
        'queries':queries, 'rows':rows,
    }
