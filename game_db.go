// База данных игры TARIKH: таблицы и все команды SQL для них.
//
// Что хранится:
//
//	players      - игрок и его общий счёт (таблица из стартера)
//	answers      - журнал: каждая попытка ответа, верная и неверная
//	rewards      - за какой вопрос очки уже выданы; защищает от двойных очков
//	progress     - на каком этапе игрок: лаборатория, степь, возвращение, проверка
//	findings     - архив: с кем встретился, что узнал и нашёл
//	rooms        - комнаты для игры вдвоём
//	room_players - кто в какой комнате
package main

import (
	"context"
	"errors"
	"fmt"
	"math/rand"

	"github.com/jackc/pgx/v5"
)

var errNoRoom = errors.New("такой комнаты нет")
var errNotInRoom = errors.New("игрок не в этой комнате")

// createGameTables создаёт таблицы игры, если их ещё нет.
func createGameTables(ctx context.Context) error {
	_, err := db.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS rooms (
			code       TEXT PRIMARY KEY,
			epoch      TEXT NOT NULL,
			created_at TIMESTAMPTZ NOT NULL DEFAULT now()
		);
		CREATE TABLE IF NOT EXISTS room_players (
			room      TEXT NOT NULL REFERENCES rooms(code),
			player    TEXT NOT NULL REFERENCES players(name),
			joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
			PRIMARY KEY (room, player)
		);
		-- room = '' означает общий счёт, иначе это счёт внутри комнаты.
		-- PRIMARY KEY не даёт записать награду за один вопрос дважды.
		CREATE TABLE IF NOT EXISTS rewards (
			room       TEXT NOT NULL DEFAULT '',
			player     TEXT NOT NULL REFERENCES players(name),
			question   TEXT NOT NULL,
			points     INT  NOT NULL CHECK (points >= 0),
			created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
			PRIMARY KEY (room, player, question)
		);
		CREATE TABLE IF NOT EXISTS progress (
			player     TEXT NOT NULL REFERENCES players(name),
			epoch      TEXT NOT NULL,
			stage      TEXT NOT NULL CHECK (stage IN ('lab', 'era', 'back', 'exam', 'done')),
			updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
			PRIMARY KEY (player, epoch)
		);
		CREATE TABLE IF NOT EXISTS findings (
			player   TEXT NOT NULL REFERENCES players(name),
			epoch    TEXT NOT NULL,
			kind     TEXT NOT NULL CHECK (kind IN ('seen', 'met', 'find')), -- узнал тему, встретил, нашёл
			item     TEXT NOT NULL,
			found_at TIMESTAMPTZ NOT NULL DEFAULT now(),
			PRIMARY KEY (player, epoch, kind, item)
		);
		ALTER TABLE answers ADD COLUMN IF NOT EXISTS run TEXT NOT NULL DEFAULT '';
		CREATE INDEX IF NOT EXISTS answers_player_question ON answers (player, game, question);`)
	return err
}

// ---------- ответы и очки ----------

// Answer - одна попытка ответа.
type Answer struct {
	Player, Room, Game, Question string
	Run                          string // одно прохождение проверки, от первого вопроса до оценки
	Correct                      bool
	Points                       int  // очки за верный ответ с первой попытки
	Retry                        bool // можно ответить ещё раз после ошибки (за половину очков)
}

// Saved - что получилось после записи ответа.
type Saved struct {
	Points   int  // сколько очков начислено сейчас
	Total    int  // общий счёт игрока
	Already  bool // за этот вопрос награда уже была
	Mistakes int  // сколько ошибок в этом вопросе за это прохождение
}

// recordAnswer записывает ответ и начисляет очки не больше одного раза за вопрос.
// Всё идёт одной транзакцией: либо сохранится целиком, либо ничего.
func recordAnswer(ctx context.Context, a Answer) (Saved, error) {
	var out Saved
	// Проверяем комнату до транзакции: внутри неё просить у базы второе соединение
	// нельзя, иначе 100 одновременных ответов могут ждать друг друга вечно.
	if a.Room != "" {
		inRoom, err := isRoomPlayer(ctx, a.Room, a.Player)
		if err != nil {
			return out, err
		}
		if !inRoom {
			return out, errNotInRoom
		}
	}
	err := pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		// 1. Создаём игрока или увеличиваем число его ответов. Эта команда ещё
		// и запирает строку игрока: его остальные ответы ждут своей очереди.
		err := tx.QueryRow(ctx,
			`INSERT INTO players (name, points, answers) VALUES ($1, 0, 1)
			 ON CONFLICT (name) DO UPDATE SET answers = players.answers + 1
			 RETURNING points`, a.Player).Scan(&out.Total)
		if err != nil {
			return err
		}

		// 2. Если раньше была ошибка, верный ответ стоит половину.
		points := a.Points
		if a.Retry && a.Correct {
			var mistakes int
			err = tx.QueryRow(ctx,
				`SELECT count(*) FROM answers
				 WHERE player = $1 AND game = $2 AND question = $3 AND NOT correct`,
				a.Player, a.Game, a.Question).Scan(&mistakes)
			if err != nil {
				return err
			}
			if mistakes > 0 {
				points /= 2
			}
		}

		// 3. Пробуем записать награду. Если она уже есть, база ничего не вставит.
		// Вопрос, который можно повторить, закрывается только верным ответом.
		if a.Correct || !a.Retry {
			key := a.Game + ":" + a.Question
			added, err := addReward(ctx, tx, "", a.Player, key, points)
			if err != nil {
				return err
			}
			if added {
				out.Points = points
				err = tx.QueryRow(ctx,
					`UPDATE players SET points = points + $2 WHERE name = $1 RETURNING points`,
					a.Player, points).Scan(&out.Total)
				if err != nil {
					return err
				}
			} else {
				out.Already = true
			}
			// Счёт комнаты отдельный: старый вопрос в новой комнате снова приносит очки ей.
			if a.Room != "" {
				if _, err = addReward(ctx, tx, a.Room, a.Player, key, points); err != nil {
					return err
				}
			}
		}

		// 4. Журнал хранит каждую попытку.
		_, err = tx.Exec(ctx,
			`INSERT INTO answers (player, game, run, question, correct, points) VALUES ($1, $2, $3, $4, $5, $6)`,
			a.Player, a.Game, a.Run, a.Question, a.Correct, out.Points)
		if err != nil {
			return err
		}
		return tx.QueryRow(ctx,
			`SELECT count(*) FROM answers
			 WHERE player = $1 AND game = $2 AND question = $3 AND run = $4 AND NOT correct`,
			a.Player, a.Game, a.Question, a.Run).Scan(&out.Mistakes)
	})
	return out, err
}

// addReward возвращает true, если награда записана впервые.
func addReward(ctx context.Context, tx pgx.Tx, room, player, question string, points int) (bool, error) {
	tag, err := tx.Exec(ctx,
		`INSERT INTO rewards (room, player, question, points) VALUES ($1, $2, $3, $4)
		 ON CONFLICT DO NOTHING`, room, player, question, points)
	return tag.RowsAffected() == 1, err
}

// ---------- прогресс и архив ----------

func ensurePlayer(ctx context.Context, player string) error {
	_, err := db.Exec(ctx, `INSERT INTO players (name) VALUES ($1) ON CONFLICT DO NOTHING`, player)
	return err
}

// Finding - одна запись в архиве игрока.
type Finding struct {
	Kind string `json:"kind"`
	Item string `json:"item"`
}

// saveProgress сохраняет этап и архив. Этап только растёт, записи только добавляются:
// если человек играет с двух устройств, они не сотрут находки друг друга.
func saveProgress(ctx context.Context, player, epoch, stage string, list []Finding) error {
	if err := ensurePlayer(ctx, player); err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		_, err := tx.Exec(ctx,
			`INSERT INTO progress AS old (player, epoch, stage) VALUES ($1, $2, $3)
			 ON CONFLICT (player, epoch) DO UPDATE SET stage = $3, updated_at = now()
			 WHERE array_position($4::text[], $3) > array_position($4::text[], old.stage)`,
			player, epoch, stage, stages)
		if err != nil {
			return err
		}
		for _, f := range list {
			_, err = tx.Exec(ctx,
				`INSERT INTO findings (player, epoch, kind, item) VALUES ($1, $2, $3, $4)
				 ON CONFLICT DO NOTHING`, player, epoch, f.Kind, f.Item)
			if err != nil {
				return err
			}
		}
		return nil
	})
}

// resetProgress начинает главу заново. Очки не трогаем: они выдаются один раз.
func resetProgress(ctx context.Context, player, epoch string) error {
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM progress WHERE player = $1 AND epoch = $2`, player, epoch); err != nil {
			return err
		}
		_, err := tx.Exec(ctx, `DELETE FROM findings WHERE player = $1 AND epoch = $2`, player, epoch)
		return err
	})
}

