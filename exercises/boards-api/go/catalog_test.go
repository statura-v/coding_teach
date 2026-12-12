package catalog

import (
	"encoding/json"
	"mime"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
)

const initial = `[{"id":1,"name":"Орион"},{"id":2,"name":"Атлас"}]`
const third = `{"id":3,"name":"Маяк"}`

func check(t *testing.T, h http.Handler, method, url, body string, status int, expected string) {
	t.Helper()
	r := httptest.NewRequest(method, url, strings.NewReader(body))
	if method == http.MethodPost {
		r.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != status {
		t.Fatalf("%s %s: ждали %d, получили %d. Ответ: %s", method, url, status, w.Code, w.Body.String())
	}
	if expected == "" {
		return
	}
	response := w.Result()
	defer response.Body.Close()
	media, _, err := mime.ParseMediaType(response.Header.Get("Content-Type"))
	if err != nil || media != "application/json" {
		t.Fatalf("%s %s: установи Content-Type application/json до записи статуса или данных", method, url)
	}
	decode := func(data string) any {
		t.Helper()
		if !json.Valid([]byte(data)) {
			t.Fatalf("%s %s: в успешном ответе нужен один документ JSON", method, url)
		}
		decoder := json.NewDecoder(strings.NewReader(data))
		decoder.UseNumber()
		var parsed any
		if err := decoder.Decode(&parsed); err != nil {
			t.Fatal(err)
		}
		return parsed
	}
	got, want := decode(w.Body.String()), decode(expected)
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("%s %s: проверь поля, типы и порядок записей.\nОжидалось %s\nПолучено %s", method, url, expected, w.Body.String())
	}
}

func TestRead(t *testing.T) {
	h := NewHandler()
	check(t, h, "GET", "/boards", "", 200, initial)
	check(t, h, "GET", "/boards/1", "", 200, `{"id":1,"name":"Орион"}`)
	check(t, h, "GET", "/boards/999", "", 404, "")
}

func TestCreate(t *testing.T) {
	h := NewHandler()
	check(t, h, "POST", "/boards", `{"name":"  Маяк  "}`, 201, third)
	check(t, h, "GET", "/boards/3", "", 200, third)
	check(t, h, "GET", "/boards", "", 200, `[{"id":1,"name":"Орион"},{"id":2,"name":"Атлас"},{"id":3,"name":"Маяк"}]`)
	check(t, h, "GET", "/boards/4", "", 404, "")
	check(t, h, "POST", "/boards", `{"name":"Маяк"}`, 409, "")
	check(t, h, "POST", "/boards", `{"name":" маяк "}`, 201, `{"id":4,"name":"маяк"}`)
	check(t, h, "GET", "/boards/3", "", 200, third)
	check(t, h, "GET", "/boards/4", "", 200, `{"id":4,"name":"маяк"}`)
}

func TestIndependent(t *testing.T) {
	h := NewHandler()
	check(t, h, "POST", "/boards", `{"name":"Маяк"}`, 201, third)
	check(t, NewHandler(), "GET", "/boards", "", 200, initial)
	check(t, h, "GET", "/boards/3", "", 200, third)
}

func TestInvalid(t *testing.T) {
	for _, tc := range []struct {
		name, body string
		status     int
	}{
		{"empty", `{"name":""}`, 422}, {"spaces", `{"name":"  "}`, 422},
		{"missing", `{}`, 422}, {"number", `{"name":7}`, 422},
		{"null", `{"name":null}`, 422}, {"extra", `{"name":"Новая","id":9}`, 422},
		{"case", `{"NAME":"Бета"}`, 422}, {"twoNames", `{"name":"Бета","Name":"Гамма"}`, 422},
		{"invalid", `{"name":`, 422}, {"two", `{"name":"X"}{"name":"Y"}`, 422},
		{"conflict", `{"name":" Атлас "}`, 409},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h := NewHandler()
			check(t, h, "POST", "/boards", tc.body, tc.status, "")
			check(t, h, "GET", "/boards", "", 200, initial)
			check(t, h, "POST", "/boards", `{"name":"Маяк"}`, 201, third)
		})
	}
}
