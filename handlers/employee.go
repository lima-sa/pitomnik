package handlers

import (
	"database/sql"
	"net/http"
	"strconv"

	"pitomnik/middleware"
	"pitomnik/models"
)

// GetVeterinarians returns all veterinarians
func GetVeterinarians(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		vets, err := models.GetVeterinarians(db)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving veterinarians")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, vets)
	}
}

// GetEmployeeSalary returns the calculated salary for an employee
func GetEmployeeSalary(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get employee ID
		employeeIDStr := r.URL.Query().Get("id")
		if employeeIDStr == "" {
			middleware.RespondWithError(w, http.StatusBadRequest, "Employee ID parameter is required")
			return
		}

		employeeID, err := strconv.Atoi(employeeIDStr)
		if err != nil {
			middleware.RespondWithError(w, http.StatusBadRequest, "Invalid employee ID")
			return
		}

		// Use function from schema
		var salary float64
		err = db.QueryRow("SELECT calc_salary($1)", employeeID).Scan(&salary)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error calculating salary")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, map[string]float64{
			"salary": salary,
		})
	}
}

// GetAnimalsForVeterinarian returns animals assigned to a veterinarian
func GetAnimalsForVeterinarian(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// Get veterinarian ID from request or from context (if self)
		vetIDStr := r.URL.Query().Get("id")

		var vetID int
		var err error

		if vetIDStr == "" || vetIDStr == "self" {
			// Get vet ID from context (logged-in user)
			userID, ok := middleware.GetUserIDFromContext(r)
			if !ok {
				middleware.RespondWithError(w, http.StatusUnauthorized, "Unauthorized")
				return
			}
			vetID = userID
		} else {
			vetID, err = strconv.Atoi(vetIDStr)
			if err != nil {
				middleware.RespondWithError(w, http.StatusBadRequest, "Invalid veterinarian ID")
				return
			}
		}

		// Get animals for veterinarian
		animals, err := models.GetAnimals(db, nil, &vetID, nil)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving animals")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, animals)
	}
}

// GetExhibitions returns all exhibitions
func GetExhibitions(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		exhibitions, err := models.GetExhibitions(db)
		if err != nil {
			middleware.RespondWithError(w, http.StatusInternalServerError, "Error retrieving exhibitions")
			return
		}

		middleware.RespondWithJSON(w, http.StatusOK, exhibitions)
	}
}
