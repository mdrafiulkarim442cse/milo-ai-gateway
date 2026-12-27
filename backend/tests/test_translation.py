from app.services.translation import anthropic_to_openai, openai_to_anthropic


def test_tool_result_and_image_translation():
    payload = {
        "model": "moonshotai/kimi-k3.1-pro",
        "max_tokens": 100,
        "system": [{"type": "text", "text": "System"}],
        "messages": [
            {"role": "assistant", "content": [
                {"type": "tool_use", "id": "toolu_1", "name": "lookup", "input": {"q": "x"}}
            ]},
            {"role": "user", "content": [
                {"type": "tool_result", "tool_use_id": "toolu_1", "content": "result"},
                {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": "abc"}},
            ]},
        ],
    }
    converted = anthropic_to_openai(payload)
    assert converted["messages"][0] == {"role": "system", "content": "System"}
    assert converted["messages"][1]["tool_calls"][0]["function"]["name"] == "lookup"
    assert converted["messages"][2]["role"] == "tool"
    assert converted["messages"][3]["content"][0]["type"] == "image_url"


def test_openai_response_to_anthropic_text():
    converted = openai_to_anthropic(
        {
            "id": "chatcmpl-1", "model": "m",
            "choices": [{"message": {"content": "Hi"}, "finish_reason": "stop"}],
            "usage": {"prompt_tokens": 2, "completion_tokens": 1},
        },
        "m",
    )
    assert converted["content"] == [{"type": "text", "text": "Hi"}]
    assert converted["stop_reason"] == "end_turn"
