.PHONY: dev-backend dev-frontend test build docker-up docker-down migrate

dev-backend:
	cd backend && uvicorn app.main:app --reload --port 8000

dev-frontend:
	cd frontend && npm run dev

test:
	cd backend && pytest -q

build:
	cd frontend && npm run build

migrate:
	cd backend && alembic upgrade head

docker-up:
	docker compose up --build

docker-down:
	docker compose down
