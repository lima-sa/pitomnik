package models

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"time"

	"golang.org/x/crypto/bcrypt"
)

// Position represents a job position
type Position struct {
	ID     int     `json:"id"`
	Name   string  `json:"name"`
	Salary float64 `json:"salary"`
}

// Employee represents a staff member
type Employee struct {
	ID             int       `json:"id"`
	FullName       string    `json:"full_name"`
	Address        string    `json:"address"`
	PositionID     int       `json:"position_id"`
	PositionName   string    `json:"position_name,omitempty"`
	Bonus          float64   `json:"bonus"`
	Status         string    `json:"status"`
	TerminationDate *string  `json:"termination_date,omitempty"`
	Role           string    `json:"role"`
	Login          string    `json:"login"`
	Password       string    `json:"-"` // Never send passwords in response
	Salary         float64   `json:"salary,omitempty"` // Calculated field
}

// Client represents a client
type Client struct {
	ID       int    `json:"id"`
	FullName string `json:"full_name"`
	Address  string `json:"address"`
	Email    string `json:"email"`
	Login    string `json:"login"`
	Password string `json:"-"` // Never send passwords in response
}

// Breed represents an animal breed
type Breed struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

// Animal represents an animal
type Animal struct {
	ID              int     `json:"id"`
	Name            string  `json:"name"`
	Age             int     `json:"age"`
	Gender          string  `json:"gender"`
	BreedID         int     `json:"breed_id"`
	BreedName       string  `json:"breed_name,omitempty"`
	Appearance      string  `json:"appearance"`
	VeterinarianID  int     `json:"veterinarian_id"`
	VetName         string  `json:"veterinarian_name,omitempty"`
	OwnerID         *int    `json:"owner_id,omitempty"`
	OwnerName       string  `json:"owner_name,omitempty"`
	Ancestry        *string `json:"ancestry,omitempty"` // JSON string
}

// Exhibition represents an exhibition
type Exhibition struct {
	ID       int       `json:"id"`
	Name     string    `json:"name"`
	Location string    `json:"location"`
	Date     time.Time `json:"date"`
}

// ExhibitionParticipation represents an animal's participation in an exhibition
type ExhibitionParticipation struct {
	ID          int      `json:"id"`
	AnimalID    int      `json:"animal_id"`
	ExhibitionID int     `json:"exhibition_id"`
	ExhibitionName string `json:"exhibition_name,omitempty"`
	Location    string   `json:"location,omitempty"`
	Date        string   `json:"date,omitempty"`
	Awards      []string `json:"awards"`
}

// AnimalTransfer represents transfer of an animal to a client
type AnimalTransfer struct {
	ID        int       `json:"id"`
	Date      time.Time `json:"date"`
	AnimalID  int       `json:"animal_id"`
	ClientID  int       `json:"client_id"`
}

// Request represents a client's request for an animal
type Request struct {
	ID        int       `json:"id"`
	ClientID  int       `json:"client_id"`
	ClientName string   `json:"client_name,omitempty"`
	BreedID   int       `json:"breed_id"`
	BreedName string    `json:"breed_name,omitempty"`
	Gender    string    `json:"gender"`
	Date      time.Time `json:"date"`
	Status    string    `json:"status"`
}

// Ancestry represents animal's lineage
type Ancestry struct {
	Mother *ParentInfo `json:"mother,omitempty"`
	Father *ParentInfo `json:"father,omitempty"`
}

// ParentInfo represents information about a parent
type ParentInfo struct {
	Name    string      `json:"name"`
	Breed   string      `json:"breed"`
	Mother  *ParentInfo `json:"mother,omitempty"`
	Father  *ParentInfo `json:"father,omitempty"`
}

// LoginResponse represents response after successful login
type LoginResponse struct {
	ID       int    `json:"id"`
	FullName string `json:"full_name"`
	Role     string `json:"role"`
	Token    string `json:"token"`
}

// Paged result for lists
type PagedResult struct {
	Total int         `json:"total"`
	Items interface{} `json:"items"`
}

