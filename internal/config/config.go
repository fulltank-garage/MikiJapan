package config

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	AppEnv string
	Port   string

	BaseURL string

	DatabaseURL string

	RedisAddr     string
	RedisPassword string
	RedisDB       int
	RedisRequired bool
	CacheTTL      time.Duration

	JWTSecret     string
	JWTTTL        time.Duration
	AdminEmail    string
	AdminPassword string
	AdminName     string

	CORSAllowedOrigins []string

	UploadDir      string
	MaxUploadBytes int64

	LineChannelID          string
	LineChannelAccessToken string
	LineChannelSecret      string
	LineRegisterRichMenuID string
	LineMemberRichMenuID   string
	LineVerifyRichMenuID   string
	LineRejectedRichMenuID string
	LineVerifyLiffID       string
	LineRichMenuEndpoint   string
	RequireLineIDToken     bool
	LineVerifyEndpoint     string
	AllowProfileFallback   bool

	WebPushVAPIDPublicKey  string
	WebPushVAPIDPrivateKey string
	WebPushSubscriber      string
}

func Load() Config {
	loadDotEnv(".env")

	maxUploadMB := envInt("MAX_UPLOAD_MB", 5)

	return Config{
		AppEnv: getenv("APP_ENV", "development"),
		Port:   getenv("PORT", "8080"),

		BaseURL: strings.TrimRight(getenv("BASE_URL", "http://localhost:8080"), "/"),

		DatabaseURL: getenv("DATABASE_URL", "postgres://mikijapan:mikijapan@localhost:5432/mikijapan?sslmode=disable"),

		RedisAddr:     getenv("REDIS_ADDR", "localhost:6379"),
		RedisPassword: getenv("REDIS_PASSWORD", ""),
		RedisDB:       envInt("REDIS_DB", 0),
		RedisRequired: envBool("REDIS_REQUIRED", false),
		CacheTTL:      time.Duration(envInt("CACHE_TTL_SECONDS", 300)) * time.Second,

		JWTSecret:     getenv("JWT_SECRET", "change-me-in-production"),
		JWTTTL:        time.Duration(envInt("JWT_TTL_HOURS", 24)) * time.Hour,
		AdminEmail:    getenv("ADMIN_EMAIL", "admin@mikijapan.local"),
		AdminPassword: getenv("ADMIN_PASSWORD", "admin1234"),
		AdminName:     getenv("ADMIN_NAME", "MikiJapan Admin"),

		CORSAllowedOrigins: splitCSV(getenv("CORS_ALLOWED_ORIGINS", "*")),

		UploadDir:      getenv("UPLOAD_DIR", "uploads"),
		MaxUploadBytes: int64(maxUploadMB) * 1024 * 1024,

		LineChannelID:          getenv("LINE_CHANNEL_ID", ""),
		LineChannelAccessToken: getenv("LINE_CHANNEL_ACCESS_TOKEN", ""),
		LineChannelSecret:      getenv("LINE_CHANNEL_SECRET", ""),
		LineRegisterRichMenuID: getenv("LINE_REGISTER_RICH_MENU_ID", ""),
		LineMemberRichMenuID:   getenv("LINE_MEMBER_RICH_MENU_ID", ""),
		LineVerifyRichMenuID:   getenv("LINE_VERIFY_RICH_MENU_ID", ""),
		LineRejectedRichMenuID: getenv("LINE_REJECTED_RICH_MENU_ID", ""),
		LineVerifyLiffID:       getenv("LINE_VERIFY_LIFF_ID", ""),
		LineRichMenuEndpoint:   strings.TrimRight(getenv("LINE_RICH_MENU_ENDPOINT", "https://api.line.me/v2/bot"), "/"),
		RequireLineIDToken:     envBool("REQUIRE_LINE_ID_TOKEN", false),
		LineVerifyEndpoint:     getenv("LINE_VERIFY_ENDPOINT", "https://api.line.me/oauth2/v2.1/verify"),
		AllowProfileFallback:   envBool("ALLOW_PROFILE_WITHOUT_LINE_ID", false),

		WebPushVAPIDPublicKey:  getenv("WEB_PUSH_VAPID_PUBLIC_KEY", ""),
		WebPushVAPIDPrivateKey: getenv("WEB_PUSH_VAPID_PRIVATE_KEY", ""),
		WebPushSubscriber:      getenv("WEB_PUSH_SUBSCRIBER", "mailto:admin@mikijapan.local"),
	}
}

func loadDotEnv(filename string) {
	file, err := os.Open(filename)
	if err != nil {
		return
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}

		key, value, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}

		key = strings.TrimSpace(key)
		value = strings.Trim(strings.TrimSpace(value), `"'`)
		if key == "" || os.Getenv(key) != "" {
			continue
		}

		_ = os.Setenv(key, value)
	}
}

func getenv(key, fallback string) string {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}

	return value
}

func envInt(key string, fallback int) int {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}

	parsed, err := strconv.Atoi(value)
	if err != nil {
		return fallback
	}

	return parsed
}

func envBool(key string, fallback bool) bool {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return fallback
	}

	parsed, err := strconv.ParseBool(value)
	if err != nil {
		return fallback
	}

	return parsed
}

func splitCSV(value string) []string {
	parts := strings.Split(value, ",")
	result := make([]string, 0, len(parts))
	for _, part := range parts {
		item := strings.TrimSpace(part)
		if item != "" {
			result = append(result, item)
		}
	}

	if len(result) == 0 {
		return []string{"*"}
	}

	return result
}
