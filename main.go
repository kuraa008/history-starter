// Стартер хакатона: один сервер, две мини-игры по истории и таблица лидеров.
//
// Что где лежит:
//   - вопросы берутся из data/events.json , сервер читает файл при запуске;
//   - игроки и очки лежат в PostgreSQL, поэтому переживают перезапуск сервера;
//   - страницы игр лежат в папке web, сервер отдаёт их как обычные файлы.
package main

import (
	"context"
	"encoding/json"
	"log"
	"math"
	"math/rand"
	"net/http"
	"os"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
)

// адрес базы: пользователь:пароль@компьютер:порт/имя_базы
// Если у тебя другой пароль или пользователь, поменяй строку
// или задай переменную окружения DATABASE_URL.
const defaultDBURL = "postgres://postgres:postgres@localhost:5432/history"

var db *pgxpool.Pool // соединения с базой, общие для всех запросов

// Event — одно событие из набора данных. Справа имена полей в JSON.
type Event struct {
	ID        string  `json:"id"`
	Year      int     `json:"year"` // годы до нашей эры отрицательные: -530
	Start     int     `json:"start"`
	End       int     `json:"end"`
	DateLabel string  `json:"date_label"`
	Title     string  `json:"title"`
	Text      string  `json:"text"`
	Kind      string  `json:"kind"`
	Subject   string  `json:"subject"` // kz — история Казахстана, world — всемирная
	Place     string  `json:"place"`
	Lat       float64 `json:"lat"`
	Lng       float64 `json:"lng"`
	Image     string  `json:"image"`
	Wiki      string  `json:"wiki"`
}

// Fact — карточка «Знаешь ли ты?», которую игрок видит после ответа.
type Fact struct {
	ID    string `json:"id"`
	Title string `json:"title"`
	Date  string `json:"date"`
	Text  string `json:"text"`
	Image string `json:"image"`
	Wiki  string `json:"wiki"`
}

func factOf(e Event) Fact {
	return Fact{ID: e.ID, Title: e.Title, Date: e.DateLabel, Text: e.Text, Image: e.Image, Wiki: e.Wiki}
}

// pickFact выбирает событие для карточки: сначала те, где есть картинка.
func pickFact(events ...Event) Fact {
	withImage := []Event{}
	for _, e := range events {
		if e.Image != "" {
			withImage = append(withImage, e)
		}
	}
	if len(withImage) > 0 {
		events = withImage
	}
	return factOf(events[rand.Intn(len(events))])
}

var byID = map[string]Event{} // все события по id
var dated []Event             // события Казахстана с точным годом: для игры «Что было раньше»
var placed []Event            // битвы, походы, находки с известным местом: для игры «Угадай где»

// loadEvents читает data/events.json и раскладывает события по спискам.
func loadEvents() {
	raw, err := os.ReadFile("data/events.json")
	if err != nil {
		log.Fatal("не нашёл data/events.json. Запускай сервер из папки history-starter. Если папка data пустая, скачай history-data.zip со страницы хакатона и распакуй туда: ", err)
	}
	var all []Event
	if err := json.Unmarshal(raw, &all); err != nil {
		log.Fatal("не смог прочитать data/events.json: ", err)
	}
	for _, e := range all {
		byID[e.ID] = e
		if e.Subject != "kz" {
			continue
		}
		if e.Start == e.End {
			dated = append(dated, e)
		}
		// Законы и указы на карте угадывать скучно: почти все приняты в столице.
		// Ещё часть событий убрана поштучно: список и причины в mapskip.go.
		if e.Place != "" && e.Kind != "Государство" && !notOnMap[e.ID] {
			placed = append(placed, e)
		}
	}
	log.Printf("событий в наборе: %d, с точным годом: %d, с местом: %d", len(all), len(dated), len(placed))
}

// ---------- игра 1: «Что было раньше?» ----------

// Card — то, что видит игрок до ответа. Года здесь нет нарочно:
// всё, что сервер отправил, игрок может прочитать во вкладке Network.
type Card struct {
	ID    string `json:"id"`
	Title string `json:"title"`
}

// GET /api/order/question?player=Имя — два события, между которыми не меньше 20 лет
func orderQuestion(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "вопрос берут методом GET", http.StatusMethodNotAllowed) // 405
		return
	}
	player := cleanName(r.URL.Query().Get("player"))
	if player == "" {
		http.Error(w, "нужен player", http.StatusBadRequest) // 400
		return
	}
	a := dated[rand.Intn(len(dated))]
	b := dated[rand.Intn(len(dated))]
	for abs(a.Year-b.Year) < 20 {
		b = dated[rand.Intn(len(dated))]
	}
	state := startQuestion(r.Context(), player, "order", a.ID+"+"+b.ID)
	writeJSON(w, http.StatusOK, map[string]any{
		"a":   Card{ID: a.ID, Title: a.Title},
		"b":   Card{ID: b.ID, Title: b.Title},
		"run": state,
	})
}

