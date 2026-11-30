# SplitFlow

Born on a trip to Milano. Everyone on a trip pays for different things (tickets, dinner, a taxi).
Add each expense once, it is split equally between everybody in the bill, and at the end the app
tells you the **fewest possible payments** that settle everything, so nobody has to split every
bill in person.

## How it works

1. Create a **bill** (a trip or event) and choose its currency.
2. **Add your friends** by username or email (they need an account first).
3. Whenever someone pays for something for the group, they add it under **"I paid for something"**.
   Each expense is split equally between everyone in the bill.
4. The **Who pays whom** card always shows the fewest payments that settle everything,
   e.g. *"Cvetan pays Boyan €30.00"*.
5. At the end, the bill's creator **closes the bill**. This locks the expenses and saves the
   payments. Everyone marks their payment as **paid** once the money has been sent.

Money is calculated in whole cents, so shares always add up exactly (10.00 / 3 = 3.34 + 3.33 + 3.33).

## Run it

### With Docker
```bash
cp backend/.env.example backend/.env     # then put your own SECRET_KEY in it
docker compose up --build
```
Frontend: http://localhost:5000  Backend: http://localhost:8000

### Without Docker
```bash
# backend
cd backend
python -m venv venv && source venv/bin/activate     # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py runserver

# frontend (second terminal)
cd frontend
npm install
npm run dev
```
If your backend is not at http://127.0.0.1:8000, copy `frontend/.env.example` to `frontend/.env`
and change `VITE_API_URL`.

## Tests
```bash
cd backend
python manage.py test        # API tests + the money maths
```

## API (all need `Authorization: Bearer <token>` except login and sign-up)

| Method | URL | What |
|---|---|---|
| POST | `/accounts/create/` | sign up (returns a token) |
| POST | `/accounts/login/` | log in (returns a token) |
| GET | `/accounts/me/` | who am I |
| GET, POST | `/splitflow/bills/` | my bills / create a bill |
| POST | `/splitflow/bills/leave/` | leave bills (`{"bill_ids": [1,2]}`) |
| GET, PATCH | `/splitflow/bills/<id>/` | full bill: members, expenses, balances, payments |
| POST | `/splitflow/bills/<id>/members/` | add a person (`{"identifier": "username or email"}`) |
| POST | `/splitflow/bills/<id>/entries/` | add an expense (`{"amount": 12.5, "notes": "dinner"}`) |
| PATCH, DELETE | `/splitflow/entries/<id>/` | edit / delete an expense (only whoever paid) |
| POST | `/splitflow/bills/<id>/close/` | close the bill and save the payments (creator only) |
| POST | `/splitflow/bills/<id>/reopen/` | reopen (creator only, before anything is marked paid) |
| POST | `/splitflow/transfers/<id>/paid/` | mark a payment paid / not paid (`{"is_paid": true}`) |
