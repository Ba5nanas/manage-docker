package middleware

import (
	"database/sql"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
	"manage-docker/backend/db"
	"manage-docker/backend/models"
)

var jwtSecret = []byte("manage-docker-secret-key-change-in-production")

func JWTAuth() gin.HandlerFunc {
	return func(c *gin.Context) {
		authHeader := c.GetHeader("Authorization")
		if authHeader == "" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "missing authorization header"})
			return
		}

		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) != 2 || strings.ToLower(parts[0]) != "bearer" {
			c.AbortWithStatusJSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "invalid authorization header format"})
			return
		}

		tokenStr := parts[1]
		token, err := jwt.Parse(tokenStr, func(token *jwt.Token) (interface{}, error) {
			return jwtSecret, nil
		})
		if err != nil || !token.Valid {
			c.AbortWithStatusJSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "invalid or expired token"})
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "invalid token claims"})
			return
		}

		username, ok := claims["username"].(string)
		if !ok {
			c.AbortWithStatusJSON(http.StatusUnauthorized, models.AuthResponse{Success: false, Message: "invalid token claims"})
			return
		}

		role, _ := claims["role"].(string)

		c.Set("username", username)
		c.Set("role", role)
		c.Next()
	}
}

func RequireRole(roles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		role, exists := c.Get("role")
		if !exists {
			c.AbortWithStatusJSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "access denied: no role"})
			return
		}
		roleStr, ok := role.(string)
		if !ok {
			c.AbortWithStatusJSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "access denied: invalid role"})
			return
		}
		for _, r := range roles {
			if r == roleStr {
				c.Next()
				return
			}
		}
		c.AbortWithStatusJSON(http.StatusForbidden, models.APIResponse{Success: false, Message: "access denied: insufficient privileges"})
	}
}

func GetCurrentUser(c *gin.Context) (*models.User, error) {
	username, _ := c.Get("username")
	usernameStr, _ := username.(string)
	if usernameStr == "" {
		return nil, nil
	}

	var user models.User
	err := db.DB.QueryRow("SELECT id, username, role, port_start, port_end FROM users WHERE username = ?", usernameStr).
		Scan(&user.ID, &user.Username, &user.Role, &user.PortStart, &user.PortEnd)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}
	return &user, nil
}
