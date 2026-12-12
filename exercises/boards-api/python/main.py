"""Стенд мастерской. Замени три заглушки, сохрани функцию create_app."""

from fastapi import FastAPI, HTTPException


# Неделя 10. Здесь можно объявить модели BoardIn и BoardOut.


def create_app() -> FastAPI:
    """Каждый вызов создаёт отдельную мастерскую с исходными платами."""
    app = FastAPI(title="Мастерская", version="0.1")
    boards = {
        1: {"id": 1, "name": "Орион"},
        2: {"id": 2, "name": "Атлас"},
    }

    @app.get("/boards")
    def list_boards():
        # Неделя 9. Чем отличается словарь boards от ожидаемого JSON-массива?
        raise HTTPException(status_code=501, detail="Пока нет списка плат")

    @app.post("/boards")
    def create_board(payload: dict):
        # Неделя 10. Замени временный тип dict входной моделью.
        # Проверь имя и конфликт до первого изменения каталога.
        raise HTTPException(status_code=501, detail="Пока нет создания платы")

    @app.get("/boards/{board_id}")
    def get_board(board_id: int):
        # Неделя 11. Сравни два целых номера, существующий и отсутствующий.
        raise HTTPException(status_code=501, detail="Пока нет поиска по номеру")

    return app


app = create_app()
