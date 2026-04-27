package main

import (
	"log"
	"time"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
	"manage-docker/backend/db"
	"manage-docker/backend/handlers"
	mw "manage-docker/backend/middleware"
)

func main() {
	// Init database
	if err := db.InitDB("/data/app.db"); err != nil {
		log.Fatalf("failed to init database: %v", err)
	}

	// สร้าง handlers
	dockerHandler, err := handlers.NewDockerHandler()
	if err != nil {
		log.Fatalf("failed to create docker client: %v", err)
	}
	defer dockerHandler.Close()

	authHandler := handlers.NewAuthHandler()
	monitorHandler := handlers.NewMonitorHandler()

	// ตั้งค่า Gin
	gin.SetMode(gin.ReleaseMode)
	r := gin.Default()

	// CORS
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Accept", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
		MaxAge:           12 * time.Hour,
	}))

	// Health check
	r.GET("/api/health", func(c *gin.Context) {
		c.JSON(200, gin.H{"status": "ok"})
	})

	// Auth routes (public)
	r.GET("/api/auth/has-users", authHandler.HasUsers)
	r.POST("/api/auth/setup", authHandler.Setup)
	r.POST("/api/auth/login", authHandler.Login)

	// Protected routes
	api := r.Group("/api")
	api.Use(mw.JWTAuth())
	{
		api.GET("/auth/me", authHandler.Me)
		api.POST("/auth/change-password", authHandler.ChangePassword)

		// User management (superadmin only)
		api.GET("/users", mw.RequireRole("superadmin"), authHandler.ListUsers)
		api.POST("/users", mw.RequireRole("superadmin"), authHandler.CreateUser)
		api.PATCH("/users/:id", mw.RequireRole("superadmin"), authHandler.UpdateUser)
		api.DELETE("/users/:id", mw.RequireRole("superadmin"), authHandler.DeleteUser)

		api.GET("/containers", dockerHandler.ListContainers)
		api.POST("/containers/:id/start", dockerHandler.StartContainer)
		api.POST("/containers/:id/stop", dockerHandler.StopContainer)
		api.POST("/containers/:id/restart", dockerHandler.RestartContainer)
		api.GET("/containers/:id/logs", dockerHandler.ContainerLogs)
		api.POST("/containers/:id/exec", dockerHandler.ContainerExec)
		api.DELETE("/containers/:id", dockerHandler.RemoveContainer)
		api.POST("/containers/prune", dockerHandler.PruneContainers)
		api.POST("/containers/run", dockerHandler.RunContainer)

		api.GET("/images", dockerHandler.ListImages)
		api.DELETE("/images/:id", dockerHandler.RemoveImage)
		api.POST("/images/pull", dockerHandler.PullImage)

		api.GET("/volumes", dockerHandler.ListVolumes)
		api.POST("/volumes", dockerHandler.CreateVolume)
		api.DELETE("/volumes/:name", dockerHandler.RemoveVolume)

		api.GET("/networks", dockerHandler.ListNetworks)
		api.POST("/networks", dockerHandler.CreateNetwork)
		api.DELETE("/networks/:id", dockerHandler.RemoveNetwork)

		api.GET("/system/info", dockerHandler.SystemInfo)
		api.GET("/system/stats", monitorHandler.GetStats)
		api.POST("/system/prune", dockerHandler.SystemPrune)
	}

	port := ":8080"
	log.Printf("🚀 Backend server running on http://localhost%s", port)
	if err := r.Run(port); err != nil {
		log.Fatalf("failed to run server: %v", err)
	}
}