// POST /api/order/answer — игрок выбрал событие, которое считает более ранним
func orderAnswer(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "ответ отправляют методом POST", http.StatusMethodNotAllowed) // 405
		return
	}
	var in struct {
		Player  string `json:"player"`
		A       string `json:"a"`
		B       string `json:"b"`
		Pick    string `json:"pick"`
		Timeout bool   `json:"timeout"` // время вышло, pick пустой
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "в теле запроса должен быть JSON", http.StatusBadRequest) // 400
		return
	}
	in.Player = cleanName(in.Player)
	a, okA := byID[in.A]
	b, okB := byID[in.B]
	if in.Player == "" || !okA || !okB || (in.Pick != in.A && in.Pick != in.B && !in.Timeout) {
		http.Error(w, "нужны player, a, b и pick (id одного из двух событий)", http.StatusBadRequest) // 400
		return
	}

	earlier := a
	if b.Year < a.Year {
		earlier = b
	}
	correct := in.Pick == earlier.ID
	base := 0
	if correct {
		base = 10
	}

	// Пара «А и Б» и пара «Б и А» — это один и тот же вопрос.
	question := min(in.A, in.B) + "+" + max(in.A, in.B)
	res, total, ok := finishAndSave(w, r, in.Player, "order", question, correct, base, in.Timeout)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"correct": res.Hit,
		"earlier": earlier.ID,
		"points":  res.Points,
		"total":   total,
		"run":     res,
		"a":       map[string]string{"title": a.Title, "date": a.DateLabel, "text": a.Text},
		"b":       map[string]string{"title": b.Title, "date": b.DateLabel, "text": b.Text},
		"fact":    pickFact(a, b),
	})
}

// ---------- игра 2: «Угадай где» ----------

// GET /api/map/question?player=Имя — событие без координат: где оно было, игрок покажет на карте
func mapQuestion(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "вопрос берут методом GET", http.StatusMethodNotAllowed) // 405
		return
	}
	player := cleanName(r.URL.Query().Get("player"))
	if player == "" {
		http.Error(w, "нужен player", http.StatusBadRequest) // 400
		return
	}
	e := placed[rand.Intn(len(placed))]
	state := startQuestion(r.Context(), player, "map", e.ID)
	writeJSON(w, http.StatusOK, map[string]any{"id": e.ID, "title": e.Title, "date": e.DateLabel, "run": state})
}

// POST /api/map/answer — игрок поставил точку; чем ближе к месту события, тем больше очков
func mapAnswer(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "ответ отправляют методом POST", http.StatusMethodNotAllowed) // 405
		return
	}
	var in struct {
		Player  string  `json:"player"`
		ID      string  `json:"id"`
		Lat     float64 `json:"lat"`
		Lng     float64 `json:"lng"`
		Timeout bool    `json:"timeout"` // время вышло, точки нет
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "в теле запроса должен быть JSON", http.StatusBadRequest) // 400
		return
	}
	in.Player = cleanName(in.Player)
	e, ok := byID[in.ID]
	if in.Player == "" || !ok {
		http.Error(w, "нужны player, id события, lat и lng", http.StatusBadRequest) // 400
		return
	}

	km := distanceKm(in.Lat, in.Lng, e.Lat, e.Lng)
	base := 100 - int(km/20) // промах на 20 км стоит одно очко
	if base < 0 {
		base = 0
	}

	// Засчитано, если промах меньше 1000 км (50 очков и больше).
	res, total, ok := finishAndSave(w, r, in.Player, "map", e.ID, base >= 50, base, in.Timeout)
	if !ok {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"km":     int(km),
		"run":    res,
		"fact":   factOf(e),
		"points": res.Points,
		"total":  total,
		"lat":    e.Lat,
		"lng":    e.Lng,
		"place":  e.Place,
		"text":   e.Text,
	})
}

// ---------- очки и таблица лидеров ----------

// saveAnswer сохраняет ответ в играх стартера. После ответа сервер показывает
// правильный вариант, поэтому засчитывается только первый ответ на вопрос.
// Сама запись в базу: recordAnswer в game_db.go.
func saveAnswer(ctx context.Context, player, game, question string, correct bool, points int) (Saved, error) {
	return recordAnswer(ctx, Answer{Player: player, Game: game, Question: question, Correct: correct, Points: points})
}

