// Package catalog задаёт интерфейс учебного HTTP-каталога.
package catalog

import "net/http"

// NewHandler возвращает новый независимый каталог для каждого теста.
// Сначала реализуй чтение, затем создание и обработку ошибочного ввода.
func NewHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		http.Error(w, "Маршрут пока не реализован", http.StatusNotImplemented)
	})
}
