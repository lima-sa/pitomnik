package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/gorilla/mux"

	"pitomnik/middleware"
	"pitomnik/models"
)

// CreateAnimalRequest represents animal creation data
type CreateAnimalRequest struct {
	Name           string  `json:"name"`
	Age            int     `json:"age"`
	Gender         string  `json:"gender"`
	BreedID        int     `json:"breed_id"`
	Appearance     string  `json:"appearance"`
	VeterinarianID int     `json:"veterinarian_id"`
	OwnerID        *int    `json:"owner_id"`
	Ancestry       *string `json:"ancestry"`
}

// UpdateAnimalRequest represents animal update data
type UpdateAnimalRequest struct {
	Name           string `json:"name"`
	Age            int    `json:"age"`
	Gender         string `json:"gender"`
	BreedID        int    `json:"breed_id"`
	Appearance     string `json:"appearance"`
	VeterinarianID int    `json:"veterinarian_id"`
	OwnerID        *int   `json:"owner_id"`
}

// AddExhibitionRequest represents exhibition participation data
type AddExhibitionRequest struct {
	ExhibitionID int      `json:"exhibition_id"`
	Awards       []string `json:"awards"`
}

// GetAnimals returns a list of animals with optional filtering
func GetAnimals(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Parse query parameters for filtering
		breedIDStr := r.URL.Query().Get("breed_id")
		vetIDStr := r.URL.Query().Get("vet_id")

		var breedIDPtr, vetIDPtr *int

		if breedIDStr != "" {
			breedID, err := strconv.Atoi(breedIDStr)
			if err == nil {
				breedIDPtr = &breedID
			}
		}

		if vetIDStr != "" {
			vetID, err := strconv.Atoi(vetIDStr)
			if err == nil {
				vetIDPtr = &vetID
			}
		}

		// Get animals
		animals, err := models.GetAnimals(db, breedIDPtr, vetIDPtr, nil)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving animals")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, animals)
	}
}

// GetAnimal returns a specific animal by ID
func GetAnimal(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		vars := mux.Vars(r)
		id, err := strconv.Atoi(vars["id"])
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid animal ID")
			return
		}

		// Get animal
		animal, err := models.GetAnimalByID(db, id)
		if err != nil {
			if err == sql.ErrNoRows {
				middleware.RespondWithError(w, http.StatusNotFound, "Animal not found")
			} else {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving animal")
			}
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, animal)
	}
}

// CreateAnimal creates a new animal
func CreateAnimal(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Verify user is admin or veterinarian
		userRole, ok := middleware.GetUserRoleFromContext(r)
		if !ok || (userRole != "admin" && userRole != "ветеринар") {
			middleware.RespondWithError(w, http.StatusForbidden, "Insufficient privileges")
			return
		}

		var req CreateAnimalRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.Name == "" || req.Gender == "" || req.BreedID <= 0 || req.VeterinarianID <= 0 {
			middleware.RespondWithError(w, http.StatusBadRequest, "Required fields missing or invalid")
			return
		}

		// Start transaction
		tx, err := db.Begin()
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error starting transaction")
			return
		}
		defer tx.Rollback()

		// Create animal
		var animalID int
		err = tx.QueryRow(`
			INSERT INTO Животные (Кличка, Возраст, Пол, Порода_id, Описание_экстерьера, Ветеринар_id, Хозяин_id)
			VALUES ($1, $2, $3, $4, $5, $6, $7)
			RETURNING id
		`, req.Name, req.Age, req.Gender, req.BreedID, req.Appearance, req.VeterinarianID, req.OwnerID).Scan(&animalID)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error creating animal: "+err.Error())
			return
		}

		// Add ancestry if provided
		if req.Ancestry != nil && *req.Ancestry != "" {
			_, err = tx.Exec(
				"INSERT INTO Родословная (Животное_id, Родители) VALUES ($1, $2::jsonb)",
				animalID, *req.Ancestry,
			)
			if err != nil {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error adding ancestry: "+err.Error())
				return
			}
		}

		// If owner is provided, create transfer record
		if req.OwnerID != nil {
			_, err = tx.Exec(
				"INSERT INTO Передача_животного (Животное_id, Клиент_id) VALUES ($1, $2)",
				animalID, *req.OwnerID,
			)
			if err != nil {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error recording transfer: "+err.Error())
				return
			}
		}

		// Commit transaction
		if err = tx.Commit(); err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error committing transaction")
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]interface{}{
			"message": "Animal created successfully",
			"id":      animalID,
		})
	}
}

