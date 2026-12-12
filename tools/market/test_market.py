"""Run offline with: python -m unittest discover -s tools/market -v."""
from contextlib import redirect_stdout
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from io import StringIO
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from aggregate import classify, grade, month_keys, pay, stats, summarize
import providers
import refresh

NOW = datetime(2026, 1, 15, 11, 0, tzinfo=timezone.utc)


def russian(**kw):
    return {'id':'a', 'job-name':'Программист Python', 'companyCode':'1',
            'region':{'name':'Москва'}, 'creation-date':'2025-11-30',
            'date_modify':'2026-01-15T13:00:00+0300', 'currency':'«руб.»',
            'salary_min':100, 'salary_max':150, 'qualification':'junior',
            'employment':'Дистанционная (удаленная) работа'} | kw


def foreign(**kw):
    return {'guid':'b', 'title':'Senior Firmware Engineer', 'companySlug':'example',
            'pubDate':(NOW-timedelta(days=1)).timestamp(), 'expiryDate':(NOW+timedelta(days=5)).timestamp(),
            'currency':'USD', 'minSalary':100, 'maxSalary':200, 'employmentType':'Full Time',
            'salaryPeriod':'annual', 'seniority':['Senior']} | kw


def pages(market, items):
    return [{'items':items if idx == 0 else [], 'term':term, 'capped':False}
            for idx, term in enumerate(providers.TERMS[market])]


class MarketTests(unittest.TestCase):
    def test_title_not_keyword(self):
        for name, predicted in [
            ('Python QA engineer', None), ('Учитель Python', None), ('Водитель C', None),
            ('Golang developer', 'go'), ('Инженер Go', 'go'), ('Главный инженер Google', None),
            ('Программист С++', 'cpp'), ('Инженер С/С++ STM32', 'embedded'),
            ('FPGA engineer C++', 'rtl'), ('Senior Software Engineer, DevOps', 'devops'),
            ('Ведущий программист ПЛИС', 'rtl'), ('Python Developer', 'python'),
            ('Software engineer – Go/Python', 'go'),
            ('Senior DevOps Engineer - Embedded Payments', 'devops'),
            ('Presales DevOps Architect', None),
        ]:
            with self.subTest(name=name):
                self.assertEqual(classify(name), predicted)

    def test_grade(self):
        self.assertEqual(grade(russian(), 'ru'), 'junior')
        self.assertEqual(grade(russian(**{'job-name':'Middle/Senior Python Developer'}), 'ru'), 'unknown')
        self.assertEqual(grade(russian(qualification='Высшее образование'), 'ru'), 'unknown')
        self.assertEqual(grade(foreign(title='Firmware Engineer', seniority=['Mid-level']), 'world'), 'middle')
        self.assertEqual(grade(foreign(title='Principal Firmware Engineer'), 'world'), 'lead')

    def test_pay_filters(self):
        self.assertEqual(pay(russian(salary_max=100),'ru'), (100, None))
        self.assertEqual(pay(russian(salary_min=0),'ru'), (None, 150))
        self.assertEqual(pay(russian(salary_min=180),'ru'), (None, None))
        self.assertEqual(pay(russian(schedule='Неполный рабочий день'),'ru'), (None, None))
        self.assertEqual(pay(foreign(currency='CAD'),'world'), (None, None))
        self.assertEqual(pay(foreign(salaryPeriod='hourly'),'world'), (None, None))
        self.assertEqual(pay(foreign(minSalary=None),'world'), (None, 200))
        self.assertEqual(pay(foreign(minSalary=200),'world'), (200, 200))

    def test_percentiles(self):
        jobs = [{'low':n,'high':n+100,'remote':True} for n in range(1,11)]
        self.assertIsNone(stats([])['median'])
        self.assertIsNone(stats(jobs[:-1])['p90'])
        self.assertEqual(stats(jobs)['p90'], 9)
        self.assertEqual(stats(jobs)['highP90'], 109)
        self.assertEqual(stats(jobs)['median'], 5.5)

    def test_reposted_and_outdated(self):
        rows = [russian(), russian(), russian(id='b'), russian(id='c', companyCode='2'),
                russian(id='d', companyCode='3',date_modify='2024-01-10T00:00:00+0300')]
        snapshot = summarize('ru', pages('ru',rows), NOW)
        refresh.validate(snapshot)
        self.assertEqual(snapshot['rows'][0]['count'], 2)
        self.assertEqual(snapshot['rows'][0]['monthly']['2025-11'],2)
        self.assertEqual(snapshot['rows'][0]['remote'], 2)
        self.assertEqual(month_keys(NOW)[0],'2025-08')
        wrong = deepcopy(snapshot)
        wrong['rows'][0]['grades'][0]['count'] = 1
        with self.assertRaises(ValueError):
            refresh.validate(wrong)

    def test_drop_expired(self):
        snapshot = summarize('world', pages('world',[
            foreign(),foreign(guid='c',companySlug='other',expiryDate=NOW.timestamp())]), NOW)
        refresh.validate(snapshot)
        self.assertEqual(sum(r['count'] for r in snapshot['rows']),1)
        with self.assertRaises(ValueError):
            summarize('world',pages('world',[]), NOW)

    def test_page_boundaries(self):
        def fake(url, params, step):
            if url == providers.RU_API:
                return {'status':'200', 'meta':{'total':101},
                        'results':{'vacancies':[{'vacancy':russian()}]}}
            count = 0 if params['page'] == 3 else 1
            return {'totalCount':1, 'jobs':[foreign(locationRestrictions=[])] * count}
        with patch.object(providers, 'TERMS', {'ru':('python',),'world':('fpga',)}), redirect_stdout(StringIO()):
            self.assertEqual(len(list(providers.collect('ru',fake))),2)
            self.assertEqual(len(list(providers.collect('world',fake))),3)

    def test_history(self):
        first = summarize('ru', pages('ru',[russian()]), NOW)
        second = summarize('ru', pages('ru',[russian()]), NOW+timedelta(days=1))
        with TemporaryDirectory() as tmp, patch.object(refresh,'ARCHIVE',Path(tmp)/'archive'), \
                patch.object(refresh,'OUTPUT',Path(tmp)/'summary.js'):
            self.assertEqual(len(refresh.save_batch([first])),1)
            changed = deepcopy(first)
            changed['note'] = 'Другой сбор'
            self.assertEqual(refresh.save_batch([changed]),[])
            refresh.save_batch([second])
            self.assertEqual(refresh.load_history(),[first,second])
            js = refresh.OUTPUT.read_text(encoding='utf-8')
            parsed = json.loads(js.removeprefix('window.MARKET = ').removesuffix(';\n'))
            self.assertEqual(parsed,[first,second])
            self.assertNotIn('companyCode',js)
            self.assertNotIn('job-name',js)
            missing = deepcopy(second)
            missing['queries'].pop('devops')
            with self.assertRaises(ValueError):
                refresh.save_batch([missing])


if __name__ == '__main__':
    unittest.main()
