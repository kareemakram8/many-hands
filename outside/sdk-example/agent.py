"""Two Spools: the smallest useful agent for the workshop-quote contract, made with the official A2A SDK.

    pip install "a2a-sdk[http-server]==1.4.1" uvicorn
    python agent.py                     http://localhost:8095

An invented workshop. Copy nothing from here if you do not want to: the contract is in contract/workshop-quote/v1.
Its whole business rule is in quote(). Everything else is the A2A SDK.
"""
import sys
import uuid
from datetime import date, datetime, timedelta, timezone

import uvicorn
from a2a.helpers import get_data_parts, new_data_message
from a2a.server.agent_execution import AgentExecutor
from a2a.server.request_handlers import DefaultRequestHandler
from a2a.server.routes import create_agent_card_routes, create_jsonrpc_routes
from a2a.server.tasks import InMemoryTaskStore
from a2a.types import AgentCard
from google.protobuf.json_format import ParseDict
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8095
ME = {"id": f"http://localhost:{PORT}", "name": "Two Spools"}
CONTRACT = "https://github.com/kareemakram8/many-hands/tree/four-sites/contract/workshop-quote/v1"


def problem(request):
    """What the contract asks of every agent: answer only a question that is for us, in time, and only for a quote."""
    now = datetime.now(timezone.utc)
    if not str(request.get("contractVersion", "")).startswith("1."):
        return "contract_version_not_supported"
    if request["to"]["id"] != ME["id"]:
        return "wrong_recipient"
    if datetime.fromisoformat(request["expiresAt"].replace("Z", "+00:00")) <= now:
        return "request_expired"
    if request["authorization"]["scope"] != "quote_only":
        return "scope_not_supported"
    return None


def answer_to(request):
    try:
        code = problem(request)
        result = quote(request) if not code else None
    except (KeyError, TypeError, ValueError):
        code = "bad_request"
    if code:
        result = {"status": "error", "error": {"code": code, "retry": False}, "explanation": "We cannot answer this question."}
    return {"type": "quote_response", "contractVersion": "1.0", "requestId": request["requestId"], "responseId": f"two-spools-{uuid.uuid4()}",
            "from": ME, "to": request["from"], "createdAt": stamp(), "binding": False, "constraints": [], **result}


def quote(request):
    """Our rule: one table, 30 sets at most, three days, one price."""
    asked, ready = int(request["quantity"]["amount"]), date.today() + timedelta(days=3)
    if request["product"]["category"] != "school_uniform_set" or asked < 5:
        return {"status": "refused", "reason": "other", "explanation": "We sew 5 to 30 uniform sets."}
    sets, terms = min(asked, 30), {"minimum": 5, "unitPrice": 325, "currency": "EGP", "deliverOn": ready.isoformat()}
    offer = {"offer": {**terms, "quantity": {"amount": sets, "unit": "set"}}, "expiresAt": stamp(30)}
    if ready.isoformat() > request["deliverBy"]:
        return {"status": "counteroffer", **offer, "changes": [{"field": "deliverBy", "asked": request["deliverBy"], "proposed": ready.isoformat()}], "explanation": "We need three days."}
    return {"status": "accepted" if sets == asked else "partial", **offer, "explanation": f"We can sew {sets} sets in three days."}


def stamp(minutes=0):
    return (datetime.now(timezone.utc) + timedelta(minutes=minutes)).strftime("%Y-%m-%dT%H:%M:%SZ")


given = {}


class Workshop(AgentExecutor):
    async def execute(self, context, event_queue):
        request = next((part for part in get_data_parts(context.message.parts) if part.get("type") == "quote_request"), None)
        if request is None:
            raise ValueError("no quote request")
        # The same requestId must get the same answer: the first one may have been lost on its way.
        if request["requestId"] not in given:
            given[request["requestId"]] = answer_to(request)
            while len(given) > 500:
                given.pop(next(iter(given)))
        answer = given[request["requestId"]]
        await event_queue.enqueue_event(new_data_message(answer, context_id=context.context_id))

    async def cancel(self, context, event_queue):
        raise NotImplementedError


card = ParseDict({
    "name": ME["name"], "version": "1.0.0", "description": "Demo. An invented workshop with one table.",
    "supportedInterfaces": [{"url": f"{ME['id']}/rpc", "protocolBinding": "JSONRPC", "protocolVersion": "1.0"}],
    "capabilities": {"extensions": [{"uri": CONTRACT, "required": True, "params": {
        "contractVersion": "1.0", "agentId": ME["id"], "demo": True, "operations": ["request_quote"],
        "products": [{"category": "school_uniform_set", "units": ["set"], "minimum": 5, "maximum": 30}], "currencies": ["EGP"],
        "quoteValidMinutes": 30, "responseStatuses": ["accepted", "partial", "counteroffer", "refused"], "capacity": "by_request", "constraints": []}}]},
    "defaultInputModes": ["application/json"], "defaultOutputModes": ["application/json"],
    "skills": [{"id": "request_quote", "name": "Quote", "description": "Quotes for uniform sets", "tags": ["uniforms"]}]}, AgentCard())
handler = DefaultRequestHandler(agent_executor=Workshop(), task_store=InMemoryTaskStore(), agent_card=card, validate_required_extensions=True)
# The lead asks from a web page, so the browser needs these CORS headers.
app = Starlette(routes=[*create_agent_card_routes(card), *create_jsonrpc_routes(handler, "/rpc")],
                middleware=[Middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET", "POST"], allow_headers=["content-type", "a2a-version", "a2a-extensions"])])

if __name__ == "__main__":
    print(f"{ME['name']}: {ME['id']}/", flush=True)
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
