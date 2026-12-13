// Проверка базы. Запуск: go test -v .
// Тесты работают в отдельной базе history_test, настоящие игроки не страдают.
package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5/pgxpool"
)

func TestMain(m *testing.M) {
	ctx := context.Background()
	must := func(err error) {
		if err != nil {
			panic(err)
		}
	}
	admin, err := pgxpool.New(ctx, defaultDBURL)
	must(err)
	_, err = admin.Exec(ctx, `DROP DATABASE IF EXISTS history_test WITH (FORCE)`)
	must(err)
	_, err = admin.Exec(ctx, `CREATE DATABASE history_test`)
	must(err)
	admin.Close()

	db, err = pgxpool.New(ctx, defaultDBURL+"_test")
	must(err)
	must(createTables(ctx))
	must(createTables(ctx)) // второй запуск сервера не должен ничего сломать
	loadEvents()
	loadQuiz()
	gameRoutes()
	http.HandleFunc("/api/order/answer", orderAnswer)
	os.Exit(m.Run())
}

// call отправляет запрос серверу и возвращает код и ответ.
func call(t *testing.T, method, url, body string) (int, map[string]any) {
	t.Helper()
	w := httptest.NewRecorder()
	http.DefaultServeMux.ServeHTTP(w, httptest.NewRequest(method, url, strings.NewReader(body)))
	var out map[string]any
	json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func score(t *testing.T, player string) (points int) {
	t.Helper()
	if err := db.QueryRow(context.Background(), `SELECT points FROM players WHERE name = $1`, player).Scan(&points); err != nil {
		t.Fatal(err)
	}
	return
}

func expect(t *testing.T, what string, got, want any) {
	t.Helper()
	if got != want {
		t.Errorf("%s: получили %v, ждали %v", what, got, want)
	} else {
		t.Logf("%s: %v", what, got)
	}
}

// right возвращает верный ответ. Его знает только сервер.
func right(id string) string { return findQuestion(id).answer }

func Test100ОдинаковыхОтветов(t *testing.T) {
	var wg sync.WaitGroup
	for range 100 {
		wg.Go(func() {
			code, _ := call(t, "POST", "/api/quiz/answer", `{"player":"Повтор","question":"saka-tomiris","answer":"`+right("saka-tomiris")+`"}`)
			if code != 200 {
				t.Error("код ответа", code)
			}
		})
	}
	wg.Wait()
	expect(t, "очки после 100 одинаковых верных ответов", score(t, "Повтор"), 10)
}

func Test100РазныхОтветов(t *testing.T) {
	var wg sync.WaitGroup
	for i := range 100 {
		wg.Go(func() {
			_, err := recordAnswer(context.Background(), Answer{
				Player: "Быстрый", Game: "quiz", Question: string(rune('А' + i)), Correct: true, Points: 10, Retry: true})
			if err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	expect(t, "очки после 100 разных верных ответов", score(t, "Быстрый"), 1000)
}

func TestОшибкаПотомВерно(t *testing.T) {
	try := func(run, answer string) map[string]any {
		_, a := call(t, "POST", "/api/quiz/answer", `{"player":"Ученик","run":"`+run+`","question":"saka-1969","answer":"`+answer+`"}`)
		return a
	}
	a := try("1", "1970")
	expect(t, "первый ответ верный", a["correct"], false)
	expect(t, "вопрос закрыт", a["over"], false)
	expect(t, "верный ответ пока скрыт", a["answer"] == nil && a["show"] == nil && a["ex"] == nil, true)
	a = try("1", " 1969 год ")
	expect(t, "очки со второй попытки", a["points"], 5.0)
	a = try("1", "1969")
	expect(t, "очки за повтор", a["points"], 0.0)
	try("2", "1")
	a = try("2", "2")
	expect(t, "после второй ошибки вопрос закрыт", a["over"], true)
}

func TestВопросыСобраныВерно(t *testing.T) {
	expect(t, "вопросов", len(quiz), 20)
	expect(t, "вопросов главы «Казахское ханство»", len(epochQuestions("khanate")), 10)
	for _, q := range quiz {
		answer := q.answer
		if q.Type == "text" {
			answer = q.Accept[0]
		}
		if !q.check(answer) || q.check("99") {
			t.Error("вопрос проверяется неверно:", q.ID)
		}
	}
	q := findQuestion("saka-tomiris")
	expect(t, "вариант под верным номером", q.O[int(q.answer[0]-'0')][0], "Томирис")
}

func TestПрогрессИАрхив(t *testing.T) {
	save := func(stage, item string) {
		code, _ := call(t, "POST", "/api/progress", `{"player":"Архив","epoch":"saka","stage":"`+stage+`","findings":[{"kind":"seen","item":"`+item+`"}]}`)
		if code != 200 {
			t.Error("код ответа", code)
		}
	}
	save("era", "elder.tomyris")
	save("era", "elder.tomyris") // та же запись второй раз не добавляется
	save("lab", "elder.where")   // второе устройство отстало: этап назад не идёт
	_, p := call(t, "GET", "/api/progress?player=Архив&epoch=saka", "")
	expect(t, "этап", p["stage"], "era")
	expect(t, "записей в архиве", len(p["findings"].([]any)), 2)
	call(t, "POST", "/api/progress/reset", `{"player":"Архив","epoch":"saka"}`)
	_, p = call(t, "GET", "/api/progress?player=Архив&epoch=saka", "")
	expect(t, "после новой игры", p["stage"], "lab")
}

func TestКомнатаНаДвоих(t *testing.T) {
	_, r := call(t, "POST", "/api/rooms", `{"player":"Первый","epoch":"saka"}`)
	room := r["code"].(string)
	call(t, "POST", "/api/rooms/join", `{"player":"Второй","room":"`+room+`"}`)
	for _, p := range []string{"Первый", "Второй", "Второй"} {
		call(t, "POST", "/api/quiz/answer", `{"player":"`+p+`","room":"`+room+`","question":"saka-tomiris","answer":"`+right("saka-tomiris")+`"}`)
	}
	_, r = call(t, "GET", "/api/rooms?code="+room, "")
	expect(t, "игроков в комнате", len(r["players"].([]any)), 2)
	expect(t, "общий счёт комнаты", r["total"], 20.0)

	// у комнаты свой ход игры: личный прогресс в неё не попадает, а найденное одним видят оба
	call(t, "POST", "/api/progress", `{"player":"Первый","epoch":"saka","stage":"done","findings":[{"kind":"seen","item":"elder.tomyris"}]}`)
	look := func() map[string]any { _, r := call(t, "GET", "/api/rooms?code="+room, ""); return r }
	expect(t, "личный прогресс в комнату не попал", look()["stage"], "lab")
	step := func(player, round, stage, item string) int {
		code, _ := call(t, "POST", "/api/progress", `{"player":"`+player+`","room":"`+room+`","epoch":"saka","round":`+round+`,"stage":"`+stage+`","findings":[{"kind":"find","item":"`+item+`"}]}`)
		return code
	}
	step("Первый", "1", "era", "p_issyk")
	step("Второй", "1", "lab", "p_berel") // отстал: этап комнаты назад не идёт
	expect(t, "этап комнаты", look()["stage"], "era")
	expect(t, "общих находок", len(look()["shared"].([]any)), 2)
	expect(t, "чужой не меняет ход игры", step("Чужой", "1", "back", "p_tamgaly"), 403)

	// начали заново: всё с нуля у обоих, а опоздавшая старая находка не мешает
	call(t, "POST", "/api/progress/reset", `{"player":"Второй","room":"`+room+`","epoch":"saka"}`)
	step("Первый", "1", "back", "p_tamgaly")
	expect(t, "после новой игры этап", look()["stage"], "lab")
	expect(t, "после новой игры находок", len(look()["shared"].([]any)), 0)
	expect(t, "счёт остался", look()["total"], 20.0)

	// игроки видят друг друга, а жителей ведёт один телефон
	here := func(player, npcs string) map[string]any {
		_, r := call(t, "POST", "/api/rooms/here", `{"player":"`+player+`","room":"`+room+`","map":"steppe","x":77,"y":5,"npcs":`+npcs+`}`)
		return r
	}
	expect(t, "первый по алфавиту ведёт", here("Второй", "[[1,2,0]]")["lead"], true)
	second := here("Первый", "[[9,9,0]]")
	expect(t, "второй телефон не ведёт", second["lead"], false)
	expect(t, "жители там же, где у ведущего", fmt.Sprint(second["npcs"]), "[[1 2 0]]")
	expect(t, "видит напарника", second["mates"].([]any)[0].(map[string]any)["name"], "Второй")

	code, _ := call(t, "POST", "/api/quiz/answer", `{"player":"Чужой","room":"`+room+`","question":"saka-tomiris","answer":"`+right("saka-tomiris")+`"}`)
	expect(t, "чужого в комнату не пускаем", code, 403)
	code, _ = call(t, "GET", "/api/rooms?code=0000", "")
	expect(t, "нет такой комнаты", code, 404)
}

func Test100ОтветовИзКомнаты(t *testing.T) {
	_, r := call(t, "POST", "/api/rooms", `{"player":"Толпа","epoch":"saka"}`)
	room := r["code"].(string)
	var wg sync.WaitGroup
	for range 100 {
		wg.Go(func() {
			call(t, "POST", "/api/quiz/answer", `{"player":"Толпа","room":"`+room+`","question":"saka-tomiris","answer":"`+right("saka-tomiris")+`"}`)
		})
	}
	wg.Wait()
	_, r = call(t, "GET", "/api/rooms?code="+room, "")
	expect(t, "счёт комнаты после 100 ответов", r["total"], 10.0)
}

func TestВерныйОтветНеУходитЗаранее(t *testing.T) {
	w := httptest.NewRecorder()
	http.DefaultServeMux.ServeHTTP(w, httptest.NewRequest("GET", "/api/quiz/questions?epoch=saka", nil))
	leak := false
	for _, field := range []string{"right", "accept", "events", "show", "mem", "ex", "answer"} {
		leak = leak || strings.Contains(w.Body.String(), `"`+field+`"`)
	}
	expect(t, "в вопросах есть подсказка", leak, false)
}

func TestСтараяИграТожеБезДвойныхОчков(t *testing.T) {
	// Ответ принимается только на выданный вопрос (см. game.go), поэтому сначала «выдаём» эту пару.
	ask := func() { startQuestion(context.Background(), "Старт", "order", "e-kz-issyk+e-kz-tomiris") }
	// b — более раннее событие; второй раз меняем a и b местами
	ask()
	call(t, "POST", "/api/order/answer", `{"player":"Старт","a":"e-kz-issyk","b":"e-kz-tomiris","pick":"e-kz-tomiris"}`)
	first := score(t, "Старт")
	if first < 10 {
		t.Errorf("за верный ответ начислено %d очков, ждали не меньше 10", first)
	}
	ask()
	call(t, "POST", "/api/order/answer", `{"player":"Старт","a":"e-kz-tomiris","b":"e-kz-issyk","pick":"e-kz-tomiris"}`)
	expect(t, "очки за один вопрос дважды", score(t, "Старт"), first)
}

func TestОтветБезВопросаНеПринимается(t *testing.T) {
	code, _ := call(t, "POST", "/api/order/answer", `{"player":"Хитрец","a":"e-kz-issyk","b":"e-kz-tomiris","pick":"e-kz-tomiris"}`)
	expect(t, "код ответа", code, http.StatusConflict)
}

func TestГлава2ОткрываетсяС80Процентов(t *testing.T) {
	ctx := context.Background()
	player := "Студент"
	open := func() bool {
		ok, err := chapterOpen(ctx, player, "khanate")
		if err != nil {
			t.Fatal(err)
		}
		return ok
	}
	code, _ := call(t, "POST", "/api/progress", `{"player":"Студент","epoch":"khanate","stage":"lab","findings":[]}`)
	expect(t, "глава 2 без проверки главы 1", code, http.StatusForbidden)

	// попытка 1: семь верных, три ошибки по два раза - 70%
	qs := epochQuestions("saka")
	for i, q := range qs {
		answer := right(q.ID)
		if full := findQuestion(q.ID); full.Type == "text" {
			answer = full.Accept[0]
		}
		if i < 3 {
			answer = "0,0,0,0,0"
			call(t, "POST", "/api/quiz/answer", `{"player":"Студент","run":"r1","question":"`+q.ID+`","answer":"`+answer+`"}`)
		}
		call(t, "POST", "/api/quiz/answer", `{"player":"Студент","run":"r1","question":"`+q.ID+`","answer":"`+answer+`"}`)
	}
	best, _ := bestResult(ctx, player, "saka")
	expect(t, "лучший процент после первой попытки", best, 70)
	expect(t, "глава 2 открыта при 70%", open(), false)

	// попытка 2: всё верно - 100%
	for _, q := range qs {
		answer := right(q.ID)
		if full := findQuestion(q.ID); full.Type == "text" {
			answer = full.Accept[0]
		}
		call(t, "POST", "/api/quiz/answer", `{"player":"Студент","run":"r2","question":"`+q.ID+`","answer":"`+answer+`"}`)
	}
	expect(t, "глава 2 открыта при 100%", open(), true)
	code, _ = call(t, "POST", "/api/progress", `{"player":"Студент","epoch":"khanate","stage":"lab","findings":[]}`)
	expect(t, "сохранить прогресс главы 2", code, http.StatusOK)
}

func TestРейтингВсехУчастников(t *testing.T) {
	w := httptest.NewRecorder()
	http.DefaultServeMux.ServeHTTP(w, httptest.NewRequest("GET", "/api/rating", nil))
	var list []map[string]any
	json.Unmarshal(w.Body.Bytes(), &list)
	var players int
	db.QueryRow(context.Background(), `SELECT count(*) FROM players`).Scan(&players)
	expect(t, "в рейтинге все игроки", len(list), players)
}
