# Palm Row Uniforms

An invented workshop that runs its own agent. All of its data is made up for a demo.

It is a separate program, in another language than the other sites. It imports nothing from Three Needles, and Three Needles has no line about it except its address. They meet only through the [workshop-quote contract](../../contract/workshop-quote/v1/README.md).

## Run it

It needs Python 3.10 or newer, and no library.

    python3 server.py

On Windows, write `py server.py`. Then open http://localhost:8090/. Its agent card is at `/.well-known/agent-card.json`.

| Option | What it does |
| --- | --- |
| `--port 9000` | Another port |
| `--public-url https://palm-row.example` | The address that others use. Needed behind a proxy |
| `--shop other.json` | Another shop file |
| `--today 2027-01-04` | Play another day, for tests |

## How it decides

`rules.py` holds every decision, and `shop.json` every number. Change `shop.json` while the program runs, and the next answer changes.

1. It looks at the product: colour, fabric and sizes.
2. It counts its own free days until the date. Some days are sold already, and the first free day is for cutting.
3. It works out its price from its own costs: fabric, minutes, and a margin. A rush costs more.
4. It answers: all of it, a part, another date, a question, or no.

It uses no AI. An agent does not need one to follow the contract.

It keeps the last 500 answers in memory, so the same question gets the same answer. It writes the path and the result of a request to the screen, and never what was asked.

## Test it

    python3 -m unittest
    node ../../contract/conformance.mjs http://localhost:8090

## What it cannot do

It takes no order and holds no pieces. After a restart it forgets its earlier answers. Python's own web server is fine for a demo; a real workshop would put a stronger one in front.
