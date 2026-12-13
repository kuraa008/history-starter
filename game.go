// Азарт поверх стартера: забег на три жизни, серия с множителем,
// таймер с бонусом за скорость и рекорды забегов.
//
// Всё считает сервер, а не браузер: время ответа он засекает сам
// с момента выдачи вопроса, серию и жизни хранит в памяти. Поэтому
// подделать бонус за скорость или серию из вкладки Network нельзя.
package main

import (
	"context"
	"errors"
	"math"
	"net/http"
	"sync"
	"time"
)

const (
	startLives = 3
	grace      = 2 * time.Second // запас на задержку сети, чтобы ответ в последнюю секунду засчитался
)

// Сколько секунд даётся на вопрос и сколько очков максимум за скорость.
var limits = map[string]struct {
	time  time.Duration
	bonus int
}{
	"order":    {15 * time.Second, 10},
	"map":      {25 * time.Second, 20},
	"timeline": {60 * time.Second, 30},
}

// run — текущий забег игрока в одной игре.
type run struct {
	lives, streak, score int
	question             string    // какой вопрос ждёт ответа; пусто — ответ уже дан
	askedAt              time.Time // когда вопрос выдан
}

var (
	runsMu sync.Mutex
	runs   = map[string]*run{} // ключ: игрок|игра
)

var errStale = errors.New("этот вопрос уже не ждёт ответа: возьми новый")

// RunState — что игрок видит над вопросом: жизни, серия, очки забега.
type RunState struct {
	Lives  int `json:"lives"`
	Streak int `json:"streak"`
	Score  int `json:"score"`
	Limit  int `json:"limit"` // секунд на ответ
	Best   int `json:"best"`  // рекорд игрока в этой игре
}

// Result — разбор ответа: из чего сложились очки и что стало с забегом.
type Result struct {
	Hit     bool    `json:"hit"`     // ответ засчитан: серия растёт, жизнь цела
	Timeout bool    `json:"timeout"` // время вышло
	Base    int     `json:"base"`    // очки за сам ответ
	Bonus   int     `json:"bonus"`   // за скорость
	Mult    int     `json:"mult"`    // множитель серии
	Points  int     `json:"points"`  // итог: (base + bonus) × mult
	Seconds float64 `json:"seconds"` // за сколько ответил
	Lives   int     `json:"lives"`
	Streak  int     `json:"streak"`
	Score   int     `json:"score"`  // очки текущего забега
	Over    bool    `json:"over"`   // жизни кончились, забег окончен
	Best    int     `json:"best"`   // рекорд; заполняется, когда забег окончен
	Repeat  bool    `json:"repeat"` // вопрос уже попадался: очки не начислены
}

// multiplier: 3 верных подряд — ×2, 5 подряд — ×3.
func multiplier(streak int) int {
	switch {
	case streak >= 5:
		return 3
	case streak >= 3:
		return 2
	}
	return 1
}

// startQuestion запоминает, какой вопрос выдан игроку и когда.
// Если забега нет или жизни кончились, начинается новый забег.
func startQuestion(ctx context.Context, player, game, question string) RunState {
	runsMu.Lock()
	key := player + "|" + game
	r := runs[key]
	if r == nil || r.lives <= 0 {
		r = &run{lives: startLives}
		runs[key] = r
	}
	r.question = question
	r.askedAt = time.Now()
	state := RunState{Lives: r.lives, Streak: r.streak, Score: r.score, Limit: int(limits[game].time.Seconds())}
	runsMu.Unlock()

	state.Best = bestRun(ctx, player, game)
	return state
}