// Progress - всё, что нужно, чтобы продолжить игру с того же места.
type Progress struct {
	Stage    string    `json:"stage"`
	Points   int       `json:"points"`
	Findings []Finding `json:"findings"`
}

func loadProgress(ctx context.Context, player, epoch string) (Progress, error) {
	p := Progress{Stage: "lab", Findings: []Finding{}} // новый игрок начинает в лаборатории
	err := db.QueryRow(ctx,
		`SELECT p.points, COALESCE(g.stage, 'lab')
		 FROM players p LEFT JOIN progress g ON g.player = p.name AND g.epoch = $2
		 WHERE p.name = $1`, player, epoch).Scan(&p.Points, &p.Stage)
	if errors.Is(err, pgx.ErrNoRows) {
		return p, nil
	}
	if err != nil {
		return p, err
	}
	rows, err := db.Query(ctx,
		`SELECT kind, item FROM findings WHERE player = $1 AND epoch = $2 ORDER BY found_at`, player, epoch)
	if err != nil {
		return p, err
	}
	list, err := pgx.CollectRows(rows, pgx.RowToStructByPos[Finding])
	if len(list) > 0 {
		p.Findings = list
	}
	return p, err
}

// ---------- комнаты ----------

// createRoom создаёт комнату с кодом из четырёх цифр и сразу сажает туда игрока.
func createRoom(ctx context.Context, player, epoch string) (string, error) {
	for range 50 {
		code := fmt.Sprint(1000 + rand.Intn(9000))
		tag, err := db.Exec(ctx,
			`INSERT INTO rooms (code, epoch) VALUES ($1, $2) ON CONFLICT DO NOTHING`, code, epoch)
		if err != nil {
			return "", err
		}
		if tag.RowsAffected() == 1 { // код свободен
			return code, joinRoom(ctx, player, code)
		}
	}
	return "", errors.New("не нашёл свободный код комнаты")
}

