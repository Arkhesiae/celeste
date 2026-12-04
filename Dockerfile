FROM node:20-alpine as builder
WORKDIR /app

COPY front ./front
WORKDIR /app/front
# Adresse de l'API inscrite dans le front à la construction. Sans cet argument, front/.env.production s'applique (production).
# La pré-production passe --build-arg VITE_API_URL=/api : le front appelle alors le serveur qui le sert.
ARG VITE_API_URL
RUN npm install && npm run build

FROM node:20-alpine as runner
WORKDIR /app

COPY backend ./backend
COPY --from=builder /app/front/dist ./backend/public

WORKDIR /app/backend
RUN npm install

EXPOSE 3000

CMD sh -c "node server.js"



