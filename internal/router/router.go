package router

import (
	"github.com/gin-gonic/gin"

	"github.com/fulltank-garage/mikijapan-api/internal/config"
	"github.com/fulltank-garage/mikijapan-api/internal/handlers"
	"github.com/fulltank-garage/mikijapan-api/internal/middleware"
	"github.com/fulltank-garage/mikijapan-api/internal/realtime"
	"github.com/fulltank-garage/mikijapan-api/internal/services"
)

type Dependencies struct {
	Config          config.Config
	MemberService   *services.MemberService
	AuthService     *services.AuthService
	CustomerService *services.CustomerService
	MemberEvents    *realtime.Hub
}

func New(deps Dependencies) *gin.Engine {
	engine := gin.New()
	_ = engine.SetTrustedProxies(nil)
	engine.Use(gin.Logger(), gin.Recovery(), middleware.CORS(deps.Config.CORSAllowedOrigins))
	engine.MaxMultipartMemory = deps.Config.MaxUploadBytes
	engine.Static("/assets", "assets")
	engine.Static("/uploads", deps.Config.UploadDir)

	healthHandler := handlers.NewHealthHandler()
	authHandler := handlers.NewAuthHandler(deps.MemberService, deps.AuthService)
	customerHandler := handlers.NewCustomerHandler(deps.CustomerService)
	memberHandler := handlers.NewMemberHandler(deps.MemberService)
	memberEventsHandler := handlers.NewMemberEventsHandler(deps.AuthService, deps.MemberEvents)

	engine.GET("/health", healthHandler.Check)

	api := engine.Group("/api")
	api.GET("/health", healthHandler.Check)

	auth := api.Group("/auth")
	auth.POST("/register", authHandler.Register)
	auth.GET("/profile", authHandler.Profile)
	auth.GET("/profile/:id", authHandler.Profile)
	auth.POST("/login", authHandler.Login)

	customers := api.Group("/customers", middleware.AdminAuth(deps.AuthService))
	customers.GET("", customerHandler.List)
	customers.POST("", customerHandler.Create)
	customers.PUT("/:id", customerHandler.Update)
	customers.DELETE("/:id", customerHandler.Delete)

	applications := api.Group("/member-applications", middleware.AdminAuth(deps.AuthService))
	applications.GET("", memberHandler.ListApplications)
	applications.PATCH("/:id/status", memberHandler.UpdateStatus)
	applications.DELETE("/:id", memberHandler.DeleteApplication)

	members := api.Group("/members", middleware.AdminAuth(deps.AuthService))
	members.GET("", memberHandler.ListMembers)
	members.PATCH("/:id/status", memberHandler.UpdateStatus)
	members.DELETE("/:id", memberHandler.DeleteMember)
	api.GET("/members/events", memberEventsHandler.Subscribe)

	return engine
}
