// Где сейчас стоят игроки комнаты, чтобы они видели друг друга на карте.
// Это меняется несколько раз в секунду и не нужно после игры,
// поэтому лежит в памяти сервера. Очки и находки лежат в базе.
package main

import (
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
	seen time.Time
}

const spotLife = 8 * time.Second // молчит дольше - значит, вышел

var (
	liveLock sync.Mutex                     // запросы приходят одновременно, меняем карту по очереди
	live     = map[string]map[string]Spot{} // комната -> игрок -> место
)

// POST /api/rooms/here {player, room, map, x, y} - «я здесь», в ответ места напарников
func postHere(w http.ResponseWriter, r *http.Request) {
	in, ok := readRequest(w, r)
	if !ok {
		return
	}
	if !slices.Contains([]string{"lab", "hall", "steppe"}, in.Map) {
		http.Error(w, "map: lab, hall или steppe", http.StatusBadRequest)
		return
	}

	liveLock.Lock()
	_, known := live[in.Room][in.Player]
	liveLock.Unlock()
	if !known { // первый раз сверяемся с базой, дальше помним
		member, err := isRoomPlayer(r.Context(), in.Room, in.Player)
		if err == nil && !member {
			err = errNotInRoom
		}
		if err != nil {
			fail(w, err)
			return
		}
	}

	now, mates := time.Now(), []Spot{}
	liveLock.Lock()
	if live[in.Room] == nil {
		live[in.Room] = map[string]Spot{}
	}
	live[in.Room][in.Player] = Spot{in.Player, in.Map, in.X, in.Y, now}
	for name, s := range live[in.Room] {
		if now.Sub(s.seen) > spotLife {
			delete(live[in.Room], name)
		} else if name != in.Player {
			mates = append(mates, s)
		}
	}
	liveLock.Unlock()
	writeJSON(w, http.StatusOK, mates)
}
