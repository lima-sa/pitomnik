package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"html/template"
	"log"
	"net/http"
	"os"

	"github.com/gorilla/mux"
	_ "github.com/lib/pq"
)

// Global variables
var (
	db    *sql.DB
	err   error
	dbURL string
)

// Initialize database connection
func initDB() {
	dbURL = os.Getenv("DATABASE_URL")
	if dbURL == "" {
		log.Fatal("DATABASE_URL environment variable is not set")
	}

	db, err = sql.Open("postgres", dbURL)
	if err != nil {
		log.Fatalf("Error opening database: %v", err)
	}

	err = db.Ping()
	if err != nil {
		log.Fatalf("Error connecting to database: %v", err)
	}

	log.Println("Successfully connected to database")
}

// Initialize database schema
func initSchema() {
	// We'll use the schema from the provided SQL in the requirements
	// This includes tables for positions, employees, breeds, clients, animals, etc.
	schema := `
	-- Должности (Positions)
	CREATE TABLE IF NOT EXISTS Должности (
		id SERIAL PRIMARY KEY,
		Название VARCHAR(100) UNIQUE NOT NULL,
		Оклад DECIMAL(10, 2) NOT NULL
	);

	-- Сотрудники (Employees)
	CREATE TABLE IF NOT EXISTS Сотрудники (
		id SERIAL PRIMARY KEY,
		ФИО VARCHAR(100) NOT NULL,
		Адрес VARCHAR(255) NOT NULL,
		Должность_id INT NOT NULL,
		Персональная_надбавка DECIMAL(10, 2) DEFAULT 0,
		Статус VARCHAR(20) CHECK (Статус IN ('уволен', 'на больничном', 'работает', 'в отпуске')) DEFAULT 'работает',
		Дата_увольнения DATE,
		Роль VARCHAR(30) NOT NULL,
		Логин VARCHAR(50) UNIQUE NOT NULL,
		Пароль VARCHAR(255) NOT NULL,
		FOREIGN KEY (Должность_id) REFERENCES Должности(id)
	);

	-- Породы (Breeds)
	CREATE TABLE IF NOT EXISTS Породы (
		id SERIAL PRIMARY KEY,
		Название VARCHAR(100) UNIQUE NOT NULL
	);

	-- Клиенты (Clients)
	CREATE TABLE IF NOT EXISTS Клиенты (
		id SERIAL PRIMARY KEY,
		ФИО VARCHAR(100) NOT NULL,
		Адрес VARCHAR(255) NOT NULL,
		Email VARCHAR(100),
		Логин VARCHAR(50) UNIQUE NOT NULL,
		Пароль VARCHAR(255) NOT NULL
	);

	-- Животные (Animals)
	CREATE TABLE IF NOT EXISTS Животные (
		id SERIAL PRIMARY KEY,
		Кличка VARCHAR(100) NOT NULL,
		Возраст INT CHECK (Возраст >= 0),
		Пол VARCHAR(10) CHECK (Пол IN ('мужской', 'женский')),
		Порода_id INT NOT NULL,
		Описание_экстерьера TEXT,
		Ветеринар_id INT NOT NULL,
		Хозяин_id INT,
		FOREIGN KEY (Порода_id) REFERENCES Породы(id),
		FOREIGN KEY (Ветеринар_id) REFERENCES Сотрудники(id),
		FOREIGN KEY (Хозяин_id) REFERENCES Клиенты(id)
	);

	-- Выставки (Exhibitions)
	CREATE TABLE IF NOT EXISTS Выставки (
		id SERIAL PRIMARY KEY,
		Название VARCHAR(100) NOT NULL,
		Место_проведения VARCHAR(100) NOT NULL,
		Дата_проведения DATE NOT NULL
	);

	-- Участие_в_выставках (Exhibition participation)
	CREATE TABLE IF NOT EXISTS Участие_в_выставках (
		id SERIAL PRIMARY KEY,
		Животное_id INT NOT NULL,
		Выставка_id INT NOT NULL,
		Награды TEXT[],
		FOREIGN KEY (Животное_id) REFERENCES Животные(id),
		FOREIGN KEY (Выставка_id) REFERENCES Выставки(id)
	);

	-- Родословная (Ancestry)
	CREATE TABLE IF NOT EXISTS Родословная (
		id SERIAL PRIMARY KEY,
		Животное_id INT NOT NULL,
		Родители JSONB,
		FOREIGN KEY (Животное_id) REFERENCES Животные(id)
	);

	-- Передача_животного (Animal transfer)
	CREATE TABLE IF NOT EXISTS Передача_животного (
		id SERIAL PRIMARY KEY,
		Дата_передачи DATE NOT NULL DEFAULT CURRENT_DATE,
		Животное_id INT NOT NULL,
		Клиент_id INT NOT NULL,
		FOREIGN KEY (Животное_id) REFERENCES Животные(id),
		FOREIGN KEY (Клиент_id) REFERENCES Клиенты(id)
	);

	-- Заявки (Requests)
	CREATE TABLE IF NOT EXISTS Заявки (
		id SERIAL PRIMARY KEY,
		Клиент_id INT NOT NULL,
		Порода_id INT NOT NULL,
		Пол_животного VARCHAR(10) CHECK (Пол_животного IN ('мужской', 'женский')),
		Дата_заявки DATE NOT NULL DEFAULT CURRENT_DATE,
		Состояние_заявки VARCHAR(20) CHECK (Состояние_заявки IN ('в ожидании', 'удовлетворена', 'отклонена')) DEFAULT 'в ожидании',
		FOREIGN KEY (Клиент_id) REFERENCES Клиенты(id),
		FOREIGN KEY (Порода_id) REFERENCES Породы(id)
	);

	-- Логи_входов (Login logs)
	CREATE TABLE IF NOT EXISTS Логи_входов (
		id SERIAL PRIMARY KEY,
		Логин TEXT,
		Тип_пользователя TEXT,
		Время TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);

	-- Лог_заявок (Request logs)
	CREATE TABLE IF NOT EXISTS Лог_заявок (
		id SERIAL PRIMARY KEY,
		Заявка_id INT,
		Действие VARCHAR(20),
		Дата TIMESTAMP DEFAULT CURRENT_TIMESTAMP
	);
	`

	_, err = db.Exec(schema)
	if err != nil {
		log.Fatalf("Error creating schema: %v", err)
	}

	// Initialize functions and triggers from the requirements
	initFunctionsAndTriggers()

	// Add default data if needed
	seedDefaultData()

	log.Println("Database schema initialized successfully")
}

