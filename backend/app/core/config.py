from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    app_name: str = "WATAN Auto Refinish Paint API"
    app_version: str = "0.2.0"
    api_prefix: str = "/api/v1"
    jwt_secret: str = "watan-dev-secret-change-me"
    jwt_algorithm: str = "HS256"
    jwt_expire_minutes: int = 60 * 12
    cors_origins: str = "*"
    support_email: str = "support@watanpaint.com"
    support_phone: str = "+92 300 0000000"
    database_url: str = ""
    initial_admin_name: str = ""
    initial_admin_email: str = ""
    initial_admin_password: str = ""
    email_provider: str = "brevo"
    email_use_mock_adapter: bool = False
    brevo_api_key: str = ""
    brevo_sender_email: str = "waleed@dev-xcel.com"
    brevo_sender_name: str = "Watan Auto Refinish Paint"
    brevo_reply_to_email: str = "waleed@dev-xcel.com"
    mobile_reset_password_url: str = ""
    mobile_deep_link_base: str = ""
    mobile_app_scheme: str = "watanpaint"
    frontend_reset_password_url: str = ""
    password_reset_url: str = ""
    password_reset_expire_minutes: int = 60

    model_config = SettingsConfigDict(env_file=BACKEND_ROOT / ".env", extra="ignore")

    @property
    def cors_origin_list(self) -> list[str]:
        if self.cors_origins.strip() == "*":
            return ["*"]
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
