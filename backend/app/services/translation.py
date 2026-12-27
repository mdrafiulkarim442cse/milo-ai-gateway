import json
import secrets
from typing import Any
from ..errors import GatewayError


def _text_from_blocks(content: Any) -> str:
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = []
        for block in content:
            if isinstance(block, dict) and block.get("type") == "text":
                parts.append(str(block.get("text", "")))
            elif isinstance(block, str):
                parts.append(block)
        return "\n".join(part for part in parts if part)
    return ""


def anthropic_has_image(payload: dict) -> bool:
    for message in payload.get("messages", []):
        content = message.get("content") if isinstance(message, dict) else None
        if isinstance(content, list) and any(isinstance(b, dict) and b.get("type") == "image" for b in content):
            return True
    return False


def openai_has_image(payload: dict) -> bool:
    for message in payload.get("messages", []):
        content = message.get("content") if isinstance(message, dict) else None
        if isinstance(content, list) and any(
            isinstance(b, dict) and b.get("type") in {"image_url", "input_image"} for b in content
        ):
            return True
    return False


def anthropic_to_openai(payload: dict) -> dict:
    messages: list[dict[str, Any]] = []
    system_text = _text_from_blocks(payload.get("system"))
    if system_text:
        messages.append({"role": "system", "content": system_text})

    for message in payload.get("messages", []):
        role = message.get("role")
        content = message.get("content")
        if role not in {"user", "assistant"}:
            raise GatewayError(400, "invalid_role", f"Unsupported Anthropic message role: {role}")
        if isinstance(content, str):
            messages.append({"role": role, "content": content})
            continue
        if not isinstance(content, list):
            raise GatewayError(400, "invalid_content", "Anthropic message content must be text or content blocks.")

        text_parts: list[str] = []
        image_parts: list[dict[str, Any]] = []
        tool_calls: list[dict[str, Any]] = []
        tool_results: list[dict[str, Any]] = []

        for block in content:
            if not isinstance(block, dict):
                continue
            block_type = block.get("type")
            if block_type == "text":
                text_parts.append(str(block.get("text", "")))
            elif block_type == "image":
                source = block.get("source") or {}
                if source.get("type") == "base64" and source.get("data"):
                    media = source.get("media_type", "image/png")
                    url = f"data:{media};base64,{source['data']}"
                elif source.get("type") == "url" and source.get("url"):
                    url = str(source["url"])
                else:
                    raise GatewayError(400, "unsupported_image_source", "Only base64 and URL Anthropic image sources are supported.")
                image_parts.append({"type": "image_url", "image_url": {"url": url}})
            elif block_type == "tool_use":
                tool_calls.append(
                    {
                        "id": str(block.get("id") or f"call_{secrets.token_hex(8)}"),
                        "type": "function",
                        "function": {
                            "name": str(block.get("name", "")),
                            "arguments": json.dumps(block.get("input") or {}, separators=(",", ":")),
                        },
                    }
                )
            elif block_type == "tool_result":
                result_text = _text_from_blocks(block.get("content"))
                if block.get("is_error"):
                    result_text = f"Tool error: {result_text}"
                tool_results.append(
                    {
                        "role": "tool",
                        "tool_call_id": str(block.get("tool_use_id", "")),
                        "content": result_text,
                    }
                )
            elif block_type in {"thinking", "redacted_thinking"}:
                # Provider models do not accept Anthropic thinking signatures.
                # Preserve visible thinking text as plain assistant context only.
                if block.get("thinking"):
                    text_parts.append(str(block["thinking"]))
            else:
                raise GatewayError(400, "unsupported_content_block", f"Unsupported Anthropic content block: {block_type}")

        # Tool results must follow the assistant tool-call message in OpenAI format.
        messages.extend(tool_results)
        if text_parts or image_parts or tool_calls:
            converted: dict[str, Any] = {"role": role}
            if image_parts:
                parts: list[dict[str, Any]] = []
                if text_parts:
                    parts.append({"type": "text", "text": "\n".join(text_parts)})
                parts.extend(image_parts)
                converted["content"] = parts
            else:
                converted["content"] = "\n".join(text_parts) if text_parts else None
            if tool_calls:
                converted["tool_calls"] = tool_calls
            messages.append(converted)

    result: dict[str, Any] = {
        "model": payload["model"],
        "messages": messages,
        "max_tokens": payload["max_tokens"],
        "stream": bool(payload.get("stream", False)),
    }
    for key in ("temperature", "top_p"):
        if payload.get(key) is not None:
            result[key] = payload[key]
    if payload.get("stop_sequences"):
        result["stop"] = payload["stop_sequences"]
    if payload.get("tools"):
        tools = []
        for tool in payload["tools"]:
            if tool.get("type") and tool.get("type") != "custom":
                raise GatewayError(
                    400,
                    "unsupported_tool_type",
                    "Anthropic server tools are not available through the NVIDIA adapter; use custom tools.",
                )
            tools.append(
                {
                    "type": "function",
                    "function": {
                        "name": tool.get("name"),
                        "description": tool.get("description", ""),
                        "parameters": tool.get("input_schema") or {"type": "object", "properties": {}},
                    },
                }
            )
        result["tools"] = tools
    choice = payload.get("tool_choice") or {}
    if isinstance(choice, dict) and choice.get("type"):
        mapping = {"auto": "auto", "any": "required", "none": "none"}
        if choice["type"] in mapping:
            result["tool_choice"] = mapping[choice["type"]]
        elif choice["type"] == "tool" and choice.get("name"):
            result["tool_choice"] = {"type": "function", "function": {"name": choice["name"]}}
    return result