// Initialize database functions and triggers
func initFunctionsAndTriggers() {
	// These will be taken from the requirements
	functions := []string{
		// Function to get client requests
		`CREATE OR REPLACE FUNCTION get_client_requests(client_id INT)
		RETURNS TABLE (
			id INT,
			Порода VARCHAR,
			Пол VARCHAR,
			Дата DATE,
			Состояние VARCHAR
		) AS $$
		BEGIN
			RETURN QUERY
			SELECT z.id, p.Название, z.Пол_животного, z.Дата_заявки, z.Состояние_заявки
			FROM Заявки z
			JOIN Породы p ON p.id = z.Порода_id
			WHERE z.Клиент_id = client_id;
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to calculate salary
		`CREATE OR REPLACE FUNCTION calc_salary(employee_id INT)
		RETURNS NUMERIC AS $$
		DECLARE
			base_salary DECIMAL;
			bonus DECIMAL;
		BEGIN
			SELECT d.Оклад INTO base_salary
			FROM Сотрудники s
			JOIN Должности d ON s.Должность_id = d.id
			WHERE s.id = employee_id;

			SELECT Персональная_надбавка INTO bonus FROM Сотрудники WHERE id = employee_id;

			RETURN base_salary + bonus;
		END;
		$$ LANGUAGE plpgsql;`,

		// Trigger for setting fire date
		`CREATE OR REPLACE FUNCTION set_fire_date()
		RETURNS TRIGGER AS $$
		BEGIN
			IF NEW.Статус = 'уволен' AND OLD.Статус <> 'уволен' THEN
				NEW.Дата_увольнения := CURRENT_DATE;
			END IF;
			RETURN NEW;
		END;
		$$ LANGUAGE plpgsql;

		DROP TRIGGER IF EXISTS trg_fire_date ON Сотрудники;
		CREATE TRIGGER trg_fire_date
		BEFORE UPDATE ON Сотрудники
		FOR EACH ROW EXECUTE FUNCTION set_fire_date();`,

		// Trigger for logging requests
		`CREATE OR REPLACE FUNCTION log_request_change()
		RETURNS TRIGGER AS $$
		BEGIN
			INSERT INTO Лог_заявок (Заявка_id, Действие)
			VALUES (NEW.id, TG_OP);
			RETURN NEW;
		END;
		$$ LANGUAGE plpgsql;

		DROP TRIGGER IF EXISTS trg_log_request ON Заявки;
		CREATE TRIGGER trg_log_request
		AFTER INSERT OR UPDATE OR DELETE ON Заявки
		FOR EACH ROW EXECUTE FUNCTION log_request_change();`,

		// Function to register a client
		`CREATE OR REPLACE FUNCTION register_client(
			_fio VARCHAR,
			_address VARCHAR,
			_login VARCHAR,
			_password VARCHAR,
			_email VARCHAR
		)
		RETURNS TEXT AS $$
		BEGIN
			INSERT INTO Клиенты (ФИО, Адрес, Логин, Пароль, Email)
			VALUES (_fio, _address, _login, _password, _email)
			ON CONFLICT (Логин) DO NOTHING;

			IF NOT FOUND THEN
				RETURN 'Пользователь с таким логином уже существует';
			END IF;

			RETURN 'Регистрация прошла успешно';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to update client profile
		`CREATE OR REPLACE FUNCTION update_client_profile(
			_id INT,
			_fio VARCHAR,
			_address VARCHAR,
			_email VARCHAR
		)
		RETURNS VOID AS $$
		BEGIN
			UPDATE Клиенты
			SET ФИО = _fio, Адрес = _address, Email = _email
			WHERE id = _id;
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to search animals
		`CREATE OR REPLACE FUNCTION search_animals(query TEXT)
		RETURNS TABLE (
			id INT,
			Кличка VARCHAR,
			Порода VARCHAR,
			Возраст INT,
			Пол VARCHAR
		) AS $$
		BEGIN
			RETURN QUERY
			SELECT 
				j.id,
				j.Кличка,
				p.Название,
				j.Возраст,
				j.Пол
			FROM Животные j
			JOIN Породы p ON j.Порода_id = p.id
			WHERE j.Кличка ILIKE '%' || query || '%' OR p.Название ILIKE '%' || query || '%';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to add position
		`CREATE OR REPLACE FUNCTION add_position(_name VARCHAR, _salary DECIMAL)
		RETURNS TEXT AS $$
		BEGIN
			INSERT INTO Должности (Название, Оклад)
			VALUES (_name, _salary)
			ON CONFLICT (Название) DO UPDATE SET Оклад = EXCLUDED.Оклад;

			RETURN 'Должность добавлена или обновлена';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to register employee
		`CREATE OR REPLACE FUNCTION register_employee(
			_fio VARCHAR,
			_address VARCHAR,
			_role VARCHAR,
			_position_name VARCHAR,
			_bonus DECIMAL,
			_login VARCHAR,
			_password VARCHAR
		)
		RETURNS TEXT AS $$
		DECLARE
			pos_id INT;
		BEGIN
			SELECT id INTO pos_id FROM Должности WHERE Название = _position_name;

			IF pos_id IS NULL THEN
				RETURN 'Ошибка: должность не найдена';
			END IF;

			INSERT INTO Сотрудники (
				ФИО, Адрес, Должность_id, Персональная_надбавка,
				Статус, Роль, Логин, Пароль
			) VALUES (
				_fio, _address, pos_id, _bonus, 'работает', _role, _login, _password
			)
			ON CONFLICT (Логин) DO NOTHING;

			IF NOT FOUND THEN
				RETURN 'Логин уже используется';
			END IF;

			RETURN 'Сотрудник успешно зарегистрирован';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to submit request
		`CREATE OR REPLACE FUNCTION submit_request(
			_client_id INT,
			_breed_id INT,
			_gender VARCHAR
		)
		RETURNS TEXT AS $$
		BEGIN
			INSERT INTO Заявки (Клиент_id, Порода_id, Пол_животного)
			VALUES (_client_id, _breed_id, _gender);

			RETURN 'Заявка успешно подана';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to update request status
		`CREATE OR REPLACE FUNCTION update_request_status(
			_request_id INT,
			_new_status VARCHAR
		)
		RETURNS TEXT AS $$
		BEGIN
			IF _new_status NOT IN ('удовлетворена', 'отклонена') THEN
				RETURN 'Неверный статус';
			END IF;

			UPDATE Заявки
			SET Состояние_заявки = _new_status
			WHERE id = _request_id;

			RETURN 'Статус обновлен';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to delete request
		`CREATE OR REPLACE FUNCTION delete_request(_id INT, _client_id INT)
		RETURNS TEXT AS $$
		BEGIN
			DELETE FROM Заявки
			WHERE id = _id AND Клиент_id = _client_id AND Состояние_заявки = 'в ожидании';

			IF NOT FOUND THEN
				RETURN 'Невозможно удалить заявку (возможно, уже обработана)';
			END IF;

			RETURN 'Заявка удалена';
		END;
		$$ LANGUAGE plpgsql;`,

		// Function to check vet breed
		`CREATE OR REPLACE FUNCTION check_vet_breed()
		RETURNS TRIGGER AS $$
		DECLARE
			vet_count INT;
		BEGIN
			SELECT COUNT(*) INTO vet_count
			FROM Животные
			WHERE Ветеринар_id = NEW.Ветеринар_id AND Порода_id != NEW.Порода_id;

			IF vet_count > 0 THEN
				RAISE EXCEPTION 'Ветеринар может обслуживать только одну породу';
			END IF;

			RETURN NEW;
		END;
		$$ LANGUAGE plpgsql;

		DROP TRIGGER IF EXISTS trg_check_vet_breed ON Животные;
		CREATE TRIGGER trg_check_vet_breed
		BEFORE INSERT OR UPDATE ON Животные
		FOR EACH ROW EXECUTE FUNCTION check_vet_breed();`,
	}

	for _, function := range functions {
		_, err := db.Exec(function)
		if err != nil {
			log.Printf("Warning: Error creating function/trigger: %v", err)
		}
	}

	log.Println("Database functions and triggers initialized")
}

