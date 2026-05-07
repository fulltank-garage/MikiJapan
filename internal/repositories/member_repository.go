package repositories

import (
	"errors"

	"github.com/fulltank-garage/mikijapan-api/internal/models"
	"gorm.io/gorm"
)

type MemberRepository struct {
	db *gorm.DB
}

func NewMemberRepository(db *gorm.DB) *MemberRepository {
	return &MemberRepository{db: db}
}

func (r *MemberRepository) Create(member *models.RegisteredMember) error {
	return r.db.Create(member).Error
}

func (r *MemberRepository) List() ([]models.RegisteredMember, error) {
	var members []models.RegisteredMember
	err := r.db.Order("created_at DESC").Find(&members).Error
	return members, err
}

func (r *MemberRepository) FindConflict(lineUserID, citizenID, phone string) (*models.RegisteredMember, error) {
	var member models.RegisteredMember
	query := r.db.Where("citizen_id = ? OR phone = ?", citizenID, phone)
	if lineUserID != "" {
		query = r.db.Where("line_user_id = ? OR citizen_id = ? OR phone = ?", lineUserID, citizenID, phone)
	}

	if err := query.First(&member).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}

		return nil, err
	}

	return &member, nil
}

func (r *MemberRepository) FindByLineUserID(lineUserID string) (*models.RegisteredMember, error) {
	var member models.RegisteredMember
	if err := r.db.Where("line_user_id = ?", lineUserID).First(&member).Error; err != nil {
		return nil, err
	}

	return &member, nil
}

func (r *MemberRepository) FindByID(id string) (*models.RegisteredMember, error) {
	var member models.RegisteredMember
	if err := r.db.Where("id = ?", id).First(&member).Error; err != nil {
		return nil, err
	}

	return &member, nil
}

func (r *MemberRepository) FindLatest() (*models.RegisteredMember, error) {
	var member models.RegisteredMember
	if err := r.db.Order("created_at DESC").First(&member).Error; err != nil {
		return nil, err
	}

	return &member, nil
}

func (r *MemberRepository) Save(member *models.RegisteredMember) error {
	return r.db.Save(member).Error
}

func (r *MemberRepository) Delete(member *models.RegisteredMember) error {
	return r.db.Unscoped().Delete(member).Error
}
