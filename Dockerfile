# Etapa de build: compila a aplicacao Angular 21 com a API_URL configurada para producao (padrao same-origin /api/)
FROM node:22-alpine AS build

WORKDIR /app

# Copia apenas manifestos primeiro para maximizar o cache de dependencias do npm
COPY package.json package-lock.json ./
RUN npm ci

# Copia o restante do codigo-fonte
COPY . .

# Permite sobrescrever a URL da API em tempo de build (padrao: /api/ para Caddy same-origin)
ARG API_URL=/api/
ENV API_URL=${API_URL}

# Executa prebuild (scripts/set-env.mjs) + build de producao Angular
RUN npm run build

# Etapa de runtime: Nginx leve servindo os arquivos estaticos da SPA
FROM nginx:1.27-alpine

# Remove configuracao padrao e aplica a configuracao SPA do OpenBudget
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copia os arquivos compilados pelo @angular/build:application
COPY --from=build /app/dist/openbudget-app/browser /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
