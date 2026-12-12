"""Сверка записей QuizLab. Код проекта ученика не импортируется."""
import argparse
import hashlib
import json
from contextlib import closing
from pathlib import Path
import sqlite3

TABLES = ("questions", "attempts", "results")
SAMPLES = Path(__file__).parent / "samples"


def read_state(path):
    uri = path.resolve(strict=True).as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True)) as db:
        db.execute("PRAGMA query_only = ON")
        db.execute("BEGIN")
        if db.execute("PRAGMA foreign_key_check").fetchone() is not None:
            raise ValueError("Нарушена связь между таблицами. Проверь внешние ключи.")
        state = {}
        for table in TABLES:
            rows = db.execute(f'SELECT * FROM "{table}" ORDER BY id').fetchall()
            encoded = json.dumps(rows, ensure_ascii=False).encode("utf-8")
            state[table] = [len(rows), hashlib.sha256(encoded).hexdigest()]
        bank = db.execute("SELECT topic, prompt, answer FROM questions ORDER BY id").fetchall()
    return state, bank


def check_bank(bank, variants):
    def records(name):
        return json.loads((SAMPLES / name).read_text(encoding="utf-8"))

    first = records("01_bank.json")
    expected = [first[0], first[1], first[3]]
    if variants:
        extra = records("02_variants.json")
        expected.extend([extra[1], extra[2]])
    if len(bank) != len(expected):
        raise ValueError(f"Вопросов в базе {len(bank)}, ожидалось {len(expected)}. Проверь повторы.")
    for i, (actual, wanted) in enumerate(zip(bank, expected), start=1):
        for field, value in zip(("topic", "prompt", "answer"), actual):
            if value != wanted[field]:
                raise ValueError(f"Строка {i}, поле {field}. Проверь порядок и пробелы.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("step", choices=("first", "variants", "remember", "same"))
    parser.add_argument("database", type=Path, help="Существующая тестовая база")
    parser.add_argument("snapshot", nargs="?", type=Path, help="Файл сравнения для remember и same")
    args = parser.parse_args()
    if (args.step in ("remember", "same")) != (args.snapshot is not None):
        parser.error("Третий аргумент нужен только для remember и same.")
    try:
        state, bank = read_state(args.database)
        if args.step in ("first", "variants"):
            check_bank(bank, args.step == "variants")
        elif args.step == "remember":
            with args.snapshot.open("x", encoding="utf-8") as file:
                json.dump(state, file, indent=2)
        else:
            before = json.loads(args.snapshot.read_text(encoding="utf-8"))
            changed = [table for table in TABLES if state[table] != before[table]]
            if changed:
                raise ValueError("Изменились строки таблиц " + ", ".join(changed))
    except FileExistsError:
        parser.exit(1, "Файл сравнения уже существует. Выбери другое имя.\n")
    except (OSError, sqlite3.Error, ValueError, KeyError, TypeError) as err:
        parser.exit(1, f"Проверка не пройдена. {err}\n")
    print("OK", args.step, *[f"{t}={state[t][0]}" for t in TABLES])


if __name__ == "__main__":
    main()
