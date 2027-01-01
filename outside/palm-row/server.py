#!/usr/bin/env python3
"""Palm Row Uniforms: an independent workshop agent. An invented shop, for a demo.

It needs Python 3.10 or newer, and nothing else. It shares no code with Three Needles.
    python3 server.py                                  http://localhost:8090
    python3 server.py --port 9000 --public-url https://palm-row.example
    python3 server.py --shop other-shop.json --today 2027-01-04

It speaks A2A 1.0 (HTTP+JSON) with the workshop-quote extension 1.0. It answers quote requests. It has
no way to take an order, to approve one or to reserve anything.
"""
import argparse
import hashlib
import html
import json
import re
import threading
import time
import uuid
from collections import OrderedDict, deque
from datetime import date, datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import rules

EXTENSION = "https://github.com/kareemakram8/many-hands/tree/four-sites/contract/workshop-quote/v1"
CARD_PATH, SEND_PATH = "/.well-known/agent-card.json", "/a2a/message:send"
LARGEST, A_MINUTE = 32_768, 60  # bytes of one request; requests of one address in a minute
ORIGIN = re.compile(r"^https?://[a-z0-9.-]+(:\d{1,5})?$")
NAME = re.compile(r"^[A-Za-z0-9._:-]{8,100}$")


class Refused(Exception):
    """A request that is no valid A2A call. Answered as an A2A error."""

    def __init__(self, status, reason, message, state="INVALID_ARGUMENT"):
        super().__init__(message)
        self.status, self.reason, self.state = status, reason, state