// Seed default data into the database
func seedDefaultData() {
	seedData := `
	-- Должности (Positions)
	INSERT INTO Должности (Название, Оклад) VALUES
	('администратор', 100000),
	('ветеринар', 70000),
	('менеджер', 60000)
	ON CONFLICT (Название) DO NOTHING;

	-- Сотрудники (Employees)
	-- Администратор (Admin)
	INSERT INTO Сотрудники (ФИО, Адрес, Должность_id, Персональная_надбавка, Статус, Роль, Логин, Пароль)
	SELECT 'Admin User', 'г. Админск, ул. Админа, д.1', id, 0, 'работает', 'администратор', 'admin', '$2a$10$Y2AAJfYE.yDrQWfpQYckBO1eDWi3cKGQqi7Hh2RVpHWDmGF2rkbkS'
	FROM Должности WHERE Название = 'администратор'
	ON CONFLICT (Логин) DO NOTHING;

	-- Ветеринар (Vet)
	INSERT INTO Сотрудники (ФИО, Адрес, Должность_id, Персональная_надбавка, Статус, Роль, Логин, Пароль)
	SELECT 'Иванов Иван Иванович', 'г. Москва, ул. Ветеринарная, д.2', id, 5000, 'работает', 'ветеринар', 'vet1', '$2a$10$USapo5C3zY5BzF6ZTrZmkeQXlkIje7vVAzbMd1BfYQT8vWctDRAyi'
	FROM Должности WHERE Название = 'ветеринар'
	ON CONFLICT (Логин) DO NOTHING;

	-- Менеджер (Manager)
	INSERT INTO Сотрудники (ФИО, Адрес, Должность_id, Персональная_надбавка, Статус, Роль, Логин, Пароль)
	SELECT 'Петров Петр Петрович', 'г. Санкт-Петербург, ул. Менеджерская, д.3', id, 3000, 'работает', 'менеджер', 'manager1', '$2a$10$VEtcYu6Qb2n8OOy.Lb0MHeoUZhSKRJYvFA99yCcpHFgR/NsDb6vti'
	FROM Должности WHERE Название = 'менеджер'
	ON CONFLICT (Логин) DO NOTHING;

	-- Клиенты (Clients)
	INSERT INTO Клиенты (ФИО, Адрес, Email, Логин, Пароль) VALUES
	('Сидорова Анна Сергеевна', 'г. Казань, ул. Ленина, д.4', 'anna@mail.ru', 'anna', '$2a$10$UTgTRuaJPFIzZZEmFZ0J8uoDvXBEzz5fm3YOSzlCN3HjWwftyHdra'),
	('Кузнецов Николай Павлович', 'г. Новосибирск, ул. Советская, д.5', 'nikolay@mail.ru', 'nikolay', '$2a$10$2D9l8jES7.Xvr4mBZeYiG.UfR1JHbfYODYpwc67JOHhxCU.9WT2oe')
	ON CONFLICT (Логин) DO NOTHING;

	-- Породы (Breeds)
	INSERT INTO Породы (Название) VALUES
	('Лабрадор'),
	('Шпиц'),
	('Бультерьер')
	ON CONFLICT (Название) DO NOTHING;
	`

	_, err := db.Exec(seedData)
	if err != nil {
		log.Printf("Warning: Error seeding data: %v", err)
	}

	// Additional seeding that depends on IDs
	additionalSeed := `
	-- Животные (Animals - dogs assigned to vet1)
	INSERT INTO Животные (Кличка, Возраст, Пол, Порода_id, Описание_экстерьера, Ветеринар_id)
	SELECT 'Бобик', 3, 'мужской', p.id, 'Золотистый окрас, активный', s.id
	FROM Породы p, Сотрудники s
	WHERE p.Название = 'Лабрадор' AND s.Логин = 'vet1'
	ON CONFLICT DO NOTHING;

	INSERT INTO Животные (Кличка, Возраст, Пол, Порода_id, Описание_экстерьера, Ветеринар_id)
	SELECT 'Шарик', 2, 'мужской', p.id, 'Пушистый белый лабрадор', s.id
	FROM Породы p, Сотрудники s
	WHERE p.Название = 'Лабрадор' AND s.Логин = 'vet1'
	ON CONFLICT DO NOTHING;

	-- Выставки (Exhibitions)
	INSERT INTO Выставки (Название, Место_проведения, Дата_проведения) VALUES
	('Выставка лучших пород', 'Москва', '2025-05-01'),
	('Звезды питомников', 'Санкт-Петербург', '2025-06-15')
	ON CONFLICT DO NOTHING;
	`

	_, err = db.Exec(additionalSeed)
	if err != nil {
		log.Printf("Warning: Error seeding additional data: %v", err)
	}

	// Final seeding that depends on multiple tables having data
	finalSeed := `
	-- Участие в выставках (Exhibition participation)
	INSERT INTO Участие_в_выставках (Животное_id, Выставка_id, Награды)
	SELECT j.id, v.id, ARRAY['Лучший в породе']
	FROM Животные j, Выставки v
	WHERE j.Кличка = 'Бобик' AND v.Название = 'Выставка лучших пород'
	ON CONFLICT DO NOTHING;

	-- Родословная (Ancestry)
	INSERT INTO Родословная (Животное_id, Родители)
	SELECT j.id, '{"mother": {"name": "Белла", "breed": "Лабрадор"}, "father": {"name": "Макс", "breed": "Лабрадор"}}'::jsonb
	FROM Животные j
	WHERE j.Кличка = 'Бобик'
	ON CONFLICT DO NOTHING;

	-- Заявки (Requests)
	INSERT INTO Заявки (Клиент_id, Порода_id, Пол_животного)
	SELECT c.id, p.id, 'мужской'
	FROM Клиенты c, Породы p
	WHERE c.Логин = 'anna' AND p.Название = 'Лабрадор'
	ON CONFLICT DO NOTHING;

	-- Передача животного (Animal transfer)
	INSERT INTO Передача_животного (Животное_id, Клиент_id, Дата_передачи)
	SELECT j.id, c.id, CURRENT_DATE
	FROM Животные j, Клиенты c
	WHERE j.Кличка = 'Шарик' AND c.Логин = 'nikolay'
	ON CONFLICT DO NOTHING;

	-- Обновим хозяина у животного (Update animal owner)
	UPDATE Животные
	SET Хозяин_id = c.id
	FROM Клиенты c
	WHERE Животные.Кличка = 'Шарик' AND c.Логин = 'nikolay';
	`

	_, err = db.Exec(finalSeed)
	if err != nil {
		log.Printf("Warning: Error seeding final data: %v", err)
	}

	log.Println("Database seeded with default data")
}