def _stop_reason(finish_reason: str | None, has_tools: bool) -> str:
    if has_tools or finish_reason == "tool_calls":
        return "tool_use"
    return {
        "stop": "end_turn",
        "length": "max_tokens",
        "content_filter": "refusal",
        "stop_sequence": "stop_sequence",
    }.get(finish_reason or "", "end_turn")


def openai_to_anthropic(payload: dict, requested_model: str) -> dict:
    choices = payload.get("choices") or []
    choice = choices[0] if choices else {}
    message = choice.get("message") or {}
    content: list[dict[str, Any]] = []
    text = message.get("content")
    if isinstance(text, str) and text:
        content.append({"type": "text", "text": text})
    elif isinstance(text, list):
        joined = _text_from_blocks(text)
        if joined:
            content.append({"type": "text", "text": joined})
    tool_calls = message.get("tool_calls") or []
    for call in tool_calls:
        function = call.get("function") or {}
        raw_args = function.get("arguments") or "{}"
        try:
            parsed_args = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
            if not isinstance(parsed_args, dict):
                parsed_args = {"value": parsed_args}
        except json.JSONDecodeError:
            parsed_args = {"_raw_arguments": raw_args}
        content.append(
            {
                "type": "tool_use",
                "id": str(call.get("id") or f"toolu_{secrets.token_hex(12)}"),
                "name": str(function.get("name", "")),
                "input": parsed_args,
            }
        )
    if not content:
        content.append({"type": "text", "text": ""})
    usage = payload.get("usage") or {}
    return {
        "id": str(payload.get("id") or f"msg_{secrets.token_hex(12)}").replace("chatcmpl-", "msg_"),
        "type": "message",
        "role": "assistant",
        "model": payload.get("model") or requested_model,
        "content": content,
        "stop_reason": _stop_reason(choice.get("finish_reason"), bool(tool_calls)),
        "stop_sequence": None,
        "usage": {
            "input_tokens": int(usage.get("prompt_tokens") or usage.get("input_tokens") or 0),
            "output_tokens": int(usage.get("completion_tokens") or usage.get("output_tokens") or 0),
        },
    }


def sse(event: str, data: dict) -> bytes:
    return f"event: {event}\ndata: {json.dumps(data, separators=(',', ':'))}\n\n".encode()


