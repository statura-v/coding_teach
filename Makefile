PYTHON ?= python
.PHONY: setup check test lint progress start
setup:
	$(PYTHON) --version
	node --version
check: lint test
	$(PYTHON) tools/market/refresh.py --check
test:
	$(PYTHON) -m unittest discover -s tools/market -v
	$(PYTHON) tools/test_local.py
	node tools/check.js
lint:
	$(PYTHON) -m compileall -q server.py tools
	node --check assets/app.js
	node --check assets/market.js
	node --check assets/experiments.js
	node --check assets/study.js
	node --check assets/sql.js
progress:
	$(PYTHON) -m webbrowser http://127.0.0.1:8765/#progress
start:
	$(PYTHON) server.py
