// Адреса сервера для игры TARIKH. Команды базы лежат в game_db.go, вопросы в quiz.go.
package main

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"regexp"
	"slices"
)

// stages - этапы главы по порядку. Такие же названия в web/game/js/state.js.
var stages = []string{"lab", "era", "back", "exam", "done"}

// itemName - как выглядит название находки: p_issyk или elder.tomyris.
var itemName = regexp.MustCompile(`^[a-z_]{1,24}(\.[a-z_]{1,24})?$`)

func gameRoutes() {
	http.HandleFunc("GET /api/progress", getProgress)
	http.HandleFunc("POST /api/progress", postProgress)
	http.HandleFunc("POST /api/progress/reset", postReset)
	http.HandleFunc("GET /api/quiz/questions", getQuiz)
	http.HandleFunc("POST /api/quiz/answer", postQuizAnswer)
	http.HandleFunc("POST /api/rooms", postRoom)
	http.HandleFunc("POST /api/rooms/join", postRoomJoin)
	http.HandleFunc("GET /api/rooms", getRoom)
	http.HandleFunc("POST /api/rooms/here", postHere) // live.go
	http.HandleFunc("GET /api/chapters", getChapters) // chapters.go
	http.HandleFunc("GET /api/rating", getRating)     // chapters.go
}

// opened отвечает 403, если глава игроку ещё закрыта (см. chapters.go).
func opened(w http.ResponseWriter, r *http.Request, player, epoch string) bool {
	open, err := chapterOpen(r.Context(), player, epoch)
	if err != nil {
		fail(w, err)
		return false
	}
	if !open {
		http.Error(w, "глава закрыта: пройди проверку предыдущей главы хотя бы на 80%", http.StatusForbidden)
	}
	return open
}

// request - все поля, которые может прислать игра.
type request struct {
	Player   string          `json:"player"`
	Epoch    string          `json:"epoch"`
	Stage    string          `json:"stage"`
	Findings []Finding       `json:"findings"`
	Room     string          `json:"room"`
	Question string          `json:"question"`
	Answer   string          `json:"answer"`
	Run      string          `json:"run"` // номер попытки пройти всю проверку
	Map      string          `json:"map"` // где стоит игрок, см. live.go
	X        int             `json:"x"`
	Y        int             `json:"y"`
	Npcs     json.RawMessage `json:"npcs"`
	Ride     bool            `json:"ride"`
	Round    int             `json:"round"` // какая по счёту игра в комнате
}

// readRequest разбирает JSON и проверяет имя. Если что-то не так, сам отвечает 400.
func readRequest(w http.ResponseWriter, r *http.Request) (request, bool) {
	var in request
	err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<15)).Decode(&in)
	in.Player = cleanName(in.Player)
	if err != nil || in.Player == "" {
		http.Error(w, "нужен JSON с полем player", http.StatusBadRequest)
		return in, false
	}
	return in, true
}

// fail отвечает ошибкой: 404 и 403 для комнат, 500 для всего остального.
func fail(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, errNoRoom):
		http.Error(w, err.Error(), http.StatusNotFound)
	case errors.Is(err, errNotInRoom):
		http.Error(w, err.Error(), http.StatusForbidden)
	default:
		log.Println("ошибка базы:", err)
		http.Error(w, "ошибка сервера", http.StatusInternalServerError)
	}
}

func knownEpoch(w http.ResponseWriter, epoch string) bool {
	if len(epochQuestions(epoch)) == 0 {
		http.Error(w, "такой эпохи пока нет", http.StatusBadRequest)
		return false
	}
	return true
}

