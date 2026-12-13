// Главы и рейтинг. Следующая глава открывается, только если предыдущую
// проверку игрок прошёл хотя бы на 80%. Процент считает сервер по журналу
// answers, поэтому открыть главу из браузера в обход проверки нельзя.
package main

import (
	"context"
	"math"
	"net/http"
	"slices"
)

// chapterOrder - главы по порядку. Такие же id в web/game/js/ch2.js.
var chapterOrder = []string{"saka", "khanate"}

const unlockPct = 80 // сколько процентов нужно в проверке, чтобы открыть следующую главу

// bestResult - лучший процент в одной попытке проверки главы.
// Как в игре: верно с первого раза - 1 балл, со второго - половина, иначе 0.
func bestResult(ctx context.Context, player, epoch string) (int, error) {
	inEpoch := map[string]bool{}
	for _, q := range epochQuestions(epoch) {
		inEpoch[q.ID] = true
	}
	if len(inEpoch) == 0 {
		return 0, nil
	}
	rows, err := db.Query(ctx,
		`SELECT run, question, correct FROM answers
		 WHERE player = $1 AND game = 'quiz' AND run <> '' ORDER BY id`, player)
	if err != nil {
		return 0, err
	}
	defer rows.Close()

	type try struct{ first, any bool }
	runs := map[string]map[string]*try{} // попытка → вопрос → как ответил
	for rows.Next() {
		var run, question string
		var correct bool
		if err := rows.Scan(&run, &question, &correct); err != nil {
			return 0, err
		}
		if !inEpoch[question] {
			continue
		}
		if runs[run] == nil {
			runs[run] = map[string]*try{}
		}
		t := runs[run][question]
		if t == nil { // самый первый ответ на этот вопрос в этой попытке
			t = &try{first: correct}
			runs[run][question] = t
		}
		t.any = t.any || correct
	}
	best := 0
	for _, answers := range runs {
		sum := 0.0
		for _, t := range answers {
			if t.first {
				sum++
			} else if t.any {
				sum += .5
			}
		}
		best = max(best, int(math.Round(sum/float64(len(inEpoch))*100)))
	}
	return best, rows.Err()
}

// chapterOpen - можно ли игроку играть в эту главу.
func chapterOpen(ctx context.Context, player, epoch string) (bool, error) {
	i := slices.Index(chapterOrder, epoch)
	if i <= 0 {
		return true, nil // первая глава открыта всегда; незнакомую эпоху проверит knownEpoch
	}
	pct, err := bestResult(ctx, player, chapterOrder[i-1])
	return pct >= unlockPct, err
}

// GET /api/chapters?player=Айдана - лучший процент и открыта ли каждая глава
func getChapters(w http.ResponseWriter, r *http.Request) {
	player := cleanName(r.FormValue("player"))
	type Chapter struct {
		ID   string `json:"id"`
		Best int    `json:"best"` // лучший процент в проверке
		Open bool   `json:"open"`
	}
	list := []Chapter{}
	for i, id := range chapterOrder {
		best, err := bestResult(r.Context(), player, id)
		if err != nil {
			fail(w, err)
			return
		}
		open := i == 0 || list[i-1].Best >= unlockPct
		list = append(list, Chapter{ID: id, Best: best, Open: open})
	}
	writeJSON(w, http.StatusOK, map[string]any{"need": unlockPct, "chapters": list})
}

// GET /api/rating - все участники: место, очки, ответы и пройденные главы
func getRating(w http.ResponseWriter, r *http.Request) {
	rows, err := db.Query(r.Context(),
		`SELECT p.name, p.points, p.answers,
		        COALESCE(array_agg(g.epoch) FILTER (WHERE g.stage = 'done'), '{}')
		 FROM players p LEFT JOIN progress g ON g.player = p.name
		 GROUP BY p.name, p.points, p.answers
		 ORDER BY p.points DESC, p.name
		 LIMIT 500`)
	if err != nil {
		fail(w, err)
		return
	}
	defer rows.Close()

	type Row struct {
		Place   int      `json:"place"`
		Name    string   `json:"name"`
		Points  int      `json:"points"`
		Answers int      `json:"answers"`
		Done    []string `json:"done"` // id пройденных глав
	}
	list := []Row{}
	for rows.Next() {
		var p Row
		if err := rows.Scan(&p.Name, &p.Points, &p.Answers, &p.Done); err != nil {
			fail(w, err)
			return
		}
		p.Place = len(list) + 1
		if len(list) > 0 && list[len(list)-1].Points == p.Points {
			p.Place = list[len(list)-1].Place // одинаковые очки - одно место
		}
		list = append(list, p)
	}
	writeJSON(w, http.StatusOK, list)
}
