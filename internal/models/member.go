package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type RegisteredMember struct {
	ID string `gorm:"type:uuid;primaryKey"`

	LineUserID      *string `gorm:"size:128;uniqueIndex"`
	LineDisplayName string  `gorm:"size:255"`
	LinePictureURL  string  `gorm:"size:1024"`

	FirstName   string `gorm:"size:120;not null"`
	LastName    string `gorm:"size:120;not null"`
	Nickname    string `gorm:"size:120;not null"`
	Phone       string `gorm:"size:20;not null;uniqueIndex"`
	CitizenID   string `gorm:"size:13;not null;uniqueIndex"`
	ShopPageURL string `gorm:"size:1024;not null"`

	StorefrontImagePath string `gorm:"size:1024;not null"`
	StorefrontImageURL  string `gorm:"size:1024;not null"`
	Status              string `gorm:"size:32;not null;default:pending"`

	CreatedAt time.Time
	UpdatedAt time.Time
	DeletedAt gorm.DeletedAt `gorm:"index"`
}

func (m *RegisteredMember) BeforeCreate(_ *gorm.DB) error {
	if m.ID == "" {
		m.ID = uuid.NewString()
	}

	return nil
}
