package handlers

import (
	"database/sql"
	"html/template"
	"net/http"
	"strconv"
	"time"

	"github.com/gorilla/mux"

	"pitomnik/models"
)

// GenerateAnimalCertificate generates a certificate for an animal
func GenerateAnimalCertificate(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		vars := mux.Vars(r)
		id, err := strconv.Atoi(vars["id"])
		if err != nil {
			http.Error(w, "Invalid animal ID", http.StatusBadRequest)
			return
		}

		// Get animal data
		animal, err := models.GetAnimalByID(db, id)
		if err != nil {
			if err == sql.ErrNoRows {
				http.Error(w, "Animal not found", http.StatusNotFound)
			} else {
				http.Error(w, "Error retrieving animal data", http.StatusInternalServerError)
			}
			return
		}

		// Get exhibitions data
		exhibitions, err := models.GetAnimalExhibitions(db, id)
		if err != nil {
			http.Error(w, "Error retrieving exhibition data", http.StatusInternalServerError)
			return
		}

		// Get current date
		currentDate := time.Now().Format("02.01.2006")

		// Prepare data for template
		data := struct {
			Animal      models.Animal
			Exhibitions []models.ExhibitionParticipation
			Date        string
			CertID      string
		}{
			Animal:      animal,
			Exhibitions: exhibitions,
			Date:        currentDate,
			CertID:      "CERT-" + strconv.Itoa(animal.ID) + "-" + time.Now().Format("20060102"),
		}

		// Parse template
		tmpl, err := template.ParseFiles("templates/certificate/animal.html")
		if err != nil {
			http.Error(w, "Error loading certificate template", http.StatusInternalServerError)
			return
		}

		// Set content type
		w.Header().Set("Content-Type", "text/html")

		// Execute template
		if err := tmpl.Execute(w, data); err != nil {
			http.Error(w, "Error generating certificate", http.StatusInternalServerError)
			return
		}
	}
}
