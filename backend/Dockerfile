# Этап 1: Зависимости
FROM node:20-alpine AS deps
WORKDIR /app
# Включаем pnpm
RUN corepack enable pnpm
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Этап 2: Сборка
FROM node:20-alpine AS builder
WORKDIR /app
RUN corepack enable pnpm
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Генерируем Prisma Client перед сборкой
RUN npx prisma generate
RUN pnpm run build

# Этап 3: Финальный образ (Runner)
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN corepack enable pnpm

# Копируем только то, что нужно для работы
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/prisma ./prisma
COPY package.json pnpm-lock.yaml ./

USER node

EXPOSE 3000
CMD ["pnpm", "run", "start:prod"]