// Structure for API responses
type APIResponse struct {
	Status  string      `json:"status"`
	Message string      `json:"message,omitempty"`
	Data    interface{} `json:"data,omitempty"`
}

// Structure for JWT claims
type Claims struct {
	UserID   int    `json:"user_id"`
	Username string `json:"username"`
	Role     string `json:"role"`
}

// Main function
func main() {
	// Initialize database
	initDB()
	defer db.Close()

	// Initialize schema
	initSchema()

	// Create router
	router := mux.NewRouter()

	// Static files
	router.PathPrefix("/static/").Handler(http.StripPrefix("/static/", http.FileServer(http.Dir("./static"))))

	// Setup routes
	setupRoutes(router)

	// Start the server
	port := "5000"
	fmt.Printf("Server is running on port %s...\n", port)
	log.Fatal(http.ListenAndServe("0.0.0.0:"+port, router))
}

// Setup routes
func setupRoutes(router *mux.Router) {
	// Public routes
	router.HandleFunc("/", homeHandler).Methods("GET")
	router.HandleFunc("/login", loginPageHandler).Methods("GET")
	router.HandleFunc("/register", registerPageHandler).Methods("GET")

	// API routes
	api := router.PathPrefix("/api").Subrouter()
	api.HandleFunc("/login", loginHandler).Methods("POST")
	api.HandleFunc("/register", registerHandler).Methods("POST")
	api.HandleFunc("/logout", logoutHandler).Methods("POST")

	// Client routes
	client := router.PathPrefix("/client").Subrouter()
	client.HandleFunc("/dashboard", clientDashboardHandler).Methods("GET")
	client.HandleFunc("/profile", clientProfileHandler).Methods("GET")
	client.HandleFunc("/requests", clientRequestsHandler).Methods("GET")
	client.HandleFunc("/animals", clientAnimalsHandler).Methods("GET")

	// Employee routes
	employee := router.PathPrefix("/employee").Subrouter()
	employee.HandleFunc("/dashboard", employeeDashboardHandler).Methods("GET")

	// Admin routes
	admin := router.PathPrefix("/admin").Subrouter()
	admin.HandleFunc("/dashboard", adminDashboardHandler).Methods("GET")
	admin.HandleFunc("/employees", adminEmployeesHandler).Methods("GET")
	admin.HandleFunc("/clients", adminClientsHandler).Methods("GET")
	admin.HandleFunc("/animals", adminAnimalsHandler).Methods("GET")
	admin.HandleFunc("/breeds", adminBreedsHandler).Methods("GET")
	admin.HandleFunc("/positions", adminPositionsHandler).Methods("GET")
	admin.HandleFunc("/requests", adminRequestsHandler).Methods("GET")

	// Certificate routes
	router.HandleFunc("/api/certificate/{id:[0-9]+}", getCertificateHandler).Methods("GET")

	// API endpoints for clients
	api.HandleFunc("/client/profile", getClientProfileHandler).Methods("GET")
	api.HandleFunc("/client/profile", updateClientProfileHandler).Methods("PUT")
	api.HandleFunc("/client/requests", getClientRequestsHandler).Methods("GET")
	api.HandleFunc("/client/requests", createClientRequestHandler).Methods("POST")
	api.HandleFunc("/client/requests/{id:[0-9]+}", deleteClientRequestHandler).Methods("DELETE")
	api.HandleFunc("/client/animals", getClientAnimalsHandler).Methods("GET")
	api.HandleFunc("/animals/{id:[0-9]+}", getAnimalDetailsHandler).Methods("GET")
	api.HandleFunc("/breeds", getBreedsHandler).Methods("GET")

	// API endpoints for employees (veterinarians)
	api.HandleFunc("/employee/animals", getEmployeeAnimalsHandler).Methods("GET")
	api.HandleFunc("/employee/animals", createAnimalHandler).Methods("POST")
	api.HandleFunc("/employee/animals/{id:[0-9]+}", updateAnimalHandler).Methods("PUT")
	api.HandleFunc("/employee/exhibitions", getExhibitionsHandler).Methods("GET")
	api.HandleFunc("/employee/exhibitions/{id:[0-9]+}", addExhibitionParticipationHandler).Methods("POST")

	// API endpoints for admin
	api.HandleFunc("/admin/employees", getEmployeesHandler).Methods("GET")
	api.HandleFunc("/admin/employees", createEmployeeHandler).Methods("POST")
	api.HandleFunc("/admin/employees/{id:[0-9]+}", updateEmployeeHandler).Methods("PUT")
	api.HandleFunc("/admin/clients", getClientsHandler).Methods("GET")
	api.HandleFunc("/admin/animals", getAnimalsHandler).Methods("GET")
	api.HandleFunc("/admin/breeds", getBreedsHandler).Methods("GET")
	api.HandleFunc("/admin/breeds", createBreedHandler).Methods("POST")
	api.HandleFunc("/admin/positions", getPositionsHandler).Methods("GET")
	api.HandleFunc("/admin/positions", createPositionHandler).Methods("POST")
	api.HandleFunc("/admin/requests", getRequestsHandler).Methods("GET")
	api.HandleFunc("/admin/requests/{id:[0-9]+}", updateRequestStatusHandler).Methods("PUT")

	// Add other API endpoints as needed
}

