package middleware

import (
	"context"
	"database/sql"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/dgrijalva/jwt-go"
)

// Claims represents the JWT claims
type Claims struct {
	UserID int    `json:"user_id"`
	Role   string `json:"role"`
	Login  string `json:"login"`
	jwt.StandardClaims
}

// User context keys
type contextKey string

const (
	UserIDKey    contextKey = "user_id"
	UserRoleKey  contextKey = "user_role"
	UserLoginKey contextKey = "user_login"
)

// Secret key for JWT signing
// In production, this should be securely stored and retrieved
const jwtKey = "animal_shelter_secret_key"

// AuthMiddleware checks JWT token for API routes
func AuthMiddleware(db *sql.DB, requiredRole string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Get token from cookie
			cookie, err := r.Cookie("token")
			if err != nil {
				// If no cookie, try Authorization header
				authHeader := r.Header.Get("Authorization")
				if authHeader == "" {
					http.Error(w, "Unauthorized: No token provided", http.StatusUnauthorized)
					return
				}

				// Parse the Bearer token
				bearerToken := strings.Split(authHeader, " ")
				if len(bearerToken) != 2 || bearerToken[0] != "Bearer" {
					http.Error(w, "Unauthorized: Invalid authorization format", http.StatusUnauthorized)
					return
				}

				// Validate token
				claims, valid := validateToken(bearerToken[1])
				if !valid {
					http.Error(w, "Unauthorized: Invalid token", http.StatusUnauthorized)
					return
				}

				// If a specific role is required, check it
				if requiredRole != "" && claims.Role != requiredRole && claims.Role != "admin" {
					http.Error(w, "Forbidden: Insufficient privileges", http.StatusForbidden)
					return
				}

				// Add user details to context
				ctx := context.WithValue(r.Context(), UserIDKey, claims.UserID)
				ctx = context.WithValue(ctx, UserRoleKey, claims.Role)
				ctx = context.WithValue(ctx, UserLoginKey, claims.Login)

				// Log entry to database
				logUserLogin(db, claims.Login, claims.Role)

				// Call the next handler with the enhanced context
				next.ServeHTTP(w, r.WithContext(ctx))
				return
			}

			// Validate token from cookie
			claims, valid := validateToken(cookie.Value)
			if !valid {
				http.Error(w, "Unauthorized: Invalid token", http.StatusUnauthorized)
				return
			}

			// If a specific role is required, check it
			if requiredRole != "" && claims.Role != requiredRole && claims.Role != "admin" {
				http.Error(w, "Forbidden: Insufficient privileges", http.StatusForbidden)
				return
			}

			// Add user details to context
			ctx := context.WithValue(r.Context(), UserIDKey, claims.UserID)
			ctx = context.WithValue(ctx, UserRoleKey, claims.Role)
			ctx = context.WithValue(ctx, UserLoginKey, claims.Login)

			// Log entry to database
			logUserLogin(db, claims.Login, claims.Role)

			// Call the next handler with the enhanced context
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// TemplateAuthMiddleware checks JWT token for template routes
func TemplateAuthMiddleware(db *sql.DB, requiredRole string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Get token from cookie
			cookie, err := r.Cookie("token")
			if err != nil {
				// Redirect to login page
				http.Redirect(w, r, "/login", http.StatusSeeOther)
				return
			}

			// Validate token
			claims, valid := validateToken(cookie.Value)
			if !valid {
				// Clear invalid cookie
				http.SetCookie(w, &http.Cookie{
					Name:     "token",
					Value:    "",
					Path:     "/",
					Expires:  time.Now().Add(-1 * time.Hour),
					HttpOnly: true,
				})
				http.Redirect(w, r, "/login", http.StatusSeeOther)
				return
			}

			// If a specific role is required, check it
			if requiredRole != "" && claims.Role != requiredRole && claims.Role != "admin" {
				http.Redirect(w, r, "/", http.StatusSeeOther)
				return
			}

			// Add user details to context
			ctx := context.WithValue(r.Context(), UserIDKey, claims.UserID)
			ctx = context.WithValue(ctx, UserRoleKey, claims.Role)
			ctx = context.WithValue(ctx, UserLoginKey, claims.Login)

			// Log entry to database
			logUserLogin(db, claims.Login, claims.Role)

			// Call the next handler with the enhanced context
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// CreateToken generates a JWT token
func CreateToken(userID int, role, login string) (string, error) {
	// Set expiration time
	expirationTime := time.Now().Add(24 * time.Hour)

	// Create claims
	claims := &Claims{
		UserID: userID,
		Role:   role,
		Login:  login,
		StandardClaims: jwt.StandardClaims{
			ExpiresAt: expirationTime.Unix(),
		},
	}

	// Create token with claims
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)

	// Sign the token with the secret key
	tokenString, err := token.SignedString([]byte(jwtKey))
	if err != nil {
		return "", err
	}

	return tokenString, nil
}

// validateToken validates a JWT token and returns the claims
func validateToken(tokenString string) (*Claims, bool) {
	claims := &Claims{}

	// Parse the token
	token, err := jwt.ParseWithClaims(tokenString, claims, func(token *jwt.Token) (interface{}, error) {
		// Validate signing method
		if _, ok := token.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, fmt.Errorf("unexpected signing method: %v", token.Header["alg"])
		}
		return []byte(jwtKey), nil
	})

	// Return false if there was an error or if the token is invalid
	if err != nil || !token.Valid {
		return nil, false
	}

	return claims, true
}

// GetUserIDFromContext extracts user ID from the request context
func GetUserIDFromContext(r *http.Request) (int, bool) {
	userID, ok := r.Context().Value(UserIDKey).(int)
	return userID, ok
}

// GetUserRoleFromContext extracts user role from the request context
func GetUserRoleFromContext(r *http.Request) (string, bool) {
	role, ok := r.Context().Value(UserRoleKey).(string)
	return role, ok
}

// RespondWithError sends a JSON error response
func RespondWithError(w http.ResponseWriter, code int, message string) {
	RespondWithJSON(w, code, map[string]string{"error": message})
}

// RespondWithJSON sends a JSON response
func RespondWithJSON(w http.ResponseWriter, code int, payload interface{}) {
	response, _ := json.Marshal(payload)
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	w.Write(response)
}

// logUserLogin logs user login to database
func logUserLogin(db *sql.DB, login, userType string) {
	_, err := db.Exec(
		"INSERT INTO Логи_входов (Логин, Тип_пользователя) VALUES ($1, $2)",
		login, userType,
	)
	if err != nil {
		// Just log the error, don't interrupt the request
		fmt.Printf("Error logging user login: %v\n", err)
	}
}
