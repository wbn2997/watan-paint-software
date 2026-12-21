from contextvars import ContextVar
from dataclasses import dataclass


@dataclass(frozen=True)
class RequestContext:
    request_id: str = ""
    ip_address: str | None = None
    path: str = ""
    method: str = ""


_request_context: ContextVar[RequestContext] = ContextVar(
    "watan_request_context",
    default=RequestContext(),
)


def set_request_context(ctx: RequestContext):
    return _request_context.set(ctx)


def reset_request_context(token) -> None:
    _request_context.reset(token)


def get_request_context() -> RequestContext:
    return _request_context.get()
