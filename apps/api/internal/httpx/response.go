package httpx

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"

	"github.com/fulltank-garage/mikijapan-api/internal/services"
)

func Error(c *gin.Context, err error) {
	status := http.StatusInternalServerError
	message := "เกิดข้อผิดพลาดภายในระบบ"

	var serviceErr *services.ServiceError
	if errors.As(err, &serviceErr) {
		message = serviceErr.Message
		switch {
		case errors.Is(serviceErr.Kind, services.ErrValidation):
			status = http.StatusBadRequest
		case errors.Is(serviceErr.Kind, services.ErrDuplicateMember), errors.Is(serviceErr.Kind, services.ErrConflict):
			status = http.StatusConflict
		case errors.Is(serviceErr.Kind, services.ErrNotFound):
			status = http.StatusNotFound
		case errors.Is(serviceErr.Kind, services.ErrUnauthorized):
			status = http.StatusUnauthorized
		}
	}

	c.JSON(status, gin.H{"message": message})
}

func BadRequest(c *gin.Context, message string) {
	c.JSON(http.StatusBadRequest, gin.H{"message": message})
}
