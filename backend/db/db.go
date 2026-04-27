package db

import (
	"database/sql"
	"log"

	_ "modernc.org/sqlite"
)

var DB *sql.DB

func InitDB(dbPath string) error {
	var err error
	DB, err = sql.Open("sqlite", dbPath)
	if err != nil {
		return err
	}

	if err := DB.Ping(); err != nil {
		return err
	}

	createTableSQL := `CREATE TABLE IF NOT EXISTS users (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		username TEXT UNIQUE NOT NULL,
		password TEXT NOT NULL,
		role TEXT DEFAULT 'user',
		port_start INTEGER DEFAULT 0,
		port_end INTEGER DEFAULT 0,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);`

	_, err = DB.Exec(createTableSQL)
	if err != nil {
		return err
	}

	// Migrations for existing tables
	migrations := []string{
		`ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';`,
		`ALTER TABLE users ADD COLUMN port_start INTEGER DEFAULT 0;`,
		`ALTER TABLE users ADD COLUMN port_end INTEGER DEFAULT 0;`,
	}

	for _, m := range migrations {
		_, _ = DB.Exec(m) // ignore errors if columns already exist
	}

	log.Println("Database initialized successfully")
	return nil
}
