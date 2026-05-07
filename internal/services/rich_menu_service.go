package services

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/fulltank-garage/mikijapan-api/internal/config"
)

type RichMenuService struct {
	channelAccessToken string
	memberRichMenuID   string
	endpoint           string
	httpClient         *http.Client
}

func NewRichMenuService(cfg config.Config) *RichMenuService {
	return &RichMenuService{
		channelAccessToken: cfg.LineChannelAccessToken,
		memberRichMenuID:   cfg.LineMemberRichMenuID,
		endpoint:           cfg.LineRichMenuEndpoint,
		httpClient: &http.Client{
			Timeout: 8 * time.Second,
		},
	}
}

func (s *RichMenuService) LinkMemberRichMenu(ctx context.Context, lineUserID string) error {
	lineUserID = strings.TrimSpace(lineUserID)
	if lineUserID == "" || s.channelAccessToken == "" || s.memberRichMenuID == "" {
		return nil
	}

	endpoint := fmt.Sprintf(
		"%s/user/%s/richmenu/%s",
		s.endpoint,
		url.PathEscape(lineUserID),
		url.PathEscape(s.memberRichMenuID),
	)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+s.channelAccessToken)

	res, err := s.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()

	if res.StatusCode >= http.StatusOK && res.StatusCode < http.StatusMultipleChoices {
		return nil
	}

	var payload struct {
		Message string `json:"message"`
		Details []struct {
			Message string `json:"message"`
		} `json:"details"`
	}
	if err := json.NewDecoder(res.Body).Decode(&payload); err != nil {
		return fmt.Errorf("LINE rich menu link failed with status %d", res.StatusCode)
	}

	message := strings.TrimSpace(payload.Message)
	if message == "" && len(payload.Details) > 0 {
		message = strings.TrimSpace(payload.Details[0].Message)
	}
	if message == "" {
		message = fmt.Sprintf("LINE rich menu link failed with status %d", res.StatusCode)
	}

	return validationError(message)
}
