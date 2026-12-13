// Что происходит в комнате прямо сейчас: где стоят игроки и жители.
// Это меняется несколько раз в секунду и не нужно после игры,
// поэтому лежит в памяти сервера. Очки и находки лежат в базе.
package main

import (
	"encoding/json"
	"net/http"
	"slices"
	"sync"
	"time"
)

// Spot - место одного игрока.
type Spot struct {
	Name string `json:"name"`
	Map  string `json:"map"`
	X    int    `json:"x"`
	Y    int    `json:"y"`
	Ride bool   `json:"ride"` // верхом
	seen time.Time
}

// liveRoom - комната в памяти.
type liveRoom struct {
	spots map[string]Spot            // игрок -> место
	npcs  map[string]json.RawMessage // карта -> где стоят жители
	rev   int                        // растёт, когда в базе меняется общий ход игры
}

const (
	spotLife = 6 * time.Second         // молчит дольше - значит, вышел
	leadLife = 2500 * time.Millisecond // ведущий молчит дольше - ведёт другой
)

var (
	liveLock sync.Mutex // запросы приходят одновременно, меняем комнаты по очереди
	live     = map[string]*liveRoom{}
)

// liveOf находит комнату в памяти или создаёт её. Вызывать под liveLock.
func liveOf(room string) *liveRoom {
	if live[room] == nil {
		live[room] = &liveRoom{spots: map[string]Spot{}, npcs: map[string]json.RawMessage{}, rev: 1}
	}
	return live[room]
}

// roomChanged сообщает игрокам комнаты, что пора забрать из базы новый ход игры.
func roomChanged(room string) {
	liveLock.Lock()
	defer liveLock.Unlock()
	liveOf(room).rev++
}

// POST /api/rooms/here {player, room, map, x, y, npcs} - «я здесь».
// В ответ: где напарники и где жители. Жителей двигает один телефон, ведущий,
// а остальные повторяют за ним, поэтому у всех жители стоят на одних местах.
func postHere(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok {
		return
	}
	if !slices.Contains([]string{"lab", "hall", "steppe"}, in.Map) || len(in.Npcs) > 2000 {
		http.Error(w, "map: lab, hall или steppe", http.StatusBadRequest)
		return
	}

	liveLock.Lock()
	known := false
	if live[in.Room] != nil {
		_, known = live[in.Room].spots[in.Player]
	}
	liveLock.Unlock()
	if !known { // первый раз сверяемся с базой, дальше помним
		if err := mustBeInRoom(r.Context(), in.Room, in.Player); err != nil {
			fail(w, err)
			return
		}
	}

	now, mates, lead := time.Now(), []Spot{}, true
	liveLock.Lock()
	room := liveOf(in.Room)
	room.spots[in.Player] = Spot{in.Player, in.Map, in.X, in.Y, in.Ride, now}
	for name, s := range room.spots {
		age := now.Sub(s.seen)
		switch {
		case age > spotLife:
			delete(room.spots, name)
		case name != in.Player:
			mates = append(mates, s)
			if s.Map == in.Map && age < leadLife && name < in.Player {
				lead = false // ведущий - первый по алфавиту на этой карте
			}
		}
	}
	if lead && len(in.Npcs) > 0 && string(in.Npcs) != "null" {
		room.npcs[in.Map] = in.Npcs
	}
	out := map[string]any{"mates": mates, "lead": lead, "rev": room.rev}
	if !lead {
		out["npcs"] = room.npcs[in.Map]
	}
	liveLock.Unlock()
	writeJSON(w, http.StatusOK, out)
}
