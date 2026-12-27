import asyncio
import json
from collections.abc import AsyncIterator
import httpx
from ..config import get_settings
from ..errors import GatewayError

settings = get_settings()
TRANSIENT_STATUS = {408, 425, 429, 500, 502, 503, 504}


class OpenAICompatibleProvider:
    """Adapter for any OpenAI-compatible provider (NVIDIA NIM, OpenRouter,
    Google AI Studio). The provider key never leaves the backend, and each
    provider uses exactly its own configured key — no rotation or fallback
    to another provider when a request fails."""

    provider_name = "NVIDIA"
    api_key_env_var = "NVIDIA_API_KEY"

    def __init__(self, base_url: str | None = None, api_key: str | None = ...,
                 transport: httpx.AsyncBaseTransport | None = None,
                 provider_name: str | None = None, api_key_env_var: str | None = None):
        config = settings.provider_config("nvidia")
        self.base_url = (base_url or config["base_url"]).rstrip("/")
        # ... = "use configured NVIDIA key"; explicit None = provider key
        # missing, which require_key() turns into a clear 503.
        self.api_key = config["api_key"] if api_key is ... else api_key
        self.transport = transport
        if provider_name:
            self.provider_name = provider_name
        if api_key_env_var:
            self.api_key_env_var = api_key_env_var

    @classmethod
    def for_slug(cls, slug: str, base_url: str | None = None,
                 transport: httpx.AsyncBaseTransport | None = None) -> "OpenAICompatibleProvider":
        config = settings.provider_config(slug)
        return cls(base_url=base_url or config["base_url"], api_key=config["api_key"],
                   transport=transport, provider_name=config["name"],
                   api_key_env_var=config["env_var"])

    def _client(self, timeout: float | None = None) -> httpx.AsyncClient:
        return httpx.AsyncClient(
            base_url=self.base_url,
            timeout=httpx.Timeout(timeout or settings.provider_timeout_seconds, connect=15.0),
            transport=self.transport,
        )

    def _headers(self) -> dict[str, str]:
        headers = {"Accept": "application/json", "Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        return headers

    def require_key(self) -> None:
        if not self.api_key:
            raise GatewayError(
                503,
                "provider_not_configured",
                f"{self.api_key_env_var} is not configured on the MILO backend "
                f"(provider: {self.provider_name}).",
                "api_error",
            )

    async def list_models(self) -> list[dict]:
        # NVIDIA's model list may answer without a key; send it when present.
        try:
            async with self._client(timeout=30) as client:
                response = await client.get("/models", headers=self._headers())
        except httpx.TimeoutException:
            raise GatewayError(504, "provider_timeout", f"{self.provider_name} model catalog timed out.", "api_error")
        except httpx.HTTPError:
            raise GatewayError(502, "provider_unreachable", f"Could not reach {self.provider_name}.", "api_error")
        if response.status_code >= 400:
            raise self._provider_error(response.status_code, response.text, self.provider_name)
        payload = response.json()
        data = payload.get("data", []) if isinstance(payload, dict) else []
        return [item for item in data if isinstance(item, dict) and item.get("id")]

    async def chat_completion(self, payload: dict) -> dict:
        self.require_key()
        last_error: GatewayError | None = None
        for attempt in range(settings.provider_max_retries + 1):
            try:
                async with self._client() as client:
                    response = await client.post("/chat/completions", headers=self._headers(), json=payload)
            except httpx.TimeoutException:
                last_error = GatewayError(504, "provider_timeout", f"{self.provider_name} request timed out.", "api_error")
            except httpx.HTTPError:
                last_error = GatewayError(502, "provider_unreachable", f"Could not reach {self.provider_name}.", "api_error")
            else:
                if response.status_code < 400:
                    try:
                        return response.json()
                    except ValueError:
                        raise GatewayError(502, "provider_invalid_response", f"{self.provider_name} returned a non-JSON response.", "api_error")
                last_error = self._provider_error(response.status_code, response.text, self.provider_name)
                if response.status_code not in TRANSIENT_STATUS:
                    raise last_error
            if attempt < settings.provider_max_retries:
                await asyncio.sleep(min(2**attempt, 4))
        assert last_error is not None
        raise last_error

    async def open_chat_stream(self, payload: dict) -> tuple[httpx.AsyncClient, httpx.Response]:
        self.require_key()
        client = self._client()
        request = client.build_request("POST", "/chat/completions", headers=self._headers(), json=payload)
        try:
            response = await client.send(request, stream=True)
        except httpx.TimeoutException:
            await client.aclose()
            raise GatewayError(504, "provider_timeout", f"{self.provider_name} request timed out.", "api_error")
        except httpx.HTTPError:
            await client.aclose()
            raise GatewayError(502, "provider_unreachable", f"Could not reach {self.provider_name}.", "api_error")
        if response.status_code >= 400:
            body = (await response.aread()).decode("utf-8", "replace")
            await response.aclose()
            await client.aclose()
            raise self._provider_error(response.status_code, body, self.provider_name)
        return client, response

    @classmethod
    def _provider_error(cls, status: int, body: str, provider_name: str | None = None) -> GatewayError:
        name = provider_name or cls.provider_name
        message = f"{name} provider request failed."
        code = "provider_error"
        try:
            parsed = json.loads(body)
            err = parsed.get("error", parsed) if isinstance(parsed, dict) else {}
            if isinstance(err, dict):
                message = str(err.get("message") or parsed.get("detail") or message)[:500]
                code = str(err.get("code") or code)
            elif isinstance(parsed, dict) and parsed.get("detail"):
                message = str(parsed["detail"])[:500]
        except Exception:
            pass
        if status in {401, 403}:
            return GatewayError(502, "provider_authentication_error", f"{name} rejected the backend provider credential or model access.", "api_error")
        if status == 404:
            return GatewayError(404, "model_not_found", message, "not_found_error")
        if status == 429:
            return GatewayError(429, "provider_rate_limited", f"{name} rate limit reached. Retry later; MILO does not rotate accounts or keys.", "rate_limit_error")
        if status == 400:
            return GatewayError(400, code, message, "invalid_request_error")
        if status >= 500:
            return GatewayError(502, "provider_error", message, "api_error")
        return GatewayError(status, code, message, "api_error")


class NvidiaProvider(OpenAICompatibleProvider):
    """NVIDIA API Catalog adapter (original provider; behaviour unchanged)."""
