package services

import (
	"bytes"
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
	channelAccessToken            string
	registerRichMenuID            string
	memberRichMenuID              string
	verifyRichMenuID              string
	rejectedRichMenuID            string
	verifyLiffID                  string
	endpoint                      string
	registrationSuccessImageURL   string
	registrationSuccessPreviewURL string
	httpClient                    *http.Client
}

func NewRichMenuService(cfg config.Config) *RichMenuService {
	return &RichMenuService{
		channelAccessToken:            cfg.LineChannelAccessToken,
		registerRichMenuID:            cfg.LineRegisterRichMenuID,
		memberRichMenuID:              cfg.LineMemberRichMenuID,
		verifyRichMenuID:              cfg.LineVerifyRichMenuID,
		rejectedRichMenuID:            cfg.LineRejectedRichMenuID,
		verifyLiffID:                  cfg.LineVerifyLiffID,
		endpoint:                      cfg.LineRichMenuEndpoint,
		registrationSuccessImageURL:   cfg.BaseURL + "/assets/line/registration-success.png",
		registrationSuccessPreviewURL: cfg.BaseURL + "/assets/line/registration-success-preview.png",
		httpClient: &http.Client{
			Timeout: 8 * time.Second,
		},
	}
}

func (s *RichMenuService) LinkRegisterRichMenu(ctx context.Context, lineUserID string) error {
	return s.linkRichMenu(ctx, lineUserID, s.registerRichMenuID)
}

func (s *RichMenuService) LinkMemberRichMenu(ctx context.Context, lineUserID string) error {
	return s.linkRichMenu(ctx, lineUserID, s.memberRichMenuID)
}

func (s *RichMenuService) LinkVerifyRichMenu(ctx context.Context, lineUserID string) error {
	return s.linkRichMenu(ctx, lineUserID, s.verifyRichMenuID)
}

func (s *RichMenuService) LinkRejectedRichMenu(ctx context.Context, lineUserID string) error {
	return s.linkRichMenu(ctx, lineUserID, s.rejectedRichMenuID)
}

func (s *RichMenuService) PushPendingReviewMessage(ctx context.Context, lineUserID string) error {
	return s.pushText(ctx, lineUserID, "สมัครสำเร็จแล้วค่ะ ขณะนี้ข้อมูลของคุณอยู่ระหว่างรอตรวจสอบจากร้าน กรุณารอสักครู่")
}

func (s *RichMenuService) PushApprovedMessage(ctx context.Context, lineUserID string) error {
	return s.pushMessages(ctx, lineUserID, []map[string]string{
		{
			"type":               "image",
			"originalContentUrl": s.registrationSuccessImageURL,
			"previewImageUrl":    s.registrationSuccessPreviewURL,
		},
		{
			"type": "text",
			"text": "ข้อมูลของคุณผ่านการตรวจสอบแล้วค่ะ ตอนนี้สามารถใช้งานเมนูสมาชิกได้แล้ว",
		},
	})
}

func (s *RichMenuService) PushRejectedMessage(ctx context.Context, lineUserID string) error {
	return s.pushText(ctx, lineUserID, "ขออภัยค่ะ ข้อมูลของคุณไม่ผ่านเกณฑ์ที่ร้านกำหนด กรุณาติดต่อร้านผ่านแชท LINE เพื่อสอบถามรายละเอียดเพิ่มเติม")
}

func (s *RichMenuService) linkRichMenu(ctx context.Context, lineUserID string, richMenuID string) error {
	lineUserID = strings.TrimSpace(lineUserID)
	richMenuID = strings.TrimSpace(richMenuID)
	if lineUserID == "" || s.channelAccessToken == "" || richMenuID == "" {
		return nil
	}

	endpoint := fmt.Sprintf(
		"%s/user/%s/richmenu/%s",
		s.endpoint,
		url.PathEscape(lineUserID),
		url.PathEscape(richMenuID),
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

	message, err := decodeLineError(res)
	if err != nil {
		return err
	}

	return validationError(message)
}

func (s *RichMenuService) pushText(ctx context.Context, lineUserID string, text string) error {
	lineUserID = strings.TrimSpace(lineUserID)
	text = strings.TrimSpace(text)
	if lineUserID == "" || text == "" || s.channelAccessToken == "" {
		return nil
	}

	return s.pushMessages(ctx, lineUserID, []map[string]string{
		{
			"type": "text",
			"text": text,
		},
	})
}

func (s *RichMenuService) pushMessages(ctx context.Context, lineUserID string, messages []map[string]string) error {
	lineUserID = strings.TrimSpace(lineUserID)
	if lineUserID == "" || len(messages) == 0 || s.channelAccessToken == "" {
		return nil
	}

	body, err := json.Marshal(map[string]any{
		"to":       lineUserID,
		"messages": messages,
	})
	if err != nil {
		return err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.endpoint+"/message/push", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+s.channelAccessToken)
	req.Header.Set("Content-Type", "application/json")

	res, err := s.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()

	if res.StatusCode >= http.StatusOK && res.StatusCode < http.StatusMultipleChoices {
		return nil
	}

	message, err := decodeLineError(res)
	if err != nil {
		return err
	}

	return validationError(message)
}

func decodeLineError(res *http.Response) (string, error) {
	var payload struct {
		Message string `json:"message"`
		Details []struct {
			Message string `json:"message"`
		} `json:"details"`
	}
	if err := json.NewDecoder(res.Body).Decode(&payload); err != nil {
		return "", fmt.Errorf("LINE API request failed with status %d", res.StatusCode)
	}

	message := strings.TrimSpace(payload.Message)
	if message == "" && len(payload.Details) > 0 {
		message = strings.TrimSpace(payload.Details[0].Message)
	}
	if message == "" {
		message = fmt.Sprintf("LINE API request failed with status %d", res.StatusCode)
	}

	return message, nil
}
