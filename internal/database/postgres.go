package database

import (
	"log"
	"os"
	"time"

	"github.com/fulltank-garage/mikijapan-api/internal/config"
	"github.com/fulltank-garage/mikijapan-api/internal/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func Connect(cfg config.Config) (*gorm.DB, error) {
	dbLogger := logger.New(
		log.New(os.Stdout, "\r\n", log.LstdFlags),
		logger.Config{
			SlowThreshold:             time.Second,
			LogLevel:                  logger.Warn,
			IgnoreRecordNotFoundError: true,
			Colorful:                  cfg.AppEnv != "production",
		},
	)

	db, err := gorm.Open(postgres.Open(cfg.DatabaseURL), &gorm.Config{
		Logger: dbLogger,
	})
	if err != nil {
		return nil, err
	}

	if err := db.AutoMigrate(&models.RegisteredMember{}, &models.Customer{}); err != nil {
		return nil, err
	}

	return db, nil
}
