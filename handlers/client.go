package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"time"

	"pitomnik/middleware"
	"pitomnik/models"
)

// UpdateClientProfileRequest represents client profile update data
type UpdateClientProfileRequest struct {
	FullName string `json:"full_name"`
	Address  string `json:"address"`
	Email    string `json:"email"`
}

// CreateRequestRequest represents client request creation data
type CreateRequestRequest struct {
	BreedID int    `json:"breed_id"`
	Gender  string `json:"gender"`
}

// GetClientProfile returns the client's profile
func GetClientProfile(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get client ID from context
		clientID, ok := middleware.GetUserIDFromContext(r)
		if !ok {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
			return
		}

		// Get client profile
		client, err := models.GetClientByID(db, clientID)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving client profile")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, client)
	}
}

// UpdateClientProfile updates the client's profile
func UpdateClientProfile(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get client ID from context
		clientID, ok := middleware.GetUserIDFromContext(r)
		if !ok {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
			return
		}

		var req UpdateClientProfileRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.FullName == "" || req.Address == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Full name and address are required")
			return
		}

		// Use function from schema
		_, err := db.Exec(
			"SELECT update_client_profile($1, $2, $3, $4)",
			clientID, req.FullName, req.Address, req.Email,
		)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error updating profile: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, map[string]string{
			"message": "Profile updated successfully",
		})
	}
}

// GetClientRequests returns the client's requests
func GetClientRequests(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get client ID from context
		clientID, ok := middleware.GetUserIDFromContext(r)
		if !ok {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
			return
		}

		// Use function from schema
		rows, err := db.Query("SELECT * FROM get_client_requests($1)", clientID)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving requests")
			return
		}
		defer rows.Close()

		var requests []struct {
			ID     int       `json:"id"`
			Breed  string    `json:"breed"`
			Gender string    `json:"gender"`
			Date   time.Time `json:"date"`
			Status string    `json:"status"`
		}

		for rows.Next() {
			var r struct {
				ID     int       `json:"id"`
				Breed  string    `json:"breed"`
				Gender string    `json:"gender"`
				Date   time.Time `json:"date"`
				Status string    `json:"status"`
			}

			if err := rows.Scan(&r.ID, &r.Breed, &r.Gender, &r.Date, &r.Status); err != nil {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error scanning requests")
				return
			}

			requests = append(requests, r)
		}

		middleware.RespondWithJSON(w, http.StatusOK, requests)
	}
}

// CreateRequest creates a new client request
func CreateRequest(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get client ID from context
		clientID, ok := middleware.GetUserIDFromContext(r)
		if !ok {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
			return
		}

		var req CreateRequestRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.BreedID <= 0 || (req.Gender != "мужской" && req.Gender != "женский") {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid breed ID or gender")
			return
		}

		// Use function from schema
		var result string
		err := db.QueryRow(
			"SELECT submit_request($1, $2, $3)",
			clientID, req.BreedID, req.Gender,
		).Scan(&result)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error creating request: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]string{
			"message": result,
		})
	}
}

// GetClientAnimals returns animals owned by the client
func GetClientAnimals(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get client ID from context
		clientID, ok := middleware.GetUserIDFromContext(r)
		if !ok {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
			return
		}

		// Get client's animals
		animals, err := models.GetAnimals(db, nil, nil, &clientID)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving animals")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, animals)
	}
}
