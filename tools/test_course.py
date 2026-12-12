"""Optional browser regression test. Runs offline with Playwright and Edge or Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EDGE = Path("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe")


def check(browser, width):
    context = browser.new_context(viewport={"width": width, "height": 820}, offline=True)
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto((ROOT / "index.html").as_uri() + "#home")
    counts = page.evaluate("""() => {
        let pages = 0, choices = 0, exams = 0;
        for (const [section, total] of Object.entries(totals)) {
            const modules = {week: BACKEND, lab: PROJECTS}[section];
            const lessons = modules?.flatMap(m => m.weeks);
            for (let i=0; i<total; i++) {
                const hash = '#' + section + '/' + (i+1);
                const verify = (ok, reason) => {if (!ok) throw Error(hash + ' ' + reason)};
                history.replaceState(null, '', hash);
                render();
                pages++;
                if (lessons) {
                    if (document.querySelector('.exam')) exams++;
                    verify(document.getElementById('notebook'), 'notebook');
                    document.querySelectorAll('.walk').forEach(el => {el.open = true});
                    verify(document.querySelectorAll('.walk li').length >= 2, 'guide steps');
                    verify(document.querySelector('.walk:not(.basis) .observation').innerText.trim(), 'observation');
                    const basics = foundationsFor(section,i+1);
                    verify(document.querySelectorAll('.basis').length===basics.length, 'foundation links');
                    basics.forEach((f,j)=>{
                        const block=document.querySelectorAll('.basis')[j];
                        verify(block.querySelector('.observation code').textContent===f.shows, 'expected output');
                        verify(block.querySelector('summary').textContent===f.title, 'prerequisite');
                    });
                    verify(document.querySelector('.vary p').innerText.trim(), 'transfer');
                }
                if(section === 'start'){
                    for (const [line,value] of TRACES[i][1]) {
                        document.getElementById('trace-next').click();
                        verify(document.getElementById('frame').textContent.includes(value), 'frame');
                        verify(document.querySelectorAll('.trace-line')[line-1].classList.contains('highlight'), 'trace line');
                    }
                }
                if(section === 'sql'){
                    verify(document.getElementById('query').value === SQL_TRACK[i][2], 'SQL example');
                    document.querySelectorAll('article details').forEach(el=>{el.open=true});
                }
                verify(document.documentElement.scrollWidth <= innerWidth+1, 'overflow');
                if (!lessons) continue;
                const current = lessons[i];
                verify(document.querySelector('main h1').textContent === current.title, 'title');
                verify(document.querySelectorAll('[data-mark]').length === current.steps.length, 'steps');
                if (section === 'week' && i >= 3 && i < 8) {
                    verify(document.querySelector('a[download="bookings.txt"]'), 'journal download');
                }
                if (section === 'week') {
                    const urls = [...document.querySelectorAll('aside a')].map(a=>a.getAttribute('href'));
                    verify(urls.includes(REFERENCES[i][1]), 'lesson reference');
                }
                const buttons = [...document.querySelectorAll('[data-choice]')];
                verify(buttons.length === current.quiz.options.length, 'options');
                for (const [j,button] of buttons.entries()) {
                    button.click();
                    const correct = j === current.quiz.correct;
                    verify(button.classList.contains(correct ? 'right' : 'wrong'), 'choice');
                    verify(document.getElementById('why').textContent.includes(current.quiz.why) === correct,
                           'feedback');
                    choices++;
                }
            }
        }
        return [pages, choices, exams];
    }""")
    assert counts == [148, 363, 29], counts
    page.goto((ROOT / "index.html").as_uri() + "#course")
    page.fill("#lesson-search", "LEFT JOIN")
    assert page.locator('#matches a[href="#week/14"]').count() == 1
    assert page.locator('#matches a[href="#sql/6"]').count() == 1
    page.fill("#lesson-search", "O(n²)")
    assert page.locator('#matches a[href="#week/3"]').count() == 1
    page.fill("#lesson-search", "ёмкость cap")
    assert page.locator('#matches a[href="#week/51"]').count() == 1
    page.goto((ROOT / "index.html").as_uri() + "#sql/1")
    page.click("#runSQL")
    page.wait_for_selector("#response table")
    assert page.locator("#response tbody tr").count() == 3
    page.click("#testSQL")
    page.wait_for_function("document.getElementById('response').textContent.includes('Набор А')")
    assert not page.inner_text("#passed")
    page.goto((ROOT / "index.html").as_uri() + "#review")
    page.wait_for_selector("[data-repeat]")
    assert page.locator(".flush").inner_text().endswith("121")
    page.locator("[data-repeat]").first.click()
    assert page.inner_text("#feedback")
    page.goto((ROOT / "index.html").as_uri() + "#start/1")
    page.click("#run")
    page.wait_for_function("document.getElementById('result').textContent.trim()==='Пока'")
    page.click("#test")
    page.wait_for_function("document.getElementById('result').textContent.startsWith('×')")
    assert not page.inner_text("#passed")
    page.fill("#py", "print(undefined_variable)")
    page.click("#run")
    page.wait_for_function("document.getElementById('result').textContent.includes('NameError')")
    assert not errors, errors
    context.close()
    print(f"PASS {width}px: {counts[0]} lessons, {counts[1]} quiz options, Python output and errors.")


if __name__ == "__main__":
    with sync_playwright() as pw:
        with pw.chromium.launch(executable_path=str(EDGE) if EDGE.exists() else None, headless=True) as browser:
            for size in (360, 1280):
                check(browser, size)