// GET /api/progress?player=Айдана&epoch=saka - продолжить с того же места
func getProgress(w http.ResponseWriter, r *http.Request) {
	p, err := loadProgress(r.Context(), cleanName(r.FormValue("player")), r.FormValue("epoch"))
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

// POST /api/progress {player, epoch, stage, findings} - сохранить этап и архив.
// С полями room и round сохраняет общий ход игры комнаты.
func postProgress(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok || !knownEpoch(w, in.Epoch) || !opened(w, r, in.Player, in.Epoch) {
		return
	}
	badFinding := func(f Finding) bool {
		return !slices.Contains([]string{"seen", "met", "find"}, f.Kind) || !itemName.MatchString(f.Item)
	}
	if !slices.Contains(stages, in.Stage) || len(in.Findings) > 200 || slices.ContainsFunc(in.Findings, badFinding) {
		http.Error(w, "неверный stage или findings", http.StatusBadRequest)
		return
	}
	if in.Room != "" {
		if in.Stage == "done" { // проверку знаний каждый сдаёт сам, за всю комнату её не закрыть
			in.Stage = "exam"
		}
		changed, err := saveRoomProgress(r.Context(), in.Room, in.Player, in.Round, in.Stage, in.Findings)
		if err != nil {
			fail(w, err)
			return
		}
		if changed {
			roomChanged(in.Room)
		}
		writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
		return
	}
	if err := saveProgress(r.Context(), in.Player, in.Epoch, in.Stage, in.Findings); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// POST /api/progress/reset {player, epoch} - новая игра. Очки остаются.
// С полем room начинает заново вся комната.
func postReset(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok {
		return
	}
	if in.Room != "" {
		if err := restartRoom(r.Context(), in.Room, in.Player); err != nil {
			fail(w, err)
			return
		}
		roomChanged(in.Room)
		room, err := loadRoom(r.Context(), in.Room)
		if err != nil {
			fail(w, err)
			return
		}
		writeJSON(w, http.StatusOK, room)
		return
	}
	if err := resetProgress(r.Context(), in.Player, in.Epoch); err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// GET /api/quiz/questions?epoch=saka - вопросы без верных ответов
func getQuiz(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, epochQuestions(r.FormValue("epoch")))
}

// POST /api/quiz/answer {player, room, run, question, answer}
// answer - номера вариантов через запятую или написанный текст.
// room не нужен, если играешь один.
func postQuizAnswer(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok {
		return
	}
	q := findQuestion(in.Question)
	if q == nil || in.Answer == "" || len(in.Answer) > 200 || len(in.Run) > 40 {
		http.Error(w, "нужны question и answer", http.StatusBadRequest)
		return
	}
	if !opened(w, r, in.Player, q.Epoch) {
		return
	}
	correct := q.check(in.Answer)
	saved, err := recordAnswer(r.Context(), Answer{
		Player: in.Player, Room: in.Room, Game: "quiz", Run: in.Run, Question: q.ID,
		Correct: correct, Points: 10, Retry: true,
	})
	if err != nil {
		fail(w, err)
		return
	}
	if in.Room != "" && correct {
		roomChanged(in.Room)
	}
	out := map[string]any{
		"correct": correct,
		"points":  saved.Points,
		"total":   saved.Total,
		"already": saved.Already,
		"over":    correct || saved.Mistakes >= 2, // вторая ошибка закрывает вопрос
		"mem":     q.Mem,
	}
	if out["over"] == true { // только теперь можно показать верный ответ
		out["answer"], out["show"], out["ex"] = q.answer, q.Show, q.Ex
	}
	writeJSON(w, http.StatusOK, out)
}

// POST /api/rooms {player, epoch} - создать комнату, в ответ придёт код
func postRoom(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok || !knownEpoch(w, in.Epoch) || !opened(w, r, in.Player, in.Epoch) {
		return
	}
	code, err := createRoom(r.Context(), in.Player, in.Epoch)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"code": code})
}

// POST /api/rooms/join {player, room} - войти по коду
func postRoomJoin(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok {
		return
	}
	if err := joinRoom(r.Context(), in.Player, in.Room); err != nil {
		fail(w, err)
		return
	}
	roomChanged(in.Room)
	writeJSON(w, http.StatusOK, map[string]string{"code": in.Room})
}

// GET /api/rooms?code=4821 - кто в комнате, где он сейчас и общий счёт
func getRoom(w http.ResponseWriter, r *http.Request) {
	room, err := loadRoom(r.Context(), r.FormValue("code"))
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, http.StatusOK, room)
}
