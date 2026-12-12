"""Запуск из этой папки через python -m unittest -v или python -m pytest -q."""

import unittest

from booking import free_minutes, overlaps


class TestBooking(unittest.TestCase):
    def test_overlap(self) -> None:
        for a, b, c, d, expected in [
            (0, 10, 10, 20, False),
            (0, 10, 12, 14, False),
            (2, 8, 7, 11, True),
            (0, 8, 2, 3, True),
            (2, 3, 2, 3, True),
        ]:
            for args in [(a, b, c, d), (c, d, a, b)]:
                with self.subTest(intervals=args):
                    self.assertIs(overlaps(*args), expected, "Проверь порядок и касание границ")

    def test_free(self) -> None:
        cases: list[tuple[list[tuple[int, int]], int, int]] = [
            ([], 0, 0),
            ([], 60, 60),
            ([(0, 60)], 60, 0),
            ([(5, 15), (5, 15)], 30, 20),
            ([(18, 30), (0, 10), (5, 15)], 30, 3),
            ([(0, 20), (1, 7), (20, 25)], 30, 5),
        ]
        for data, limit, expected in cases:
            with self.subTest(data=data, limit=limit):
                before = data.copy()
                result = free_minutes(data, limit)
                self.assertIs(type(result), int)
                self.assertEqual(result, expected, "Проверь повторное вычитание минут")
                self.assertEqual(data, before, "Исходный список должен сохраниться")

    def test_invalid_free(self) -> None:
        cases: list[tuple[list[tuple[int, int]], int]] = [
            ([], -1),
            ([(-1, 3)], 10),
            ([(5, 5)], 10),
            ([(8, 6)], 10),
            ([(2, 11)], 10),
        ]
        for slots, limit in cases:
            with self.subTest(data=slots, limit=limit), self.assertRaises(ValueError):
                free_minutes(slots, limit)


if __name__ == "__main__":
    unittest.main()
