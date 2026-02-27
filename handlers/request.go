package handlers

import (
	"database/sql"
	"net/http"
	"strconv"

	"pitomnik/middleware"
	"pitomnik/models"
)

// GetClientRequests returns requests for a client
func GetClientRequestsHandler(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get client ID from context
		clientID, ok := middleware.GetUserIDFromContext(r)
		if !ok {
			middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
			return
		}

		// Get requests
		requests, err := models.GetRequests(db, &clientID, nil)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving requests")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, requests)
	}
}

// GetRequestsByStatus returns requests filtered by status
func GetRequestsByStatus(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get status parameter
		status := r.URL.Query().Get("status")
		if status == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Status parameter is required")
			return
		}

		// Validate status
		if status != "в ожидании" && status != "удовлетворена" && status != "отклонена" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid status value")
			return
		}

		// Get requests
		requests, err := models.GetRequests(db, nil, &status)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving requests")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, requests)
	}
}

// GetMatchingAnimals returns animals that match a request
func GetMatchingAnimals(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get request ID
		requestIDStr := r.URL.Query().Get("request_id")
		if requestIDStr == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Request ID parameter is required")
			return
		}

		requestID, err := strconv.Atoi(requestIDStr)
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request ID")
			return
		}

		// Get request details
		var breedID int
		var gender string
		err = db.QueryRow(
			"SELECT Порода_id, Пол_животного FROM Заявки WHERE id = $1",
			requestID,
		).Scan(&breedID, &gender)
		if err != nil {
			if err == sql.ErrNoRows {
				middleware.RespondWithError(w, http.StatusNotFound, "Request not found")
			} else {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving request")
			}
			return
		}

		// Find matching animals (without owner)
		rows, err := db.Query(`
			SELECT ж.id, ж.Кличка, ж.Возраст, ж.Пол, п.Название
			FROM Животные ж
			JOIN Породы п ON ж.Порода_id = п.id
			WHERE ж.Порода_id = $1 AND ж.Пол = $2 AND ж.Хозяин_id IS NULL
		`, breedID, gender)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error finding matching animals")
			return
		}
		defer rows.Close()

		var animals []struct {
			ID        int    `json:"id"`
			Name      string `json:"name"`
			Age       int    `json:"age"`
			Gender    string `json:"gender"`
			BreedName string `json:"breed_name"`
		}

		for rows.Next() {
			var a struct {
				ID        int    `json:"id"`
				Name      string `json:"name"`
				Age       int    `json:"age"`
				Gender    string `json:"gender"`
				BreedName string `json:"breed_name"`
			}

			if err := rows.Scan(&a.ID, &a.Name, &a.Age, &a.Gender, &a.BreedName); err != nil {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error scanning animal data")
				return
			}

			animals = append(animals, a)
		}

		if err = rows.Err(); err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error processing animal data")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, animals)
	}
}
