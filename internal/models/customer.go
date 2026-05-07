package models

import (
	"time"

	"github.com/google/uuid"
	"gorm.io/gorm"
)

type Customer struct {
	ID string `gorm:"type:uuid;primaryKey"`

	Name        string  `gorm:"size:255;not null"`
	Email       string  `gorm:"size:255;not null;uniqueIndex"`
	Phone       string  `gorm:"size:64;not null"`
	Country     string  `gorm:"size:120;not null"`
	Segment     string  `gorm:"size:32;not null"`
	Status      string  `gorm:"size:32;not null"`
	TotalOrders int     `gorm:"not null;default:0"`
	TotalSpent  float64 `gorm:"not null;default:0"`
	LastContact string  `gorm:"size:10;not null"`
	Note        string  `gorm:"type:text"`

	CreatedAt time.Time
	UpdatedAt time.Time
	DeletedAt gorm.DeletedAt `gorm:"index"`
}

func (c *Customer) BeforeCreate(_ *gorm.DB) error {
	if c.ID == "" {
		c.ID = uuid.NewString()
	}

	return nil
}
