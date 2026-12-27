import os
import pytest
from app.services.provider import NvidiaProvider

pytestmark = pytest.mark.skipif(
    os.getenv("RUN_NVIDIA_INTEGRATION") != "1" or not os.getenv("NVIDIA_API_KEY"),
    reason="Set RUN_NVIDIA_INTEGRATION=1 and NVIDIA_API_KEY to run live NVIDIA tests",
)


@pytest.mark.asyncio
async def test_live_nvidia_model_list():
    models = await NvidiaProvider().list_models()
    assert models
    assert all("id" in model for model in models)
