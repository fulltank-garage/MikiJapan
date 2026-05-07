package services

import (
	"context"
	"errors"
	"strings"

	"gorm.io/gorm"

	"github.com/fulltank-garage/mikijapan-api/internal/cache"
	"github.com/fulltank-garage/mikijapan-api/internal/models"
	"github.com/fulltank-garage/mikijapan-api/internal/repositories"
)

const customerListCacheKey = "customers:list"

type CustomerInput struct {
	Name        string  `json:"name"`
	Email       string  `json:"email"`
	Phone       string  `json:"phone"`
	Country     string  `json:"country"`
	Segment     string  `json:"segment"`
	Status      string  `json:"status"`
	TotalOrders int     `json:"totalOrders"`
	TotalSpent  float64 `json:"totalSpent"`
	LastContact string  `json:"lastContact"`
	Note        string  `json:"note"`
}

type CustomerResponse struct {
	ID          string  `json:"id"`
	Name        string  `json:"name"`
	Email       string  `json:"email"`
	Phone       string  `json:"phone"`
	Country     string  `json:"country"`
	Segment     string  `json:"segment"`
	Status      string  `json:"status"`
	TotalOrders int     `json:"totalOrders"`
	TotalSpent  float64 `json:"totalSpent"`
	LastContact string  `json:"lastContact"`
	Note        string  `json:"note"`
}

type CustomerService struct {
	repo  *repositories.CustomerRepository
	cache *cache.Store
}

func NewCustomerService(repo *repositories.CustomerRepository, cacheStore *cache.Store) *CustomerService {
	return &CustomerService{
		repo:  repo,
		cache: cacheStore,
	}
}

func (s *CustomerService) List(ctx context.Context) ([]CustomerResponse, error) {
	var cached []CustomerResponse
	if ok, err := s.cache.GetJSON(ctx, customerListCacheKey, &cached); err == nil && ok {
		return cached, nil
	}

	customers, err := s.repo.List()
	if err != nil {
		return nil, err
	}

	response := make([]CustomerResponse, 0, len(customers))
	for _, customer := range customers {
		response = append(response, customerToResponse(customer))
	}

	_ = s.cache.SetJSON(ctx, customerListCacheKey, response)

	return response, nil
}

func (s *CustomerService) Create(ctx context.Context, input CustomerInput) (*CustomerResponse, error) {
	if err := validateCustomerInput(input); err != nil {
		return nil, err
	}

	customer := customerFromInput(input)
	if err := s.repo.Create(&customer); err != nil {
		if isDuplicateKey(err) {
			return nil, conflictError("อีเมลนี้มีอยู่แล้ว", err)
		}
		return nil, err
	}

	_ = s.cache.Delete(ctx, customerListCacheKey)
	response := customerToResponse(customer)

	return &response, nil
}

func (s *CustomerService) Update(ctx context.Context, id string, input CustomerInput) (*CustomerResponse, error) {
	if strings.TrimSpace(id) == "" {
		return nil, validationError("ไม่พบรหัสลูกค้า")
	}
	if err := validateCustomerInput(input); err != nil {
		return nil, err
	}

	customer, err := s.repo.FindByID(id)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, notFoundError("ไม่พบข้อมูลลูกค้า")
		}
		return nil, err
	}

	applyCustomerInput(customer, input)
	if err := s.repo.Save(customer); err != nil {
		if isDuplicateKey(err) {
			return nil, conflictError("อีเมลนี้มีอยู่แล้ว", err)
		}
		return nil, err
	}

	_ = s.cache.Delete(ctx, customerListCacheKey)
	response := customerToResponse(*customer)

	return &response, nil
}

func (s *CustomerService) Delete(ctx context.Context, id string) error {
	if strings.TrimSpace(id) == "" {
		return validationError("ไม่พบรหัสลูกค้า")
	}

	if err := s.repo.Delete(id); err != nil {
		return err
	}

	_ = s.cache.Delete(ctx, customerListCacheKey)
	return nil
}

func validateCustomerInput(input CustomerInput) error {
	if strings.TrimSpace(input.Name) == "" {
		return validationError("กรุณากรอกชื่อลูกค้า")
	}
	if strings.TrimSpace(input.Email) == "" {
		return validationError("กรุณากรอกอีเมล")
	}
	if strings.TrimSpace(input.Phone) == "" {
		return validationError("กรุณากรอกเบอร์โทร")
	}
	if strings.TrimSpace(input.Country) == "" {
		return validationError("กรุณากรอกประเทศ")
	}
	if !allowedCustomerSegment(input.Segment) {
		return validationError("กลุ่มลูกค้าไม่ถูกต้อง")
	}
	if !allowedCustomerStatus(input.Status) {
		return validationError("สถานะลูกค้าไม่ถูกต้อง")
	}
	if input.TotalOrders < 0 || input.TotalSpent < 0 {
		return validationError("จำนวนคำสั่งซื้อหรือยอดใช้จ่ายต้องไม่ติดลบ")
	}

	return nil
}

func customerFromInput(input CustomerInput) models.Customer {
	customer := models.Customer{}
	applyCustomerInput(&customer, input)
	return customer
}

func applyCustomerInput(customer *models.Customer, input CustomerInput) {
	customer.Name = strings.TrimSpace(input.Name)
	customer.Email = strings.TrimSpace(strings.ToLower(input.Email))
	customer.Phone = strings.TrimSpace(input.Phone)
	customer.Country = strings.TrimSpace(input.Country)
	customer.Segment = strings.TrimSpace(input.Segment)
	customer.Status = strings.TrimSpace(input.Status)
	customer.TotalOrders = input.TotalOrders
	customer.TotalSpent = input.TotalSpent
	customer.LastContact = strings.TrimSpace(input.LastContact)
	customer.Note = strings.TrimSpace(input.Note)
}

func customerToResponse(customer models.Customer) CustomerResponse {
	return CustomerResponse{
		ID:          customer.ID,
		Name:        customer.Name,
		Email:       customer.Email,
		Phone:       customer.Phone,
		Country:     customer.Country,
		Segment:     customer.Segment,
		Status:      customer.Status,
		TotalOrders: customer.TotalOrders,
		TotalSpent:  customer.TotalSpent,
		LastContact: customer.LastContact,
		Note:        customer.Note,
	}
}

func allowedCustomerSegment(value string) bool {
	switch value {
	case "VIP", "Regular", "New":
		return true
	default:
		return false
	}
}

func allowedCustomerStatus(value string) bool {
	switch value {
	case "active", "pending", "inactive":
		return true
	default:
		return false
	}
}
