"""The official A2A client asks a workshop agent for a quote, and checks the answer with the contract's schema.
None of our own code takes part.   python tests/official-client.py http://localhost:8090
Needs: pip install "a2a-sdk[http-server]==1.4.1" jsonschema
"""
import asyncio
import json
import sys
import uuid
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import httpx
import jsonschema
from a2a.client import A2ACardResolver, ClientConfig, ClientFactory
from a2a.helpers import get_data_parts, new_data_message
from a2a.types import Role, SendMessageRequest
from google.protobuf.json_format import MessageToDict

FOLDER = Path(__file__).resolve().parent.parent / "contract/workshop-quote/v1"
schema = {name: json.loads((FOLDER / f"schemas/{name}.schema.json").read_text(encoding="utf-8")) for name in ("request", "response", "profile")}


async def main(origin):
    async with httpx.AsyncClient(timeout=10, trust_env=False) as http:
        card = await A2ACardResolver(http, origin).get_agent_card()
        extension = next(item for item in card.capabilities.extensions if item.uri == schema["request"]["$id"].split("/schemas/")[0])
        jsonschema.validate(MessageToDict(extension.params), schema["profile"])
        http.headers["A2A-Extensions"] = extension.uri
        client = ClientFactory(ClientConfig(streaming=False, httpx_client=http, supported_protocol_bindings=["HTTP+JSON", "JSONRPC"])).create(card)
        now, request = datetime.now(timezone.utc), json.loads((FOLDER / "examples/request.json").read_text(encoding="utf-8"))
        stamp = lambda at: at.strftime("%Y-%m-%dT%H:%M:%SZ")
        request.update(requestId=str(uuid.uuid4()), to={"id": origin, "name": card.name}, createdAt=stamp(now), expiresAt=stamp(now + timedelta(minutes=2)), deliverBy=(date.today() + timedelta(days=8)).isoformat())
        jsonschema.validate(request, schema["request"])
        message = new_data_message(request, role=Role.ROLE_USER)
        message.extensions.append(extension.uri)
        async for event in client.send_message(SendMessageRequest(message=message)):
            answer = next(iter(get_data_parts(event.message.parts)))
            jsonschema.validate(answer, schema["response"])
            assert answer["requestId"] == request["requestId"] and answer["from"]["id"] == origin
            print(f"{'FAIL' if answer['status'] == 'error' else 'PASS'}  {card.name}: {answer['status']}, {json.dumps(answer.get('offer') or answer.get('error'))}")
            return 0 if answer["status"] != "error" else 1
    return 1

if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1].rstrip("/"))))