// UpdateAnimal updates an existing animal
func UpdateAnimal(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Verify user is admin or veterinarian
		userRole, ok := middleware.GetUserRoleFromContext(r)
		if !ok || (userRole != "admin" && userRole != "ветеринар") {
			middleware.RespondWithError(w, http.StatusForbidden, "Insufficient privileges")
			return
		}

		vars := mux.Vars(r)
		id, err := strconv.Atoi(vars["id"])
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid animal ID")
			return
		}

		var req UpdateAnimalRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.Name == "" || req.Gender == "" || req.BreedID <= 0 || req.VeterinarianID <= 0 {
			middleware.RespondWithError(w, http.StatusBadRequest, "Required fields missing or invalid")
			return
		}

		// Start transaction
		tx, err := db.Begin()
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error starting transaction")
			return
		}
		defer tx.Rollback()

		// Get current owner ID
		var currentOwnerID sql.NullInt64
		err = tx.QueryRow("SELECT Хозяин_id FROM Животные WHERE id = $1", id).Scan(&currentOwnerID)
		if err != nil {
			if err == sql.ErrNoRows {
				middleware.RespondWithError(w, http.StatusNotFound, "Animal not found")
			} else {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving animal")
			}
			return
		}

		// Update animal
		_, err = tx.Exec(`
			UPDATE Животные 
			SET Кличка = $1, Возраст = $2, Пол = $3, Порода_id = $4, 
			    Описание_экстерьера = $5, Ветеринар_id = $6, Хозяин_id = $7
			WHERE id = $8
		`, req.Name, req.Age, req.Gender, req.BreedID, req.Appearance, req.VeterinarianID, req.OwnerID, id)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error updating animal: "+err.Error())
			return
		}

		// If owner changed, create transfer record
		if req.OwnerID != nil &&
			(!currentOwnerID.Valid || currentOwnerID.Int64 != int64(*req.OwnerID)) {
			_, err = tx.Exec(
				"INSERT INTO Передача_животного (Животное_id, Клиент_id) VALUES ($1, $2)",
				id, *req.OwnerID,
			)
			if err != nil {
				middleware.RespondWithError(w, http.StatusInternalServerError, "Error recording transfer: "+err.Error())
				return
			}
		}

		// Commit transaction
		if err = tx.Commit(); err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error committing transaction")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, map[string]string{
			"message": "Animal updated successfully",
		})
	}
}

// SearchAnimals searches for animals by name or breed
func SearchAnimals(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		query := r.URL.Query().Get("q")
		if query == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Search query is required")
			return
		}

		// Use function from schema
		animals, err := models.SearchAnimals(db, query)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error searching animals")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, animals)
	}
}

// GetAnimalExhibitions returns exhibitions for a specific animal
func GetAnimalExhibitions(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		vars := mux.Vars(r)
		id, err := strconv.Atoi(vars["id"])
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid animal ID")
			return
		}

		exhibitions, err := models.GetAnimalExhibitions(db, id)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving exhibitions")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, exhibitions)
	}
}

// AddAnimalExhibition adds an exhibition participation record for an animal
func AddAnimalExhibition(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Verify user is admin or veterinarian
		userRole, ok := middleware.GetUserRoleFromContext(r)
		if !ok || (userRole != "admin" && userRole != "ветеринар") {
			middleware.RespondWithError(w, http.StatusForbidden, "Insufficient privileges")
			return
		}

		vars := mux.Vars(r)
		animalID, err := strconv.Atoi(vars["id"])
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid animal ID")
			return
		}

		var req AddExhibitionRequest
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid request payload")
			return
		}

		// Validate input
		if req.ExhibitionID <= 0 {
			middleware.RespondWithError(w, http.StatusBadRequest, "Exhibition ID is required")
			return
		}

		// Convert awards to JSON array
		awardsJSON, err := json.Marshal(req.Awards)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error processing awards")
			return
		}

		// Add exhibition participation
		var id int
		err = db.QueryRow(`
			INSERT INTO Участие_в_выставках (Животное_id, Выставка_id, Награды)
			VALUES ($1, $2, $3)
			RETURNING id
		`, animalID, req.ExhibitionID, awardsJSON).Scan(&id)

		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error recording exhibition participation: "+err.Error())
			return
		}

		middleware.RespondWithJSON(w, http.StatusCreated, map[string]interface{}{
			"message": "Exhibition participation recorded successfully",
			"id":      id,
		})
	}
}
