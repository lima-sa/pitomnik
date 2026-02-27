package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/gorilla/mux"
	"golang.org/x/crypto/bcrypt"

	"pitomnik/middleware"
	"pitomnik/models"
)

// CreateEmployeeRequest represents employee creation data
type CreateEmployeeRequest struct {
	FullName   string  `json:"full_name"`
	Address    string  `json:"address"`
	PositionID int     `json:"position_id"`
	Bonus      float64 `json:"bonus"`
	Role       string  `json:"role"`
	Login      string  `json:"login"`
	Password   string  `json:"password"`
}

// UpdateEmployeeRequest represents employee update data
type UpdateEmployeeRequest struct {
	FullName   string  `json:"full_name"`
	Address    string  `json:"address"`
	PositionID int     `json:"position_id"`
	Bonus      float64 `json:"bonus"`
	Status     string  `json:"status"`
}

// CreatePositionRequest represents position creation data
type CreatePositionRequest struct {
	Name   string  `json:"name"`
	Salary float64 `json:"salary"`
}

// CreateBreedRequest represents breed creation data
type CreateBreedRequest struct {
	Name string `json:"name"`
}

// GetEmployees returns all employees
func GetEmployees(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		employees, err := models.GetEmployees(db)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving employees")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, employees)
	}
}

// CreateEmployee creates a new employee
func CreateEmployee(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req CreateEmployeeRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.FullName == "" || req.Address == "" || req.Login == "" || req.Password == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Missing required fields")
			return
		}

		// Hash password
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error processing request")
			return
		}

		// Get position name
		var positionName string
		err = db.QueryRow("SELECT Название FROM Должности WHERE id = $1", req.PositionID).Scan(&positionName)
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid position ID")
			return
		}

		// Use function from schema
		var result string
		err = db.QueryRow(
			"SELECT register_employee($1, $2, $3, $4, $5, $6, $7)",
			req.FullName, req.Address, req.Role, positionName, req.Bonus, req.Login, string(hashedPassword),
		).Scan(&result)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error creating employee: "+err.Error())
			return
		}

		if result != "Сотрудник успешно зарегистрирован" {
			middleware.RespondWithError(w, http.StatusConflict, result)
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]string{
			"message": "Employee created successfully",
		})
	}
}

// UpdateEmployee updates an existing employee
func UpdateEmployee(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		vars := mux.Vars(r)
		id, err := strconv.Atoi(vars["id"])
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid employee ID")
			return
		}

		var req UpdateEmployeeRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.FullName == "" || req.Address == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Missing required fields")
			return
		}

		// Check if employee exists
		var count int
		err = db.QueryRow("SELECT COUNT(*) FROM Сотрудники WHERE id = $1", id).Scan(&count)
		if err != nil || count == 0 {
			middleware.RespondWithError(w, http.StatusNotFound, "Employee not found")
			return
		}

		// Update employee
		_, err = db.Exec(`
			UPDATE Сотрудники 
			SET ФИО = $1, Адрес = $2, Должность_id = $3, Персональная_надбавка = $4, Статус = $5
			WHERE id = $6
		`, req.FullName, req.Address, req.PositionID, req.Bonus, req.Status, id)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error updating employee: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, map[string]string{
			"message": "Employee updated successfully",
		})
	}
}

// GetClients returns all clients
func GetClients(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		clients, err := models.GetClients(db)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving clients")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, clients)
	}
}

// GetPositions returns all positions
func GetPositions(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		positions, err := models.GetPositions(db)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving positions")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, positions)
	}
}

// CreatePosition creates a new position
func CreatePosition(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req CreatePositionRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.Name == "" || req.Salary <= 0 {
			middleware.RespondWithError(w, http.StatusBadRequest, "Missing required fields or invalid salary")
			return
		}

		// Use function from schema
		var result string
		err := db.QueryRow(
			"SELECT add_position($1, $2)",
			req.Name, req.Salary,
		).Scan(&result)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error creating position: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]string{
			"message": result,
		})
	}
}

// GetBreeds returns all breeds
func GetBreeds(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		breeds, err := models.GetBreeds(db)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving breeds")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, breeds)
	}
}

// CreateBreed creates a new breed
func CreateBreed(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req CreateBreedRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.Name == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Breed name is required")
			return
		}

		// Check if breed already exists
		var count int
		err := db.QueryRow("SELECT COUNT(*) FROM Породы WHERE Название = $1", req.Name).Scan(&count)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error checking breed")
			return
		}

		if count > 0 {
			middleware.RespondWithError(w, http.StatusConflict, "Breed already exists")
			return
		}

		// Create new breed
		_, err = db.Exec("INSERT INTO Породы (Название) VALUES ($1)", req.Name)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error creating breed: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]string{
			"message": "Breed created successfully",
		})
	}
}

// GetAllRequests returns all requests
func GetAllRequests(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get query parameters for filtering
		statusParam := r.URL.Query().Get("status")
		var statusPtr *string
		if statusParam != "" {
			statusPtr = &statusParam
		}

		requests, err := models.GetRequests(db, nil, statusPtr)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving requests")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, requests)
	}
}

// UpdateRequestStatus updates the status of a request
func UpdateRequestStatus(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		vars := mux.Vars(r)
		id, err := strconv.Atoi(vars["id"])
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request ID")
			return
		}

		var req struct {
			Status string `json:"status"`
		}
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate status
		if req.Status != "удовлетворена" && req.Status != "отклонена" && req.Status != "в ожидании" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid status value")
			return
		}

		// Update request status
		_, err = db.Exec(
			"UPDATE Заявки SET Состояние_заявки = $1 WHERE id = $2",
			req.Status, id,
		)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error updating request status: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, map[string]string{
			"message": "Request status updated successfully",
		})
	}
}
