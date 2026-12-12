"""Редактируй этот файл. Время в целых минутах от начала дня."""


def overlaps(a: int, b: int, c: int, d: int) -> bool:
    """Есть общая минута у корректных [a, b) и [c, d)? Границы могут касаться."""
    raise NotImplementedError("Неделя 2. Сравни границы и верни bool.")


def free_minutes(slots: list[tuple[int, int]], limit: int) -> int:
    """Свободные минуты в [0, limit). Не меняй slots.

    Повторы, произвольный порядок и вложения допустимы.
    При limit < 0 или нарушении 0 <= start < end <= limit вызывай ValueError.
    """
    raise NotImplementedError("Неделя 7. Проверь вход и посчитай свободное время.")
