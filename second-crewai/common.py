import logging, os, sys
from pathlib import Path
os.environ.update(CREWAI_DISABLE_TELEMETRY="true", CREWAI_DISABLE_TRACKING="true", OTEL_SDK_DISABLED="true", CREWAI_TRACING_ENABLED="false")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "shared"))
from lab import Run, gateway
from crewai import LLM
from crewai.events import LLMCallStartedEvent, crewai_event_bus
from crewai_core.printer import set_suppress_console_output
set_suppress_console_output(True)
logging.disable(logging.ERROR)


def setup(number):
    run = Run(__file__, number, "crewai")
    base, key, model = gateway()

    @crewai_event_bus.on(LLMCallStartedEvent)
    def _count(source, event):
        run.model()
    return run, LLM(model=f"openai/{model}", base_url=base, api_key=key, context_window_size=128000)
