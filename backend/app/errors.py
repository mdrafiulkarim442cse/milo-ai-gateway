from fastapi import Request
from fastapi.responses import JSONResponse


class GatewayError(Exception):
    def __init__(self, status_code: int, code: str, message: str, error_type: str = "invalid_request_error"):
        self.status_code = status_code
        self.code = code
        self.message = message
        self.error_type = error_type
        super().__init__(message)


def is_anthropic_path(path: str) -> bool:
    return path.startswith("/v1/messages")


def error_response(request: Request, status_code: int, code: str, message: str, error_type: str = "invalid_request_error") -> JSONResponse:
    request_id = getattr(request.state, "request_id", None)
    if is_anthropic_path(request.url.path):
        anthropic_type = {
            "authentication_error": "authentication_error",
            "permission_error": "permission_error",
            "not_found_error": "not_found_error",
            "rate_limit_error": "rate_limit_error",
            "api_error": "api_error",
            "overloaded_error": "overloaded_error",
        }.get(error_type, "invalid_request_error")
        body = {"type": "error", "error": {"type": anthropic_type, "message": message}}
    else:
        body = {"error": {"message": message, "type": error_type, "param": None, "code": code}}
    response = JSONResponse(status_code=status_code, content=body)
    if request_id:
        response.headers["x-request-id"] = request_id
    return response