// Page handlers
func homeHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "index", nil)
}

func loginPageHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "login", nil)
}

func registerPageHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "register", nil)
}

func clientDashboardHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "client/dashboard", nil)
}

func clientProfileHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "client/profile", nil)
}

func clientRequestsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "client/requests", nil)
}

func clientAnimalsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "client/animals", nil)
}

func employeeDashboardHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "employee/dashboard", nil)
}

func adminDashboardHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/dashboard", nil)
}

func adminEmployeesHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/employees", nil)
}

func adminClientsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/clients", nil)
}

func adminAnimalsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/animals", nil)
}

func adminBreedsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/breeds", nil)
}

func adminPositionsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/positions", nil)
}

func adminRequestsHandler(w http.ResponseWriter, r *http.Request) {
	renderTemplate(w, "admin/requests", nil)
}

// API handlers (placeholders for now)
func loginHandler(w http.ResponseWriter, r *http.Request) {
	// Implement login logic here
	// For brevity, the actual implementation is omitted
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Login endpoint"})
}

func registerHandler(w http.ResponseWriter, r *http.Request) {
	// Implement register logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Register endpoint"})
}

func logoutHandler(w http.ResponseWriter, r *http.Request) {
	// Implement logout logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Logout endpoint"})
}

// Client API handlers
func getClientProfileHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get client profile logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get client profile endpoint"})
}

