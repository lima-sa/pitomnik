package handlers

import (
	"database/sql"
	"encoding/json"
	"html/template"
	"net/http"
	"time"

	"golang.org/x/crypto/bcrypt"

	"pitomnik/middleware"
	"pitomnik/models"
)

// LoginRequest represents login request data
type LoginRequest struct {
	Login    string `json:"login"`
	Password string `json:"password"`
	UserType string `json:"user_type"` // "client" or "employee"
}

// RegisterClientRequest represents client registration data
type RegisterClientRequest struct {
	FullName string `json:"full_name"`
	Address  string `json:"address"`
	Email    string `json:"email"`
	Login    string `json:"login"`
	Password string `json:"password"`
}

// Login handles user authentication
func Login(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req LoginRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Client login
		if req.UserType == "client" {
			var client models.Client
			var hashedPassword string

			err := db.QueryRow(
				"SELECT id, ФИО, Пароль FROM Клиенты WHERE Логин = $1",
				req.Login,
			).Scan(&client.ID, &client.FullName, &hashedPassword)

			if err != nil {
				middleware.RespondWithError(w, http.StatusUnauthorized, "Invalid login credentials")
				return
			}

			// Compare passwords
			if err := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(req.Password)); err != nil {
				middleware.RespondWithError(w, http.StatusUnauthorized, "Invalid login credentials")
				return
			}

			// Create JWT token
			token, err := middleware.CreateToken(client.ID, "client", req.Login)
			if err != nil {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error generating token")
				return
			}

			// Set cookie
			http.SetCookie(w, &http.Cookie{
				Name:     "token",
				Value:    token,
				Path:     "/",
				Expires:  time.Now().Add(24 * time.Hour),
				HttpOnly: true,
			})

			// Return user info
			response := models.LoginResponse{
				ID:       client.ID,
				FullName: client.FullName,
				Role:     "client",
				Token:    token,
			}

			// Log the login
			_, err = db.Exec(
				"INSERT INTO Логи_входов (Логин, Тип_пользователя) VALUES ($1, $2)",
				req.Login, "client",
			)
			if err != nil {
				// Just log the error, don't interrupt the login process
				http.Error(w, "Logging error: "+err.Error(), http.StatusInternalServerError)
				return
			}

			middleware.RespondWithJSON(w, http.StatusOK, response)
			return
		}

		// Employee or admin login
		var employee models.Employee
		var hashedPassword string

		err := db.QueryRow(
			"SELECT id, ФИО, Пароль, Роль FROM Сотрудники WHERE Логин = $1 AND Статус = 'работает'",
			req.Login,
		).Scan(&employee.ID, &employee.FullName, &hashedPassword, &employee.Role)

		if err != nil {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Invalid login credentials or inactive account")
			return
		}

		// Compare passwords
		if err := bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(req.Password)); err != nil {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Invalid login credentials")
			return
		}

		// Create JWT token
		token, err := middleware.CreateToken(employee.ID, employee.Role, req.Login)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error generating token")
			return
		}

		// Set cookie
		http.SetCookie(w, &http.Cookie{
			Name:     "token",
			Value:    token,
			Path:     "/",
			Expires:  time.Now().Add(24 * time.Hour),
			HttpOnly: true,
		})

		// Return user info
		response := models.LoginResponse{
			ID:       employee.ID,
			FullName: employee.FullName,
			Role:     employee.Role,
			Token:    token,
		}

		// Log the login
		_, err = db.Exec(
			"INSERT INTO Логи_входов (Логин, Тип_пользователя) VALUES ($1, $2)",
			req.Login, employee.Role,
		)
		if err != nil {
			// Just log the error, don't interrupt the login process
			http.Error(w, "Logging error: "+err.Error(), http.StatusInternalServerError)
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, response)
	}
}

// RegisterClient handles client registration
func RegisterClient(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var req RegisterClientRequest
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

		// Use function from schema
		var result string
		err = db.QueryRow(
			"SELECT register_client($1, $2, $3, $4, $5)",
			req.FullName, req.Address, req.Login, string(hashedPassword), req.Email,
		).Scan(&result)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Registration failed")
			return
		}

		if result != "Регистрация прошла успешно" {
			middleware.RespondWithError(w, http.StatusConflict, result)
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]string{
			"message": "Client registered successfully",
		})
	}
}

// Logout handles user logout
func Logout(w http.ResponseWriter, r *http.Request) {
	// Clear the cookie
	http.SetCookie(w, &http.Cookie{
		Name:     "token",
		Value:    "",
		Path:     "/",
		Expires:  time.Now().Add(-1 * time.Hour),
		HttpOnly: true,
	})

	middleware.RespondWithJSON(w, http.StatusOK, map[string]string{
		"message": "Logged out successfully",
	})
}

// ServeTemplate renders HTML templates
func ServeTemplate(tmplName string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		tmpl, err := template.ParseFiles("templates/" + tmplName)
		if err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
			return
		}

		// Get user info from context if available
		userID, userIDOK := middleware.GetUserIDFromContext(r)
		userRole, userRoleOK := middleware.GetUserRoleFromContext(r)

		data := map[string]interface{}{
			"LoggedIn": userIDOK && userRoleOK,
			"UserID":   userID,
			"UserRole": userRole,
		}

		if err := tmpl.Execute(w, data); err != nil {
			http.Error(w, err.Error(), http.StatusInternalServerError)
		}
	}
}
