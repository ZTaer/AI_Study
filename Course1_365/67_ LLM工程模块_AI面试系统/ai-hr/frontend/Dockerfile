# 第一阶段编译静态资源。依赖由锁文件固定，不把开发工具带进运行镜像。
FROM node:24.19.0-bookworm-slim AS dependencies
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
FROM dependencies AS build
COPY . .
RUN npm run build

# 第二阶段由 Nginx 提供页面及同源 API。
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /web/dist /usr/share/nginx/html
EXPOSE 80
