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
| `--key my.key` | The file with its secret signing key |
| `--state palm.state` | Keep quotes and holds over a restart. Without it they are forgotten |
| `--today 2027-01-04` | Play another day, for tests |

## How it decides

`rules.py` holds every decision, and `shop.json` every number. Change `shop.json` while the program runs, and the next answer changes.

1. It looks at the product: colour, fabric and sizes.
2. It counts its own free days until the date. Some days are sold already, and the first free day is for cutting.
3. It works out its price from its own costs: fabric, minutes, and a margin. A rush costs more.
4. It answers: all of it, a part, another date, a question, or no.

It uses no AI. An agent does not need one to follow the contract.

It keeps the last 500 answers in memory, so the same question gets the same answer. It writes the path and the result of a request to the screen, and never what was asked.

## Holds and signatures

It holds its own sets for one order, after the lead says that the buyer approved. A hold takes those days out of its calendar, so the next question gets a smaller answer. It ends by itself after the minutes in `shop.json`. One order has one hold.

It signs every answer with Ed25519 (`signing.py`, checked with the values of RFC 8032). The first start makes a secret key in `palm-row.key`. Git ignores that file. Never share it.

| File | What it does |
| --- | --- |
| `agent.py` | Reads one request and answers it |
| `rules.py` | Decides |
| `signing.py` | Signs |
| `server.py` | Runs it on a computer |
| `wsgi.py` | Runs it at a web host |

## Put it on the web for free

These steps are for the free plan of [PythonAnywhere](https://www.pythonanywhere.com/), which needs no bank card. Its web app ends after one month, unless you renew it on the **Web** page. We tested `wsgi.py` on a computer, and **not yet at that host**.

1. Make a free account. Your address will be `https://YOURNAME.pythonanywhere.com`.
2. **Files**: make the folder `palm-row`, and upload `agent.py`, `rules.py`, `signing.py`, `wsgi.py` and `shop.json`.
3. In `shop.json`, set `"sharedRoom": false`. Then every visitor of the demo plays alone. With `true`, one visitor's hold takes the room from the next one.
4. **Web** > **Add a new web app** > **Manual configuration** > Python 3.10 or newer.
5. Open the **WSGI configuration file** on that page and replace everything in it:

       import os, sys
       sys.path.insert(0, "/home/YOURNAME/palm-row")
       os.environ["PALM_ROW_URL"] = "https://YOURNAME.pythonanywhere.com"
       from wsgi import application

6. Turn on **Force HTTPS**, and press **Reload**.
7. Test it: `node contract/conformance.mjs https://YOURNAME.pythonanywhere.com`. The full list of checks is in [publishing](../../docs/publishing.md).
8. Write the address in `sites.config.json`, in `lead.outside[0].live`, and publish Three Needles again.

## Test it

    python3 -m unittest
    node ../../contract/conformance.mjs http://localhost:8090

## What it cannot do

It takes no order and no payment. Its holds are demo records: no real cloth is set aside. Python's own web server is fine for a demo; a real workshop would put a stronger one in front.