def stamp(moment):
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def moment(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def whole(value):
    """JSON knows one kind of number: 500 and 500.0 are the same. Some A2A tools send the second."""
    if isinstance(value, dict):
        return {key: whole(item) for key, item in value.items()}
    if isinstance(value, list):
        return [whole(item) for item in value]
    return int(value) if isinstance(value, float) and value.is_integer() else value


def form_problem(body, own_id, now):
    """Our own check of a quote request. Returns (code, words), or None."""
    def text(value, longest=500):
        return isinstance(value, str) and 0 < len(value) <= longest

    def party(value):
        return isinstance(value, dict) and text(value.get("name"), 80) and isinstance(value.get("id"), str) and ORIGIN.match(value["id"])
    try:
        if body.get("type") != "quote_request":
            return "wrong_type", "This is not a quote request."
        if not (isinstance(body.get("requestId"), str) and NAME.match(body["requestId"]) and isinstance(body.get("orderRef"), str) and NAME.match(body["orderRef"])):
            return "bad_reference", "requestId or orderRef is missing or has a wrong form."
        if not party(body.get("from")) or not party(body.get("to")):
            return "bad_party", "from and to need the web origin and the name of each agent."
        if body["to"]["id"] != own_id:
            return "wrong_recipient", "This request is for another agent."
        if moment(body["expiresAt"]) <= now:
            return "request_expired", "This request has expired."
        if moment(body["createdAt"]) > now + timedelta(minutes=5):
            return "request_from_the_future", "This request has a time in the future."
        amount = body["quantity"]["amount"]
        if type(amount) is not int or not 1 <= amount <= 1_000_000 or not text(body["quantity"]["unit"], 40):
            return "bad_quantity", "quantity needs a whole number and a unit."
        date.fromisoformat(body["deliverBy"])
        product = body["product"]
        facts = product.get("attributes", {})
        if not (text(product["category"], 40) and text(product["specification"]["code"], 40) and text(product["specification"]["text"]) and isinstance(facts, dict)):
            return "bad_product", "product needs a category and a specification."
        if any(key in facts and type(facts[key]) is not int for key in ("sizeFrom", "sizeTo")):
            return "bad_product", "sizeFrom and sizeTo are whole numbers."
        if not text(body["pricing"]["currency"], 3) or type(body["pricing"]["wholeUnits"]) is not bool:
            return "bad_pricing", "pricing needs a currency and wholeUnits."
        if body["authorization"]["scope"] != "quote_only":
            return "scope_not_supported", "We answer quote requests only. We take no order and no approval here."
    except (KeyError, TypeError, ValueError, AttributeError):
        return "bad_request", "A required field is missing or has a wrong form."
    return None


class Agent:
    def __init__(self, shop_file, public_url, today=None):
        self.shop_file, self.id, self.fixed_day = Path(shop_file), public_url.rstrip("/"), today
        if not ORIGIN.match(self.id):
            raise SystemExit("--public-url must be an origin, such as https://palm-row.example")
        self.given, self.lock, self.count = OrderedDict(), threading.Lock(), 0
        self.run = uuid.uuid4().hex[:8]
        self.shop()

    def shop(self):
        """Read at every request, so a changed file changes the next answer."""
        return json.loads(self.shop_file.read_text(encoding="utf-8"))

    def today(self):
        return self.fixed_day or date.today()

    def card(self):
        shop = self.shop()
        product, lot = shop["product"], shop["lot"]
        return {
            "name": shop["name"], "version": "1.0.0",
            "description": f"Demo. An invented workshop. {shop['tagline']}",
            "provider": {"organization": f"{shop['name']} (invented)", "url": f"{self.id}/"},
            "supportedInterfaces": [{"url": f"{self.id}/a2a", "protocolBinding": "HTTP+JSON", "protocolVersion": "1.0"}],
            "capabilities": {"streaming": False, "pushNotifications": False, "extensions": [{
                "uri": EXTENSION, "required": True, "description": "Structured quotes for workshop orders",
                "params": {
                    "contractVersion": "1.0", "agentId": self.id, "demo": True, "operations": ["request_quote"],
                    "products": [{"category": product["category"], "description": f"School uniform sets in {' or '.join(product['colours'])}, sizes {product['sizeFrom']} to {product['sizeTo']}", "units": ["set"], "minimum": lot["minimum"], "maximum": lot["maximum"]}],
                    "currencies": [shop["currency"]], "quoteValidMinutes": shop["quoteValidMinutes"],
                    "responseStatuses": ["accepted", "partial", "counteroffer", "refused", "clarification", "unavailable", "unsupported", "error"],
                    "capacity": "by_request", "constraints": ["One colour in each order."], "contact": shop["contact"]}}]},
            "defaultInputModes": ["application/json"], "defaultOutputModes": ["application/json"],
            "skills": [{"id": "request_quote", "name": "Quote for school uniforms", "description": "Answers a structured quote request from its own calendar and its own costs.", "tags": ["school uniforms", "quote", "demo"], "inputModes": ["application/json"], "outputModes": ["application/json"]}]}

    def answer(self, body, sender):
        """One quote request in, one quote response out. The same request gets the same answer."""
        now, seal = datetime.now(timezone.utc), hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
        version = body.get("contractVersion") if isinstance(body, dict) else None
        if not isinstance(body, dict) or not isinstance(body.get("requestId"), str) or not NAME.match(body["requestId"]):
            raise Refused(400, "INVALID_PARAMS", "The data part is not a quote request with a requestId.")
        problem = ("contract_version_not_supported", "We speak version 1 of this contract.") if not re.match(r"^1\.\d{1,3}$", str(version)) else form_problem(body, self.id, now)
        # A browser always tells us the real origin of the page, and a page cannot change that.
        if not problem and sender and sender != body["from"]["id"]:
            problem = "sender_mismatch", "The request names another sender than the page that sent it."
        with self.lock:
            earlier = self.given.get(body["requestId"])
            if earlier:
                if earlier[0] == seal:
                    return earlier[1]
                problem = problem or ("request_id_reused", "This requestId was already used for another request.")
            shop = self.shop()
            result = {"status": "error", "error": {"code": problem[0], "retry": False}, "explanation": problem[1]} if problem else rules.decide(shop, body, self.today())
            self.count += 1
            sender_party = body.get("from") if isinstance(body.get("from"), dict) else {}
            reply = {
                "type": "quote_response", "contractVersion": "1.0", "requestId": body["requestId"], "responseId": f"palm-row-{self.run}-{self.count:05d}",
                "from": {"id": self.id, "name": shop["name"]},
                "to": {"id": sender_party.get("id") if ORIGIN.match(str(sender_party.get("id"))) else "http://unknown.invalid", "name": str(sender_party.get("name") or "Unknown")[:80]},
                "createdAt": stamp(now), "status": result["status"], "binding": False,
                "constraints": ["One colour in each order."] if result.get("offer") else [], "explanation": result["explanation"]}
            for key in ("reason", "question", "changes", "error"):
                if key in result:
                    reply[key] = result[key]
            if "retryInMinutes" in result:
                reply["retryAfter"] = stamp(now + timedelta(minutes=result["retryInMinutes"]))
            if "offer" in result:
                offer = result["offer"]
                reply["offer"] = {"quantity": {"amount": offer["amount"], "unit": "set"}, "minimum": offer["minimum"], "unitPrice": offer["unitPrice"], "currency": shop["currency"], "deliverOn": offer["deliverOn"].isoformat()}
                reply["expiresAt"] = stamp(now + timedelta(minutes=shop["quoteValidMinutes"]))
            if not earlier:
                self.given[body["requestId"]] = (seal, reply)
                while len(self.given) > 500:
                    self.given.popitem(last=False)
            return reply

    def page(self):
        shop = self.shop()
        e = html.escape
        return f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{e(shop['name'])}</title>
<style>body{{font:1.05rem/1.6 Georgia,serif;max-width:42rem;margin:3rem auto;padding:0 1.2rem;color:#20302b;background:#eef3ec}}code{{background:#dde7dc;padding:.1rem .3rem}}a{{color:#1d5c49}}</style>
<h1>{e(shop['name'])}</h1><p>{e(shop['tagline'])}</p><p><b>This is a demo.</b> The workshop is invented. No order is taken here.</p>
<p>This site is a separate program with its own rules, calendar and prices. Other agents can read <a href="{CARD_PATH}">our agent card</a> and ask for a quote at <code>{e(self.id)}/a2a</code>.</p>
<p>A quote from us is not an order and not a reservation. We keep no buyer's name.</p></html>"""


def make_handler(agent, quiet=False):
    seen, guard = {}, threading.Lock()

    class Handler(BaseHTTPRequestHandler):
        server_version, sys_version, protocol_version, timeout = "PalmRow/1.0", "", "HTTP/1.1", 10

        def log_message(self, form, *values):
            if not quiet:  # the path and the status only, never what was asked
                print(f"{stamp(datetime.now(timezone.utc))} {self.command} {self.path.split('?')[0][:80]} {values[1] if len(values) > 1 else ''}", flush=True)

        def reply(self, status, body, kind="application/a2a+json", more=()):
            data = body.encode() if isinstance(body, str) else json.dumps(body, ensure_ascii=False).encode()
            self.send_response(status)
            # Any web page may read these public answers. No cookie and no login exists here.
            for name, value in (("Content-Type", kind), ("Content-Length", str(len(data))), ("Access-Control-Allow-Origin", "*"), ("X-Content-Type-Options", "nosniff"), *more):
                self.send_header(name, value)
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(data)

        def wrong(self, status, reason, message, state="INVALID_ARGUMENT"):
            self.close_connection = True
            self.reply(status, {"error": {"code": status, "status": state, "message": message, "details": [{"@type": "type.googleapis.com/google.rpc.ErrorInfo", "reason": reason, "domain": "a2a-protocol.org"}]}}, more=(("Connection", "close"),))

        def do_OPTIONS(self):
            self.reply(204, "", more=(("Access-Control-Allow-Methods", "GET, POST, OPTIONS"), ("Access-Control-Allow-Headers", "Content-Type, A2A-Version, A2A-Extensions"), ("Access-Control-Max-Age", "600")))

        def do_GET(self):
            path = self.path.split("?")[0]
            if path == CARD_PATH:
                card = agent.card()
                mark = f'"{hashlib.sha256(json.dumps(card, sort_keys=True).encode()).hexdigest()[:16]}"'
                return self.reply(200, card, "application/json", (("Cache-Control", "public, max-age=60"), ("ETag", mark)))
            if path == "/":
                return self.reply(200, agent.page(), "text/html; charset=utf-8")
            if path.startswith("/a2a/tasks/"):
                return self.wrong(404, "TASK_NOT_FOUND", "We answer at once and keep no tasks.", "NOT_FOUND")
            self.wrong(404, "UNSUPPORTED_OPERATION", "Nothing here.", "NOT_FOUND")

        def too_many(self):
            now, who = time.monotonic(), self.client_address[0]
            with guard:
                calls = seen.setdefault(who, deque())
                while calls and now - calls[0] > 60:
                    calls.popleft()
                calls.append(now)
                if len(seen) > 5000:
                    seen.clear()
                return len(calls) > A_MINUTE

        def do_POST(self):
            try:
                if self.path.split("?")[0] != SEND_PATH:
                    raise Refused(404, "UNSUPPORTED_OPERATION", "This agent only has message:send.", "NOT_FOUND")
                if self.too_many():
                    raise Refused(429, "RESOURCE_EXHAUSTED", "Too many requests. Wait a minute.", "RESOURCE_EXHAUSTED")
                length = self.headers.get("Content-Length", "")
                if not length.isdigit():
                    raise Refused(411, "INVALID_REQUEST", "Content-Length is missing.")
                if int(length) > LARGEST:
                    raise Refused(413, "INVALID_REQUEST", f"The request is larger than {LARGEST} bytes.")
                if self.headers.get_content_type() not in ("application/a2a+json", "application/json"):
                    raise Refused(415, "CONTENT_TYPE_NOT_SUPPORTED", "Send application/a2a+json.")
                raw = self.rfile.read(int(length))
                if not re.match(r"^1\.0(\.\d+)?$", self.headers.get("A2A-Version", "")):
                    raise Refused(400, "VERSION_NOT_SUPPORTED", "This agent speaks A2A 1.0.", "FAILED_PRECONDITION")
                if EXTENSION not in [item.strip() for item in self.headers.get("A2A-Extensions", "").split(",")]:
                    raise Refused(400, "EXTENSION_SUPPORT_REQUIRED", f"This agent needs the extension {EXTENSION}.", "FAILED_PRECONDITION")
                try:
                    message = whole(json.loads(raw)["message"])
                    parts = [part["data"] for part in message["parts"] if "data" in part]
                    assert message["role"] == "ROLE_USER" and isinstance(message["messageId"], str) and len(parts) == 1
                except (ValueError, KeyError, TypeError, AssertionError, RecursionError, OverflowError):
                    raise Refused(400, "INVALID_PARAMS", "Send one message from ROLE_USER with one data part.") from None
                answer = agent.answer(parts[0], self.headers.get("Origin"))
                context = message.get("contextId") if isinstance(message.get("contextId"), str) else answer["requestId"]
                self.reply(200, {"message": {"messageId": answer["responseId"], "contextId": context, "role": "ROLE_AGENT", "parts": [{"data": answer, "mediaType": "application/json"}], "extensions": [EXTENSION]}}, more=(("Cache-Control", "no-store"), ("A2A-Extensions", EXTENSION)))
            except Refused as problem:
                self.wrong(problem.status, problem.reason, str(problem), problem.state)
            except (OSError, TimeoutError):
                self.close_connection = True
            except Exception as problem:  # our own mistake: say so, and give no detail away
                print(f"internal error: {type(problem).__name__}", flush=True)
                self.wrong(500, "INTERNAL", "Something went wrong here.", "INTERNAL")
    return Handler


def main():
    options = argparse.ArgumentParser(description="Palm Row Uniforms, an independent demo workshop agent.")
    options.add_argument("--host", default="127.0.0.1")
    options.add_argument("--port", type=int, default=8090)
    options.add_argument("--public-url", help="the origin that others use, such as https://palm-row.example")
    options.add_argument("--shop", default=str(Path(__file__).with_name("shop.json")))
    options.add_argument("--today", type=date.fromisoformat, help="play another day, for tests")
    options.add_argument("--quiet", action="store_true")
    args = options.parse_args()
    agent = Agent(args.shop, args.public_url or f"http://localhost:{args.port}", args.today)
    server = ThreadingHTTPServer((args.host, args.port), make_handler(agent, args.quiet))
    print(f"{agent.shop()['name']}: {agent.id}/   agent card: {agent.id}{CARD_PATH}   Stop with Ctrl+C.", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