// finishQuestion принимает ответ на выданный вопрос и считает очки.
// base — очки за сам ответ, hit — засчитан ли он для серии и жизней.
func finishQuestion(player, game, question string, hit bool, base int, clientTimeout bool) (Result, error) {
	runsMu.Lock()
	defer runsMu.Unlock()
	r := runs[player+"|"+game]
	if r == nil || r.question == "" || r.question != question {
		return Result{}, errStale
	}
	r.question = "" // на один вопрос — один ответ

	limit := limits[game]
	elapsed := time.Since(r.askedAt)
	res := Result{Seconds: math.Round(elapsed.Seconds()*10) / 10, Mult: 1}
	if clientTimeout || elapsed > limit.time+grace {
		res.Timeout = true
		hit, base = false, 0
	}

	if hit {
		r.streak++
		left := limit.time - elapsed
		if left < 0 {
			left = 0
		}
		res.Bonus = int(float64(limit.bonus) * left.Seconds() / limit.time.Seconds())
		res.Mult = multiplier(r.streak)
	} else {
		r.streak = 0
		r.lives--
	}
	res.Hit = hit
	res.Base = base
	res.Points = (base + res.Bonus) * res.Mult
	r.score += res.Points

	res.Lives, res.Streak, res.Score = r.lives, r.streak, r.score
	res.Over = r.lives <= 0
	return res, nil
}

// bestRun — рекорд игрока в игре; 0, если рекорда ещё нет.
func bestRun(ctx context.Context, player, game string) int {
	var best int
	db.QueryRow(ctx, `SELECT best FROM records WHERE player = $1 AND game = $2`, player, game).Scan(&best)
	return best
}

// saveRecord записывает очки окончившегося забега и возвращает рекорд.
// GREATEST внутри одной команды: рекорд не уменьшится, даже если забеги кончатся одновременно.
func saveRecord(ctx context.Context, player, game string, score int) (int, error) {
	var best int
	err := db.QueryRow(ctx,
		`INSERT INTO records (player, game, best) VALUES ($1, $2, $3)
		 ON CONFLICT (player, game) DO UPDATE SET best = GREATEST(records.best, $3)
		 RETURNING best`, player, game, score).Scan(&best)
	return best, err
}

// finishAndSave — общий хвост всех ответов: посчитать очки, записать их,
// а если забег окончен, записать рекорд. Возвращает разбор и сколько очков всего.
// При ошибке сам отвечает клиенту и возвращает ok = false.
func finishAndSave(w http.ResponseWriter, r *http.Request, player, game, question string, hit bool, base int, timeout bool) (Result, int, bool) {
	res, err := finishQuestion(player, game, question, hit, base, timeout)
	if err != nil {
		http.Error(w, err.Error(), http.StatusConflict) // 409
		return res, 0, false
	}
	saved, err := saveAnswer(r.Context(), player, game, question, res.Hit, res.Points)
	if err != nil {
		serverError(w, err)
		return res, 0, false
	}
	// За вопрос, на который игрок уже отвечал, очки второй раз не даются (см. recordAnswer).
	if saved.Points != res.Points {
		runsMu.Lock()
		if run := runs[player+"|"+game]; run != nil {
			run.score += saved.Points - res.Points
			res.Score = run.score
		}
		runsMu.Unlock()
		res.Points = saved.Points
		res.Repeat = saved.Already
	}
	if res.Over {
		if res.Best, err = saveRecord(r.Context(), player, game, res.Score); err != nil {
			serverError(w, err)
			return res, 0, false
		}
	}
	return res, saved.Total, true
}

// GET /api/records — лучшие забеги по всем играм
func records(w http.ResponseWriter, r *http.Request) {
	rows, err := db.Query(r.Context(),
		`SELECT player, game, best FROM records WHERE best > 0 ORDER BY best DESC, player LIMIT 15`)
	if err != nil {
		serverError(w, err)
		return
	}
	defer rows.Close()

	type Row struct {
		Player string `json:"player"`
		Game   string `json:"game"`
		Best   int    `json:"best"`
	}
	list := []Row{}
	for rows.Next() {
		var row Row
		rows.Scan(&row.Player, &row.Game, &row.Best)
		list = append(list, row)
	}
	writeJSON(w, http.StatusOK, list)
}