// CreateAdminUser creates an admin user if it doesn't exist
func CreateAdminUser(db *sql.DB) {
	// Check if admin position exists
	var posID int
	err := db.QueryRow("SELECT id FROM Должности WHERE Название = 'Администратор'").Scan(&posID)
	if err != nil {
		// Create admin position
		err = db.QueryRow(
			"INSERT INTO Должности (Название, Оклад) VALUES ('Администратор', 50000) RETURNING id",
		).Scan(&posID)
		if err != nil {
			fmt.Printf("Error creating admin position: %v\n", err)
			return
		}
	}

	// Check if admin user exists
	var count int
	err = db.QueryRow("SELECT COUNT(*) FROM Сотрудники WHERE Логин = 'admin'").Scan(&count)
	if err != nil {
		fmt.Printf("Error checking for admin user: %v\n", err)
		return
	}

	if count == 0 {
		// Create admin user
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte("admin123"), bcrypt.DefaultCost)
		if err != nil {
			fmt.Printf("Error hashing password: %v\n", err)
			return
		}

		_, err = db.Exec(
			`INSERT INTO Сотрудники 
			(ФИО, Адрес, Должность_id, Персональная_надбавка, Статус, Роль, Логин, Пароль) 
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
			"Администратор", "Адрес администратора", posID, 0, "работает", "admin", "admin", string(hashedPassword),
		)
		if err != nil {
			fmt.Printf("Error creating admin user: %v\n", err)
			return
		}

		fmt.Println("Admin user created successfully")
	}
}

// GetEmployees retrieves all employees from the database
func GetEmployees(db *sql.DB) ([]Employee, error) {
	rows, err := db.Query(`
		SELECT с.id, с.ФИО, с.Адрес, с.Должность_id, д.Название, с.Персональная_надбавка, 
		       с.Статус, с.Дата_увольнения, с.Роль, с.Логин,
		       (д.Оклад + с.Персональная_надбавка) as Зарплата
		FROM Сотрудники с
		JOIN Должности д ON с.Должность_id = д.id
		ORDER BY с.id
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var employees []Employee
	for rows.Next() {
		var e Employee
		var terminationDate sql.NullString
		
		err := rows.Scan(
			&e.ID, &e.FullName, &e.Address, &e.PositionID, &e.PositionName,
			&e.Bonus, &e.Status, &terminationDate, &e.Role, &e.Login, &e.Salary,
		)
		if err != nil {
			return nil, err
		}
		
		if terminationDate.Valid {
			strDate := terminationDate.String
			e.TerminationDate = &strDate
		}
		
		employees = append(employees, e)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return employees, nil
}

// GetClients retrieves all clients from the database
func GetClients(db *sql.DB) ([]Client, error) {
	rows, err := db.Query(`
		SELECT id, ФИО, Адрес, Email, Логин
		FROM Клиенты
		ORDER BY id
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var clients []Client
	for rows.Next() {
		var c Client
		
		err := rows.Scan(&c.ID, &c.FullName, &c.Address, &c.Email, &c.Login)
		if err != nil {
			return nil, err
		}
		
		clients = append(clients, c)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return clients, nil
}

// GetClientByID retrieves a client by ID
func GetClientByID(db *sql.DB, id int) (Client, error) {
	var client Client
	
	err := db.QueryRow(`
		SELECT id, ФИО, Адрес, Email, Логин
		FROM Клиенты
		WHERE id = $1
	`, id).Scan(&client.ID, &client.FullName, &client.Address, &client.Email, &client.Login)
	
	return client, err
}

// GetBreeds retrieves all breeds from the database
func GetBreeds(db *sql.DB) ([]Breed, error) {
	rows, err := db.Query(`
		SELECT id, Название
		FROM Породы
		ORDER BY Название
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var breeds []Breed
	for rows.Next() {
		var b Breed
		
		err := rows.Scan(&b.ID, &b.Name)
		if err != nil {
			return nil, err
		}
		
		breeds = append(breeds, b)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return breeds, nil
}

// GetAnimals retrieves animals from the database with optional filtering
func GetAnimals(db *sql.DB, breedID, vetID, ownerID *int) ([]Animal, error) {
	query := `
		SELECT ж.id, ж.Кличка, ж.Возраст, ж.Пол, ж.Порода_id, п.Название,
		       ж.Описание_экстерьера, ж.Ветеринар_id, с.ФИО, ж.Хозяин_id,
		       CASE WHEN ж.Хозяин_id IS NOT NULL THEN к.ФИО ELSE NULL END,
		       CASE WHEN р.Родители IS NOT NULL THEN р.Родители::text ELSE NULL END
		FROM Животные ж
		JOIN Породы п ON ж.Порода_id = п.id
		JOIN Сотрудники с ON ж.Ветеринар_id = с.id
		LEFT JOIN Клиенты к ON ж.Хозяин_id = к.id
		LEFT JOIN Родословная р ON ж.id = р.Животное_id
		WHERE 1=1
	`
	
	args := []interface{}{}
	argPos := 1
	
	if breedID != nil {
		query += fmt.Sprintf(" AND ж.Порода_id = $%d", argPos)
		args = append(args, *breedID)
		argPos++
	}
	
	if vetID != nil {
		query += fmt.Sprintf(" AND ж.Ветеринар_id = $%d", argPos)
		args = append(args, *vetID)
		argPos++
	}
	
	if ownerID != nil {
		query += fmt.Sprintf(" AND ж.Хозяин_id = $%d", argPos)
		args = append(args, *ownerID)
		argPos++
	}
	
	query += " ORDER BY ж.id"
	
	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var animals []Animal
	for rows.Next() {
		var a Animal
		var ancestry sql.NullString
		var ownerID sql.NullInt64
		var ownerName sql.NullString
		
		err := rows.Scan(
			&a.ID, &a.Name, &a.Age, &a.Gender, &a.BreedID, &a.BreedName,
			&a.Appearance, &a.VeterinarianID, &a.VetName, &ownerID, &ownerName, &ancestry,
		)
		if err != nil {
			return nil, err
		}
		
		if ownerID.Valid {
			id := int(ownerID.Int64)
			a.OwnerID = &id
		}
		
		if ownerName.Valid {
			a.OwnerName = ownerName.String
		}
		
		if ancestry.Valid {
			ancestryStr := ancestry.String
			a.Ancestry = &ancestryStr
		}
		
		animals = append(animals, a)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return animals, nil
}

// GetAnimalByID retrieves a single animal by ID
func GetAnimalByID(db *sql.DB, animalID int) (Animal, error) {
	var animal Animal
	var ancestry sql.NullString
	var ownerID sql.NullInt64
	var ownerName sql.NullString
	
	err := db.QueryRow(`
		SELECT ж.id, ж.Кличка, ж.Возраст, ж.Пол, ж.Порода_id, п.Название,
		       ж.Описание_экстерьера, ж.Ветеринар_id, с.ФИО, ж.Хозяин_id,
		       CASE WHEN ж.Хозяин_id IS NOT NULL THEN к.ФИО ELSE NULL END,
		       CASE WHEN р.Родители IS NOT NULL THEN р.Родители::text ELSE NULL END
		FROM Животные ж
		JOIN Породы п ON ж.Порода_id = п.id
		JOIN Сотрудники с ON ж.Ветеринар_id = с.id
		LEFT JOIN Клиенты к ON ж.Хозяин_id = к.id
		LEFT JOIN Родословная р ON ж.id = р.Животное_id
		WHERE ж.id = $1
	`, animalID).Scan(
		&animal.ID, &animal.Name, &animal.Age, &animal.Gender, &animal.BreedID, &animal.BreedName,
		&animal.Appearance, &animal.VeterinarianID, &animal.VetName, &ownerID, &ownerName, &ancestry,
	)
	
	if err != nil {
		return animal, err
	}
	
	if ownerID.Valid {
		id := int(ownerID.Int64)
		animal.OwnerID = &id
	}
	
	if ownerName.Valid {
		animal.OwnerName = ownerName.String
	}
	
	if ancestry.Valid {
		ancestryStr := ancestry.String
		animal.Ancestry = &ancestryStr
	}
	
	return animal, nil
}

// GetAnimalExhibitions retrieves exhibitions for a specific animal
func GetAnimalExhibitions(db *sql.DB, animalID int) ([]ExhibitionParticipation, error) {
	rows, err := db.Query(`
		SELECT уч.id, уч.Животное_id, уч.Выставка_id, в.Название, в.Место_проведения, в.Дата_проведения, уч.Награды
		FROM Участие_в_выставках уч
		JOIN Выставки в ON уч.Выставка_id = в.id
		WHERE уч.Животное_id = $1
		ORDER BY в.Дата_проведения DESC
	`, animalID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var participations []ExhibitionParticipation
	for rows.Next() {
		var p ExhibitionParticipation
		var awardsArray []byte
		var date time.Time
		
		err := rows.Scan(
			&p.ID, &p.AnimalID, &p.ExhibitionID, &p.ExhibitionName, &p.Location, &date, &awardsArray,
		)
		if err != nil {
			return nil, err
		}
		
		p.Date = date.Format("2006-01-02")
		
		// Parse awards array
		if awardsArray != nil {
			err = json.Unmarshal(awardsArray, &p.Awards)
			if err != nil {
				return nil, err
			}
		}
		
		participations = append(participations, p)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return participations, nil
}

// GetRequests retrieves requests with filtering options
func GetRequests(db *sql.DB, clientID *int, status *string) ([]Request, error) {
	query := `
		SELECT з.id, з.Клиент_id, к.ФИО, з.Порода_id, п.Название, 
		       з.Пол_животного, з.Дата_заявки, з.Состояние_заявки
		FROM Заявки з
		JOIN Клиенты к ON з.Клиент_id = к.id
		JOIN Породы п ON з.Порода_id = п.id
		WHERE 1=1
	`
	
	args := []interface{}{}
	argPos := 1
	
	if clientID != nil {
		query += fmt.Sprintf(" AND з.Клиент_id = $%d", argPos)
		args = append(args, *clientID)
		argPos++
	}
	
	if status != nil {
		query += fmt.Sprintf(" AND з.Состояние_заявки = $%d", argPos)
		args = append(args, *status)
		argPos++
	}
	
	query += " ORDER BY з.Дата_заявки DESC"
	
	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var requests []Request
	for rows.Next() {
		var r Request
		
		err := rows.Scan(
			&r.ID, &r.ClientID, &r.ClientName, &r.BreedID, &r.BreedName,
			&r.Gender, &r.Date, &r.Status,
		)
		if err != nil {
			return nil, err
		}
		
		requests = append(requests, r)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return requests, nil
}

// SearchAnimals searches for animals by name or breed
func SearchAnimals(db *sql.DB, query string) ([]Animal, error) {
	// Use the function from the provided schema
	rows, err := db.Query(`
		SELECT * FROM search_animals($1)
	`, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var animals []Animal
	for rows.Next() {
		var a Animal
		
		err := rows.Scan(&a.ID, &a.Name, &a.BreedName, &a.Age, &a.Gender)
		if err != nil {
			return nil, err
		}
		
		animals = append(animals, a)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return animals, nil
}

// GetPositions retrieves all positions
func GetPositions(db *sql.DB) ([]Position, error) {
	rows, err := db.Query(`
		SELECT id, Название, Оклад
		FROM Должности
		ORDER BY Название
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var positions []Position
	for rows.Next() {
		var p Position
		
		err := rows.Scan(&p.ID, &p.Name, &p.Salary)
		if err != nil {
			return nil, err
		}
		
		positions = append(positions, p)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return positions, nil
}

// GetVeterinarians retrieves all veterinarians
func GetVeterinarians(db *sql.DB) ([]Employee, error) {
	rows, err := db.Query(`
		SELECT с.id, с.ФИО
		FROM Сотрудники с
		JOIN Должности д ON с.Должность_id = д.id
		WHERE с.Роль = 'ветеринар' AND с.Статус = 'работает'
		ORDER BY с.ФИО
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var vets []Employee
	for rows.Next() {
		var e Employee
		
		err := rows.Scan(&e.ID, &e.FullName)
		if err != nil {
			return nil, err
		}
		
		vets = append(vets, e)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return vets, nil
}

// GetExhibitions retrieves all exhibitions
func GetExhibitions(db *sql.DB) ([]Exhibition, error) {
	rows, err := db.Query(`
		SELECT id, Название, Место_проведения, Дата_проведения
		FROM Выставки
		ORDER BY Дата_проведения DESC
	`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var exhibitions []Exhibition
	for rows.Next() {
		var e Exhibition
		
		err := rows.Scan(&e.ID, &e.Name, &e.Location, &e.Date)
		if err != nil {
			return nil, err
		}
		
		exhibitions = append(exhibitions, e)
	}

	if err = rows.Err(); err != nil {
		return nil, err
	}

	return exhibitions, nil
}
