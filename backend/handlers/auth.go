package handlers

import (
	"database/sql"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
	"manage-docker/backend/db"
	"manage-docker/backend/models"
)

var jwtSecret = []byte("manage-docker-secret-key-change-in-production")

type AuthHandler struct{}

func NewAuthHandler() *AuthHandler {
	return &AuthHandler{}
}

func generateToken(username string, role string) (string, error) {
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{
		"username": username,
		"role":     role,
		"exp":      time.Now().Add(time.Hour * 24).Unix(),
	})
	return token.SignedString(jwtSecret)
}

func (h *AuthHandler) HasUsers(c *gin.Context) {
	var count int
	err := db.DB.QueryRow("SELECT COUNT(*) FROM users").Scan(&count)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"success": false, "message": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"success": true, "hasUsers": count > 0})
}

func (h *AuthHandler) Setup(c *gin.Context) {
	var count int
	err := db.DB.QueryRow("SELECT COUNT(*) FROM users").Scan(&count)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.AuthResponse{Success: false, Message: err.Error()})
		return
	}
	if count > 0 {
		c.JSON(http.StatusForbidden, models.AuthResponse{Success: false, Message: "setup already completed"})
		return
	}

	var req models.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.AuthResponse{Success: false, Message: err.Error()})
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.AuthResponse{Success: false, Message: "failed to hash password"})
		return
	}

	_, err = db.DB.Exec("INSERT INTO users (username, password, role) VALUES (?, ?, ?)", req.Username, string(hashedPassword), "superadmin")
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.AuthResponse{Success: false, Message: "failed to create user"})
		return
	}

	token, err := generateToken(req.Username, "superadmin")
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.AuthResponse{Success: false, Message: "failed to generate token"})
		return
	}

	c.JSON(http.StatusOK, models.AuthResponse{
		Success: true,
		Message: "setup completed",
		Token:   token,
		User:    &models.User{Username: req.Username, Role: "superadmin"},
	})
}

func (h *AuthHandler) Login(c *gin.Context) {
	var req models.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.AuthResponse{Success: false, Message: err.Error()})
		return
	}

	var storedPassword string
	var userID int
	var role string
	err := db.DB.QueryRow("SELECT id, password, role FROM users WHERE username = ?", req.Username).Scan(&userID, &storedPassword, &role)
	if err != nil {
		if err == sql.ErrNoRows {
			c.JSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "invalid username or password"})
			return
		}
		c.JSON(http.StatusInternalServerError, models.AuthResponse{Success: false, Message: "database error"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(storedPassword), []byte(req.Password)); err != nil {
		c.JSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "invalid username or password"})
		return
	}

	token, err := generateToken(req.Username, role)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.AuthResponse{Success: false, Message: "failed to generate token"})
		return
	}

	c.JSON(http.StatusOK, models.AuthResponse{
		Success: true,
		Message: "login successful",
		Token:   token,
		User:    &models.User{ID: userID, Username: req.Username, Role: role},
	})
}

func (h *AuthHandler) Me(c *gin.Context) {
	username, _ := c.Get("username")
	role, _ := c.Get("role")
	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: gin.H{"username": username, "role": role}})
}

// --- User Management (superadmin only) ---

func (h *AuthHandler) ListUsers(c *gin.Context) {
	rows, err := db.DB.Query("SELECT id, username, role, port_start, port_end FROM users ORDER BY id")
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}
	defer rows.Close()

	users := []models.User{}
	for rows.Next() {
		var u models.User
		if err := rows.Scan(&u.ID, &u.Username, &u.Role, &u.PortStart, &u.PortEnd); err != nil {
			continue
		}
		users = append(users, u)
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Data: users})
}

func (h *AuthHandler) CreateUser(c *gin.Context) {
	var req models.CreateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: "failed to hash password"})
		return
	}

	res, err := db.DB.Exec(
		"INSERT INTO users (username, password, role, port_start, port_end) VALUES (?, ?, ?, ?, ?)",
		req.Username, string(hashedPassword), "user", req.PortStart, req.PortEnd,
	)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: "failed to create user: " + err.Error()})
		return
	}

	id, _ := res.LastInsertId()
	c.JSON(http.StatusOK, models.APIResponse{
		Success: true,
		Message: "user created",
		Data:    &models.User{ID: int(id), Username: req.Username, Role: "user", PortStart: req.PortStart, PortEnd: req.PortEnd},
	})
}

func (h *AuthHandler) UpdateUser(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "invalid user id"})
		return
	}

	// Prevent demoting the last superadmin
	var currentRole string
	err = db.DB.QueryRow("SELECT role FROM users WHERE id = ?", id).Scan(&currentRole)
	if err != nil {
		c.JSON(http.StatusNotFound, models.APIResponse{Success: false, Message: "user not found"})
		return
	}

	var req models.UpdateUserRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	// If changing role, validate
	if req.Role != "" && req.Role != currentRole {
		if currentRole == "superadmin" {
			var superadminCount int
			db.DB.QueryRow("SELECT COUNT(*) FROM users WHERE role = 'superadmin'").Scan(&superadminCount)
			if superadminCount <= 1 {
				c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "cannot demote the last superadmin"})
				return
			}
		}
		_, err = db.DB.Exec("UPDATE users SET role = ? WHERE id = ?", req.Role, id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
			return
		}
	}

	if req.Password != "" {
		hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
		if err != nil {
			c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: "failed to hash password"})
			return
		}
		_, err = db.DB.Exec("UPDATE users SET password = ?, port_start = ?, port_end = ? WHERE id = ?",
			string(hashedPassword), req.PortStart, req.PortEnd, id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
			return
		}
	} else if req.Role == "" {
		_, err = db.DB.Exec("UPDATE users SET port_start = ?, port_end = ? WHERE id = ?",
			req.PortStart, req.PortEnd, id)
		if err != nil {
			c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
			return
		}
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: "user updated"})
}

func (h *AuthHandler) DeleteUser(c *gin.Context) {
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: "invalid user id"})
		return
	}

	// Prevent deleting superadmin
	var role string
	err = db.DB.QueryRow("SELECT role FROM users WHERE id = ?", id).Scan(&role)
	if err != nil {
		c.JSON(http.StatusNotFound, models.APIResponse{Success: false, Message: "user not found"})
		return
	}
	if role == "superadmin" {
		c.JSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "cannot delete superadmin"})
		return
	}

	_, err = db.DB.Exec("DELETE FROM users WHERE id = ?", id)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: "user deleted"})
}

func (h *AuthHandler) ChangePassword(c *gin.Context) {
	username, _ := c.Get("username")
	usernameStr, _ := username.(string)

	var req struct {
		OldPassword string `json:"oldPassword" binding:"required"`
		NewPassword string `json:"newPassword" binding:"required,min=6"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	var storedPassword string
	err := db.DB.QueryRow("SELECT password FROM users WHERE username = ?", usernameStr).Scan(&storedPassword)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: "database error"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(storedPassword), []byte(req.OldPassword)); err != nil {
		c.JSON(http.StatusUnauthorized, models.APIResponse{Success: false, Message: "incorrect old password"})
		return
	}

	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: "failed to hash password"})
		return
	}

	_, err = db.DB.Exec("UPDATE users SET password = ? WHERE username = ?", string(hashedPassword), usernameStr)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.APIResponse{Success: false, Message: err.Error()})
		return
	}

	c.JSON(http.StatusOK, models.APIResponse{Success: true, Message: "password changed"})
}
