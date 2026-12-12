"""Открытые проверки внешнего поведения API. Запускай из папки с main.py."""

import unittest

from fastapi.testclient import TestClient

from main import create_app


START = [{"id": 1, "name": "Орион"}, {"id": 2, "name": "Атлас"}]
NEW = {"id": 3, "name": "Маяк"}


def workshop() -> TestClient:
    return TestClient(create_app())


class BoardsTest(unittest.TestCase):
    def setUp(self):
        self.client = self.enterContext(workshop())

    def status(self, response, expected, message):
        request = response.request
        self.assertEqual(
            response.status_code, expected,
            f"{request.method} {request.url.path} · ожидали {expected}, "
            f"получили {response.status_code}. {message}",
        )

    def body(self, response, expected):
        self.assertEqual(
            response.headers.get("content-type", "").split(";")[0].strip(),
            "application/json",
            "Проверь, что ответ передаётся как JSON.",
        )
        actual = response.json()
        self.assertEqual(actual, expected, "Сравни имена полей, значения и порядок записей.")
        # В Python True == 1, поэтому тип номера проверяем отдельно.
        for item in actual if isinstance(expected, list) else [actual]:
            self.assertIs(type(item["id"]), int, "Номер в JSON должен быть целым числом.")

    def catalog(self, expected):
        response = self.client.get("/boards")
        self.status(response, 200, "Проверь обработчик списка.")
        self.body(response, expected)

    def test_09_catalog(self):
        self.catalog(START)

    def test_10_create(self):
        response = self.client.post("/boards", json={"name": "  Маяк  "})
        self.status(response, 201, "Создание подтверждается отдельным статусом.")
        self.body(response, NEW)
        self.catalog([*START, NEW])

    def test_10_duplicate(self):
        for name in ("Орион", " Атлас "):
            with self.subTest(name=name):
                response = self.client.post("/boards", json={"name": name})
                self.status(response, 409, "Проверь сравнение с исходными платами.")
                self.catalog(START)

    def test_10_sequence(self):
        first = self.client.post("/boards", json={"name": "Маяк"})
        self.status(first, 201, "Проверь создание третьей платы.")
        duplicate = self.client.post("/boards", json={"name": "  Маяк "})
        self.status(duplicate, 409, "Проверь совпадение с только что созданной платой.")
        self.catalog([*START, NEW])
        other = self.client.post("/boards", json={"name": "маяк"})
        self.status(other, 201, "В этом справочнике регистр значим.")
        fourth = {"id": 4, "name": "маяк"}
        self.body(other, fourth)
        self.catalog([*START, NEW, fourth])

    def test_10_rejected_payload(self):
        cases = [
            {"name": ""}, {"name": "    "}, {}, {"name": None}, {"name": 7},
            {"NAME": "Бета"}, {"name": "Бета", "Name": "Гамма"},
            {"name": "Бета", "id": 3}, {"name": "Тест", "extra": True},
        ]
        for payload in cases:
            with self.subTest(payload=payload):
                response = self.client.post("/boards", json=payload)
                self.status(response, 422, "Проверь входную модель и очистку имени.")
                self.catalog(START)
        for raw in (b'{"name":', b'{"name":"A"} {"name":"B"}'):
            with self.subTest(raw=raw):
                broken = self.client.post(
                    "/boards", content=raw, headers={"Content-Type": "application/json"}
                )
                self.status(broken, 422, "Нужен один законченный JSON-документ.")
                self.catalog(START)
        valid = self.client.post("/boards", json={"name": "Маяк"})
        self.status(valid, 201, "После отказов создание должно работать.")
        self.body(valid, NEW)

    def test_11_find(self):
        found = self.client.get("/boards/1")
        self.status(found, 200, "Нужна одна плата по номеру.")
        self.body(found, START[0])
        self.status(self.client.get("/boards/999"), 404, "Такой платы нет.")

    def test_11_visible_after_create(self):
        created = self.client.post("/boards", json={"name": "Маяк"})
        self.status(created, 201, "Сначала заверши задание недели 10.")
        response = self.client.get("/boards/3")
        self.status(response, 200, "Убедись, что оба обработчика видят одно хранилище.")
        self.body(response, NEW)
        self.catalog([*START, NEW])

    def test_12_isolation(self):
        self.status(self.client.post("/boards", json={"name": "Маяк"}), 201, "Нужен POST.")
        with workshop() as other:
            response = other.get("/boards")
            self.status(response, 200, "Проверь второе приложение.")
            self.body(response, START)
        self.catalog([*START, NEW])


if __name__ == "__main__":
    unittest.main()
