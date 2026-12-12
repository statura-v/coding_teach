package booking

import (
	"slices"
	"testing"
)

func TestOverlap(t *testing.T) {
	for _, tc := range []struct {
		name string
		a, b Slot
		want bool
	}{
		{"touch", Slot{0, 10}, Slot{10, 20}, false},
		{"gap", Slot{0, 10}, Slot{12, 14}, false},
		{"minute", Slot{2, 8}, Slot{7, 11}, true},
		{"inner", Slot{0, 8}, Slot{2, 3}, true},
		{"same", Slot{2, 3}, Slot{2, 3}, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if Overlaps(tc.a, tc.b) != tc.want || Overlaps(tc.b, tc.a) != tc.want {
				t.Errorf("проверь границы и порядок для %v и %v", tc.a, tc.b)
			}
		})
	}
}

func TestFree(t *testing.T) {
	for _, tc := range []struct {
		name        string
		slots       []Slot
		limit, want int
	}{
		{"zero", nil, 0, 0},
		{"empty", nil, 60, 60},
		{"full", []Slot{{0, 60}}, 60, 0},
		{"duplicate", []Slot{{5, 15}, {5, 15}}, 30, 20},
		{"unordered", []Slot{{18, 30}, {0, 10}, {5, 15}}, 30, 3},
		{"nested", []Slot{{0, 20}, {1, 7}, {20, 25}}, 30, 5},
	} {
		t.Run(tc.name, func(t *testing.T) {
			before := slices.Clone(tc.slots)
			got, err := FreeMinutes(tc.slots, tc.limit)
			if err != nil || got != tc.want {
				t.Errorf("свободно %d, ожидали %d, ошибка %v", got, tc.want, err)
			}
			if !slices.Equal(before, tc.slots) {
				t.Error("изменилась входная последовательность")
			}
		})
	}
}

func TestFreeInvalid(t *testing.T) {
	if _, err := FreeMinutes(nil, -1); err == nil {
		t.Error("отрицательный лимит должен приводить к ошибке")
	}
	for _, s := range []Slot{{-1, 3}, {5, 5}, {8, 6}, {2, 11}} {
		if _, err := FreeMinutes([]Slot{s}, 10); err == nil {
			t.Errorf("ожидалась ошибка для %v", s)
		}
	}
}

func FuzzOverlap(f *testing.F) {
	f.Add(1, 4, 3, 8)
	f.Add(2, 5, 6, 9)
	f.Fuzz(func(t *testing.T, a, b, c, d int) {
		if a < 0 || c < 0 || a >= b || c >= d {
			t.Skip()
		}
		x, y := Slot{a, b}, Slot{c, d}
		if Overlaps(x, y) != Overlaps(y, x) {
			t.Error("порядок интервалов изменил итог")
		}
	})
}

func BenchmarkFree(b *testing.B) {
	slots := []Slot{{18, 30}, {0, 10}, {5, 15}}
	b.ResetTimer()
	for i := 0; i < b.N; i++ {
		got, err := FreeMinutes(slots, 30)
		if err != nil || got != 3 {
			b.Fatal("сначала добейся корректного результата")
		}
	}
}
