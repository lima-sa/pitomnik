package config

import (
	"database/sql"
	"fmt"
	"os"

	_ "github.com/lib/pq"
)

// DBConfig представляет конфигурацию базы данных
type DBConfig struct {
	Host     string
	Port     string
	User     string
	Password string
	DBName   string
}

// GetDBConfig извлекает конфигурацию базы данных из переменных окружения
func GetDBConfig() DBConfig {
	return DBConfig{
		Host:     getEnv("PGHOST", "localhost"),
		Port:     getEnv("PGPORT", "5432"),
		User:     getEnv("PGUSER", "postgres"),
		Password: getEnv("PGPASSWORD", "postgres"),
		DBName:   getEnv("PGDATABASE", "pitomnik"),
	}
}

// InitDB инициализирует и возвращает подключение к базе данных
func InitDB() (*sql.DB, error) {
	config := GetDBConfig()

	// Проверяем, существует ли DATABASE_URL и используем его, если доступен
	dbURL := os.Getenv("DATABASE_URL")
	if dbURL != "" {
		return sql.Open("postgres", dbURL)
	}

	// В противном случае используем индивидуальные параметры подключения
	connStr := fmt.Sprintf(
		"host=%s port=%s user=%s password=%s dbname=%s sslmode=disable",
		config.Host, config.Port, config.User, config.Password, config.DBName,
	)

	db, err := sql.Open("postgres", connStr)
	if err != nil {
		return nil, err
	}

	// Тестируем соединение
	err = db.Ping()
	if err != nil {
		return nil, err
	}

	return db, nil
}

// Вспомогательная функция для получения переменной окружения с запасным значением
func getEnv(key, fallback string) string {
	value, exists := os.LookupEnv(key)
	if !exists {
		return fallback
	}
	return value
}
