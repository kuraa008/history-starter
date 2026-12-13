// Вопросы проверки знаний. Они лежат в quiz.json, а проверяет их сервер.
// Игрок получает вопрос без верного ответа: в браузере его не подсмотреть.
package main

import (
	"encoding/json"
	"hash/fnv"
	"log"
	"math/rand"
	"os"
	"slices"
	"strconv"
	"strings"
)

// Pair - текст на двух языках: [русский, казахский].
type Pair [2]string

// Left - левая карточка в задании «соедини».
type Left struct {
	Photo string `json:"photo,omitempty"`
	T     Pair   `json:"t"`
}

// Memory - что показать при ошибке: снимок или собеседник, которых игрок уже видел.
type Memory struct {
	Photo string `json:"photo,omitempty"`
	NPC   string `json:"npc,omitempty"`
	T     Pair   `json:"t"`
}

// PublicQuestion - то, что видит игрок до ответа.
type PublicQuestion struct {
	ID    string `json:"id"`
	Epoch string `json:"epoch"`
	Type  string `json:"type"` // choice, multi, text, order, match
	Num   bool   `json:"num,omitempty"`
	Need  int    `json:"need,omitempty"` // сколько вариантов выбрать
	Q     Pair   `json:"q"`
	Left  []Left `json:"left,omitempty"`
	O     []Pair `json:"o,omitempty"` // варианты, уже перемешанные
}

// Question - вопрос целиком. Всё, что ниже PublicQuestion, остаётся на сервере.
type Question struct {
	PublicQuestion
	Right  []int    `json:"right"`  // номера верных вариантов
	Accept []string `json:"accept"` // какие написанные ответы считать верными
	Events []string `json:"events"` // события из набора данных: год сверяем по ним
	Show   Pair     `json:"show"`
	Mem    []Memory `json:"mem"`
	Ex     Pair     `json:"ex"`
	answer string   // верный ответ строкой, например "2" или "3,0,1"
}

var quiz []Question

// loadQuiz читает вопросы, перемешивает варианты и запоминает верные ответы.
func loadQuiz() {
	raw, err := os.ReadFile("quiz.json")
	if err != nil {
		log.Fatal("не нашёл quiz.json: ", err)
	}
	if err := json.Unmarshal(raw, &quiz); err != nil {
		log.Fatal("не смог прочитать quiz.json: ", err)
	}
	for i := range quiz {
		prepare(&quiz[i])
	}
}

func prepare(q *Question) {
	for _, id := range q.Events {
		if _, ok := byID[id]; !ok {
			log.Fatal("quiz.json: в наборе данных нет события ", id)
		}
	}
	switch q.Type {
	case "text":
		if q.Num && len(q.Events) == 1 { // верный год берём из набора данных
			year := strconv.Itoa(abs(byID[q.Events[0]].Year)) // -530 в наборе это 530 до н. э.
			if !slices.Contains(q.Accept, year) {
				log.Fatal("quiz.json: год не совпадает с набором данных, вопрос ", q.ID)
			}
		}
		return
	case "choice":
		if len(q.Events) == 1 { // место тоже сверяем с набором данных
			if place := byID[q.Events[0]].Place; !strings.Contains(place, q.O[q.Right[0]][0]) {
				log.Fatal("quiz.json: место не совпадает с набором данных, вопрос ", q.ID)
			}
		}
	case "order": // порядок в файле обязан совпадать с годами из набора данных
		byYear := func(a, b string) int { return byID[a].Year - byID[b].Year }
		if len(q.Events) != len(q.O) || !slices.IsSortedFunc(q.Events, byYear) {
			log.Fatal("quiz.json: порядок не совпадает с набором данных, вопрос ", q.ID)
		}
	}

	// В файле варианты стоят по порядку, поэтому перемешиваем. Случайность зависит
	// только от id вопроса: после перезапуска сервера порядок останется прежним.
	seed := fnv.New64a()
	seed.Write([]byte(q.ID))
	rnd := rand.New(rand.NewSource(int64(seed.Sum64())))
	order := rnd.Perm(len(q.O)) // order[новое место] = старое место
	for slices.IsSorted(order) {
		order = rnd.Perm(len(q.O))
	}
	mixed := make([]Pair, len(q.O))
	place := make([]int, len(q.O)) // place[старое место] = новое место
	for to, from := range order {
		mixed[to], place[from] = q.O[from], to
	}
	q.O = mixed

	right := place // order и match: верный ответ - все варианты в исходном порядке
	if q.Type == "choice" || q.Type == "multi" {
		right = nil
		for _, n := range q.Right {
			right = append(right, place[n])
		}
		slices.Sort(right)
		q.Need = len(right)
	}
	parts := []string{}
	for _, n := range right {
		parts = append(parts, strconv.Itoa(n))
	}
	q.answer = strings.Join(parts, ",")
}

// check сравнивает ответ игрока с верным.
func (q *Question) check(answer string) bool {
	if q.Type == "text" {
		return slices.Contains(q.Accept, normalize(answer))
	}
	return answer == q.answer
}

// normalize убирает пробелы и знаки: «Кир II» и «кир ii» это один ответ.
func normalize(s string) string {
	return strings.Map(func(r rune) rune {
		if r == 'ё' {
			return 'е'
		}
		if r >= 'a' && r <= 'z' || r >= 'а' && r <= 'я' || r >= '0' && r <= '9' || strings.ContainsRune("әғқңөұүһі", r) {
			return r
		}
		return -1
	}, strings.ToLower(s))
}

func findQuestion(id string) *Question {
	i := slices.IndexFunc(quiz, func(q Question) bool { return q.ID == id })
	if i < 0 {
		return nil
	}
	return &quiz[i]
}

func epochQuestions(epoch string) []PublicQuestion {
	list := []PublicQuestion{}
	for _, q := range quiz {
		if q.Epoch == epoch {
			list = append(list, q.PublicQuestion)
		}
	}
	return list
}