class AnthropicStreamTranslator:
    """Stateful OpenAI-chunk -> Anthropic SSE translator."""

    def __init__(self, model: str):
        self.model = model
        self.message_id = f"msg_{secrets.token_hex(12)}"
        self.started = False
        self.next_index = 0
        self.text_index: int | None = None
        self.tool_indexes: dict[int, int] = {}
        self.tool_ids: dict[int, str] = {}
        self.open_blocks: set[int] = set()
        self.finish_reason: str | None = None
        self.usage: dict[str, Any] = {}
        self.saw_tool = False
        self.reasoning_buffer = ""

    def start(self) -> list[bytes]:
        if self.started:
            return []
        self.started = True
        return [
            sse(
                "message_start",
                {
                    "type": "message_start",
                    "message": {
                        "id": self.message_id,
                        "type": "message",
                        "role": "assistant",
                        "model": self.model,
                        "content": [],
                        "stop_reason": None,
                        "stop_sequence": None,
                        "usage": {"input_tokens": 0, "output_tokens": 0},
                    },
                },
            )
        ]

    def _open_text(self) -> list[bytes]:
        if self.text_index is not None:
            return []
        self.text_index = self.next_index
        self.next_index += 1
        self.open_blocks.add(self.text_index)
        return [
            sse(
                "content_block_start",
                {
                    "type": "content_block_start",
                    "index": self.text_index,
                    "content_block": {"type": "text", "text": ""},
                },
            )
        ]

    def feed(self, chunk: dict) -> list[bytes]:
        events = self.start()
        if chunk.get("usage"):
            self.usage = chunk["usage"]
        choices = chunk.get("choices") or []
        if not choices:
            return events
        choice = choices[0]
        if choice.get("finish_reason"):
            self.finish_reason = choice["finish_reason"]
        delta = choice.get("delta") or {}
        reasoning = delta.get("reasoning_content") or delta.get("reasoning")
        if isinstance(reasoning, str):
            self.reasoning_buffer += reasoning
        text = delta.get("content")
        if isinstance(text, str) and text:
            events.extend(self._open_text())
            events.append(
                sse(
                    "content_block_delta",
                    {
                        "type": "content_block_delta",
                        "index": self.text_index,
                        "delta": {"type": "text_delta", "text": text},
                    },
                )
            )
        for call in delta.get("tool_calls") or []:
            self.saw_tool = True
            provider_index = int(call.get("index", 0))
            function = call.get("function") or {}
            if provider_index not in self.tool_indexes:
                block_index = self.next_index
                self.next_index += 1
                self.tool_indexes[provider_index] = block_index
                self.open_blocks.add(block_index)
                tool_id = str(call.get("id") or f"toolu_{secrets.token_hex(12)}")
                self.tool_ids[provider_index] = tool_id
                events.append(
                    sse(
                        "content_block_start",
                        {
                            "type": "content_block_start",
                            "index": block_index,
                            "content_block": {
                                "type": "tool_use",
                                "id": tool_id,
                                "name": str(function.get("name", "")),
                                "input": {},
                            },
                        },
                    )
                )
            arguments = function.get("arguments")
            if isinstance(arguments, str) and arguments:
                events.append(
                    sse(
                        "content_block_delta",
                        {
                            "type": "content_block_delta",
                            "index": self.tool_indexes[provider_index],
                            "delta": {"type": "input_json_delta", "partial_json": arguments},
                        },
                    )
                )
        return events

    def finish(self) -> list[bytes]:
        events = self.start()
        if self.text_index is None and not self.saw_tool:
            # Some reasoning models stream only reasoning_content. Surface it
            # rather than returning an empty assistant message.
            events.extend(self._open_text())
            if self.reasoning_buffer:
                events.append(
                    sse(
                        "content_block_delta",
                        {
                            "type": "content_block_delta",
                            "index": self.text_index,
                            "delta": {"type": "text_delta", "text": self.reasoning_buffer},
                        },
                    )
                )
        for index in sorted(self.open_blocks):
            events.append(sse("content_block_stop", {"type": "content_block_stop", "index": index}))
        self.open_blocks.clear()
        events.append(
            sse(
                "message_delta",
                {
                    "type": "message_delta",
                    "delta": {
                        "stop_reason": _stop_reason(self.finish_reason, self.saw_tool),
                        "stop_sequence": None,
                    },
                    "usage": {
                        "input_tokens": int(self.usage.get("prompt_tokens") or self.usage.get("input_tokens") or 0),
                        "output_tokens": int(self.usage.get("completion_tokens") or self.usage.get("output_tokens") or 0),
                    },
                },
            )
        )
        events.append(sse("message_stop", {"type": "message_stop"}))
        return events


def estimate_tokens(payload: dict) -> int:
    """Rough pre-flight estimate for count_tokens; never used for billing."""
    text = json.dumps(payload, ensure_ascii=False)
    return max(1, (len(text) + 3) // 4)