func joinRoom(ctx context.Context, player, code string) error {
	if _, err := roomEpoch(ctx, code); err != nil {
		return err
	}
	if err := ensurePlayer(ctx, player); err != nil {
		return err
	}
	_, err := db.Exec(ctx,
		`INSERT INTO room_players (room, player) VALUES ($1, $2) ON CONFLICT DO NOTHING`, code, player)
	return err
}

func roomEpoch(ctx context.Context, code string) (string, error) {
	var epoch string
	err := db.QueryRow(ctx, `SELECT epoch FROM rooms WHERE code = $1`, code).Scan(&epoch)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", errNoRoom
	}
	return epoch, err
}

func isRoomPlayer(ctx context.Context, room, player string) (bool, error) {
	var yes bool
	err := db.QueryRow(ctx,
		`SELECT EXISTS (SELECT 1 FROM room_players WHERE room = $1 AND player = $2)`, room, player).Scan(&yes)
	return yes, err
}

// RoomPlayer - что видят в комнате о каждом игроке.
type RoomPlayer struct {
	Name     string `json:"name"`
	Points   int    `json:"points"`
	Stage    string `json:"stage"`
	Findings int    `json:"findings"`
}

// Room - общая картина комнаты. Телефоны запрашивают её раз в секунду.
type Room struct {
	Code    string       `json:"code"`
	Epoch   string       `json:"epoch"`
	Total   int          `json:"total"` // общий счёт комнаты
	Players []RoomPlayer `json:"players"`
	Shared  []Shared     `json:"shared"`
}

// Shared - что нашёл кто-то из комнаты. Задания общие: нашёл один, засчитано обоим.
type Shared struct {
	Player string `json:"player"`
	Item   string `json:"item"`
}

func loadRoom(ctx context.Context, code string) (Room, error) {
	room := Room{Code: code}
	var err error
	if room.Epoch, err = roomEpoch(ctx, code); err != nil {
		return room, err
	}
	rows, err := db.Query(ctx,
		`SELECT rp.player,
		        (SELECT COALESCE(sum(points), 0)::int FROM rewards  WHERE room = rp.room AND player = rp.player),
		        COALESCE((SELECT stage FROM progress WHERE player = rp.player AND epoch = $2), 'lab'),
		        (SELECT count(*)::int FROM findings WHERE player = rp.player AND epoch = $2 AND kind <> 'met')
		 FROM room_players rp WHERE rp.room = $1 ORDER BY rp.joined_at`, code, room.Epoch)
	if err != nil {
		return room, err
	}
	room.Players, err = pgx.CollectRows(rows, pgx.RowToStructByPos[RoomPlayer])
	for _, p := range room.Players {
		room.Total += p.Points
	}
	if err != nil {
		return room, err
	}
	// Берём только найденное после создания комнаты: старые находки опытного
	// игрока не должны пройти главу за новичка.
	rows, err = db.Query(ctx,
		`SELECT DISTINCT ON (f.item) f.player, f.item
		 FROM findings f
		 JOIN room_players rp ON rp.player = f.player
		 JOIN rooms r ON r.code = rp.room
		 WHERE r.code = $1 AND f.epoch = r.epoch AND f.kind <> 'met' AND f.found_at >= r.created_at
		 ORDER BY f.item, f.found_at`, code)
	if err != nil {
		return room, err
	}
	room.Shared, err = pgx.CollectRows(rows, pgx.RowToStructByPos[Shared])
	return room, err
}
