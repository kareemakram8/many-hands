"""How Palm Row Uniforms decides. Its own rules, its own calendar, its own costs.

Nothing here knows about Three Needles or any other workshop, and nothing here speaks HTTP.
decide() gets a request that server.py has already checked for form, and returns the shop's answer.
"""
from datetime import date, timedelta


def free_days(shop, today, last):
    """The days that the shop can still sell, from tomorrow until the last day."""
    calendar, days = shop["calendar"], []
    for step in range(1, (last - today).days + 1):
        day = today + timedelta(days=step)
        if step not in calendar["soldDays"] and day.weekday() not in calendar["closedWeekdays"]:
            days.append(day)
    return days


def possible_by(shop, today, last, held=0):
    """Sets that are ready on the last day. The first free days are for cutting. held: kept for other orders."""
    sewing = len(free_days(shop, today, last)) - shop["calendar"]["cuttingDays"]
    return max(0, min(sewing * shop["calendar"]["setsPerDay"] - held, shop["lot"]["maximum"]))


def ready_on(shop, today, sets, held=0):
    """The first day on which this many sets are ready, or None within half a year."""
    for step in range(1, 184):
        if possible_by(shop, today, today + timedelta(days=step), held) >= sets:
            return today + timedelta(days=step)
    return None


def unit_price(shop, today, deliver_on, whole):
    """Cost of one set, plus the margin. A rush costs more. No other workshop's price is used."""
    costs = shop["costs"]
    price = (costs["fabricAndTrims"] + costs["minutesPerSet"] * costs["costPerMinute"]) * (1 + costs["margin"])
    if (deliver_on - today).days <= costs["rushWithinDays"]:
        price *= 1 + costs["rushExtra"]
    return int(price + 0.5) if whole else round(price, 2)


def decide(shop, request, today, held=0):
    product, lot = shop["product"], shop["lot"]
    asked, deliver_by = request["quantity"]["amount"], date.fromisoformat(request["deliverBy"])
    facts = request["product"].get("attributes") or {}

    if request["from"]["id"] in shop["noWorkFor"]:
        return {"status": "refused", "reason": "not_interested", "explanation": "We do not take work from this requester."}
    if not shop["deskOpen"]:
        return {"status": "unavailable", "retryInMinutes": shop["reopensInMinutes"], "explanation": "Our planning desk is closed now. Ask again later."}
    if request["pricing"]["currency"] != shop["currency"]:
        return {"status": "unsupported", "reason": "currency_not_supported", "explanation": f"We quote in {shop['currency']} only."}
    if request["product"]["category"] != product["category"] or request["quantity"]["unit"] != "set":
        return {"status": "refused", "reason": "product_not_offered", "explanation": "We sew complete school uniform sets and nothing else."}
    if not facts.get("colour"):
        return {"status": "clarification", "question": f"Which colour do you need? We sew {' and '.join(product['colours'])}.", "explanation": "The request names no colour."}
    if str(facts["colour"]).lower() not in product["colours"]:
        return {"status": "refused", "reason": "specification_not_possible", "explanation": f"We sew {' and '.join(product['colours'])} only."}
    if facts.get("fabric") and str(facts["fabric"]).lower() not in product["fabrics"]:
        return {"status": "refused", "reason": "specification_not_possible", "explanation": f"We work with {' and '.join(product['fabrics'])} only."}
    if facts.get("sizeFrom", product["sizeFrom"]) < product["sizeFrom"] or facts.get("sizeTo", product["sizeTo"]) > product["sizeTo"]:
        return {"status": "refused", "reason": "specification_not_possible", "explanation": f"We cut sizes {product['sizeFrom']} to {product['sizeTo']}."}
    if asked < lot["minimum"]:
        return {"status": "refused", "reason": "quantity_too_small", "explanation": f"Our smallest lot is {lot['minimum']} sets."}

    whole, minimum = request["pricing"]["wholeUnits"], lot["minimum"]
    sets = min(asked, possible_by(shop, today, deliver_by, held)) if deliver_by > today else 0
    if sets >= minimum:
        done = ready_on(shop, today, sets, held)
        offer = {"amount": sets, "minimum": minimum, "deliverOn": done, "unitPrice": unit_price(shop, today, done, whole)}
        if sets == asked:
            return {"status": "accepted", "offer": offer, "explanation": f"We can make all {asked} sets before your date."}
        why = f"We never take more than {lot['maximum']} sets in one order." if sets == lot["maximum"] else f"We sew {shop['calendar']['setsPerDay']} sets a day, and some of our days are already sold."
        return {"status": "partial", "offer": offer, "explanation": f"We have room for {sets} of the {asked} sets before your date. {why}"}

    # Not by this date. We propose the first date for as much as we ever take.
    wanted = min(asked, lot["maximum"])
    done = ready_on(shop, today, wanted, held)
    if done is None:
        return {"status": "refused", "reason": "no_capacity", "explanation": "Our calendar is full for the next half year."}
    changes = [{"field": "deliverBy", "asked": deliver_by.isoformat(), "proposed": done.isoformat()}]
    if wanted != asked:
        changes.append({"field": "quantity", "asked": str(asked), "proposed": str(wanted)})
    return {"status": "counteroffer", "changes": changes, "offer": {"amount": wanted, "minimum": minimum, "deliverOn": done, "unitPrice": unit_price(shop, today, done, whole)},
            "explanation": f"We cannot be ready by your date. We could make {wanted} sets by {done.isoformat()}."}


def may_hold(shop, quote, request, today, held=0):
    """Do we keep these pieces? Returns None for yes, or (reason, words) for no. quote: what we said ourselves."""
    if not shop["holds"]["offered"]:
        return "holds_not_offered", "We do not hold pieces at the moment."
    offer, sets = quote["offer"], request["quantity"]["amount"]
    if not offer["minimum"] <= sets <= offer["amount"] or request["unitPrice"] != offer["unitPrice"] or request["currency"] != shop["currency"] or request["quantity"]["unit"] != "set":
        return "terms_differ", "These are not the terms of our quote."
    if possible_by(shop, today, offer["deliverOn"], held) < sets:
        return "no_capacity", "Somebody else took these days in the meantime."
    return None