// GET /api/leaderboard — двадцать лучших игроков
func leaderboard(w http.ResponseWriter, r *http.Request) {
	rows, err := db.Query(r.Context(),
		`SELECT name, points, answers FROM players ORDER BY points DESC, name LIMIT 20`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()

	type Row struct {
		Name    string `json:"name"`
		Points  int    `json:"points"`
		Answers int    `json:"answers"`
	}
	list := []Row{}
	for rows.Next() {
		var p Row
		rows.Scan(&p.Name, &p.Points, &p.Answers)
		list = append(list, p)
	}
	writeJSON(w, http.StatusOK, list)
}

// ---------- помощники ----------

func serverError(w http.ResponseWriter, err error) {
	log.Println("ошибка базы:", err)
	http.Error(w, "ошибка сервера", http.StatusInternalServerError) // 500
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

// cleanName убирает пробелы по краям и обрезает слишком длинное имя.
func cleanName(s string) string {
	name := []rune(strings.TrimSpace(s))
	if len(name) > 24 {
		name = name[:24]
	}
	return string(name)
}

func abs(n int) int {
	if n < 0 {
		return -n
	}
	return n
}

// distanceKm считает расстояние между двумя точками на Земле (формула гаверсинусов).
func distanceKm(lat1, lng1, lat2, lng2 float64) float64 {
	const earthRadiusKm = 6371
	rad := func(deg float64) float64 { return deg * math.Pi / 180 }
	dLat := rad(lat2 - lat1)
	dLng := rad(lng2 - lng1)
	h := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(rad(lat1))*math.Cos(rad(lat2))*math.Sin(dLng/2)*math.Sin(dLng/2)
	return 2 * earthRadiusKm * math.Asin(math.Sqrt(h))
}

// createTables создаёт таблицы, если их ещё нет.
func createTables(ctx context.Context) error {
	_, err := db.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS players (
			name    TEXT PRIMARY KEY,
			points  INT NOT NULL DEFAULT 0 CHECK (points >= 0),
			answers INT NOT NULL DEFAULT 0
		);
		CREATE TABLE IF NOT EXISTS answers (
			id         SERIAL PRIMARY KEY,
			player     TEXT NOT NULL,
			game       TEXT NOT NULL,
			question   TEXT NOT NULL,
			correct    BOOLEAN NOT NULL,
			points     INT NOT NULL,
			created_at TIMESTAMPTZ NOT NULL DEFAULT now()
		);
		CREATE TABLE IF NOT EXISTS records (
			player TEXT NOT NULL,
			game   TEXT NOT NULL,
			best   INT NOT NULL,
			PRIMARY KEY (player, game)
		);`)
	if err != nil {
		return err
	}
	return createGameTables(ctx) // таблицы игры TARIKH, см. game_db.go
}

func main() {
	loadEvents()
	loadQuiz()

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = defaultDBURL
	}
	ctx := context.Background()
	var err error
	db, err = pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatal("не получилось открыть базу: ", err)
	}
	if err = db.Ping(ctx); err != nil {
		log.Fatal("база не отвечает. Проверь, что PostgreSQL запущен и база history создана (CREATE DATABASE history;): ", err)
	}
	if err = createTables(ctx); err != nil {
		log.Fatal("не получилось создать таблицы: ", err)
	}

	http.HandleFunc("/api/order/question", orderQuestion)
	http.HandleFunc("/api/order/answer", orderAnswer)
	http.HandleFunc("/api/map/question", mapQuestion)
	http.HandleFunc("/api/map/answer", mapAnswer)
	http.HandleFunc("/api/timeline/question", timelineQuestion)
	http.HandleFunc("/api/timeline/answer", timelineAnswer)
	http.HandleFunc("/api/leaderboard", leaderboard)
	http.HandleFunc("/api/records", records)
	gameRoutes()                                                   // адреса игры TARIKH, см. game_api.go
	http.Handle("/", freshFiles(http.FileServer(http.Dir("web")))) // всё остальное — файлы из папки web

	port := os.Getenv("PORT") // если порт 8080 занят, запусти с другим: PORT=8090
	if port == "" {
		port = "8080"
	}
	log.Println("Сервер слушает http://localhost:" + port)
	log.Fatal(http.ListenAndServe(":"+port, nil))
}

// freshFiles просит браузер каждый раз спрашивать, не обновился ли файл.
// Иначе на телефоне старые файлы игры смешаются с новыми.
func freshFiles(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-cache")
		next.ServeHTTP(w, r)
	})
}
