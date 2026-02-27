package main

import (
	"log"
	"os"

	"./migrations" // Импорт локального пакета с миграциями
)

func main() {
	log.Println("Запуск процесса миграции базы данных...")

	// Вызываем функцию RunMigrations из пакета migrations
	err := migrations.RunMigrations()
	if err != nil {
		log.Fatalf("Ошибка выполнения миграций: %v", err)
		os.Exit(1)
	}

	log.Println("Процесс миграции успешно завершен")
}