func updateClientProfileHandler(w http.ResponseWriter, r *http.Request) {
	// Implement update client profile logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Update client profile endpoint"})
}

func getClientRequestsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get client requests logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get client requests endpoint"})
}

func createClientRequestHandler(w http.ResponseWriter, r *http.Request) {
	// Implement create client request logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Create client request endpoint"})
}

func deleteClientRequestHandler(w http.ResponseWriter, r *http.Request) {
	// Implement delete client request logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Delete client request endpoint"})
}

func getClientAnimalsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get client animals logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get client animals endpoint"})
}

func getAnimalDetailsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get animal details logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get animal details endpoint"})
}

func getBreedsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get breeds logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get breeds endpoint"})
}

// Employee API handlers
func getEmployeeAnimalsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get employee animals logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get employee animals endpoint"})
}

func createAnimalHandler(w http.ResponseWriter, r *http.Request) {
	// Implement create animal logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Create animal endpoint"})
}

func updateAnimalHandler(w http.ResponseWriter, r *http.Request) {
	// Implement update animal logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Update animal endpoint"})
}

func getExhibitionsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get exhibitions logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get exhibitions endpoint"})
}

func addExhibitionParticipationHandler(w http.ResponseWriter, r *http.Request) {
	// Implement add exhibition participation logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Add exhibition participation endpoint"})
}

