package main

import (
	"context"
	"log"

	"github.com/gin-gonic/gin"

	"github.com/fulltank-garage/mikijapan-api/internal/cache"
	"github.com/fulltank-garage/mikijapan-api/internal/config"
	"github.com/fulltank-garage/mikijapan-api/internal/database"
	"github.com/fulltank-garage/mikijapan-api/internal/realtime"
	"github.com/fulltank-garage/mikijapan-api/internal/repositories"
	"github.com/fulltank-garage/mikijapan-api/internal/router"
	"github.com/fulltank-garage/mikijapan-api/internal/services"
)

func main() {
	cfg := config.Load()

	if cfg.AppEnv == "production" {
		gin.SetMode(gin.ReleaseMode)
	}

	db, err := database.Connect(cfg)
	if err != nil {
		log.Fatalf("connect postgres: %v", err)
	}

	cacheStore, err := cache.New(context.Background(), cfg)
	if err != nil {
		log.Fatalf("connect redis: %v", err)
	}

	memberRepo := repositories.NewMemberRepository(db)
	pushSubscriptionRepo := repositories.NewPushSubscriptionRepository(db)

	lineVerifier := services.NewLineVerifier(cfg)
	richMenuService := services.NewRichMenuService(cfg)
	memberCardService, err := services.NewMemberCardImageService(cfg)
	if err != nil {
		log.Fatalf("load member card image service: %v", err)
	}
	memberEvents := realtime.NewHub(context.Background(), cacheStore)
	pushNotificationService := services.NewPushNotificationService(cfg, pushSubscriptionRepo)
	memberService := services.NewMemberService(cfg, memberRepo, cacheStore, lineVerifier, richMenuService, memberCardService, memberEvents, pushNotificationService)
	authService := services.NewAuthService(cfg)

	engine := router.New(router.Dependencies{
		Config:        cfg,
		MemberService: memberService,
		AuthService:   authService,
		PushService:   pushNotificationService,
		MemberEvents:  memberEvents,
	})

	log.Printf("MikiJapan API listening on :%s", cfg.Port)
	if err := engine.Run(":" + cfg.Port); err != nil {
		log.Fatalf("run api: %v", err)
	}
}
