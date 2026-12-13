// Игра 3: «Лента времени». Пять событий вперемешку, игрок выстраивает их по порядку.
package main

import (
	"encoding/json"
	"math/rand"
	"net/http"
	"sort"
	"strings"
)

const timelineSize = 5

// pickTimeline берёт события, между любыми двумя из которых не меньше minGap лет:
// так порядок можно вывести из знаний, а не угадать.
func pickTimeline() []Event {
	for minGap := 15; ; minGap -= 5 {
		var picked []Event
		for try := 0; try < 2000 && len(picked) < timelineSize; try++ {
			e := dated[rand.Intn(len(dated))]
			ok := true
			for _, p := range picked {
				if abs(p.Year-e.Year) < minGap || p.ID == e.ID {
					ok = false
					break
				}
			}
			if ok {
				picked = append(picked, e)
			}
		}
		if len(picked) == timelineSize || minGap <= 1 {
			return picked
		}
	}
}

// timelineKey — какой набор событий выдан. Порядок не важен, поэтому id сортируем.
func timelineKey(ids []string) string {
	sorted := append([]string(nil), ids...)
	sort.Strings(sorted)
	return strings.Join(sorted, ",")
}

// GET /api/timeline/question?player=Имя — пять событий без дат
func timelineQuestion(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "вопрос берут методом GET", http.StatusMethodNotAllowed) // 405
		return
	}
	player := cleanName(r.URL.Query().Get("player"))
	if player == "" {
		http.Error(w, "нужен player", http.StatusBadRequest) // 400
		return
	}
	picked := pickTimeline()
	cards := []Card{}
	ids := []string{}
	for _, e := range picked {
		cards = append(cards, Card{ID: e.ID, Title: e.Title})
		ids = append(ids, e.ID)
	}
	state := startQuestion(r.Context(), player, "timeline", timelineKey(ids))
	writeJSON(w, http.StatusOK, map[string]any{"cards": cards, "run": state})
}

// POST /api/timeline/answer — порядок, который выстроил игрок, от раннего к позднему
func timelineAnswer(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "ответ отправляют методом POST", http.StatusMethodNotAllowed) // 405
		return
	}
	var in struct {
		Player  string   `json:"player"`
		IDs     []string `json:"ids"`
		Timeout bool     `json:"timeout"`
	}
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		http.Error(w, "в теле запроса должен быть JSON", http.StatusBadRequest) // 400
		return
	}
	in.Player = cleanName(in.Player)
	events := []Event{}
	for _, id := range in.IDs {
		if e, ok := byID[id]; ok {
			events = append(events, e)
		}
	}
	if in.Player == "" || len(in.IDs) != timelineSize || len(events) != timelineSize {
		http.Error(w, "нужны player и ids: пять id событий по порядку", http.StatusBadRequest) // 400
		return
	}

	right := append([]Event(nil), events...)
	sort.Slice(right, func(i, j int) bool { return right[i].Year < right[j].Year })
	inPlace := 0
	places := []bool{}
	for i := range events {
		ok := events[i].ID == right[i].ID
		places = append(places, ok)
		if ok {
			inPlace++
		}
	}
	base := inPlace * 10
	if inPlace == timelineSize {
		base += 20 // за идеальную ленту
	}

	// Засчитано, если на своих местах хотя бы три события из пяти.
	res, total, ok := finishAndSave(w, r, in.Player, "timeline", timelineKey(in.IDs), inPlace >= 3, base, in.Timeout)
	if !ok {
		return
	}
	order := []Fact{}
	for _, e := range right {
		order = append(order, factOf(e))
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"run":      res,
		"points":   res.Points,
		"total":    total,
		"in_place": inPlace,
		"places":   places, // верно ли стоит каждое событие в ответе игрока
		"order":    order,  // правильный порядок с датами
		"fact":     pickFact(right...),
	})
}
