// Package booking хранит правила расписания мастерской.
package booking

import "errors"

// Slot задаёт полуоткрытый интервал в целых минутах.
type Slot struct {
	Start, End int
}

// Overlaps сообщает, есть ли общая минута у двух корректных интервалов.
func Overlaps(a, b Slot) bool {
	// Неделя 50. Замени заглушку, сохрани сигнатуру.
	return false
}

// FreeMinutes возвращает свободные минуты в [0, limit), не меняя slots.
// Повторы, произвольный порядок и вложения допустимы.
// Верни ошибку при limit < 0 или нарушении 0 <= Start < End <= limit.
func FreeMinutes(slots []Slot, limit int) (int, error) {
	return 0, errors.New("неделя 54: реализуй расчёт свободного времени")
}