// Admin API handlers
func getEmployeesHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get employees logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get employees endpoint"})
}

func createEmployeeHandler(w http.ResponseWriter, r *http.Request) {
	// Implement create employee logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Create employee endpoint"})
}

func updateEmployeeHandler(w http.ResponseWriter, r *http.Request) {
	// Implement update employee logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Update employee endpoint"})
}

func getClientsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get clients logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get clients endpoint"})
}

func getAnimalsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get animals logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get animals endpoint"})
}

func createBreedHandler(w http.ResponseWriter, r *http.Request) {
	// Implement create breed logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Create breed endpoint"})
}

func getPositionsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get positions logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get positions endpoint"})
}

func createPositionHandler(w http.ResponseWriter, r *http.Request) {
	// Implement create position logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Create position endpoint"})
}

func getRequestsHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get requests logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Get requests endpoint"})
}

func updateRequestStatusHandler(w http.ResponseWriter, r *http.Request) {
	// Implement update request status logic here
	respondWithJSON(w, http.StatusOK, APIResponse{Status: "success", Message: "Update request status endpoint"})
}

func getCertificateHandler(w http.ResponseWriter, r *http.Request) {
	// Implement get certificate logic here
	renderTemplate(w, "certificate/animal", nil)
}

// Utility functions
func renderTemplate(w http.ResponseWriter, tmpl string, data interface{}) {
	t, err := template.ParseFiles("templates/" + tmpl + ".html")
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	err = t.Execute(w, data)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
	}
}

func respondWithJSON(w http.ResponseWriter, code int, payload interface{}) {
	response, err := json.Marshal(payload)
	if err != nil {
		http.Error(w, "Error encoding JSON response", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	w.Write(response)
}
