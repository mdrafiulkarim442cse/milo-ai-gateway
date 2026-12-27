from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, EmailStr, Field


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=256)
    full_name: str | None = Field(default=None, max_length=200)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    full_name: str | None
    role: str
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    user: UserOut
    access_token: str
    token_type: str = "bearer"


class APIKeyCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    allowed_models: list[str] | None = None
    rate_limit_per_minute: int | None = Field(default=None, ge=1, le=10000)
    expires_at: datetime | None = None


class APIKeyOut(BaseModel):
    id: int
    name: str
    prefix: str
    allowed_models: list[str] | None
    rate_limit_per_minute: int | None
    expires_at: datetime | None
    revoked_at: datetime | None
    last_used_at: datetime | None
    created_at: datetime
    request_count: int = 0
    total_tokens: int = 0


class APIKeyCreated(APIKeyOut):
    api_key: str


class ModelOut(BaseModel):
    id: int
    model_id: str
    display_name: str
    provider: str
    description: str | None
    context_length: int | None
    max_output_tokens: int | None
    supports_streaming: bool | None
    supports_tools: bool | None
    supports_vision: bool | None
    supports_system: bool | None
    protocols: list[str]
    status: str
    is_active: bool
    last_synced_at: datetime | None


class ModelPatch(BaseModel):
    display_name: str | None = None
    description: str | None = None
    context_length: int | None = Field(default=None, ge=1)
    max_output_tokens: int | None = Field(default=None, ge=1)
    supports_streaming: bool | None = None
    supports_tools: bool | None = None
    supports_vision: bool | None = None
    supports_system: bool | None = None
    status: str | None = None
    is_active: bool | None = None


class ProviderPatch(BaseModel):
    name: str | None = None
    base_url: str | None = None
    is_active: bool | None = None


class UserPatch(BaseModel):
    role: str | None = Field(default=None, pattern="^(user|admin)$")
    is_active: bool | None = None


class OpenAIChatRequest(BaseModel):
    model_config = ConfigDict(extra="allow")
    model: str
    messages: list[dict[str, Any]] = Field(min_length=1)
    stream: bool = False
    temperature: float | None = Field(default=None, ge=0, le=2)
    top_p: float | None = Field(default=None, ge=0, le=1)
    max_tokens: int | None = Field(default=None, ge=1)
    max_completion_tokens: int | None = Field(default=None, ge=1)
    tools: list[dict[str, Any]] | None = None
    tool_choice: Any | None = None


class AnthropicMessageRequest(BaseModel):
    model_config = ConfigDict(extra="allow")
    model: str
    max_tokens: int = Field(ge=1)
    messages: list[dict[str, Any]] = Field(min_length=1)
    system: Any | None = None
    stream: bool = False
    temperature: float | None = Field(default=None, ge=0, le=1)
    top_p: float | None = Field(default=None, ge=0, le=1)
    top_k: int | None = Field(default=None, ge=0)
    stop_sequences: list[str] | None = None
    tools: list[dict[str, Any]] | None = None
    tool_choice: dict[str, Any] | None = None
    metadata: dict[str, Any] | None = None
