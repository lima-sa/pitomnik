package main

import (
	"database/sql"
	"fmt"
	"io/ioutil"
	"log"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"github.com/joho/godotenv"
	_ "github.com/lib/pq"
)

// Структура для хранения информации о миграции
type Migration struct {
	Version   string
	Path      string
	AppliedAt time.Time
}

// RunMigrations выполняет все миграции базы данных
func RunMigrations() error {
	// Загрузка переменных окружения из .env файла
	err := godotenv.Load()
	if err != nil {
		log.Println("Ошибка загрузки .env файла:", err)
		log.Println("Продолжение работы с переменными окружения системы...")
	}

	// Получение строки подключения к БД из переменной окружения
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("Переменная окружения DATABASE_URL не установлена")
	}

	// Добавление параметра отключения SSL для локального запуска
	if !strings.Contains(dbURL, "sslmode=") {
		dbURL += "?sslmode=disable"
	}

	// Подключение к базе данных
	db, err := sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatal("Ошибка подключения к базе данных:", err)
	}
	defer db.Close()

	// Проверка соединения
	if err := db.Ping(); err != nil {
		log.Fatal("Ошибка проверки соединения с базой данных:", err)
	}
	log.Println("Успешное подключение к базе данных PostgreSQL")

	// Создание таблицы schema_migrations, если она не существует
	_, err = db.Exec(`
                CREATE TABLE IF NOT EXISTS schema_migrations (
                        version VARCHAR(255) NOT NULL PRIMARY KEY,
                        applied_at TIMESTAMP NOT NULL DEFAULT NOW()
                )
        `)
	if err != nil {
		log.Fatal("Ошибка создания таблицы schema_migrations:", err)
	}

	// Получение списка выполненных миграций из БД
	appliedMigrations, err := getAppliedMigrations(db)
	if err != nil {
		log.Fatal("Ошибка получения списка выполненных миграций:", err)
	}

	// Получение списка миграций из директории sql_migrations
	migrationFiles, err := getMigrationFiles("sql_migrations")
	if err != nil {
		log.Fatal("Ошибка получения списка файлов миграций:", err)
	}

	// Применение миграций, которые ещё не были выполнены
	for _, file := range migrationFiles {
		version := getVersionFromFileName(file)
		if !isMigrationApplied(version, appliedMigrations) {
			log.Printf("Применение миграции: %s\n", version)
			if err := applyMigration(db, file); err != nil {
				log.Fatalf("Ошибка применения миграции %s: %v", version, err)
			}
			log.Printf("Миграция %s успешно применена\n", version)
		} else {
			log.Printf("Миграция %s уже применена, пропуск\n", version)
		}
	}

	log.Println("Все миграции успешно применены!")
	return nil
}

// Получение списка выполненных миграций из БД
func getAppliedMigrations(db *sql.DB) (map[string]time.Time, error) {
	migrations := make(map[string]time.Time)

	rows, err := db.Query("SELECT version, applied_at FROM schema_migrations")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var version string
		var appliedAt time.Time
		if err := rows.Scan(&version, &appliedAt); err != nil {
			return nil, err
		}
		migrations[version] = appliedAt
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return migrations, nil
}

// Получение списка файлов миграций из указанной директории
func getMigrationFiles(dirPath string) ([]string, error) {
	// Проверка существования директории
	if _, err := os.Stat(dirPath); os.IsNotExist(err) {
		return nil, fmt.Errorf("директория %s не существует", dirPath)
	}

	// Получение списка файлов
	files, err := ioutil.ReadDir(dirPath)
	if err != nil {
		return nil, err
	}

	var migrationFiles []string
	for _, file := range files {
		if !file.IsDir() && strings.HasSuffix(file.Name(), ".sql") {
			migrationFiles = append(migrationFiles, filepath.Join(dirPath, file.Name()))
		}
	}

	// Сортировка файлов по имени (и, соответственно, по номеру версии)
	sort.Strings(migrationFiles)

	return migrationFiles, nil
}

// Получение версии миграции из имени файла
func getVersionFromFileName(filePath string) string {
	fileName := filepath.Base(filePath)
	return strings.TrimSuffix(fileName, ".sql")
}

// Проверка, была ли миграция уже применена
func isMigrationApplied(version string, appliedMigrations map[string]time.Time) bool {
	_, exists := appliedMigrations[version]
	return exists
}

// Применение миграции
func applyMigration(db *sql.DB, filePath string) error {
	// Чтение файла миграции
	migrationSQL, err := ioutil.ReadFile(filePath)
	if err != nil {
		return err
	}

	// Начало транзакции
	tx, err := db.Begin()
	if err != nil {
		return err
	}

	// Выполнение SQL из файла миграции
	_, err = tx.Exec(string(migrationSQL))
	if err != nil {
		tx.Rollback()
		return err
	}

	// Запись информации о выполненной миграции в таблицу schema_migrations
	version := getVersionFromFileName(filePath)

	// Проверяем, есть ли уже запись о миграции в таблице
	// Это важно, так как некоторые SQL файлы могут содержать INSERT INTO schema_migrations
	var count int
	err = tx.QueryRow("SELECT COUNT(*) FROM schema_migrations WHERE version = $1", version).Scan(&count)
	if err != nil {
		tx.Rollback()
		return err
	}

	// Если записи нет, добавляем её
	if count == 0 {
		_, err = tx.Exec("INSERT INTO schema_migrations (version, applied_at) VALUES ($1, NOW())", version)
		if err != nil {
			tx.Rollback()
			return err
		}
	}

	// Фиксация транзакции
	return tx.Commit()
}
